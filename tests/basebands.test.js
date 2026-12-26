// How hard the attack on your base is, held to the limits of the home-planet design's §4 and §13 on few seeds, each with some room for chance (the
// design's own number in brackets where it is one). Measured over many by tests/tools/basefight.mjs, whose hands and bases these are. Never loosen one: see CLAUDE.md.
// The base alone and the weak pilot are in basebandsweak.test.js, everything built and the stock ships in basebandsfull.test.js, so that no file takes long.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flown, lengthOf, share } from './basepilots.js';

test('the two free guns alone, sector 5: an average pilot wins (65 in 100)', () => {
  atLeast(flown('average', BASES.start, [5], 6), (r) => r.won, 0.65);
});

test('the base usual for the sector, 5, 8 and 12: a good pilot wins (95 in 100)', () => {
  atLeast(flown('good', usualAt, [5, 8, 12], 4), (r) => r.won, 0.9);
});

test('an average pilot with the usual base wins (85 in 100), breaks no more than skipping it, in 2.5 minutes at least at sector 5 and 3 to 5 at 8 and 12, the base doing its part (15 to 30% over the three)', () => {
  const by = [5, 8, 12].map((sector) => flown('average', usualAt, [sector], 5)), all = by.flat(), won = all.filter((r) => r.won), [five, eight, twelve] = by.map(lengthOf);
  atLeast(all, (r) => r.won, 0.8);
  atMost(all, (r) => r.broken.length, share(all, (r) => Math.max(1, r.skipped)));
  atLeast(won, (r) => r.base, 0.1);
  atMost(won, (r) => r.base, 0.35);
  assert.ok(five >= 130 && eight >= 180 && twelve >= 180 && Math.max(eight, twelve) <= 360, `${[five, eight, twelve].map(Math.round)} s`);
});
