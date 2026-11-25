// A leviathan's acid cloud (src/sim/cloud.js): puffs laid along a path, shrinking as they fade, bounded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { CLOUD_LIFE, CLOUD_STEP, PUFF_RADIUS, createCloud, puffReach } from '../src/sim/cloud.js';

/** The cloud's live puffs, oldest first. */
const puffs = (cloud) => {
  const out = [];
  cloud.forEachActive((p) => out.push(p));
  return out.sort((a, b) => b.age - a.age || a.pos.x - b.pos.x);
};

test('traced along a path, a puff lies every CLOUD_STEP of it, however finely the path is traced', () => {
  for (const step of [0.7, 7, 33]) {
    const cloud = createCloud(48);
    for (let x = 0; x <= 100 + 1e-9; x += step) cloud.trace(new Vector3(x, 0, 0));
    cloud.trace(new Vector3(100, 0, 0));
    const want = Array.from({ length: Math.floor(100 / CLOUD_STEP) }, (_, k) => (k + 1) * CLOUD_STEP);
    assert.deepEqual(puffs(cloud).map((p) => Math.round(p.pos.x * 1e6) / 1e6), want, `traced every ${step}`);
  }
});

test('a puff shrinks as it fades, and is gone after CLOUD_LIFE', () => {
  const cloud = createCloud(4);
  const p = cloud.lay(new Vector3());
  assert.equal(puffReach(p), PUFF_RADIUS);
  cloud.step(CLOUD_LIFE / 2);
  assert.ok(Math.abs(puffReach(p) - PUFF_RADIUS / 2) < 1e-9);
  cloud.step(CLOUD_LIFE / 2);
  assert.equal(cloud.activeCount, 0);
});

test('a full cloud lets its oldest puff go first', () => {
  const cloud = createCloud(3);
  for (let k = 0; k < 5; k++) {
    cloud.lay(new Vector3(k, 0, 0));
    cloud.step(0.1);
  }
  assert.deepEqual(puffs(cloud).map((p) => p.pos.x), [2, 3, 4]);
  assert.equal(cloud.activeCount, 3);
});

test('something touches the cloud when it reaches into a puff; a cleared cloud is empty and traces afresh', () => {
  const cloud = createCloud(4);
  cloud.lay(new Vector3());
  assert.equal(cloud.touches(new Vector3(PUFF_RADIUS + 2.9, 0, 0), 3), true);
  assert.equal(cloud.touches(new Vector3(PUFF_RADIUS + 3.1, 0, 0), 3), false);
  cloud.trace(new Vector3(0, 0, 0));
  cloud.clear();
  assert.equal(cloud.touches(new Vector3(), 3), false);
  assert.equal(cloud.activeCount, 0);
  cloud.trace(new Vector3(500, 0, 0)); // a new path: nothing laid between the old and the new
  assert.equal(cloud.activeCount, 0);
});
