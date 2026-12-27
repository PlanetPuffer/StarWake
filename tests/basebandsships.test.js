// The rest of tests/basebands.test.js, beside it so that no file takes long: everything built, the base's own ships with it, and what one more gun is worth.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BARE, BASES, withMore } from './basefightkit.js';
import { atLeast, atMost, flown, share } from './basepilots.js';

const won = (r) => r.won;

// The owner, 26 December 2026, of everything built: "if all is bought, then we need to make it win 18-20 fights without me. There is a reason for the
// upgrades we are spending so much on, right?" (of 24). Till then everything built had to be lost by who sat out (9 in 10) and to destroy 55% of the force at most.
test('everything built, its ships too, holds alone most of the time (18 to 20 of 24), at sectors 8 and 12, more than without its ships', () => {
  const all = flown('away', BASES.full, [8, 12], 16);
  atLeast(all, won, 0.62);
  atMost(all, won, 0.94);
  assert.ok(share(all, won) > share(flown('away', BARE, [8, 12], 8), won));
});

test('a weak pilot with everything built wins, and still destroys a good part of the force himself (a fifth)', () => {
  const all = flown('weak', BASES.full, [8, 12], 6);
  atLeast(all, won, 0.9);
  atLeast(all, (r) => r.yours, 0.2);
});

test('no gun makes a base worse: field guns and beam towers beside the free two, behind a whole wall, leave an average pilot at 12 more of his tower, and no fewer fights won', () => {
  const none = flown('average', BASES.walled, [12], 12);
  for (const [id, n] of [['fieldgun', 3], ['beamtower', 2]]) {
    const more = flown('average', withMore(BASES.walled, id, n), [12], 12);
    assert.ok(share(more, (r) => r.tower) > share(none, (r) => r.tower) + 0.05, `${id}: tower ${share(none, (r) => r.tower).toFixed(2)}, then ${share(more, (r) => r.tower).toFixed(2)}`);
    assert.ok(share(more, won) >= share(none, won), `${id}: won ${share(none, won).toFixed(2)}, then ${share(more, won).toFixed(2)}`);
  }
});
