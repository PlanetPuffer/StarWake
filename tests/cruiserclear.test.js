// What a cruiser that leads a wave keeps clear of (src/sim/ring.js wayOn): every big solid thing of its sector, the bodies and a
// dead ship alike. It goes round what lies between it and you, and neither runs into it nor stops at it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { hullGap } from '../src/sim/boss.js';
import { ballsOf } from '../src/sim/deadship.js';
import { RING } from '../src/sim/ring.js';
import { DESIGNS, flyClear } from './cruiserclearkit.js';
import { DT, arena, controls } from './simkit.js';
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
  test(`${design}: with you in a dead ship it goes round it, never into it nor still beside it, and no lane or lamp's line goes on past a wall of it`, () => {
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

  if (design !== 'crescent') test(`${design}: with a planet between you it comes round it, and never stands still`, () => {
    for (const seed of [1, 2, 4]) {
      const r = flyClear({ design, way: 'planet', seed, from: 'nose', wreck: false, seconds: 150 });
      assert.ok(r.body > 0, `seed ${seed}: ${r.body.toFixed(0)} from a body's harm`);
      assert.ok(r.still < FEW, `seed ${seed}: still for ${r.still.toFixed(0)} s`);
    }
  });
}

test('the Crescent, left by a charge with a planet between it and the ring it goes, comes round it and is back on its ring', () => {
  let met = 0;
  for (let seed = 1; seed <= 12 && met < 3; seed++) {
    const sim = arena({}, {}, seed), planet = sim.bodies.find((b) => b.kind === 'planet' && b.pos.length() - b.radius > RING);
    if (!planet) continue;
    met++;
    const c = sim.callCrescent(planet.pos.clone().negate()), f = c.flight, was = new Vector3();
    while (c.arrival > 0) sim.step(DT, controls(sim));
    f.position.copy(planet.pos).setLength(planet.pos.length() + planet.radius + 320);
    f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), planet.pos.clone().negate().normalize());
    c.charge.back = true;
    let still = 0, most = 0, back = false;
    for (let i = 0; i < 240 / DT && !back; i++) {
      was.copy(f.position);
      sim.player.flight.position.set(0, 4000, 0); // too far off to charge at
      sim.step(DT, controls(sim));
      sim.drainEvents();
      still = f.position.distanceTo(was) < 0.5 * DT ? still + DT : 0;
      most = Math.max(most, still);
      if (i % 30 === 0) assert.ok(hullGap(c, planet.pos) > planet.radius, `seed ${seed}: into it`);
      back = Math.abs(f.position.length() - RING) < 60;
    }
    assert.ok(most < FEW, `seed ${seed}: still for ${most.toFixed(0)} s`);
    assert.ok(back, `seed ${seed}: it is ${f.position.length().toFixed(0)} from the middle`);
  }
  assert.ok(met > 0);
});
