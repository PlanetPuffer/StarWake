// Allies, part 1: wingmen and the beacon. A wingman fights its own attacker first, then hunts (your target a nudge),
// and flies with you only with nothing to fight; enemies that take a quarry turn on a wingman near them; nothing of
// either side's hurts the other; allies' kills score a quarter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { DT, controls } from './simkit.js';

const at = (v) => [v.x, v.y, v.z].map((x) => Math.round(x * 1000) / 1000);
const flying = (sim) => sim.enemies.filter((e) => e.alive && !e.grounded).map((e) => [e.role, ...at(e.flight.position)]);

// ---- With no wing, nothing changes: the enemies' paths for a seed, pinned from before the wing ----

test('with no wing, a sector\'s enemies fly in space exactly as before', () => {
  const sim = createSim({ seed: 11, environment: 'belt', sector: { number: 4, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  for (let i = 0; i < 60 * 20; i++) sim.step(DT, controls(sim));
  assert.deepEqual(flying(sim), [
    ['dart', -50.588, 1.264, -866.1], ['dart', -11.248, 1.12, -889.957], ['dart', -14.503, 4.741, -880.482],
    ['strafer', -104.123, 52.205, -822.494], ['barbshell', 253.906, 121.683, 96.923], ['barbshell', -113.903, -49.111, 271.15],
    ['dart', 35.969, -0.999, -975.393], ['dart', -38.171, -1.24, -975.484],
  ]);
});

test('with no wing, a surface\'s fliers pull up exactly as before', () => {
  const sim = createSim({ seed: 3, environment: 'belt', surface: { biome: 'rocky' }, sector: { number: 4, boss: 'carrier', hull: null, score: 0, slot: 0 } });
  sim.invincible = true;
  for (let i = 0; i < 60 * 20; i++) sim.step(DT, controls(sim));
  assert.deepEqual(flying(sim), [
    ['mimic', -583.41, 55.606, 501.114], ['mimic', 596.786, 46.035, -733.633], ['strafer', -67.172, 382.942, -980.752],
    ['spore', 8.366, 299.601, -750.324], ['gunboat', 101.225, 244.9, -351.801], ['spore', 86.6, 158.385, -649.46],
  ]);
});

test('with no wing, the roles that take a quarry fly and fire at you exactly as before', () => {
  const sim = createSim({ seed: 7, environment: 'belt' });
  sim.player.dmg.hull = sim.player.dmg.hullMax = 1e6;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.obstacleGrid.clear();
  for (const [role, x, y, z] of [['frigate', 0, 0, -300], ['rammer', 100, 0, -250], ['gunboat', -150, 30, -200], ['strafer', 60, -40, -280], ['dart', -60, 10, -320]]) {
    sim.spawnEnemy(role, new Vector3(x, y, z));
  }
  let hits = 0;
  for (let i = 0; i < 60 * 12; i++) {
    sim.step(DT, controls(sim));
    hits += sim.drainEvents().filter((e) => e.type === 'playerHit').length;
  }
  assert.equal(hits, 9);
  assert.deepEqual(flying(sim), [
    ['frigate', 239.965, -236.204, -130.435], ['gunboat', 222.241, -0.131, -375.587], ['strafer', -10.457, 67.544, -525.325], ['dart', -17.102, 5.842, -541.576],
  ]);
});
