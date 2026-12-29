// The hive, broad and tall: today, and two ways. npm run round -- docs/mockups/still-creatures/hive.js <out>
import { BROODS } from './broods.js';
import { TODAY } from './today.js';
export const MODELS = [...BROODS, ...TODAY];
const eye = [-21, 20, -36], look = [0, 8, 0], fov = 38, shot = (model, label, state = {}, more = {}) => ({ model, label, state, eye, look, fov, ...more });
const row = (title, a, b) => ({ title, height: 330, shots: [shot(a, 'Broad, at rest'), shot(a, 'Broad, about to send its young', { open: 1, charge: 1 }), shot(b, 'Tall, at rest'), shot(b, 'Tall, about to send its young', { open: 1, charge: 1 })] });
const FAR = { eye: [-90, 64, -145], look: [0, 6, 0], fov: 28, clear: true }, today = (label, more) => ({ things: [{ model: 'today hive', at: [0, 8, 0] }], label, eye, look, fov, ...more });
export const ROUND = { place: 'rocky', rows: [
  { title: 'Today, near and from your seat 185 off', height: 330, shots: [today('Today'), today('Today, 185 off', FAR), shot('hive A', 'A, 185 off', {}, FAR), shot('hive B', 'B, 185 off', {}, FAR)] },
  row('A (our pick). The bones: a brood nesting in the carcass of something greater', 'hive A', 'tall hive A'),
  row('B. The lungs: a breathing heap under ribs, it blows its young out of its throats', 'hive B', 'tall hive B'),
  { title: 'Dead', height: 330, shots: [shot('hive A', 'A, broad', { dead: 1 }), shot('tall hive A', 'A, tall', { dead: 1 }), shot('hive B', 'B, broad', { dead: 1 }), shot('tall hive B', 'B, tall', { dead: 1 })] },
] };
