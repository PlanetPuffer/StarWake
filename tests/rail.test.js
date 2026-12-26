// The rail shot (the Ironmaw's design, Reusable parts): a hitscan line of its own reach, width and hurt, stopped by
// rocks, and the aim it locks on, where a turning target will be. Tested with a stand-in shooter, not the Ironmaw.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { curveAhead, leadCurve } from '../src/sim/ai.js';
import { arena } from './simkit.js';

const RAIL = Object.freeze({ reach: 1500, width: 5, damage: 110 });

test('leadCurve: a shot that carries its shooter\'s speed is led straight for that and round for the target\'s turn, and meets it', () => {
  const from = new Vector3(), at = new Vector3(0, 40, -400), vel = new Vector3(90, 0, 0), turn = new Vector3(0, 0, 50), speed = 300;
  for (const carried of [new Vector3(), new Vector3(60, 0, 0), new Vector3(-30, 50, 20)]) for (const bend of [turn, new Vector3()]) {
    const shot = leadCurve(from, at, vel, bend, speed, new Vector3(), carried).clone().sub(from).normalize().multiplyScalar(speed).add(carried);
    let near = Infinity;
    for (let t = 0; t < 4; t += 0.005) near = Math.min(near, curveAhead(at, vel, bend, t, new Vector3()).distanceTo(shot.clone().multiplyScalar(t)));
    assert.ok(near < 2, `${carried.toArray()}: ${near.toFixed(1)} off`);
  }
});

test('curveAhead: a target turning steadily is where its circle takes it; one not turning, straight on', () => {
  const out = new Vector3();
  // On a circle of radius 100 about the origin, at (100, 0, 0) flying +z at 50: its pull is 25 toward the centre.
  curveAhead(new Vector3(100, 0, 0), new Vector3(0, 0, 50), new Vector3(-25, 0, 0), (Math.PI / 2) * 2, out); // a quarter turn takes π s
  assert.ok(out.distanceTo(new Vector3(0, 0, 100)) < 1e-6, `${out.toArray()}`);
  curveAhead(new Vector3(1, 2, 3), new Vector3(0, 0, 10), new Vector3(), 2, out);
  assert.ok(out.distanceTo(new Vector3(1, 2, 23)) < 1e-9);
});

/** A mortal, still player at the origin and a stunned dart as the shooter 400 off along -z. */
function setup() {
  const sim = arena();
  sim.invincible = false;
  sim.player.flight.position.set(0, 0, 0);
  sim.player.flight.velocity.set(0, 0, 0);
  const ship = sim.spawnEnemy('dart', new Vector3(0, 0, -400));
  ship.stun = 1e9;
  return { sim, ship };
}

const lost = (sim) => sim.player.dmg.hullMax + sim.player.dmg.shieldMax - sim.player.dmg.hull - sim.player.dmg.shield;

test('a rail through the player hurts its damage times the damage scale, once, shoves them along it, and shows as a heavy beam', () => {
  const { sim, ship } = setup();
  sim.fireRail(ship, new Vector3(0, 0, -400), new Vector3(0, 0, 1), RAIL);
  assert.ok(Math.abs(lost(sim) - 110 * sim.difficulty.damage) < 1e-6, `lost ${lost(sim)}`);
  assert.ok(sim.player.flight.velocity.z > 30, 'shoved along it');
  const beam = sim.drainEvents().find((e) => e.type === 'beam');
  assert.equal(beam.heavy, true);
  assert.equal(beam.owner, 'enemy');
  assert.ok(beam.to.z > 1000, 'out to its reach');
});

test('a rail 10 off a player misses at width 5; one 5 off hits', () => {
  const miss = setup();
  miss.sim.fireRail(miss.ship, new Vector3(10, 0, -400), new Vector3(0, 0, 1), RAIL);
  assert.equal(lost(miss.sim), 0);
  const hit = setup();
  hit.sim.fireRail(hit.ship, new Vector3(5, 0, -400), new Vector3(0, 0, 1), RAIL);
  assert.ok(lost(hit.sim) > 0);
});

test('a rock between stops the rail: the player behind it is untouched, the beam ends at the rock', () => {
  const { sim, ship } = setup();
  const rock = sim.asteroids[0];
  rock.pos.set(0, 0, -200);
  rock.radius = 10;
  sim.obstacleGrid.insert(rock, rock.pos, rock.radius);
  sim.fireRail(ship, new Vector3(0, 0, -400), new Vector3(0, 0, 1), RAIL);
  assert.equal(lost(sim), 0);
  const beam = sim.drainEvents().find((e) => e.type === 'beam');
  assert.ok(Math.abs(beam.to.z + 210) < 1, `ends at the rock's face: ${beam.to.z}`);
});
