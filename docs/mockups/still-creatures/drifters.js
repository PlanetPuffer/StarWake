// The mimic and the spore, their states. npm run round -- docs/mockups/still-creatures/drifters.js <out folder>
import { MODELS, rows } from './states.js';
export { MODELS };
const spore = { eye: [-1.7, 1.1, -2.9], look: [0, 0, 0.05], fov: 38, place: 'space' }, s = (model, label, state = {}) => ({ model, label, state, ...spore });
export const ROUND = { place: 'space', sky: ['blue', 0.6], rows: [
  ...rows('mimic', { name: 'The mimic', near: { eye: [-11.5, 6, -20], look: [0, 0, 0], fov: 42 }, far: { eye: [-60, 30, -90], look: [0, 0, 0], fov: 22 }, off: 110, rest: 'Asleep: a plain rock', act: 'Awake, about to lunge', awake: { open: 1 }, place: 'space', a: 'The rock cracks across: jaws lined with shell', b: 'The rock bursts into petals: a geode with a bite' }),
  { title: 'The spore', height: 300, shots: [s('today spore', 'Today'), s('spore A', 'A. Hooked plates'), s('spore A', 'A, struck', { hurt: 1 }), s('spore B', 'B. Shards'), s('spore B', 'B, struck', { hurt: 1 })] },
] };
