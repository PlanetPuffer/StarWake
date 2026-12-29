// What the digger does: into the ground, along under it, up out of it, and thrown out of it by a rocket. Each gives its pose (movers.js diggerPose)
// about a place on the ground, -z the way it goes, and the ground its own broken pieces (ground.js).
import { clamp, ease, mix } from './field.js';

/** The value at `t` of `keys` ([[second, value], ...]), eased from each to the next. */
export const keyed = (keys, t) => { const i = keys.findIndex(([at]) => at > t); if (i === 0) return keys[0][1]; if (i < 0) return keys.at(-1)[1]; const [a, u] = keys[i - 1], [b, v] = keys[i]; return mix(u, v, ease((t - a) / (b - a))); };
const later = (keys, by) => keys.map(([t, v]) => [t + by, v]), other = (keys) => keys.map(([t, [x, y, z]]) => [t, [-x, y, z]]);
/** A drill that starts at `from`, up to speed in 0.8 of a second. */
const spun = (t, from) => { const d = t - from; return d < 0 ? 0 : 15 * (d < 0.8 ? (d * d) / 1.6 : d - 0.4); };

// In: it rears with its drill running, comes down on the ground, and pulls itself under, a spade at a time.
const IN = {
  y: [[0, 4.6], [0.5, 4.5], [1.1, 8.0], [1.25, 8.0], [1.55, 5.0], [1.75, 4.7], [2.25, 1.6], [2.45, 1.4], [2.95, -2.6], [3.15, -2.8], [3.75, -9]],
  z: [[0, 10], [0.5, 10.4], [1.1, 10.8], [1.25, 10.8], [1.55, 7.0], [1.75, 6.8], [2.25, 3.4], [2.45, 3.0], [2.95, -1.4], [3.15, -1.9], [3.75, -6]],
  tip: [[0, 0.12], [0.5, 0.06], [1.1, 0.72], [1.25, 0.72], [1.55, -0.6], [2.25, -0.85], [2.95, -0.98], [3.75, -0.85]],
  right: [[0, [5, 0, 3]], [0.55, [5, 0, 3]], [1.1, [5.6, 10.5, 2]], [1.25, [5.6, 10.5, 2]], [1.55, [5.4, 0, -3]], [2.25, [5.4, 0, -3]], [2.55, [7.5, 4.6, -1.5]], [2.9, [5.2, 0, -7]], [3.4, [5.2, 0, -7]], [3.8, [4.2, -7, -7]]],
  left: [[0, [-5, 0, 3]], [0.6, [-5, 0, 3]], [1.15, [-5.6, 10.5, 2]], [1.3, [-5.6, 10.5, 2]], [1.75, [-7.5, 6.5, 0]], [2.2, [-5.4, 0, -3.8]], [2.95, [-5.4, 0, -3.8]], [3.15, [-6.2, 1.6, -3]], [3.6, [-4.2, -6, -4]]],
  foot: [[0, [3.4, 0, 16]], [1.55, [3.4, 0, 16]], [1.95, [3.6, 2.6, 14.4]], [2.35, [3.4, 0, 11]], [2.7, [3.4, 0.2, 10.4]], [3.1, [3.2, 3, 8]], [3.7, [2.6, -5, 3]]],
};
export const IN_FOR = 3.8;
export const goesIn = (t) => ({ at: [0, keyed(IN.y, t), keyed(IN.z, t)], turn: [keyed(IN.tip, t), 0, 0.09 * Math.sin((t - 1.55) * 4.6) * clamp((t - 1.55) * 3) * clamp((3.6 - t) * 2)], spin: spun(t, 0.45), hands: [keyed(IN.right, t), keyed(IN.left, t)], feet: [keyed(IN.foot, t), keyed(other(later(IN.foot, 0.22)), t)] });
/** Under it: its back just breaks the ground, its drill and its hands at work below. */
export const goesAlong = (t) => ({ at: [0, -3.0 + 0.18 * Math.sin(t * 5), 0], turn: [0.03 * Math.sin(t * 5 + 1), 0, 0.04 * Math.sin(t * 5)], spin: 15 * t, hands: [{ own: [3.6, -5, -11 + Math.sin(t * 5)] }, { own: [-3.6, -5, -11 - Math.sin(t * 5)] }], feet: [{ own: [3, -3, 9] }, { own: [-3, -3, 9] }] });
// Up: the drill breaks through, a hand and then the other takes hold of the rim, and it hauls itself out in two pulls and shakes.
const UP = {
  y: [[0, -19], [0.9, -14.5], [1.5, -5.4], [2.2, -5.0], [2.8, 0.6], [3.0, 0.4], [3.6, 4.7]],
  z: [[0, 1.5], [2.2, 1.5], [2.8, -0.4], [3.0, -0.6], [3.6, -4.6]],
  tip: [[0, 1.28], [1.5, 1.24], [2.2, 1.16], [2.8, 0.82], [3.0, 0.74], [3.65, 0.12]],
  right: [[0, [3, -16, 0]], [1.4, [3.8, -5, -1]], [1.75, [6, 6.5, -1.5]], [2.0, [6.2, 0.7, -4]], [2.95, [6.2, 0.7, -4]], [3.2, [6.4, 3, -8]], [3.45, [5, 0, -11.8]]],
  left: [[0, [-3, -16, 0]], [1.6, [-3.8, -5, -1]], [1.95, [-6, 6.5, -1.5]], [2.2, [-6.2, 0.7, -4]], [3.2, [-6.2, 0.7, -4]], [3.5, [-6.4, 3, -8]], [3.75, [-5, 0, -11.8]]],
  foot: [[0, [2.6, -22, 5]], [2.3, [2.8, -11, 4]], [2.8, [3.2, -4.5, 4]], [3.1, [4, 2, 4.4]], [3.4, [3.4, 0, 1.2]]],
};
export const UP_FOR = 3.8, BREAKS = 1.05, SHAKES = 3.95;
export const comesUp = (t) => { const s = clamp(1 - (t - SHAKES) / 0.85) * (t > SHAKES ? 1 : 0), roll = 0.2 * Math.sin((t - SHAKES) * 25) * s; return { at: [0, keyed(UP.y, t), keyed(UP.z, t)], turn: [keyed(UP.tip, t) + 0.1 * s, 0.5 * roll, roll], spin: 15 * Math.min(t, 3) + (t > 3 ? 6 * (1 - Math.exp(-(t - 3) * 2.5)) : 0), hands: [keyed(UP.right, t), keyed(UP.left, t)], feet: [keyed(UP.foot, t), keyed(other(later(UP.foot, 0.2)), t)] }; };
/** Thrown out: up and over onto its back, `t` seconds after it was hit; it lies there cracked, its hands at the air. */
export const THROWN_FOR = 1.15;
export const thrownOut = (t) => {
  const T = THROWN_FOR, q = Math.min(t / T, 1), after = Math.max(0, t - T), rock = Math.exp(-after * 2.2) * Math.sin(after * 9) * 0.3, hop = after < 0.34 ? 1.3 * Math.sin((Math.PI * after) / 0.34) : 0, reach = (k) => ({ own: [k * (6.8 + 0.8 * Math.sin(t * 7 + k)), 3.2 + 2.2 * Math.sin(t * 6.3 + 2 * k), -5 + 2.4 * Math.sin(t * 5.1 + k)] }), kick = (k) => ({ own: [k * 3.6, -4.8 + 1.0 * Math.sin(t * 8 + 2 * k), 7 + 1.6 * Math.sin(t * 7 + k)] });
  return { at: [4.5 * q + 1.2 * ease(after * 2.5), mix(-2.9, 3.7, q) + 34 * q * (1 - q) + hop, 5 * q + 1.5 * ease(after * 2.5)], turn: [0.5 * Math.sin(Math.PI * q), 0.9 * q, -2.75 * ease(q) + rock], spin: 15 * T * (1 - Math.exp(-t * 1.2)), hands: [reach(1), reach(-1)], feet: [kick(1), kick(-1)], crack: 9 };
};
