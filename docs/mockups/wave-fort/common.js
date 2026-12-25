// What the two wave towers share, drawn into the ship kit: angular solids, lattice trusses, solar wings, tanks,
// antennas and gun blocks. Kit units; forward is -z, up +y.
import * as THREE from 'three';
import { loft, plating, quads, lerp } from '../../../src/gen/warships/ringwork.js';
import { face, hash } from '../../../src/gen/warships/fittings.js';

export { loft, plating, lerp, hash };

/** Worn space greys and one calm accent, a verdigris: nobody's side. */
export const PAINTS = {
  body: 0xcac7bc, patch: 0xa8aba9, dark: 0x767b81, metal: 0xb0b6bc, accent: 0x6fae9f, mark: 0x5f77a3, flesh: 0xd8d4c6,
  soot: 0x34383d, glass: 0x0a1118, vein: 0xbfe6dc, lamp: 0xc8fff0, fire: 0xc8fff0, bar: 0x777777, heat: 0x54585d,
};
/**
 * The same drawings in a side's paint, as the game's capital guards wear it (render/capitalguards.js): the side's colour
 * stands where the fort's green trim is, and its own light in the diamonds and slits. The Hegemony's and the Bloom's
 * hulls are lifted a step from the game's own, which read too dark on parts this small.
 */
export const SIDES = {
  compact: { ...PAINTS, body: 0xe2dbc8, patch: 0xb9b3a1, dark: 0x343a44, metal: 0x8b929b, accent: 0x2d7fd6, flesh: 0xe2dbc8, vein: 0x9fd8ff, lamp: 0x58c8ff, fire: 0x58c8ff },
  hegemony: { ...PAINTS, body: 0x99a1ad, patch: 0x868f9b, dark: 0x5e6672, metal: 0xa6adb6, accent: 0xf48a28, flesh: 0xa6adb6, vein: 0xffc070, lamp: 0xff9a2a, fire: 0xff9a2a },
  bloom: { ...PAINTS, body: 0xa08ab0, patch: 0xb09cb8, dark: 0x6c5979, metal: 0xaea7b8, accent: 0x69c278, flesh: 0xb09cb8, vein: 0x9cf060, lamp: 0x6ae820, fire: 0x6ae820 },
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
  const at = (t) => a.map((v, i) => lerp(v, b[i], t)), o = { seg: 6 };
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

/** A plate on the flat four-cornered face `q` (in order round it): the part of it between u0..u1 and v0..v1, `rise` proud. */
export function slabOn(k, [a, b, c, d], [u0, u1], [v0, v1], paint, rise = 0.16, sink = 0.05) {
  const at = (u, v) => [0, 1, 2].map((i) => lerp(lerp(a[i], b[i], u), lerp(d[i], c[i], u), v));
  const n = unit(cross(sub(c, a), sub(d, b)));
  const loop = (h) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)].map((p) => add(p, mul(n, h)));
  skinned(k, [loop(-sink), loop(rise)], () => paint, [paint, paint]);
}

/** A crystal of eight flat faces about `p`, `r` across and `l` long along z. */
export function crystal(k, [x, y, z], r, l, paint = 'lamp') {
  const ring = (dz, q) => [[x + q, y, z + dz], [x, y + q, z + dz], [x - q, y, z + dz], [x, y - q, z + dz]];
  skinned(k, [ring(-l, 0.03), ring(0, r), ring(l, 0.03)], () => paint, [paint, paint]);
}
