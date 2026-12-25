// Arrangements (src/sim/volleys.js): the four bosses' design §1 and §6.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ARRANGEMENTS, drawArrangement, drawWay, placeShot } from '../src/sim/volleys.js';
import { createRng } from '../src/core/rng.js';

const names = Object.keys(ARRANGEMENTS);

test('the shapes: one, a fan of five, a string of six, a ring of eight round a safe middle, a curtain of eight with a door', () => {
  assert.deepEqual(names.map((n) => [n, ARRANGEMENTS[n].ways[0].shots.length, ARRANGEMENTS[n].from]),
    [['single', 1, 1], ['fan', 5, 1], ['string', 6, 1], ['ring', 8, 2], ['curtain', 8, 3]]);
  assert.deepEqual(ARRANGEMENTS.string.ways[0].shots.map((s) => +s[2].toFixed(2)), [0, 0.22, 0.44, 0.66, 0.88, 1.1]);
  for (const [a, u] of ARRANGEMENTS.ring.ways[0].shots) assert.ok(Math.abs(Math.hypot(a, u) * ARRANGEMENTS.ring.gap - 45) < 1e-9);
  assert.equal(ARRANGEMENTS.curtain.ways.length, 6);
  for (const way of ARRANGEMENTS.curtain.ways) {
    const taken = new Set(way.shots.map(([a, u]) => `${a},${u}`));
    const holes = [-1.5, -0.5, 0.5, 1.5].flatMap((a) => [-1, 0, 1].map((u) => [a, u])).filter(([a, u]) => !taken.has(`${a},${u}`));
    assert.equal(holes.length, 4);
    assert.equal(new Set(holes.map((h) => h[0])).size * new Set(holes.map((h) => h[1])).size, 4, 'the holes are one 2 by 2 door');
  }
});

test('never the same arrangement twice running, nor the curtain\'s door in the same column', () => {
  const rng = createRng(1);
  let last = null, way = null;
  const seen = new Set();
  for (let i = 0; i < 400; i++) {
    const name = drawArrangement(names, rng, last);
    assert.notEqual(name, last);
    seen.add(name);
    last = name;
    const next = drawWay(ARRANGEMENTS.curtain, rng, way);
    if (way) assert.notEqual(next.column, way.column);
    way = next;
  }
  assert.equal(seen.size, names.length);
  assert.equal(drawArrangement(['single'], rng, 'single'), 'single', 'with one open there is no other to draw');
});

test('a shot is placed in the plane square to the line from the muzzle, across along your path and up upward', () => {
  const from = new Vector3(), aim = new Vector3(0, 0, -300), path = new Vector3(20, 0, -50), out = new Vector3();
  placeShot(aim, from, path, [2, 1], 30, out);
  assert.deepEqual(out.toArray().map(Math.round), [60, 30, -300]);
  const east = new Vector3(300, 0, 0); // and straight east of the muzzle, with no path at all
  placeShot(east, from, new Vector3(), [1, 0], 30, out);
  assert.ok(Math.abs(out.distanceTo(east) - 30) < 1e-9 && Math.abs(out.x - 300) < 1e-9, 'a shape never falls onto its middle');
  placeShot(aim, from, new Vector3(0, 0, -50), [1, 1], 30, out); // flying straight at it or away, there is no path across
  assert.ok(Math.abs(out.z + 300) < 1e-9 && Math.abs(out.distanceTo(aim) - 30 * Math.SQRT2) < 1e-9);
});
