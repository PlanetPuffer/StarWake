// What the view draws the Arc caster's first strike from (projectiles.js `strikes`): each arc bolt's start and where it
// ended, kept by the pool for the view alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createProjectiles } from '../src/sim/projectiles.js';
import { DT, arena, controls, landed } from './simkit.js';

const bolt = (more = {}) => ({ pos: new Vector3(0, 0, 0), vel: new Vector3(0, 0, -4000), damage: 8, owner: 'player', life: 350 / 4000, radius: 0.6, kind: 'arc', ...more });
const last = (p) => p.strikes.ring[(p.strikes.count - 1) % p.strikes.ring.length];

test('a bolt that runs out ends at the end of its reach, not a hit; other guns are not kept', () => {
  const p = createProjectiles(4);
  p.spawn(bolt({ source: 3, owner: 'enemy' }));
  for (let i = 0; i < 10; i++) p.step(DT);
  assert.equal(p.strikes.count, 1);
  const s = last(p);
  assert.deepEqual([s.owner, s.source, s.hit, s.turned], ['enemy', 3, false, false]);
  assert.equal(s.from.z, 0);
  assert.ok(Math.abs(s.to.z + 350) < 1e-6, `to ${s.to.z}`);
  p.spawn(bolt({ kind: 'bolt' }));
  for (let i = 0; i < 10; i++) p.step(DT);
  assert.equal(p.strikes.count, 1);
});

test('a strike ends on the ship it hit, from where it was fired; a mirror ends one leg and starts the next', () => {
  const sim = arena();
  const e = landed(sim.spawnEnemy('dart', new Vector3(0, 0, -150)));
  e.stun = 100;
  const at = e.flight.position.clone();
  sim.projectiles.spawn(bolt({ life: 1 }));
  for (let i = 0; i < 5; i++) { e.flight.position.copy(at); e.flight.velocity.set(0, 0, 0); sim.step(DT, controls(sim)); }
  const s = last(sim.projectiles);
  assert.ok(s.hit);
  assert.ok(s.to.distanceTo(at) <= e.radius * 2, `it ran past: ${s.to.toArray()}`);
  assert.equal(s.from.z, 0);

  const p = createProjectiles(4);
  p.spawn(bolt());
  let live = null;
  p.forEachActive((b) => { live = b; });
  p.mark(live, new Vector3(0, 0, -40));
  p.kill(live);
  assert.equal(p.strikes.count, 2);
  assert.deepEqual([last(p).from.z, last(p).turned, last(p).hit], [-40, true, false]);
  assert.deepEqual([p.strikes.ring[0].to.z, p.strikes.ring[0].hit, p.strikes.ring[0].turned], [-40, true, false]);
});
