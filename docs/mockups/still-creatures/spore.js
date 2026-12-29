// The spore a jelly bursts into: today, and two ways. npm run round -- docs/mockups/still-creatures/spore.js <out>
import { SPORES } from './nests.js';
import { TODAY } from './today.js';
export const MODELS = [...SPORES, ...TODAY];
const near = { eye: [-1.7, 1.1, -2.9], look: [0, 0, 0.15], fov: 38 }, far = { eye: [-15, 9, -26], look: [0, 0, 0], fov: 26 }, shot = (model, label, how) => ({ model, label, ...how });
const five = [[0, 0, 0], [3.4, 1.8, 2], [-3.2, -1.6, 3], [2.2, -2.6, -2], [-3.0, 2.5, -1]], swarm = (model, label) => ({ things: five.map((at, i) => ({ model, at, yaw: i * 0.3, roll: i })), label, ...far });
export const ROUND = { place: 'space', sky: ['blue', 0.6], rows: [
  { height: 330, title: 'The spore, near by', shots: [shot('today spore', 'Today', near), shot('spore A', 'A (our pick). The burr', near), shot('spore B', 'B. The spinner', near)] },
  { height: 330, title: 'Five of them, 30 off', shots: [swarm('today spore', 'Today'), swarm('spore A', 'A'), swarm('spore B', 'B')] },
] };
