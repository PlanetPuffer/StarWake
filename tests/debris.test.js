// Orbiting debris (src/sim/debris.js): a pool of pieces held round their hosts, turning, told, flung and refilled.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { DEBRIS_GROW, createDebris, dropHold, fling, holdDebris, pickFling, stepDebris } from '../src/sim/debris.js';

const SPEC = Object.freeze({
  count: 10, size: [4, 9], orbit: [1.7, 2.4], share: true, tilt: (20 * Math.PI) / 180, turn: 0.25, hp: 40,
  every: 6, tell: 0.8, speed: 140, reach: 700, damage: 14, life: 5, refill: 4,
});
const host = () => ({ alive: true, radius: 100, flight: { position: new Vector3(), quaternion: new Quaternion() } });
const held = (pool, hold) => pool.pieces.filter((p) => p.alive && p.hold === hold && p.mode !== 'flung');
const run = (pool, seconds, dt = 1 / 60) => { for (let i = 0; i < Math.round(seconds / dt); i++) stepDebris(pool, dt); };

test('a host holds its count of pieces, each sized, orbiting and leaning within its spec', () => {
  const pool = createDebris(32), h = host(), hold = holdDebris(pool, h, SPEC, createRng(1));
  const pieces = held(pool, hold);
  assert.equal(pieces.length, 10);
  assert.deepEqual(pool.holds, [hold]);
  for (const p of pieces) {
    assert.equal(p.mode, 'orbit');
    assert.equal(p.hp, 40);
    assert.ok(p.radius >= 4 && p.radius <= 9, `radius ${p.radius}`);
    const d = p.pos.length();
    assert.ok(d >= 170 - 1e-9 && d <= 240 + 1e-9, `orbit ${d}`);
    assert.ok(Math.abs(Math.asin(p.pos.y / d)) <= SPEC.tilt + 1e-9, 'within its tilt of the middle plane');
  }
});

test('the same seed lays out the same debris', () => {
  const lay = () => { const pool = createDebris(32); holdDebris(pool, host(), SPEC, createRng(7)); return pool.pieces.filter((p) => p.alive).map((p) => p.pos.toArray()); };
  assert.deepEqual(lay(), lay());
});

test('an orbiting piece turns `turn` radians a second round its host, keeping its distance', () => {
  const pool = createDebris(32), hold = holdDebris(pool, host(), SPEC, createRng(2));
  const [p] = held(pool, hold), before = p.pos.clone();
  run(pool, 1);
  assert.ok(Math.abs(p.pos.length() - before.length()) < 1e-6);
  assert.ok(Math.abs(p.pos.angleTo(before) - 0.25) < 1e-3, `${p.pos.angleTo(before)}`);
});

test('the pieces ride their host\'s frame as it moves and turns', () => {
  const pool = createDebris(32), h = host(), hold = holdDebris(pool, h, SPEC, createRng(3));
  const local = held(pool, hold).map((p) => p.pos.clone());
  h.flight.position.set(50, -20, 300);
  h.flight.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
  stepDebris(pool, 0);
  held(pool, hold).forEach((p, i) => assert.ok(p.pos.distanceTo(local[i].clone().applyQuaternion(h.flight.quaternion).add(h.flight.position)) < 1e-6));
});

test('a fling is told: the orbiting piece nearest the mark glows for `tell`, still orbiting', () => {
  const pool = createDebris(32), hold = holdDebris(pool, host(), SPEC, createRng(4));
  const at = new Vector3(400, 0, 0);
  const nearest = held(pool, hold).sort((a, b) => a.pos.distanceTo(at) - b.pos.distanceTo(at))[0];
  const p = pickFling(pool, hold, at);
  assert.equal(p, nearest);
  assert.equal(p.mode, 'tell');
  assert.equal(p.tell, 0.8);
  assert.notEqual(pickFling(pool, hold, at), p, 'a telling piece is not picked again');
  const d = p.pos.length();
  run(pool, 0.8);
  assert.ok(p.tell <= 1e-9 && p.mode === 'tell' && Math.abs(p.pos.length() - d) < 1e-6, 'its tell runs out on its orbit, for the world to fling it');
});

test('a host with no piece left in its orbit picks none', () => {
  const pool = createDebris(32), hold = holdDebris(pool, host(), { ...SPEC, count: 1 }, createRng(5));
  assert.ok(pickFling(pool, hold, new Vector3(400, 0, 0)));
  assert.equal(pickFling(pool, hold, new Vector3(400, 0, 0)), null);
});

test('a flung piece flies straight at its speed for its life, and its slot is refilled `refill` later, growing in', () => {
  const pool = createDebris(32), hold = holdDebris(pool, host(), SPEC, createRng(6));
  const p = pickFling(pool, hold, new Vector3(400, 0, 0)), from = p.pos.clone(), dir = new Vector3(1, 0, 0);
  fling(p, dir, 140);
  assert.equal(p.mode, 'flung');
  assert.equal(p.life, 5);
  run(pool, 1);
  assert.ok(p.pos.distanceTo(from.clone().addScaledVector(dir, 140)) < 1e-6);
  assert.ok(p.prev.distanceTo(p.pos) > 0 && p.prev.distanceTo(p.pos) < 3, 'its last step is its segment');
  assert.ok(Math.abs(p.life - 4) < 1e-6);
  assert.equal(held(pool, hold).length, 9);
  run(pool, 3 - 1 / 60);
  assert.equal(held(pool, hold).length, 9, 'not yet');
  run(pool, 2 / 60);
  const fresh = held(pool, hold).filter((q) => q.grow < 1);
  assert.equal(held(pool, hold).length, 10);
  assert.equal(fresh.length, 1);
  assert.ok(fresh[0].radius < fresh[0].base);
  run(pool, DEBRIS_GROW);
  assert.equal(fresh[0].radius, fresh[0].base, 'full grown');
  run(pool, 1);
  assert.ok(p.alive && p.life <= 0, 'a spent piece is left for the world to break');
});

test('a refill waits for a free slot in a full pool', () => {
  const pool = createDebris(10), hold = holdDebris(pool, host(), SPEC, createRng(8));
  const p = pickFling(pool, hold, new Vector3(400, 0, 0));
  fling(p, new Vector3(1, 0, 0), 140);
  run(pool, 5);
  assert.equal(held(pool, hold).length, 9, 'the flung piece still takes its slot');
  p.alive = false;
  stepDebris(pool, 1 / 60);
  assert.equal(held(pool, hold).length, 10);
});

test('a host that finds the pool full is owed the pieces it could not hold, filled as slots free', () => {
  const pool = createDebris(12), first = holdDebris(pool, host(), SPEC, createRng(3)), second = holdDebris(pool, host(), SPEC, createRng(4));
  assert.equal(held(pool, second).length, 2);
  assert.equal(second.due.length, 8);
  dropHold(pool, first);
  stepDebris(pool, 1 / 60);
  assert.equal(held(pool, second).length, 10);
});

test('a host let go of drops its held pieces, while its flung ones fly on', () => {
  const pool = createDebris(32), hold = holdDebris(pool, host(), SPEC, createRng(9));
  const p = pickFling(pool, hold, new Vector3(400, 0, 0));
  fling(p, new Vector3(1, 0, 0), 140);
  const dropped = dropHold(pool, hold);
  assert.equal(dropped.length, 9);
  assert.ok(dropped.every((q) => !q.alive));
  assert.deepEqual(pool.holds, []);
  assert.ok(p.alive);
  run(pool, 5);
  assert.equal(pool.pieces.filter((q) => q.alive).length, 1, 'and no refill comes');
});
