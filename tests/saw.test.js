// The saw ring (docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, Reusable parts), on a host that isn't the
// Ironmaw: two saws put on a dreadnought's nose, counter-spinning.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { ROLE_STATS, targetable } from '../src/sim/ai.js';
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
  for (const p of boss.parts) if (ROLE_STATS[p.role].guard) p.alive = false; // no armour
  const before = boss.dmg.hull;
  sim.projectiles.spawn({ pos: saw.flight.position.clone().addScaledVector(saw.mount.up, 15), vel: saw.mount.up.clone().multiplyScalar(-800), damage: 100, owner: 'player', life: 1, radius: 0.6 });
  steps(sim, 0.1);
  assert.equal(saw.alive, true);
  assert.equal(targetable(saw), false);
  assert.ok(Math.abs(before - boss.dmg.hull - 100 * SAW.relay) < 1, `the host took ${before - boss.dmg.hull}`);
});

test('a saw is a disc across its mount: its hit shape is flat along its axis and wide across it', () => {
  for (let seed = 0; seed < 6; seed++) {
    const p = planShip(createRng(seed), 'saw', 30);
    const thick = Math.max(...p.boxes.map((b) => b[4])), wide = Math.max(...p.boxes.map((b) => Math.hypot(b[3], b[5])));
    assert.ok(thick < 0.15 * p.radius, `${p.design}: ${thick} thick`);
    assert.ok(wide > 0.8 * p.radius, `${p.design}: ${wide} wide`);
  }
});
