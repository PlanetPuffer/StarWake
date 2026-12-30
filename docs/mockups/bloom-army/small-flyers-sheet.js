// The three flyers (sky.js) at their last size, 1.2 times a navy's gunboat: beside your ship, a Dart and a gunboat at one scale, each close, and each 250 off in a fight with its shots.
// Over them the ground units on snow and sand, under them two of the Bloom's own ships beside a soldier and a gunner. It is the foot of units-sheet-3, a sheet of its own because it is not on Cairn:
//   npm run round -- docs/mockups/bloom-army/small-flyers-sheet.js docs/mockups/bloom-army
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { ACID, HEART } from './beast.js';
import { SHOT, shotThing } from './bell-crowd.js';
import { add, facing, less, rnd, unit } from './field.js';
import { BURNS, YOU, list, placeOn } from './flight.js';
import { SKY, gunMouth } from './sky.js';
import { SCALE as K, SOLDIER as S, UNITS } from './units.js';

const GUNBOAT = 'gunboat hegemony', DART = 'dart hegemony', O = [0, 0, 0], place = 'space';
export const MODELS = [...SKY, SHOT, ...UNITS, ...ALL.filter((m) => [GUNBOAT, DART, 'crescent', 'devilfish'].includes(m.name))];
const LINE = [[YOU, 29], [DART, 22.3], [GUNBOAT, 12.6], ['gunner', -0.6], ['striker', -14.6], ['shutter', -28.3]].map(([model, x]) => ({ model, at: [-x, 0, 0], yaw: 0.95 + Math.PI, state: { burn: 0 } })), side = { label: '', place, things: LINE, eye: [0.6, 5, 106], look: [0.6, 0, 0], fov: 21.5, clear: true };
const fires = (things) => things.flatMap(({ model, state }, i) => BURNS[model]?.(i, state) ?? []);
const close = (model, label, eye, state = {}) => { const things = [{ model, at: O, yaw: 0, state }]; return { label, place, things, eye, look: [0, 0, 0], fov: 32, lights: fires(things) }; };
// In a fight: it comes on 250 off, seen a seventh of your screen across, and fires past you.
const EYE = [0, 0, 250], AIM = [75, -16, 90], TURN = facing(unit([0.85, -0.1, 0.75])), bolt = (at, way, scale = 1.5) => ({ ...shotThing(at, way), scale });
const fight = (model, state, shots = [], lights = [], rings = []) => { const own = { model, at: O, ...TURN, state }, things = [own, ...shots.map(([at, way]) => bolt(at, way))]; return { label: '', place, things, eye: EYE, look: [9, -2, 0], fov: 56, zoom: 7, lights: [...fires([own]), ...shots.map(([at]) => ({ at, color: ACID, size: 4 })), ...lights], rings }; };
const from = (p) => placeOn({ at: O, ...TURN }, p), run = [0, 1, 2].flatMap((i) => list(4, (k) => { const a = from(gunMouth(i, [0, 0, -60], k % 2 ? 1 : -1)), way = unit(less(add(AIM, [6 * i - 6, 5 * (i % 2), 0]), a)); return [add(a, way, 4 + i * 4 + k * 13), way]; }));
const MUZZLES = [0, 1, 2].map((i) => from(gunMouth(i, [0, 0, -60], 1))), bore = from([0, 0, -6]), LINEWAY = unit(less(AIM, bore)), slug = add(bore, LINEWAY, 24);
const back = list(26, (i) => { const g = i * 2.4, r = 0.5 * Math.sqrt((i + 0.5) / 26), way = unit(add(add(LINEWAY, [Math.cos(g) * r, 0, 0]), [0, Math.sin(g) * r, 0])); return [add(O, way, 11 + 17 * rnd(i)), way]; });
// ---------- the ground units on other grounds; and all beside what the Bloom has already ----------
const other = (place, label, [X, Z], up) => ({ label, place, things: [['soldier', -13.5, S, 0.5], ['bulwark', 0, K, 0.6], ['digger', 13, K, 0.35], ['soldier', 21.5, S, 0.75]].map(([model, x, scale, yaw]) => ({ model, at: [x + X, 0, Z], yaw, scale, stands: true, state: model === 'digger' ? { spin: 0.3 } : {} })), eye: [3 + X, up + 12, Z - 52], look: [3 + X, up + 4, Z], fov: 34 });
const NAMES = { crescent: 'The Crescent', devilfish: 'The Devilfish', gunner: 'Gunner', soldier: 'Soldier' };
const kin = (model, far, eye, y = 0) => ({ label: NAMES[model], place: 'space', things: [{ model, at: [0, 0, 0], yaw: 0, scale: model === 'soldier' ? S : 1, state: {} }], eye: eye.map((v) => v * far), look: [0, y, 0], fov: 34, clear: true });

export const ROUND = { place, wide: 1500, rows: [
  { title: 'On snow and on sand', height: 400, font: 30, shots: [other('ice', 'Snow', [0, 150], 15), other('desert', 'Sand', [0, 150], 1)] },
  { title: 'The flyers as you liked them, small: your ship, Dart, gunboat, gunner, striker, shutter', height: 270, shots: [side] }, { height: 270, shots: [{ ...side, outline: true }] },
  { height: 470, font: 28, shots: [close('gunner', 'Gunner', [-14.5, 6.5, -15.5]), close('striker', 'Striker', [-16, 5, -12.5], { draw: 0.4 })] },
  { height: 470, font: 28, shots: [close('shutter', 'Shutter, closed', [-14.5, 6, -17]), close('shutter', 'Shutter, open', [-14.5, 6, -17], { open: 0.8 })] },
  { title: 'The same three 250 off, firing', height: 330, font: 28, shots: [
    { ...fight('gunner', { kick: [0.6, 0.2, 0.9] }, run, MUZZLES.flatMap((at) => [{ at, color: ACID, size: 3 }, { at, color: HEART, size: 1.4 }])), label: 'Gunner' },
    { ...fight('striker', { draw: -0.4, kick: 0.6, charge: 1 }, [], [{ at: bore, color: ACID, size: 6 }, { at: bore, color: HEART, size: 2.6 }, ...list(12, (i) => ({ at: add(slug, LINEWAY, -i * 1.9), color: i ? ACID : HEART, size: 6 - 0.42 * i }))]), label: 'Striker' },
    { ...fight('shutter', { open: 1, glow: 0.5 }, back, [{ at: from([0, 0, -2]), color: ACID, size: 7 }]), label: 'Shutter throws your fire back' }] },
  { title: 'One side (not to one scale)', height: 330, font: 28, shots: [kin('crescent', 560, [-0.6, 0.4, -0.7]), kin('devilfish', 560, [-0.6, 0.4, -0.7]), kin('gunner', 21, [-0.65, 0.3, -0.7]), kin('soldier', 15, [-0.6, 0.15, -0.8], 3.2)] },
] };
