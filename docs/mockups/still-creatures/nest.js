// A nest's acid sac and spire: today, and two ways. npm run round -- docs/mockups/still-creatures/nest.js <out>
import { NESTS } from './nests.js';
import { TODAY } from './today.js';
export const MODELS = [...NESTS, ...TODAY];
const POD = { eye: [-8.4, 7.6, -14.5], look: [0, 3, 0], fov: 38 }, SPIRE = { eye: [-24, 24, -46], look: [0, 19, 0], fov: 46 }, FAR = { eye: [-62, 34, -110], look: [0, 12, 0], fov: 30 };
const shot = (model, label, how, state = {}) => ({ model, label, state, ...how });
const spots = [[-10, 0, 4], [-4, 0, -9], [12, 0, 2]], scene = (pod, spire, label, state = {}) => ({ things: [{ model: spire, at: [3, 0, 10], yaw: 0.4 }, ...spots.map((at, i) => ({ model: pod, at, yaw: i * 1.7 }))], state, label, ...FAR });
const row = (title, k) => ({ title, height: 360, shots: [shot(`pod ${k}`, 'Acid sac, at rest', POD), shot(`pod ${k}`, 'Hit: it swells to burst', POD, { charge: 1 }), shot(`pod ${k}`, 'Dead', POD, { dead: 1 }), { ...SPIRE, things: [{ model: `spire ${k}`, at: [0, 0, 0], yaw: k === 'A' ? 0.4 : 0.2 }], label: 'Spire' }, scene(`pod ${k}`, `spire ${k}`, '125 off')] });
export const ROUND = { place: 'alien', rows: [
  { title: 'Today', height: 360, shots: [shot('today pod', 'Acid sac', POD), shot('today spire', 'Spire', SPIRE), scene('today pod', 'today spire', '125 off')] },
  row('A (our pick). The gall and the horn: a sac in four claws, a great horn wound with lit sinew', 'A'),
  row('B. The blisters and the watcher: a mouth that puffs spores; an eye in claws that turns after you', 'B'),
] };
