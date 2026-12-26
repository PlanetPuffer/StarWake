// How hard the attack on your base is, held to the limits of the home-planet design's §4 on few seeds, each with some room for chance (the
// design's own number in brackets where it is one). Measured over many by tests/tools/basefight.mjs, whose hands and bases these are. Never loosen one: see CLAUDE.md.
// The base alone and the weak pilot are in basebandsweak.test.js, so that neither file takes long.
import { test } from 'node:test';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flown, share } from './basepilots.js';

test('sitting out loses it, however much is built: the tower or the ship (9 in 10), at sectors 8 and 12', () => {
  atLeast(flown('idle', BASES.full, [8, 12], 5), (r) => r.fell || r.died, 0.9);
});

test('the two free guns alone, sector 5: an average pilot wins (65 in 100)', () => {
  atLeast(flown('average', BASES.start, [5], 10), (r) => r.won, 0.65);
});

test('the base usual for the sector, 5, 8 and 12: a good pilot wins (95 in 100) and an average one (80), and going breaks no more than skipping it', () => {
  atLeast(flown('good', usualAt, [5, 8, 12], 6), (r) => r.won, 0.88);
  const all = flown('average', usualAt, [5, 8, 12], 8);
  atLeast(all, (r) => r.won, 0.8);
  atMost(all, (r) => r.broken.length, share(all, (r) => Math.max(1, r.skipped)));
});

test('everything built: an average pilot still destroys most of the force himself (40%)', () => {
  atLeast(flown('average', BASES.full, [8, 12], 4), (r) => r.yours, 0.4);
});
