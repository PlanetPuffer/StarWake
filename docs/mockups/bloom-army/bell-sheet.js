// The sheet of the Bloom's basic soldier, the bell, in its three ways of standing: each close, in a line of ten and in a crowd of thirty, beside a navy's tank.  npm run round -- docs/mockups/bloom-army/bell-sheet.js <out>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { FLAK, GUN, GUNS, add, less, on, rnd, unit } from './field.js';
import { BELLS, IDS, SCALE } from './bells.js';
import { ACID } from './beast.js';
import { CROWD, HOT, SHOT, WEST, firesAt, mouth, shotLights, shotThing, trooper } from './bell-crowd.js';

const TANK = 'attacker hegemony tank', HIGH = 115, NAMES = { three: '1. On three legs', four: '2. On four legs', skirt: '3. On its own skirt (our pick)' };
export const MODELS = [...BELLS, SHOT, ...ALL.filter((m) => [TANK, GUN, FLAK].includes(m.name))];
const SPOT = [150, 40], here = ([x, y, z]) => on(SPOT[0] + x, SPOT[1] + z, y), stood = (x, z, more = {}) => ({ x: SPOT[0] + x, z: SPOT[1] + z, turn: 0, beat: 0.05, pace: 1, breath: 1.1, big: 1, ...more });
const seen = (label, things, eye, look, more = {}) => ({ label, things, eye: here(eye), look: here(look), fov: 34, near: [SPOT, 26], ...more });
const front = (id) => seen('', [trooper(id, stood(0, 0), 0, { stands: true })], [-13.2, 5.0, 6.6], [0, 2.9, 0], { fov: 32 });
const behind = (id) => seen('Behind, from above', [trooper(id, stood(0, 0), 0)], [11.5, 10, 8.5], [0, 2.7, 0], { fov: 32 });
const fires = (id) => { const c = stood(0, 0), a = mouth(id, c, 0), way = [-1, 0.03, 0]; return seen('Fires', [trooper(id, c, 0.02, { shots: [0] }), shotThing(add(a, way, 5), way)], [-9.5, 5, 12], [-2.6, 3, 0], { fov: 38, lights: [{ at: add(a, way, 0.2), color: HOT, size: 3 }, { at: add(a, way, 0.5), color: ACID, size: 6 }, ...shotLights(add(a, way, 5), way)] }); };
const falls = (id, t, label) => seen(label, [trooper(id, stood(0, 0), 1 + t, { end: 1 })], [-10, 6, 11.5], [-2, 2.2, 0], { fov: 38 });
// Ten in a loose line over the unevenest of the plain, a tank among them.
const TEN = Array.from({ length: 10 }, (_, i) => ({ x: 52 + 5 * (rnd(i * 3) - 0.5), z: -98 + 9.4 * i + 2 * (rnd(i + 5) - 0.5), turn: 0.2 * (rnd(i + 9) - 0.5), beat: rnd(i + 2), pace: 1, breath: 6 * rnd(i), first: 9, gap: 9, big: 0.96 + 0.08 * rnd(i + 4) }));
const ten = (id) => ({ label: 'Ten in a line, on uneven ground', things: [...TEN.map((c) => trooper(id, c, 1)), { model: TANK, at: on(33, -88), yaw: WEST + 0.35 }], eye: on(8, -74, 11), look: on(50, -57, 1.5), fov: 40, near: [[48, -58], 60] });
// About thirty, a few seconds into their walk; a third of them has just fired.
const T = 2.3, WRECK = { model: TANK, at: on(9, 13), yaw: 2.3, roll: 0.06 }, clear = CROWD.filter((c) => Math.hypot(c.x - 6 - 9, c.z - 13) > 11);
const crowd = (id, label, { eye, look, fov }) => {
  const all = clear.map((c) => [c, firesAt(c, T + 1)]), shots = all.flatMap(([c, f]) => f.flatMap((s) => { const d = (T - s) * 150, a = d > 0 && d < 130 ? mouth(id, c, s) : null, way = a && unit(less(on(-154, c.z * 1.3 + 40 * (rnd(c.x) - 0.5), 14), a)); return a ? [[add(a, way, d), way]] : []; }));
  return { label, things: [...GUNS, WRECK, ...all.map(([c, f]) => trooper(id, c, T, { shots: f })), ...shots.map(([p, w]) => shotThing(p, w))], eye, look, fov, near: [[0, 0], 75], lights: shots.flatMap(([p, w]) => shotLights(p, w)) };
};
const AIR = { eye: [58, 44, 56], look: [-4, 0, -2], fov: 42 }, LOW = { eye: on(-45, 25, 6.4), look: on(2, -6, 3.2), fov: 44 };
const LINE = [TANK, ...IDS].map((model, i) => ({ model, at: [0, HIGH, -24 + 14.5 * i + (i ? 3 : 0)], yaw: WEST - (model === 'three' ? 0.95 : 0.5), scale: SCALE[model] ?? 1, state: {} })), side = { eye: [-115, HIGH + 11, 0], look: [0, HIGH + 4.0, 0], fov: 18, clear: true };
const each = (title, height, f) => ({ ...(title && { title }), height, font: 24, shots: IDS.map(f) }), says = (words) => (id, i) => (i ? '' : words);
export const ROUND = { place: 'cairn', wide: 1500, rows: [
  { ...each('The basic soldier: the bell. A hard shell, a lit rim, and no longer on two legs', 480, (id) => ({ ...front(id), label: NAMES[id] })), font: 28 },
  { title: "Beside a navy's tank, at one scale", height: 260, shots: [{ label: '', things: LINE, ...side }] }, { height: 220, shots: [{ label: '', things: LINE, ...side, outline: true }] },
  each('What it does', 340, (id, i) => ({ ...fires(id), label: says('Fires')(id, i) })), each(null, 340, (id, i) => ({ ...behind(id), label: says('Behind, from above')(id, i) })),
  each(null, 260, (id, i) => falls(id, 0.4, says('Hit too often, it drops on its rim')(id, i))), each(null, 260, (id, i) => falls(id, 1.05, says('its shell comes apart')(id, i))), each(null, 260, (id, i) => falls(id, 2.2, says('and lies where it fell')(id, i))),
  each('Ten in a line, on uneven ground', 300, (id) => ({ ...ten(id), label: '' })), each('About thirty, from the ground', 340, (id) => crowd(id, '', LOW)), each('And from your ship', 420, (id) => crowd(id, '', AIR)),
] };
