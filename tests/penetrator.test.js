// The penetration missile (spec docs/superpowers/specs/2026-11-20-flares-and-penetration-design.md): a seeker-like
// lock-on whose light kinetic hit breaches what it hits.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { applyBreach, breachFactor } from '../src/sim/breach.js';
import { createSim } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DT, arena, controls, high, inRun, placeAhead, run, settle, shoot, topOf, landed } from './simkit.js';

const armed = (level = 1) => arena({ secondaries: [{ id: 'penetrator', level }, null, null] });

/** A `role` parked `ahead` of the player, stunned, with no shield and a deep hull. */
function parked(sim, role, ahead = 250) {
  const e = placeAhead(sim, sim.spawnEnemy(role, new Vector3(0, 0, -ahead)), ahead);
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  e.stun = 1e3;
  return e;
}
const keep = (sim, e, ahead) => { placeAhead(sim, e, ahead); e.stun = 1e3; };
const aimAt = (sim, e) => e.flight.position.clone().sub(sim.player.flight.position).normalize();
const breaches = (ev) => ev.filter((e) => e.type === 'breach');

/** Lock onto parked `e` and fire: the events of the lock and release, then of the flight. */
function fireAt(sim, e, ahead = 250) {
  const lock = run(sim, 0.95, () => (keep(sim, e, ahead), controls(sim, { secondary: true, aimDir: aimAt(sim, e) })));
  const release = run(sim, DT, () => (keep(sim, e, ahead), controls(sim, { aimDir: aimAt(sim, e) })));
  const flight = run(sim, 4, () => (keep(sim, e, ahead), controls(sim, { aimDir: aimAt(sim, e) })));
  return { lock, release, flight };
}

/** A player penetration missile of `level` dropped onto `at` from 30 above. */
function dropOn(sim, at, level = 1) {
  const st = { 1: [20, 1.4, 10], 5: [35, 1.6, 14] }[level];
  sim.ordnance.spawn({
    kind: 'missile', pos: at.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -200, 0), damage: st[0], life: 1, owner: 'player',
    damageKind: 'kinetic', breachFactor: st[1], breachTime: st[2],
  });
}

test('it locks and fires one kinetic missile as the seeker does', () => {
  const sim = armed();
  const e = parked(sim, 'gunboat');
  const { lock, release } = fireAt(sim, e);
  assert.ok(lock.some((v) => v.type === 'lock' && v.targetId === e.id), 'no lock');
  assert.deepEqual(release.filter((v) => v.type === 'missile').map((v) => v.count), [1]);
});

test('its hit deals kinetic damage by the table, unboosted by the breach it makes', () => {
  const sim = armed();
  const e = parked(sim, 'gunboat');
  const { flight } = fireAt(sim, e);
  assert.equal(e.dmg.hullMax - e.dmg.hull, 20 * 1.25, 'kinetic on armour, and only once');
  assert.equal(breachFactor(e.breach), 1.4);
  assert.equal(e.breach.left, Infinity, 'a gunboat is small: breached for good');
  assert.deepEqual(breaches(flight).map((v) => [v.targetId, v.big]), [[e.id, false]]);
});

test('a level-5 missile breaches at its level, and a big target for its breach time', () => {
  const sim = arena({ secondaries: [{ id: 'penetrator', level: 5 }, null, null] });
  const e = parked(sim, 'gunboat');
  fireAt(sim, e);
  assert.equal(breachFactor(e.breach), 1.6);
  const ground = inRun('rocky', 6, 1);
  ground.invincible = true;
  const g = ground.enemies.find((x) => x.role === 'generator');
  dropOn(ground, g.flight.position.clone().add(new Vector3(0, g.radius, 0)), 5);
  const ev = settle(ground, 20, high(ground));
  assert.deepEqual(breaches(ev).map((v) => [v.targetId, v.big]), [[g.id, true]]);
  assert.equal(breachFactor(g.breach), 1.6);
  assert.ok(g.breach.left > 13.5 && g.breach.left <= 14, `left ${g.breach.left}`);
});

test('a hit on a big target that is breached, or shrugging one off, breaches nothing', () => {
  const ground = inRun('rocky', 6, 1);
  ground.invincible = true;
  const g = ground.enemies.find((x) => x.role === 'generator');
  const top = g.flight.position.clone().add(new Vector3(0, g.radius, 0));
  applyBreach(g.breach, 1.4, 10, true);
  dropOn(ground, top);
  assert.equal(breaches(settle(ground, 20, high(ground))).length, 0, 'breached while breached');
  assert.equal(g.breach.factor, 1.4);
  Object.assign(g.breach, { factor: 1, left: 0, shrug: 5, lasted: 10 });
  dropOn(ground, top);
  assert.equal(breaches(settle(ground, 20, high(ground))).length, 0, 'breached while shrugging');
  assert.equal(breachFactor(g.breach), 1);
});

test("a segment's hit breaches the leviathan's head", () => {
  const sim = arena();
  const boss = landed(sim.spawnBoss(new Vector3(0, 0, -300), 'leviathan'));
  boss.ai.timer = Infinity;
  const coils = boss.parts.filter((p) => p.role === 'coil');
  const tail = coils[11].flight.position, dir = tail.clone().sub(coils[10].flight.position).normalize();
  sim.ordnance.spawn({
    kind: 'missile', pos: tail.clone().addScaledVector(dir, 40), vel: dir.clone().multiplyScalar(-200), damage: 20, life: 1, owner: 'player',
    damageKind: 'kinetic', breachFactor: 1.4, breachTime: 10,
  });
  const ev = run(sim, 0.4, () => controls(sim));
  assert.deepEqual(breaches(ev).map((v) => v.targetId), [boss.id]);
  assert.equal(breachFactor(boss.breach), 1.4);
  for (const c of coils) assert.equal(breachFactor(c.breach), 1, 'a segment breached');
});

test('it breaches a breakable structure it hits: a mast for good, a silo for its time', () => {
  const sim = inRun('rocky', 6, 1);
  sim.invincible = true;
  const mast = sim.structures.find((s) => s.kind === 'mast'), silo = sim.structures.find((s) => s.kind === 'silo');
  dropOn(sim, topOf(mast));
  dropOn(sim, topOf(silo));
  const ev = settle(sim, 20, high(sim));
  assert.deepEqual(breaches(ev).map((v) => [v.targetId, v.big]).sort(), [[null, false], [null, true]]);
  assert.equal(mast.breach.left, Infinity);
  assert.equal(breachFactor(mast.breach), 1.4);
  assert.ok(silo.breach.left > 9.5 && silo.breach.left <= 10);
});

test('a hit that kills breaches nothing', () => {
  const sim = armed();
  const e = parked(sim, 'gunboat');
  e.dmg.hull = 5;
  const { flight } = fireAt(sim, e);
  assert.equal(e.alive, false);
  assert.equal(breaches(flight).length, 0);
});

test('cover, rocks and a fallen structure are not breached', () => {
  const sim = inRun('rocky', 6, 1);
  sim.invincible = true;
  const wall = sim.structures.find((s) => s.kind === 'wall' || s.kind === 'bunker');
  const tank = sim.structures.find((s) => s.kind === 'tank');
  shoot(sim, topOf(tank).add(new Vector3(0, 40, 0)), topOf(tank), { damage: 100, hold: high(sim) });
  assert.equal(tank.alive, false, 'the tank stood');
  dropOn(sim, topOf(wall));
  dropOn(sim, topOf(tank));
  assert.equal(breaches(settle(sim, 20, high(sim))).length, 0);
  assert.equal(breachFactor(wall.breach), 1);
  assert.equal(breachFactor(tank.breach), 1);

  const belt = createSim({ seed: 5, environment: 'belt', tuning: TUNING_DEFAULTS });
  belt.invincible = true;
  const rock = belt.asteroids.find((a) => a.alive && a.radius > 6);
  belt.ordnance.spawn({
    kind: 'missile', pos: rock.pos.clone().add(new Vector3(0, rock.radius + 30, 0)), vel: new Vector3(0, -200, 0), damage: 20, life: 1,
    owner: 'player', damageKind: 'kinetic', breachFactor: 1.4, breachTime: 10,
  });
  const ev = run(belt, 0.3, () => controls(belt));
  assert.ok(ev.some((v) => v.type === 'ordnanceHit'), 'the missile missed the rock');
  assert.equal(breaches(ev).length, 0);
});
