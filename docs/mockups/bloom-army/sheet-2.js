// The second sheet: three middle-sized flyers in two makes.  npm run round -- docs/mockups/bloom-army/sheet-2.js <out>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { ARMY_A } from './army-a.js';
import { ARMY_B } from './army-b.js';
import { SKY } from './sky.js';
const GUNBOAT = 'gunboat hegemony', HIGH = 115;
export const MODELS = [...ARMY_A, ...ARMY_B, ...SKY, ...ALL.filter((m) => [GUNBOAT, 'crescent', 'starwake'].includes(m.name))];
const up = ([x, y, z]) => [x, y + HIGH, z], AMBER = 0xff9040, VIOLET = 0xb46cff;
const pic = (label, things, eye, look, more = {}) => ({ label, things: things.map(([model, at, turn = {}, state = {}]) => ({ model, at: up(at), state, ...turn })), eye: up(eye), look: up(look), fov: 40, ...more, ...(more.lights && { lights: more.lights.map((l) => ({ ...l, at: up(l.at) })) }), ...(more.effects && { effects: more.effects.map((e) => ({ ...e, at: up(e.at) })) }) });
const one = (label, model, eye, look = [0, 0, 0], state = {}) => pic(label, [[model, [0, 0, 0], {}, state]], eye, look);
const beam = (a, b, color, n = 26, size = 7) => Array.from({ length: n }, (_, i) => ({ at: a.map((v, k) => v + ((b[k] - v) * i) / (n - 1)), size, color }));
const ROW = [[GUNBOAT, 0], ['twinhorn', 24], ['parasol', 56], ['talon', 98], ['lance', 142], ['crossguard', 180], ['gallows', 224]], line = ROW.map(([model, x]) => [model, [112 - x, 0, 0], { yaw: 0.75 }]), side = [[0, 12, -330], [0, 0, 0], { fov: 24, clear: true }];
export const ROUND = { place: 'desert', wide: 1500, rows: [
  { title: 'The hunter: goes for ships, all gun', height: 500, font: 28, shots: [one('A. The twinhorn: two hollow horns', 'twinhorn', [-19, 8, -29], [0, 0, -1.5]), one('B. The lance: one great split tusk', 'lance', [-28, 11, -22], [0, 0, -1])] },
  { height: 340, font: 26, shots: [
    pic('A fires both horns at once', [['twinhorn', [0, 0, 0], { yaw: 0.25, roll: 0.12 }, { open: 1 }], ['starwake', [-14, -3, -58], { yaw: 0.6, roll: 0.6 }]], [21, 11, 33], [-3, -1, -14], { lights: [...beam([-1.6, -2, -16], [-10, -2, -50], AMBER, 9, 8), ...beam([-10, -2, -14], [-18, -2, -48], AMBER, 9, 8)], effects: [{ do: 'muzzle', at: [-1.6, -2, -16], color: AMBER }] }),
    pic('B opens, then one long beam', [['lance', [0, 0, 0], { yaw: 0.25 }, { open: 1 }], ['starwake', [-20, 0, -62], { yaw: 0.6, roll: -0.7 }]], [22, 11, 35], [-3, 0, -15], { lights: beam([-4.6, 0, -18], [-22, 0, -86], VIOLET, 60, 7) })] },
  { title: 'The guard: holds its shield up for the others', height: 500, font: 28, shots: [one('A. The shieldback: one round shell', 'parasol', [-27, 8, -34], [0, 0, -2]), one('B. The four doors: a square wall', 'crossguard', [-27, 8, -38], [0, 0, -2])] },
  { height: 340, font: 26, shots: [
    pic('A folded, to fly fast', [['parasol', [0, 0, 0], { yaw: 0.2 }, { shut: 1 }]], [-24, 8, -20], [0, 0, 0]),
    pic('A stops your shots', [['parasol', [0, 0, 0]], ['twinhorn', [8, 4, 34], { yaw: 0.1 }]], [-44, 12, -14], [-4, 1, 9], { fov: 46, lights: [[-6, 4, -9], [5, -5, -9], [2, 8, -8]].flatMap((p) => [{ at: p, size: 11, color: 0x9fe0ff }, { at: [p[0], p[1], p[2] - 9], size: 6, color: 0x70c8ff }, { at: [p[0], p[1], p[2] - 13], size: 5, color: 0x70c8ff }]) }),
    pic('B from behind', [['crossguard', [0, 0, 0]]], [24, 13, 34], [0, 0, -1])] },
  { title: 'The carrier: sets the ground army down', height: 500, font: 28, shots: [pic('A. The talon: a ram in four claws', [['talon', [0, 0, 0]], ['bulwark', [0, -19, 0.5], {}, {}]], [-33, 5, -49], [0, -5, 0]), pic('B. The gallows: leapers hung inside', [['gallows', [0, 0, 0]], ...[[-3.6, -10], [3.6, -3], [-3.6, 5], [3.6, 12]].map(([x, z]) => ['leaper', [x, -4.5, z]])], [-28, 1, -52], [0, -1, 0])] },
  { height: 360, font: 26, shots: [
    { label: 'A lets a ram go low over the ground', things: [{ model: 'talon', at: [0, 32, 0], state: { open: 1 } }, { model: 'bulwark', at: [0, 5, 0], state: {} }, { model: 'hound', at: [-26, 0, -14], yaw: 0.2, state: { step: 3 } }, { model: 'hound', at: [-38, 0, 0], yaw: 0.3, state: { step: 8 } }], eye: [-58, 13, -62], look: [-4, 18, 0], fov: 44 },
    { label: 'B drops its leapers in a line', things: [{ model: 'gallows', at: [0, 34, 0], state: { open: 1 } }, { model: 'leaper', at: [-4, 24, 6], state: {} }, { model: 'leaper', at: [4, 13, 13], state: {} }, { model: 'leaper', at: [-4, 3, 22], yaw: 0.2, state: {} }, { model: 'leaper', at: [-22, 0, 4], yaw: 0.4, state: {} }], eye: [-60, 14, -58], look: [-2, 19, 3], fov: 44 }] },
  { title: 'At one scale: a gunboat, then A, then B', height: 330, shots: [pic('', line, ...side)] },
  { title: 'The same in outline', height: 300, shots: [pic('', line, side[0], side[1], { ...side[2], outline: true })] },
  { title: 'All six before a Crescent', height: 420, shots: [pic('', [['crescent', [0, 30, 520], { yaw: 2.6 }], ...line], [0, 30, -330], [0, 22, 0], { fov: 34, clear: true })] },
] };
