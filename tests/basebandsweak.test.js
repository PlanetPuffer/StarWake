// The rest of tests/basebands.test.js, beside it so that no file takes long: the base with nobody to fight for it, and the weak pilot.
import { test } from 'node:test';
import { BARE, BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flownSample, share } from './basepilots.js';

// Everything built and its ships too holds most of the time by itself: tests/basebandsships.test.js, the owner's rule. Without them it wins about half.
const bare = flownSample('bare', 'away', BARE, [8, 12], 16);
test('everything built but its ships holds alone about half the time (10 to 14 of 24), at sectors 8 and 12', () => {
  const all = bare();
  atLeast(all, (r) => r.won, 0.3);
  atMost(all, (r) => r.won, 0.7);
});

const idle = flownSample('idle', 'idle', usualAt, [8, 12], 5), away = flownSample('away', 'away', usualAt, [8, 12], 5);
test('the usual base is lost by who sits out, at 8 and 12 (9 in 10), its tower inside about six minutes', () => {
  atLeast(idle(), (r) => r.fell || r.died, 0.9);
  const all = away();
  atLeast(all, (r) => r.fell, 0.9);
  atMost(all, (r) => r.seconds, 390);
});

const small = flownSample('small', 'away', BASES.small, [5], 16);
test('a small base alone, nobody firing, destroys at most 30% of the force in five minutes', () => {
  atMost(small(), (r) => r.early, 0.3); // (what comes is drawn by the seed: two say nothing)
});

const weak = [5, 8, 12].map((sector) => flownSample(`weak usual ${sector}`, 'weak', usualAt(sector), [sector], 48)); // (what breaks in one fight is anything from none to a dozen things)
// Till 27 December 2026 a fight won was to cost him no more things than skipping it. Attacks in waves cost him about four, and the owner then let it be up to one more
// ("Yes to both of cairns limits"): what he defends for is the pay and the tower.
test('a weak pilot with the usual base wins (70 in 100 at sectors 5 and 8, 55 at 12), and a fight won costs him at least one thing and at most one more than skipping it', () => {
  const [five, eight, twelve] = weak.map((all) => all()), won = [...eight, ...twelve].filter((r) => r.won);
  atLeast([...five, ...eight], (r) => r.won, 0.7);
  atLeast(twelve, (r) => r.won, 0.55);
  atLeast(won, (r) => r.broken.length, 1);
  atMost(won, (r) => r.broken.length, share(won, (r) => r.skipped) + 1);
});
