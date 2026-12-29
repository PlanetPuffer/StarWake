// The acid sac and the spire, their states. npm run round -- docs/mockups/still-creatures/scenery.js <out folder>
import { MODELS, rows } from './states.js';
export { MODELS };
export const ROUND = { place: 'alien', rows: [
  ...rows('pod', { name: 'The acid sac', near: { eye: [-7.6, 6.6, -13], look: [0, 3.4, 0], fov: 38 }, far: { eye: [-50, 40, -75], look: [0, 4, 0], fov: 20 }, off: 100, act: 'About to burst', a: 'A pointed globe of light in four hooked plates', b: 'One great cut stone, held by thorns' }),
  ...rows('spire', { name: 'The spire', near: { eye: [-25, 24, -50], look: [0, 19.5, 0], fov: 46 }, far: { eye: [-80, 58, -130], look: [0, 18, 0], fov: 30 }, off: 165, act: 'The nest wakes', a: 'One great horn of three strands, light down the grooves', b: 'Two horns wound about green glass' }),
] };
