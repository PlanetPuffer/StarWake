// Shatter and fuse as a part of its own (src/sim/shatter.js): where a boss's shards break off, the hull they pool, the
// hull it fuses back to and when they have met. No sim: shards are just their position, radius and hull.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { fuseReady, fusedHull, pooledHull, shardSpots } from '../src/sim/shatter.js';

const RULE = Object.freeze({ into: 'shard', count: 3, fuse: 24, whole: 12, regain: 0.05, meet: 1.4, spread: 0.45, kick: 30 });
const shard = (x, z, hull, radius = 35, alive = true) => ({ alive, radius, flight: { position: new Vector3(x, 0, z) }, dmg: { hull } });

test('shards break off evenly round the upright axis, the first at the front, spread of the radius out', () => {
  const spots = shardSpots(3, 0.45);
  assert.equal(spots.length, 3);
  for (const s of spots) {
    assert.ok(Math.abs(s.y) < 1e-12, 'level');
    assert.ok(Math.abs(s.length() - 0.45) < 1e-12);
  }
  assert.ok(spots[0].distanceTo(new Vector3(0, 0, -0.45)) < 1e-12, 'the first at its front (-Z)');
  for (let i = 0; i < 3; i++) assert.ok(Math.abs(spots[i].angleTo(spots[(i + 1) % 3]) - (2 * Math.PI) / 3) < 1e-9, 'a third of the way round apart');
});

test('their pooled hull is the live shards\' hull summed', () => {
  assert.equal(pooledHull([shard(0, 0, 100), shard(0, 0, 50), shard(0, 0, 70, 35, false)]), 150);
  assert.equal(pooledHull([]), 0);
});

test('it fuses to the pooled hull plus regain of its maximum, never past the top of its phase', () => {
  assert.equal(fusedHull(200, RULE, 2000, 0.3), 300);
  assert.equal(fusedHull(580, RULE, 2000, 0.3), 600, 'capped at 30% of 2000');
});

test('fusing shards are ready once every live one is within meet of its radius of their mean', () => {
  const split = { timer: 0, fusing: true };
  const near = [shard(-20, 0, 1), shard(20, 0, 1), shard(0, 30, 1), shard(900, 0, 1, 35, false)];
  assert.equal(fuseReady(split, near, RULE.meet), true, 'a dead one is left out of the mean and the check');
  const far = [shard(-50, 0, 1), shard(60, 0, 1)]; // each 55 from their mean, past 1.4 × 35 = 49
  assert.equal(fuseReady(split, far, RULE.meet), false);
  assert.equal(fuseReady({ timer: 3, fusing: false }, near, RULE.meet), false, 'not before they fuse');
});
