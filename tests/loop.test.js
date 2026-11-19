import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceAccumulator } from '../src/platform/loop.js';

const DT = 1 / 60;

test('one frame of time is one step', () => {
  const r = advanceAccumulator(0, DT);
  assert.equal(r.steps, 1);
  assert.ok(Math.abs(r.acc) < 1e-12);
});

test('a long stall is capped, and the backlog is dropped instead of replayed', () => {
  const r = advanceAccumulator(0, 1.0);
  assert.equal(r.steps, 5);
  assert.ok(r.acc < DT, `acc ${r.acc}`);
});

test('no time, no steps', () => {
  assert.deepEqual(advanceAccumulator(0, 0), { steps: 0, acc: 0 });
});

test('leftover time carries to the next frame', () => {
  const r = advanceAccumulator(0, DT * 1.5);
  assert.equal(r.steps, 1);
  assert.ok(Math.abs(r.acc - DT * 0.5) < 1e-12);
  assert.equal(advanceAccumulator(r.acc, DT * 0.5).steps, 1);
});
