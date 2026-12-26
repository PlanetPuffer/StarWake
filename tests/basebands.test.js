// How hard the attack on your base is, held to the limits of the home-planet design's §4 on few seeds, each with some room for chance (the
// design's own number in brackets where it is one). Measured over many by tests/tools/basefight.mjs, whose hands and bases these are. Never loosen one: see CLAUDE.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASES, usualAt } from './basefightkit.js';
import { flyBaseFight } from './basepilots.js';

const mean = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
/** `n` fights of each of `sectors` by `hands` for `base` (one, or by sector). */
const flown = (hands, base, sectors, n, more = {}) => sectors.flatMap((sector) => Array.from({ length: n }, (_, i) => flyBaseFight({ hands, sector, seed: 101 + i, base: typeof base === 'function' ? base(sector) : base, ...more })));
const share = (all, of) => mean(all.map((r) => Number(of(r))));
const lines = (all) => all.map((r) => `${r.won ? 'won' : r.died ? `shot down by ${r.killer}` : 'fell'} ${Math.round(r.seconds)} s, yours ${r.yours.toFixed(2)}, base ${r.base.toFixed(2)}, broken ${r.broken.length}`).join('\n');
const atLeast = (all, of, least) => assert.ok(share(all, of) >= least, `${share(all, of).toFixed(2)} of ${least}\n${lines(all)}`);
const atMost = (all, of, most) => assert.ok(share(all, of) <= most, `${share(all, of).toFixed(2)} of ${most} at most\n${lines(all)}`);

test('sitting out loses it, however much is built: the tower or the ship (9 in 10), at sectors 8 and 12', () => {
  atLeast(flown('idle', BASES.full, [8, 12], 8), (r) => r.fell || r.died, 0.9);
});

test('the base alone, nobody firing: everything built destroys at most 55% of the force, a small base 30%, and the tower falls', () => {
  for (const sector of [8, 12]) {
    const all = flown('away', BASES.full, [sector], 4);
    atMost(all, (r) => r.base, 0.55);
    atLeast(all, (r) => r.fell, 1);
  }
  atMost(flown('away', BASES.small, [5], 3), (r) => r.base, 0.3);
});
