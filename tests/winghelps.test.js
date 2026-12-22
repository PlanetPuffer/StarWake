// The wing helps and never carries (the squadron duel design, §2 and §8), flown in the sim by tests/handskit.js's
// scripted pilots, as the difficulty curve cannot see it (its pilot always fights): alone, the best wing there is does
// not clear a sector; beside a pilot who fights it does its share of the killing, no more and no less.
// tests/tools/wingshare.mjs prints the figures by sector.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { flySquadron } from './handskit.js';

const SECTORS = [5, 8, 12], SIDES = ['compact', 'hegemony'];
const LONG = 300; // seconds: past the longest a squadron sector should take

for (const side of SIDES) {
  test(`${side}: four veterans alone, with you idle or firing at nothing, do not clear a sector in ${LONG} s`, () => {
    for (const hands of ['idle', 'nothing']) for (const number of SECTORS) {
      const r = flySquadron({ side, number, tier: 'veteran', hands, seed: number, seconds: LONG });
      assert.equal(r.clear, null, `${hands}, sector ${number}: cleared in ${r.clear?.toFixed(0)} s`);
      assert.equal(r.lost, 0, 'and it costs you no one');
    }
  });

  // Twelve seeds, four at each of the three sectors, each its own four regulars: who they are moves a sector's share by
  // ten points and more, so it is the twelve together that are held. (A strong four, campaign 8's first, does 56 to 62%
  // of an average pilot's.)
  test(`${side}: the wing does 30 to 55% of an average pilot's killing, and at least 25% of a good one's`, (t) => {
    const share = (hands) => {
      const flown = Array.from({ length: 12 }, (_, i) => flySquadron({ side, number: SECTORS[i % 3], hands, seed: i + 1, seconds: LONG }));
      const wing = flown.reduce((n, r) => n + r.wing, 0), all = flown.reduce((n, r) => n + r.you + r.wing, 0);
      t.diagnostic(`${hands}: ${((100 * wing) / all).toFixed(0)}% of ${all}`);
      return wing / all;
    };
    const average = share('average'), good = share('good');
    assert.ok(average >= 0.3 && average <= 0.55, `average: ${average.toFixed(3)}`);
    assert.ok(good >= 0.25 && good < average, `good: ${good.toFixed(3)}, less than beside the average`);
  });
}
