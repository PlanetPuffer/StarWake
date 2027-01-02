// Broad phase: a hashed uniform grid of spheres. Narrow phase: sphere tests,
// plus a swept segment test so fast bolts can't tunnel through small ships.

export function createSpatialGrid(cellSize) {
  const cells = new Map();
  const used = [];
  const still = new Map(); // what never moves nor breaks (see fix): `[item, the last query that found it]` by cell
  let asked = 0, roving = []; // (see follow)
  const inv = 1 / cellSize;
  const key = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) | 0;
  /**
   * Everything in the cells the box from (ax, ay, az) to (bx, by, bz) overlaps, once each, into `out`. What it has found
   * is looked for in `out` itself: a query finds a few things, and a set made for each costs more than the look.
   */
  function gather(ax, ay, az, bx, by, bz, out) {
    if (used.length === 0 && still.size === 0 && roving.length === 0) return out; // nothing is in it: over your base there is no rock, and a beam's box is a thousand cells
    const from = out.length;
    const x0 = Math.floor(ax * inv), x1 = Math.floor(bx * inv);
    const y0 = Math.floor(ay * inv), y1 = Math.floor(by * inv);
    const z0 = Math.floor(az * inv), z1 = Math.floor(bz * inv);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const arr = cells.get(key(x, y, z));
      if (!arr) continue;
      for (let i = 0; i < arr.length; i++) if (out.indexOf(arr[i], from) < 0) out.push(arr[i]);
    }
    for (const item of roving) {
      const { pos, radius } = item;
      if (pos.x - radius < (x1 + 1) * cellSize && pos.x + radius >= x0 * cellSize && pos.z - radius < (z1 + 1) * cellSize && pos.z + radius >= z0 * cellSize && pos.y - radius < (y1 + 1) * cellSize && pos.y + radius >= y0 * cellSize) out.push(item);
    }
    if (still.size === 0) return out;
    asked++;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const arr = still.get(key(x, y, z));
      if (arr) for (const held of arr) if (held.found !== asked) { held.found = asked; out.push(held.item); }
    }
    return out;
  }

  return {
    clear() {
      for (const arr of used) arr.length = 0;
      used.length = 0;
    },
    /** `item` in it for good, whatever is cleared: for what neither moves nor breaks, some thousands of them. */
    fix(item, pos, radius) {
      const held = { item, found: 0 };
      for (let x = Math.floor((pos.x - radius) * inv); x <= Math.floor((pos.x + radius) * inv); x++) for (let y = Math.floor((pos.y - radius) * inv); y <= Math.floor((pos.y + radius) * inv); y++) for (let z = Math.floor((pos.z - radius) * inv); z <= Math.floor((pos.z + radius) * inv); z++) {
        const k = key(x, y, z);
        if (!still.has(k)) still.set(k, []);
        const arr = still.get(k);
        if (!arr.includes(held)) arr.push(held);
      }
    },
    /** `items` ({ pos, radius }), a few that are always moving, in it for good and wherever they are when it is asked: each is looked at by itself, so none is ever put in again. */
    follow(items) { roving = items; },
    insert(item, pos, radius) {
      const x0 = Math.floor((pos.x - radius) * inv), x1 = Math.floor((pos.x + radius) * inv);
      const y0 = Math.floor((pos.y - radius) * inv), y1 = Math.floor((pos.y + radius) * inv);
      const z0 = Math.floor((pos.z - radius) * inv), z1 = Math.floor((pos.z + radius) * inv);
      for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
        const k = key(x, y, z);
        let arr = cells.get(k);
        if (!arr) { arr = []; cells.set(k, arr); }
        if (arr.length === 0) used.push(arr);
        arr.push(item);
      }
    },
    query(pos, radius, out = []) {
      return gather(pos.x - radius, pos.y - radius, pos.z - radius, pos.x + radius, pos.y + radius, pos.z + radius, out);
    },
    /** Everything the line from `p0` to `p1` may meet, once each, in no order to go by: what is in the cells of the box it lies in, a fraction of `query`'s for a long one. */
    queryLine(p0, p1, out = []) {
      return gather(Math.min(p0.x, p1.x), Math.min(p0.y, p1.y), Math.min(p0.z, p1.z), Math.max(p0.x, p1.x), Math.max(p0.y, p1.y), Math.max(p0.z, p1.z), out);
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
