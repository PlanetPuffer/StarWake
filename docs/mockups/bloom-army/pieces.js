// What the otherworldly army is put together from: bodies in pieces a hand's breadth apart, held on a run of light. Over shellwork.js and beast.js.
import { BONE, DARK, HORN, IRON, IVORY, LIGHT, PLUM, STEEL, TAU, cross, mix, stuff, unit } from './shellwork.js';
import { add, cyl, less } from './beast.js';
import { frame } from './rig.js';

/** Sections, walked round against the clock ([across, up], 1 the half of either). */
export const SLAB = [[1, 0], [0.82, 0.8], [-0.82, 0.8], [-1, 0], [-0.82, -0.8], [0.82, -0.8]], KEEL = [[1, -0.15], [0.58, 0.7], [0.16, 1.05], [-0.16, 1.05], [-0.58, 0.7], [-1, -0.15], [-0.66, -0.85], [0.66, -0.85]], BLOCK = [[1, -0.7], [1, 0.7], [0.72, 1], [-0.72, 1], [-1, 0.7], [-1, -0.7], [-0.72, -1], [0.72, -1]];
export const NAVY = stuff(0xd8742a, 5); // what is left of a Hegemony paint
const at = (v, t) => (typeof v === 'function' ? v(t) : v);
/** The way through `pts`, smooth, as a function. */
export const bow = (pts) => (t) => { const x = Math.min(0.9999, Math.max(0, t)) * (pts.length - 1), i = Math.floor(x), f = x - i, P = (k) => pts[Math.max(0, Math.min(pts.length - 1, k))], [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3)); };
export const sizes = (list) => (t) => { const x = Math.min(0.9999, Math.max(0, t)) * (list.length - 1), i = Math.floor(x); return mix(list[i], list[i + 1], x - i); };
function ringAt(path, side, size, section, t, k) {
  const e = 0.004, p = path(t), way = unit(less(path(t + e), path(t - e))), s0 = at(side, t), up = unit(cross(way, s0)), across = unit(cross(up, way)), [w, h] = at(size, t);
  return section.map(([x, y]) => p.map((v, i) => v + across[i] * x * w * k + up[i] * y * h * k));
}
/** One solid piece of shell along `path` from `t0` to `t1`, `size(t)` ([half its width, half its depth]), its ends cut back and lit from within. `paint` may be told by (face, t). `vein`: a run of light let into its back (1) or its front (-1); `ribs`: how many bars of light and
 * steel cross its other, darker side; `open`: which ends are left hollow. */
export function piece(s, path, size, [t0, t1], { side = [1, 0, 0], section = SLAB, rows = 4, ch = 0.35, paint = BONE, rim = IVORY, cap = DARK, lit = [true, true], taper = 0.78, vein = 0, ribs = 0, open = [false, false] } = {}) {
  const L = Array.from({ length: 6 }, (_, i) => less(path(mix(t0, t1, (i + 1) / 6)), path(mix(t0, t1, i / 6)))).reduce((n, v) => n + Math.hypot(...v), 0), c = Math.min(0.3, ch / L) * (t1 - t0), T = [t0, ...Array.from({ length: rows + 1 }, (_, i) => mix(t0 + c, t1 - c, i / rows)), t1], n = section.length;
  const R = T.map((t, i) => ringAt(path, side, size, section, t, i === 0 || i === T.length - 1 ? taper : 1));
  for (let i = 0; i < T.length - 1; i++) for (let j = 0; j < n; j++) {
    const k = (j + 1) % n, W = Math.hypot(...less(R[i][k], R[i][j])), v = (q) => (T[q] - t0) / (t1 - t0), end = i === 0 || i === T.length - 2;
    s.quad(R[i][j], R[i][k], R[i + 1][k], R[i + 1][j], end ? rim : typeof paint === 'function' ? paint(j, v(i)) : paint, v(i), [[0, v(i), W, L], [1, v(i), W, L], [1, v(i + 1), W, L], [0, v(i + 1), W, L]]);
  }
  if (vein) { const on = (t) => { const e = 0.004, way = unit(less(path(t + e), path(t - e))), up = unit(cross(way, at(side, t))), h = at(size, t)[1]; return add(path(t), up, vein * h * (section === KEEL ? 1.04 : section === SLAB ? 0.8 : 0.98)); }, a = mix(t0, t1, 0.16), b = mix(t0, t1, 0.84), wide = (k) => (t) => [Math.max(0.1, at(size, t)[0] * k), 0.09]; piece(s, on, wide(0.17), [a, b], { side, rows: rows + 2, paint: DARK, rim: HORN, cap: HORN, lit: [false, false], ch: 0.2 }); piece(s, (t) => on(t), (t) => [wide(0.085)(t)[0], 0.14], [mix(a, b, 0.03), mix(a, b, 0.97)], { side, rows: rows + 2, paint: LIGHT, rim: LIGHT, lit: [false, false], ch: 0.2 }); }
  if (ribs) { const e = 0.004, on = (t, x, d) => { const way = unit(less(path(t + e), path(t - e))), up = unit(cross(way, at(side, t))), across = unit(cross(up, way)), [w, h] = at(size, t); return path(t).map((v, i) => v - up[i] * (h * 0.85 + d) + across[i] * x * w); }, wide = (t0b, t1b, x, d) => (u, v) => on(mix(t0b, t1b, v), mix(-x, x, u), d), back = less(on(mix(t0, t1, 0.5), 0, 1), on(mix(t0, t1, 0.5), 0, 0)), a = mix(t0, t1, 0.1), b = mix(t0, t1, 0.9); s.plate(wide(a, b, 0.56, 0.05), { t: 0.05, nu: 2, nv: rows + 2, out: back, paint: DARK, rim: IRON }); for (let i = 0; i < ribs; i++) { const c = mix(a, b, (i + 0.5) / ribs), q = (b - a) / ribs; s.plate(wide(c - q * 0.13, c + q * 0.13, 0.5, 0.1), { t: 0.06, nu: 1, nv: 1, out: back, paint: LIGHT, rim: LIGHT, flow: c }); s.plate(wide(c + q * 0.2, c + q * 0.44, 0.54, 0.22), { t: 0.2, nu: 1, nv: 1, out: back, paint: STEEL, rim: IRON }); } }
  for (const [q, end] of [[0, false], [1, true]]) {
    if (open[q]) continue;
    const ring = R.at(end ? -1 : 0), mid = ring.reduce((a, p) => add(a, p, 1 / n), [0, 0, 0]), out = unit(less(path(end ? t1 : t0), path(end ? t1 - 0.004 : t0 + 0.004))), fan = (r, paint, flow) => { for (let j = 0; j < n; j++) { const a = r[j], b = r[(j + 1) % n], m = r.reduce((x, p) => add(x, p, 1 / n), [0, 0, 0]); s.tri(m, end ? a : b, end ? b : a, paint, flow, [[0.5, 0.5, -1, 0], [0, 0.5, -1, 0], [0, 0.5, -1, 0]]); } };
    fan(ring, cap, 0); if (lit[q]) fan(ring.map((p) => add(mix(mid, p, 0.62), out, 0.06)), LIGHT, 1);
  }
}
/** A body along `path` in `cuts` ([[from, to], ...]), with the light it is strung on in the gaps. */
export function strung(s, path, size, cuts, { thread = 0.42, side = [1, 0, 0], ...o } = {}) {
  cuts.forEach((c, i) => piece(s, path, size, c, { side, lit: [i > 0, i < cuts.length - 1], ...o }));
  for (let i = 0; i < cuts.length - 1; i++) { const [a, b] = [cuts[i][1] - 0.01, cuts[i + 1][0] + 0.01], A = ringAt(path, side, size, SLAB, a, thread), B = ringAt(path, side, size, SLAB, b, thread); for (let j = 0; j < 6; j++) { const k = (j + 1) % 6; s.quad(A[j], A[k], B[k], B[j], LIGHT, [0.4, 0.4, 0.8, 0.8], [[0, 0, -1, 1], [0, 0, -1, 1], [0, 1, -1, 1], [0, 1, -1, 1]]); } }
}
/** `draw()`, stood at `p` and turned. */
export const set = (s, p, turn, draw) => s.within(frame(p, turn), draw);
/** An opening with more room in it than there is outside: rings of light going back from `p` along `way` (from the outside in), `r` across the half. */
export function deep(s, p, way, r, long, { n = 5, lip = true } = {}) {
  way = unit(way); const q = (d) => add(p, way, d), side = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), up = cross(way, side), M = 16;
  const ring = (d, a) => Array.from({ length: M }, (_, j) => { const g = (j / M) * TAU; return q(d).map((v, i) => v + (side[i] * Math.cos(g) + up[i] * Math.sin(g)) * a); }), uv = [[0, 0, -1, 1], [0, 0, -1, 1], [0, 1, -1, 1], [0, 1, -1, 1]];
  const band = (d0, a0, d1, a1, paint, flow = 0) => { const A = ring(d0, a0), B = ring(d1, a1); for (let j = 0; j < M; j++) { const k = (j + 1) % M; s.quad(A[k], A[j], B[j], B[k], paint, flow, uv); } }; // seen from within
  if (lip) { cyl(s, q(-0.25), q(0.5), r * 1.2, r * 1.14, { n: M, paint: IVORY, caps: [false, false] }); band(-0.25, r * 1.2, 0, r, IVORY); }
  for (let i = 0; i < n; i++) { const a = r * 0.84 ** i, b = a * 0.84, d = (long * i) / n, e = long / n; band(d, a, d + e * 0.8, a * 0.97, i % 2 ? PLUM : DARK); band(d + e * 0.8, a * 0.97, d + e * 0.8, b * 1.08, HORN); band(d + e * 0.8, b * 1.08, d + e, b, LIGHT, 1 - i / n); }
  const end = ring(long, r * 0.84 ** n); for (let j = 0; j < M; j++) s.tri(q(long), end[(j + 1) % M], end[j], LIGHT, 1, [[0.5, 0.5, -1, 0], [0, 0.5, -1, 0], [0, 0.5, -1, 0]]);
}
/** A lit core of radius `r`, in `n` slats of shell that stand off it, turned by `turn` round `axis` upright. */
export function heart(s, p, r, { n = 3, wide = 0.62, tall = 0.95, off = 1.32, turn = 0, tilt = 0 } = {}) {
  s.core(p, [r, r, r], { nu: 14, nv: 9, flow: 0.8 });
  set(s, p, [tilt, turn, 0], () => { for (let i = 0; i < n; i++) { const g = ((i + 0.5) / n) * TAU; s.plate((u, v) => { const a = g + (2 * u - 1) * wide * (Math.PI / n) * (1 - 0.35 * (2 * v - 1) ** 2), e = (2 * v - 1) * tall * 1.15; return [Math.sin(a) * Math.cos(e) * r * off, Math.sin(e) * r * off, -Math.cos(a) * Math.cos(e) * r * off]; }, { t: r * 0.17, nu: 3, nv: 5, paint: (u, v) => (v < 0.2 ? PLUM : BONE) }); } });
}
/** What is left of a turret's ring: a steel hoop round the upright at `p`, broken from `gap` on, bolts on it. */
export function relicRing(s, p, r, { gap = 0.2, h = 0.55 } = {}) {
  piece(s, (t) => { const a = t * TAU; return add(p, [Math.sin(a) * r, 0, -Math.cos(a) * r]); }, () => [h, 0.4], [gap / 2, 1 - gap / 2], { side: [0, 1, 0], section: BLOCK, rows: 14, paint: (j, v) => (Math.floor(v * 7) % 3 === 1 ? NAVY : j % 2 ? IRON : STEEL), rim: IRON, cap: IRON, lit: [true, true] });
}
