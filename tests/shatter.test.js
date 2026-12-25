// Shatter and fuse as a part of its own (src/sim/shatter.js): where each shard lies in the whole, where the whole stands
// for them, the hull they pool, the hull it fuses back to and when they have met. No sim: a boss and its shards are just
// their places, how they are turned and their hulls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { berthOf, fuseReady, fusedHull, pooledHull, wholeAt } from '../src/sim/shatter.js';

const RULE = Object.freeze({ into: 'shard', count: 3, fuse: 24, whole: 12, regain: 0.05, meet: 6, line: 0.06, kick: 30 });
const APART = [[0, 0, -30], [0, -6, -26], [0, 16, 60]].map((at) => ({ at }));
const turned = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 1.1);
const boss = (fusing = true) => ({ plan: { apart: APART }, split: { timer: 0, fusing }, flight: { position: new Vector3(100, 20, -300), quaternion: turned.clone() } });
/** Shard `n` (from 1), `off` its berth in `b`. */
const shard = (b, n, hull = 1, off = new Vector3(), alive = true) => {
  const s = { alive, plan: { warship: n }, flight: { position: new Vector3(), quaternion: turned.clone() }, dmg: { hull } };
  berthOf(b, s, s.flight.position).add(off);
  return s;
};

test("a shard's berth is its place in the boss as that stands and is turned", () => {
  const b = boss(), at = berthOf(b, { plan: { warship: 3 } }, new Vector3());
  assert.ok(at.distanceTo(new Vector3(0, 16, 60).applyQuaternion(turned).add(b.flight.position)) < 1e-9);
});

test('the whole stands where its shards lie about it: in their berths, just where it is', () => {
  const b = boss(), shards = [1, 2, 3].map((n) => shard(b, n));
  assert.ok(wholeAt(b.plan, turned, shards, new Vector3()).distanceTo(b.flight.position) < 1e-9);
  shards[0].flight.position.x += 30;
  assert.ok(Math.abs(wholeAt(b.plan, turned, shards, new Vector3()).x - b.flight.position.x - 10) < 1e-9, 'and with each out of place, by their mean');
});

test('their pooled hull is the live shards\' hull summed', () => {
  const b = boss();
  assert.equal(pooledHull([shard(b, 1, 100), shard(b, 2, 50), shard(b, 3, 70, new Vector3(), false)]), 150);
  assert.equal(pooledHull([]), 0);
});

test('it fuses to the pooled hull plus regain of its maximum, never past the top of its phase', () => {
  assert.equal(fusedHull(200, RULE, 2000, 0.3), 300);
  assert.equal(fusedHull(580, RULE, 2000, 0.3), 600, 'capped at 30% of 2000');
});

test('fusing shards are ready once every one is in its berth and in line with it', () => {
  const b = boss(), near = [1, 2, 3].map((n) => shard(b, n, 1, new Vector3(0, 5, 0)));
  assert.equal(fuseReady(b, near, RULE), true);
  assert.equal(fuseReady(b, [...near.slice(0, 2), shard(b, 3, 1, new Vector3(7, 0, 0))], RULE), false, 'one out of its place');
  const askew = shard(b, 1);
  askew.flight.quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.1));
  assert.equal(fuseReady(b, [askew, ...near.slice(1)], RULE), false, 'one out of line');
  assert.equal(fuseReady(boss(false), near, RULE), false, 'not before they fuse');
});
