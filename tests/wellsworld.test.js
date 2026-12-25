// Gravity wells in the world, carried by any ship by data (here a stunned dart): the pull on free ships (see world.js
// stepWells).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createWell } from '../src/sim/wells.js';
import { DT, arena, controls } from './simkit.js';

const WELL = Object.freeze({ strength: 30, core: 100, reach: 600, at: [0, 0, 0] });

/** An arena with a stunned dart at `at` carrying `well` (or none, null), the player still at the origin. */
function withCarrier({ well = WELL, at = new Vector3(0, 0, -200) } = {}) {
  const sim = arena();
  const e = sim.spawnEnemy('dart', at.clone());
  e.stun = 1e6;
  e.flight.velocity.set(0, 0, 0);
  e.flight.throttle = 0;
  e.dmg.hull = e.dmg.hullMax = 1e6;
  if (well) e.well = createWell(well);
  sim.player.flight.velocity.set(0, 0, 0);
  sim.player.flight.throttle = 0;
  sim.drainEvents();
  return { sim, e };
}
const stepFor = (sim, seconds, make = () => controls(sim)) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step(DT, make());
};
test('a carrier\'s well pulls the player toward it, and never its carrier', () => {
  const strong = { ...WELL, strength: 100 }; // past a ship's thrust (40), so its flight can't take it all back
  const plain = withCarrier({ well: null }), pulled = withCarrier({ well: strong });
  stepFor(plain.sim, 1);
  stepFor(pulled.sim, 1);
  const gained = pulled.sim.player.flight.velocity.clone().sub(plain.sim.player.flight.velocity);
  assert.ok(gained.z < -20, `toward it: ${gained.toArray().map((v) => v.toFixed(1)).join()}`);
  assert.ok(pulled.e.flight.velocity.distanceTo(plain.e.flight.velocity) < 1e-9, 'its carrier flies as it would without it');
});

test('a carrier still jumping in pulls nothing, and a dead one stops pulling the step after it dies', () => {
  const { sim, e } = withCarrier();
  sim.warpIn(e);
  sim.step(DT, controls(sim));
  assert.equal(sim.wells.length, 0, 'none while it arrives');
  stepFor(sim, 2);
  assert.equal(sim.wells.length, 1, 'landed');
  e.dmg.hull = 1;
  sim.projectiles.spawn({ pos: e.flight.position.clone().add(new Vector3(0, 5, 0)), vel: new Vector3(0, -400, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  stepFor(sim, 0.1);
  assert.equal(e.alive, false);
  assert.equal(sim.wells.length, 0, 'gone with it');
});
