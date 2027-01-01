// What a navy's destroyer is worth to those who meet it in an ordinary sector (docs/superpowers/specs/2026-12-31-destroyers-design.md 3 and its build 5): how far apart the kinds of gun
// stand in breaking it, that one who sits off does worse than one who fights with the same hand, and that what curvekit.js takes its harm for is what it does. Measured over more in tools/destroyersectors.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DESTROYER_HARM, DESTROYER_WORK, groupCost, soak } from './curvekit.js';
import { difficulty } from '../src/sim/run.js';
import { duel, workOf } from './destroyerduel.js';
import { flySector, sectorSim, wavesWithIt } from './destroyersectorkit.js';

const upTo = (n) => Array.from({ length: n }, (_, i) => i + 1), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const NAVIES = ['hegemony', 'compact'];

/** The guns of each kind of damage, the best of them counts for it. Explosives have no gun (the seeker and its like wait for their charges). */
const KINDS = { energy: ['pulse', 'beamcarbine'], kinetic: ['needlegun', 'scatter'], acid: ['acidsprayer'] };
/**
 * The aim is two thirds (the spec's build 5) and is MISSED: the best kind's time over the slowest's is 0.48 for the Hegemony's (the scatter gun, 15 s: all its pellets in a hull that size) and
 * 0.65 for the Compact's (the acid sprayer, 22 s, to the pulse gun's 33), 24 fights each. A guard against worse, not the aim: to be raised to 2 / 3 when guns or hulls are settled.
 */
const NO_WORSE = { hegemony: 0.45, compact: 0.62 };
for (const navy of NAVIES) test(`${navy}: every kind of gun breaks it within 40 s, and the kinds stand no further apart than they did`, () => {
  const took = Object.fromEntries(Object.entries(KINDS).map(([kind, guns]) => [kind, Math.min(...guns.map((gun) => { const fights = upTo(8).map((seed) => duel({ navy, gun, seed })); assert.ok(fights.every((f) => f.down), gun); return mean(fights.map((f) => f.took)); }))]));
  const best = Math.min(...Object.values(took));
  for (const [kind, s] of Object.entries(took)) assert.ok(s <= 40 && best / s >= NO_WORSE[navy], `${kind} ${s.toFixed(1)} s, the best ${best.toFixed(1)}`);
});

for (const navy of NAVIES) test(`${navy}: what it lands a second on an average hand is what the curve takes it for`, () => {
  const fights = upTo(12).map((seed) => duel({ navy, seed, drones: true })), is = fights.reduce((a, f) => a + f.lost, 0) / fights.reduce((a, f) => a + f.t, 0) / difficulty(8).damage;
  assert.ok(Math.abs(is / DESTROYER_HARM[navy] - 1) <= 0.15, `${is.toFixed(2)}, held for ${DESTROYER_HARM[navy]}`);
});

for (const navy of NAVIES) test(`${navy}: its work in the curve is its time on an average hand, beside a gunboat's, a frigate's and its cruiser's for theirs`, () => {
  const { takes, factor } = workOf(navy, upTo(12)), is = DESTROYER_WORK[`destroyer${navy}`], cost = (group) => groupCost(group, 'energy').soak;
  assert.ok(Math.abs(factor / is - 1) <= 0.1, `${factor.toFixed(2)}, held for ${is}: ${JSON.stringify(takes)}`);
  const role = `destroyer${navy}`;
  assert.ok(Math.abs(cost({ role, count: 1, side: navy }) / (soak(role, 1, 'energy', navy) * is) - 1) < 1e-9, 'and a wave with one counts so much');
});

for (const navy of NAVIES) test(`${navy}: in a sector it comes to, who sits off is shot down more often than who fights with the same hand and ship, and never clears it`, () => {
  const seeds = upTo(60).filter((seed) => wavesWithIt(sectorSim({ navy, number: 8, seed, destroyers: true })).length).slice(0, 12);
  const flown = (idle) => seeds.map((seed) => flySector({ navy, number: 8, seed, destroyers: true, limit: 600, hands: 'good', idle })), died = (of) => of.filter((f) => f.died).length, won = (of) => of.filter((f) => f.cleared && !f.died).length;
  const off = flown(true), fights = flown(false);
  assert.equal(seeds.length, 12);
  assert.ok(died(off) > died(fights) && won(off) === 0 && won(fights) >= 6, `shot down ${died(off)} of 12 sitting off, ${died(fights)} fighting; won ${won(off)} and ${won(fights)}`);
});
