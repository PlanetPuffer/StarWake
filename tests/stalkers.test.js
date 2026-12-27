// The stalkers' models (src/gen/shipkit/stalkers.js), their legs (legs.js) and their leap over a wall (stalkerleap.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { planVehicle } from '../src/gen/shipplan.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { bend, footAt, reach, sunk } from '../src/gen/shipkit/legs.js';
import { DRIVEN, createMoves, restState } from '../src/gen/shipkit/motion.js';
import { LEAP, WHEN, leapAt, leaping } from '../src/gen/shipkit/stalkerleap.js';
import { ATTACKERS } from '../src/gen/shipkit/vehicles.js';
import { createPivots, gunPoint } from '../src/sim/pivots.js';

const SIDES = ['hegemony', 'compact'], state = (more) => ({ ...restState(), ...DRIVEN(), ...more });
const WALL = { high: 18, out: 11, in: -8.6 }; // the highest a wall is, and where its two faces are from its line
const drawn = Object.fromEntries(SIDES.map((side) => {
  const def = ATTACKERS[`${side} stalker`], k = createKit();
  def.draw(k);
  const { position, part } = k.finish({ shade: false }).attributes, moves = createMoves(k.parts), p = new Vector3();
  /** Every corner of it in state `s`, one after another, to `each`. */
  const corners = (s, each) => { moves.set(s); for (let i = 0; i < position.count; i++) each(moves.carry(p.fromBufferAttribute(position, i), part.getX(i)), part.getX(i)); };
  const box = (s) => { const lo = [9e9, 9e9, 9e9], hi = [-9e9, -9e9, -9e9]; corners(s, (q) => [q.x, q.y, q.z].forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); })); return { lo, hi, size: hi.map((v, i) => v - lo[i]) }; };
  return [side, { def, rig: def.rig, parts: k.parts, corners, box }];
}));

for (const side of SIDES) {
  const { def, rig, corners, box } = drawn[side];

  test(`${side}: a foot that is down stays on its spot of ground at any speed, stopping and starting, and always reaches it`, () => {
    const at = [0, 0, 0], held = [];
    let walk = 0, steps = 0;
    for (let i = 0; i < 3000; i++) {
      const speed = 5 + 5 * Math.sin(i / 170), stride = Math.min(1, speed / 3);
      walk += speed / 100;
      for (let n = 0; n < 4; n++) {
        const s = state({ walk, stride }), [x, y, z] = footAt(rig, n, s, at).map((v) => v * rig.size), p = (walk / rig.size / rig.step + rig.beat[n]) % 1, turn = Math.floor(walk / rig.size / rig.step + rig.beat[n]);
        assert.ok(reach(rig, rig.legs[n], at, bend()).far < 0.97, `leg ${n} is drawn out straight`);
        if (p >= rig.down) { assert.ok(y >= rig.legs[n].foot[1] * rig.size - 1e-9); held[n] = null; continue; }
        const spot = [x, y, z - walk]; // on the ground: it walks toward -z
        if (held[n]?.turn === turn) spot.forEach((v, j) => assert.ok(Math.abs(v - held[n].spot[j]) < 1e-6, `foot ${n} slid`)); else { held[n] = { turn, spot }; steps++; }
      }
    }
    assert.ok(steps > 40);
  });

  test(`${side}: what is drawn of its feet is on the ground, standing, walking, crouched, risen and folded`, () => {
    for (const dials of [{}, { walk: 2.3 }, { walk: 5, low: rig.crouch * rig.size }, { low: -rig.push * rig.size }, { tuck: 1 }, { tuck: 0.5 }]) {
      const s = state(dials), { lo } = box(s);
      assert.ok(Math.abs(lo[1] - sunk(rig, s)) < 0.25, `${JSON.stringify(dials)}: its lowest is ${lo[1].toFixed(2)}, not ${sunk(rig, s).toFixed(2)}`);
    }
  });

  test(`${side}: planned as the other vehicles are, its shots leaving the barrels that are drawn`, () => {
    const plan = planVehicle(createRng(1), side, 'stalker'), ship = { plan, pivots: createPivots(plan), flight: { position: new Vector3(), quaternion: { x: 0, y: 0, z: 0, w: 1 } } };
    assert.equal(plan.design, `${side} stalker`);
    assert.equal(plan.foot, def.foot);
    assert.equal(plan.pivots.length, 2);
    assert.equal(plan.guns.length, def.main + 2);
    assert.equal(ship.plan.radius.toFixed(2), '8.60');
    // The nearest of what is drawn to each muzzle.
    def.guns.forEach((g, n) => { let near = Infinity; corners(state(), (p) => { near = Math.min(near, p.distanceTo(new Vector3(...g))); }); assert.ok(near < 0.9, `gun ${n}: ${near.toFixed(2)} off`); });
  });

  test(`${side}: its jets' mouths are where they are drawn once swung down`, () => {
    const way = new Vector3(...def.jets.way), d = new Vector3();
    for (const m of def.jets.at) {
      let rim = 0, past = 0; // the corners of its mouth's rim, and any of its jet further out along its fire
      corners(state({ jet: 1 }), (p) => { const out = d.copy(p).sub(new Vector3(...m)).dot(way), off = d.addScaledVector(way, -out).length(); if (Math.abs(out) < 0.03 && Math.abs(off - def.jets.r) < 0.15) rim++; if (off < def.jets.r * 1.3 && out > 0.03 && out < 1.5) past++; });
      assert.ok(rim >= 8 && past === 0, `${m}: ${rim} on its rim, ${past} past it`);
    }
    assert.ok(def.jets.way[1] < -0.9);
  });

  test(`${side}: it clears the highest wall by two units, every corner of it, from the ground to the ground, and leaves and meets it on its feet`, () => {
    const out = leaping(), p = new Vector3();
    let least = Infinity;
    for (let t = 0; t <= WHEN.up; t += 0.05) {
      leapAt(rig, t, out);
      const s = state({ low: out.low, tuck: out.tuck, jet: out.jet }), c = Math.cos(out.lean), n = Math.sin(out.lean), flying = t > WHEN.go && t < WHEN.land;
      let lowest = Infinity;
      corners(s, (q) => {
        p.set(q.x, def.foot + (q.y - def.foot) * c - q.z * n, (q.y - def.foot) * n + q.z * c);
        const u = out.along + p.z, y = out.up + p.y;
        lowest = Math.min(lowest, y);
        if (u < WALL.out + 1 && u > WALL.in - 1) least = Math.min(least, y - WALL.high);
      });
      assert.ok(lowest > (flying ? -0.1 : -0.25) , `${t.toFixed(2)}: ${lowest.toFixed(2)} into the ground`);
      if (!flying) assert.ok(lowest < 0.25, `${t.toFixed(2)}: ${lowest.toFixed(2)} off the ground`);
    }
    assert.ok(least >= 2, `${least.toFixed(2)} over the wall`);
  });

  test(`${side}: the leap never jumps: its body and its feet go on from where they were`, () => {
    const at = (t) => { const o = leapAt(rig, t, leaping(), 3), feet = rig.legs.map((_, n) => footAt(rig, n, state({ low: o.low, tuck: o.tuck }), [0, 0, 0]).map((v) => v * rig.size)); return [o.along, o.up, ...feet.map((f) => o.up + f[1]), ...feet.map((f) => o.along + f[2])]; };
    for (let t = 0.002, was = at(0); t < WHEN.up + 0.1; t += 0.002) { const now = at(t); now.forEach((v, i) => assert.ok(Math.abs(v - was[i]) < 0.25, `${i} jumps ${(v - was[i]).toFixed(2)} at ${t.toFixed(3)}`)); was = now; }
    const end = leapAt(rig, WHEN.up, leaping(), 3);
    assert.deepEqual([end.along, end.up, end.low, end.tuck, end.jet, end.burn, end.lean], [LEAP.to, 3, 0, 0, 0, 0, 0]);
  });

  test(`${side}: folded, it fits in its dropship`, () => {
    const ROOM = { hegemony: [17.2, 12.6, 54], compact: [38.2, 14.8, 25] }[side], s = state({ tuck: 1 }), { size } = box(s); // wide, high and long: their holds, by the home-planet design
    size.forEach((v, i) => assert.ok(v < ROOM[i] - 1, `${v.toFixed(1)} of ${ROOM[i]}`));
  });

  test(`${side}: nothing is made as it moves`, () => {
    const s = state({ stride: 1 }), out = leaping(), pose = (i) => { s.walk = i * 0.01; leapAt(rig, (i % 490) / 100, out); s.low = out.low; s.tuck = out.tuck; for (const p of drawn[side].parts) p.pose(s); };
    for (let i = 0; i < 20000; i++) pose(i);
    // Asked again till it is under, a hundred times at most: a run may have a collection in it, and on a busy machine the engine is late to compile all of this for good, till when every number it
    // hands on takes room (1,000 and more a frame; 91 after). What the code itself makes never goes. (Those few numbers from the leap are the engine's own; one array or object a leg would be over a thousand.)
    let made = Infinity;
    for (let k = 0; k < 100 && made >= 400000; k++) { const was = process.memoryUsage().heapUsed; for (let i = 0; i < 2000; i++) pose(i); made = Math.min(made, Math.abs(process.memoryUsage().heapUsed - was)); }
    assert.ok(made / 2000 < 200, `${(made / 2000).toFixed(0)} bytes a frame`);
  });
}
