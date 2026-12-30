// The hives, broad and tall, their states. npm run round -- docs/mockups/still-creatures/hives.js <out folder>
import { MODELS, rows } from './states.js';
export { MODELS };
export const ROUND = { place: 'rocky', rows: [
  ...rows('hive', { name: 'The broad hive', near: { eye: [-25, 21, -40], look: [0, 7, 0], fov: 38 }, far: { eye: [-90, 64, -145], look: [0, 6, 0], fov: 26, clear: true }, off: 185, act: 'About to send its young', a: 'Arches of shell that lift, three horns its young leave by', b: 'A shell burst open by the amber in it', place: 'rocky' }),
  ...rows('tall', { name: 'The tall hive', near: { eye: [-21, 18, -35], look: [0, 9, 0], fov: 38 }, far: { eye: [-90, 64, -145], look: [0, 8, 0], fov: 26, clear: true }, off: 185, act: 'About to send its young', a: 'Four long blades wound round a stem of light', b: 'A stand of amber, two briars wound up it', place: 'rocky' }),
] };
