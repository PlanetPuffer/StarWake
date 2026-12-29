// The sheet of the three middle-sized flyers.  npm run round -- docs/mockups/bloom-army/sheet-4.js <out>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { MOVERS } from './movers.js';
import { PODS } from './pod.js';
import { CRADLE, SKY } from './sky.js';
const GUNBOAT = 'gunboat hegemony', YOU = 'starwake', HIGH = 115, AMBER = 0xff8a30, HOT = 0xffe6c0, ZERO = [0, 0, 0];
export const MODELS = [...SKY, ...MOVERS, ...PODS, ...ALL.filter((m) => [GUNBOAT, 'crescent', YOU].includes(m.name))];
const up = ([x, y, z]) => [x, y + HIGH, z], one = (label, things, eye, look = ZERO, more = {}) => ({ label, things: things.map(([model, at, state = {}, turn = {}]) => ({ model, at: up(at), state, ...turn })), eye: up(eye), look: up(look), fov: 40, ...more, ...(more.lights && { lights: more.lights.map((l) => ({ ...l, at: l.on === undefined ? up(l.at) : l.at })) }) });
const glow = (at, size, on = 0) => [{ on, at, color: AMBER, size: size * 1.6 }, { on, at, color: HOT, size: size * 0.55 }];
/** The light each hangs together by, and its drives. */
const LIT = { cradle: [...glow([-2.6, 7.4, 32], 9), ...glow([4.6, 6.4, 29], 7), ...glow([13.6, -9, 40], 5)], shutter: glow([0, -20.5, 0], 11), striker: [...glow([0, 0, 28], 15), ...glow([8.4, 8.2, 31], 6)] };
const LOAD = ['pod', [0, CRADLE.hangs, 0]], row = (title, height, shots, font = 26) => ({ ...(title && { title }), height, font, shots });
const three = (title, front, ...rest) => [row(title, 580, [front], 28), row(null, 340, rest)];
const line = (a, b, n, size) => Array.from({ length: n }, (_, i) => ({ at: a.map((v, k) => v + ((b[k] - v) * i) / (n - 1)), size, color: i % 4 ? 0xff5a20 : 0xffc080 }));
const spark = (p, d) => [{ at: p, size: 11, color: 0x9fe0ff }, ...[3, 6, 9, 12].map((q) => ({ at: p.map((v, k) => v + d[k] * q), size: 5.4 - q / 5, color: 0x70c8ff }))];
const ORDER = [[YOU, 0], [GUNBOAT, 15], ['ram', 35], ['striker', 86], ['shutter', 163], ['cradle', 239]], stand = (turn, off = 0) => ORDER.map(([model, x]) => [model, [138 - x, 0, off], {}, turn]), CARRIED = ['pod', [-101, CRADLE.hangs, 0]], wide = [[0, 14, -330], ZERO, { fov: 28.5, clear: true }];
export const ROUND = { place: 'desert', wide: 1500, rows: [
  ...three('The cradle: carries a pod to where your wall is weak',
    one('Two unlike halves of a hull, the pod held in light between them', [['cradle', ZERO], LOAD], [70, 2, -96], [0, -13, 0], { lights: [...LIT.cradle, ...glow([-15, -10, -5], 9)] }),
    one('Side', [['cradle', ZERO], LOAD], [112, 0, 0], [0, -11, 0], { lights: LIT.cradle }), one('From below', [['cradle', ZERO], LOAD], [-46, -76, -62], [0, -8, 0]), one('Behind', [['cradle', ZERO], LOAD], [52, 26, 88], [0, -9, 0], { lights: LIT.cradle })),
  row(null, 440, [
    one('The light runs through it, then the halves part', [['cradle', ZERO, { open: 0.45, charge: 1 }], LOAD], [-62, -8, -82], [0, -10, 0], { lights: [...LIT.cradle, ...glow([0.8, 2.5, -9], 12), ...glow([0.8, 2.5, 3], 12)] }),
    one('The pod falls', [['cradle', ZERO, { open: 1 }], ['pod', [2, -64, 0]]], [-86, -16, -104], [0, -20, 0], { lights: LIT.cradle })]),
  ...three('The shutter: a roof that turns over those on the ground',
    one('Three unlike blades turn slowly about a lit core', [['shutter', ZERO]], [-58, 24, -66], [0, 3, 0]),
    one('Side', [['shutter', ZERO]], [96, 2, 0], [0, 1, 0], { lights: LIT.shutter }), one('From below: the core is bare', [['shutter', ZERO]], [-30, -72, -50], [0, 2, 0]), one('Behind, laid over to the fire', [['shutter', ZERO, { turn: 1.1, lean: 0.35 }]], [52, 22, 78], [0, 3, 0], { lights: LIT.shutter })),
  row(null, 440, [
    { label: 'Shut: your shots spark off it', things: [{ model: 'shutter', at: [0, 42, 0], state: { turn: 0.4, lean: 0.2 } }, { model: 'ram', at: [17, 0, -13], state: { far: 3 } }, { model: 'pod', at: [-19, -5, 14], state: {} }, { model: 'crater', at: [-19, 0, 14], state: {} }], eye: [-74, 26, -92], look: [0, 27, 0], fov: 44, lights: [...spark([-12, 55, -17], [-0.5, 0.6, -0.6]), ...spark([6, 57, -14], [0.2, 0.8, -0.5]), ...spark([17, 52, -15], [0.6, 0.5, -0.6]), ...glow([0, -20.5, 0], 12)] },
    one('Too hot, it fans open: hit the core', [['shutter', ZERO, { shut: 0, charge: 0.8 }]], [-54, 12, -64], [4, 2, 2], { lights: [...glow([0, 0.4, 0], 22), ...LIT.shutter] })]),
  ...three('The striker: hunts you and your squadmates',
    one('Three collars of shell about one great gun, bound by a long blade', [['striker', ZERO]], [-66, 20, -52], [0, -1, -3], { lights: LIT.striker }),
    one('Side', [['striker', ZERO]], [104, 6, 0], [0, 0, -3], { lights: LIT.striker }), one('From below', [['striker', ZERO]], [-44, -74, -34], [0, 0, -4]), one('Behind', [['striker', ZERO]], [44, 26, 78], [0, 0, 2])),
  row(null, 440, [
    one('It draws apart; light runs up it, and a line to you', [['striker', ZERO, { draw: 1, charge: 0.75 }], [YOU, [-10, -4, -104], {}, { yaw: 2.4, roll: 0.6, scale: 1.3 }]], [58, 24, 50], [-4, -1, -26], { fov: 46, lights: [...line([0, 0, -38], [-10, -4, -104], 40, 5.5), ...glow([0, 0, 9], 13), ...glow([0, 0, -10.5], 13), ...LIT.striker] }),
    one('It claps shut and fires', [['striker', ZERO, { draw: -0.5, kick: 0.9, charge: 1 }]], [-78, 16, -78], [0, 0, -26], { fov: 46, lights: [...glow([0, 0, -36], 30), ...glow([0, 0, -40], 22), ...line([0, 0, -44], [0, 0, -72], 18, 9), { at: [0, 0, -74], size: 20, color: HOT }, ...LIT.striker], rings: [{ at: up([0, 0, -41]), radius: 13, color: 0xff8a40, light: 1.0, thick: 0.05, turn: [0, 0, 0] }, { at: up([0, 0, -47]), radius: 19, color: 0xff7a30, light: 0.6, thick: 0.03, turn: [0, 0, 0] }] })]),
  row('At one scale: your ship, a gunboat, the bulwark, then the three', 400, [one('', [...stand({ yaw: 0.8 }), CARRIED], wide[0], [0, -6, 0], wide[2])]),
  row('In outline, from the side and from above', 400, [one('', [...stand({ yaw: 1.25 }), CARRIED], wide[0], [0, -6, 0], { ...wide[2], outline: true })]),
  row(null, 440, [one('', stand({ yaw: 0, pitch: Math.PI / 2 }), wide[0], wide[1], { ...wide[2], outline: true })]),
  row('The same before a Crescent, at its true size', 660, [one('', [['crescent', [30, 185, 60], {}, { yaw: 1.62 }], ...stand({ yaw: 0.8 }, -60)], [0, 115, -690], [0, 140, 0], { fov: 39, clear: true })]),
] };
