// The Bloom's cruiser, the Crescent, for the owner (README.md): `npm run round -- <this file> <out> [--film | --stills]`.
import { OVARCH } from '../../../src/gen/warships/ovarch.js';
import { CRESCENT, DRIFT, HELD, MOUTHS, UNIT, passing } from './crescent.js';
import { RIDERS, rides } from './haul.js';

const LIT = { 'heat winch-1': 1, 'heat winch-2': 1, 'heat winch-3': 1, 'heat winch-4': 1, 'heat spit-1': 1, 'heat spit-2': 1 };
const cruiser = { name: 'crescent', warship: CRESCENT, origin: true, drift: DRIFT };
export const MODELS = [
  { ...cruiser, load: rides },
  { ...cruiser, name: 'crescent bare' }, // for the line of ships
  { ...cruiser, name: 'crescent falling' }, // breaks up, and stays so
  ...RIDERS,
  { name: 'vigil', show: { kind: 'cruiser', id: 'vigil' } }, { name: 'bombard', show: { kind: 'cruiser', id: 'bombard' } }, { name: 'ovarch', warship: OVARCH },
];

/** A place by the ship's own units, in the world's. */
const at = (x, y, z) => [x * UNIT, y * UNIT, z * UNIT];
const shot = (label, eye, look, fov, state = {}, more = {}) => ({ label, model: 'crescent', eye: at(...eye), look: at(...look), fov, state: { ...LIT, others: 0, ...state }, ...more });
/** From the pilot's seat, `far` off: above it and off its bow. */
const seat = (far) => { const l = Math.hypot(0.85, 0.3, -0.75); return { eye: [0.85, 0.3, -0.75].map((v, i) => (v / l) * far + at(0, 0, 1)[i]), look: at(0, 0, 1), fov: 60 }; };
const HUNTS = { others: 1, drift: 0.7, throw: 1, haul: 0.45, cradle: 1 };
const ease = (t, a, b) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
/** The states a scene moves through, by the second: `of(t)` taken ten times a second. */
const run = (seconds, of) => Array.from({ length: Math.round(seconds * 10) + 1 }, (_, i) => [i / 10, { ...LIT, ...of(i / 10) }]);
/** A wreck `z` along the ship on its way aft, and what stands open for it. */
const inside = (z) => ({ throw: 1, haul: 1, aft: z, ...passing(z) });
const WINCHES = [1, 2, 3, 4].map((n) => `winch-${n}`), SHOTS_AT = MOUTHS[0].map((v) => v * UNIT);

export const ROUND = {
  place: 'space', sky: ['rose', 0.9],
  rows: [
    { height: 560, shots: [{ label: 'From your seat, 300 off', model: 'crescent', state: { ...LIT, ...HUNTS }, ...seat(300) }, { label: 'From your seat, 800 off', model: 'crescent', state: { ...LIT, ...HUNTS }, ...seat(800) }] },
    { height: 440, shots: [shot('Front', [10, 4, -30], [0, 0.2, 0], 38), shot('Side', [40, 1.5, 0.5], [0, 0.2, 0.5], 34), shot('Back, its gate open', [10, 6, 33], [0, 0.2, 0], 34, { gate: 1 }), shot('Above', [8, 38, -1], [0, 0, 0.8], 34)] },
    { title: 'A wreck on its way: in at the bow, awake out of the stern', height: 460, shots: [
      shot('1. Drawn in on its line', [6.5, 2.6, -13], [0, 0.5, -4.2], 40, { others: 0, throw: 1, haul: 0.8, cradle: 1 }),
      shot('2. The cradle shuts on it', [6, 2.4, -9], [0, 0, -1.8], 40, { throw: 1, haul: 1, cradle: 0.3 }),
      shot('3. Red light runs aft with it', [9, 0.9, 2.2], [0, 0.1, 3.1], 36, inside(3.0)),
      shot('4. Out at the gate, awake', [4.6, 1.5, 17.5], [0.5, 0, 10.4], 34, inside(13)),
    ] },
    { height: 460, shots: [shot('Hurt: two winches and a spitter gone', [13, 6, -24], [0, 0.4, -0.5], 40, { gone: ['winch-1', 'winch-3', 'spit-1'] }), shot('Its gate shot off', [9, 4, 21], [0, 0.4, 6], 38, { gone: ['gate'] }), { label: 'It breaks in three', model: 'crescent falling', state: { gone: WINCHES, broken: 5 }, eye: at(29, 7, -14), look: at(0, 0, 0), fov: 46 }] },
    { height: 330, shots: [{ label: 'At one scale: the Vigil, the Bombard, the Ovarch, the Crescent', things: [{ model: 'vigil', at: [0, 0, 640] }, { model: 'bombard', at: [0, 0, 250] }, { model: 'ovarch', at: [0, 0, -60] }, { model: 'crescent bare', at: [0, 0, -380] }].map((t) => ({ ...t, yaw: 0.35 })), state: LIT, eye: [2500, 160, 100], look: [0, 0, 100], fov: 19 }] },
  ],
  scenes: [
    { words: ['The Crescent, the Bloom\'s cruiser', 'it hauls in the wrecks round it, and sends them back at you'], model: 'crescent', seconds: 5, eye: [at(24, 8, -23), at(21, 5.5, -19)], look: at(0, -1.6, -1.6), fov: 50, keys: run(5, (t) => ({ others: 1, drift: 0.3 + t * 0.03 })) },
    { words: ['It throws a line', 'one from each of four winches, to any wreck in reach'], model: 'crescent', seconds: 4.6, eye: [at(14, 6, -22), at(12.5, 5, -20)], look: at(1.5, -1.6, -5.4), fov: 50, keys: run(4.6, (t) => ({ others: 1, drift: 0.45, throw: Math.max(0.02, ease(t, 0.6, 2.2)), haul: ease(t, 2.4, 6.5) })) },
    { words: ['It draws the wreck in', 'the others wait on their lines: you can shoot them there'], model: 'crescent', seconds: 6.6, eye: [at(12, 4.5, -17), at(9.5, 3, -12)], look: [at(0.6, -2.1, -1.4), at(0.4, -1.7, 0.2)], fov: 48, keys: run(6.6, (t) => ({ others: 1, drift: 0.5 + t * 0.03, throw: 1, haul: 0.38 + 0.62 * ease(t, 0, 4.2), cradle: ease(t, 0, 1.4) * (1 - ease(t, 4.5, 5.9)) })) },
    { words: ['Shut in, it goes aft', 'plates lift over red light as it passes'], model: 'crescent', seconds: 7.4, eye: [at(10.5, 1.4, -2.5), at(10.5, 1.0, 5.2)], look: [at(0, -1.6, 3.2), at(0, -1.6, 5.4)], fov: 46, keys: run(7.4, (t) => ({ others: 0, ...inside(HELD[2] + ease(t, 0.4, 10) * 12.6) })) },
    { words: ['The gate opens, and a raider flies out awake', 'meet it there: the gate can be shot off while it is open'], model: 'crescent', seconds: 6.4, eye: [at(5.6, 2, 16), at(6.4, 2.4, 20)], look: [at(0, -1.1, 8.4), at(0.8, -0.3, 11.5)], fov: 48, keys: run(6.4, (t) => ({ others: 0, ...inside(5.4 + t * 1.25 + Math.max(0, t - 3.4) ** 2 * 0.7) })) },
    { words: ['Shoot a winch off', 'its line drops, and the wreck on it goes free'], model: 'crescent', seconds: 5.4, eye: [at(9, 7, -21), at(8, 6.4, -19)], look: at(0.6, 0.4, -3.6), fov: 50, blasts: [[1.0, SHOTS_AT, 1.2], [1.35, SHOTS_AT, 1.6], [1.7, SHOTS_AT, 4]], keys: run(5.4, (t) => ({ others: 1, drift: 0.62, ...(t >= 1.7 && { gone: ['winch-1'], loose: Math.max(0.001, (t - 1.7) * 0.3) }) })) },
    { words: ['All four gone, and it breaks up', 'three blasts along it for a warning, then both horns come away'], model: 'crescent falling', seconds: 8, eye: [at(23, 5, -16), at(28, 7, -15)], look: at(0, -1.6, 0.4), fov: 46, blasts: [[0.4, at(1.6, -5, -1), 4], [1.3, at(1.8, 3.4, 2), 4.5], [2.2, at(2, 1, 6), 5.5], [3, at(1.5, 3.2, 2.4), 9], [3, at(1.5, -3.2, 2.4), 9]], keys: run(8, (t) => ({ gone: WINCHES, broken: Math.max(0, t - 3) })) },
  ],
};
