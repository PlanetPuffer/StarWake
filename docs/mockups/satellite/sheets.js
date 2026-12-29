// The pictures of this round: `npm run round -- docs/mockups/satellite/<this or another file> <out>`. `YOUR_ROUND` Cairn's, as the game has it; `THEIR_ROUND` the enemies', as drawn for the design.
import { CRESCENT, DRIFT } from '../../../src/gen/warships/crescent.js';
import { THEIRS, YOURS } from './models.js';

const EYE = [-0.42, 0.32, -0.85], LEVELS = ['Level I: Lookout', 'Level II: Armed', 'Level III: Station', 'Level IV: Fortress'];
const seen = (model, label, far, up = 0, fov = 40) => ({ label, model, eye: EYE.map((v, i) => v * far + (i === 1 ? up : 0)), look: [0, up, 0], fov, state: {} });
/** `things` ([model, place along the line]) to one scale from the side they look to, `far` off. */
const line = (label, list, far, fov, up = 0) => ({ label, things: list.map(([model, x, y = 0]) => ({ model, at: [x, y, 0], yaw: ['bombard', 'vigil', 'crescent'].includes(model) ? -1.1 : 0, state: {} })), eye: [0, far * 0.22 + up, -far], look: [0, up, 0], fov });
const REST = { dish: 0, fold: 0, jaw0: 0, jaw1: 0, jaw2: 0, jaw3: 0, greatTurn: 0.55, greatAim: 0.75, greatKick: 0 };
const FAR_OFF = [150, 200, 350, 640], state = (o) => ({ ...REST, ...o });
/** Cairn's satellite as the game draws it: each level large, worked by its dials, broken, and all four at one scale. */
export const YOUR_ROUND = {
  place: 'space', sky: ['blue', 1], wide: 1600,
  rows: [
    { height: 640, font: 34, shots: [0, 1].map((i) => ({ ...seen(`yours${i + 1}`, LEVELS[i], FAR_OFF[i]), state: state() })) },
    { height: 640, font: 34, shots: [2, 3].map((i) => ({ ...seen(`yours${i + 1}`, LEVELS[i], FAR_OFF[i], i === 3 ? -45 : 0), state: state() })) },
    { title: 'Broken', height: 420, font: 28, shots: [0, 1, 2, 3].map((i) => ({ ...seen(`yours${i + 1}broken`, LEVELS[i], FAR_OFF[i]), state: state() })) },
    { title: 'Its jaws, its sails and its great gun', height: 420, font: 28, shots: [{ ...seen('yours1', 'Jaws shut, sails folded', 130), state: state({ jaw0: 1, fold: 1 }) }, { ...seen('yours4', 'The great gun level', 560), state: state({ greatAim: 0 }) }, { ...seen('yours4', 'Straight down', 560, -40), state: state({ greatAim: Math.PI / 2 }) }] },
    { title: 'All four at one scale', height: 380, font: 34, shots: [{ ...line('', [['yours4', -255], ['yours3', 20], ['yours2', 212], ['yours1', 352]], 900, 40), }] },
  ],
};
export const YOUR_MODELS = YOURS;

const SIDES = { hegemony: 'The Hegemony: a star fort of iron', compact: 'The Compact: crescents round a lens', bloom: 'The Bloom: grown, and awake' };
const FAR = { hegemony: [200, 300, 480], compact: [200, 330, 520], bloom: [230, 370, 620] };
const CRUISERS = { hegemony: ['At one scale, their cruiser on the right: the Hegemony', 'bombard'], compact: ['The Compact', 'vigil'], bloom: ['The Bloom', 'crescent'] };
export const THEIR_ROUND = {
  place: 'space', sky: ['blue', 1], wide: 1280,
  rows: [
    ...Object.entries(FAR).map(([side, far]) => ({ title: SIDES[side], height: 440, font: 32, shots: far.map((d, i) => seen(`${side}${i + 1}`, ['Small', 'Middling', 'Great'][i], d)) })),
    ...Object.entries(CRUISERS).map(([side, [says, cruiser]]) => ({ title: says, height: 320, font: 32, shots: [line('', [[cruiser, -330], [`${side}3`, 10], [`${side}2`, 250], [`${side}1`, 400]], 1050, 40)] })),
  ],
};
export const THEIR_MODELS = [...THEIRS, { name: 'vigil', show: { kind: 'cruiser', id: 'vigil' } }, { name: 'bombard', show: { kind: 'cruiser', id: 'bombard' } }, { name: 'crescent', warship: CRESCENT, origin: true, drift: DRIFT }];
