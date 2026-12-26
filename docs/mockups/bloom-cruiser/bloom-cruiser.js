// The Bloom's cruiser, three shapes for the owner to pick from (README.md): `npm run round -- <this file> <out> --film`.
import { OVARCH } from '../../../src/gen/warships/ovarch.js';
import { A } from './a.js';
import { B } from './b.js';
import { C, MOUTHS } from './c.js';
import { RIDERS, hauling } from './haul.js';

const up = ([at, n], r = 0.9) => at.map((v, i) => v + n[i] * r);
const mouths = (ship) => ship.fittings.filter((f) => f.kind === 'winch').map((f) => up([f.at.map((v) => v / ship.unit), f.normal]));
const rides = {
  A: hauling({ unit: A.unit, from: mouths(A), way: [[4, 1.5, -25], [0.5, 0.4, -15], [0, 0.1, -9], [0, 0.1, 1]], out: [[0, 0.1, 1], [0, 0.1, 12], [2, 1.2, 20], [6, 3, 27]], leaves: Math.PI, more: [{ winch: 3, way: [[-9, -4, -23], [-2, -1, -13]], share: 0.6 }, { winch: 1, way: [[-6, 6, -21], [-1, 2, -13]], share: 0.5 }] }),
  B: hauling({ unit: B.unit, from: mouths(B), way: [[4, 2.6, -23], [0.8, 1.6, -13], [0, 0.9, -7], [0, 0.9, 0.7]], out: [[0, 0.9, 0.7], [0, -3.4, -0.5], [1, -4.6, -9], [4, -3, -21]], more: [{ winch: 1, way: [[-8, 5, -22], [-2, 1.6, -12]], share: 0.6 }, { winch: 3, way: [[-5, -4, -20], [-1, -1, -12]], share: 0.5 }] }),
  C: hauling({ unit: C.unit, from: MOUTHS, first: 1, way: [[3, 2, -19], [0, 1.2, -12], [0, 0, -7], [0, 0, -1.9]], out: [[0, 0, -1.9], [0, 0, -9], [1.5, 1, -14], [5, 3.4, -20]], more: [{ winch: 0, way: [[0.5, 7, -15], [0, 3.6, -5.6]], share: 0.7 }, { winch: 3, way: [[-0.5, -6, -13], [0, -3.4, -5]], share: 0.75 }] }),
};
const HURT = { 'A split bow': ['winch-1', 'winch-4', 'spit-1', 'flank'], 'B twin hulls': ['winch-2', 'winch-3', 'roof-1', 'roof-3'], 'C crescent': ['winch-1', 'winch-3', 'spit-1', 'horn'] };

const SHAPES = [['A split bow', A, rides.A], ['B twin hulls', B, rides.B], ['C crescent', C, rides.C]];
const LIT = { 'heat winch-1': 1, 'heat winch-2': 1, 'heat winch-3': 1, 'heat winch-4': 1, 'heat spit-1': 1, 'heat spit-2': 1, burn: 1 };
const OPEN = { mouth: 1, cradle: 1 };
/** As it stands in a fight: A with its bow doors wide, the others as they are. */
const HUNTS = { ...LIT, mouth: 1 };
/** The sheet's pictures of a shape: `side` the way a wreck is best seen coming in from. */
const sheet = (name, side, look) => [
  { label: 'From your seat, 300 off', seat: 300, zoom: 1, state: HUNTS }, { label: 'From your seat, 800 off', seat: 800, zoom: 1, state: HUNTS },
  { label: 'Hauling a wreck in', from: side, wide: 1.25, look, state: { ...LIT, ...OPEN, throw: 1, haul: 0.55 } },
  { label: 'Front', wide: 1.08, from: [0.42, 0.14, -1], state: LIT }, { label: 'Side', wide: 1.15, from: [1, 0.06, 0], state: LIT }, { label: 'Above', wide: 1.08, from: [0.3, 1, -0.05], state: LIT },
  { label: 'Hurt', wide: 1.12, from: [0.8, 0.35, -0.6], state: { ...LIT, gone: HURT[name] } },
];
/** The film of a shape, some 12 s: the line thrown, the wreck in, shut in and woken, let out. `views`: where each is seen from, [from, how much round it, what is in the middle]. */
const reel = (views, held, opens) => [
  ['It throws a line to a wreck', 0.5, 1.5, { throw: 0.12, ...OPEN }], ['It throws a line to a wreck', 0.2, 3.0, { throw: 1, ...OPEN }], ['It hauls the wreck in', 0.1, 1.3, { throw: 1, haul: 1, ...OPEN }],
  ['The Bloom grows over it', 0.8, 1.2, { throw: 1, haul: 1, wake: 1, ...held }], ['The Bloom grows over it', 0.0, 2.6, { throw: 1, haul: 1, wake: 1, ...opens }], ['It leaves awake, a raider', 0.4, 0, { throw: 1, haul: 1, wake: 1, out: 1, ...opens }],
].map(([label, hold, move, state], i) => ({ label, hold, move, from: views[i][0], wide: views[i][1], look: views[i][2], state: { ...LIT, others: 1, ...state } }));

export const MODELS = [
  ...SHAPES.map(([name, warship, load]) => ({ name, warship, load })),
  ...RIDERS,
  { name: 'vigil', show: { kind: 'cruiser', id: 'vigil' } }, { name: 'bombard', show: { kind: 'cruiser', id: 'bombard' } }, { name: 'ovarch', warship: OVARCH },
];
const FAR = [0.75, 0.3, -0.7], AHEAD = [0, 0, -100];
export const ROUND = {
  place: 'space', sky: ['rose', 0.9], strip: 300, seat: null, rows: [3, 4], tall: 0.62, lens: 34,
  poses: { 'A split bow': sheet('A split bow', [0.75, 0.35, -0.8], AHEAD), 'B twin hulls': sheet('B twin hulls', [0.7, 0.42, -0.8], AHEAD), 'C crescent': sheet('C crescent', [1, 0.15, -0.35], [0, 0, -90]) },
  film: {
    'A split bow': reel([[FAR, 1.3, [0, -30, -110]], [FAR, 1.3, [0, -30, -110]], [[0.62, 0.22, -0.8], 0.8, [0, -25, -60]], [[1, 0.2, -0.3], 0.86, [0, -25, 0]], [[0.8, 0.3, 0.6], 1.0, [0, -25, 50]], [[0.7, 0.32, 0.75], 1.3, [0, -30, 130]]], { mouth: 0, gate: 0 }, { mouth: 0, gate: 1 }),
    'B twin hulls': reel([[FAR, 1.3, [0, -30, -110]], [FAR, 1.3, [0, -30, -110]], [[0.6, 0.2, -0.85], 0.75, [0, -25, -40]], [[1, 0.02, -0.35], 0.72, [0, -20, 0]], [[0.85, -0.12, -0.6], 0.9, [0, -35, -20]], [[0.8, -0.05, -0.75], 1.25, [0, -45, -120]]], { clamps: 1 }, { clamps: 0 }),
    'C crescent': reel([[[1, 0.2, -0.55], 1.2, [0, -35, -110]], [[1, 0.2, -0.55], 1.2, [0, -35, -110]], [[0.8, 0.2, -0.75], 0.9, [0, -25, -40]], [[0.7, 0.15, -0.8], 0.8, [0, -25, -20]], [[0.8, 0.15, -0.7], 0.95, [0, -25, -50]], [[0.95, 0.25, -0.5], 1.2, [0, -30, -110]]], { cradle: 0 }, { cradle: 1 }),
  },
  line: 'All at one scale: the Vigil, the Bombard, the Ovarch, your ship (the speck), A, B, C',
  beside: ['vigil', 'bombard', 'ovarch', 'your ship'].map((model) => ({ model, label: '' })),
  choices: [['A. Split bow: a wreck goes in at the bow and out awake at the stern', 'A split bow'], ['B. Two hulls: a wreck is held and grown over between them', 'B twin hulls'], ['C. Crescent: wrecks hang in its curve on taut lines', 'C crescent']].map(([title, model]) => ({ title, models: [{ model, label: '' }] })),
};
