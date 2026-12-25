// What the three wave forts share, drawn into the ship kit: lofted many-sided solids, lattice trusses, solar wings,
// tanks, antennas, docking collars and gun blocks. Kit units; forward is -z, up +y.
import * as THREE from 'three';
import { loft, plating, panel, quads, stood, upright, TAU, lerp } from '../../../src/gen/warships/ringwork.js';
import { face, hash } from '../../../src/gen/warships/fittings.js';

export { loft, plating, panel, stood, upright, TAU, lerp, hash };
export const DEG = Math.PI / 180;

/** Worn space greys and one calm accent, a verdigris: nobody's side. */
export const PAINTS = {
  body: 0xcac7bc, patch: 0xa8aba9, dark: 0x767b81, metal: 0xb0b6bc, accent: 0x6fae9f, mark: 0x5f77a3, flesh: 0xd8d4c6,
  soot: 0x34383d, glass: 0x0a1118, vein: 0xbfe6dc, lamp: 0xc8fff0, fire: 0xc8fff0, bar: 0x777777, heat: 0x54585d,
};

const sub = (a, b) => a.map((v, i) => v - b[i]);
const add = (a, b) => a.map((v, i) => v + b[i]);
const mul = (a, s) => a.map((v) => v * s);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => mul(a, 1 / (Math.hypot(...a) || 1));
export const v3 = { sub, add, mul, cross, unit };

/** A closed solid through `rows`, each the same loop of points; `paint(edge, row)` names a face; ends capped. Turned to face out by its volume. */
export function skinned(k, rows, paint, ends = ['dark', 'dark']) {
  const n = rows[0].length, faces = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) faces.push({ q: [rows[i][j], rows[i][(j + 1) % n], rows[i + 1][(j + 1) % n], rows[i + 1][j]], paint: paint(j, i) });
  [rows[0], rows.at(-1)].forEach((row, e) => {
    const mid = mul(row.reduce(add), 1 / n);
    for (let j = 0; j < n; j++) { const a = row[j], b = row[(j + 1) % n]; faces.push({ q: e ? [mid, a, b] : [mid, b, a], paint: ends[e] }); }
  });
  let volume = 0;
  for (const { q } of faces) for (let i = 1; i < q.length - 1; i++) { const c = cross(q[i], q[i + 1]); volume += q[0][0] * c[0] + q[0][1] * c[1] + q[0][2] * c[2]; }
  const by = {};
  for (const { q, paint: p } of faces) (by[p] ??= []).push(volume < 0 ? q.toReversed() : q);
  for (const [p, list] of Object.entries(by)) quads(k, list, p, list.map((q) => q.map(([x, y, z]) => [x + z, y + z])));
}

/** A regular outline of `n` corners, radius `r`, the first at angle `from`. */
export const poly = (n, r, from = Math.PI / n) => Array.from({ length: n }, (_, i) => { const a = from + (i * TAU) / n; return [Math.cos(a) * r, Math.sin(a) * r]; });

/** An armoured many-sided body through `rows` [z, r, band paint]: each band but the narrow ones covered in plates. `outline(r)` its section. */
export function armoured(k, rows, { outline = (r) => poly(12, r), salt = 0, across = 1, long = 1.4, plate = 0.09, bare = () => false, ends = ['dark', 'dark'], odd = 0.22 } = {}) {
  const S = loft(k, rows.map(([z, r]) => [z, outline(r)]), { paint: (j, z) => rows.findLast(([at]) => at <= z)?.[2] ?? 'patch', ends });
  const n = outline(1).length;
  for (let i = 0; i < rows.length - 1; i++) {
    const [z0, z1] = [rows[i][0], rows[i + 1][0]];
    if (z1 - z0 < 0.55 || bare(i)) continue;
    for (let j = 0; j < n; j++) plating(k, S, j, [z0 + 0.04, z1 - 0.04], { across, long, salt: salt + i * 3 + j, rise: plate, odd, paint: rows[i][2] === 'dark' ? 'patch' : 'body', other: rows[i][2] === 'dark' ? 'dark' : 'patch', cut: 0.04 });
  }
  return S;
}

/** A square lattice boom from `a` to `b`, `w` wide: four longerons, frames and diagonals. */
export function truss(k, a, b, w, { r = 0.13, bays = 0 } = {}) {
  const d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u), long = Math.hypot(...sub(b, a));
  const n = bays || Math.max(1, Math.round(long / (w * 1.15)));
  const at = (i, t) => { const [x, y] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i % 4]; return add(add(add(a, mul(d, long * t)), mul(u, (x * w) / 2)), mul(v, (y * w) / 2)); };
  for (let i = 0; i < 4; i++) {
    k.rod(at(i, 0), at(i, 1), r, { seg: 6, paint: 'metal' });
    for (let s = 0; s <= n; s++) k.rod(at(i, s / n), at(i + 1, s / n), r * 0.7, { seg: 4, paint: 'patch' });
    for (let s = 0; s < n; s++) k.rod(at(i + (s % 2), s / n), at(i + 1 - (s % 2), (s + 1) / n), r * 0.55, { seg: 4, paint: 'metal' });
  }
}

/** A solar wing: a framed field `W` by `H` from corner `o`, `u` across and `v` up it, `cols` by `rows` of panes; it faces u×v. */
export function solar(k, o, u, v, W, H, cols, rows, { salt = 0 } = {}) {
  const f = face(o, u, v), t = 0.12;
  const [dx, dy] = [W / cols, H / rows];
  for (let i = 0; i <= cols; i++) f.box(k, [i * dx - 0.09, i * dx + 0.09], [-0.09, H + 0.09], [-t, t + 0.04], 'metal');
  for (let j = 0; j <= rows; j++) f.box(k, [-0.09, W + 0.09], [j * dy - 0.09, j * dy + 0.09], [-t - 0.02, t + 0.02], 'metal');
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const paint = hash(i * 7 + j, salt) > 0.88 ? 'patch' : 'mark';
    f.box(k, [i * dx + 0.05, (i + 1) * dx - 0.05], [j * dy + 0.05, (j + 1) * dy - 0.05], [-0.04, 0.05], paint);
    for (const s of [0.33, 0.66]) f.box(k, [i * dx + s * dx - 0.02, i * dx + s * dx + 0.02], [j * dy + 0.09, (j + 1) * dy - 0.09], [0.03, 0.075], 'metal');
  }
}

/** A pressure tank from `a` to `b`, domed, with two straps. */
export function tank(k, a, b, r, paint = 'flesh') {
  const at = (t) => a.map((v, i) => lerp(v, b[i], t)), o = { seg: 12 };
  k.rod(at(0), at(0.08), r * 0.45, { r1: r * 0.85, paint: 'dark', ...o });
  k.rod(at(0.08), at(0.18), r * 0.85, { r1: r, paint, ...o });
  k.rod(at(0.18), at(0.82), r, { paint, ...o });
  k.rod(at(0.82), at(0.92), r, { r1: r * 0.85, paint, ...o });
  k.rod(at(0.92), at(1), r * 0.85, { r1: r * 0.45, paint: 'dark', ...o });
  for (const t of [0.3, 0.66]) k.rod(at(t), at(t + 0.06), r * 1.08, { paint: 'dark', ...o });
}

/** An antenna mast from `a` to `b` with `bars` cross elements and a bead at its tip. */
export function antenna(k, a, b, { r = 0.11, bars = 3, wide = 0.8, across = [1, 0, 0] } = {}) {
  const at = (t) => a.map((v, i) => lerp(v, b[i], t));
  k.rod(a, at(0.55), r * 1.5, { r1: r, seg: 6, paint: 'patch' });
  k.rod(at(0.5), b, r, { r1: r * 0.5, seg: 5, paint: 'metal' });
  for (let i = 0; i < bars; i++) { const t = 0.6 + (i * 0.34) / Math.max(1, bars - 1), w = wide * (1 - i * 0.18); k.rod(add(at(t), mul(across, -w)), add(at(t), mul(across, w)), r * 0.55, { seg: 4, paint: 'metal' }); }
  k.rod(at(0.98), at(1.03), r * 1.3, { seg: 6, paint: 'accent' });
}

/** A small round dish on a stalk at `p`, looking along `n`, radius `r`. */
export function dishlet(k, p, n, r, ahead = [0, 0.02, -1]) {
  stood(k, p, n, Math.abs(unit(n)[2]) > 0.9 ? [0, 1, 0] : ahead, 1, () => upright(k, () => {
    k.drum([0, 0], [[-0.1, r * 0.16, r * 0.16, 'dark'], [r * 0.45, r * 0.12, r * 0.12, 'dark'], [r * 0.45, r * 0.3, r * 0.3, 'patch'], [r * 0.72, r, r, 'body'], [r * 0.82, r, r, 'metal'], [r * 0.82, r * 0.93, r * 0.93, 'patch'], [r * 0.62, r * 0.25, r * 0.25, 'dark'], [r * 0.62, 0.01, 0.01, 'dark']], { seg: 14, both: false });
    k.rod([0, 0, r * 0.6], [0, 0, r * 1.35], r * 0.05, { seg: 4, paint: 'metal' });
    k.rod([0, 0, r * 1.3], [0, 0, r * 1.45], r * 0.11, { seg: 6, paint: 'accent' });
  }));
}

/** A docking collar at `p` facing `n`: stepped rings, a dark mouth, four latches. */
export function collar(k, p, n, r, ahead = [0, 0, -1]) {
  stood(k, p, n, Math.abs(unit(n)[2]) > 0.9 ? [0, 1, 0] : ahead, 1, () => upright(k, () => {
    k.drum([0, 0], [[-0.3, r * 0.9, r * 0.9, 'patch'], [0.25, r * 0.9, r * 0.9, 'dark'], [0.25, r, r, 'metal'], [0.6, r, r, 'body'], [0.75, r * 0.86, r * 0.86, 'accent'], [0.85, r * 0.66, r * 0.66, 'metal'], [0.85, r * 0.5, r * 0.5, 'soot'], [0.3, r * 0.45, r * 0.45, 'soot'], [0.3, 0.01, 0.01, 'soot']], { seg: 16, both: false });
    for (let i = 0; i < 4; i++) { const a = i * (TAU / 4) + 0.785; k.box([r * 0.24, r * 0.34, 0.5], [Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, 0.75], { paint: 'dark', rot: [0, 0, a], both: false, cut: 0.04 }); }
  }));
}

/** A gun block standing at `p` on a face looking `n`, its barrels toward `ahead`: a plinth, a sloped armoured house, a sensor, two sleeved barrels. */
export function gunBlock(k, p, n, ahead, s = 1) {
  stood(k, p, n, ahead, s, () => {
    k.box([1.9, 0.5, 2.3], [0, 0.15, 0], { paint: 'dark', both: false });
    const q = (w, h) => [[-w, 0.35], [w, 0.35], [w, 0.35 + h * 0.6], [w * 0.55, 0.35 + h], [-w * 0.55, 0.35 + h], [-w, 0.35 + h * 0.6]];
    const H = loft(k, [[-0.95, q(0.55, 0.5)], [-0.45, q(0.82, 0.95)], [0.7, q(0.86, 1.0)], [1.1, q(0.6, 0.62)]], { paint: (j) => (j === 3 ? 'body' : 'patch') });
    panel(k, H, 3, [-0.3, 0.55], [0.12, 0.88], { rise: 0.09, paint: 'body' });
    k.box([0.3, 0.22, 0.5], [0.42, 1.42, 0.45], { paint: 'dark', both: false, cut: 0.03 });
    k.box([0.18, 0.1, 0.04], [0.42, 1.43, 0.19], { paint: 'vein', both: false, cut: 0 });
    for (const x of [-0.34, 0.34]) {
      k.rod([x, 0.82, -0.7], [x, 0.82, -1.55], 0.19, { r1: 0.16, seg: 8, paint: 'dark' });
      k.rod([x, 0.82, -1.45], [x, 0.82, -2.5], 0.09, { seg: 7, paint: 'metal' });
      k.rod([x, 0.82, -2.35], [x, 0.82, -2.65], 0.13, { seg: 7, paint: 'dark' });
    }
  });
}
