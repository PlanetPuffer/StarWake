// Where a boss arrives: in view, but never on the nose (see findBossSpot in src/sim/world.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { forwardOf } from '../src/sim/flight.js';
import { arena } from './simkit.js';

const DEG = 180 / Math.PI;
const VIEW_HALF = 35; // the camera's vertical half-FOV (70 degrees, renderer.js); the cone must sit inside it at any aspect >= 1

/** A fresh arena with the player turned by a seed-derived quaternion; returns where its boss arrives and how far off the nose. */
function arrival(seed) {
  const sim = arena({}, {}, seed);
  const f = sim.player.flight;
  const q = new Quaternion(Math.sin(seed * 1.7), Math.cos(seed * 2.3), Math.sin(seed * 0.9), 1 + (seed % 3)).normalize();
  f.quaternion.copy(q);
  const events = [];
  const boss = sim.spawnBoss(undefined, 'ironmaw'); // one that asks no room of its own
  events.push(...sim.drainEvents());
  const off = boss.flight.position.clone().sub(f.position);
  const nose = forwardOf(f.quaternion, new Vector3());
  return { sim, boss, events, dist: off.length(), angle: Math.acos(Math.max(-1, Math.min(1, off.clone().normalize().dot(nose)))) * DEG, off, nose };
}

test('a boss arrives in view but off the nose: 15 degrees clear of it, inside the camera cone, 500 to 750 away', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { angle, dist } = arrival(seed);
    assert.ok(angle >= 15, `seed ${seed}: ${angle.toFixed(1)} degrees off the nose is too near it`);
    assert.ok(angle <= VIEW_HALF - 5, `seed ${seed}: ${angle.toFixed(1)} degrees is outside the view`);
    assert.ok(dist >= 495 && dist <= 755, `seed ${seed}: ${dist.toFixed(0)} away`);
  }
});

test('the carrier jumps in far off, the whole of it in view, with room round it', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const sim = arena({}, {}, seed), boss = sim.spawnBoss(), far = boss.flight.position.distanceTo(sim.player.flight.position);
    assert.equal(boss.role, 'carrier');
    assert.ok(far >= 745 && far <= 1005, `seed ${seed}: ${far.toFixed(0)} away`);
    for (const b of sim.bodies) assert.ok(boss.flight.position.distanceTo(b.pos) - b.harm > 230, `seed ${seed}: a body in its room`);
  }
});

test('the spot goes to every side of the nose, not one', () => {
  let l = 0, r = 0, u = 0, d = 0;
  for (let seed = 1; seed <= 80; seed++) {
    const { sim, off } = arrival(seed);
    const q = sim.player.flight.quaternion;
    const right = new Vector3(1, 0, 0).applyQuaternion(q), up = new Vector3(0, 1, 0).applyQuaternion(q);
    if (off.dot(right) > 0) r++; else l++;
    if (off.dot(up) > 0) u++; else d++;
  }
  for (const n of [l, r, u, d]) assert.ok(n >= 20, `a side got only ${n} of 80`);
});

test('the same seed brings the boss to the same spot, and it still announces itself', () => {
  const a = arrival(7), b = arrival(7);
  assert.ok(a.boss.flight.position.equals(b.boss.flight.position));
  assert.equal(a.events.filter((e) => e.type === 'bossArrive').length, 1);
  const e = a.events.find((x) => x.type === 'bossArrive');
  assert.ok(e.pos.equals(a.boss.flight.position));
});

test('with no room in the cone, the old fallbacks still find a spot', () => {
  const sim = arena({}, {}, 3);
  const f = sim.player.flight;
  f.position.set(sim.plan.arena - 50, 0, 0);
  f.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2); // nose along +x, out through the boundary
  assert.ok(forwardOf(f.quaternion, new Vector3()).x > 0.99);
  const boss = sim.spawnBoss(undefined, 'ironmaw');
  assert.ok(boss, 'a boss still arrives');
  const off = boss.flight.position.clone().sub(f.position);
  assert.ok(boss.flight.position.length() < sim.plan.arena - 300, 'inside the boundary');
  assert.ok(off.x < 0, 'behind the nose, where the cone had no room');
});
