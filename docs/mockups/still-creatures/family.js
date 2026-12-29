// The sheet to judge by: a whole nest, the mimic and the spore, today and in each of the two families.
//   npm run round -- docs/mockups/still-creatures/family.js <out folder>
import { GLASSY } from './glass.js';
import { SHELLED } from './shelled.js';
import { STONES } from './stones.js';
import { LIFT, TODAY } from './today.js';
export const MODELS = [...SHELLED, ...GLASSY, ...STONES, ...TODAY];
const spots = { spitter: [[-33, 0, -20, 0.1], [41, 0, -18, -0.5]], sac: [[2, 0, 2, 0.1]], hive: [[-38, 0, 34, 0.35]], tall: [[64, 0, 14, -0.3]], pod: [[-13, 0, -17, 0], [-20, 0, -10, 2], [17, 0, -17, 1]], spire: [[-13, 0, 34, 0.4], [37, 0, 33, -0.6]] };
const OLD = { spitter: 'spitter', sac: 'eggsac', hive: 'hive', tall: 'tall', pod: 'pod', spire: 'spire' };
const NEAR = { eye: [-34, 32, -78], look: [4, 9, 8], fov: 41 }, FAR = { eye: [-92, 74, -196], look: [2, 9, 10], fov: 32 };
const nest = (way, label, how, act = {}) => ({ label, ...how, things: Object.entries(spots).flatMap(([kind, at]) => at.map(([x, y, z, yaw]) => (way ? { model: `${kind} ${way}`, at: [x, y, z], yaw, state: ['pod', 'spire'].includes(kind) ? {} : act } : { model: `today ${OLD[kind]}`, at: [x, y + (LIFT[OLD[kind]] ?? 0), z], yaw }))) });
const row = (title, way) => ({ title, height: 400, shots: [nest(way, 'From 230 off', FAR), nest(way, 'From 90 off', NEAR)] });
const space = { place: 'space', eye: [-17, 9, -29], look: [0, 0, 0], fov: 36 }, five = [[0, 0, 0], [2.7, 1.2, 2], [-2.6, -1.0, 3], [1.9, -1.7, -2], [-2.2, 1.7, -1]];
const spores = (model, label) => ({ place: 'space', label, eye: [-7, 4.5, -12.5], look: [0, 0, 0], fov: 30, things: five.map((at, i) => ({ model, at, yaw: i * 0.3, roll: i })) });
export const ROUND = { place: 'alien', sky: ['blue', 0.6], rows: [
  row('Today', null),
  row('A. Shelled (our pick): fitted plates of bone that open, the light in the seams', 'A'),
  row('B. Glass: lit shards grown up through bone and thorn', 'B'),
  { title: 'The mimic: a plain rock until it wakes', height: 330, shots: [{ ...space, model: 'today mimic', label: 'Today, awake' }, { ...space, model: 'mimic A', label: 'A or B, asleep' }, { ...space, model: 'mimic A', state: { open: 1 }, label: 'A, awake' }, { ...space, model: 'mimic B', state: { open: 1 }, label: 'B, awake' }] },
  { title: 'The spores', height: 280, shots: [spores('today spore', 'Today'), spores('spore A', 'A'), spores('spore B', 'B')] },
] };
