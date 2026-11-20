import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3, Matrix4 } from 'three';
import { createSim, BOSS_DELAY, BOUNDARY_RADIUS } from '../src/sim/world.js';
import { ATMOSPHERE_SHELL } from '../src/gen/scene.js';
import { forwardOf } from '../src/sim/flight.js';
import { DT, controls } from './simkit.js';

const SEED = 11;
const leg = (stage, extra = {}) => createSim({
  seed: SEED, surface: stage === 'surface' ? { biome: 'rocky' } : null,
  sector: { number: 3, hull: null, score: 0, slot: 0, planet: true, stage, ...extra },
});
const descentOf = (sim) => {
  const p = sim.plan.planets[sim.plan.descent];
  return { center: new Vector3(...p.pos), radius: p.radius };
};
const facing = (from, dir) => new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, from.clone().add(dir), new Vector3(0, 1, 0)));

/** Put the player `k` of the descent planet's radii from its centre, on the arena's side, diving at it. */
function dive(sim, k) {
  const { center, radius } = descentOf(sim);
  const out = center.clone().negate().normalize();
  const f = sim.player.flight;
  f.position.copy(center).addScaledVector(out, radius * k);
  f.quaternion.copy(facing(f.position, out.clone().negate()));
  f.velocity.copy(out).multiplyScalar(-60);
}

/** Step `seconds`, clearing the field every second; the events of the run. */
function play(sim, seconds, each = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    each(i);
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** Hold the player still at the centre and clear the wave as it comes until the phase moves past it; the events. */
const clearTheWave = (sim) => play(sim, 60, (i) => {
  sim.player.flight.position.set(0, 0, 0);
  sim.player.flight.velocity.set(0, 0, 0);
  if (i % Math.round(1 / DT) === 0 && (sim.phase === 'wave' || sim.phase === 'arrive')) sim.killAllEnemies();
});

test("a planet sector's space leg flies one wave, then opens the descent instead of bringing the boss", () => {
  const sim = leg('space');
  sim.invincible = true;
  const events = clearTheWave(sim);
  assert.equal(sim.phase, 'descend');
  assert.equal(events.filter((e) => e.type === 'waveStart').length, 1);
  assert.equal(events.filter((e) => e.type === 'descent').length, 1);
  assert.equal(events.filter((e) => e.type === 'bossWarning').length, 0);
});

test('diving into the atmosphere descends only once the descent is open, and only once', () => {
  const sim = leg('space');
  sim.invincible = true;
  play(sim, 6); // into the wave
  assert.equal(sim.phase, 'wave');
  let events = play(sim, 0.5, () => dive(sim, ATMOSPHERE_SHELL - 0.03));
  assert.equal(events.filter((e) => e.type === 'atmosphere').length, 0, 'descended during the wave');
  clearTheWave(sim);
  assert.equal(sim.phase, 'descend');
  dive(sim, ATMOSPHERE_SHELL + 0.05);
  events = play(sim, 3);
  const entries = events.filter((e) => e.type === 'atmosphere');
  assert.deepEqual(entries.map((e) => e.entering), [true]);
  assert.equal(sim.phase, 'leaving');
});

test('flying out of the descent planet\'s atmosphere, away from it, does not descend', () => {
  const sim = leg('space');
  sim.invincible = true;
  clearTheWave(sim);
  const events = play(sim, 0.5, () => {
    dive(sim, ATMOSPHERE_SHELL - 0.03);
    sim.player.flight.velocity.negate();
  });
  assert.equal(events.filter((e) => e.type === 'atmosphere').length, 0);
});

test('climbing past the ceiling leaves a surface leg once; a sandbox surface turns the ship back instead', () => {
  const sim = leg('surface');
  sim.invincible = true;
  const hold = (s) => s.player.flight.position.set(0, s.terrain.ceiling + 5, 0);
  let events = play(sim, 1, () => hold(sim));
  assert.deepEqual(events.filter((e) => e.type === 'atmosphere').map((e) => e.entering), [false]);
  assert.equal(sim.phase, 'leaving');
  const sandbox = createSim({ seed: SEED, surface: { biome: 'rocky' }, sector: { number: 3, hull: null, score: 0, slot: 0 } });
  sandbox.invincible = true;
  events = play(sandbox, 1, () => hold(sandbox));
  assert.equal(events.filter((e) => e.type === 'atmosphere').length, 0);
  assert.ok(events.some((e) => e.type === 'boundary' && !e.inside));
});

test('the orbit leg starts beside the planet, heading away, inside the arena, with the boss warned and on its way', () => {
  for (const seed of [1, 2, 3, 4, 5, 11, 20, 33]) {
    const sim = createSim({ seed, sector: { number: 4, hull: null, score: 0, slot: 0, planet: true, stage: 'orbit' } });
    sim.invincible = true;
    const { center, radius } = descentOf(sim);
    const p = sim.player.flight.position;
    const d = p.distanceTo(center);
    assert.ok(d > radius * ATMOSPHERE_SHELL && d < radius * ATMOSPHERE_SHELL + 100, `seed ${seed}: ${d.toFixed(0)} from the centre of a planet of ${radius.toFixed(0)}`);
    assert.ok(p.length() < BOUNDARY_RADIUS - 100, `seed ${seed}: ${p.length().toFixed(0)} out`);
    assert.ok(forwardOf(sim.player.flight.quaternion, new Vector3()).dot(p.clone().sub(center).normalize()) > 0.9, `seed ${seed}: not heading away`);
    assert.ok(sim.player.flight.velocity.dot(p.clone().sub(center)) > 0, `seed ${seed}: falling back`);
    assert.equal(sim.phase, 'boss');
    const events = play(sim, BOSS_DELAY + 1);
    assert.equal(events.filter((e) => e.type === 'bossWarning').length, 1, `seed ${seed}: warned`);
    assert.ok(sim.boss, `seed ${seed}: no boss`);
  }
});

test('what crosses a leg is set on the ship and the sim', () => {
  const sim = leg('orbit', { carry: { shield: 10, boost: 5, combo: 4, comboTimer: 1.5, flawless: false } });
  assert.equal(sim.player.dmg.shield, 10);
  assert.equal(sim.player.flight.boost, 5);
  assert.equal(sim.combo, 4);
  assert.equal(sim.comboTimer, 1.5);
  assert.equal(sim.flawless, false);
});

test('a ship on its way down through the atmosphere does not crash into the planet before the swap', () => {
  const sim = leg('space');
  sim.invincible = true;
  clearTheWave(sim);
  sim.invincible = false;
  const { hull, shield } = sim.player.dmg;
  dive(sim, ATMOSPHERE_SHELL + 0.01);
  const { center, radius } = descentOf(sim);
  let closest = Infinity;
  const events = play(sim, 2, () => {
    sim.player.flight.velocity.setLength(220);
    closest = Math.min(closest, sim.player.flight.position.distanceTo(center) - radius);
  });
  assert.deepEqual(events.filter((e) => e.type === 'atmosphere').map((e) => e.entering), [true]);
  assert.ok(closest < 10, `the dive never reached the planet (${closest.toFixed(0)} above it)`);
  assert.equal(sim.player.dmg.hull, hull);
  assert.equal(sim.player.dmg.shield, shield);
});
