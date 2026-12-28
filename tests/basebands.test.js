// How hard the attack on your base is, and what it costs, held to the limits of the home-planet design's §4 and §13 on few seeds, each with some room for
// chance (the design's own number in brackets). Measured over many by tests/tools/basefight.mjs, whose hands and bases these are. Never loosen one: see
// CLAUDE.md. The base alone and the weak pilot are in basebandsweak.test.js, everything built in basebandsfull.test.js and the stock ships in
// basebandsstock.test.js, so that no file takes long.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flownSample, lengthOf, share } from './basepilots.js';

const start = flownSample('free guns', 'average', BASES.start, [5], 8);
test('the two free guns alone, sector 5: an average pilot wins (65 in 100)', () => {
  atLeast(start(), (r) => r.won, 0.65);
});

const good = flownSample('good', 'good', usualAt, [5, 8, 12], 4);
test('the base usual for the sector, 5, 8 and 12: a good pilot wins (95 in 100)', () => {
  atLeast(good(), (r) => r.won, 0.9);
});

// The base's part of one fight is anything from none to four fifths, so that it is asked of 48 fights a sector (by chance alone some 0.02 off; 8 a sector are 0.05 off).
const usual = [5, 8, 12].map((sector) => flownSample(`usual at ${sector}`, 'average', usualAt(sector), [sector], 48));

test('an average pilot with the usual base wins (90 in 100), in 2.5 minutes at least at sector 5 and 3 to 5 at 8 and 12, the base doing its part (15 to 30% over the three)', () => {
  const by = usual.map((fights) => fights()), all = by.flat(), won = all.filter((r) => r.won), [five, eight, twelve] = by.map(lengthOf);
  atLeast(all, (r) => r.won, 0.85);
  atLeast(won, (r) => r.base, 0.1);
  atMost(won, (r) => r.base, 0.35);
  assert.ok(five >= 130 && eight >= 180 && twelve >= 180 && Math.max(eight, twelve) <= 360, `${[five, eight, twelve].map(Math.round)} s`);
});

test('and it costs him something at 8 and 12: one to two things broken, fewer than skipping it breaks, and the tower at 50 to 85% of its hull', () => {
  const by = usual.map((fights) => fights()), late = by.slice(1).flat().filter((r) => r.won);
  atLeast(late, (r) => r.broken.length, 0.6);
  atMost(late, (r) => r.broken.length, 2.6);
  for (const one of by) atMost(one, (r) => r.broken.length, share(one, (r) => r.skipped));
  atLeast(late, (r) => r.tower, 0.5);
  atMost(late, (r) => r.tower, 0.92);
});

const stays = [8, 12].map((sector) => flownSample(`stays at ${sector}`, 'average', usualAt(sector), [sector], 24, { stays: true }));
test('a pilot who never flies out to where they land wins as often as one who hunts them, within 5 in 100', () => {
  const [near, hunts] = [stays, usual.slice(1)].map((all) => share(all.flatMap((fights) => fights().slice(0, 24)), (r) => r.won)); // the same seeds of each
  assert.ok(Math.abs(near - hunts) <= 0.05, `stays ${near.toFixed(2)}, hunts ${hunts.toFixed(2)}`);
});
