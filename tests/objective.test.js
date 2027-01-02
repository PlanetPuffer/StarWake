import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { planSites } from '../src/gen/sites.js';
import { WILDS, createTerrain, planSurface } from '../src/gen/terrain.js';
import { createSim, EVENT_TYPES, SURFACE_BONUS } from '../src/sim/world.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { DT, controls, run } from './simkit.js';

const surfaceRun = (biome, n, seed = 1, environment = 'belt') =>
  createSim({ seed, environment, surface: { biome }, sector: { number: n, boss: 'carrier', hull: null, score: 0, slot: 0 } });
const targetsOf = (sim) => sim.enemies.filter((e) => e.alive && e.objective); // the required ones
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('a wild surface in a run has 4 to 6 ground targets by sector, on dry, level ground away from the start (a city: domes.test.js)', () => {
  const n = new Vector3();
  for (const biome of WILDS) for (const seed of [1, 2, 3]) for (const [sector, count] of [[1, 4], [3, 4], [4, 5], [6, 5], [7, 6], [12, 6]]) {
    const sim = surfaceRun(biome, sector, seed);
    const targets = targetsOf(sim), where = `${biome} seed ${seed} sector ${sector}`;
    assert.equal(targets.length, count, where);
    assert.deepEqual(sim.objective, { total: count, left: count, done: false, escaped: 0, bonus: 0, deduction: 0 }, where);
    for (const [i, t] of targets.entries()) {
      const p = t.flight.position, ground = sim.terrain.surfaceAt(p.x, p.z);
      assert.equal(sim.terrain.liquidAt(p.x, p.z), null, `${where}: a target in the liquid`);
      assert.ok(sim.terrain.normalAt(p.x, p.z, n).y >= 0.85, `${where}: a target on a slope`);
      for (let r = 4; r <= 16; r += 4) for (let k = 0; k < 16; k++) { // its footprint: dry, and no drop or wall under it
        const x = p.x + Math.cos((k / 16) * Math.PI * 2) * r, z = p.z + Math.sin((k / 16) * Math.PI * 2) * r;
        assert.equal(sim.terrain.liquidAt(x, z), null, `${where}: liquid under a target's edge`);
        assert.ok(Math.abs(sim.terrain.surfaceAt(x, z) - ground) <= 10, `${where}: the ground ${(sim.terrain.surfaceAt(x, z) - ground).toFixed(1)} off under a target's edge`);
      }
      const foot = p.clone().addScaledVector(t.up, -t.plan.foot); // its foot, back down along its up
      const sunk = sim.terrain.surfaceAt(foot.x, foot.z) - foot.y;
      assert.ok(sunk >= 0 && sunk <= 0.5, `${where}: its foot ${sunk.toFixed(2)} into the ground`);
      assert.ok(Math.hypot(p.x, p.z) <= 1500, `${where}: too far out`);
      assert.ok(flat(p, sim.startPoint) >= 500, `${where}: too near the start`);
      for (const u of targets.slice(i + 1)) assert.ok(flat(p, u.flight.position) >= 40 - 1e-9, `${where}: two targets ${flat(p, u.flight.position).toFixed(0)} apart`);
    }
  }
});

test('no layout stands a target nearer the start than 500, whatever room its pad would leave', () => {
  const roles = ['generator', 'flak', 'hive', 'battery', 'generator'];
  for (const [biome, seed] of [['lava', 1], ['lava', 24], ['ice', 17], ['desert', 11], ['desert', 39], ['ocean', 20], ['ocean', 32]]) {
    const sites = planSites(createTerrain(planSurface(seed, biome)), seed, { roles, sector: 6, start: { x: 0, z: 0 } });
    assert.equal(sites.flatMap((s) => s.targets).length, roles.length, `${biome} seed ${seed}`);
    for (const s of sites) for (const t of s.targets) assert.ok(Math.hypot(t.x, t.z) >= 500, `${biome} seed ${seed}: a ${s.kind}'s target ${Math.hypot(t.x, t.z).toFixed(0)} from the start`);
  }
});

test('the targets mix generators and flak guns, with a hive only where the sector has creatures, and a missile battery from sector 3', () => {
  const roles = (sim) => new Set(targetsOf(sim).map((t) => t.role));
  assert.deepEqual(roles(surfaceRun('rocky', 1, 1, 'nebula')), new Set(['generator', 'flak']), 'no creatures in sector 1');
  assert.deepEqual(roles(surfaceRun('rocky', 4, 1, 'nebula')), new Set(['generator', 'flak', 'hive', 'battery']));
  const fields = ['belt', 'nebula', 'wrecks', 'ringed', 'corona'];
  for (const environment of fields) assert.ok(roles(surfaceRun('ice', 4, 2, environment)).has('hive'), environment);
});

test('where the mix has mimics, one or two lie dormant on the ground', () => {
  for (const seed of [1, 2, 3, 4]) {
    const sim = surfaceRun('desert', 4, seed, 'belt');
    const mimics = sim.enemies.filter((e) => e.role === 'mimic');
    assert.ok(mimics.length >= 1 && mimics.length <= 2, `seed ${seed}: ${mimics.length} mimics`);
    for (const m of mimics) {
      const p = m.flight.position, ground = sim.terrain.surfaceAt(p.x, p.z);
      assert.ok(m.hidden, 'a mimic shows itself');
      assert.equal(sim.terrain.liquidAt(p.x, p.z), null);
      assert.ok(p.y > ground && p.y < ground + m.radius, `${(p.y - ground).toFixed(1)} over the ground`);
      assert.ok(flat(p, sim.startPoint) >= 500);
    }
  }
  assert.equal(surfaceRun('desert', 4, 1, 'nebula').enemies.filter((e) => e.role === 'mimic').length, 0);
});

test('each target down is counted; the last pays the surface bonus once, even when two go at once', () => {
  assert.equal(SURFACE_BONUS, 400);
  assert.ok(EVENT_TYPES.includes('targetDown') && EVENT_TYPES.includes('objectiveDone'));
  const sim = surfaceRun('ice', 4, 1, 'nebula');
  sim.invincible = true;
  const targets = targetsOf(sim), total = targets.length;
  for (const d of sim.domes) Object.assign(d, { up: false, lost: true }); // a shield network's dome dropped, its relays let stand
  const events = [];
  for (const t of targets.slice(0, total - 2)) {
    t.dmg.shield = 0;
    t.dmg.hull = 1;
    const above = t.flight.position.clone().add(new Vector3(0, 40, 0));
    sim.player.flight.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
    for (let i = 0; i < 60 && t.alive; i++) {
      sim.player.flight.position.copy(above);
      sim.player.flight.velocity.set(0, 0, 0);
      sim.step(DT, controls(sim, { aimDir: new Vector3(0, -1, 0), fire: true }));
      events.push(...sim.drainEvents());
    }
    assert.equal(t.alive, false);
  }
  const downs = events.filter((e) => e.type === 'targetDown');
  assert.deepEqual(downs.map((e) => [e.left, e.total, e.role]), targets.slice(0, total - 2).map((t, i) => [total - 1 - i, total, t.role]));
  assert.equal(sim.objective.left, 2);
  const before = sim.score;
  sim.killAllEnemies(); // the last two in one blast
  const last = [...sim.drainEvents(), ...run(sim, 1, () => controls(sim))];
  assert.equal(last.filter((e) => e.type === 'targetDown').length, 2);
  const done = last.filter((e) => e.type === 'objectiveDone');
  assert.equal(done.length, 1);
  assert.equal(done[0].bonus, SURFACE_BONUS * 4);
  assert.equal(sim.score, before + SURFACE_BONUS * 4);
  assert.deepEqual(sim.objective, { total, left: 0, done: true, escaped: 0, bonus: SURFACE_BONUS * 4, deduction: 0 });
});

test('a surface outside a run has no targets, and space has no objective', () => {
  const sandbox = createSim({ seed: 1, surface: { biome: 'rocky' } });
  assert.equal(sandbox.objective, null);
  assert.equal(targetsOf(sandbox).length, 0);
  const space = createSim({ seed: 1, sector: { number: 4, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  assert.equal(space.objective, null);
});

/** Shoot `t` down from straight above it, its shield gone and one hull point left; the events of the attack. */
function shootDown(sim, t) {
  t.dmg.shield = 0;
  t.dmg.hull = 1;
  const events = [], above = t.flight.position.clone().add(new Vector3(0, 40, 0));
  sim.player.flight.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  for (let i = 0; i < 60 && t.alive; i++) {
    sim.player.flight.position.copy(above);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { aimDir: new Vector3(0, -1, 0), fire: true }));
    events.push(...sim.drainEvents());
  }
  return events;
}

test('a grounded enemy that is not an objective target leaves the objective alone', () => {
  const sim = surfaceRun('desert', 5, 2);
  sim.invincible = true;
  const required = sim.enemies.filter((e) => e.objective);
  assert.ok(required.length >= 4 && required.every((e) => e.grounded));
  const t = required[0], spot = t.flight.position.clone().add(new Vector3(60, 0, 0));
  const flak = sim.spawnGround('flak', spot.x, spot.z, 7, { objective: false });
  assert.equal(flak.objective, false);
  assert.equal(flak.grounded, true);
  const left = sim.objective.left, score = sim.score;
  const events = shootDown(sim, flak);
  assert.equal(flak.alive, false);
  assert.equal(sim.objective.left, left, 'an optional flak counted for the objective');
  assert.ok(events.some((e) => e.type === 'kill' && e.role === 'flak') && sim.score > score, 'the optional flak did not pay');
  const flak2 = sim.spawnGround('flak', spot.x, spot.z + 60, 8, { objective: false });
  for (const d of sim.domes) Object.assign(d, { up: false, lost: true }); // a shield network's dome dropped, its relays let stand
  for (const e of required) if (e.alive) shootDown(sim, e);
  assert.ok(flak2.alive);
  assert.equal(sim.objective.done, true, 'the objective waits on an optional flak');
});

test('a city has nothing alive: no hive or mimic on its ground, and no creature among the groups that come', () => {
  const creature = (role) => ROLE_STATS[role].creature === true;
  for (const seed of [1, 2, 3, 4, 5]) {
    for (const environment of ['nebula', 'belt']) { // a nebula's mix is mostly creatures; a belt's has mimics
      const sim = surfaceRun('city', 8, seed, environment);
      assert.ok(!sim.enemies.some((e) => e.role === 'hive' || e.role === 'mimic'), `seed ${seed} ${environment}: life on a city's ground`);
      run(sim, 60, () => { sim.invincible = true; return controls(sim); });
      for (const e of sim.enemies) assert.ok(!creature(e.role), `seed ${seed} ${environment}: a ${e.role} came to a city`);
    }
  }
  assert.ok(surfaceRun('ice', 8, 1, 'nebula').enemies.some((e) => e.role === 'hive'), 'the wilds still have hives');
});
