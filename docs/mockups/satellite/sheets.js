// The pictures of this round: `npm run round -- docs/mockups/satellite/<this or another file> <out>`. `yoursSheet(which)` a direction of Cairn's, `THEIR_ROUND` the enemies'.
import { CRESCENT, DRIFT } from '../../../src/gen/warships/crescent.js';
import { THEIRS, YOURS } from './models.js';

const EYE = [-0.42, 0.32, -0.85], LEVELS = ['Level I: Lookout', 'Level II: Armed', 'Level III: Station', 'Level IV: Fortress'];
const seen = (model, label, far, up = 0, fov = 40) => ({ label, model, eye: EYE.map((v, i) => v * far + (i === 1 ? up : 0)), look: [0, up, 0], fov, state: {} });
/** `things` ([model, place along the line]) to one scale from the side they look to, `far` off. */
const line = (label, list, far, fov, up = 0) => ({ label, things: list.map(([model, x, y = 0]) => ({ model, at: [x, y, 0], yaw: ['bombard', 'vigil', 'crescent'].includes(model) ? -1.1 : 0, state: {} })), eye: [0, far * 0.22 + up, -far], look: [0, up, 0], fov });
export const yoursSheet = (d, says) => ({
  place: 'space', sky: ['blue', 1], wide: 1280,
  rows: [
    { title: says, height: 520, font: 34, shots: [seen(`${d}1`, LEVELS[0], 150), seen(`${d}2`, LEVELS[1], 200)] },
    { height: 520, font: 34, shots: [seen(`${d}3`, LEVELS[2], 350), seen(`${d}4`, LEVELS[3], d === 'a' ? 530 : 480)] },
    { title: 'All four at one scale', height: 380, font: 34, shots: [line('', [[`${d}4`, -255], [`${d}3`, 20], [`${d}2`, 212], [`${d}1`, 352]], 900, 40)] },
    { title: 'Your ship, coming to Level I to be repaired', height: 460, font: 34, shots: [{ label: '', things: [{ model: `${d}1`, at: [0, 0, 0], yaw: d === 'a' ? 0 : Math.PI, state: {} }, { model: 'your ship', at: d === 'a' ? [-3, -24, -50] : [-3, -10, -58], yaw: Math.PI, state: {} }], eye: [-50, 0, -112], look: [2, -8, -12], fov: 50 }] },
  ],
});
export const YOUR_MODELS = (d) => YOURS.filter((m) => m.name.startsWith(d));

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
