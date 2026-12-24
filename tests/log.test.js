// The Log tab's model (src/ui/log.js): what each chapter shows by how far you are, and nothing of a chapter that is not
// in the game yet. The words are the approved ones (docs/superpowers/specs/2026-12-23-starwake-story-words.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIND, logTab } from '../src/ui/log.js';
import { CHAPTERS_OUT, rankFor } from '../src/sim/voyage.js';
import { CHAPTERS } from '../src/sim/voyagewords.js';

const ALL = CHAPTERS.length;
const words = (model) => JSON.stringify(model);

test('a chapter you have not reached is its rank and nothing else', () => {
  const { chapters, shown } = logTab({ heard: 0, done: 0 }, 0, null, ALL);
  assert.deepEqual(chapters.map((c) => [c.title, c.count, c.open]), Array.from({ length: ALL }, (_, i) => [`Rank ${rankFor(i + 1)}`, null, false]));
  assert.equal(shown, null);
  assert.equal(logTab(undefined, 0, null, ALL).shown, null, 'a record with no story yet');
});

test('one not in the game yet is not there at all, whatever your rank', () => {
  const model = logTab({ heard: 4, done: 0 }, 10);
  assert.equal(model.chapters.length, CHAPTERS_OUT);
  for (const c of CHAPTERS.slice(CHAPTERS_OUT)) assert.equal(words(model).includes(`"${c.name}"`), false, c.name);
});

test('a chapter grows: its recordings, the closing line at the fourth, its page and relic once its sector is done', () => {
  const at = (heard, done, pick = null) => logTab({ heard, done }, 4, pick, ALL).shown;
  assert.deepEqual([at(0, 0).title, at(0, 0).recordings, at(0, 0).find], ['The long road', [], FIND]);
  assert.deepEqual([at(3, 0).recordings.length, at(3, 0).find, at(3, 0).line], [3, FIND, null]);
  assert.deepEqual([at(4, 0).find, at(4, 0).line, at(4, 0).page, at(4, 0).relic], [null, CHAPTERS[0].line, null, null]);
  assert.deepEqual([at(4, 1, 1).page, at(4, 1, 1).relic], [CHAPTERS[0].page, CHAPTERS[0].relic]);
  assert.equal(at(4, 1).title, CHAPTERS[1].name, 'the last reached, unless you choose');
  assert.equal(at(4, 0, 2).title, CHAPTERS[0].name, 'one not open cannot be chosen');
});

test('what you have heard stays yours at a lower rank', () => {
  assert.equal(logTab({ heard: 2, done: 0 }, 0, null, ALL).shown.recordings.length, 2);
});
