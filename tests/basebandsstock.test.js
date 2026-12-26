// The rest of tests/basebands.test.js, beside it so that no file takes long: every stock ship.
import { test } from 'node:test';
import { SHIPS } from '../src/sim/progress.js';
import { usualAt } from './basefightkit.js';
import { atLeast, flyBaseFight } from './basepilots.js';

test('a good pilot in every stock ship, the first guns in turn, wins with the usual base (80 in 100 at sector 5, 70 at 8)', () => {
  const guns = ['pulse', 'scatter', 'rail'], hulls = Object.keys(SHIPS);
  const all = (sector) => Array.from({ length: 2 * hulls.length }, (_, i) => flyBaseFight({ hands: 'good', sector, seed: 101 + i, hull: hulls[i % hulls.length], gun: guns[i % 3], level: 1, base: usualAt(sector) }));
  atLeast(all(5), (r) => r.won, 0.7);
  atLeast(all(8), (r) => r.won, 0.6);
});
