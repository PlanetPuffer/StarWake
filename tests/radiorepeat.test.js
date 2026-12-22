// The owner's complaint, held (docs/superpowers/specs/2026-12-21-radio-voices-design.md §2.4): how often the radio says a
// line you have already heard, over careers of ten runs (tests/radiokit.js, which says what is recorded and what is
// assumed). Before the overhaul, ten ordinary runs said 223 lines, 100 of them before in the same run and 187 in the ten;
// with the squad's lines doubled (radio PR 7) they heard about 24 again, and with the plain lines (PR 8) about 3, or 26
// in ten deep ones. The owner also asks for less joking: two lines in three at least are plain talk (voices/lines.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REACH, career, repeats } from './radiokit.js';

const CAREERS = 200;
/** The most lines heard again over ten runs. */
const AGAIN = Object.freeze({ ordinary: 6, deep: 32 });

test('no line is said twice in a run, at most 6 again in ten ordinary runs and 32 in ten deep ones, two in three are plain, and no wing arrives as it last did', () => {
  for (const [name, reach] of Object.entries(REACH)) {
    const each = Array.from({ length: CAREERS }, (_, i) => repeats(career(500 + i, reach).runs));
    const mean = (k) => each.reduce((n, r) => n + r[k], 0) / CAREERS;
    assert.ok(mean('said') > 100, `${name}: they still talk (${mean('said')})`);
    // A mate down is always said, so a run that loses more than there are lines for may say one again; ten runs seldom do.
    assert.ok(mean('inRun') < 0.05, `${name}: ${mean('inRun')} in a run`);
    assert.ok(mean('arrivals') < 0.05, `${name}: ${mean('arrivals')} arrivals again`);
    assert.ok(mean('overall') <= AGAIN[name], `${name}: ${mean('overall')} over ten runs`);
    assert.ok(mean('plain') / mean('said') >= 2 / 3, `${name}: ${mean('plain') / mean('said')} plain`);
  }
});

test('the same career says the same', () => {
  assert.deepEqual(career(3), career(3));
});
