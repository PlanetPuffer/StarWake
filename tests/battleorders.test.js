// The battle band with ships bought (the hangar command design, §4.1): every order your capital takes, nobody flying,
// wins no battle by itself; and what it asks is no small part of what the battle pays (§8).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SECTOR_CREDITS } from '../src/sim/run.js';
import { CLEAR_BONUS } from '../src/sim/world.js';
import { battlePay } from '../src/sim/bosspay.js';
import { PILOT_PRICES, landingFactor } from '../src/sim/landing.js';
import { SOLD } from '../src/sim/bayorders.js';
import { RANKS, rankPerks } from '../src/sim/ranks.js';
import { flyBattle } from './battlepilots.js';

const SEEDS = [1, 2, 3, 4, 5, 6];
// Two orders a battle from a ship as built: the elite and the bombers every way, and flying the way that won by the most the
// other two pairs of the best three (the elite, a veteran pilot and the bombers: `fleetwar.mjs --buy`) and the fighters.
const BUYS = [...['with', 'attack', 'cover'].map((way) => [['elite', 'bombers'], way]), [['veteran', 'bombers'], 'cover'], [['elite', 'veteran'], 'cover'], [['fighters', 'bombers'], 'cover']];
const RANK = 3; // the rank that opens all of them
const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
const said = (r) => `${(r.length / 60).toFixed(2)} min, margin ${r.margin.toFixed(3)}`;

for (const [buy, way] of BUYS) for (const side of ['compact', 'hegemony']) {
  test(`${buy.join(', ')} bought and nobody flying, flying for the ${side}, the ships flying ${way}: no walkover (mean margin at most 0.25, every battle at least 5.5 minutes)`, (t) => {
    const runs = SEEDS.map((seed) => flyBattle({ side, seed, rank: RANK, buy, way }));
    t.diagnostic(runs.map(said).join('; '));
    const margin = mean(runs.map((r) => r.margin));
    assert.ok(margin <= 0.25, `mean margin ${margin.toFixed(3)}`);
    for (const r of runs) assert.equal(r.away, 2, 'both got out');
    for (const r of runs) assert.ok(r.length >= 5.5 * 60, said(r));
  });
}

// The capital improved in every part (the capital tab design, §4) sells a battle a third order, and its crews are quick.
for (const [side, way] of [['compact', 'attack'], ['hegemony', 'cover']]) {
  test(`three orders from an improved capital and nobody flying, flying for the ${side}, the ships flying ${way}: no walkover either`, (t) => {
    const buy = ['elite', 'veteran', 'bombers'], levels = { bays: 2, defences: 2, engines: 2, decks: 2 };
    const runs = SEEDS.map((seed) => flyBattle({ side, seed, rank: RANK, buy, way, levels }));
    t.diagnostic(runs.map(said).join('; '));
    const margin = mean(runs.map((r) => r.margin));
    assert.ok(margin <= 0.25, `mean margin ${margin.toFixed(3)}`);
    for (const r of runs) assert.equal(r.away, 3, 'all three got out');
    for (const r of runs) assert.ok(r.length >= 5.5 * 60, said(r));
  });
}

const DEEPEST = 1 - Math.max(...RANKS.map((r) => rankPerks(r.rank).aboard));
/** Orders that come to `asked` before the scaling, as a share of what winning the battle pays, at sector `s` and the deepest discount. */
const share = (asked, s) => (asked * landingFactor(s, 1) * DEEPEST) / (battlePay(s) + (CLEAR_BONUS * s) / 10 + SECTOR_CREDITS);

// The two below hold the orders' prices. Both were set when a battle took more of them than it does (capitalstate.js ORDERS):
// what one battle can now be made to cost is less (the cruisers design, "Two orders a battle").
// Bays improved twice sell every order at its first price, which the owner approved: three then fall under the half that
// the test below holds for three rising prices, from sector 11 at the deepest discount. Four, the cheapest pilot among them, do not.
test('at their first prices, four orders cost at least half of what the battle pays, and three two fifths', () => {
  const three = SOLD.bay.bombers.price + SOLD.bay.elite.price + SOLD.bay.fighters.price, four = three + Math.min(...Object.values(PILOT_PRICES));
  for (let s = 7; s <= 16; s++) {
    assert.ok(share(four, s) >= 0.5, `sector ${s}: four at ${share(four, s).toFixed(2)}`);
    assert.ok(share(three, s) >= (s <= 10 ? 0.5 : 0.4), `sector ${s}: three at ${share(three, s).toFixed(2)}`);
  }
});

test('the bombers and two orders more cost at least half of what winning that battle pays, even at the deepest discount', () => {
  // The dearest base first is the cheapest way round, each further order in a sector half its own price more.
  const least = [SOLD.bay.bombers.price, SOLD.bay.elite.price, SOLD.bay.fighters.price].sort((a, b) => b - a).reduce((n, p, i) => n + p * (1 + 0.5 * i), 0);
  for (let s = 7; s <= 16; s++) {
    assert.ok(share(least, s) >= 0.5, `sector ${s}: ${share(least, s).toFixed(2)} of what it pays`);
  }
});
