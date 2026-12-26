// What a navy's capital ship is as a solid (see sim/solids.js): each stretch of its hull, between two stations of the
// very keys it is drawn through (shipkit/kit.js `hull`), as one convex block of flat faces, its armour's thickness in it.
// So what is hit is what is seen, slopes and all. The keys are in the kit's units, UNIT of the world's to one; the blocks
// are the world's.
export const UNIT = 10;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** `keys` ([z, half width, top, bottom, x, y], z rising) at `z`, straight between them. */
function keyAt(keys, z) {
  let i = 0;
  while (i < keys.length - 2 && z > keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1]], t = Math.min(1, Math.max(0, (z - a[0]) / (b[0] - a[0])));
  return [z, ...[1, 2, 3, 4, 5].map((k) => (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t)];
}

/** The whole outline of `section` (half of one, from the top round the right side) at key `[z, w, t, b, x, y]`, `side` mirroring its place. */
const ring = (section, [z, w, t, b, x, y], side) => {
  const half = section.map(([a, c]) => [a * w, c * (c > 0 ? t : b)]);
  return [...half, ...half.slice(1, -1).reverse().map(([a, c]) => [-a, c])].map(([a, c]) => [UNIT * (side * x + a), UNIT * (y + c), UNIT * z]);
};

/** The corners of the block `planes` ([nx, ny, nz, d], n . p <= d) shut in. */
function cornersOf(planes) {
  const out = [], n = planes.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const line = cross(planes[i], planes[j]);
    if (dot(line, line) < 1e-9) continue;
    for (let k = j + 1; k < n; k++) {
      const det = dot(line, planes[k]);
      if (Math.abs(det) < 1e-6) continue;
      const a = cross(planes[j], planes[k]), b = cross(planes[k], planes[i]);
      const p = [0, 1, 2].map((c) => (a[c] * planes[i][3] + b[c] * planes[j][3] + line[c] * planes[k][3]) / det);
      if (planes.every((q) => dot(q, p) <= q[3] + 1e-4) && !out.some((q) => Math.hypot(...sub(q, p)) < 1e-3)) out.push(p);
    }
  }
  return out;
}

/** A solid of `planes`, about its own middle, with `more` of its spec (its `part`, its `piece`). */
export function blockOf(planes, more = {}) {
  const corners = cornersOf(planes), [low, high] = [Math.min, Math.max].map((f) => [0, 1, 2].map((c) => f(...corners.map((p) => p[c]))));
  const center = low.map((v, c) => (v + high[c]) / 2);
  return { ...more, type: 'hull', center, turn: null, planes: planes.map((p) => [p[0], p[1], p[2], p[3] - dot(p, center)]), corners: corners.map((p) => sub(p, center)) };
}

/** The faces of the stretch of a hull of `section` between keys `a` and `b`, `proud` of it by the face of the section (one number for all, or a list of them). */
function facesOf(section, a, b, side, proud) {
  const A = ring(section, a, side), B = ring(section, b, side), all = [...A, ...B], mid = [0, 1, 2].map((c) => all.reduce((t, p) => t + p[c], 0) / all.length), m = A.length, planes = [];
  const off = (j) => (typeof proud === 'number' ? proud : proud[Math.min(j, m - 1 - j)]);
  for (let j = 0; j < m; j++) {
    const k = (j + 1) % m, n = [cross(sub(A[k], A[j]), sub(B[j], A[j])), cross(sub(B[k], B[j]), sub(B[k], A[k]))].reduce((s, v) => s.map((q, c) => q + v[c]), [0, 0, 0]), l = Math.hypot(...n);
    if (l < 1e-6) continue;
    const at = [0, 1, 2].map((c) => (A[j][c] + A[k][c] + B[j][c] + B[k][c]) / 4), out = dot(n, sub(at, mid)) < 0 ? -1 / l : 1 / l, u = n.map((v) => v * out);
    planes.push([...u, Math.max(...all.map((p) => dot(u, p))) + off(j)]);
  }
  planes.push([0, 0, -1, -UNIT * a[0]], [0, 0, 1, UNIT * b[0]]);
  return planes;
}

/** Whether every corner a block of `planes` could have is one: nothing of it, once cut, is gone. */
const stands = (planes) => cornersOf(planes).length > 3;

/**
 * The solids of a hull drawn through `keys` round `section`: a block a stretch, more where `cuts` (further z's) part it.
 * `proud`: how thick its armour lies, in the world's units, by the face of the section. `both`: the two of a pair, either
 * side. `split(z0, z1)` (world units along a stretch) gives lists of planes to cut it by, a block to each list (none: it
 * is whole). `part`, `piece(middle)`: what each is, and what of the ship it comes away with.
 */
export function loftSolids(keys, section, { proud = 0, both = false, cuts = [], split = () => [[]], part, piece }) {
  const zs = [...new Set([...keys.map((k) => k[0]), ...cuts.filter((z) => z > keys[0][0] && z < keys.at(-1)[0])])].sort((a, b) => a - b), out = [];
  for (let i = 0; i < zs.length - 1; i++) for (const side of both ? [1, -1] : [1]) {
    const faces = facesOf(section, keyAt(keys, zs[i]), keyAt(keys, zs[i + 1]), side, proud);
    for (const cut of split(UNIT * zs[i], UNIT * zs[i + 1])) {
      const planes = [...faces, ...cut];
      if (!stands(planes)) continue;
      const solid = blockOf(planes, { part });
      out.push({ ...solid, piece: piece(solid.center) });
    }
  }
  return out;
}

/**
 * The convex block round `points` (the kit's units), with `more` of its spec; `proud(way)`: how much further out, in the world's
 * units, a face whose way out that is lies, for the armour on it.
 */
export function blockRound(points, more, proud = () => 0) {
  const all = points.map((p) => p.map((v) => v * UNIT)), planes = [], n = all.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const way = cross(sub(all[j], all[i]), sub(all[k], all[i])), l = Math.hypot(...way);
    if (l < 1e-3) continue;
    const u = way.map((v) => v / l), d = dot(u, all[i]), off = all.map((p) => dot(u, p) - d), [low, high] = [Math.min(...off), Math.max(...off)];
    if (low < -1e-3 && high > 1e-3) continue; // it cuts through them
    const [face, at] = high > 1e-3 ? [u.map((v) => -v), -d] : [u, d];
    if (!planes.some((q) => dot(q, face) > 1 - 1e-7 && Math.abs(q[3] - at) < 1e-2)) planes.push([...face, at]);
  }
  return blockOf(planes.map((q) => [q[0], q[1], q[2], q[3] + proud(q)]), more);
}

/** The blocks `list` of a ship, any that lies across one of `zs` (the world's units along it) parted there; `piece(middle)`: what of the ship each comes away with. */
export function parted(list, zs, piece) {
  let out = list;
  for (const z of zs) {
    out = out.flatMap((s) => {
      if (s.type === 'cylinder') return [s]; // …but an engine's, which no cut crosses
      const ends = s.type === 'box' ? [s.half[2], -s.half[2]] : s.corners.map((p) => p[2]), [low, high] = [Math.min, Math.max].map((f) => s.center[2] + f(...ends));
      if (low > z - 1 || high < z + 1) return [s];
      if (s.type === 'box') return [[low, z], [z, high]].map(([a, b]) => ({ ...s, center: [s.center[0], s.center[1], (a + b) / 2], half: [s.half[0], s.half[1], (b - a) / 2] }));
      const { planes, corners, center, type, turn, ...more } = s, own = planes.map(([a, b, c, d]) => [a, b, c, d + a * center[0] + b * center[1] + c * center[2]]);
      return [[0, 0, 1, z], [0, 0, -1, -z]].map((cut) => blockOf([...own, cut], more));
    });
  }
  return out.map((s) => ({ ...s, piece: piece(s.center) }));
}

/** How far out to starboard the blocks of `list` reach at `y`, `z` (the world's units). */
export function flankAt(list, y, z) {
  let out = 0;
  for (const s of list) {
    if (s.type !== 'hull' || !s.planes) continue;
    const p = [0, y - s.center[1], z - s.center[2]];
    let [from, to] = [-Infinity, Infinity];
    for (const [a, b, c, d] of s.planes) {
      const left = d - b * p[1] - c * p[2];
      if (Math.abs(a) < 1e-9) { if (left < 0) to = -Infinity; } else if (a > 0) to = Math.min(to, left / a); else from = Math.max(from, left / a);
    }
    if (to > from) out = Math.max(out, s.center[0] + to);
  }
  return out;
}
