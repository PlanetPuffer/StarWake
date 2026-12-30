// Cairn's plain as these films use it: its ground, the wall's guns and their fire, and small reckoning. Its nothing is the ground at (420, -10), east of the wall.
import { topAt } from '../../../src/gen/baseplan.js';

export const EARTH = 0xb08a62, GUN = 'defence quad', FLAK = 'defence flak';
// ---------- the ground, the sky, and what moves on them ----------
export const HERE = topAt(420, -10), G = (x, z) => topAt(420 + x, -10 + z) - HERE, on = (x, z, up = 0) => [x, G(x, z) + up, z];
export const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), len = (a) => Math.hypot(...a), less = (a, b) => add(a, b, -1), mix = (a, b, t) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * t) : a + (b - a) * t);
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = (t) => { const x = clamp(t); return x * x * (3 - 2 * x); }, rnd = (n) => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5; return x - Math.floor(x); };
export const unit = (v) => v.map((x) => x / len(v)), notch = (v, n) => Math.round(clamp(v) * n) / n;
/** Turned so that its own up lies along `up`. */
export const upright = (up) => { const [x, y, z] = unit(up); return { pitch: Math.acos(clamp(y, -1, 1)), yaw: Math.atan2(x, z) }; };
/** Turned to look along `way`, on the level or not. */
export const facing = (way) => ({ yaw: Math.atan2(-way[0], -way[2]), pitch: Math.atan2(way[1], Math.hypot(way[0], way[2])) });
/** Where a camera is that is shaken by `hits` ([[second, how hard], ...]). */
export const shaken = (eye, t, hits) => { const k = hits.reduce((s, [at, hard]) => s + (t > at ? hard * Math.exp(-(t - at) * 3.2) : 0), 0); return add(eye, [Math.sin(t * 71), Math.sin(t * 83 + 1), Math.sin(t * 64 + 2)], k); };
export const shock = (t, at, p, wide = 130) => { const q = (t - at) / 0.75; return q > 0 && q < 1 ? [{ at: add(p, [0, 1.6, 0]), radius: 12 + wide * (1 - (1 - q) ** 2), color: 0xffd9a8, light: 0.8 * (1 - q) ** 2, turn: [Math.PI / 2, 0, 0], thick: 0.012 }] : []; };
/** A shot from `from` at `to`, left at `t0`, `speed` fast: where it is at `t` (nothing before it leaves and after it lands). */
export const round = (t, t0, from, to, speed, look) => { const way = unit(less(to, from)), d = (t - t0) * speed; return d >= 0 && d < len(less(to, from)) ? [{ at: add(from, way, d), way, ...look }] : []; };
export const lands = (t0, from, to, speed) => t0 + len(less(to, from)) / speed;
export const dust = (t, p, big = 1) => [[t, { do: 'billow', at: add(p, [0, 1, 0]), way: [0, 7, 0], size: 4 * big, life: 1.0 }], [t, { do: 'debris', at: add(p, [0, 1, 0]), size: 2.4 * big }], [t, { do: 'flame', at: add(p, [0, 1.5, 0]), color: 0xffc070, size: 6 * big, life: 0.16 }]];
// ---------- the wall's guns ----------
export const POSTS = [[-154, 122], [-128, -40], [-180, -140]], TOP = 17;
export const GUNS = POSTS.map(([x, z], i) => ({ model: i % 2 ? FLAK : GUN, at: on(x, z, TOP), yaw: -Math.PI / 2, scale: 1.25 }));
export const muzzle = (i) => on(POSTS[i][0] + 8, POSTS[i][1], TOP + 9), SHELL = { kind: 'turret', owner: 'player' };
/** The wall's fire from second `a` to `b` at what `target(t, n)` says, a shot each `every` seconds from post after post: what flies at `t`, and what bursts. */
export function barrage(a, b, every, target, posts = [0, 1, 2]) {
  const shots = []; for (let t = a, n = 0; t < b; t += every, n++) { const from = add(muzzle(posts[n % posts.length]), [0, rnd(n) * 2, (rnd(n + 4) - 0.5) * 5]), to = target(t + 0.35, n); if (to) shots.push([t, from, to]); }
  return { at: (t) => shots.flatMap(([t0, from, to]) => round(t, t0, from, to, 330, SHELL)), events: shots.flatMap(([t0, from, to]) => [[t0, { do: 'muzzle', at: from, color: 0xffd28a, light: 3 }], ...dust(lands(t0, from, to, 330), to, 1.2)]) };
}
