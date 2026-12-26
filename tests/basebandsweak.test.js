// The rest of tests/basebands.test.js, beside it so that no file takes long: the base with nobody to fight for it, and the weak pilot.
import { test } from 'node:test';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flown } from './basepilots.js';

test('sitting out loses it, however much is built: the tower or the ship (9 in 10), at sectors 8 and 12', () => {
  atLeast(flown('idle', BASES.full, [8, 12], 5), (r) => r.fell || r.died, 0.9);
});

test('the base alone, nobody firing: in five minutes everything built destroys at most 55% of the force, a small base 30%, and the tower falls inside about six', () => {
  for (const sector of [8, 12]) {
    const all = flown('away', BASES.full, [sector], 3);
    atMost(all, (r) => r.early, 0.55);
    atLeast(all, (r) => r.fell, 1);
    atMost(all, (r) => r.seconds, 390);
  }
  atMost(flown('away', BASES.small, [5], 2), (r) => r.early, 0.3);
});

test('a weak pilot with the usual base wins at least half (50 in 100) over sectors 5, 8 and 12', () => {
  atLeast(flown('weak', usualAt, [5, 8, 12], 4), (r) => r.won, 0.5);
});
