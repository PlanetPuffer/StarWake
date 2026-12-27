// Armour laid over what is curved, for any design drawn with the ship kit: a plate that lies on a hull's or a wing's own
// face (`lay`), a grille let into one (`grille`), and a wing whose two faces can be read so that something can be laid on them (`foil`).
import { cross, faces, mean, sub } from './groundparts.js';

export const lerp = (a, b, t) => a + (b - a) * t;
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);

/**
 * A plate of armour on a face: `at(u, v, off)` a point of it `off` proud, `corners` [[u, v] x 4] round the plate, `rise` how
 * proud, `sink` how deep its rim goes, `cut` how far its top is drawn in from its rim.
 */
export function lay(k, at, corners, { rise = 0.12, sink = 0.15, nu = 3, nv = 3, paint = 'body', edge = 'patch', cut = 0.06 } = {}) {
  const [A, B, C, D] = corners, uv = (s, t) => [0, 1].map((i) => lerp(lerp(A[i], B[i], s), lerp(D[i], C[i], s), t)), pull = (s) => lerp(cut, 1 - cut, s);
  const grid = (off, f) => Array.from({ length: nv + 1 }, (_, j) => Array.from({ length: nu + 1 }, (_, i) => at(...uv(f(i / nu), f(j / nv)), off)));
  const top = grid(rise, pull), foot = grid(-sink, (s) => s), high = [], rim = [], rise1 = grid(rise + 1, pull);
  const put = (list, q, out) => { const n = cross(sub(q[2], q[0]), sub(q[3], q[1])); list.push(dot(n, out) >= 0 ? q : [q[3], q[2], q[1], q[0]]); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const q = [top[j][i], top[j][i + 1], top[j + 1][i + 1], top[j + 1][i]]; put(high, q, sub(mean([rise1[j][i], rise1[j + 1][i + 1]]), mean([top[j][i], top[j + 1][i + 1]]))); }
  const side = (a, b, c, d, within) => put(rim, [a, b, d, c], sub(mean([a, b]), mean(within))); // out from the plate's next row in
  for (let i = 0; i < nu; i++) for (const j of [0, nv]) side(top[j][i], top[j][i + 1], foot[j][i], foot[j][i + 1], [top[j ? nv - 1 : 1][i], top[j ? nv - 1 : 1][i + 1]]);
  for (let j = 0; j < nv; j++) for (const i of [0, nu]) side(top[j][i], top[j + 1][i], foot[j][i], foot[j + 1][i], [top[j][i ? nu - 1 : 1], top[j + 1][i ? nu - 1 : 1]]);
  faces(k, high, paint);
  faces(k, rim, edge);
}
/** A grille let into a plate at (u, v) of face `at`: `long` of u, `rise` over the face, `wide` of v. */
export function grille(k, at, u, v, long, rise, wide = 0.45) {
  const n = 4, s = Math.sign(v) || 1, u0 = u - long / 2, g = (a, b, o) => lay(k, at, [[a, v - (wide / 2) * s], [b, v - (wide / 2) * s], [b, v + (wide / 2) * s], [a, v + (wide / 2) * s]], { nu: 1, nv: 1, cut: 0.03, ...o });
  g(u0, u0 + long, { rise, paint: 'soot', edge: 'dark' });
  for (let i = 0; i < n; i++) g(u0 + (long * (i + 0.25)) / n, u0 + (long * (i + 0.75)) / n, { rise: rise + 0.06, sink: 0.02 - rise, paint: 'metal', edge: 'metal' });
}
/** A wing through `keys` with a section of its own: `up` and `low` its two faces, [share of the way back, height]; and where a point of a face is, as `lay` asks (`side` 1 or -1). */
export function foil(k, keys, up, low, paint) {
  k.wing(keys, { both: false, section: [...up, ...low.toReversed(), up[0]], paint });
  const read = (list, c) => { let i = 0; while (i < list.length - 2 && c > list[i + 1][0]) i++; const [a, b] = [list[i], list[i + 1]]; return a.map((v, n) => v + ((b[n] - v) * (c - a[0])) / (b[0] - a[0])); };
  return (side) => (x, c, off) => { const [y, lead, trail, thick] = read(keys, x).slice(1); return [x, y + (read(side > 0 ? up : low, c)[1] * thick) / 2 + side * off, lead + (trail - lead) * c]; };
}
