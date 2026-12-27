// What fights on the ground is not tied to your base: its vehicles (src/sim/vehicles.js) drive and fire on any ground that is handed to them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRng } from '../src/core/rng.js';
import { planVehicle } from '../src/gen/shipplan.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { createVehicles, leftOf } from '../src/sim/vehicles.js';
import { createSim } from '../src/sim/world.js';
import { baseSim } from './basefightkit.js';
import { DT } from './simkit.js';

test('the vehicles know nothing of your base', () => {
  for (const file of ['vehicles.js', 'spotted.js']) assert.deepEqual([...readFileSync(new URL(`../src/sim/${file}`, import.meta.url), 'utf8').matchAll(/from '(.*base.*)'/g)].map(([, from]) => from), [], file);
});

test('over your base it is the fight there that runs the ground fight, and elsewhere nobody does', () => {
  const over = baseSim({ quiet: true });
  assert.ok(over.baseFight && over.groundFight === over.baseFight);
  assert.equal(plain().groundFight, null);
});

/** A planet's open ground, far from Cairn. */
function plain() {
  const run = { ...createRun(1, [], 'wayfarer', 'compact'), sector: 8, planet: true, leg: 'surface', twist: null, boss: null, mix: { kind: 'solo' } };
  return createSim(sectorOptions(run, { biome: 'desert' }));
}

test('on open ground a squad drives the lanes it is given, stops where something closes them, and shoots at what it is told to', () => {
  const sim = plain(), looks = createRng(3), shots = [], reached = new Set();
  const stand = (z) => sim.spawnGround('popup', 0, z, 1, { objective: false, side: 'compact' });
  const goal = stand(-260), door = stand(-120), shot = (kind) => (ship, from, at) => shots.push({ kind, ship, near: [goal, door].find((e) => (kind === 'lob' ? at.distanceTo(e.flight.position) < 1 : e.flight.position.clone().sub(from).normalize().dot(at) > 0.999)) });
  const way = { from: 'road', points: [[0, 0], [0, -120], [0, -240]], breach: 1 };
  const lane = (_, kind, i) => { // straight on beside each other, a point every 6; a siege gun stays 60 short of the door
    const points = Array.from({ length: 41 }, (_, n) => ({ x: kind === 'tank' ? 16 * i - 8 : -24, z: -6 * n })), left = leftOf(points);
    return { way, points, breach: 20, hold: 10, left, rank: left };
  };
  const field = createVehicles({
    sim, emit() {}, spent() {}, clear: () => true, drawn: (kind) => ({ plan: planVehicle(looks, 'hegemony', kind), paint: null }),
    vehicle: (_, x, z, yaw, body) => sim.spawnGround('vehicle', x, z, 1, { objective: false, side: 'hegemony', yaw, body }),
    arms: { lead: (from, mark, st, out) => out.copy(mark.flight.position).sub(from).normalize(), shell: shot('shell'), light() {}, flak() {}, lob: shot('lob') },
  }, {
    rng: createRng(1), ground: {
      ways: [way], lane, closes: () => (door.alive ? door : null), marks: [{ e: door, kind: 'door' }, { e: goal, kind: 'post' }], jobOf: () => ['post'], atGoal: ['post'], reached: (ship) => reached.add(ship),
    },
  });
  const drive = (seconds) => { for (let i = 0; i < seconds / DT; i++) { field.step(DT); sim.time += DT; } }, { list } = field, z = () => list.map((v) => Math.round(v.ship.flight.position.z));
  field.setDown('road', { x: 0, z: 0 });
  assert.deepEqual(list.map((v) => [v.kind, v.ship.dmg.hull > 0]), [['tank', true], ['tank', true], ['siegegun', true]]);
  drive(40);
  assert.deepEqual([z()[0] > -120 && z()[0] < -90, z()[1] > -120 && z()[1] < -66, z()[2] >= -60], [true, true, true], `they stop at the door, and the siege gun where its lane says: ${z()}`);
  assert.ok(shots.some((s) => s.kind === 'shell') && shots.filter((s) => s.kind === 'shell').every((s) => s.near === door), 'the tanks fire at what shuts them out');
  assert.ok(shots.some((s) => s.kind === 'lob') && shots.filter((s) => s.kind === 'lob').every((s) => s.near === goal), 'the siege gun at what its squad is for');
  door.alive = false;
  shots.length = 0;
  drive(40);
  assert.deepEqual([z()[0], z()[1]], [-240, -240], 'on to the end of their lanes');
  assert.deepEqual([...reached], [list[0].ship, list[1].ship]);
  assert.ok(shots.every((s) => s.near === goal));
});
