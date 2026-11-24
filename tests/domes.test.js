// A city's districts in the sim: generators and targets as its objective, and one-way shield domes that stand while
// their generators do.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { DT, bossAt, controls, run } from './simkit.js';

const cityRun = (sector, seed = 1) =>
  createSim({ seed, environment: 'belt', surface: { biome: 'city' }, sector: { number: sector, boss: bossAt(sector), hull: null, score: 0, slot: 0 } });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Shoots `target` down from just over it, the player looking straight down; the events of those steps. */
function shootDown(sim, target, over = 40) {
  target.dmg.shield = 0;
  target.dmg.hull = 1;
  const above = target.flight.position.clone().add(new Vector3(0, over, 0)), events = [];
  sim.player.flight.quaternion.setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
  for (let i = 0; i < 60 && target.alive; i++) {
    sim.player.flight.position.copy(above);
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim, { aimDir: new Vector3(0, -1, 0), fire: true }));
    events.push(...sim.drainEvents());
  }
  return events;
}

test("a city's objective is its generators and its domed targets: 6 at sector 5, up to 10", () => {
  for (const seed of [1, 2, 3]) {
    for (const [sector, n] of [[5, 6], [8, 8], [11, 10], [15, 10]]) {
      const sim = cityRun(sector, seed), where = `seed ${seed} sector ${sector}`;
      assert.deepEqual(sim.objective, { total: n, left: n, done: false }, where);
      assert.equal(sim.domes.length, n / 2, where);
      assert.equal(sim.sites.length, 0, `${where}: a city has no sites`);
      const required = sim.enemies.filter((e) => e.objective);
      for (const dome of sim.domes) {
        const gen = sim.enemies.find((e) => e.id === dome.generator);
        assert.equal(gen.role, 'generator');
        assert.ok(gen.objective);
        assert.ok(flat(gen.flight.position, dome.center) > dome.radius, `${where}: a generator under its dome`);
        assert.equal(required.filter((e) => e.role !== 'generator' && flat(e.flight.position, dome.center) < dome.radius).length, 1, `${where}: a dome without its one target`);
      }
      for (const p of sim.props) {
        for (const dome of sim.domes) assert.ok(flat(p, dome.center) >= dome.radius, `${where}: a ${p.kind} under a dome`);
      }
    }
  }
});

test('a dome falls when its generator dies, and only its own', () => {
  const sim = cityRun(8);
  sim.invincible = true;
  const [first, ...rest] = sim.domes;
  const gen = sim.enemies.find((e) => e.id === first.generator);
  const events = shootDown(sim, gen);
  assert.equal(first.up, false);
  assert.ok(rest.every((d) => d.up));
  const down = events.filter((e) => e.type === 'domeDown');
  assert.equal(down.length, 1);
  assert.ok(down[0].center.distanceTo(first.center) < 1e-6);
  assert.equal(sim.objective.left, sim.objective.total - 1);
});

test('a city outside a run, or a wild surface, has no domes', () => {
  assert.equal(createSim({ seed: 1, surface: { biome: 'city' } }).domes.length, 0);
  const wild = createSim({ seed: 1, environment: 'belt', surface: { biome: 'rocky' }, sector: { number: 8, boss: bossAt(8), hull: null, score: 0, slot: 0 } });
  assert.equal(wild.domes.length, 0);
  assert.ok(wild.sites.length > 0);
});
