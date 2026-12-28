// The rest of tests/basebands.test.js, beside it so that no file takes long: a raid and a siege, held to limits of their own (the ground war's design,
// section 13b); those of an assault are in the other files, and both met by everything built alone in basebandsships.test.js. Never loosen one: see CLAUDE.md. Samples, which machines share.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { usualAt } from './basefightkit.js';
import { atLeast, flownSample, lengthOf } from './basepilots.js';

const won = (r) => r.won;
/** `n` fights of `size` by `hands` at each of `sectors`, over the base usual there. */
const usual = (size, hands, sectors, n) => {
  const all = sectors.map((s) => flownSample(`${size} ${hands} ${s}`, hands, usualAt(s), [s], n, { size }));
  return () => all.flatMap((of) => of());
};
const raids = { weak: usual('raid', 'weak', [5, 8, 12], 8), average: usual('raid', 'average', [5, 8, 12], 8), good: usual('raid', 'good', [5, 8, 12], 8) };
const sieges = { weak: usual('siege', 'weak', [8, 12], 12), average: usual('siege', 'average', [8, 12], 12), good: usual('siege', 'good', [8, 12], 12) };

test('a raid, with the base usual for the sector: a weak, an average and a good pilot win at least 80, 90 and 95 in 100, in two minutes or so, three at most', () => {
  for (const [hands, least] of [['weak', 0.8], ['average', 0.9], ['good', 0.95]]) atLeast(raids[hands](), won, least);
  assert.ok(lengthOf(raids.average()) <= 180, `${lengthOf(raids.average())} s`);
});

test('a siege: 35, 60 and 85 in 100, in ten minutes at most', () => {
  for (const [hands, least] of [['weak', 0.35], ['average', 0.6], ['good', 0.85]]) atLeast(sieges[hands](), won, least);
  assert.ok(lengthOf(sieges.average()) <= 600, `${lengthOf(sieges.average())} s`);
});
