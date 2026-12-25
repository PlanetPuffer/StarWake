// The saw ring (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, Reusable parts), on a host that isn't the
// Ironmaw: two saws put on a dreadnought's nose, counter-spinning.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { ROLE_STATS, targetable } from '../src/sim/ai.js';
import { guardsNow } from '../src/sim/stages.js';
import { DT, arena, controls, landed } from './simkit.js';

const SAW = ROLE_STATS.saw;
const total = (d) => d.hull + d.shield;
const ofType = (events, type) => events.filter((e) => e.type === type);

/** A dreadnought 500 ahead with a saw on each side of its nose (turning 1 and -1); the player mortal, deep hulled. */
function host() {
  const sim = arena();
  sim.invincible = false;
  sim.player.dmg.hull = sim.player.dmg.hullMax = 10000;
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -500), 'dreadnought'));
  boss.ai.beam.timer = Infinity; // no beam
  const saws = [1, -1].map((side) => sim.addPart(boss, planShip(createRng(7), 'saw', 0.28 * boss.radius), { kind: 'saw', pos: [side * 25, 0, -60], normal: [side, 0, 0], turn: side }));
  return { sim, boss, saws };
}
const steps = (sim, seconds, make = () => controls(sim)) => { for (let i = 0; i < Math.round(seconds / DT); i++) sim.step(DT, make()); return sim.drainEvents(); };

test('a saw turns at its own spin, each the way its mount turns, whatever its host\'s phase', () => {
  const { sim, saws } = host();
  steps(sim, 1);
  assert.ok(Math.abs(saws[0].mount.spin - SAW.spin) < 0.05, `${saws[0].mount.spin}`);
  assert.ok(Math.abs(saws[1].mount.spin + SAW.spin) < 0.05, `${saws[1].mount.spin}`);
});

test('a stunned (jammed) saw stops turning and hurts nothing', () => {
  const { sim, saws } = host();
  const [saw] = saws;
  saw.stun = 2;
  steps(sim, 1);
  assert.equal(saw.mount.spin, 0);
  const p = sim.player, before = total(p.dmg);
  const events = steps(sim, 0.5, () => {
    p.flight.position.copy(saw.flight.position).addScaledVector(saw.mount.up, 3);
    p.flight.velocity.set(0, 0, 0);
    return controls(sim);
  });
  assert.equal(ofType(events, 'contact').length, 0);
  assert.equal(total(p.dmg), before);
});

test('touching a saw hurts by its contact and shoves the player off its face', () => {
  const { sim, saws } = host();
  const [saw] = saws, p = sim.player;
  p.flight.position.copy(saw.flight.position).addScaledVector(saw.mount.up, 3);
  p.flight.velocity.set(0, 0, 0);
  const before = total(p.dmg);
  sim.step(DT, controls(sim));
  const evs = ofType(sim.drainEvents(), 'contact');
  assert.equal(evs.length, 1);
  assert.equal(evs[0].role, 'saw');
  assert.ok(Math.abs(before - total(p.dmg) - SAW.contact.damage * sim.difficulty.damage) < 1e-6, `took ${before - total(p.dmg)}`);
  assert.ok(p.flight.velocity.dot(saw.mount.up) > SAW.contact.shove * 0.9, 'shoved off its face');
});

test('a saw never breaks and is never a target; a hit on it passes its relay to its host', () => {
  const { sim, boss, saws } = host();
  const [saw] = saws;
  boss.dmg.shield = 0;
  for (const p of guardsNow(boss)) p.alive = false; // no armour
  const before = boss.dmg.hull;
  sim.projectiles.spawn({ pos: saw.flight.position.clone().addScaledVector(saw.mount.up, 15), vel: saw.mount.up.clone().multiplyScalar(-800), damage: 30, owner: 'player', life: 1, radius: 0.6 }); // light enough to land in full (see staying.js)
  steps(sim, 0.1);
  assert.equal(saw.alive, true);
  assert.equal(targetable(saw), false);
  assert.ok(Math.abs(before - boss.dmg.hull - 30 * SAW.relay) < 1, `the host took ${before - boss.dmg.hull}`);
});

test('a saw is a disc across its mount: its hit shape is flat along its axis and wide across it', () => {
  for (let seed = 0; seed < 6; seed++) {
    const p = planShip(createRng(seed), 'saw', 30);
    const thick = Math.max(...p.boxes.map((b) => b[4])), wide = Math.max(...p.boxes.map((b) => Math.hypot(b[3], b[5])));
    assert.ok(thick < 0.15 * p.radius, `${p.design}: ${thick} thick`);
    assert.ok(wide > 0.8 * p.radius, `${p.design}: ${wide} wide`);
  }
});

// ---- On a small host: part hosting is any ship's, not the boss's alone (the small machines design, PR 3) ----

/**
 * A gunboat 300 ahead (no boss: no phases, no pay), held still and silent, with a saw on an arm 20 off its nose
 * (turning 1, its face along the gunboat's right); the player mortal, deep hulled.
 */
function smallHost() {
  const sim = arena();
  sim.invincible = false;
  sim.player.dmg.hull = sim.player.dmg.hullMax = 10000;
  const at = new Vector3(0, 0, -300);
  const host = sim.spawnEnemy('gunboat', at.clone());
  host.stun = 1e9;
  const saw = sim.addPart(host, planShip(createRng(7), 'saw', 2), { kind: 'saw', pos: [0, 0, -20], normal: [1, 0, 0], turn: 1 });
  const hold = () => {
    host.flight.position.copy(at);
    host.flight.velocity.set(0, 0, 0);
  };
  return { sim, host, saw, hold };
}
/** Controls that hold `host` and keep the player 3 off `saw`'s face. */
const onSaw = (sim, saw, hold) => () => {
  hold();
  sim.player.flight.position.copy(saw.flight.position).addScaledVector(saw.mount.up, 3);
  sim.player.flight.velocity.set(0, 0, 0);
  return controls(sim);
};

test('a saw rides a small host: pinned to it as it moves and turning at its own spin, though its host has no phases', () => {
  const { sim, host, saw, hold } = smallHost();
  assert.equal(sim.boss, null);
  assert.deepEqual(host.parts, [saw]);
  steps(sim, 1, () => { hold(); return controls(sim); });
  assert.ok(Math.abs(saw.mount.spin - SAW.spin) < 0.05, `${saw.mount.spin}`);
  const off = () => saw.flight.position.clone().sub(host.flight.position).applyQuaternion(host.flight.quaternion.clone().invert());
  const was = off();
  assert.ok(Math.abs(was.z + 20) < 0.5, `on its arm: ${was.toArray()}`);
  host.flight.position.x += 50;
  sim.step(DT, controls(sim));
  assert.ok(off().distanceTo(was) < 0.5, 'and moves with it');
});

test('on a small host, touching it hurts by its contact at most once a rest, and shoves the player off its face', () => {
  const { sim, saw, hold } = smallHost();
  const p = sim.player, before = total(p.dmg);
  const touches = ofType(steps(sim, SAW.contact.rest * 2.5, onSaw(sim, saw, hold)), 'contact');
  assert.equal(touches.length, 3, 'once a rest');
  assert.ok(touches.every((e) => e.role === 'saw' && e.id === saw.id));
  assert.ok(Math.abs(before - total(p.dmg) - 3 * SAW.contact.damage * sim.difficulty.damage) < 1e-6, `took ${before - total(p.dmg)}`);
});

test('on a small host, a hit on it passes its relay to its host, and a stunned saw stops and hurts nothing', () => {
  const { sim, host, saw, hold } = smallHost();
  host.dmg.shield = 0;
  host.dmg.hull = host.dmg.hullMax = 1000;
  sim.projectiles.spawn({ pos: saw.flight.position.clone().addScaledVector(saw.mount.up, 15), vel: saw.mount.up.clone().multiplyScalar(-800), damage: 100, owner: 'player', life: 1, radius: 0.6 });
  steps(sim, 0.1, () => { hold(); return controls(sim); });
  assert.equal(saw.alive, true);
  assert.ok(Math.abs(1000 - host.dmg.hull - 100 * SAW.relay) < 1, `the host took ${1000 - host.dmg.hull}`);
  saw.stun = 2;
  const spin = saw.mount.spin, before = total(sim.player.dmg);
  const events = steps(sim, 1, onSaw(sim, saw, hold));
  assert.equal(saw.mount.spin, spin, 'stopped');
  assert.equal(ofType(events, 'contact').length, 0);
  assert.equal(total(sim.player.dmg), before);
});

test("a small host's saw goes down with it, unscored, and is no ship of its own", () => {
  const { sim, host, saw, hold } = smallHost();
  assert.deepEqual(sim.enemies.filter((e) => !e.mount), [host], 'the saw is a part, not a ship of its own');
  host.dmg.shield = 0;
  host.dmg.hull = 0.001;
  sim.projectiles.spawn({ pos: host.flight.position.clone().add(new Vector3(0, 40, 0)), vel: new Vector3(0, -800, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  const events = steps(sim, 0.2, () => { hold(); return controls(sim); });
  assert.equal(host.alive, false);
  assert.equal(saw.alive, false, 'with its host');
  assert.deepEqual(ofType(events, 'kill').map((k) => k.role), ['gunboat'], 'only its host scores');
});

test("the Ironmaw's saws are as they were: the same numbers, and the same spins and poses after 6 s (pinned before part hosting was generalised; the places re-pinned when the Ironmaw took to trudging and when it was redrawn)", () => {
  assert.deepEqual([SAW.spin, SAW.relay, SAW.untargeted, { ...SAW.contact }], [2.5, 0.5, true, { damage: 25, shove: 60, rest: 1 }]);
  const sim = arena({}, {}, 11);
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -500), 'ironmaw', 3));
  steps(sim, 6);
  const saws = boss.parts.filter((p) => p.role === 'saw').map((s) => [s.mount.spin, ...s.flight.position.toArray(), ...s.flight.quaternion.toArray()].map((x) => +x.toFixed(6)));
  assert.deepEqual(saws, [
    [15, -10.900376, -2.404844, -404.46429, -0.233603, 0.254021, -0.699749, -0.625503],
    [-15, 79.549771, 5.642185, -398.707968, 0.254021, 0.233603, -0.625503, 0.699749],
  ]);
});
