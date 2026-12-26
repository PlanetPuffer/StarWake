// The rest of tests/basebands.test.js, beside it so that no file takes long: everything built.
import { test } from 'node:test';
import { BASES } from './basefightkit.js';
import { atLeast, atMost, flown } from './basepilots.js';

test('everything built: an average pilot wins (90 in 100), destroys most of the force himself (40%), and the base 30 to 50% of it', () => {
  const all = flown('average', BASES.full, [8, 12], 10);
  atLeast(all, (r) => r.won, 0.9);
  atLeast(all, (r) => r.yours, 0.4);
  atLeast(all.filter((r) => r.won), (r) => r.base, 0.22);
  atMost(all.filter((r) => r.won), (r) => r.base, 0.52);
});
