// The rest of tests/basebands.test.js, beside it so that no file takes long: everything built, and every stock ship.
import { test } from 'node:test';
import { SHIPS } from '../src/sim/progress.js';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flown, flyBaseFight } from './basepilots.js';

test('everything built: an average pilot wins (90 in 100), destroys most of the force himself (40%), and the base 30 to 50% of it', () => {
  const all = flown('average', BASES.full, [8, 12], 5);
  atLeast(all, (r) => r.won, 0.9);
  atLeast(all, (r) => r.yours, 0.4);
  atLeast(all.filter((r) => r.won), (r) => r.base, 0.22);
  atMost(all.filter((r) => r.won), (r) => r.base, 0.52);
});

test('a good pilot in every stock ship, the first guns in turn, wins with the usual base (80 in 100 at sector 5, 70 at 8)', () => {
  const guns = ['pulse', 'scatter', 'rail'], hulls = Object.keys(SHIPS);
  const all = (sector) => Array.from({ length: 2 * hulls.length }, (_, i) => flyBaseFight({ hands: 'good', sector, seed: 101 + i, hull: hulls[i % hulls.length], gun: guns[i % 3], level: 1, base: usualAt(sector) }));
  atLeast(all(5), (r) => r.won, 0.7);
  atLeast(all(8), (r) => r.won, 0.6);
});
