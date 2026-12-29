// The rooted spitter: today, and three ways. npm run round -- docs/mockups/still-creatures/spitter.js <out>
import { SPITTERS } from './spitters.js';
import { TODAY } from './today.js';
export const MODELS = [...SPITTERS, ...TODAY];
const eye = [-9, 7.5, -15], look = [0, 4.4, 0], fov = 38, shot = (model, label, state = {}, more = {}) => ({ model, label, state, eye, look, fov, ...more });
const row = (title, model) => ({ title, height: 330, shots: [shot(model, 'At rest'), shot(model, 'About to spit', { open: 1, charge: 1 }), shot(model, 'Hit: it flinches', { hurt: 1 }), shot(model, 'Dead', { dead: 1 })] });
const today = (label, more) => ({ things: [{ model: 'today spitter', at: [0, 4.9, 0] }], label, eye, look, fov, ...more });
const FAR = { eye: [-50, 40, -75], look: [0, 4, 0], fov: 26 };
export const ROUND = { place: 'alien', rows: [
  { title: 'Today, near and from your seat 100 off', height: 330, shots: [today('Today'), today('Today, 100 off', FAR), shot('spitter A', 'A, 100 off, about to spit', { open: 1, charge: 1 }, FAR), shot('spitter B', 'B, 100 off, about to spit', { open: 1, charge: 1 }, FAR), shot('spitter C', 'C, 100 off, about to spit', { open: 1, charge: 1 }, FAR)] },
  row('A (our pick). The maw: a mouth in a cup of shell, four toothed jaws that open toward you', 'spitter A'),
  row('B. The hood: a bone-headed neck that turns after you, its hood spreads and its throat fills', 'spitter B'),
  row('C. The sting: an armoured body that never leaves its spot, its tail strikes over its head', 'spitter C'),
] };
