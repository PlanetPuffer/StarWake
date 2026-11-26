// The arena's size is the sector's (see the fleet battles design, PR 1): 1,600 by default, 2,600 for a battle, read
// from the plan by the generator and the sim alike.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { planSector, ENVIRONMENTS, ARENA_RADIUS, BATTLE_ARENA_RADIUS, FIELD_RADIUS } from '../src/gen/scene.js';
import { len } from '../src/gen/geom.js';
import { createSim } from '../src/sim/world.js';
import { createRun, restartSector, advanceRun, routeCards, sectorOptions } from '../src/sim/run.js';
import { controls, DT } from './simkit.js';

test('the arena is 1,600 by default and 2,600 for a battle', () => {
  assert.equal(ARENA_RADIUS, 1600);
  assert.equal(BATTLE_ARENA_RADIUS, 2600);
  const plan = planSector(7);
  assert.equal(plan.arena, ARENA_RADIUS);
  assert.deepEqual(planSector(7, null, { arena: ARENA_RADIUS }), plan);
});

test('a large sector keeps the same field, thinned: the same counts spread over a field scaled with the arena', () => {
  const field = (FIELD_RADIUS * BATTLE_ARENA_RADIUS) / ARENA_RADIUS;
  for (const env of ENVIRONMENTS) for (let seed = 1; seed <= 12; seed++) {
    const where = `${env} seed ${seed}`;
    const normal = planSector(seed, env), large = planSector(seed, env, { arena: BATTLE_ARENA_RADIUS });
    assert.equal(large.arena, BATTLE_ARENA_RADIUS);
    assert.equal(large.wrecks.length, normal.wrecks.length, `${where}: hulks`);
    assert.equal(large.clouds.length, normal.clouds.length, `${where}: clouds`);
    // Placement can reject a try either way, so the counts stay near each other rather than equal.
    assert.ok(Math.abs(large.asteroids.length - normal.asteroids.length) <= normal.asteroids.length * 0.1 + 3, `${where}: rocks ${normal.asteroids.length} → ${large.asteroids.length}`);
    assert.ok(large.asteroids.length <= normal.asteroids.length * 1.1 + 3, `${where}: the field grew with the volume`);
    for (const a of large.asteroids) assert.ok(len(a.pos) <= field, `${where}: a rock past the field`);
    if (env !== 'wrecks') assert.ok(large.asteroids.some((a) => len(a.pos) > FIELD_RADIUS), `${where}: nothing past today's field`);
    for (const s of large.satellites) assert.ok(len(s.pos) + s.radius <= field, `${where}: a derelict past the field`);
    for (const w of large.wrecks) for (const p of w.pieces) for (const c of p.centers) assert.ok(len(c) <= field, `${where}: a hulk past the field`);
    for (const p of large.planets) assert.ok(len(p.pos) - p.radius >= field, `${where}: a planet reaches into the field`);
  }
});

test('a large sector turns the player back at its own edge, not 1,600', () => {
  const sector = { number: 1, boss: 'dreadnought', twist: null, arena: BATTLE_ARENA_RADIUS };
  const sim = createSim({ seed: 3, sector });
  assert.equal(sim.plan.arena, BATTLE_ARENA_RADIUS);
  sim.invincible = true;
  const out = new Vector3(0.3, 0.1, 1).normalize();
  sim.player.flight.position.copy(out).multiplyScalar(2000);
  sim.step(DT, controls(sim));
  assert.ok(!sim.drainEvents().some((e) => e.type === 'boundary'), 'turned back inside a battle arena');
  sim.player.flight.position.copy(out).multiplyScalar(BATTLE_ARENA_RADIUS + 100);
  sim.step(DT, controls(sim));
  assert.ok(sim.drainEvents().some((e) => e.type === 'boundary' && !e.inside), 'not turned back past it');
});

test('the run carries the arena into its sector, and the next sector is normal again', () => {
  const run = createRun(11);
  assert.equal(run.arena, ARENA_RADIUS);
  assert.equal(sectorOptions(run).sector.arena, ARENA_RADIUS);
  const battle = restartSector(run, { arena: BATTLE_ARENA_RADIUS });
  assert.equal(sectorOptions(battle).sector.arena, BATTLE_ARENA_RADIUS);
  const sim = createSim(sectorOptions(battle));
  assert.equal(sim.plan.arena, BATTLE_ARENA_RADIUS);
  assert.equal(advanceRun(battle, sim, routeCards(battle)[0]).arena, ARENA_RADIUS);
  const { arena, ...older } = run; // a run saved before the arena was the sector's
  assert.equal(createSim(sectorOptions(older)).plan.arena, ARENA_RADIUS);
});
