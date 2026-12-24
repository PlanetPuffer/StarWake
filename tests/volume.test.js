import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gainsOf, mergeVolume, moved, shown, silent, toggled } from '../src/audio/volume.js';

const FULL = { music: 1, effects: 1, off: false };

test("a save from before the sliders: on is both full, as loud as it was; off or nothing saved stays off, and comes back full", () => {
  assert.deepEqual(mergeVolume(null, false), FULL);
  for (const muted of [true, undefined, 'maybe']) {
    const v = mergeVolume(null, muted);
    assert.equal(silent(v), true);
    assert.deepEqual(shown(v), { music: 0, effects: 0 });
    assert.deepEqual(toggled(v), FULL);
  }
});

test('a saved volume is kept as it is, and mended where it is not one', () => {
  const kept = { music: 0.3, effects: 0.85, off: false };
  assert.deepEqual(mergeVolume(kept, true), kept);
  assert.deepEqual(mergeVolume({ ...kept, off: true }, false), { ...kept, off: true });
  assert.deepEqual(mergeVolume({ music: 7, effects: -1, off: false }), { music: 1, effects: 0, off: false });
  assert.deepEqual(mergeVolume({ music: 'loud', effects: null, off: 'no' }), { ...FULL, off: true });
});

test('off and on again comes back to the sliders as they were; from both at nothing, to both full', () => {
  const quiet = { music: 0.2, effects: 0.7, off: false };
  assert.deepEqual(toggled(toggled(quiet)), quiet);
  assert.deepEqual(toggled({ music: 0, effects: 0, off: false }), FULL);
});

test('a slider moved while the sound is off turns on that one alone', () => {
  const v = moved({ music: 1, effects: 1, off: true }, 'music', 0.5);
  assert.deepEqual(v, { music: 0.5, effects: 0, off: false });
  assert.deepEqual(moved(v, 'effects', 2), { music: 0.5, effects: 1, off: false });
});

test('a full slider changes nothing, one at nothing is silent, and off is silent', () => {
  assert.deepEqual(gainsOf(FULL), { music: 1, effects: 1 });
  assert.deepEqual(gainsOf({ ...FULL, music: 0 }), { music: 0, effects: 1 });
  assert.deepEqual(gainsOf({ ...FULL, off: true }), { music: 0, effects: 0 });
  assert.ok(gainsOf({ ...FULL, music: 0.5 }).music < 0.5);
});
