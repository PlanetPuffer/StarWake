// The digger's moves in tiles, a tenth of a second or so apart: `part` picks the one looked at
import { ARMY_A } from './army-a.js';
import { MOVERS, houndPose } from './movers.js';
import { GROUND, burst, clods, furrow, way } from './ground.js';
import { BREAKS, comesUp, goesAlong, goesIn, thrownOut } from './digging.js';
import { G, clamp, ease } from './field.js';
export const MODELS = [...MOVERS, ...GROUND];
const Y = G(0, 0), tile = (label, things, eye, look, fov = 42) => ({ label, things, eye, look, fov, near: [[look[0], look[2]], 40] });
const row = (title, n, gap, from, f, height = 210) => ({ title, height, shots: Array.from({ length: n }, (_, i) => f(from + i * gap)) });
const dig = (state) => ({ model: 'burrower', at: [0, Y, 0], state });
const into = (t) => tile(t.toFixed(1), [dig(goesIn(t)), ...burst([0, -3.6], 5.6, ease((t - 1.5) / 0.35), clamp((t - 1.7) / 1.6))], [34, 13, -14], [0, 4, 2]);
const up = (t) => tile(t.toFixed(1), [dig(comesUp(t)), ...burst([0, 0.5], 6, ease(t / 1.0), clamp((t - BREAKS) / 0.8))], [27, 13, -28], [0, 4, -2]);
const W = way([0, 0], [-70, 6], 5), along = (t) => { const s = 8 + 15 * t, [x, z] = W.to(s); return tile(t.toFixed(1), [{ model: 'burrower', at: [x, G(x, z), z], yaw: W.yaw(s), state: goesAlong(t) }, ...furrow(W, s)], [-22, 10, 34], [-26, 1, 0], 50); };
export const ROUND = { place: 'cairn', wide: 1800, rows: [row('in', 6, 0.3, 0.3, into), row('in, on', 6, 0.3, 2.1, into), row('along', 5, 0.35, 0.2, along), row('up', 6, 0.3, 0.6, up), row('up, on', 6, 0.3, 2.4, up), row('thrown', 6, 0.25, 0.1, (t) => tile(t.toFixed(2), [dig(thrownOut(t))], [-30, 12, 26], [2, 6, 2]))] };
