// Shared helpers for sim tests (not a test file itself: npm test runs tests/*.test.js).
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createSim } from '../src/sim/world.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';

export const DT = 1 / 60;

/** A quiet, invincible belt sim (no spawner, rocks moved far away) armed with `loadout` (merged, so partial is fine). */
export function arena(loadout = {}, tuning = {}, seed = 5) {
  const sim = createSim({ seed, environment: 'belt', tuning: { ...TUNING_DEFAULTS, sandboxEnemies: 0, ...tuning }, loadout: mergeLoadout(loadout) });
  sim.invincible = true;
  for (const a of sim.asteroids) a.pos.multiplyScalar(50);
  sim.asteroidGrid.clear();
  return sim;
}

/** Controls that hold the player's heading, plus overrides. */
export function controls(sim, extra = {}) {
  const p = sim.player.flight;
  return {
    aimDir: forwardOf(p.quaternion, new Vector3()), aimUp: upOf(p.quaternion, new Vector3()),
    throttle: 0, boost: false, fire: false, secondary: false, select: null, ...extra,
  };
}

/** Step `seconds`, with controls from `make(stepIndex)`; returns every event. */
export function run(sim, seconds, make) {
  const events = [];
  for (let i = 0; i < Math.round(seconds / DT); i++) {
    sim.step(DT, make(i));
    events.push(...sim.drainEvents());
  }
  return events;
}

/** Put ship `e` `ahead` units in front of the player (and `side` to its right), at rest. Call it every step to keep it there. */
export function placeAhead(sim, e, ahead, side = 0) {
  const p = sim.player.flight;
  e.flight.position.copy(forwardOf(p.quaternion, new Vector3()).multiplyScalar(ahead).add(p.position))
    .addScaledVector(rightOf(p.quaternion, new Vector3()), side);
  e.flight.velocity.set(0, 0, 0);
  return e;
}

/** A dart `ahead` units in front of the player (and `side` to its right), stunned, with no shield and a deep hull. */
export function dartAhead(sim, ahead, side = 0) {
  const p = sim.player.flight;
  const pos = forwardOf(p.quaternion, new Vector3()).multiplyScalar(ahead).add(p.position)
    .addScaledVector(rightOf(p.quaternion, new Vector3()), side);
  const e = placeAhead(sim, sim.spawnEnemy('dart', pos), ahead, side);
  e.dmg.shield = e.dmg.shieldMax = 0;
  e.dmg.hull = e.dmg.hullMax = 1000;
  e.stun = 100;
  return e;
}

/** Destroy the player with an enemy bolt, holding `extra` controls; returns the events. */
export function killPlayer(sim, extra = {}) {
  const invincible = sim.invincible;
  sim.invincible = false;
  sim.player.dmg.shield = 0;
  sim.player.dmg.hull = 1;
  sim.projectiles.spawn({ pos: sim.player.flight.position.clone().add(new Vector3(0, 0, -3)), vel: new Vector3(0, 0, 300), damage: 50, owner: 'enemy', life: 1, radius: 0.6 });
  const ev = run(sim, DT * 3, () => controls(sim, extra));
  sim.invincible = invincible;
  assert.ok(ev.some((e) => e.type === 'playerDestroyed'));
  return ev;
}

/** Kill the player and wait out the respawn, holding `extra` controls throughout; returns the events. */
export function respawn(sim, extra = {}) {
  const ev = [...killPlayer(sim, extra), ...run(sim, 2.5, () => controls(sim, extra))];
  assert.ok(ev.some((e) => e.type === 'playerRespawn'));
  return ev;
}
