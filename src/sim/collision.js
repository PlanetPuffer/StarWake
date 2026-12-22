// Broad phase: a hashed uniform grid of spheres. Narrow phase: sphere tests,
// plus a swept segment test so fast bolts can't tunnel through small ships.

export function createSpatialGrid(cellSize) {
  const cells = new Map();
  const used = [];
  // A cell lists its items by number (their place in `items`), and a query marks each number it has taken with its own
  // count, so an item in several cells comes once without a set built a query (every ship asks one every step).
  const items = [], marks = [], numbers = new Map();
  let queries = 0;
  const inv = 1 / cellSize;
  const key = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) | 0;
  /** Everything in the cells the box from (ax, ay, az) to (bx, by, bz) overlaps, once each, into `out`. */
  function gather(ax, ay, az, bx, by, bz, out) {
    queries++;
    const x0 = Math.floor(ax * inv), x1 = Math.floor(bx * inv);
    const y0 = Math.floor(ay * inv), y1 = Math.floor(by * inv);
    const z0 = Math.floor(az * inv), z1 = Math.floor(bz * inv);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const arr = cells.get(key(x, y, z));
      if (!arr) continue;
      for (let i = 0; i < arr.length; i++) {
        const n = arr[i];
        if (marks[n] !== queries) { marks[n] = queries; out.push(items[n]); }
      }
    }
    return out;
  }

  return {
    clear() {
      for (const arr of used) arr.length = 0;
      used.length = 0;
      items.length = 0;
      marks.length = 0;
      numbers.clear();
    },
    insert(item, pos, radius) {
      let n = numbers.get(item);
      if (n === undefined) {
        n = items.push(item) - 1;
        marks.push(0);
        numbers.set(item, n);
      }
      const x0 = Math.floor((pos.x - radius) * inv), x1 = Math.floor((pos.x + radius) * inv);
      const y0 = Math.floor((pos.y - radius) * inv), y1 = Math.floor((pos.y + radius) * inv);
      const z0 = Math.floor((pos.z - radius) * inv), z1 = Math.floor((pos.z + radius) * inv);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const k = key(x, y, z);
        let arr = cells.get(k);
        if (!arr) { arr = []; cells.set(k, arr); }
        if (arr.length === 0) used.push(arr);
        arr.push(n);
      }
    },
    query(pos, radius, out = []) {
      return gather(pos.x - radius, pos.y - radius, pos.z - radius, pos.x + radius, pos.y + radius, pos.z + radius, out);
    },
    /** Everything in a cell the box `min`–`max` overlaps, once each. */
    queryBox(min, max, out = []) {
      return gather(min.x, min.y, min.z, max.x, max.y, max.z, out);
    },
  };
}

/** First contact parameter t in [0,1] of segment p0→p1 with the sphere, or null. */
export function segmentSphereHit(p0, p1, center, r) {
  const fx = p0.x - center.x, fy = p0.y - center.y, fz = p0.z - center.z;
  const c = fx * fx + fy * fy + fz * fz - r * r;
  if (c <= 0) return 0;
  const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
  const a = dx * dx + dy * dy + dz * dz;
  if (a < 1e-12) return null;
  const b = 2 * (fx * dx + fy * dy + fz * dz);
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  return t >= 0 && t <= 1 ? t : null;
}
