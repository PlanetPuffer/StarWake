// The pictures' places: how a thing that flies `way` is turned, a look at a model, the view from the seat. The sky is stood
// with its star behind the camera's right shoulder when it looks along -z, and nothing else in that half of it.
import { add, fxAt } from './fx.js';
import { lerp } from './shapes.js';

export const SKY = ['rose', 2.57], FILL = 1.2; // (the first round's lamp: the second is lit as the game is, by the star alone)
export const sub = (a, b) => a.map((v, i) => v - b[i]), len = (a) => Math.hypot(...a), unit = (a) => a.map((v) => v / (len(a) || 1));
/** Yaw and pitch of a thing that points `way`. */
export const heading = (way) => { const [x, y, z] = unit(way); return { yaw: Math.atan2(-x, -z), pitch: Math.asin(Math.max(-1, Math.min(1, y))) }; };
/** Where `path(t)` is and how it points along itself. */
export const along = (path, t) => ({ at: path(t), ...heading(sub(path(t + 0.05), path(t - 0.05))) });
export const SHIP = 'your ship';
/** A picture of `things` from `eye` to `look`. */
export const view = (things, eye, look, fov = 40, fx = null, more = {}) => ({ things: fx ? [...things, fxAt(fx)] : things, eye, look, fov, fill: FILL, ...more });
/** A model turned `yaw` (its bow to the camera at Math.PI), from `dir`, `far` off, `with` other things, your ship at `ship`. */
export const near = (name, dir, far, state = {}, { yaw = Math.PI, pitch = 0, roll = 0, look = [0, 0, 0], fov = 40, ship = null, fx = null } = {}) => {
  const d = unit(dir);
  return view([{ name, at: [0, 0, 0], yaw, pitch, roll, state }, ...(ship ? [{ name: SHIP, at: ship, yaw: 0.5 }] : [])], d.map((v, i) => look[i] + v * far), look, fov, fx);
};
/** From the pilot's seat, `far` off: the whole of their screen. */
export const seat = (name, far, state, { yaw = Math.PI + 0.7, roll = 0, pitch = 0 } = {}) => view([{ name, at: [0, 0, -far], yaw, pitch, roll, state }], [0, 26, 0], [0, 0, -far], 56);

export const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
/** A smooth way through `keys` ([t, [x, y, z]]). */
export const way = (keys) => (t) => {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const g = (n) => keys[Math.min(keys.length - 1, Math.max(0, n))], [a, b] = [g(i), g(i + 1)], d = b[0] - a[0], u = (t - a[0]) / d;
  const slope = (n) => { const [p, q] = [g(n - 1), g(n + 1)]; return sub(q[1], p[1]).map((v) => (v / (q[0] - p[0] || 1)) * d); }, m = slope(i), n = slope(i + 1);
  return a[1].map((v, k) => (2 * u ** 3 - 3 * u ** 2 + 1) * v + (u ** 3 - 2 * u ** 2 + u) * m[k] + (-2 * u ** 3 + 3 * u ** 2) * b[1][k] + (u ** 3 - u ** 2) * n[k]);
};
/** Your ship where `path` has it at `t`, banked into its turn, its engines lit. */
export function pilot(path, t, fx, burn = 1) {
  const at = path(t), v = sub(path(t + 0.08), path(t - 0.08)), then = sub(path(t + 0.35), path(t + 0.2)), h = heading(v), side = Math.atan2(-then[0], -then[2]) - h.yaw;
  const back = unit(v).map((x) => -x);
  for (const s of [1, -1]) { const e = add(add(at, back, 5), [Math.cos(h.yaw) * 1.6 * s, 0, -Math.sin(h.yaw) * 1.6 * s]); (fx.beam ??= []).push([e, add(e, back, 2 + 5 * burn), 0.2, 0x4f9fff, 0.3]); (fx.glow ??= []).push([e, 1.9, 0x4f9fff, 0.45]); }
  return { name: SHIP, at, ...h, roll: Math.max(-1.2, Math.min(1.2, side * 4)) };
}
