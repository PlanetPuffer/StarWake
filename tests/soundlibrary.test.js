// The sound library (tests/tools/soundlibrary.mjs) keeps up with the game: every sound has a plain name and a file of its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalogue, unnamed } from './tools/soundcatalogue.js';
import { createAudio } from '../src/audio/audio.js';
import { SCENES } from '../src/audio/score.js';

test('every sound of the game is in the sound library, one file each', () => {
  const entries = catalogue();
  assert.deepEqual(unnamed(entries), []);
  const files = entries.map((e) => `${e.folder}/${e.name}`.toLowerCase());
  assert.deepEqual(files.filter((f, i) => files.indexOf(f) !== i), []);
  for (const { folder, name, when } of entries) assert.ok(when && !/[\\/:|]/.test(folder + name), name);
});

test('every stage of the music is in the library, whatever scene it belongs to', () => {
  const heard = new Set(catalogue().flatMap(({ cues }) => cues).filter(([, method, state]) => method === 'setScene' && state).map(([, , { scene, stage }]) => `${scene} ${stage}`));
  assert.deepEqual(Object.entries(SCENES).flatMap(([scene, { stages }]) => stages.map((_, i) => `${scene} ${i}`)).filter((s) => !heard.has(s)), []);
});

test('a sound the library has no name for is named as missing', () => {
  assert.deepEqual(unnamed(catalogue(), { ...createAudio(null), newSound() {} }), ['newSound']);
});
