// Flares (spec docs/superpowers/specs/2026-11-20-flares-and-penetration-design.md): thrown behind the ship,
// drifting and burning out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { forwardOf, rightOf } from '../src/sim/flight.js';
import { DT, arena, controls, inRun, run, settle, shoot } from './simkit.js';

const FLARES = (level = 1) => ({ moduleSlots: 1, modules: [{ id: 'flares', level }, null] });
const armed = (level = 1) => arena(FLARES(level));

/** One step with the module keys up, then one with key E (and F, if `both`) down: the events of the press. */
function press(sim, keys = [true]) {
  run(sim, DT, () => controls(sim));
  return run(sim, DT, () => controls(sim, { modules: keys }));
}

const alive = (sim) => {
  const out = [];
  sim.flares.forEachAlive((f) => out.push(f));
  return out;
};

test("a press throws the level's count of flares behind the ship and starts the cooldown", () => {
  const sim = armed();
  const ev = press(sim);
  const p = sim.player.flight, fwd = forwardOf(p.quaternion, new Vector3());
  const flares = alive(sim);
  assert.equal(flares.length, 6);
  for (const f of flares) assert.ok(f.flight.position.clone().sub(p.position).dot(fwd) < 0, 'a flare ahead of the ship');
  assert.deepEqual(ev.filter((e) => e.type === 'flares').map((e) => e.count), [6]);
  assert.equal(sim.player.modules[0].cooldown, 18);
  assert.equal(press(sim).filter((e) => e.type === 'flares').length, 0, 'a press while cooling throws nothing');
});

test('flares drift apart, slow, and burn out after their burn time', () => {
  const sim = armed();
  press(sim);
  const speeds = alive(sim).map((f) => f.flight.velocity.length());
  run(sim, 1, () => controls(sim));
  alive(sim).forEach((f, i) => assert.ok(f.flight.velocity.length() < speeds[i], 'a flare that never slowed'));
  const spread = alive(sim).map((f) => f.flight.position);
  assert.ok(spread[0].distanceTo(spread[5]) > 20, 'the fan stays bunched');
  let ev = run(sim, 2.85, () => controls(sim));
  assert.equal(alive(sim).length, 6, 'burnt out early');
  ev = run(sim, 0.2, () => controls(sim));
  assert.equal(alive(sim).length, 0);
  assert.deepEqual(ev.filter((e) => e.type === 'flareOut').map((e) => e.soaked), [false, false, false, false, false, false]);
});

test("flares are not solid to the player's bolts", () => {
  const sim = armed();
  press(sim);
  const f = alive(sim)[0];
  const at = f.flight.position.clone();
  shoot(sim, at.clone().add(new Vector3(0, 30, 0)), at.clone().add(new Vector3(0, -10, 0)), { damage: 10 });
  assert.ok(f.alive, 'a player bolt put a flare out');
});

test('a flare thrown low over a surface stays above the ground', () => {
  const sim = inRun('rocky', 1, 1, { loadout: FLARES(1) });
  sim.invincible = true;
  const p = sim.player.flight;
  const hold = p.position.clone();
  hold.y = sim.terrain.surfaceAt(hold.x, hold.z) + 3;
  // Nose up 60°, so straight back points into the ground.
  p.quaternion.premultiply(new Quaternion().setFromAxisAngle(rightOf(p.quaternion, new Vector3()), Math.PI / 3));
  p.position.copy(hold);
  p.velocity.set(0, 0, 0);
  press(sim);
  assert.equal(alive(sim).length, 6);
  settle(sim, 120, hold);
  const flares = alive(sim);
  assert.ok(flares.length > 0);
  for (const f of flares) {
    const { x, y, z } = f.flight.position;
    assert.ok(y >= sim.terrain.surfaceAt(x, z), `a flare ${sim.terrain.surfaceAt(x, z) - y} under the ground`);
  }
});

/** A level-5 flares sim whose pool has only `room` free slots (the rest burning far away). */
function crowded(room) {
  const sim = armed(5);
  const far = sim.player.flight.position.clone().add(new Vector3(0, 5000, 0));
  for (let i = 0; i < sim.flares.max - room; i++) sim.flares.spawn({ pos: far, vel: new Vector3(), life: 100, lure: 0 });
  return sim;
}

test('a crowded flare pool throws what fits, and the module still cools down', () => {
  let sim = crowded(5);
  let ev = press(sim);
  assert.equal(sim.flares.activeCount, sim.flares.max);
  assert.deepEqual(ev.filter((e) => e.type === 'flares').map((e) => e.count), [5]);
  assert.equal(sim.player.modules[0].cooldown, 10);
  sim = crowded(0);
  ev = press(sim);
  assert.equal(ev.filter((e) => e.type === 'flares').length, 0, 'nothing to throw, nothing announced');
  assert.equal(sim.player.modules[0].cooldown, 10);
});

test('the flare pool holds more than one press can throw', () => {
  const sim = armed(5);
  assert.ok(sim.flares.max >= 2 * sim.player.modules[0].stats.count);
});
