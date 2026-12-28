// What the large picture of each look is: it at work, over one of the places it comes to, from just behind your ship.
import { STATES, UNIT, glow, yours } from './models.js';

/** `at` off your ship and `yaw`ed: a fort at [0, up, 0], your ship as `yours` puts it (`ship`), raiders ([role, place, yaw]) going for you. */
export function large(id, side, { place, up, eye, look = [0, 0, 0], ship, raiders = [], state = {}, more = [], lights = [], bolts = [], effects = [], fov = 52, turn = {} }) {
  const s = { ...STATES.working(id), ...state }, off = ([x, y, z]) => [x, up + y, z];
  const you = yours(off(eye), off(look), ship);
  return { place: 'space', rows: [{ height: 875, shots: [{
    place,
    label: '', eye: off(eye), look: off(look), fov, state: {},
    things: [{ model: id, at: [0, up, 0], state: s, ...turn }, you, ...raiders.map(([role, at, yaw, roll = 0]) => ({ model: `${side} ${role}`, at: off(at), yaw, roll })), ...more.map((m) => ({ ...m, at: off(m.at) }))],
    lights: [...glow(id, s), ...lights.map((l) => ({ ...l, at: l.at.map((v) => v * UNIT), on: 0 }))], bolts: bolts.map((b) => ({ ...b, at: off(b.at) })), effects: effects.map((e) => ({ ...e, at: off(e.at) })),
  }] }] };
}
/** A burst of `n` enemy shots from `a` toward `b`. */
export const burst = (a, b, n, from = 0.12, to = 0.8) => { const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d); return Array.from({ length: n }, (_, i) => { const t = from + ((to - from) * i) / (n - 1); return { at: a.map((v, j) => v + d[j] * t), way: d.map((v) => (v / l) * 300), owner: 'enemy', kind: 'bolt' }; }); };
