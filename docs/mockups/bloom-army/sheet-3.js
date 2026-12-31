// The sheet of the three that shoot from the ground.  npm run round -- docs/mockups/bloom-army/sheet-3.js <out>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { MOVERS } from './movers.js';
const TANK = 'attacker hegemony tank', HIGH = 115, AMBER = 0xff8a30;
export const MODELS = [...MOVERS, ...ALL.filter((m) => m.name === TANK)];
const one = (label, model, eye, look, state = {}, more = {}) => ({ label, things: [{ model, at: [0, 0, 0], state }], eye, look, fov: 40, ...more });
const three = (title, what, model, front, side, behind, look, act) => [{ title, height: 520, font: 28, shots: [one(what, model, front, look)] }, { height: 330, font: 26, shots: [one('Side', model, side, look), one('Behind', model, behind, look), one(act[0], model, act[1], act[2], act[3], act[4])] }];
const streak = (a, d, n, size) => Array.from({ length: n }, (_, i) => ({ at: a.map((v, k) => v + d[k] * i), size: size * (1 - (0.5 * i) / n), color: i ? AMBER : 0xffe0b0 }));
const ROW = [[TANK, 0], ['ram', 30], ['longhorn', 66], ['lobber', 104], ['sky guard', 134], ['runner', 158]], line = ROW.map(([model, x]) => ({ model, at: [79 - x, HIGH, 0], yaw: 0.9, state: {} })), side = { eye: [0, HIGH + 18, -210], look: [0, HIGH + 7, 0], fov: 29, clear: true };
export const ROUND = { place: 'desert', wide: 1500, rows: [
  ...three('The longhorn: fires dead straight at walls, vehicles and low ships', 'One great horn of a gun, tail to muzzle, on four short legs', 'longhorn', [-32, 13, -33], [50, 9, -3], [27, 17, 35], [0, 6, -4], ['Its gun kicks back', [-50, 13, -12], [0, 7, -10], { kick: 0.9, charge: 1 }, { fov: 52, lights: streak([0, 8.4, -19], [0, 0, -2.4], 12, 13) }]),
  ...three('The lobber: shells the wall from far off, in a high arc', 'Five plates of shell round a gun; its powder caged behind', 'lobber', [-30, 17, -38], [42, 11, 0], [22, 18, 32], [0, 7, 0], ['It squats and lobs a shell', [-42, 13, 14], [0, 14, -5], { kick: 1, charge: 1 }, { fov: 58, things: [{ model: 'lobber', at: [0, 0, 0], state: { kick: 1, charge: 1 } }, { model: 'shell', at: [0, 31, -15.5], pitch: 0.95, scale: 1.5, state: { charge: 1 } }], lights: streak([0, 29, -14], [0, -1.7, 1.15], 8, 13) }]),
  ...three('The sky guard: six quills that burst in the air about you', 'It lights from the root up before it fires', 'sky guard', [-28, 13, -36], [40, 11, 0], [21, 15, 30], [0, 8.4, 0], ['Turned on a ship, alight', [-30, 8, 22], [0, 8, 0], { turn: 1.1, charge: 1 }, { fov: 50 }]),
  { title: 'At one scale: a navy\'s tank, bulwark, longhorn, lobber, sky guard, runner', height: 300, shots: [{ label: '', things: line, ...side }] },
  { title: 'The same in outline', height: 280, shots: [{ label: '', things: line, ...side, outline: true }] },
] };
