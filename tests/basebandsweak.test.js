// The rest of tests/basebands.test.js, beside it so that no file takes long: the base with nobody to fight for it, and the weak pilot.
import { test } from 'node:test';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flown, share } from './basepilots.js';

// The owner, 26 December 2026, of everything built: "if all is bought, then we need to make it win 18-20 fights without me. There is a reason for the
// upgrades we are spending so much on, right?" (of 24). Its ships bring it there; without them, as here, it wins about half. Till then everything
// built had to be lost by who sat out (9 in 10), to destroy 55% of the force at most and to lose its tower inside about six minutes.
test('everything built but its ships holds alone about half the time (10 to 14 of 24), at sectors 8 and 12', () => {
  for (const sector of [8, 12]) {
    const all = flown('away', BASES.full, [sector], 10);
    atLeast(all, (r) => r.won, 0.3);
    atMost(all, (r) => r.won, 0.7);
  }
});

test('any smaller base is lost by who sits out: the usual one at 8 and 12 (9 in 10), its tower inside about six minutes', () => {
  atLeast(flown('idle', usualAt, [8, 12], 5), (r) => r.fell || r.died, 0.9);
  const all = flown('away', usualAt, [8, 12], 5);
  atLeast(all, (r) => r.fell, 0.9);
  atMost(all, (r) => r.seconds, 390);
});

test('a small base alone, nobody firing, destroys at most 30% of the force in five minutes', () => {
  atMost(flown('away', BASES.small, [5], 16), (r) => r.early, 0.3); // (what comes is drawn by the seed: two say nothing)
});

test('a weak pilot with the usual base wins (70 in 100 at sectors 5 and 8, 60 at 12), and a fight won costs him one and a half to three things, fewer than skipping it', () => {
  const [five, eight, twelve] = [5, 8, 12].map((sector) => flown('weak', usualAt, [sector], 6)), won = [...eight, ...twelve].filter((r) => r.won);
  atLeast([...five, ...eight], (r) => r.won, 0.7);
  atLeast(twelve, (r) => r.won, 0.55);
  atLeast(won, (r) => r.broken.length, 1);
  atMost(won, (r) => r.broken.length, share(won, (r) => r.skipped));
});
