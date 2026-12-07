import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { ATMOSPHERE } from '../src/sim/flight.js';
import { ROLE_STATS } from '../src/sim/ai.js';
import { DT, controls } from './simkit.js';

const surfaceRun = (biome, n, seed = 1, environment = 'belt') =>
  createSim({ seed, environment, surface: { biome }, sector: { number: n, boss: 'carrier', hull: null, score: 0, slot: 0 } });
const EAST = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -Math.PI / 2); // nose along +x

/** Hold the player `height` over the surface at (x, z), flying east at `speed`. */
function holdPlayer(sim, x, z, height, speed = 70) {
  const f = sim.player.flight;
  f.position.set(x, sim.terrain.surfaceAt(x, z) + height, z);
  f.quaternion.copy(EAST);
  f.velocity.set(speed, 0, 0);
}

test('groups from the sector arrive while the targets stand, and stop once they are all down', () => {
  const sim = surfaceRun('ice', 4, 1, 'wrecks');
  sim.invincible = true;
  sim.drainEvents(); // the targets and dormant mimics, placed at the start
  const flierSpawns = [];
  for (let i = 0; i < Math.round(60 / DT); i++) {
    holdPlayer(sim, 0, 0, 300);
    sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) if (e.type === 'spawn' && !e.ship.grounded && e.ship.role !== 'spore') flierSpawns.push([sim.time, e.ship.role]);
    if (i % Math.round(10 / DT) === 0) for (const e of sim.enemies) if (!e.grounded && !e.hidden) e.alive = false; // room for the next
  }
  const times = new Set(flierSpawns.map(([t]) => Math.floor(t)));
  assert.ok(times.size >= 5, `groups arrived at ${[...times]}`);
  assert.ok(flierSpawns.every(([, role]) => role !== 'mimic'), 'a mimic arrived by air');
  assert.ok(new Set(flierSpawns.map(([, role]) => role)).size >= 2, 'one role only');
  sim.killAllEnemies();
  assert.equal(sim.objective.done, true);
  let late = 0;
  for (let i = 0; i < Math.round(30 / DT); i++) {
    holdPlayer(sim, 0, 0, 300);
    sim.step(DT, controls(sim));
    late += sim.drainEvents().filter((e) => e.type === 'spawn').length;
  }
  assert.equal(late, 0);
});

/** A path a pilot could fly 30 over rough ground: at x, 30 over the highest ground in the next 400 along it. */
const hug = (sim, x) => {
  let top = -Infinity;
  for (let s = 0; s <= 400; s += 20) top = Math.max(top, sim.terrain.surfaceAt(x + s, 0));
  return top + 30 - sim.terrain.surfaceAt(x, 0);
};

test('darts chasing a player who hugs rough ground pull up instead of crashing, and still shoot at them', () => {
  for (const seed of [2, 5]) {
    const sim = createSim({ seed, surface: { biome: 'rocky' } });
    sim.invincible = true;
    holdPlayer(sim, -1200, 0, hug(sim, -1200));
    const pack = sim.spawnGroup('dart', new Vector3(-1450, sim.terrain.surfaceAt(-1450, 0) + 120, 0), 3, EAST);
    assert.equal(pack.length, 3);
    let shots = 0;
    for (let i = 0; i < Math.round(20 / DT); i++) {
      const x = -1200 + 70 * i * DT;
      holdPlayer(sim, x, 0, hug(sim, x));
      sim.step(DT, controls(sim));
      shots += sim.drainEvents().filter((e) => e.type === 'shot' && e.owner === 'enemy').length;
    }
    assert.deepEqual(pack.map((d) => d.alive), [true, true, true], `seed ${seed}: a dart crashed`);
    assert.ok(shots > 0, `seed ${seed}: the darts never fired`);
  }
});

test('no raider stalls on a surface: each keeps above its stall speed and none falls out of the sky', () => {
  const roles = ['dart', 'strafer', 'sniper', 'minelayer', 'frigate', 'shielder', 'gunboat'];
  const sim = createSim({ seed: 4, surface: { biome: 'desert' } });
  sim.invincible = true;
  const ships = roles.map((role, k) => {
    const a = (k / roles.length) * Math.PI * 2, x = Math.cos(a) * 300, z = Math.sin(a) * 300;
    return sim.spawnEnemy(role, new Vector3(x, sim.terrain.surfaceAt(x, z) + 200, z));
  });
  for (let i = 0; i < Math.round(25 / DT); i++) {
    holdPlayer(sim, -600 + 40 * i * DT, 0, 120, 40);
    sim.step(DT, controls(sim));
    sim.drainEvents();
    for (const e of ships) {
      if (!e.alive) continue;
      const stall = ROLE_STATS[e.role].flight.maxSpeed * ATMOSPHERE.stall;
      assert.ok(e.flight.velocity.length() >= stall, `${e.role} at ${e.flight.velocity.length().toFixed(1)} under its stall speed ${stall} at ${sim.time.toFixed(1)} s`);
    }
  }
  assert.deepEqual(ships.filter((e) => !e.alive).map((e) => e.role), []);
});

// Re-pinned by the creature expansion's PR 8 (desert seed 2 to 3): its seed drift sent a veilwing into a mesa wall. The
// pull-up missed some sheer walls (5 of 32 such fights, rocky and desert, seeds 1 to 8, nebula and wrecks, lost a ship;
// see docs/backlog.md, PR 8) until it came to keep a way out (the wing fixes, ai.js mustEscape): none of the 32 lose one
// now. The three that lost them on main are here too: rocky nebula 4 (a frigate), 8 (a gunboat) and wrecks 5 (two darts
// and a leech).
test('in a whole fight over rocky mountains or desert mesas, with the player hugging the ground, nothing flies into it', () => {
  for (const [biome, seed, environment] of [['rocky', 1, 'wrecks'], ['desert', 3, 'nebula'], ['rocky', 4, 'nebula'], ['rocky', 8, 'nebula'], ['rocky', 5, 'wrecks']]) {
    const sim = surfaceRun(biome, 7, seed, environment);
    sim.invincible = true;
    const lost = [];
    for (let i = 0; i < Math.round(80 / DT); i++) {
      const a = ((i * DT) / 30) * Math.PI * 2;
      let top = -Infinity; // 40 over the highest ground in the next 400 of a circle 700 across
      for (let s = 0; s <= 400; s += 25) top = Math.max(top, sim.terrain.surfaceAt(Math.cos(a + s / 700) * 700, Math.sin(a + s / 700) * 700));
      const f = sim.player.flight;
      f.position.set(Math.cos(a) * 700, top + 40, Math.sin(a) * 700);
      f.velocity.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(146);
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) {
        if (e.type === 'explode' && e.pos.y - sim.terrain.surfaceAt(e.pos.x, e.pos.z) < 6) lost.push(`${e.role} at ${sim.time.toFixed(1)} s`);
      }
    }
    assert.deepEqual(lost, [], `${biome} ${environment} ${seed}`);
  }
});

test('a leech latches on and a rammer blows up beside a player flying 25 over the ground', () => {
  for (const role of ['leech', 'rammer']) {
    const reached = [];
    for (const seed of [1, 2, 3]) {
      const sim = createSim({ seed, surface: { biome: 'ice' } });
      sim.invincible = true;
      holdPlayer(sim, -600, 0, 25, 0);
      const e = sim.spawnEnemy(role, new Vector3(-600, sim.terrain.surfaceAt(-600, 120) + 85, 120));
      let hit = false;
      for (let i = 0; i < Math.round(20 / DT) && !hit; i++) {
        holdPlayer(sim, -600, 0, 25, 0);
        sim.step(DT, controls(sim));
        for (const ev of sim.drainEvents()) {
          if (ev.type === 'leechLatch' && ev.id === e.id) hit = true;
          if (ev.type === 'explode' && ev.role === 'rammer' && ev.pos.distanceTo(sim.player.flight.position) < 40) hit = true;
        }
      }
      reached.push(hit);
    }
    assert.deepEqual(reached, [true, true, true], `${role} never reached the player`);
  }
});

test('darts chasing a player 25 over desert mesas pull up instead of rolling into the ground', () => {
  const sim = createSim({ seed: 5, surface: { biome: 'desert' } });
  sim.invincible = true;
  holdPlayer(sim, -1200, 0, 25);
  const pack = sim.spawnGroup('dart', new Vector3(-1450, sim.terrain.surfaceAt(-1450, 0) + 115, 0), 3, EAST);
  for (let i = 0; i < Math.round(30 / DT); i++) {
    holdPlayer(sim, -1200 + 70 * i * DT, 0, 25);
    sim.step(DT, controls(sim));
    sim.drainEvents();
  }
  assert.deepEqual(pack.map((d) => d.alive), [true, true, true]);
});
