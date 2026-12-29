// The sheet of the three middle-sized flyers.  npm run round -- docs/mockups/bloom-army/sheet-4.js <out>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { MOVERS } from './movers.js';
import { PODS } from './pod.js';
import { SKY } from './sky.js';
const GUNBOAT = 'gunboat hegemony', HIGH = 115, AMBER = 0xff8a30, CRESCENT = 21;
export const MODELS = [...SKY, ...MOVERS, ...PODS, ...ALL.filter((m) => [GUNBOAT, 'crescent', 'starwake'].includes(m.name))];
const up = ([x, y, z]) => [x, y + HIGH, z], one = (label, things, eye, look = [0, 0, 0], more = {}) => ({ label, things: things.map(([model, at, state = {}, turn = {}]) => ({ model, at: up(at), state, ...turn })), eye: up(eye), look: up(look), fov: 40, ...more, ...(more.lights && { lights: more.lights.map((l) => ({ ...l, at: l.on === undefined ? up(l.at) : l.at })) }) });
const ZERO = [0, 0, 0], POD = ['pod', [0, -34.5, 0]], SIX = [-15, 0, 15].flatMap((z) => [-5.6, 5.6].map((x) => ['runner', [x, -8.6, z]]));
const three = (title, name, front, side, below, behind) => [{ title, height: 560, font: 28, shots: [front] }, { height: 330, font: 26, shots: [side, below, behind] }];
const line = (a, b, n, size) => Array.from({ length: n }, (_, i) => ({ at: a.map((v, k) => v + ((b[k] - v) * i) / (n - 1)), size, color: i % 4 ? 0xff5a20 : 0xffc080 }));
const glows = (at, size) => at.flatMap((p) => [{ on: 0, at: p, color: AMBER, size: size * 1.5 }, { on: 0, at: p, color: 0xffe6c0, size: size * 0.6 }]);
const ROW = [['starwake', 0], [GUNBOAT, 18], ['ram', 46], ['hammerhead', 92], ['visor', 152], ['yoke', 226]], row = (off = 0) => ROW.map(([model, x]) => [model, [135 - x, 0, off], {}, { yaw: 0.8 }]), wide = [[0, 14, -330], ZERO, { fov: 28.5, clear: true }];
const GROUND = (eye, look, more) => ({ eye, look, fov: 44, ...more });
export const ROUND = { place: 'desert', wide: 1500, rows: [
  ...three('The yoke: carries runners or a pod to where your wall is weak', 'yoke',
    one('Two hulls under one saddle, a pod clasped between them', [['yoke', ZERO], POD], [-86, 14, -96], [0, -11, 0]),
    one('Side', [['yoke', ZERO], POD], [122, -2, 0], [0, -13, 0]), one('From below: six runners', [['yoke', ZERO], ...SIX], [-44, -76, -66], [0, -4, 0]), one('Behind, engines laid back', [['yoke', ZERO, { tilt: 1 }], POD], [62, 30, 100], [0, -10, 0])),
  { height: 420, font: 26, shots: [{ label: 'Its jaws swing open and six drop, two by two', things: [{ model: 'yoke', at: [0, 30, 0], state: { open: 1 } }, ...SIX.map(([, [x, y, z]], i) => ({ model: 'runner', at: i < 2 ? [x, 21.4, z] : i < 4 ? [x, 10, z] : [x - 3, 0, z - 20], state: { far: i > 3 ? 8 + i * 4 : null } })), { model: 'runner', at: [-16, 0, -44], yaw: 0.2, state: { far: 12 } }, { model: 'runner', at: [6, 0, -54], state: { far: 5 } }], ...GROUND([-104, 20, -74], [0, 19, -10]) }] },
  ...three('The visor: a roof held over those on the ground', 'visor',
    one('Three great plates that turn about one axle, like a helmet\'s', [['visor', ZERO]], [-60, 26, -70], [0, -1, 0]),
    one('Side: turned to the fire', [['visor', ZERO, { lean: 0.5 }]], [92, 6, 0], ZERO), one('From below: its heart', [['visor', ZERO]], [-26, -66, -46], ZERO), one('Behind', [['visor', ZERO, { shut: 0.5 }]], [52, 26, 74], ZERO)),
  { height: 420, font: 26, shots: [
    { label: 'Shots spark off it', things: [{ model: 'visor', at: [0, 32, 0], state: { lean: 0.4, tilt: 1.1 } }, { model: 'ram', at: [0, 0, 0], state: { far: 3 } }, { model: 'runner', at: [-13, 0, 12], state: { far: 4 } }, { model: 'runner', at: [12, 0, 14], state: { far: 9 } }], ...GROUND([-66, 22, -74], [0, 20, 0]), lights: [[-10, 46, -17], [5, 50, -14], [13, 41, -19]].flatMap((p) => [{ at: p, size: 11, color: 0x9fe0ff }, ...[4, 8, 12].map((d) => ({ at: [p[0] - 0.4 * d, p[1] + 0.5 * d, p[2] - 0.7 * d], size: 5 - d / 6, color: 0x70c8ff }))]) },
    one('Hot, it must open: its heart is bare', [['visor', ZERO, { shut: 0, charge: 0.6 }]], [-46, 22, -62], [0, 1, 0])] },
  ...three('The hammerhead: comes for you and your squadmates', 'hammerhead',
    one('One wide block of a head on steel rails, three engines behind it', [['hammerhead', ZERO]], [-44, 30, -56], [0, 0, -3]),
    one('Side', [['hammerhead', ZERO]], [76, 4, 0], [0, 0, 0]), one('From below', [['hammerhead', ZERO]], [-24, -56, -34], [0, 0, -3]), one('Behind, its brakes out', [['hammerhead', ZERO, { brake: 1, cock: 0.2 }]], [38, 20, 60], [0, 0, 2])),
  { height: 420, font: 26, shots: [
    one('Head drawn back, light full, its line drawn to you', [['hammerhead', ZERO, { cock: 1, charge: 1 }], ['starwake', [-7, -9, -88], {}, { yaw: 2.4, roll: 0.6 }]], [46, 25, 46], [-3, -2, -26], { fov: 46, lights: [...line([0, 0, -26], [-7, -9, -88], 34, 5), ...glows([[0, -0.4, 31], [8.7, -1.4, 23], [-8.7, -1.4, 23]], 7)] }),
    one('Then the blow: the head is driven home', [['hammerhead', ZERO, { cock: -0.6 }], ['starwake', [4, 1, -44], {}, { yaw: 1.4, roll: -1.1 }]], [-66, 14, -30], [0, 0, -14], { lights: [{ at: [1, 0, -37], size: 34, color: 0xffa050 }, { at: [1, 0, -37], size: 13, color: 0xffffff }, ...glows([[0, -0.4, 31], [8.7, -1.4, 23], [-8.7, -1.4, 23]], 14)], rings: [{ at: up([1, 0, -37]), radius: 17, color: 0xffb070, light: 1.3, thick: 0.035 }, { at: up([1, 0, -37]), radius: 25, color: 0xffb070, light: 0.7, thick: 0.02 }] })] },
  { title: 'At one scale: your ship, gunboat, bulwark, hammerhead, visor, yoke', height: 330, shots: [one('', row(), ...wide)] },
  { title: 'In outline, from the side and from above', height: 270, shots: [one('', row(), wide[0], wide[1], { ...wide[2], outline: true })] },
  { height: 440, shots: [one('', ROW.map(([model, x]) => [model, [135 - x, 0, 0], {}, { yaw: 0, pitch: Math.PI / 2 }]), wide[0], wide[1], { ...wide[2], outline: true })] },
  { title: 'The same before a Crescent, at its true size', height: 640, shots: [one('', [['crescent', [30, 185, 60], {}, { yaw: 1.62 }], ...row(-60)], [0, 120, -690], [0, 150, 0], { fov: 39, clear: true })] },
] };
