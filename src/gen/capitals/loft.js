// What a navy's capital ship is as a solid (see sim/solids.js): each stretch of its hull, between two stations of the
// very keys it is drawn through (shipkit/kit.js `hull`), as one convex block of flat faces, its armour's thickness in it.
// So what is hit is what is seen, slopes and all. The keys are in the kit's units, UNIT of the world's to one; the blocks
// are the world's.
export const UNIT = 10;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** `keys` ([z, half width, top, bottom, x, y], z rising) at `z`, straight between them. */
export function keyAt(keys, z) {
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
