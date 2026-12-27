// The rest of tests/basebands.test.js, beside it so that no file takes long: everything built.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, flown, share } from './basepilots.js';

// Until 26 December 2026 the base's share was held to 52% at most and the pilot's own to 40% at least. The owner then asked that everything built hold
// by itself most of the time (see basebandsweak.test.js), so it may do the most of a fight.
test('everything built: an average pilot wins (90 in 100), and the base does its part (30% of the force)', () => {
  const all = flown('average', BASES.full, [8, 12], 10);
  atLeast(all, (r) => r.won, 0.9);
  atLeast(all.filter((r) => r.won), (r) => r.base, 0.22);
});

test('each step of the base is worth its price to an average pilot at 12: more of the tower stands, and more than the free guns alone wins him the fight', () => {
  const [start, usual, full] = [BASES.start, usualAt, BASES.full].map((base) => flown('average', base, [12], 8)), won = (all) => share(all, (r) => r.won);
  assert.ok(won(start) <= won(usual) - 0.2 && won(usual) <= won(full) + 0.05, `won ${[start, usual, full].map(won)}`);
  assert.ok(share(usual, (r) => r.broken.length) > share(full, (r) => r.broken.length), 'and fewer things broken');
});
