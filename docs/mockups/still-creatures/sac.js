// The hatching sac: today, and two ways. npm run round -- docs/mockups/still-creatures/sac.js <out>
import { BROODS } from './broods.js';
import { TODAY } from './today.js';
export const MODELS = [...BROODS, ...TODAY];
const eye = [-19, 17, -31], look = [0, 7, 0], fov = 38, shot = (model, label, state = {}, more = {}) => ({ model, label, state, eye, look, fov, ...more });
const row = (title, model) => ({ title, height: 330, shots: [shot(model, 'At rest: it breathes'), shot(model, 'About to hatch', { open: 1, charge: 1 }), shot(model, 'Hit: it flinches', { hurt: 1 }), shot(model, 'Dead', { dead: 1 })] });
const FAR = { eye: [-90, 60, -140], look: [0, 6, 0], fov: 26 }, today = (label, more) => ({ things: [{ model: 'today eggsac', at: [0, 7.6, 0] }], label, eye, look, fov, ...more });
export const ROUND = { place: 'alien', rows: [
  { title: 'Today, near and from your seat 180 off', height: 330, shots: [today('Today'), today('Today, 180 off', FAR), shot('sac A', 'A, 180 off, at rest', {}, FAR), shot('sac B', 'B, 180 off, at rest', {}, FAR)] },
  row('A (our pick). The womb: one great sac slung between tusks, the young curled inside', 'sac A'),
  row('B. The clutch: eggs in a hand of bone that lifts to let one out', 'sac B'),
] };
