// An Ovarch's acid cloud (src/sim/cloud.js): puffs, shrinking as they fade, bounded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCloudView } from '../src/render/cloud.js';
import { Matrix4, Vector3 } from 'three';
import { CLOUD_LIFE, LOB_PUFF, createCloud, puffReach } from '../src/sim/cloud.js';

/** The cloud's live puffs, oldest first. */
const puffs = (cloud) => {
  const out = [];
  cloud.forEachActive((p) => out.push(p));
  return out.sort((a, b) => b.age - a.age || a.pos.x - b.pos.x);
};

test('a puff shrinks as it fades, and is gone after CLOUD_LIFE', () => {
  const cloud = createCloud(4);
  const p = cloud.lay(new Vector3(), LOB_PUFF);
  assert.equal(puffReach(p), LOB_PUFF);
  cloud.step(CLOUD_LIFE / 2);
  assert.ok(Math.abs(puffReach(p) - LOB_PUFF / 2) < 1e-9);
  cloud.step(CLOUD_LIFE / 2);
  assert.equal(cloud.activeCount, 0);
});

test('a full cloud lets its oldest puff go first', () => {
  const cloud = createCloud(3);
  for (let k = 0; k < 5; k++) {
    cloud.lay(new Vector3(k, 0, 0), LOB_PUFF);
    cloud.step(0.1);
  }
  assert.deepEqual(puffs(cloud).map((p) => p.pos.x), [2, 3, 4]);
  assert.equal(cloud.activeCount, 3);
});

test('something touches the cloud when it reaches into a puff; a cleared cloud is empty', () => {
  const cloud = createCloud(4);
  cloud.lay(new Vector3(), LOB_PUFF);
  assert.equal(cloud.touches(new Vector3(LOB_PUFF + 2.9, 0, 0), 3), true);
  assert.equal(cloud.touches(new Vector3(LOB_PUFF + 3.1, 0, 0), 3), false);
  cloud.clear();
  assert.equal(cloud.touches(new Vector3(), 3), false);
  assert.equal(cloud.activeCount, 0);
});

test('each puff keeps the size it was laid at', () => {
  const cloud = createCloud(8), lob = cloud.lay(new Vector3(500, 0, 0), LOB_PUFF), wide = cloud.lay(new Vector3(), 1.5 * LOB_PUFF);
  cloud.step(CLOUD_LIFE / 2);
  assert.ok(Math.abs(puffReach(lob) - LOB_PUFF / 2) < 1e-9 && Math.abs(puffReach(wide) - 0.75 * LOB_PUFF) < 1e-9, 'each shrinking from its own');
  assert.equal(cloud.touches(new Vector3(500 + LOB_PUFF / 2 + 1.1, 0, 0), 1), false, 'a lob puff reaches only its own');
  assert.equal(cloud.touches(new Vector3(0.75 * LOB_PUFF + 0.9, 0, 0), 1), true, 'a wider one its own');
});

test('a puff laid with a life of its own (a spore pod\'s) shrinks over that, and is gone after it', () => {
  const cloud = createCloud(4);
  const p = cloud.lay(new Vector3(), 20, 8), q = cloud.lay(new Vector3(100, 0, 0), LOB_PUFF);
  assert.deepEqual([p.life, q.life], [8, CLOUD_LIFE]);
  cloud.step(4);
  assert.ok(Math.abs(puffReach(p) - 10) < 1e-9, 'half its life: half its reach');
  cloud.step(CLOUD_LIFE - 4);
  assert.deepEqual([p.active, q.active], [true, false]);
  cloud.step(8 - CLOUD_LIFE);
  assert.equal(cloud.activeCount, 0);
});

test('touching names the puff a sphere reaches into, or null', () => {
  const cloud = createCloud(4);
  const p = cloud.lay(new Vector3(), 10);
  assert.equal(cloud.touching(new Vector3(12, 0, 0), 3), p);
  assert.equal(cloud.touching(new Vector3(14, 0, 0), 3), null);
});

test('touching with a score names the touching puff that scores highest, never one scoring 0 or less', () => {
  const cloud = createCloud(4);
  const a = Object.assign(cloud.lay(new Vector3(), 10), { worth: 1 });
  const b = Object.assign(cloud.lay(new Vector3(4, 0, 0), 10), { worth: 3 });
  Object.assign(cloud.lay(new Vector3(100, 0, 0), 10), { worth: 9 }); // out of reach
  assert.equal(cloud.touching(new Vector3(2, 0, 0), 1, (p) => p.worth), b);
  assert.equal(cloud.touching(new Vector3(2, 0, 0), 1, (p) => (p === b ? 0 : p.worth)), a);
  assert.equal(cloud.touching(new Vector3(2, 0, 0), 1, () => 0), null);
});

test('a puff is drawn a little past its reach, its rim too thin to see', () => {
  const added = [], cloud = createCloud(), view = createCloudView({ add: (m) => added.push(m), remove() {} }, cloud.max), m = new Matrix4();
  cloud.lay(new Vector3(), 10);
  view.sync(cloud, 0);
  added[0].getMatrixAt(0, m);
  assert.ok(Math.abs(m.getMaxScaleOnAxis() / 10 - 1.25) < 1e-6);
});
