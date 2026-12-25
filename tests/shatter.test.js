// Shatter and fuse as a part of its own (src/sim/shatter.js): where each ship lies in the whole, where the whole stands
// for them, the hull they pool and when they have met. No sim: a boss and its ships are just their places,
// how they are turned and their hulls.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { berthOf, fuseReady, pooledHull, wholeAt } from '../src/sim/shatter.js';

const RULE = Object.freeze({ meet: 6, line: 0.06 });
const ROLES = ['lancer', 'guard', 'splinter'];
const APART = { lancer: { at: [0, 0, -30] }, guard: { at: [0, -6, -26] }, splinter: { at: [0, 16, 60] } };
const turned = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 1.1);
const boss = (fusing = true) => ({ plan: { apart: APART }, split: { timer: 0, fusing }, flight: { position: new Vector3(100, 20, -300), quaternion: turned.clone() } });
/** Ship `n` (from 1), `off` its berth in `b`. */
const ship = (b, n, hull = 1, off = new Vector3(), alive = true) => {
  const s = { alive, role: ROLES[n - 1], flight: { position: new Vector3(), quaternion: turned.clone() }, dmg: { hull } };
  berthOf(b, s, s.flight.position).add(off);
  return s;
};

test("a ship's berth is its place in the boss as that stands and is turned", () => {
  const b = boss(), at = berthOf(b, { role: 'splinter' }, new Vector3());
  assert.ok(at.distanceTo(new Vector3(0, 16, 60).applyQuaternion(turned).add(b.flight.position)) < 1e-9);
});

test('the whole stands where its ships lie about it: in their berths, just where it is', () => {
  const b = boss(), ships = [1, 2, 3].map((n) => ship(b, n));
  assert.ok(wholeAt(b.plan, turned, ships, new Vector3()).distanceTo(b.flight.position) < 1e-9);
  ships[0].flight.position.x += 30;
  assert.ok(Math.abs(wholeAt(b.plan, turned, ships, new Vector3()).x - b.flight.position.x - 10) < 1e-9, 'and with each out of place, by their mean');
});

test('their pooled hull is the live ships\' hull summed', () => {
  const b = boss();
  assert.equal(pooledHull([ship(b, 1, 100), ship(b, 2, 50), ship(b, 3, 70, new Vector3(), false)]), 150);
  assert.equal(pooledHull([]), 0);
});

test('fusing ships are ready once every one is in its berth and in line with it', () => {
  const b = boss(), near = [1, 2, 3].map((n) => ship(b, n, 1, new Vector3(0, 5, 0)));
  assert.equal(fuseReady(b, near, RULE), true);
  assert.equal(fuseReady(b, [...near.slice(0, 2), ship(b, 3, 1, new Vector3(7, 0, 0))], RULE), false, 'one out of its place');
  const askew = ship(b, 1);
  askew.flight.quaternion.multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.1));
  assert.equal(fuseReady(b, [askew, ...near.slice(1)], RULE), false, 'one out of line');
  assert.equal(fuseReady(boss(false), near, RULE), false, 'not before they fuse');
});
