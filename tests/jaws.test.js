// The crusher jaws (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, Reusable parts), on a host that isn't
// the Ironmaw: a gunboat's slam, and the clock that tells before it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { jawsClock } from '../src/sim/ai.js';
import { arena } from './simkit.js';

const SPEC = Object.freeze({ reach: 200, cone: (40 * Math.PI) / 180, tell: 1.2, damage: 60, shove: 80 });
const total = (d) => d.hull + d.shield;

/** A gunboat 150 ahead of the player, its jaws at its middle facing them; the player mortal with a deep hull. */
function jaws() {
  const sim = arena();
  sim.invincible = false;
  sim.player.dmg.hull = sim.player.dmg.hullMax = 10000;
  const e = sim.spawnEnemy('gunboat', new Vector3(0, 0, -150));
  const from = e.flight.position.clone(), dir = sim.player.flight.position.clone().sub(from).normalize();
  return { sim, e, from, dir };
}

test('a slam hurts a player within its reach and cone its damage (times the damage scale), shoving them out of the cone', () => {
  const { sim, e, from, dir } = jaws();
  const p = sim.player;
  p.flight.position.copy(from).addScaledVector(dir, 150).add(new Vector3(20, 0, 0)); // a little off its axis
  p.flight.velocity.set(0, 0, 0);
  const before = total(p.dmg);
  sim.slam(e, from, dir, SPEC);
  assert.ok(Math.abs(before - total(p.dmg) - SPEC.damage * sim.difficulty.damage) < 1e-6, `took ${before - total(p.dmg)}`);
  const across = p.flight.velocity.clone().addScaledVector(dir, -p.flight.velocity.dot(dir));
  assert.ok(Math.abs(across.length() - SPEC.shove) < 1e-6, 'shoved square to its axis');
  assert.ok(across.x > 0, 'out the way they sat off it');
  assert.equal(sim.drainEvents().filter((ev) => ev.type === 'jawsSlam' && ev.id === e.id && ev.hit).length, 1, 'its event says it hit');
});

test('a slam misses a player outside its reach or its cone', () => {
  for (const at of [(from, dir) => from.clone().addScaledVector(dir, 230), (from, dir) => from.clone().addScaledVector(dir, 100).add(new Vector3(120, 0, 0))]) {
    const { sim, e, from, dir } = jaws();
    const p = sim.player;
    p.flight.position.copy(at(from, dir));
    const before = total(p.dmg);
    sim.slam(e, from, dir, SPEC);
    assert.equal(total(p.dmg), before);
    assert.equal(sim.drainEvents().find((ev) => ev.type === 'jawsSlam').hit, false);
  }
});

test('a slam crushes the rocks in its reach and cone', () => {
  const { sim, e, from, dir } = jaws();
  const rock = sim.asteroids.find((a) => a.alive && !a.satellite);
  rock.pos.copy(from).addScaledVector(dir, 80);
  sim.slam(e, from, dir, SPEC);
  assert.equal(rock.alive, false);
});

test("the jaws' clock: due, able and near, it tells for its tell, then slams and rests; it waits while it can't", () => {
  const ai = { slam: 1, jaws: 0 };
  assert.equal(jawsClock(ai, SPEC, 6, true, true, 0.5), null);
  assert.equal(jawsClock(ai, SPEC, 6, true, false, 0.6), null, 'due, but no one near: it waits');
  assert.equal(jawsClock(ai, SPEC, 6, false, true, 0.1), null, 'due, but jammed: it waits');
  assert.equal(jawsClock(ai, SPEC, 6, true, true, 0.01), 'jaws', 'the tell starts');
  assert.equal(ai.jaws, SPEC.tell);
  let act = null, t = 0;
  while (!act && t < 5) { act = jawsClock(ai, SPEC, 6, true, false, 0.1); t += 0.1; }
  assert.equal(act, 'slam', 'it slams whether or not they stayed');
  assert.ok(Math.abs(t - SPEC.tell) < 0.11, `${t}`);
  assert.equal(ai.slam, 6, 'and rests its every');
  assert.equal(jawsClock(ai, SPEC, Infinity, true, true, 100), null, 'in a phase without jaws, never');
});

test("a tell its host can't finish (jammed) is broken off: the jaws shut harmlessly and rest", () => {
  const ai = { slam: 0, jaws: 0 };
  assert.equal(jawsClock(ai, SPEC, 6, true, true, 0.1), 'jaws');
  assert.equal(jawsClock(ai, SPEC, 6, false, true, 0.1), null);
  assert.equal(ai.jaws, 0);
  assert.equal(ai.slam, 6);
});

test('a slam crushes the rocks in its reach and cone', () => {
  const { sim, e, from, dir } = jaws();
  const rock = sim.asteroids.find((a) => a.alive && !a.satellite);
  rock.pos.copy(from).addScaledVector(dir, 80);
  sim.slam(e, from, dir, SPEC);
  assert.equal(rock.alive, false);
});

test("the jaws' clock: due, able and near, it tells for its tell, then slams and rests; it waits while it can't", () => {
  const ai = { slam: 1, jaws: 0 };
  assert.equal(jawsClock(ai, SPEC, 6, true, true, 0.5), null);
  assert.equal(jawsClock(ai, SPEC, 6, true, false, 0.6), null, 'due, but no one near: it waits');
  assert.equal(jawsClock(ai, SPEC, 6, false, true, 0.1), null, 'due, but jammed: it waits');
  assert.equal(jawsClock(ai, SPEC, 6, true, true, 0.01), 'jaws', 'the tell starts');
  assert.equal(ai.jaws, SPEC.tell);
  let act = null, t = 0;
  while (!act && t < 5) { act = jawsClock(ai, SPEC, 6, true, false, 0.1); t += 0.1; }
  assert.equal(act, 'slam', 'it slams whether or not they stayed');
  assert.ok(Math.abs(t - SPEC.tell) < 0.11, `${t}`);
  assert.equal(ai.slam, 6, 'and rests its every');
  assert.equal(jawsClock(ai, SPEC, Infinity, true, true, 100), null, 'in a phase without jaws, never');
});

test("a tell its host can't finish (jammed) is broken off: the jaws shut harmlessly and rest", () => {
  const ai = { slam: 0, jaws: 0 };
  assert.equal(jawsClock(ai, SPEC, 6, true, true, 0.1), 'jaws');
  assert.equal(jawsClock(ai, SPEC, 6, false, true, 0.1), null);
  assert.equal(ai.jaws, 0);
  assert.equal(ai.slam, 6);
});

test('a slam crushes the rocks in its reach and cone', () => {
  const { sim, e, from, dir } = jaws();
  const rock = sim.asteroids.find((a) => a.alive && !a.satellite);
  rock.pos.copy(from).addScaledVector(dir, 80);
  sim.slam(e, from, dir, SPEC);
  assert.equal(rock.alive, false);
});

test("the jaws' clock: due, able and near, it tells for its tell, then slams and rests; it waits while it can't", () => {
  const ai = { slam: 1, jaws: 0 };
  assert.equal(jawsClock(ai, SPEC, 6, true, true, 0.5), null);
  assert.equal(jawsClock(ai, SPEC, 6, true, false, 0.6), null, 'due, but no one near: it waits');
  assert.equal(jawsClock(ai, SPEC, 6, false, true, 0.1), null, 'due, but jammed: it waits');
  assert.equal(jawsClock(ai, SPEC, 6, true, true, 0.01), 'jaws', 'the tell starts');
  assert.equal(ai.jaws, SPEC.tell);
  let act = null, t = 0;
  while (!act && t < 5) { act = jawsClock(ai, SPEC, 6, true, false, 0.1); t += 0.1; }
  assert.equal(act, 'slam', 'it slams whether or not they stayed');
  assert.ok(Math.abs(t - SPEC.tell) < 0.11, `${t}`);
  assert.equal(ai.slam, 6, 'and rests its every');
  assert.equal(jawsClock(ai, SPEC, Infinity, true, true, 100), null, 'in a phase without jaws, never');
});

test("a tell its host can't finish (jammed) is broken off: the jaws shut harmlessly and rest", () => {
  const ai = { slam: 0, jaws: 0 };
  assert.equal(jawsClock(ai, SPEC, 6, true, true, 0.1), 'jaws');
  assert.equal(jawsClock(ai, SPEC, 6, false, true, 0.1), null);
  assert.equal(ai.jaws, 0);
  assert.equal(ai.slam, 6);
});

test('a slam crushes the rocks in its reach and cone', () => {
  const { sim, e, from, dir } = jaws();
  const rock = sim.asteroids.find((a) => a.alive && !a.satellite);
  rock.pos.copy(from).addScaledVector(dir, 80);
  sim.slam(e, from, dir, SPEC);
  assert.equal(rock.alive, false);
});

test("the jaws' clock: due, able and near, it tells for its tell, then slams and rests; it waits while it can't", () => {
  const ai = { slam: 1, jaws: 0 };
  assert.equal(jawsClock(ai, SPEC, 6, true, true, 0.5), null);
  assert.equal(jawsClock(ai, SPEC, 6, true, false, 0.6), null, 'due, but no one near: it waits');
  assert.equal(jawsClock(ai, SPEC, 6, false, true, 0.1), null, 'due, but jammed: it waits');
  assert.equal(jawsClock(ai, SPEC, 6, true, true, 0.01), 'jaws', 'the tell starts');
  assert.equal(ai.jaws, SPEC.tell);
  let act = null, t = 0;
  while (!act && t < 5) { act = jawsClock(ai, SPEC, 6, true, false, 0.1); t += 0.1; }
  assert.equal(act, 'slam', 'it slams whether or not they stayed');
  assert.ok(Math.abs(t - SPEC.tell) < 0.11, `${t}`);
  assert.equal(ai.slam, 6, 'and rests its every');
  assert.equal(jawsClock(ai, SPEC, Infinity, true, true, 100), null, 'in a phase without jaws, never');
});

test("a tell its host can't finish (jammed) is broken off: the jaws shut harmlessly and rest", () => {
  const ai = { slam: 0, jaws: 0 };
  assert.equal(jawsClock(ai, SPEC, 6, true, true, 0.1), 'jaws');
  assert.equal(jawsClock(ai, SPEC, 6, false, true, 0.1), null);
  assert.equal(ai.jaws, 0);
  assert.equal(ai.slam, 6);
});


test('a slam crushes a derelict satellite in its reach and cone, as the intake and a collapse do', () => {
  const { sim, e, from, dir } = jaws();
  const derelict = sim.asteroids.find((a) => a.alive && a.satellite);
  derelict.pos.copy(from).addScaledVector(dir, 80);
  sim.slam(e, from, dir, SPEC);
  assert.equal(derelict.alive, false);
});
