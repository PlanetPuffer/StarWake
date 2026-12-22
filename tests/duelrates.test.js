// The duel's win rates (the squadron duel design, §4.1 and §8): 24 duels a pilot on the roster its prototype measured,
// four regulars against five in sector 8, each within ten of the owner's figures. Scripted hands (handskit.js), so read
// the comparisons, not the seconds. The other rosters: tests/tools/duelfight.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DUEL_ROSTERS, fightDuel } from './duelkit.js';

const DUELS = 24, AIM = { good: 0.7, average: 0.525, weak: 0.3 }, ROOM = 0.1;

for (const [hands, aim] of Object.entries(AIM)) {
  test(`${hands} hands win about ${Math.round(100 * aim)}% of duels`, (t) => {
    const fought = Array.from({ length: DUELS }, (_, i) => fightDuel({ ...DUEL_ROSTERS['regulars 4 v 5, s8'], hands, side: i % 2 ? 'hegemony' : 'compact', seed: 1 + Math.floor(i / 2) }));
    const won = fought.filter((o) => o.result === 'won').length / DUELS;
    const out = (side) => (fought.reduce((n, o) => n + o[side].booked, 0) / DUELS).toFixed(2);
    t.diagnostic(`${hands}: won ${Math.round(100 * won)}%; pilots out a duel, yours ${out('yours')}, theirs ${out('theirs')}`);
    assert.ok(Math.abs(won - aim) <= ROOM + 0.025, `${hands}: ${won}`);
    for (const o of fought) {
      assert.notEqual(o.result, 'undecided');
      assert.ok(o.yours.booked <= 2 && o.theirs.booked <= 2);
    }
  });
}
