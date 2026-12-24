// Broad phase: a hashed uniform grid of spheres. Narrow phase: sphere tests,
// plus a swept segment test so fast bolts can't tunnel through small ships.

export function createSpatialGrid(cellSize) {
  const cells = new Map();
  const used = [];
  const loose = []; // the cells the loose things are in, one entry a thing and cell, in the order they went in
  const inv = 1 / cellSize;
  const key = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) | 0;
  /**
   * Everything in the cells the box from (ax, ay, az) to (bx, by, bz) overlaps, once each, into `out`. What it has found
   * is looked for in `out` itself: a query finds a few things, and a set made for each costs more than the look.
   */
  function gather(ax, ay, az, bx, by, bz, out) {
    const from = out.length;
    const x0 = Math.floor(ax * inv), x1 = Math.floor(bx * inv);
    const y0 = Math.floor(ay * inv), y1 = Math.floor(by * inv);
    const z0 = Math.floor(az * inv), z1 = Math.floor(bz * inv);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const arr = cells.get(key(x, y, z));
      if (!arr) continue;
      for (let i = 0; i < arr.length; i++) if (out.indexOf(arr[i], from) < 0) out.push(arr[i]);
    }
    return out;
  }

  /** Take out what was put in loose, leaving the rest as it is: in each cell those are the last. */
  function lift() {
    for (let i = loose.length - 1; i >= 0; i--) loose[i].pop();
    loose.length = 0;
  }

  return {
    lift,
    clear() {
      lift();
      for (const arr of used) arr.length = 0;
      used.length = 0;
    },
    /** Put `item` in. What moves goes in `loose`, after everything that stands, so it can be lifted out by itself. */
    insert(item, pos, radius, isLoose = false) {
      const x0 = Math.floor((pos.x - radius) * inv), x1 = Math.floor((pos.x + radius) * inv);
      const y0 = Math.floor((pos.y - radius) * inv), y1 = Math.floor((pos.y + radius) * inv);
      const z0 = Math.floor((pos.z - radius) * inv), z1 = Math.floor((pos.z + radius) * inv);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const k = key(x, y, z);
        let arr = cells.get(k);
        if (!arr) { arr = []; cells.set(k, arr); }
        if (isLoose) loose.push(arr);
        else if (arr.length === 0) used.push(arr);
        arr.push(item);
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

/** Whether segment p0→p1 meets the sphere: segmentSphereHit's answer, without where. */
export function reachesSphere(p0, p1, center, r) {
  const fx = p0.x - center.x, fy = p0.y - center.y, fz = p0.z - center.z;
  const c = fx * fx + fy * fy + fz * fz - r * r;
  if (c <= 0) return true;
  const dx = p1.x - p0.x, dy = p1.y - p0.y, dz = p1.z - p0.z;
  const b = 2 * (fx * dx + fy * dy + fz * dz);
  if (b >= 0) return false; // leaving it
  const a = dx * dx + dy * dy + dz * dz;
  if (a < 1e-12) return false;
  const disc = b * b - 4 * a * c;
  return disc >= 0 && (-b - Math.sqrt(disc)) / (2 * a) <= 1;
}
