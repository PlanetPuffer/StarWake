// Great thick unlike shells, dark and ribbed within: the parts the flyers are made of (sky.js on the branch bloom-army, 6baf53992), copied here with a scale so
// that the ground army is made of the same. Once both are on one branch, sky.js should draw from this file.
import { BONE, DARK, FIRE, IRON, LIGHT, PLUM, STEEL, mix, stuff } from './shellwork.js';
import { add, cyl } from './beast.js';

const { sin, cos, PI, max, min } = Math, DEG = PI / 180;
/** A navy's own paint: its hull, its armour, its band of colour. */
export const HULL = stuff(0x41454e, 5), ARMOUR = stuff(0x595e68, 5), BAND = stuff(0x8a5424, 5);
/**
 * One great piece of shell: `S(u, v, lift)` its outside (v the way light runs through it), `t` thick. Dark metal within, lit along `ribs`; over it a second skin on
 * each of `skins` ([u0, u1, v0, v1]); `veins` ([u, from v, to v]) are channels cut in it that the light runs along; `band` ([v0, v1]) is plum. `flow`: its place in the run of light.
 */
export function shell(s, S, { k = 0.45, t = 1.8 * k, nu = 8, nv = 10, skins = [], veins = [], band = null, flow = [0, 1], ribs = 3, bevel = 0.05 } = {}) {
  const c = S(0.5, 0.5, 0), out = add(S(0.5, 0.5, 1), c, -1), back = out.map((x) => -x), plum = (v) => band && v > band[0] && v < band[1];
  s.plate((u, v) => S(u, v, 0), { t, nu, nv, bevel, out, flow, paint: (u, v) => (plum(v) ? PLUM : BONE) });
  s.plate((u, v) => S(mix(0.015, 0.985, u), mix(0.01, 0.99, v), -t), { t: 0.25 * k, nu, nv, bevel, out: back, flow, paint: DARK, rim: IRON });
  for (let i = 0; i < ribs; i++) { const v = (i + 0.5) / ribs; s.plate((u, w) => S(mix(0.06, 0.94, u), v + (w - 0.5) * 0.035, -t - 0.35 * k), { t: 0.12 * k, nu, nv: 1, out: back, paint: LIGHT, rim: LIGHT, flow: mix(flow[0], flow[1], v) }); for (const e of [-0.045, 0.045]) s.plate((u, w) => S(mix(0.04, 0.96, u), v + e + (w - 0.5) * 0.03, -t - 0.7 * k), { t: 0.6 * k, nu, nv: 1, out: back, paint: STEEL, rim: IRON }); }
  for (const [u0, u1, v0, v1] of skins) s.plate((u, v) => S(mix(u0, u1, u), mix(v0, v1, v), 0.95 * k), { t: 0.95 * k, nu: max(3, Math.round(nu * (u1 - u0))), nv: max(4, Math.round(nv * (v1 - v0))), bevel: 0.07, out, flow: [mix(...flow, v0), mix(...flow, v1)] });
  for (const [u, v0, v1] of veins) { const w = (0.4 * k) / Math.hypot(...add(S(1, 0.5, 0), S(0, 0.5, 0), -1)); s.plate((a, v) => S(u + (a - 0.5) * 2 * w, mix(v0, v1, v), 0.14 * k), { t: 0.14 * k, nu: 1, nv: max(4, Math.round(nv * (v1 - v0))), out, paint: LIGHT, rim: LIGHT, flow: [mix(...flow, v0), mix(...flow, v1)] }); }
}
/** Part of a tube about [`x`, `y`]: `r(v)` its radius, from angle `a0` to `a1` (degrees, 0 its right, 90 its top), from `z0` to `z1`, its two ends cut aslant by `skew`; `tall`: how much higher than wide. */
export const tube = ([x, y], r, [a0, a1], [z0, z1], { skew = 0, tall = 1, twist = 0 } = {}) => (u, v, up) => { const a = (mix(a0, a1, u) + twist * v) * DEG, q = r(v) + up; return [x + cos(a) * q, y + sin(a) * q * tall, mix(z0, z1, v) + skew * (u - 0.5)]; };
/** `section` ([[x, y], ...], anticlockwise seen from behind) drawn from `z0` to `z1` (z0 the lesser), its ends smaller by `cut`. */
export function prism(s, section, z0, z1, paint = HULL, { cut = 0.3, caps = [true, true] } = {}) {
  const mid = section.reduce((m, p) => add(m, p, 1 / section.length), [0, 0]), at = (q, z) => section.map((p) => [...mix(mid, p, q), z]), q = 1 - cut / max(...section.map((p) => Math.hypot(...add(p, mid, -1)))), R = [[q, z0], [1, z0 + cut], [1, z1 - cut], [q, z1]].map(([a, z]) => at(a, z)), n = section.length, uv = [[0, 0, -1, 1.6], [1, 0, -1, 1.6], [1, 1, -1, 1.6], [0, 1, -1, 1.6]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < n; j++) { const m = (j + 1) % n; s.quad(R[i][j], R[i][m], R[i + 1][m], R[i + 1][j], paint, 0.3, uv); }
  for (let j = 1; j < n - 1; j++) { if (caps[1]) s.tri(R[3][0], R[3][j], R[3][j + 1], paint, 0.3); if (caps[0]) s.tri(R[0][0], R[0][j + 1], R[0][j], paint, 0.3); }
}
/** A box, its middle at [x, y, z], [w, h, d] half its size, its long edges cut. */
export const box = (s, [x, y, z], [w, h, d], paint, o) => { const c = min(w, h) * 0.3; prism(s, [[x + w, y - h + c], [x + w, y + h - c], [x + w - c, y + h], [x - w + c, y + h], [x - w, y + h - c], [x - w, y - h + c], [x - w + c, y - h], [x + w - c, y - h]], z - d, z + d, paint, o); };
/** Bare light, smooth: a rod from `a` to `b`, `r` thick; a ball about `at`, [rx, ry, rz]. */
const EVEN = [[0, 0, -1, 1], [0, 0, -1, 1], [0, 0, -1, 1], [0, 0, -1, 1]];
export function rod(s, a, b, r, flow = 0.5) { const w = add(b, a, -1), L = Math.hypot(...w), k = w.map((x) => x / L), side = Math.abs(k[1]) > 0.9 ? [1, 0, 0] : [k[2], 0, -k[0]].map((x) => x / Math.hypot(k[0], k[2])), up = [k[1] * side[2] - k[2] * side[1], k[2] * side[0] - k[0] * side[2], k[0] * side[1] - k[1] * side[0]], P = (c, i) => { const g = (i / 12) * 2 * PI; return c.map((v, n) => v + (side[n] * cos(g) + up[n] * sin(g)) * r); }; for (let i = 0; i < 12; i++) s.quad(P(a, i), P(a, i + 1), P(b, i + 1), P(b, i), LIGHT, flow, EVEN); }
export function orb(s, at, R, flow = 0.6, nu = 24, nv = 14) { const P = (i, j) => { const e = (i / nv) * PI, a = (j / nu) * 2 * PI; return [at[0] + sin(a) * sin(e) * R[0], at[1] - cos(e) * R[1], at[2] - cos(a) * sin(e) * R[2]]; }; for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) s.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), LIGHT, flow, EVEN); }
/** A drive: a deep dark throat `r` wide and `long`, opening along `way`, fire far down in it, rings of metal round it. */
export function drive(s, at, way, r, long) { const p = (d) => add(at, way, d * long); cyl(s, at, p(1), r, r * 0.94, { n: 20, paint: IRON, caps: [true, false] }); cyl(s, p(0.94), p(1.03), r * 1.08, r * 1.08, { n: 20, paint: STEEL, caps: [false, false] }); cyl(s, p(0.2), p(0.45), r * 0.98, r * 0.98, { n: 20, paint: FIRE }); cyl(s, p(0.45), p(0.7), r * 0.42, r * 0.2, { n: 14, paint: FIRE }); }

/** Part of a roller about the way across at [x, y, z]: from `a0` to `a1` round it (degrees, 0 ahead, 90 its top), `R(v)` its radius, `W(v)` half its width, its two ends cut aslant by `skew` degrees, its edges lower than its middle by `crown`. */
export const rolled = ([x, y, z], [a0, a1], R, W, { skew = 0, crown = 0.25 } = {}) => (u, v, up) => { const e = 2 * u - 1, a = (mix(a0, a1, v) + skew * e) * DEG, q = R(v) + up - crown * e * e; return [x + e * W(v), y + sin(a) * q, z - cos(a) * q]; };
/** Part of a standing wall about [x, z]: from `a0` to `a1` round it (degrees, 0 ahead, 90 its left), up `Y(u)` ([foot, head]), `R(v)` its radius. */
export const standing = ([x, z], [a0, a1], Y, R, { skew = 0 } = {}) => (u, v, up) => { const a = (mix(a0, a1, u) + skew * (v - 0.5)) * DEG, q = R(v) + up, [y0, y1] = Y(u); return [x - sin(a) * q, mix(y0, y1, v), z - cos(a) * q]; };
