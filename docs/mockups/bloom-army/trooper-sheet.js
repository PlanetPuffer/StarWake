// The Bloom's common soldier in four takes, for the owner: all four side by side with their outlines and crowds, then two takes to a sheet.  npm run round -- docs/mockups/bloom-army/trooper-sheet.js <out>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { FLAK, GUN, GUNS, add, on, rnd, unit, less } from './field.js';
import { MOUTH, SCALE, TROOPERS } from './troopers.js';
import { AMBER, CROWD, HOT, SHOT, WEST, firesAt, from, mouth, shotLights, shotThing, trooper } from './trooper-crowd.js';

const TANK = 'attacker hegemony tank', IDS = ['hooded', 'bell', 'cloaked', 'half'], HIGH = 115;
const NAMES = { hooded: '1. The hooded: a hood of shell over one lit eye, a grown gun, a great hook', bell: '2. The bell: a bud of shell on three thick legs, eye and gun under its rim', cloaked: '3. The folded: shut in four blades of shell, which part when it fires', half: '4. The half shell: half its hatching shell grown to one arm, a gun to the other' }, SHORT = { hooded: '1. The hooded (our pick)', bell: '2. The bell', cloaked: '3. The folded', half: '4. The half shell' };
export const MODELS = [...TROOPERS, SHOT, ...ALL.filter((m) => [TANK, GUN, FLAK].includes(m.name))];
// Stood by itself on a flat piece of the plain, away from the wall; `turn` its own from facing you.
const SPOT = [150, 40], here = (p) => add(on(...SPOT), p), one = (id, state, yaw = WEST) => ({ model: id, at: here([0, 0, 0]), yaw, scale: SCALE[id], state: { walk: 0.05, breath: 1.2, ...state } });
const seen = (label, things, eye, look, more = {}) => ({ label, things, eye: here(eye), look: here(look), fov: 34, near: [SPOT, 26], ...more });
const REST = { hooded: 0.45, bell: 0.4, cloaked: 0.12, half: 0.45 };
const front = (id, label) => seen(label, [one(id, { aim: REST[id], look: -0.5 })], [-13.4, 4.6, id === 'half' ? -4.0 : 5.2], [0, 3.0, 0]);
const behind = (id) => seen('From behind', [one(id, { aim: REST[id] })], [11.5, 6.6, 8.5], [0, 2.9, 0]);
const above = (id) => seen('From the air, 60 off', [0, 1, 2, 3, 4].map((i) => ({ ...one(id, { walk: 0.3 * i, aim: 0.5, look: [0, 1, -1, 0.5, -0.5][i] }, WEST + [0.1, -0.2, 0.25, 0, -0.1][i]), at: here([[0, 0, 0], [8, 0, 7], [9, 0, -8], [-9, 0, 9], [-6, 0, -9]][i]) })), [36, 40, 26], [0, 1, 0], { fov: 24 });
const fires = (id) => { const k = SCALE[id], m = MOUTH[id].map((v) => v * k), a = [m[2], m[1], -m[0]], bolt = (d) => here(add(a, [-1, 0.03, 0], d)), way = [-1, 0.03, 0]; return seen('Fires: a short amber bolt', [one(id, { aim: 1, kick: 0.45, charge: 0.3, look: -0.4 }), shotThing(bolt(5.4), way)], [-10.5, 5.2, id === 'half' ? 11 : 12.5], [-3.6, 3.0, 0], { fov: 38, lights: [{ at: bolt(-0.1), color: HOT, size: 2.6 }, { at: bolt(0.4), color: AMBER, size: 5 }, ...shotLights(bolt(5.4), way)], effects: [{ do: 'flame', at: bolt(0.3), color: AMBER, size: 0.8, life: 0.2, light: 1.2, ago: 0.04 }], fresh: true }); };
const BLOWS = { hooded: { q: 0.42, label: 'Strikes: the hook, from over its head', tank: -9.9, hit: [-4.9, 3.8, 1.2], eye: [-9, 5.6, 17] }, bell: { q: 0.36, label: 'Strikes: rears up and stamps', tank: -11.2, hit: [-5.6, 1.6, -1.8], eye: [-2, 6, -16.5] }, cloaked: { q: 0.52, label: 'Strikes: a blade of its shell sweeps across', tank: -9.8, hit: [-4.8, 3.6, -1.0], eye: [-1, 7, -16.5] }, half: { q: 0.52, label: 'Strikes: the edge of its shell comes down', tank: -10.6, hit: [-5.2, 4.0, 0.8], eye: [-1.5, 6.5, 17] } };
const strikes = (id) => { const { q, label, tank, hit, eye } = BLOWS[id]; return seen(label, [one(id, { walk: null, strike: q, aim: 0.2 }), { model: TANK, at: here([tank, 0, 0]), yaw: 0, roll: 0.05 }], eye, [-4.4, 3.4, 0], { fov: 40, effects: q < 0.43 ? [] : [{ do: 'spray', at: here(hit), color: 0xffb060, light: 0.7, ago: 0.1 }, { do: 'debris', at: here(hit), size: 3.5, ago: 0.2 }], fresh: true }); };
// The crowd, a few seconds into its walk; a third of it has just fired. A navy's tank that did not get away is among them, for size.
const T = 2.3, WRECK = { model: TANK, at: on(9, 13), yaw: 2.3, roll: 0.06 }, clear = CROWD.filter((c) => Math.hypot(c.x - 7.5 * 1 - 9, c.z - 13) > 11);
const crowd = (id, label, { eye, look, fov = 46 }) => {
  const all = clear.map((c) => [c, firesAt(c, T + 1)]), shots = all.flatMap(([c, f]) => f.flatMap((s) => { const d = (T - s) * 150, a = d > 0 && d < 130 ? mouth(id, c, s) : null, way = a && unit(less(on(-154, c.z * 1.3 + 40 * (rnd(c.x) - 0.5), 14), a)); return a ? [[add(a, way, d), way]] : []; }));
  return { label, things: [...GUNS, WRECK, ...all.map(([c, f]) => trooper(id, c, T, { shots: f })), ...shots.map(([p, w]) => shotThing(p, w))], eye, look, fov, near: [[0, 0], 75], lights: shots.flatMap(([p, w]) => shotLights(p, w)), effects: [{ do: 'soot', at: add(WRECK.at, [0, 7, 0]), size: 4, life: 3, ago: 0.9 }, { do: 'soot', at: add(WRECK.at, [0.5, 7, 0]), size: 3.4, life: 3, ago: 0.4 }, { do: 'flame', at: add(WRECK.at, [0, 7, 0]), color: 0xffa040, size: 1.6, life: 0.5, ago: 0.1 }], fresh: true };
};
const AIR = { eye: [66, 52, 62], look: [-6, 0, -2], fov: 44 }, LOW = { eye: [-47, 7, 27], look: [4, 3.4, -6], fov: 46 };
const LINE = [TANK, ...IDS].map((model, i) => ({ model, at: [0, HIGH, -28 + 13.6 * i + (i ? 2 : 0)], yaw: WEST - 0.5, scale: SCALE[model] ?? 1, state: { aim: model === 'cloaked' ? 0.35 : 0.9, walk: 0.1, breath: 1 } })), side = { eye: [-115, HIGH + 11, 0], look: [0, HIGH + 4.2, 0], fov: 21, clear: true };
const FAR = { ...side, eye: [-86, HIGH + 80, 0], look: [0, HIGH + 3, 0], fov: 23 };
const take = (id) => [{ title: NAMES[id], height: 440, font: 26, shots: [front(id, 'From the front'), behind(id), above(id)] }, { height: 440, font: 26, shots: [fires(id), strikes(id)] }, { height: 560, font: 26, shots: [crowd(id, 'About thirty of them, from the ground', LOW)] }, { height: 640, font: 26, shots: [crowd(id, 'And from the air', AIR)] }];
export const ROUND = { place: 'cairn', wide: 1500, rows: [
  { title: "The Bloom's common soldier: four takes", height: 520, font: 30, shots: IDS.slice(0, 2).map((id) => front(id, SHORT[id])) }, { height: 520, font: 30, shots: IDS.slice(2).map((id) => front(id, SHORT[id])) },
  { title: "Beside a navy's tank, at one scale", height: 270, shots: [{ label: '', things: LINE, ...side }] }, { title: 'In outline: from the ground, and from the air', height: 270, shots: [{ label: '', things: LINE, ...side, outline: true }] }, { height: 270, shots: [{ label: '', things: LINE, ...FAR, outline: true }] },
  { title: 'A crowd of each, crossing the field to the wall', height: 440, font: 30, shots: IDS.slice(0, 2).map((id) => crowd(id, SHORT[id], AIR)) }, { height: 440, font: 30, shots: IDS.slice(2).map((id) => crowd(id, SHORT[id], AIR)) },
], alone: { '1-2': IDS.slice(0, 2).flatMap(take), '3-4': IDS.slice(2).flatMap(take) } };
