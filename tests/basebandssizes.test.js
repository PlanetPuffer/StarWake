// The rest of tests/basebands.test.js, beside it so that no file takes long: a raid and a siege, held to limits of their own (the ground war's design,
// section 13b); those of an assault are in the other files. Never loosen one: see CLAUDE.md. Samples, which machines share.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BASES, usualAt } from './basefightkit.js';
import { atLeast, atMost, flownSample, lengthOf, share } from './basepilots.js';

const won = (r) => r.won;
/** `n` fights of `size` by `hands` at each of `sectors`, over the base usual there; `more` as flyBaseFight's. */
const usual = (size, hands, sectors, n, more = {}) => {
  const all = sectors.map((s) => flownSample(`${size} ${hands} ${s}${more.stays ? ' stays' : ''}`, hands, usualAt(s), [s], n, { size, ...more }));
  return () => all.flatMap((of) => of());
};
const raids = { weak: usual('raid', 'weak', [5, 8, 12], 8), average: usual('raid', 'average', [5, 8, 12], 8), good: usual('raid', 'good', [5, 8, 12], 8) };
const sieges = { weak: usual('siege', 'weak', [8, 12], 12), average: usual('siege', 'average', [8, 12], 12), good: usual('siege', 'good', [8, 12], 12) };
const hunts = usual('assault', 'average', [8, 12], 24), stays = usual('assault', 'average', [8, 12], 24, { stays: true });
const alone = Object.fromEntries(['raid', 'siege'].map((size) => [size, flownSample(`${size} alone`, 'away', BASES.full, [8, 12], 24, { size })]));

test('a raid, with the base usual for the sector: a weak, an average and a good pilot win at least 80, 90 and 95 in 100, in two minutes or so, three at most', () => {
  for (const [hands, least] of [['weak', 0.8], ['average', 0.9], ['good', 0.95]]) atLeast(raids[hands](), won, least);
  assert.ok(lengthOf(raids.average()) <= 180, `${lengthOf(raids.average())} s`);
});

test('a siege: 35, 60 and 85 in 100, in ten minutes at most', () => {
  for (const [hands, least] of [['weak', 0.35], ['average', 0.6], ['good', 0.85]]) atLeast(sieges[hands](), won, least);
  assert.ok(lengthOf(sieges.average()) <= 600, `${lengthOf(sieges.average())} s`);
});

test('an assault: a pilot who never flies out to where they land wins as often as one who hunts them, within 5 in 100', () => {
  assert.ok(Math.abs(share(stays(), won) - share(hunts(), won)) <= 0.05, `stays ${share(stays(), won).toFixed(2)}, hunts ${share(hunts(), won).toFixed(2)}`);
});

// The owner, 27 December 2026, of a siege met by everything built alone, held 10 to 14 times of 24: "Keep that for now". Two of 24 are left on each side for chance.
test('everything built and nobody firing holds a raid 23 times of 24, and a siege 10 to 14 times', () => {
  atLeast(alone.raid(), won, 0.92);
  atLeast(alone.siege(), won, 0.33);
  atMost(alone.siege(), won, 0.67);
});
