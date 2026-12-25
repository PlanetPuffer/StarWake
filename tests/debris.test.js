// Held things (src/sim/debris.js): a pool of pieces held round their hosts' long axes, turning, drawn in, told, flung
// and refilled.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { createDebris, dropHold, fling, holdDebris, inBall, pickFling, refillDebris, stepDebris } from '../src/sim/debris.js';

const SPEC = Object.freeze({
  count: 10, size: [4, 9], orbit: [40, 70], along: 30, at: [0, 0, -55], into: [0, 0, -60], tilt: (20 * Math.PI) / 180, turn: 0.25, hp: 40,
  tell: 0.8, speed: 140, reach: 700, damage: 14, life: 5,
});
const host = () => ({ alive: true, radius: 100, flight: { position: new Vector3(), quaternion: new Quaternion() } });
const held = (pool, hold) => pool.pieces.filter((p) => p.alive && p.hold === hold && p.mode !== 'flung');
const run = (pool, seconds, dt = 1 / 60) => { for (let i = 0; i < Math.round(seconds / dt); i++) stepDebris(pool, dt); };
/** A held piece's distance from its host's long axis. */
const off = (p) => Math.hypot(p.pos.x, p.pos.y);

test('a host holds its count of pieces, each sized and circling its long axis within its spec', () => {
  const pool = createDebris(32), h = host(), hold = holdDebris(pool, h, SPEC, createRng(1));
  const pieces = held(pool, hold);
  assert.equal(pieces.length, 10);
  assert.deepEqual(pool.holds, [hold]);
  for (const p of pieces) {
    assert.equal(p.mode, 'orbit');
    assert.equal(p.hp, 40);
    assert.ok(p.radius >= 4 && p.radius <= 9, `radius ${p.radius}`);
    const lean = Math.sin(SPEC.tilt), d = Math.hypot(p.pos.x, p.pos.y, p.pos.z + 55 - p.lift);
    assert.ok(Math.abs(d - p.orbit) < 1e-9 && d >= 40 && d <= 70, `orbit ${d}`);
    assert.ok(off(p) >= d * Math.cos(SPEC.tilt) - 1e-9, 'round the axis');
    assert.ok(Math.abs(p.pos.z + 55) <= 30 + 70 * lean + 1e-9, `along it: ${p.pos.z}`);
  }
});

test('the same seed lays out the same debris', () => {
  const lay = () => { const pool = createDebris(32); holdDebris(pool, host(), SPEC, createRng(7)); return pool.pieces.filter((p) => p.alive).map((p) => p.pos.toArray()); };
  assert.deepEqual(lay(), lay());
});

test('an orbiting piece turns `turn` radians a second on its round, keeping its distance', () => {
  const pool = createDebris(32), hold = holdDebris(pool, host(), SPEC, createRng(2));
  const [p] = held(pool, hold), centre = new Vector3(0, 0, -55 + p.lift), before = p.pos.clone().sub(centre);
  run(pool, 1);
  const after = p.pos.clone().sub(centre);
  assert.ok(Math.abs(after.length() - before.length()) < 1e-6);
  assert.ok(Math.abs(after.angleTo(before) - 0.25) < 1e-3, `${after.angleTo(before)}`);
});

test('drawn in they close on `into` and shrink, and wholly in there is nothing there; one glowing stays out', () => {
  const pool = createDebris(32), hold = holdDebris(pool, host(), SPEC, createRng(10));
  const told = pickFling(pool, hold, new Vector3(400, 0, 0)), out = told.pos.clone(), p = held(pool, hold).find((q) => q !== told);
  const far = p.pos.distanceTo(new Vector3(0, 0, -60));
  hold.draw = 0.5;
  stepDebris(pool, 0);
  assert.ok(p.pos.distanceTo(new Vector3(0, 0, -60)) < 0.7 * far && p.radius < p.base && !inBall(p));
  hold.draw = 1;
  stepDebris(pool, 0);
  assert.ok(p.pos.distanceTo(new Vector3(0, 0, -60)) < 1e-9 && inBall(p));
  assert.ok(told.pos.distanceTo(out) < 1e-9 && !inBall(told));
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
  const centre = new Vector3(0, 0, -55 + p.lift), d = p.pos.distanceTo(centre);
  run(pool, 0.8);
  assert.ok(p.tell <= 1e-9 && p.mode === 'tell' && Math.abs(p.pos.distanceTo(centre) - d) < 1e-6, 'its tell runs out on its orbit, for the world to fling it');
});

test('a host with no piece left in its orbit picks none', () => {
  const pool = createDebris(32), hold = holdDebris(pool, host(), { ...SPEC, count: 1 }, createRng(5));
  assert.ok(pickFling(pool, hold, new Vector3(400, 0, 0)));
  assert.equal(pickFling(pool, hold, new Vector3(400, 0, 0)), null);
});

test('a flung piece flies straight at its speed for its life', () => {
  const pool = createDebris(32), hold = holdDebris(pool, host(), SPEC, createRng(6));
  const p = pickFling(pool, hold, new Vector3(400, 0, 0)), from = p.pos.clone(), dir = new Vector3(1, 0, 0);
  fling(p, dir, 140);
  assert.equal(p.mode, 'flung');
  assert.equal(p.life, 5);
  run(pool, 1);
  assert.ok(p.pos.distanceTo(from.clone().addScaledVector(dir, 140)) < 1e-6);
  assert.ok(p.prev.distanceTo(p.pos) > 0 && p.prev.distanceTo(p.pos) < 3, 'its last step is its segment');
  assert.ok(Math.abs(p.life - 4) < 1e-6);
  run(pool, 5);
  assert.equal(held(pool, hold).length, 9, 'none comes back of itself');
  assert.ok(p.alive && p.life <= 0, 'a spent piece is left for the world to break');
});

test('refilled, a hold is made up to its count, what was flung still flying, as far as the pool has room', () => {
  const pool = createDebris(11), hold = holdDebris(pool, host(), SPEC, createRng(8));
  const flung = [0, 1].map(() => pickFling(pool, hold, new Vector3(400, 0, 0)));
  for (const p of flung) fling(p, new Vector3(1, 0, 0), 140);
  held(pool, hold)[0].alive = false; // shot
  refillDebris(pool, hold);
  assert.equal(held(pool, hold).length, 9, 'the two flying take their slots');
  for (const p of flung) p.alive = false;
  refillDebris(pool, hold);
  assert.equal(held(pool, hold).length, 10);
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
  assert.equal(pool.pieces.filter((q) => q.alive).length, 1);
});
