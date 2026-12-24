// The battle band with ships and repairs bought (the hangar command design, §4.1; the fleet war's, §9.1): everything your capital sells, nobody flying,
// wins no battle by itself; and what it asks is no small part of what the battle pays (§8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTOR_CREDITS } from '../src/sim/run.js';
import { CLEAR_BONUS } from '../src/sim/world.js';
import { battlePay } from '../src/sim/bosspay.js';
import { landingFactor } from '../src/sim/landing.js';
import { SOLD } from '../src/sim/bayorders.js';
import { RANKS, rankPerks } from '../src/sim/ranks.js';
import { flyBattle } from './battlepilots.js';

const SEEDS = [1, 2, 3, 4, 5, 6];
const EVERYTHING = ['elite', 'fighters', 'bombers'];
// Three orders a sector: with a veteran pilot in one of their places, flying the way that won by the most
// (`fleetwar.mjs --buy`: elite, veteran and bombers 0.13 and 0.09 on cover, no other three over 0.12).
// Repairs to your capital on top of them, three a battle (`fleetwar.mjs --buy all+fix-hull+fix-hull+fix-hull`): three
// patches win by the most, and nothing stops them.
const PATCHES = ['fix-hull', 'fix-hull', 'fix-hull'];
const BUYS = [...['with', 'attack', 'cover'].map((way) => [EVERYTHING, way]), [['elite', 'veteran', 'bombers'], 'cover'],
  ...['attack', 'cover'].map((way) => [[...EVERYTHING, ...PATCHES], way])];
const RANK = 3; // the rank that opens all three
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const said = (r) => `${(r.length / 60).toFixed(2)} min, margin ${r.margin.toFixed(3)}`;

for (const [buy, way] of BUYS) for (const side of ['compact', 'hegemony']) {
  test(`${buy.join(', ')} bought and nobody flying, flying for the ${side}, the ships flying ${way}: no walkover (mean margin at most 0.25, every battle at least 5.5 minutes)`, (t) => {
    const runs = SEEDS.map((seed) => flyBattle({ side, seed, rank: RANK, buy, way }));
    t.diagnostic(runs.map(said).join('; '));
    const margin = mean(runs.map((r) => r.margin));
    assert.ok(margin <= 0.25, `mean margin ${margin.toFixed(3)}`);
    for (const r of runs) assert.equal(r.away, 3, 'all three got out');
    for (const r of runs) assert.ok(r.mended >= buy.filter((id) => id === 'fix-hull').length - 1, `${r.mended} patches bought`); // a fight won early may leave the last
    for (const r of runs) assert.ok(r.length >= 5.5 * 60, said(r));
  });
}

test('the bombers and two orders more cost at least half of what winning that battle pays, even at the deepest discount', () => {
  const off = 1 - Math.max(...RANKS.map((r) => rankPerks(r.rank).aboard));
  // The dearest base first is the cheapest way round, each further order in a sector half its own price more.
  const least = [SOLD.bay.bombers.price, SOLD.bay.elite.price, SOLD.bay.fighters.price].sort((a, b) => b - a).reduce((n, p, i) => n + p * (1 + 0.5 * i), 0);
  for (let s = 7; s <= 16; s++) {
    const asked = least * landingFactor(s, 1) * off, paid = battlePay(s) + (CLEAR_BONUS * s) / 10 + SECTOR_CREDITS;
    assert.ok(asked >= paid / 2, `sector ${s}: ${Math.round(asked)} against ${paid} paid`);
  }
});
