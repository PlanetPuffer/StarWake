// The battle band with orders bought (the hangar command design, §4.1): whole battles with every order your capital takes
// bought and nobody flying, which no buying wins by itself (not a test file itself). battleorders.test.js flies the best
// pair every way, battlepairs.test.js the other pairs, battlethree.test.js an improved capital's three: apart, since each
// flies a dozen battles or more, minutes of it, and files run side by side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flyBattle } from './battlepilots.js';

const SEEDS = [1, 2, 3, 4, 5, 6];
const RANK = 3; // the rank that opens all that is sold
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const said = (r) => `${(r.length / 60).toFixed(2)} min, margin ${r.margin.toFixed(3)}`;

/** The test that `buy`, sent `way` for `side` from a capital improved to `levels`, wins no walkover. */
export function noWalkover(buy, way, side, levels) {
  test(`${buy.join(', ')} bought${levels ? ' from an improved capital' : ''} and nobody flying, flying for the ${side}, the ships flying ${way}: no walkover (mean margin at most 0.25, every battle at least 5.5 minutes)`, (t) => {
    const runs = SEEDS.map((seed) => flyBattle({ side, seed, rank: RANK, buy, way, ...(levels && { levels }) }));
    t.diagnostic(runs.map(said).join('; '));
    const margin = mean(runs.map((r) => r.margin));
    assert.ok(margin <= 0.25, `mean margin ${margin.toFixed(3)}`);
    for (const r of runs) assert.equal(r.away, buy.length, 'every one got out');
    for (const r of runs) assert.ok(r.length >= 5.5 * 60, said(r));
  });
}
