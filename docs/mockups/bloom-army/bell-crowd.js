// A crowd of one take of the bell (bells.js) on Cairn's plain, heading west for the wall: loose groups, no rows, no two in step. For the sheet and the film.
import { ACID, HEART } from './beast.js';
import { frame, rig } from './rig.js';
import { MOUTH, SCALE, STRIDE, feet } from './bells.js';
import { G, add, clamp, ease, on, rnd } from './field.js';

export const WEST = Math.PI / 2, HOT = HEART, PACE = 2.7; // how fast they come, a second
export const SHOT = rig('bloom shot', [1, 1, 4], { bolt: (s) => s.core([0, 0, 0], [0.26, 0.26, 1.7], { nu: 8, nv: 6, flow: 1 }) }, () => [['bolt', frame()]], { inner: ACID, second: HEART, size: 1, beat: 1.9 });
// Six knots of them, the middle of each and how many: near enough to be one attack, far enough apart to walk between.
const KNOTS = [[-6, -34, 5], [6, -8, 7], [-12, 16, 4], [14, 34, 6], [34, -26, 4], [38, 8, 6]];
/** Where each one starts, how it goes and when it fires: `[x, z]`, `turn` off due west, `beat` (where in its step), `pace`. */
export const CROWD = KNOTS.flatMap(([x, z, n], k) => Array.from({ length: n }, (_, i) => { const s = k * 13 + i * 3.7, a = i * 2.4 + k, r = i ? 5.2 + 3.1 * Math.sqrt(i) + 2 * rnd(s) : 0; return { x: x + Math.cos(a) * r * 1.15, z: z + Math.sin(a) * r, turn: 0.32 * (rnd(s + 1) - 0.5), beat: rnd(s + 2), pace: 0.88 + 0.24 * rnd(s + 3), breath: 6 * rnd(s + 4), first: 0.4 + 3.2 * rnd(s + 5), gap: 2.1 + 1.3 * rnd(s + 6), big: 0.95 + 0.1 * rnd(s + 7) }; }));
/** Where one is after `t` seconds. */
export const at = (c, t) => { const d = PACE * c.pace * t; return [c.x - Math.cos(c.turn) * d, c.z + Math.sin(c.turn) * d]; };
/** `p` in the drawing of one of `id` that stands at `[x, z]` turned `yaw`, in the world. */
export const from = (id, [x, z], yaw, [px, py, pz], big = 1) => { const k = SCALE[id] * big; return add(on(x, z), [k * (px * Math.cos(yaw) + pz * Math.sin(yaw)), k * py, k * (-px * Math.sin(yaw) + pz * Math.cos(yaw))]); };
/** What shots one of them fires till second `end`. */
export const firesAt = (c, end) => { const all = []; for (let t = c.first; t < end; t += c.gap) all.push(t, t + 0.42); return all; };
export const kicked = (t, shots, long = 0.35) => Math.max(0, ...shots.map((s) => (t < s ? 0 : clamp(1 - (t - s) / long) ** 1.6)));
/** One of the crowd as it stands at second `t`: walking on to `stop`, each foot on the ground as it lies there; it fires `shots`, its bore and eye on `watch` ([x, z]) if it has one, is struck at `hits` ([second, ...]) and dies at `end`. */
export function trooper(id, c, t, { shots = [], watch = null, stop = Infinity, up = 0.05, hits = [], end = Infinity, stands = false } = {}) {
  const now = Math.min(t, end), gone = Math.min(now, stop), p = at(c, stands ? 0 : gone), yaw = WEST + c.turn, k = SCALE[id] * c.big, round = STRIDE[id] * k, walk = c.beat + (PACE * c.pace * gone) / round, [s, co] = [Math.sin(yaw), Math.cos(yaw)], base = G(...p);
  const bear = watch ? Math.atan2(-(watch[0] - p[0]), -(watch[1] - p[1])) - yaw : 0, off = -Math.atan2(Math.sin(bear), Math.cos(bear)), look = watch ? clamp(2 * off, -1, 1) : Math.round(1.4 * Math.sin(now * 0.7 + c.breath)) * 0.6;
  const still = stands || now > stop + 0.4 ? null : walk;
  return { model: id, at: on(...p), yaw, scale: k, state: { walk: still, under: feet(id, still).map(([x, z]) => (G(p[0] + k * (x * co + z * s), p[1] + k * (-x * s + z * co)) - base) / k), look, aim: [clamp(off, -1, 1) * (id === 'skirt' ? 1 : 0.35), up], kick: kicked(now, shots), charge: 0.8 * Math.max(0, ...shots.map((h) => (now < h ? clamp(1 - (h - now) / 0.45) : 0))),
    jolt: Math.max(0, ...hits.map((h) => (now < h ? 0 : Math.exp(-(now - h) * 7) * Math.cos((now - h) * 14)))), ...(t > end && { fall: t - end, crack: 5, dead: Math.round(8 * clamp((t - end - 0.9) / 0.9)) / 10 }) } };
}
export const mouth = (id, c, t) => from(id, at(c, t), WEST + c.turn, MOUTH[id], c.big);
/** A shot in the air at `p` going `way`: the short green bolt, and its soft light. */
export const shotThing = (p, way) => ({ model: SHOT.name, at: p, yaw: Math.atan2(-way[0], -way[2]), pitch: Math.atan2(way[1], Math.hypot(way[0], way[2])) });
export const shotLights = (p, way) => [{ at: p, color: ACID, size: 4.2 }, { at: add(p, way, -1.6), color: ACID, size: 2.8 }];
