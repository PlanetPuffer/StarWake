// What the save says of your base (src/sim/base.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TAUGHT, brokenIn, mergeBase, newBase, tookOff } from '../src/sim/base.js';
import { mergeProgress, resetProgress } from '../src/sim/progress.js';
import { BASE_STATES } from '../src/render/base/showing.js';

test('an old save, or a broken one, takes off as a new pilot does, and loses nothing else', () => {
  for (const saved of [undefined, null, 4, 'x', {}, { starts: 'many' }, { starts: -2 }, { starts: NaN }]) assert.deepEqual(mergeBase(saved), newBase(), JSON.stringify(saved));
  const old = mergeProgress({ credits: 1234, best: 900 }, 7);
  assert.deepEqual([old.base, old.credits, old.best], [newBase(), 1234, 900]);
  assert.equal(mergeProgress(JSON.parse(JSON.stringify({ ...old, base: { starts: 2 } })), 7).base.starts, 2);
});

test('take-offs are counted while the comms still teach them, and no further', () => {
  let base = newBase();
  for (let i = 1; i <= 5; i++) assert.equal((base = tookOff(base)).starts, Math.min(TAUGHT, i));
  assert.equal(mergeBase({ starts: 99 }).starts, TAUGHT);
  assert.equal(mergeBase({ starts: 1.7 }).starts, 1);
  assert.equal(resetProgress({ ...mergeProgress(null, 7), base }, 8).base.starts, TAUGHT, 'a fresh start has not forgotten how to fly');
});

test('what is broken in a base is counted, each thing once', () => {
  assert.equal(brokenIn(BASE_STATES.start), 0);
  assert.equal(brokenIn(BASE_STATES.full), 0);
  assert.equal(brokenIn(BASE_STATES.broken), 9);
});
