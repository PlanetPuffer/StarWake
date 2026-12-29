// The moves in tiles, some tenths of a second apart: the runner's attack, the digger on its feet again, on foot, and at a wall.
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { attack } from './biting.js';
import { bores, plods, rightsItself } from './digging.js';
import { MOVERS } from './movers.js';
import { G, clamp } from './field.js';
import { WALLS, YAW, onWall, wall } from './wall.js';
const TANK = 'attacker hegemony tank';
export const MODELS = [...MOVERS, ...WALLS, ...ALL.filter((m) => m.name === TANK)];
const Y = G(0, 0), tile = (label, things, eye, look, fov = 42) => ({ label, things, eye, look, fov, near: [[look[0], look[2]], 40] }), row = (n, from, gap, f, height = 230) => ({ height, shots: Array.from({ length: n }, (_, i) => f(from + i * gap)) });
const bite = (t) => tile(t.toFixed(2), [{ model: 'runner', at: [0, Y, 0], state: attack(t, { far: 15, high: 6.2, hold: [-4, 5.4] }) }, { model: TANK, at: [0, Y, -19], yaw: Math.PI / 2 }], [30, 10, -8], [0, 4, -9]);
const right = (t) => tile(t.toFixed(2), [{ model: 'burrower', at: [0, Y, 0], state: rightsItself(t) }], [-28, 12, 26], [8, 5, 5]);
const plod = (t) => tile(t.toFixed(2), [{ model: 'burrower', at: [0, Y, -6 * t], state: plods(6 * t, { hurt: true }) }], [-30, 9, -14], [0, 5, -4]);
const OFF = 22, bore = (t) => tile(t.toFixed(2), [{ model: 'burrower', at: onWall(0, 0, OFF), yaw: YAW, state: bores(t, { off: OFF - 7 }) }, ...wall({ split: clamp((t - 1.5) / 3.2), gone: t - 4.7 })], onWall(26, 12, 34), onWall(0, 6, 10), 50);
export const ROUND = { place: 'cairn', wide: 1800, rows: [row(6, 0.1, 0.33, bite), row(6, 2.08, 0.42, bite), row(6, 1.6, 0.25, right), row(6, 0, 0.24, plod), row(5, 0.5, 0.75, bore, 280), row(5, 4.1, 0.4, bore, 280)] };
