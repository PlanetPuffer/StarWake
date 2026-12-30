// Broken ground: turf that heaves up where something passes under it, leans out and lies where it was thrown for good, bare earth between; clods that
// fly off, fall and stop. Every piece belongs to its own place in the world: nothing here goes along with a beast.
import { frame, rig } from './rig.js';
import { G, clamp, ease, len, less, mix, rnd } from './field.js';
import { stuff, work } from './shellwork.js';

const TURF = stuff(0x708c40, 2), SOIL = stuff(0xb08a62, 2), DEEP = stuff(0x7c5c40, 2);
/** A slab of turf, its grass at nothing and its earth below: `n` ragged sides, `r` out, `h` thick. */
const slab = (n, r, h, salt) => (s) => {
  const rim = (q, y, wild) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.6 * (rnd(i + salt) - 0.5)) / n) * 2 * Math.PI, d = r * q * (0.8 + 0.4 * rnd(i * 3 + salt)); return [Math.cos(a) * d, y + wild * (rnd(i * 5 + salt) - 0.5), Math.sin(a) * d]; });
  const top = rim(1, 0, 0.25), mid = rim(0.98, -h * 0.35, 0.3), low = rim(0.55, -h, 0.5), uv = [[0, 0, 1, 1], [1, 0, 1, 1], [1, 1, 1, 1], [0, 1, 1, 1]];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    s.tri([0, 0.12, 0], top[j], top[i], TURF, 0, uv.slice(0, 3)); s.quad(top[i], top[j], mid[j], mid[i], SOIL, 0, uv); s.quad(mid[i], mid[j], low[j], low[i], DEEP, 0, uv); s.tri([0, -h * 1.05, 0], low[i], low[j], DEEP, 0, uv.slice(0, 3));
  }
};
const clod = (salt) => (s) => s.shard([0, -0.5, 0], [0.15, 0.55, 0.1], 0.62, { n: 5, at: 0.55, base: 0.7, paint: SOIL, blunt: 0.5, salt });
/** Bare earth, lumpy and low, where the turf is gone. */
const bed = (salt) => (s) => { for (let i = 0; i < 7; i++) { const a = i * 2.4 + salt, d = 1.5 * Math.sqrt(i / 7); s.shard([Math.cos(a) * d, -0.7, Math.sin(a) * d * 1.1], [Math.cos(a) * d * 1.05, 0.12 + 0.2 * rnd(i + salt), Math.sin(a) * d * 1.1], 1.0 + 0.35 * rnd(i * 2 + salt), { n: 6, at: 0.8, base: 1.1, paint: DEEP, blunt: 0.7, salt: i + salt }); } };
const solid = (name, draw) => rig(name, [4, 1, 4], { all: draw }, () => [['all', frame()]], { size: 1.6, fill: 0.1 });
export const GROUND = [0, 1, 2].flatMap((i) => [solid(`slab ${i}`, slab(6 + (i % 2), 1.75 + 0.2 * i, 1.1, i * 7 + 1)), solid(`clod ${i}`, clod(i * 3 + 1)), solid(`bed ${i}`, bed(i * 4 + 1))]);

const at = (x, z, up) => [x, G(x, z) + up, z];
/** A way under the ground from `a` to `b` ([x, z]), winding `wind` to either side: `to(s)` where `s` along it is, and `yaw(s)` the way it heads there. */
export function way(a, b, wind = 0) {
  const d = less(b, a), L = len(d), n = [-d[1] / L, d[0] / L], to = (s) => { const w = wind * Math.sin((s / L) * 6.2) * clamp(s / 12) * clamp((L - s) / 12); return mix(a, b, s / L).map((v, i) => v + n[i] * w); };
  return { L, to, yaw: (s) => { const p = to(s - 0.5), q = to(s + 0.5); return Math.atan2(p[0] - q[0], p[1] - q[1]); } };
}
/** The furrow along `w`, whoever makes it being `head` along it: it heaves up some way ahead, parts, and settles into two banks with bare earth between. `from` where it starts. */
export function furrow(w, head, from = 0) {
  const out = [];
  for (let s = from, i = Math.round(from / 2); s < Math.min(w.L, head + 8); s += 2, i++) {
    const q = head - s, [x, z] = w.to(s), yaw = w.yaw(s), right = [Math.cos(yaw), -Math.sin(yaw)], rise = ease((q + 7.5) / 7), fall = ease((q - 1.5) / 7);
    if (rise <= 0) continue;
    if (fall < 1) out.push({ model: `slab ${i % 3}`, at: at(x, z, mix(0.05, 1.9, rise) - 3.4 * fall), yaw: yaw + rnd(i), pitch: 0.22 * rise * (rnd(i + 2) - 0.5), roll: 0.3 * rise * (rnd(i + 4) - 0.5) }); // the crown of it: up, then down in
    if (q > 0) out.push({ model: `bed ${i % 3}`, at: at(x, z, -0.7 * (1 - ease(q / 5))), yaw: yaw + rnd(i + 9) * 3 });
    for (const k of [1, -1]) {
      const n = i * 2 + (k > 0 ? 1 : 0), r = rnd(n + 11), side = 2.3 + 0.5 * r + 0.9 * fall, up = 1.5 * rise - (0.75 + 0.35 * r) * fall, lean = 0.42 * rise + (0.3 + 0.35 * r) * fall, on = 1.2 * (rnd(n + 31) - 0.5);
      out.push({ model: `slab ${n % 3}`, at: at(x + right[0] * side * k - Math.sin(yaw) * on, z + right[1] * side * k - Math.cos(yaw) * on, up + 0.05), yaw: yaw + 0.5 * (r - 0.5), roll: -k * lean, pitch: 0.35 * rise * (rnd(n + 21) - 0.5), scale: 0.85 + 0.3 * r });
    }
  }
  return out;
}
/** Ground broken in a ring about `[x, z]`, `r` out: `up` (0 to 1) how far it has been forced up, `open` (0 to 1) how far it has fallen away from the middle; bare earth in the middle once open. */
export function burst([x, z], r, up, open, n = 11) {
  if (up <= 0) return [];
  const out = open > 0 ? Array.from({ length: 9 }, (_, i) => { const a = i * 2.4, d = r * 0.8 * Math.sqrt(i / 9); return { model: `bed ${i % 3}`, at: at(x + Math.sin(a) * d, z + Math.cos(a) * d, -0.7 * (1 - ease(open * 2))), yaw: a }; }) : [];
  for (const [row, m] of [[0, n], [1, Math.round(n * 0.6)]]) for (let i = 0; i < m; i++) {
    const h = rnd(i * 3 + row * 17), a = ((i + 0.4 * h) / m) * 2 * Math.PI, d = r * (row ? 0.42 : 0.95) * (1 + (row ? 1.75 : 0.42) * ease(open) * (0.85 + 0.3 * h)), lift = up * (row ? 2.3 : 1.2) * (0.8 + 0.4 * h) * (1 - ease(open)) + (0.25 + 0.4 * h) * ease(open);
    out.push({ model: `slab ${(i + row) % 3}`, at: at(x + Math.sin(a) * d, z + Math.cos(a) * d, lift), yaw: a, pitch: up * (row ? 0.25 : 0.4) + ease(open) * (0.45 + 0.4 * h), scale: 1 + 0.35 * h });
  }
  return out;
}
/** Clods thrown: `list` of `[second, from, how fast ([x, y, z])]`: in the air, then lying where each came down. */
export function clods(list, t) {
  return list.flatMap(([t0, p, v], i) => {
    const d = t - t0; if (d < 0) return [];
    const g = 42, y0 = p[1] - G(p[0], p[2]), T = (v[1] + Math.sqrt(v[1] ** 2 + 2 * g * Math.max(0, y0))) / g, q = Math.min(d, T), x = p[0] + v[0] * q, z = p[2] + v[2] * q, turn = q * (4 + 5 * rnd(i));
    return [{ model: `clod ${i % 3}`, at: d < T ? [x, p[1] + v[1] * q - (g / 2) * q * q, z] : at(x, z, 0.1), yaw: i, pitch: turn, roll: turn * 0.6, scale: 0.55 + 0.75 * rnd(i + 3) }];
  });
}
