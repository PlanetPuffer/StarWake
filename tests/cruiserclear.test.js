// What a cruiser that leads a wave keeps clear of (src/sim/ring.js wayOn): every big solid thing of its sector, the bodies and a
// dead ship alike. It goes round what lies between it and you, and neither runs into it nor stops at it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ballsOf } from '../src/sim/deadship.js';
import { DESIGNS, flyClear } from './cruiserclearkit.js';
import { wreckSim } from './wreckkit.js';

const FEW = 3; // seconds

test("a dead ship's balls hold all of it", () => {
  for (const seed of [1, 2, 3]) {
    const { ship } = wreckSim({ seed }), balls = ballsOf(ship);
    for (const { center, half, turn } of ship.plan.solids) {
      const at = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new Vector3(x * half[0], y * half[1], z * half[2]))));
      for (const v of at) {
        if (turn) v.applyQuaternion(turn);
        v.add(new Vector3(...center)).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
      }
      assert.ok(balls.some((b) => at.every((v) => v.distanceTo(b.pos) <= b.harm + 1e-6)));
    }
  }
});

for (const design of DESIGNS) {
  test(`${design}: with you in a dead ship it goes round it, never into it nor still beside it, and the wreck's walls stop its fire`, () => {
    let near = Infinity, stopped = 0;
    for (const [seed, way] of [[1, 'through'], [2, 'hiding'], [3, 'through']]) {
      const r = flyClear({ design, way, seed }), who = `seed ${seed}, ${way}`;
      assert.ok(r.gap > 0, `${who}: ${r.gap.toFixed(0)} from the wreck`);
      assert.ok(r.body > 0, `${who}: ${r.body.toFixed(0)} from a body's harm`);
      assert.ok(r.still < FEW, `${who}: still for ${r.still.toFixed(0)} s`);
      assert.equal(r.through, 0, `${who}: ${r.through} of its lines went on past a wall`);
      near = Math.min(near, r.gap);
      stopped += r.stopped;
    }
    if (design === 'crescent') return; // it goes round the middle, wherever you are, and has no such line
    assert.ok(near < 200, `it came no nearer the wreck than ${near.toFixed(0)}`);
    assert.ok(stopped > 0);
  });

  test(`${design}: with a planet between you it comes round it, and never stands still`, () => {
    for (const seed of [1, 2, 4]) {
      const r = flyClear({ design, way: 'planet', seed, from: 'nose', wreck: false, seconds: 150 });
      assert.ok(r.body > 0, `seed ${seed}: ${r.body.toFixed(0)} from a body's harm`);
      assert.ok(r.still < FEW, `seed ${seed}: still for ${r.still.toFixed(0)} s`);
    }
  });
}
