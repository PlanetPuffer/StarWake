// The mimic: today, and two ways. npm run round -- docs/mockups/still-creatures/mimic.js <out>
import { MIMICS } from './mimics.js';
import { TODAY } from './today.js';
export const MODELS = [...MIMICS, ...TODAY];
const eye = [-11, 6, -19], look = [0, 0, 0], fov = 42, shot = (model, label, state = {}, more = {}) => ({ model, label, state, eye, look, fov, ...more });
const row = (title, model) => ({ title, height: 330, shots: [shot(model, 'Asleep'), shot(model, 'It wakes', { open: 0.35, charge: 0.4 }), shot(model, 'About to lunge', { open: 1, charge: 1 }), shot(model, 'Dead', { dead: 1 })] });
const FAR = { eye: [-60, 30, -90], look: [0, 0, 0], fov: 26 };
export const ROUND = { place: 'space', sky: ['blue', 0.6], rows: [
  { title: 'Today, and from 110 off', height: 330, shots: [shot('today mimic', 'Today, awake: stones and a lamp'), shot('today mimic', 'Today, 110 off', {}, FAR), shot('mimic A', 'A, 110 off, awake', { open: 1, charge: 1 }, FAR), shot('mimic B', 'B, 110 off, awake', { open: 1, charge: 1 }, FAR)] },
  row('A (our pick). The jaw: the rock cracks across and is a mouth', 'mimic A'),
  row('B. The fists: a heap of stones that is a head and two hands', 'mimic B'),
] };
