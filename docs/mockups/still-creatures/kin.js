// Are they one family with what the Bloom flies? Four of its ships in the game's paint, over the two families on the same sky.
//   npm run round -- docs/mockups/still-creatures/kin.js <out folder>
import { CRESCENT, DRIFT, UNIT } from '../../../src/gen/warships/crescent.js';
import { DEVILFISH } from '../../../src/gen/warships/devilfish.js';
import { GLASSY } from './glass.js';
import { SHELLED } from './shelled.js';
import { STONES } from './stones.js';
export const MODELS = [...SHELLED, ...GLASSY, ...STONES, { name: 'devilfish', warship: DEVILFISH, origin: true }, { name: 'crescent', warship: CRESCENT, origin: true, drift: DRIFT }, { name: 'grafter', show: { kind: 'ship', role: 'grafter' } }];
const LIT = { 'heat winch-1': 1, 'heat winch-2': 1, 'heat winch-3': 1, 'heat winch-4': 1, 'heat spit-1': 1, 'heat spit-2': 1, others: 0 };
const at = (eye, look, fov = 38) => ({ eye, look, fov }), V = { spitter: at([-9.5, 7, -17], [0, 4.4, -0.5]), sac: at([-19, 14, -31], [0, 7.2, 0]), hive: at([-24, 19, -38], [0, 7, 0]), tall: at([-19, 16, -31], [0, 9, 0]) };
const row = (title, way) => ({ title, height: 350, shots: ['spitter', 'sac', 'hive', 'tall'].map((kind, i) => ({ model: `${kind} ${way}`, label: ['Spitter', 'Hatching sac', 'Hive', 'Tall hive'][i], ...V[kind] })) });
export const ROUND = { place: 'space', sky: ['rose', 0.9], rows: [
  { title: "The Bloom's ships you have approved", height: 350, shots: [
    { model: 'devilfish', label: 'Devilfish', eye: [-330, 230, -420], look: [0, 0, 20], fov: 40 },
    { model: 'crescent', label: 'Crescent', state: LIT, eye: [22 * UNIT, 7 * UNIT, -24 * UNIT], look: [0, 0.3 * UNIT, 0], fov: 38 },
    { picture: 'docs/mockups/still-creatures/hive-ark.jpg', label: 'Hive-ark' },
    { model: 'grafter', label: 'Grafter', eye: [-5.2, 3.2, -7.4], look: [0, 0, 0], fov: 40 }] },
  row('A. Shelled', 'A'), row('B. Glass', 'B'),
] };
