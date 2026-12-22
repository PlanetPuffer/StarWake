// The duel's win rates (the squadron duel design, §4.1 and §8): 24 duels a pilot on each of the four rosters
// (duelkit.js DUEL_ROSTERS), each pilot's share over all four within ten of the owner's figure. A roster alone runs
// wider (rookies are easier, veterans harder): tests/tools/duelfight.mjs shows each. Scripted hands (handskit.js), so
// read the comparisons, not the seconds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DUEL_ROSTERS, fightDuel } from './duelkit.js';

const SEEDS = 12, AIM = { good: [0.6, 0.8], average: [0.4, 0.65], weak: [0.2, 0.4] };

for (const [hands, [least, most]] of Object.entries(AIM)) {
  test(`${hands} hands win between ${100 * least} and ${100 * most}% of duels`, (t) => {
    const rates = [], fought = [];
    for (const [name, roster] of Object.entries(DUEL_ROSTERS)) {
      const of = [];
      for (let seed = 1; seed <= SEEDS; seed++) for (const side of ['compact', 'hegemony']) of.push(fightDuel({ ...roster, hands, side, seed }));
      rates.push(`${name} ${Math.round((100 * of.filter((o) => o.result === 'won').length) / of.length)}%`);
      fought.push(...of);
    }
    const won = fought.filter((o) => o.result === 'won').length / fought.length;
    t.diagnostic(`${hands}: won ${Math.round(100 * won)}% of ${fought.length} (${rates.join('; ')})`);
    assert.ok(won >= least && won <= most, `${hands}: ${won}`);
    for (const o of fought) {
      assert.ok(o.yours.booked <= 2 && o.theirs.booked <= 2);
      // Every duel begun is decided: the only ones left are where the half wave itself was never cleared.
      if (o.result === 'undecided') assert.equal(o.sim.phase, 'wave');
    }
  });
}
