// The front line won and lost (src/sim/groundwar.js), held to the limits of the ground war design's §10 by scripted hands (tests/warpilots.js): who
// wins it in every sector, how long it takes, how much of it your army does, and that nobody wins it by staying out. `node tests/tools/warfight.mjs` prints the table these come from.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sample } from './sample.js';
import { flyFront } from './warpilots.js';

const SECTORS = [3, 5, 8, 12], ROLES = ['attack', 'push'];
/** `n` battles of each role in each of `sectors`, as a sample that machines can share. */
const flown = (name, n, { sectors = SECTORS, ...how }) => sample(name, sectors.flatMap((sector) => ROLES.flatMap((role) => Array.from({ length: n }, (_, i) => ({ role, sector, seed: 201 + i })))), (key) => flyFront({ ...how, ...key }));
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length), middle = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
const wins = (all) => mean(all.map((r) => Number(r.won))), row = (all, sector) => all.filter((_, i) => Math.floor(i / (all.length / SECTORS.length)) === SECTORS.indexOf(sector));
const told = (all) => all.map((r) => `seed ${r.seed}: ${r.won ? 'won' : r.died ? `shot down by ${r.killer}` : r.stuck ? 'no end' : 'lost'} ${Math.round(r.seconds)} s`).join('\n');
const between = (x, least, most, what, all) => assert.ok(x >= least && x <= most, `${what}: ${x.toFixed(2)}, not ${least} to ${most}\n${told(all)}`);

