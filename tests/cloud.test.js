// A leviathan's acid cloud (src/sim/cloud.js): puffs laid along a path, shrinking as they fade, bounded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Color, Matrix4 } from 'three';
import { createCloudView } from '../src/render/cloud.js';
import { Vector3 } from 'three';
import { CLOUD_LIFE, CLOUD_STEP, LOB_PUFF, WAKE_PUFF, createCloud, puffReach } from '../src/sim/cloud.js';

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
  const p = cloud.lay(new Vector3(), WAKE_PUFF);
  assert.equal(puffReach(p), WAKE_PUFF);
  cloud.step(CLOUD_LIFE / 2);
  assert.ok(Math.abs(puffReach(p) - WAKE_PUFF / 2) < 1e-9);
  cloud.step(CLOUD_LIFE / 2);
  assert.equal(cloud.activeCount, 0);
});

test('a full cloud lets its oldest puff go first', () => {
  const cloud = createCloud(3);
  for (let k = 0; k < 5; k++) {
    cloud.lay(new Vector3(k, 0, 0), WAKE_PUFF);
    cloud.step(0.1);
  }
  assert.deepEqual(puffs(cloud).map((p) => p.pos.x), [2, 3, 4]);
  assert.equal(cloud.activeCount, 3);
});

test('something touches the cloud when it reaches into a puff; a cleared cloud is empty and traces afresh', () => {
  const cloud = createCloud(4);
  cloud.lay(new Vector3(), WAKE_PUFF);
  assert.equal(cloud.touches(new Vector3(WAKE_PUFF + 2.9, 0, 0), 3), true);
  assert.equal(cloud.touches(new Vector3(WAKE_PUFF + 3.1, 0, 0), 3), false);
  cloud.trace(new Vector3(0, 0, 0));
  cloud.clear();
  assert.equal(cloud.touches(new Vector3(), 3), false);
  assert.equal(cloud.activeCount, 0);
  cloud.trace(new Vector3(500, 0, 0)); // a new path: nothing laid between the old and the new
  assert.equal(cloud.activeCount, 0);
});

test("each puff keeps the size it was laid at: a traced wake's WAKE_PUFF, an ovarch's lob LOB_PUFF", () => {
  assert.deepEqual([WAKE_PUFF, LOB_PUFF], [13.5, 9]);
  const cloud = createCloud(8);
  cloud.trace(new Vector3());
  cloud.trace(new Vector3(CLOUD_STEP, 0, 0));
  const lob = cloud.lay(new Vector3(500, 0, 0), LOB_PUFF);
  const [wake] = puffs(cloud).filter((p) => p !== lob);
  assert.deepEqual([wake.radius, lob.radius], [WAKE_PUFF, LOB_PUFF]);
  cloud.step(CLOUD_LIFE / 2);
  assert.ok(Math.abs(puffReach(lob) - LOB_PUFF / 2) < 1e-9 && Math.abs(puffReach(wake) - WAKE_PUFF / 2) < 1e-9, 'each shrinking from its own');
  assert.equal(cloud.touches(new Vector3(500 + LOB_PUFF / 2 + 1.1, 0, 0), 1), false, 'a lob puff reaches only its own');
  assert.equal(cloud.touches(new Vector3(CLOUD_STEP + WAKE_PUFF / 2 + 0.9, 0, 0), 1), true, 'a wake puff its own');
});

test('a puff laid with a life of its own (a spore pod\'s) shrinks over that, and is gone after it', () => {
  const cloud = createCloud(4);
  const p = cloud.lay(new Vector3(), 20, 8), q = cloud.lay(new Vector3(100, 0, 0), WAKE_PUFF);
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

/** A puff as its view draws it: how wide beside its reach, and how bright (its greenest). */
function drawn(boss, at = new Vector3(), laid = createCloud()) {
  const added = [], view = createCloudView({ add: (m) => added.push(m), remove() {} }, laid.max);
  if (laid.activeCount === 0) laid.lay(at, 10);
  view.sync(laid, 0, boss);
  const m = new Matrix4(), c = new Color();
  added[0].getMatrixAt(0, m);
  added[0].getColorAt(0, c);
  return { wide: m.getMaxScaleOnAxis() / 10, bright: c.g, view };
}
/** A boss of `role` with its head at `head` and one coil at `coil`. */
const bossAt = (role, head, coil) => ({ role, alive: true, radius: 8, flight: { position: head }, parts: [{ alive: true, radius: 6, flight: { position: coil } }] });

test("a leviathan's cloud is drawn narrower and thinner than another's, and thinner still over its body; where it hurts is the same", () => {
  const far = new Vector3(500, 0, 0), farther = new Vector3(600, 0, 0), here = new Vector3();
  const plain = drawn(null), ovarch = drawn(bossAt('ovarch', here, here)), clear = drawn(bossAt('leviathan', far, farther)), over = drawn(bossAt('leviathan', far, here));
  assert.ok(Math.abs(plain.wide - 1.25) < 1e-6);
  assert.deepEqual([ovarch.wide, ovarch.bright], [plain.wide, plain.bright], "another boss's is as it was");
  assert.ok(clear.wide > 1 && clear.wide < 1.1, `drawn ${clear.wide} of its reach: all it hurts, and little past it`);
  assert.ok(clear.bright < 0.75 * plain.bright && clear.bright > 0.5 * plain.bright, `${clear.bright} beside ${plain.bright}`);
  assert.ok(over.bright < 0.4 * clear.bright, `over its body ${over.bright} beside ${clear.bright}`);
  const cloud = createCloud();
  cloud.lay(here, 10);
  assert.ok(cloud.touches(new Vector3(11, 0, 0), 2) && !cloud.touches(new Vector3(13, 0, 0), 2));
});

test("a leviathan's wake stays thin once it is dead", () => {
  const cloud = createCloud(), added = [], view = createCloudView({ add: (m) => added.push(m), remove() {} }, cloud.max), m = new Matrix4();
  cloud.lay(new Vector3(), 10);
  view.sync(cloud, 0, bossAt('leviathan', new Vector3(500, 0, 0), new Vector3(600, 0, 0)));
  view.sync(cloud, 0, null);
  added[0].getMatrixAt(0, m);
  assert.ok(m.getMaxScaleOnAxis() / 10 < 1.1);
});
