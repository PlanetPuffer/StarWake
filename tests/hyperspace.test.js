// The hyperspace arrival (see docs/superpowers/specs/2026-11-25-hyperspace-arrival-design.md): bosses, kitted enemy
// elites and allies jump in over HYPERSPACE_TIME, holding their course, firing nothing and touched by nothing until
// they have arrived; ordinary enemies appear as before.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { HYPERSPACE_TIME, arriving } from '../src/sim/hyperspace.js';
import { targetable } from '../src/sim/ai.js';
import { createSim } from '../src/sim/world.js';
import { DT, arena, controls, run } from './simkit.js';
import { createBlips, radarBlips } from '../src/ui/radarmodel.js';
import { slideOffset } from '../src/render/arrival.js';

const ARRIVAL_STEPS = Math.round(HYPERSPACE_TIME / DT);
const typed = (events, type) => events.filter((e) => e.type === type);
const sector = (number, boss = 'dreadnought') => ({ number, boss, hull: null, score: 0, slot: 0 });

/** A player bolt at `ship` from just in front of it, overwhelming. */
function shoot(sim, ship) {
  const at = ship.flight.position, from = at.clone().add(new Vector3(0, ship.radius * 3 + 10, 0));
  sim.projectiles.spawn({ pos: from, vel: at.clone().sub(from).normalize().multiplyScalar(900), damage: 50, owner: 'player', life: 1, radius: 0.6 });
}

test('a boss jumps in over HYPERSPACE_TIME (0.8 s), its parts on its clock, and has arrived on the step that ends it', () => {
  assert.equal(HYPERSPACE_TIME, 0.8);
  const sim = arena();
  const boss = sim.spawnBoss(new Vector3(0, 0, -500), 'carrier');
  const start = sim.drainEvents();
  assert.equal(boss.arrival, HYPERSPACE_TIME);
  assert.ok(boss.parts.length > 0 && boss.parts.every((p) => p.arrival === HYPERSPACE_TIME));
  assert.deepEqual(typed(start, 'warpIn').map((e) => e.id), [boss.id]);
  const during = run(sim, (ARRIVAL_STEPS - 1) * DT, () => controls(sim));
  assert.ok(arriving(boss) && boss.parts.every(arriving));
  assert.equal(typed(during, 'arrived').length, 0);
  const end = run(sim, DT, () => controls(sim));
  assert.equal(boss.arrival, 0);
  assert.ok(boss.parts.every((p) => !arriving(p)));
  assert.deepEqual(typed(end, 'arrived').map((e) => e.id), [boss.id]);
});

test('an arriving ship cannot be targeted, struck or hurt; once arrived it can', () => {
  const sim = arena();
  const boss = sim.spawnBoss(new Vector3(0, 0, -400), 'dreadnought');
  const part = boss.parts[0];
  assert.equal(targetable(boss), false);
  assert.equal(targetable(part), false);
  const hull = boss.dmg.hull + boss.dmg.shield;
  const ids = new Set([boss.id, ...boss.parts.map((p) => p.id)]);
  const hits = [];
  for (let i = 0; i < ARRIVAL_STEPS - 1; i++) {
    shoot(sim, boss);
    sim.step(DT, controls(sim));
    hits.push(...typed(sim.drainEvents(), 'hit').filter((e) => ids.has(e.targetId)));
  }
  assert.equal(hits.length, 0);
  assert.equal(boss.dmg.hull + boss.dmg.shield, hull);
  run(sim, DT * 2, () => controls(sim));
  assert.equal(targetable(boss), true);
  const after = [];
  for (let i = 0; i < 30; i++) {
    shoot(sim, boss);
    sim.step(DT, controls(sim));
    after.push(...typed(sim.drainEvents(), 'hit').filter((e) => ids.has(e.targetId)));
  }
  assert.ok(after.length > 0, 'shots land once it has arrived');
});

test('an arriving wingman fires nothing and is hurt by nothing; once arrived it fights', () => {
  const sim = arena();
  const dart = sim.spawnEnemy('dart', new Vector3(0, 0, -120));
  dart.dmg.hull = dart.dmg.hullMax = 1e6;
  const [w] = sim.callWing({ elite: false });
  assert.ok(arriving(w));
  const hull = w.dmg.hull + w.dmg.shield;
  const during = run(sim, (ARRIVAL_STEPS - 1) * DT, () => controls(sim));
  assert.equal(typed(during, 'shot').filter((e) => e.id === w.id).length, 0);
  assert.equal(w.dmg.hull + w.dmg.shield, hull);
  const after = run(sim, 10, () => controls(sim));
  assert.ok(typed(after, 'shot').some((e) => sim.wing.some((x) => x.id === e.id)), 'the wing fires once arrived');
});

test('an arriving elite deals nothing: no shot, no kit secondary, no lock', () => {
  const sim = arena();
  const e = sim.spawnEnemy('gunboat', new Vector3(0, 0, -150));
  sim.makeElite(e);
  sim.armKit(e, { primary: 'pulse', secondaries: ['seeker'], module: 'repair', shield: null, level: 1 });
  sim.warpIn(e);
  const during = run(sim, (ARRIVAL_STEPS - 1) * DT, () => controls(sim));
  assert.equal(during.filter((ev) => ev.id === e.id && ['shot', 'missile', 'lock', 'lockWarn', 'glint'].includes(ev.type)).length, 0);
  assert.equal(sim.player.dmg.hull, sim.player.dmg.hullMax);
  assert.ok(arriving(e));
  const after = run(sim, 8, () => controls(sim));
  assert.ok(after.some((ev) => ev.id === e.id && ev.type === 'shot'), 'it fires once arrived');
});

test('the allies jump in: a beacon\'s wing, an elite wingman and a distress call\'s freighter', () => {
  const sim = arena();
  const wing = sim.callWing({ elite: false });
  assert.ok(wing.length > 0 && wing.every(arriving));
  const space = createSim({ seed: 4, environment: 'belt', sector: sector(3) });
  space.invincible = true;
  const [elite] = space.callWing({ elite: true });
  assert.ok(elite.kit && arriving(elite));
  const freighter = space.callDistress();
  assert.ok(arriving(freighter));
  const ev = space.drainEvents();
  assert.ok([elite.id, freighter.id].every((id) => typed(ev, 'warpIn').some((e) => e.id === id)));
});

test('the director\'s kitted elites jump in; their plain mates and ordinary enemies do not', () => {
  const sim = createSim({ seed: 7, environment: 'belt', sector: sector(8) });
  sim.invincible = true;
  let kitted = null, plain = 0;
  for (let i = 0; i < 60 * 120 && !kitted; i++) {
    sim.step(DT, controls(sim));
    for (const ev of sim.drainEvents()) {
      if (ev.type !== 'spawn' || !sim.enemies.includes(ev.ship)) continue;
      if (ev.ship.kit) kitted = ev.ship;
      else {
        plain++;
        assert.equal(arriving(ev.ship), false, `${ev.ship.role} appears as before`);
      }
    }
    if (i % 600 === 599 && !kitted) sim.killAllEnemies();
  }
  assert.ok(kitted, 'a kitted elite came');
  assert.ok(arriving(kitted));
  assert.ok(plain > 0);
  const lone = sim.spawnEnemy('dart', new Vector3(0, 0, -300));
  assert.equal(arriving(lone), false);
});

test('the arrival is deterministic: two sims of one seed jump the same ships in at the same steps', () => {
  const trace = () => {
    const sim = createSim({ seed: 9, environment: 'belt', sector: sector(8) });
    sim.invincible = true;
    return run(sim, 40, () => controls(sim)).filter((e) => e.type === 'warpIn' || e.type === 'arrived').map((e) => `${e.type}:${e.id}`);
  };
  assert.deepEqual(trace(), trace());
});

test('an arriving boss and wing show on the radar from the start of their arrival', () => {
  const sim = arena();
  const boss = sim.spawnBoss(new Vector3(0, 0, -500), 'carrier');
  const wing = sim.callWing({ elite: false });
  assert.ok(arriving(boss) && wing.every(arriving));
  const out = createBlips();
  const n = radarBlips(sim, sim.player.flight, [], out);
  const shown = out.slice(0, n);
  assert.equal(shown[0].shape, 'diamond', 'the boss is on the disc');
  assert.ok(shown.length >= 1 + wing.length, 'and its wing');
});

test('drawn, an arriving ship slides in from 24 radii and 60 behind its spot, braking into it', () => {
  assert.equal(slideOffset(HYPERSPACE_TIME, 5), 24 * 5 + 60);
  assert.equal(slideOffset(0, 5), 0);
  const steps = Array.from({ length: 9 }, (_, k) => slideOffset((HYPERSPACE_TIME * (8 - k)) / 8, 5));
  assert.ok(steps.every((d, k) => k === 0 || d < steps[k - 1]), 'always closing');
  assert.ok(steps[3] < 0.25 * steps[0], 'most of the way in the first third, then braking');
});
