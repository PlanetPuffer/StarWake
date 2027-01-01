import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSES } from '../src/audio/mix.js';
import { SOUNDS } from '../src/audio/sounds.js';
import { KINDS, gainsOf, mergeVolume, moved, normal, silent, toggled } from '../src/audio/volume.js';

const IDS = Object.keys(KINDS);
/** Every slider at `level` but those of `set`, the sound on. */
const volume = (set = {}, level = 1) => ({ overall: level, ...Object.fromEntries(IDS.map((id) => [id, level])), off: false, ...set });
const FULL = volume();

test('the kinds cover every bus of the mix once, and each but the music has a sound to play as an example', () => {
  assert.deepEqual(IDS.flatMap((id) => KINDS[id].buses).sort(), Object.keys(BUSES).sort());
  for (const id of IDS.filter((id) => id !== 'music')) assert.ok(SOUNDS[KINDS[id].example[0]], id);
});

test('with every slider full every bus is as the mix is made, so as loud as before there were sliders', () => {
  assert.deepEqual(gainsOf(FULL), Object.fromEntries(Object.keys(BUSES).map((bus) => [bus, 1])));
});

test('a save from before the sliders: on is all full; off or nothing saved stays off, and comes back full', () => {
  assert.deepEqual(mergeVolume(null, false), FULL);
  for (const muted of [true, undefined, 'maybe']) {
    const v = mergeVolume(null, muted);
    assert.equal(silent(v), true);
    assert.deepEqual(toggled(v), FULL);
  }
});

test("a save from the two sliders keeps its music, its effects' level going to every other kind, muted too", () => {
  for (const off of [false, true]) {
    assert.deepEqual(mergeVolume({ music: 0.4, effects: 0.75, off }), volume({ overall: 1, music: 0.4, off }, 0.75));
  }
});

test('a saved volume is kept as it is, and mended where it is not one', () => {
  const kept = volume({ overall: 0.9, music: 0.3, hits: 0.85, menus: 0 });
  assert.deepEqual(mergeVolume(kept, true), kept);
  assert.deepEqual(mergeVolume({ ...kept, off: true }, false), { ...kept, off: true });
  assert.deepEqual(mergeVolume({ ...FULL, music: 7, guns: -1, hits: 'loud' }), volume({ guns: 0 }));
  assert.deepEqual(mergeVolume({ music: 'loud', effects: null, off: 'no' }), { ...FULL, off: true });
});

test('off and on again comes back to the sliders as they were; from nothing to be heard, to full', () => {
  const quiet = volume({ overall: 0.5, music: 0.2, warn: 0 });
  assert.deepEqual(toggled(toggled(quiet)), quiet);
  assert.deepEqual(toggled(volume({}, 0)), FULL);
  assert.deepEqual(toggled(volume({ overall: 0, music: 0.2 })), volume({ music: 0.2 }), 'only what was why nothing was heard');
});

test('a slider moved while the sound is off turns it on, the others as they were', () => {
  const v = moved(volume({ hits: 0.3, off: true }), 'music', 0.5);
  assert.deepEqual(v, volume({ hits: 0.3, music: 0.5 }));
  assert.equal(moved(v, 'ships', 2).ships, 1);
});

test('back to normal is every slider full, the sound left on or off', () => {
  for (const off of [false, true]) assert.deepEqual(normal(volume({ off }, 0.3)), { ...FULL, off });
});

test("overall turns every kind, a kind its own buses; all at nothing, or overall, or off, is silent", () => {
  const gains = gainsOf(volume({ overall: 0.5, hits: 0.5 }));
  assert.ok(gains.hits === gains.blasts && gains.hits < gains.guns && gains.guns < 0.5, JSON.stringify(gains));
  for (const v of [volume({ overall: 0 }), volume({ off: true }), volume({ overall: 1 }, 0)]) {
    assert.equal(silent(v), true);
    assert.ok(Object.values(gainsOf(v)).every((gain) => gain === 0));
  }
  assert.equal(silent(volume({ music: 0 })), false);
});
