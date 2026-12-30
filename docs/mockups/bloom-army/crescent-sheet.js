// The Crescent with pods aboard, two ways, and how large a pod is beside it. Nothing of it is in the game.
//   npm run round -- docs/mockups/bloom-army/crescent-sheet.js <out>
import { MODELS as ALL } from '../../../scripts/studio/kitmodels.js';
import { PODS } from './pod.js';
import { SKY } from './sky.js';
import { HUNG, SHIPS, SKIMMER, held, laden, onShip } from './crescent-pods.js';
import { add, len, less } from './field.js';

export const MODELS = [...SHIPS, ...PODS, ...SKY, SKIMMER, ...ALL.filter((m) => m.name === 'interceptor')];
const ship = { at: [0, 0, 0], yaw: 0, pitch: 0 };
const seated = laden(ship), some = laden(ship, {}, (_, i) => i > 2);
const hung = [{ model: 'crescent', ...ship }, ...HUNG.flatMap((h) => { const long = len(less(h.from, h.at)) * 21 - 34, up = less(h.from, h.at); return [held(ship, 'pod', add(h.at, up, -0.4), up, { sleeps: 1 }), { ...held(ship, 'pod line', add(h.at, up, 36 / 21 / len(up) - 0.4), up), state: { long: Math.round(Math.max(8, long + 8)) } }]; })];
const Q = { eye: [-330, 70, -400], look: [0, 0, -70], fov: 40 }, F = { eye: [-60, 30, -560], look: [0, 0, 0], fov: 40 }, S = { eye: [-600, 20, -60], look: [0, 0, -40], fov: 40 };
const gate = onShip(ship, [0, 0, 10.6]);
export const ROUND = { place: 'space', sky: ['blue', 4.14], wide: 1500, rows: [
  { title: 'A. Seated along the inside of its horns, eight', height: 470, shots: [{ label: 'From off its bow', things: seated, ...Q }, { label: 'From ahead', things: seated, ...F }, { label: 'From the side', things: seated, ...S }] },
  { title: 'B. Hung in its open middle, eight', height: 470, shots: [{ label: '', things: hung, ...Q }, { label: '', things: hung, ...F }, { label: '', things: hung, ...S }] },
  { title: 'A, near by', height: 520, shots: [{ label: 'On its upper horn', things: seated, eye: [-150, 30, -190], look: [0, 105, -90], fov: 44 }, { label: 'Three gone: their empty seats', things: some, eye: [-150, 30, -210], look: [0, 95, -90], fov: 44 }, { label: 'Its gate, a pod, a gunner, a skimmer and your ship', things: [...laden(ship, { gate: 1 }), { model: 'pod', at: add(gate, [58, -18, 0]) }, { model: 'gunner', at: add(gate, [-50, 0, 0]) }, { model: 'skimmer', at: add(gate, [-84, -30, 0]) }, { model: 'your ship', at: add(gate, [-56, -44, 0]), scale: 1.25 }], eye: [60, 60, 470], look: [0, -10, 170], fov: 40 }] },
] };
