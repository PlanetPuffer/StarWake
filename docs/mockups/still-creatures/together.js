// A nest as you come in on it: today, and with the ones we would pick. npm run round -- docs/mockups/still-creatures/together.js <out>
import { BROODS } from './broods.js';
import { NESTS } from './nests.js';
import { SPITTERS } from './spitters.js';
import { TODAY } from './today.js';
export const MODELS = [...SPITTERS, ...BROODS, ...NESTS, ...TODAY];
const spots = { spitter: [[-30, 0, -6, 0.2], [34, 0, 4, -0.5]], sac: [[4, 0, 8, 0.1]], pod: [[-14, 0, -12, 0], [-20, 0, -4, 2], [22, 0, -12, 1]], spire: [[-22, 0, 26, 0.4], [32, 0, 32, -0.6]] };
const NEW = { spitter: 'spitter A', sac: 'sac A', pod: 'pod A', spire: 'spire A' }, OLD = { spitter: 'today spitter', sac: 'today eggsac', pod: 'today pod', spire: 'today spire' }, LIFT = { spitter: 4.9, sac: 7.6 };
const scene = (names, label, how, act = {}) => ({ label, ...how, things: Object.entries(spots).flatMap(([kind, at]) => at.map(([x, y, z, yaw]) => ({ model: names[kind], at: [x, y + (names === OLD ? LIFT[kind] ?? 0 : 0), z], yaw, state: names === OLD ? {} : kind === 'spitter' || kind === 'sac' ? act : {} }))) });
const NEAR = { eye: [-40, 34, -74], look: [2, 6, 4], fov: 46 }, FAR = { eye: [-110, 80, -190], look: [2, 6, 6], fov: 40 };
export const ROUND = { place: 'alien', rows: [
  { title: 'A nest today', height: 420, shots: [scene(OLD, '230 off', FAR), scene(OLD, '85 off', NEAR)] },
  { title: 'The same nest with our picks, at rest', height: 420, shots: [scene(NEW, '230 off', FAR), scene(NEW, '85 off', NEAR)] },
  { title: '...and about to fire and to hatch', height: 420, shots: [scene(NEW, '230 off', FAR, { open: 1, charge: 1 }), scene(NEW, '85 off', NEAR, { open: 1, charge: 1 })] },
] };
