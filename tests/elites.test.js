// Elites and aces in the fight: the kit's roster primary in place of the role's guns, and its secondaries.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ENEMY_SCALE, KITS, KIT_DPS, kitSecondaryStats, kitShot } from '../src/sim/kits.js';
import { createPrimary } from '../src/sim/guns.js';
import { statsFor } from '../src/sim/arsenal.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createSim } from '../src/sim/world.js';
import { forwardOf } from '../src/sim/flight.js';
import { DT, arena, controls } from './simkit.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, msg ?? `${a} is not ${b}`);

const kitSim = (twist, seed = 3) => {
  const sim = createSim({ seed, environment: 'belt', sector: { number: 3, boss: 'dreadnought', hull: null, score: 0, slot: 0, twist } });
  sim.invincible = true;
  return sim;
};

/** `sim` stepped into its last wave until that wave's enemies have come; the events since it started. */
function lastWave(sim) {
  for (let i = 0; i < 60 / DT && !(sim.phase === 'wave' && sim.waveIndex === sim.waveTotal - 1); i++) {
    if (sim.phase === 'wave') sim.skipWave();
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  const events = [];
  for (let i = 0; i < 6 / DT; i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** Step `seconds`; each event stamped with the step it came in (`at`, seconds). */
function stamped(sim, seconds, hold = () => {}) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    hold();
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) events.push({ ...ev, at: (i + 1) * DT });
  }
  return events;
}

test("a kit primary deals KIT_DPS times its role's damage per second, whatever the gun and level", () => {
  for (const id of ['pulse', 'scatter', 'rail']) {
    for (const level of [1, 3]) {
      const shot = kitShot(createPrimary(id, level), TUNING_DEFAULTS, 20);
      assert.ok(Math.abs((shot.damage * shot.pellets) / shot.period - KIT_DPS * 20) < 1e-9, `${id} ${level}`);
    }
  }
  assert.equal(KIT_DPS, 1.25);
});

test("a kit secondary's numbers: scaled damage, one charge (two for an ace), slower locks and paints", () => {
  assert.deepEqual({ ...ENEMY_SCALE }, { seeker: 0.8, swarm: 0.75, lance: 0.375, flak: 0.5, mines: 0.4 });
  const seeker = kitSecondaryStats('seeker', 1, false, 1.5);
  near(seeker.damage, 45 * 0.8 * 1.5);
  assert.equal(seeker.charges, 1);
  near(seeker.lockTime, statsFor('seeker', 1).lockTime * 1.5);
  assert.equal(kitSecondaryStats('seeker', 3, true, 1).charges, 2);
  near(kitSecondaryStats('swarm', 1, false, 1).paintInterval, statsFor('swarm', 1).paintInterval * 1.5);
  near(kitSecondaryStats('lance', 1, false, 1).damage, 120 * 0.375);
  const emp = kitSecondaryStats('emp', 1, false, 2);
  assert.equal(emp.radius, statsFor('emp', 1).radius);
  assert.equal(emp.stun, statsFor('emp', 1).stun);
  assert.equal(emp.charges, 1);
});

test("an elite wave's kitted elites fire their kit's roster primary", () => {
  const sim = kitSim('elite');
  lastWave(sim);
  const wave = sim.enemies.filter((e) => e.alive && e.wave === sim.waveIndex);
  const kitted = wave.filter((e) => Object.hasOwn(KITS, e.role));
  assert.ok(kitted.length > 0, 'no kitted elite in the last wave');
  for (const e of kitted) {
    assert.equal(e.kit.secondaries.length, 1, e.role);
    assert.equal(e.kit.secondaries[0].charges, 1);
    assert.ok(KITS[e.role].secondaries.includes(e.kit.secondaries[0].id));
    if (KITS[e.role].primary.length) assert.ok(KITS[e.role].primary.includes(e.kit.primary.id), e.role);
    else assert.equal(e.kit.primary, null);
  }
  for (const e of wave) if (!Object.hasOwn(KITS, e.role)) assert.equal(e.kit ?? null, null, e.role);
  const gunners = new Map(kitted.filter((e) => e.kit.primary).map((e) => [e.id, e]));
  assert.ok(gunners.size > 0, 'no elite with a roster primary');
  const shots = stamped(sim, 10).filter((ev) => ev.type === 'shot' && gunners.has(ev.id));
  assert.ok(shots.length > 0, 'the elites never fired');
  for (const ev of shots) assert.equal(ev.weapon, gunners.get(ev.id).kit.primary.id);
  assert.ok(kitSim(null).enemies.every((e) => !e.kit), 'a plain sector has no kits');
});

test('a rail elite glints 0.4 s before each slug', () => {
  const sim = arena();
  const p = sim.player.flight;
  const fwd = forwardOf(p.quaternion, new Vector3());
  const boat = sim.spawnEnemy('gunboat', p.position.clone().addScaledVector(fwd, 250));
  sim.armKit(boat, { primary: 'rail', secondaries: [], level: 1 });
  const events = stamped(sim, 8);
  const glints = events.filter((ev) => ev.type === 'glint' && ev.id === boat.id);
  const slugs = events.filter((ev) => ev.type === 'shot' && ev.id === boat.id);
  assert.ok(slugs.length >= 2, `only ${slugs.length} slugs`);
  assert.ok(slugs.every((s) => s.weapon === 'rail'));
  for (const s of slugs) {
    assert.ok(glints.some((g) => Math.abs(s.at - g.at - 0.4) <= DT + 1e-9), `a slug at ${s.at} with no glint before it`);
  }
  assert.ok(glints.every((g) => g.pos instanceof Vector3));
});

test('an elite without a kit fires at its own role\'s interval: no elite quickening', () => {
  const shotsAt = (elite) => {
    const sim = arena();
    const p = sim.player.flight;
    const dart = sim.spawnEnemy('dart', p.position.clone().addScaledVector(forwardOf(p.quaternion, new Vector3()), 240));
    dart.elite = elite;
    return stamped(sim, 4).filter((ev) => ev.type === 'shot' && ev.id === dart.id).map((ev) => ev.at);
  };
  const plain = shotsAt(false);
  assert.ok(plain.length > 0);
  assert.deepEqual(shotsAt(true), plain);
  assert.ok(ROLE_STATS.dart.fireInterval > 0);
});
