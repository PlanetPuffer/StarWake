// The pictures' places: how a thing that flies `way` is turned, a look at a model, the view from the seat. The sky is stood
// with its star behind the camera's right shoulder when it looks along -z, and nothing else in that half of it.
import { fxAt } from './fx.js';

export const SKY = ['rose', 2.57], FILL = 1.2;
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
