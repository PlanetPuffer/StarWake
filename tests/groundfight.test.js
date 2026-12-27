// What fights on the ground is not tied to your base: its vehicles (src/sim/vehicles.js) drive and fire on any ground that is handed to them.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planVehicle } from '../src/gen/shipplan.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { createStalkers } from '../src/sim/stalkers.js';
import { createVehicles, leftOf } from '../src/sim/vehicles.js';
import { createSim } from '../src/sim/world.js';
import { baseSim } from './basefightkit.js';
import { DT } from './simkit.js';

test('the vehicles know nothing of your base', () => {
  for (const file of ['vehicles.js', 'stalkers.js', 'spotted.js']) assert.deepEqual([...readFileSync(new URL(`../src/sim/${file}`, import.meta.url), 'utf8').matchAll(/from '(.*base.*)'/g)].map(([, from]) => from), [], file);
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

/**
 * A squad's field on `sim`'s ground, `ways` over it (each `{ points, breach, x }`, its lanes straight on beside `x`, a point every 6, a siege gun's place 60 short of the door),
 * `goal` what they are for: `{ field, shots, reached, drive(seconds), at() (where each is) }`.
 */
function fieldOn(sim, ways, { goal, closes }) {
  const looks = createRng(3), shots = [], reached = new Set(), marks = [{ e: goal, kind: 'post' }];
  const shot = (kind) => (ship, from, at) => shots.push({ kind, ship, from: from.clone(), at: at.clone() });
  const lane = (w, kind, i) => {
    const points = Array.from({ length: 41 }, (_, n) => ({ x: ways[w].x + (kind === 'tank' ? 16 * i - 8 : -24), z: -6 * n })), left = leftOf(points);
    return { way: ways[w], points, breach: 20, hold: 10, left, rank: left };
  };
  const field = createVehicles({
    sim, emit() {}, spent() {}, clear: () => true, drawn: (kind) => ({ plan: planVehicle(looks, 'hegemony', kind), paint: null }),
    vehicle: (_, x, z, yaw, body) => sim.spawnGround('vehicle', x, z, 1, { objective: false, side: 'hegemony', yaw, body }),
    arms: { lead: (from, mark, st, out) => out.copy(mark.flight.position).sub(from).normalize(), shell: shot('shell'), light() {}, flak() {}, lob: shot('lob') },
  }, {
    rng: createRng(1), ground: {
      ways, lane, closes, marks, route: (ax, az, bx, bz) => [{ x: ax, z: az }, { x: bx, z: bz }], tall: () => false, jobOf: () => ['post'], atGoal: ['post'], reached: (ship) => reached.add(ship),
    },
  });
  const drive = (seconds) => { for (let i = 0; i < seconds / DT; i++) { field.step(DT); sim.time += DT; } };
  return { field, shots, reached, drive, at: () => field.list.map((v) => [v.ship.flight.position.x, v.ship.flight.position.z].map(Math.round)) };
}
const stand = (sim, x, z) => sim.spawnGround('popup', x, z, 1, { objective: false, side: 'compact' });
const at = (shot, e) => (shot.kind === 'lob' ? shot.at.distanceTo(e.flight.position) < 1 : e.flight.position.clone().sub(shot.from).normalize().dot(shot.at) > 0.999);

test('on open ground a squad drives the lanes it is given, stops where something closes them, and shoots at what it is told to', () => {
  const sim = plain(), goal = stand(sim, 0, -260), door = stand(sim, 0, -120), way = { from: 'road', x: 0, points: [[0, 0], [0, -120], [0, -240]], breach: 1 };
  const { field, shots, reached, drive, at: where } = fieldOn(sim, [way], { goal, closes: () => (door.alive ? door : null) });
  field.setDown('road', { x: 0, z: 0 });
  assert.deepEqual(field.list.map((v) => v.kind), ['tank', 'tank', 'siegegun']);
  drive(40);
  const z = where().map(([, q]) => q);
  assert.deepEqual([z[0] > -120 && z[0] < -90, z[1] > -120 && z[1] < -66, z[2] >= -60], [true, true, true], `they stop at the door, and the siege gun where its lane says: ${z}`);
  const of = (kind) => shots.filter((s) => s.kind === kind);
  assert.ok(of('shell').length > 0 && of('shell').every((s) => at(s, door)), 'the tanks fire at what shuts them out');
  assert.ok(of('lob').length > 0 && of('lob').every((s) => at(s, goal)), 'the siege gun at what its squad is for');
  door.alive = false;
  shots.length = 0;
  drive(40);
  assert.deepEqual(where().slice(0, 2), [[-8, -240], [8, -240]], 'on to the end of their lanes');
  assert.deepEqual([...reached], field.list.slice(0, 2).map((v) => v.ship));
  assert.ok(shots.length > 0 && shots.every((s) => at(s, goal)));
});

test('and turns to another way in that opens nearer, by the route it is given', () => {
  const sim = plain(), goal = stand(sim, 60, -260), doors = [stand(sim, 0, -120), stand(sim, 100, -120)];
  const ways = [{ from: 'road', x: 0, points: [[0, 0], [0, -120], [0, -240]], breach: 1 }, { from: 'road', x: 60, points: [[0, 0], [60, -60], [60, -120], [60, -240]], breach: 2 }];
  const { field, drive, at: where } = fieldOn(sim, ways, { goal, closes: (way) => { const door = doors[ways.indexOf(way)]; return door.alive ? door : null; } });
  field.setDown('road', { x: 0, z: 0 }, null, null, 0);
  drive(2);
  doors[1].alive = false;
  drive(60);
  assert.deepEqual(where().slice(0, 2), [[52, -240], [68, -240]]);
});

test('a stalker that gets out of its ship comes down anywhere but past what its ground says is too tall', () => {
  const plan = planVehicle(createRng(1), 'hegemony', 'stalker'), ship = { flight: { position: new Vector3(0, 150, 20), velocity: new Vector3(), quaternion: new Quaternion() } };
  const falls = (tall) => createStalkers({ emit() {}, ground: () => 0, surface: () => 0, tall, list: [], wallGone: () => false, onward() {}, spent() {} }).fallTo(ship, { x: 0, z: -20 }, plan) !== null;
  assert.deepEqual([falls(() => false), falls((x, z) => Math.hypot(x, z) < 5)], [true, false]); // (right over where Cairn has its tower)
});
