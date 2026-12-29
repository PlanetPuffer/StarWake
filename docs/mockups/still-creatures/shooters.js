// The spitter and the hatching sac, their states. npm run round -- docs/mockups/still-creatures/shooters.js <out folder>
import { MODELS, rows } from './states.js';
export { MODELS };
export const ROUND = { place: 'alien', rows: [
  ...rows('spitter', { name: 'The spitter', near: { eye: [-10, 8, -17.5], look: [0, 4.2, 0], fov: 38 }, far: { eye: [-50, 40, -75], look: [0, 4, 0], fov: 26 }, off: 100, act: 'About to spit', a: 'An armoured neck, a beak of four jaws that opens at you', b: 'A fist of green glass that spreads as it fills' }),
  ...rows('sac', { old: 'eggsac', name: 'The hatching sac', near: { eye: [-19, 15, -32], look: [0, 7, 0], fov: 38 }, far: { eye: [-80, 58, -130], look: [0, 6, 0], fov: 26 }, off: 165, act: 'About to hatch', a: 'A bud of plates wound shut; they part as it hatches', b: 'Amber shards standing point to point; they lean apart' }),
] };
