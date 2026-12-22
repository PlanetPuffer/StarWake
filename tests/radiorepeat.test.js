// The owner's complaint, held (docs/superpowers/specs/2026-12-21-radio-voices-design.md §2.4): how often the radio says a
// line you have already heard, over careers of ten runs (tests/radiokit.js, which says what is recorded and what is
// assumed). Before the overhaul, ten ordinary runs said 223 lines, 100 of them before in the same run and 187 in the ten;
// with the squad's lines doubled (radio PR 7) they hear about 24 again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REACH, career, repeats } from './radiokit.js';

const CAREERS = 200;

test('no line is said twice in a run, and at most 30 again in ten ordinary runs; no wing arrives as it last did', () => {
  for (const [name, reach] of Object.entries(REACH)) {
    const each = Array.from({ length: CAREERS }, (_, i) => repeats(career(500 + i, reach).runs));
    const mean = (k) => each.reduce((n, r) => n + r[k], 0) / CAREERS;
    assert.ok(mean('said') > 100, `${name}: they still talk (${mean('said')})`);
    // A mate down is always said, so a run that loses more than there are lines for may say one again; ten runs seldom do.
    assert.ok(mean('inRun') < 0.05, `${name}: ${mean('inRun')} in a run`);
    assert.ok(mean('arrivals') < 0.05, `${name}: ${mean('arrivals')} arrivals again`);
    if (name === 'ordinary') assert.ok(mean('overall') <= 30, `${mean('overall')} over ten runs`);
  }
});

test('the same career says the same', () => {
  assert.deepEqual(career(3), career(3));
});
