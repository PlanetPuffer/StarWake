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
/** What each battle won took on the ground (s), and the share of what fell in it that your army broke. */
export const lengths = (all) => all.filter((r) => r.won).map((r) => r.ground);
export const armyIn = (all) => all.filter((r) => r.won).map((r) => r.army / (r.you + r.wing + r.army));
/**
 * How far a sample may lie past a limit by chance alone. The table is of all battles there could be, forty a row flown on GitHub show it (warfight.mjs), and a file here has minutes; so it asks only what so few battles can answer: whether
 * they lie further past the limit than one sample in a hundred would (2.33 standard errors) of a battle that was right at it. Of wins that is of the limit itself; of a middle or a mean, of how the battles measured are spread (a middle strays a quarter more).
 */
const CHANCE = 2.33;
const strays = (limit, n) => CHANCE * Math.sqrt((limit * (1 - limit)) / n);
const spread = (xs) => { const m = mean(xs); return CHANCE * Math.sqrt(mean(xs.map((x) => (x - m) ** 2)) / Math.max(1, xs.length)); };
const told = (all) => all.map((r) => `${r.role} ${r.sector}, ${r.seed}: ${r.won ? 'won' : r.died ? `shot down by ${r.killer}` : r.stuck ? 'no end' : 'lost'} ${Math.round(r.seconds)} s`).join('\n');
/** `x`, `what` of battles `all`, lies from `least` to `most`; every battle told where it does not. */
export const between = (x, least, most, what, all) => assert.ok(x >= least && x <= most, `${what}: ${x.toFixed(2)}, not ${least.toFixed(2)} to ${most.toFixed(2)}\n${told(all)}`);
/** The wins of `all` are of battles that keep to `least` and `most`. */
export const winning = (all, [least, most], what) => between(wins(all), least - strays(least, all.length), most + strays(most, all.length), what, all);
/** …and the middle of `xs`, or their mean. */
export const middling = (xs, [least, most], what, all) => between([...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)], least - 1.25 * spread(xs), most + 1.25 * spread(xs), what, all);
export const averaging = (xs, [least, most], what, all) => between(mean(xs), least - spread(xs), most + spread(xs), what, all);
