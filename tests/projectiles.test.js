import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createProjectiles } from '../src/sim/projectiles.js';

const shot = (over = {}) => ({
  pos: new Vector3(), vel: new Vector3(0, 0, -100), damage: 10, owner: 'player', life: 1, radius: 0.5, ...over,
});

test('spawn is refused when the pool is full', () => {
  const p = createProjectiles(4);
  for (let i = 0; i < 4; i++) assert.equal(p.spawn(shot()), true);
  assert.equal(p.spawn(shot()), false);
  assert.equal(p.activeCount, 4);
});

test('step moves by vel*dt and records prev', () => {
  const p = createProjectiles(4);
  p.spawn(shot({ pos: new Vector3(1, 2, 3) }));
  p.step(0.1);
  p.forEachActive((b) => {
    assert.deepEqual(b.prev.toArray(), [1, 2, 3]);
    assert.ok(b.pos.distanceTo(new Vector3(1, 2, -7)) < 1e-9);
  });
});

test('spawn copies its vectors instead of keeping the caller objects', () => {
  const p = createProjectiles(2);
  const pos = new Vector3(5, 0, 0);
  p.spawn(shot({ pos }));
  pos.set(99, 99, 99);
  p.forEachActive((b) => assert.equal(b.pos.x, 5));
});

test('a projectile has a look and a number of ships it may hit, and a reused slot forgets what it hit', () => {
  const p = createProjectiles(1);
  p.spawn(shot());
  p.forEachActive((b) => {
    assert.deepEqual([b.kind, b.pierce, b.hits], ['bolt', 1, []], 'defaults');
    b.hits.push(7);
    p.kill(b);
  });
  p.spawn(shot({ kind: 'slug', pierce: 3 }));
  p.forEachActive((b) => assert.deepEqual([b.kind, b.pierce, b.hits], ['slug', 3, []]));
});

test('expired and killed projectiles free their slots', () => {
  const p = createProjectiles(2);
  p.spawn(shot({ life: 0.5 }));
  p.spawn(shot({ life: 5 }));
  p.step(0.6);
  assert.equal(p.activeCount, 1);
  p.forEachActive((b) => p.kill(b));
  assert.equal(p.activeCount, 0);
  assert.equal(p.spawn(shot()), true);
  assert.equal(p.spawn(shot()), true);
});

test('activeCount stays accurate across 1000 spawn/expire cycles', () => {
  const p = createProjectiles(16);
  for (let i = 0; i < 1000; i++) {
    p.spawn(shot({ life: 0.05 }));
    p.spawn(shot({ life: 0.05 }));
    p.step(0.1);
  }
  let seen = 0;
  p.forEachActive(() => seen++);
  assert.equal(p.activeCount, 0);
  assert.equal(seen, 0);
});
