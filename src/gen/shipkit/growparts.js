// Shapes for what grows, over the solid pieces of groundparts.js: a bent beam (a rib, a claw, a root, a sinew) and a
// curved shell of armour with its own thickness. +y is up from the ground, -z ahead.
import { faces, solid } from './groundparts.js';

const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], mean = (l) => l[0].map((_, i) => l.reduce((s, p) => s + p[i], 0) / l.length);
export const hash = (a, b = 0) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
/** The point `r` out from the upright axis at angle `a` (0: ahead, -z) and `y` up. */
export const at = (a, r, y) => [Math.sin(a) * r, y, -Math.cos(a) * r];
/** Points along a smooth curve through `pts`, `n` a span. */
export function curve(pts, n = 2) {
  const out = [], g = (i) => pts[Math.min(pts.length - 1, Math.max(0, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n; j++) { const t = j / n, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; out.push(b.map((v, q) => 0.5 * (2 * v + (c[q] - a[q]) * t + (2 * a[q] - 5 * v + 4 * c[q] - d[q]) * t * t + (3 * v - a[q] - 3 * c[q] + d[q]) * t ** 3))); }
  return [...out, pts.at(-1)];
}
/** A beam through `pts`, [wide, deep] at each of them (or between, eased), `n` cornered; `wide` lies across `side`. */
export function beam(k, pts, sizes, { n = 4, paint = 'body', side = null, ends = ['dark', 'dark'] } = {}) {
  const rings = pts.map((p, i) => {
    const d = unit(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), t = (i / (pts.length - 1)) * (sizes.length - 1), a = sizes[Math.floor(t)], b = sizes[Math.min(sizes.length - 1, Math.floor(t) + 1)], f = t - Math.floor(t);
    const w = a[0] + (b[0] - a[0]) * f, h = (a[1] ?? a[0]) + ((b[1] ?? b[0]) - (a[1] ?? a[0])) * f;
    let u = side ?? unit(cross(d, Math.abs(d[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0])); u = unit(sub(u, d.map((v) => v * dot(u, d))));
    const v = cross(d, u);
    return Array.from({ length: n }, (_, j) => { const q = ((j + 0.5) / n) * Math.PI * 2, c = n === 4 ? Math.sign(Math.cos(q)) : Math.cos(q), s = n === 4 ? Math.sign(Math.sin(q)) : Math.sin(q); return p.map((x, m) => x + (u[m] * c * w + v[m] * s * h) / 2); });
  });
  return solid(k, rings.map((r) => r.reverse()), { paint, ends, turned: true }); // (bent, so faced by how its rings go round, not from its middle)
}
/** A shell over `grid` (rows of points, its outer skin), `t` thick toward `c`; `paint(row, column)` colours its cells, `inner` its lining, `edge` its rim. */
export function shell(k, grid, c, t, { paint = 'body', inner = 'dark', edge = 'patch' } = {}) {
  const inside = grid.map((r) => r.map((p) => { const d = unit(sub(c, p)); return p.map((v, i) => v + d[i] * t); })), by = {}, name = typeof paint === 'function' ? paint : () => paint;
  const put = (q, p, away) => { const n = cross(sub(q[2], q[0]), sub(q[3], q[1])); (by[p] ??= []).push(dot(n, away) >= 0 ? q : [q[1], q[0], q[3], q[2]]); };
  const R = grid.length - 1, C = grid[0].length - 1, all = mean(grid.flat());
  for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) for (const [g, s] of [[grid, 1], [inside, -1]]) { const q = [g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j]]; put(q, s > 0 ? name(i, j) : inner, sub(mean(q), c).map((v) => v * s)); }
  const rim = (a, b, x, y) => { const q = [a, b, y, x]; put(q, edge, sub(mean(q), all)); };
  for (let i = 0; i < R; i++) for (const j of [0, C]) rim(grid[i][j], grid[i + 1][j], inside[i][j], inside[i + 1][j]);
  for (let j = 0; j < C; j++) for (const i of [0, R]) rim(grid[i][j], grid[i][j + 1], inside[i][j], inside[i][j + 1]);
  for (const [p, l] of Object.entries(by)) faces(k, l, p);
}
/** A leaf of armour standing round the upright axis at angle `a`: `rows` of [radius, height, half width in radians]; pointed where that is 0. */
export const leaf = (k, a, rows, t, o = {}, cols = 2) => shell(k, rows.map(([r, y, w]) => Array.from({ length: cols + 1 }, (_, j) => at(a + w * ((j / cols) * 2 - 1), r * (1 + 0.06 * (1 - Math.abs((j / cols) * 2 - 1))), y))), [0, mean(rows.map((q) => [q[1]]))[0], 0], t, o);
