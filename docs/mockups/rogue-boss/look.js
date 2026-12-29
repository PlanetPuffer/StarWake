// A first look at each model by itself while it is drawn: npm run round -- docs/mockups/rogue-boss/look.js <out>
import { DEN } from './den.js';
import { DIGGER } from './digger.js';
import { STARSHIP } from './star.js';
export const MODELS = [DIGGER, STARSHIP, DEN];
const s = (label, eye, o = {}) => ({ label, model: 'the caged star', eye: eye.map((v) => v * 10), look: [0, 0, 0], fov: 40, ...o }), d = (label, eye, o) => s(label, eye, { model: 'the hideout', ...o });
const w = (label, eye, o) => s(label, eye, { model: 'the mine digger', ...o });
export const ROUND = { place: 'space', sky: ['blue', 2.5], rows: [
  { height: 560, shots: [w('wheel', [60, 10, -80]), w('low', [-60, -30, -80])] },
  { height: 560, shots: [d('front', [-20, 20, -140]), d('quarter', [80, 40, -100])] },
  { height: 560, shots: [d('split', [0, 20, -130], { state: { split: 1, lost: [0, 1, 2, 3] } }), d('back', [-60, 30, 120])] },
] };
