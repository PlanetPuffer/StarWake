// The rest of tests/basebands.test.js, beside it so that neither file takes long: the base alone, and the weak pilot.
import { test } from 'node:test';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flown } from './basepilots.js';

test('the base alone, nobody firing: everything built destroys at most 55% of the force, a small base 30%, and the tower falls', () => {
  for (const sector of [8, 12]) {
    const all = flown('away', BASES.full, [sector], 3);
    atMost(all, (r) => r.base, 0.55);
    atLeast(all, (r) => r.fell, 1);
  }
  atMost(flown('away', BASES.small, [5], 2), (r) => r.base, 0.3);
});

test('a weak pilot with the usual base wins about half (50 in 100) over sectors 5, 8 and 12', () => {
  atLeast(flown('weak', usualAt, [5, 8, 12], 8), (r) => r.won, 0.5);
});
