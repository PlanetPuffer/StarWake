// The rows of the sheets that show each creature's states: today's from near and from the seat, then each family's at rest, about to act, struck, dead.
import { GLASSY } from './glass.js';
import { SHELLED } from './shelled.js';
import { STONES } from './stones.js';
import { LIFT, TODAY } from './today.js';
export const MODELS = [...SHELLED, ...GLASSY, ...STONES, ...TODAY];
/** One creature: `kind`, its `old` name, where it is seen from `near` and `far`, and what it says as it acts. */
export function rows(kind, { old = kind, near, far, off, act, name, a, b, place = 'alien', awake = {}, rest = 'At rest', height = 320 }) {
  const today = (how, label) => ({ things: [{ model: `today ${old}`, at: [0, LIFT[old] ?? 0, 0] }], label, place, ...how }), one = (way, label, state, how = near) => ({ things: [{ model: `${kind} ${way}`, at: [0, 0, 0], yaw: { sac: 0.3, tall: 0.3, pod: 0.3 }[kind] ?? 0, state }], label, place, ...how });
  const row = (title, way) => ({ title, height, shots: [one(way, rest, {}), one(way, act, { open: 1 }), one(way, 'Struck: it cracks there', { hurt: 1, ...awake }), one(way, 'Dead', { dead: 1 })] });
  return [
    { title: name, height: Math.round(height * 0.8), shots: [today(near, 'Today'), today(far, `Today, ${off} off`), one('A', `A, ${off} off`, awake, far), one('B', `B, ${off} off`, awake, far)] },
    row(`A. ${a}`, 'A'), row(`B. ${b}`, 'B'),
  ];
}
