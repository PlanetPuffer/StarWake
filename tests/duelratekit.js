// The duel's win rates (the squadron duel design, §4.1 and §8), for duelrates.test.js and duelratesgood.test.js, two
// files so they run side by side: each pilot's share over the four rosters (duelkit.js DUEL_ROSTERS) within ten of the
// owner's figure. A roster alone runs wider (rookies and pairs are easier for a good hand, veterans harder): tests/tools/duelfight.mjs shows each.
// Scripted hands (handskit.js), so read the comparisons, not the seconds. Not a test file itself.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DUEL_ROSTERS, fightDuel } from './duelkit.js';
import { sample } from './sample.js';

/**
 * Test that `hands` win `least` to `most` of the duels they fight, both sides, `seeds` of each roster, and at most
 * `rookies` of those against rookies (none: not held).
 */
export function testDuelRate(hands, least, most, seeds, rookies = 1) {
  const duels = Object.entries(DUEL_ROSTERS).map(([name, roster]) => [name, sample(`${hands}, ${name}`, Array.from({ length: seeds }, (_, i) => i + 1).flatMap((seed) => ['compact', 'hegemony'].map((side) => ({ seed, side }))), ({ seed, side }) => {
    const { result, seconds, died, yours, theirs, sim } = fightDuel({ ...roster, hands, side, seed });
    return { result, seconds, died, yours, theirs, sim: { phase: sim.phase } };
  })]);
  test(`${hands} hands win between ${100 * least} and ${100 * most}% of duels`, (t) => {
    const rates = {}, fought = [];
    for (const [name, flown] of duels) {
      const of = flown();
      rates[name] = of.filter((o) => o.result === 'won').length / of.length;
      fought.push(...of);
    }
    const won = fought.filter((o) => o.result === 'won').length / fought.length;
    t.diagnostic(`${hands}: won ${Math.round(100 * won)}% of ${fought.length} (${Object.entries(rates).map(([name, r]) => `${name} ${Math.round(100 * r)}%`).join('; ')})`);
    assert.ok(won >= least && won <= most, `${hands}: ${won}`);
    assert.ok(rates['rookies 3 v 4, s5'] <= rookies, `${hands} against rookies: ${rates['rookies 3 v 4, s5']}`);
    if (hands === 'good') { // a duel is a real fight: not over in a minute, and won by shooting them down
      const lasts = fought.map((o) => o.seconds).sort((a, b) => a - b), middle = lasts[lasts.length >> 1];
      const quick = fought.filter((o) => o.seconds < 60 && !o.died).length / fought.length;
      const total = (k) => fought.reduce((n, o) => n + o.theirs[k], 0);
      assert.ok(middle >= 100, `the middle duel lasts ${middle.toFixed(0)} s`);
      assert.ok(quick <= 0.15, `${quick} over inside a minute`);
      assert.ok(total('down') > 2 * total('ran'), `${total('down')} shot down, ${total('ran')} ran`);
    }
    for (const o of fought) {
      assert.ok(o.yours.booked <= 2 && o.theirs.booked <= 2);
      // Every duel begun is decided: the only ones left are where the half wave itself was never cleared.
      if (o.result === 'undecided') assert.equal(o.sim.phase, 'wave');
    }
  });
}
