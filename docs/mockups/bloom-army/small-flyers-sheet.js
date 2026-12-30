// The foot of units-sheet-2: the three flyers at their last size, beside your ship, a dart and a navy's gunboat at one scale, close, and 250 off in a fight.
// It is a sheet of its own because they are shown in space:  npm run round -- docs/mockups/bloom-army/small-flyers-sheet.js docs/mockups/bloom-army, before that of units-sheet-2.js
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { add, facing, less, unit } from './field.js';
import { SMALL, muzzle } from './small-flyers.js';

const GUNBOAT = 'gunboat hegemony', DART = 'dart hegemony', YOU = 'your ship', AMBER = 0xff8a30, HOT = 0xffd8a0, O = [0, 0, 0], { sin, cos } = Math;
export const MODELS = [...SMALL, ...ALL.filter((m) => m.name === GUNBOAT || m.name === DART)];
const at = (model, p, yaw, state = {}, more = {}) => ({ model, at: p, yaw, state, ...more });
const LINE = [[YOU, 29], [DART, 22.3], [GUNBOAT, 12.6], ['small gunner', -0.6], ['small striker', -14.6], ['small shutter', -28.3]].map(([m, x]) => at(m, [-x, 0, 0], 0.95 + Math.PI, { burn: 0 })), side = { eye: [0.6, 5, 106], look: [0.6, 0, 0], fov: 21.5, clear: true };
const close = (kind, label, eye, state, more = {}) => ({ label, things: [at(`small ${kind}`, O, 0, state)], eye, look: [0, 0, -0.5], fov: 34, ...more });
// In a fight: it comes at you 250 off, and fires.
const EYE = [0, 0, 250], turn = facing(unit([0.8, 0.12, 1])), seen = ([x, y, z]) => { const { yaw, pitch } = turn, Y = y * cos(pitch) - z * sin(pitch), Z = y * sin(pitch) + z * cos(pitch); return [x * cos(yaw) + Z * sin(yaw), Y, Z * cos(yaw) - x * sin(yaw)]; };
const fight = (kind, state, { bolts = [], lights = [], rings = [] } = {}) => ({ label: '', things: [{ model: `small ${kind}`, at: [0, 0, 0], ...turn, state }], eye: EYE, look: [2, -1, 0], fov: 56, zoom: 5, bolts, lights, rings });
const AIM = [70, -14, 90], RUN = [0, 1, 2].flatMap((i) => Array.from({ length: 4 }, (_, k) => { const from = seen(muzzle(i)), way = unit(less(add(AIM, [6 * i - 6, 4 * (i % 2), 0]), from)); return { at: add(from, way, 7 + i * 5 + k * 17), way }; }));
export const ROUND = { place: 'space', wide: 1500, rows: [
  { title: 'The flyers, 1.2 times a gunboat: your ship, a dart, a gunboat, gunner, striker, shutter', height: 270, shots: [{ label: '', things: LINE, ...side }] }, { height: 210, shots: [{ label: '', things: LINE, ...side, outline: true }] },
  { height: 430, font: 26, shots: [close('gunner', 'Gunner: three guns', [-15, 7, -16], {}), close('striker', 'Striker: one long throat', [-17, 5, -14], { draw: 0.4 }), close('shutter', 'Shutter: three plates that close', [-14, 5, -18], { open: 0.55 })] },
  { title: 'In a fight, 250 off (a sixth of your screen across)', height: 330, font: 26, shots: [
    fight('gunner', { kick: [0.6, 0.2, 0.9] }, { bolts: RUN.map((b) => ({ ...b, kind: 'bolt', owner: 'enemy' })), lights: [0, 1, 2].flatMap((i) => [{ at: seen(muzzle(i)), color: HOT, size: 2 }, { at: seen(muzzle(i)), color: AMBER, size: 4 }]) }),
    fight('striker', { draw: 1, charge: 1 }, { lights: [{ at: seen([0, 0, -6.5]), color: HOT, size: 3 }, { at: seen([0, 0, -7]), color: AMBER, size: 7 }] }),
    fight('shutter', { open: 1, charge: 0.8 }, { lights: [{ at: seen([0, 0, -3]), color: AMBER, size: 5 }] })] },
] };
