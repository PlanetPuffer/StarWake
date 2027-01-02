import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { createSpatialGrid, reachesSphere, segmentSphereHit } from '../src/sim/collision.js';

const v = (x, y, z) => new Vector3(x, y, z);

test('grid query returns nearby items once and skips far ones', () => {
  const g = createSpatialGrid(10);
  const a = { id: 'a' }, b = { id: 'b' }, c = { id: 'c' }, big = { id: 'big' };
  g.insert(a, v(0, 0, 0), 1);
  g.insert(b, v(5, 0, 0), 1);
  g.insert(c, v(500, 0, 0), 1);
  g.insert(big, v(0, 0, 0), 35); // spans many cells
  const found = g.query(v(0, 0, 0), 10);
  assert.ok(found.includes(a) && found.includes(b) && found.includes(big));
  assert.ok(!found.includes(c));
  assert.equal(new Set(found).size, found.length);
});

test('grid clear empties it', () => {
  const g = createSpatialGrid(10);
  g.insert({}, v(0, 0, 0), 1);
  g.clear();
  assert.equal(g.query(v(0, 0, 0), 50).length, 0);
});

test('segmentSphereHit: a segment through the sphere hits at t in [0,1]', () => {
  const t = segmentSphereHit(v(0, 0, 10), v(0, 0, -10), v(0, 0, 0), 2);
  assert.ok(Math.abs(t - 0.4) < 1e-9);
});

test('segmentSphereHit: a miss returns null', () => {
  assert.equal(segmentSphereHit(v(5, 0, 10), v(5, 0, -10), v(0, 0, 0), 2), null);
  assert.equal(segmentSphereHit(v(0, 0, 10), v(0, 0, 5), v(0, 0, 0), 2), null);
});

test('segmentSphereHit: starting inside returns 0', () => {
  assert.equal(segmentSphereHit(v(0, 0, 1), v(0, 0, -10), v(0, 0, 0), 2), 0);
});

test('segmentSphereHit: a zero-length segment outside returns null', () => {
  assert.equal(segmentSphereHit(v(0, 0, 5), v(0, 0, 5), v(0, 0, 0), 2), null);
});

test('a box query finds what overlaps the box and nothing far from it', () => {
  const g = createSpatialGrid(20);
  const a = { id: 'a' }, b = { id: 'b' }, c = { id: 'c' };
  g.insert(a, v(100, 0, 0), 5);
  g.insert(b, v(-30, 8, 210), 2);
  g.insert(c, v(0, 300, 0), 5);
  const found = g.queryBox(v(-40, -10, -10), v(96, 10, 220));
  assert.ok(found.includes(a) && found.includes(b), 'a reaches into it; b is inside');
  assert.ok(!found.includes(c));
});

test('a line query finds whatever the line meets, wherever it runs, and leaves out most of what a query round it takes in', () => {
  const g = createSpatialGrid(90), rng = createRng(7), rocks = Array.from({ length: 300 }, (_, id) => ({ id, pos: v(...[0, 1, 2].map(() => rng.range(-900, 900))), radius: rng.range(3, 60) }));
  for (const r of rocks) g.insert(r, r.pos, r.radius);
  let met = 0, found = 0, round = 0;
  for (let i = 0; i < 400; i++) {
    const [a, b] = [0, 1].map(() => v(...[0, 1, 2].map(() => rng.range(-1100, 1100)))), near = g.queryLine(a, b);
    assert.equal(new Set(near).size, near.length, 'each once');
    for (const r of rocks) if (segmentSphereHit(a, b, r.pos, r.radius) !== null) { met++; assert.ok(near.includes(r)); }
    found += near.length;
    round += g.query(a.clone().add(b).multiplyScalar(0.5), a.distanceTo(b) / 2).length;
  }
  assert.ok(met > 60 && found < round / 2, `${met} met, ${found} found, ${round} round it`);
});

test('reachesSphere says whether segmentSphereHit finds a hit', () => {
  const rng = createRng(5).fork('reaches');
  const at = (r) => new Vector3(rng.range(-r, r), rng.range(-r, r), rng.range(-r, r));
  let hits = 0;
  for (let i = 0; i < 20000; i++) {
    const p0 = at(20), p1 = rng.chance(0.05) ? p0.clone() : at(20), c = at(10), r = rng.range(0, 12), hit = segmentSphereHit(p0, p1, c, r) !== null;
    assert.equal(reachesSphere(p0, p1, c, r), hit);
    if (hit) hits++;
  }
  assert.ok(hits > 2000 && hits < 18000, `${hits} hits`);
});

test('a grid emptied finds nothing, and what is put in after it is found', () => {
  const g = createSpatialGrid(10), a = { id: 'a' }, b = { id: 'b' };
  assert.deepEqual(g.query(v(0, 0, 0), 5), [], 'before anything is in it');
  g.insert(a, v(0, 0, 0), 1);
  assert.deepEqual(g.query(v(0, 0, 0), 5), [a]);
  g.clear();
  assert.deepEqual(g.query(v(0, 0, 0), 5), []);
  g.insert(b, v(0, 0, 0), 1);
  assert.deepEqual(g.query(v(0, 0, 0), 5), [b]);
  assert.deepEqual(g.queryBox(v(-5, -5, -5), v(5, 5, 5), [a]), [a, b], 'onto what was found before');
});

test('what a grid follows is found where it is now, once, whatever is cleared, by every kind of query', () => {
  const g = createSpatialGrid(10), a = { pos: v(0, 0, 0), radius: 12 }, b = { pos: v(200, 0, 0), radius: 1 };
  g.follow([a, b]);
  assert.deepEqual(g.query(v(0, 0, 0), 15), [a]);
  a.pos.set(-300, 40, 7);
  g.clear();
  assert.deepEqual(g.query(v(0, 0, 0), 15), []);
  assert.deepEqual(g.query(v(-290, 40, 7), 1), [a]);
  assert.deepEqual(g.queryLine(v(-300, 0, 0), v(-300, 90, 9)), [a]);
  assert.deepEqual(g.queryBox(v(-400, 0, -9), v(300, 60, 9)), [a, b]);
});
