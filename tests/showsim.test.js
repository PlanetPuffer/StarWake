// The sim's seams for the encounters show (see docs/superpowers/specs/2026-11-24-encounters-show-design.md): a hull
// floor, a bare field, a structure placed on its own, and a look for groups and bosses. Each is off by default.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { applyDamage, createDamageable } from '../src/sim/damage.js';
import { ELITE_HULL, createSim, rockHp } from '../src/sim/world.js';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { planSideShip } from '../src/gen/sidekits.js';
import { ROGUE_RINGS } from '../src/sim/sides.js';
import { bossParts } from '../src/sim/bossparts.js';
import { STRUCTURES } from '../src/gen/sites.js';
import { DT, controls, landed, run } from './simkit.js';

// ---- The hull floor ----

test('a floored hull never goes under its floor, and the hit that would kill it does not', () => {
  const d = createDamageable({ hull: 100, shield: 20, floor: 0.25 });
  const r = applyDamage(d, 1e6);
  assert.equal(d.hull, 25);
  assert.equal(r.destroyed, false);
  assert.equal(d.dead, false);
  assert.equal(r.hullDamage, 75);
  assert.equal(applyDamage(d, Infinity).hullDamage, 0, 'nothing more comes off it at the floor');
  assert.equal(d.hull, 25);
});

test('with no floor, a hull dies as before', () => {
  const d = createDamageable({ hull: 100 });
  assert.equal(d.floor, 0);
  assert.equal(applyDamage(d, 1e6).destroyed, true);
  assert.equal(d.dead, true);
});

test('a floored ship lives through a crash into the ground that would destroy it', () => {
  const crash = (floor) => {
    const sim = createSim({ seed: 3, surface: { biome: 'rocky' } });
    const f = sim.player.flight, ground = sim.terrain.surfaceAt(f.position.x, f.position.z);
    sim.player.dmg.floor = floor;
    f.position.y = ground + 1;
    f.velocity.set(0, -200, 0);
    return run(sim, DT * 3, () => controls(sim)).concat({ hull: sim.player.dmg.hull / sim.player.dmg.hullMax, alive: sim.player.alive });
  };
  assert.ok(crash(0).some((e) => e.type === 'playerDestroyed'), 'the crash kills an unfloored ship');
  const floored = crash(0.25);
  assert.ok(!floored.some((e) => e.type === 'playerDestroyed'));
  assert.ok(floored.at(-1).alive);
  assert.ok(Math.abs(floored.at(-1).hull - 0.25) < 1e-9);
});

/** A carrier ahead of the player in a quiet sim. */
function carrier(seed = 4) {
  const sim = createSim({ seed, environment: 'belt' });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  return { sim, boss: landed(sim.spawnBoss(new Vector3(0, 0, -600), 'carrier')) };
}

test("a guard's tear never takes a floored boss under its floor", () => {
  const { sim, boss } = carrier();
  boss.dmg.floor = 0.67;
  boss.dmg.hull = 0.68 * boss.dmg.hullMax;
  const guard = boss.parts.find((p) => p.role === 'deckgun' && p.mount.up.y > 0);
  guard.dmg.shield = 0;
  guard.dmg.hull = 1;
  sim.projectiles.spawn({ pos: guard.flight.position.clone().add(new Vector3(0, 40, 0)), vel: new Vector3(0, -600, 0), damage: 1e3, owner: 'player', life: 1, radius: 0.6 });
  run(sim, 0.2, () => controls(sim));
  assert.equal(guard.alive, false, 'the guard blew');
  assert.ok(boss.alive);
  assert.ok(Math.abs(boss.dmg.hull / boss.dmg.hullMax - 0.67) < 1e-9, `hull at ${boss.dmg.hull / boss.dmg.hullMax}`);
  assert.equal(boss.phase, 1);
});

test("a boss's phase can be made to follow its hull, as after a hit, shedding what the phase sheds", () => {
  const { sim, boss } = carrier();
  boss.dmg.hull = 0.3 * boss.dmg.hullMax;
  sim.updateBossPhase();
  assert.equal(boss.phase, 3);
  assert.ok(sim.drainEvents().some((e) => e.type === 'bossPhase' && e.phase === 3));
  const ov = createSim({ seed: 2, environment: 'belt' });
  const ovarch = ov.spawnBoss(new Vector3(0, 0, -600), 'ovarch');
  assert.ok(ovarch.parts.some((p) => p.role === 'plate' && p.alive));
  ovarch.dmg.hull = 0.3 * ovarch.dmg.hullMax;
  ov.updateBossPhase();
  assert.equal(ovarch.phase, 3);
  assert.ok(ovarch.parts.filter((p) => p.role === 'plate').every((p) => !p.alive), 'phase 3 sheds its plates');
});

// ---- A look for groups and bosses ----

test('a group given a look is built in it: a dart pack shares it', () => {
  const sim = createSim({ seed: 9, environment: 'belt', bare: {} }); // the show's: a rogue's raiders
  const look = 12345;
  const pack = sim.spawnGroup('dart', new Vector3(0, 0, -200), Infinity, undefined, look);
  assert.equal(pack.length, 3);
  for (const e of pack) {
    assert.equal(e.look, look);
    assert.deepEqual(e.plan, planSideShip(createRng(look), 'dart', 'rogue', { bounty: ROGUE_RINGS.plain }));
  }
  const fins = sim.spawnGroup('needlefin', new Vector3(0, 0, -300), Infinity, undefined, 777);
  assert.ok(fins.length > 0 && fins.every((e) => e.look === 777));
});

test("a group without a look draws its own from the sim's stream, as before", () => {
  const a = createSim({ seed: 9, environment: 'belt' }), b = createSim({ seed: 9, environment: 'belt' });
  const look = createRng(9).fork('sim').int(0, 0xffffffff); // the stream's first draw
  const [lead] = a.spawnGroup('dart', new Vector3(0, 0, -200));
  assert.equal(lead.look, look);
  assert.equal(b.spawnGroup('dart', new Vector3(0, 0, -200), 0, undefined).length, 0);
  assert.equal(b.spawnGroup('dart', new Vector3(0, 0, -200))[0].look, look, 'a refused group draws nothing');
});

test('a boss given a look is built in it, its parts from it', () => {
  const sim = createSim({ seed: 9, environment: 'belt' });
  const look = 4242;
  const boss = sim.spawnBoss(new Vector3(0, 0, -600), 'maelstrom', look);
  assert.equal(boss.look, look);
  const want = bossParts(planShip(createRng(look), 'maelstrom'), look);
  assert.deepEqual(boss.parts.map((p) => p.plan.design), want.map((p) => p.plan.design));
  const plain = createSim({ seed: 9, environment: 'belt' }).spawnBoss(new Vector3(0, 0, -600), 'maelstrom');
  assert.equal(plain.look, createRng(9).fork('sim').int(0, 0xffffffff), 'without one, the first draw of the stream');
});

// ---- A bare field ----

test('a bare field in space holds only its rocks: no hulks, bodies or derelicts of its own', () => {
  const sim = createSim({
    seed: 5, environment: 'belt',
    bare: { rocks: [{ pos: [0, 0, -120], radius: 20 }, { pos: [40, 0, -90], radius: 6, satellite: 'dish' }] },
  });
  assert.equal(sim.asteroids.length, 2);
  const [rock, dish] = sim.asteroids;
  assert.deepEqual(rock.pos.toArray(), [0, 0, -120]);
  assert.equal(rock.satellite, null);
  assert.equal(rock.hp, rockHp(20));
  assert.equal(dish.satellite, 'dish');
  assert.equal(sim.hulks.length, 0);
  assert.equal(sim.bodies.length, 0);
  run(sim, 1, () => controls(sim)); // no star to burn in
  assert.ok(sim.player.alive);
  assert.equal(createSim({ seed: 5, environment: 'belt', bare: {} }).asteroids.length, 0);
});

test('a bare surface has no props, hazards or landmark, and its centre is level', () => {
  const sim = createSim({ seed: 5, surface: { biome: 'rocky' }, bare: {} });
  assert.equal(sim.props.length, 0);
  assert.equal(sim.hazards, null);
  assert.equal(sim.landmark, null);
  const h = sim.terrain.heightAt(0, 0);
  for (const [x, z] of [[60, 0], [0, -80], [-50, 50]]) assert.ok(Math.abs(sim.terrain.heightAt(x, z) - h) < 1e-9);
  const wild = createSim({ seed: 5, surface: { biome: 'rocky' } });
  assert.ok(wild.props.length > 0 && wild.landmark, 'an unbare surface keeps them');
  run(sim, 1, () => controls(sim));
});

// ---- A structure placed on its own ----

test('a structure placed on its own stands on a site of its own, its pad round it', () => {
  const sim = createSim({ seed: 5, surface: { biome: 'rocky' }, bare: {} });
  const mast = sim.placeStructure('mast', 0, 0, 0.5);
  assert.equal(sim.structures.length, 1);
  assert.equal(sim.sites.length, 1);
  assert.equal(mast.site, 0);
  assert.equal(mast.hp, STRUCTURES.mast.hp);
  assert.equal(mast.y, sim.terrain.surfaceAt(0, 0));
  const [site] = sim.sites;
  assert.deepEqual([site.x, site.z, site.pads[0].level], [0, 0, mast.y]);
  assert.deepEqual([site.kind, site.nest], ['camp', false]);
  assert.equal(sim.placeStructure('pod', 800, 800, 0).site, 1, 'off its pad, a new site');
  assert.deepEqual([sim.sites[1].kind, sim.sites[1].nest], ['camp', true]);
});

test('a row placed on one pad shares its site, and goes up in its chain', () => {
  const sim = createSim({ seed: 5, surface: { biome: 'rocky' }, bare: {} });
  sim.invincible = true;
  const row = [-12, 0, 12].map((x) => sim.placeStructure('tank', x, 0, 0));
  assert.deepEqual(row.map((s) => s.site), [0, 0, 0]);
  assert.equal(sim.sites.length, 1);
  const top = new Vector3(-12, row[0].y + 4, 0);
  sim.projectiles.spawn({ pos: top.clone().add(new Vector3(0, 30, 0)), vel: new Vector3(0, -600, 0), damage: 1e3, owner: 'player', life: 1, radius: 0.6 });
  const ev = run(sim, 0.3, () => controls(sim));
  assert.equal(ev.filter((e) => e.type === 'structureDown').length, 3);
});

test("a structure's floor holds its hp", () => {
  const sim = createSim({ seed: 5, surface: { biome: 'rocky' }, bare: {} });
  sim.invincible = true;
  const silo = sim.placeStructure('silo', 0, 0, 0);
  assert.equal(silo.floor, 0);
  silo.floor = 0.25;
  sim.projectiles.spawn({ pos: new Vector3(0, silo.y + 60, 0), vel: new Vector3(0, -600, 0), damage: 1e4, owner: 'player', life: 1, radius: 0.6 });
  const ev = run(sim, 0.3, () => controls(sim));
  assert.ok(silo.alive);
  assert.equal(silo.hp, 0.25 * silo.hpMax);
  assert.ok(!ev.some((e) => e.type === 'structureDown'));
});

test('a structure off a surface is refused', () => {
  assert.equal(createSim({ seed: 5, environment: 'belt' }).placeStructure('mast', 0, 0, 0), null);
});

test('a group can face a given heading', () => {
  const sim = createSim({ seed: 9, environment: 'belt' });
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 1);
  const [e] = sim.spawnGroup('strafer', new Vector3(0, 0, -200), Infinity, q, 99);
  assert.ok(e.flight.quaternion.angleTo(q) < 1e-9);
});

test('a ship made elite is made one as the director makes a lone elite: twice its hull and shield', () => {
  const sim = createSim({ seed: 9, environment: 'belt' });
  const [e] = sim.spawnGroup('gunboat', new Vector3(0, 0, -200), Infinity, undefined, 5);
  const { hullMax, shieldMax } = e.dmg;
  sim.makeElite(e);
  assert.equal(e.elite, true);
  assert.equal(e.dmg.hullMax, hullMax * ELITE_HULL);
  assert.equal(e.dmg.shieldMax, shieldMax * ELITE_HULL);
  assert.equal(e.dmg.hull, e.dmg.hullMax);
});
