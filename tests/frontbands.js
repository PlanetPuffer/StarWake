// What tests/frontbands*.test.js share: battles for the front line (src/sim/groundwar.js) flown to their end by scripted hands (tests/warpilots.js), and how they are
// held to the limits of the ground war design's §10. `node tests/tools/warfight.mjs` prints the table the limits come from. (Not a test file itself.)
import assert from 'node:assert/strict';
import { sample } from './sample.js';
import { flyFront } from './warpilots.js';

export const SECTORS = [3, 5, 8, 12];
/** The table of §10, "How hard": wins, least and most; an average pilot's middle length (s), and the longest at any sector; your army's share of what falls. */
export const LIMITS = Object.freeze({ weak: [0.6, 1], average: [0.8, 0.95], good: [0.93, 1], away: [0, 0.1], stands: [0.65, 1], vehicles: [0.65, 1], high: [0.65, 1], fliers: [0.6, 1], length: [240, 360], longest: 480, army: [0.25, 0.5] });
/** `n` battles of an attack and as many in open space at each of `sectors`, as a sample (sample.js) that machines can share: `how` they are flown (warpilots.js flyFront). */
export const flown = (name, n, { sectors = SECTORS, ...how } = {}) => sample(name, sectors.flatMap((sector) => ['attack', 'push'].flatMap((role) => Array.from({ length: n }, (_, i) => ({ role, sector, seed: 201 + i })))), (key) => ({ sector: key.sector, role: key.role, ...flyFront({ ...how, ...key }) }));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
export const wins = (all) => mean(all.map((r) => Number(r.won)));
/** The middle length of those won (s), and the mean share of what fell in them that your army broke. */
export const lengthOf = (all) => { const xs = all.filter((r) => r.won).map((r) => r.seconds).sort((a, b) => a - b); return xs[Math.floor(xs.length / 2)]; };
export const armyIn = (all) => mean(all.filter((r) => r.won).map((r) => r.army / (r.you + r.wing + r.army)));
/** `x`, `what` of battles `all`, lies from `least` to `most`; every battle told where it does not. */
export const between = (x, least, most, what, all) => assert.ok(x >= least && x <= most, `${what}: ${x.toFixed(2)}, not ${least} to ${most}\n${all.map((r) => `${r.role} ${r.sector}, ${r.seed}: ${r.won ? 'won' : r.died ? `shot down by ${r.killer}` : r.stuck ? 'no end' : 'lost'} ${Math.round(r.seconds)} s`).join('\n')}`);
