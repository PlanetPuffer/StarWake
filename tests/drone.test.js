// The wingman drone: flies beside the player and shoots the player's target.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Vector3 } from 'three';
import { DRONE_RADIUS } from '../src/gen/droneplan.js';
import { forwardOf, rightOf, upOf } from '../src/sim/flight.js';
import { DT, arena, controls, dartAhead, killPlayer, placeAhead, run } from './simkit.js';

const E = { modules: [true, false] };
const F = { modules: [false, true] };
const press = (sim, keys) => [...run(sim, DT, () => controls(sim)), ...run(sim, DT, () => controls(sim, keys))];
const droneShots = (events) => events.filter((e) => e.type === 'shot' && e.drone === true);

/** Where the drone keeps station: 7 right, 3 up and 6 back of the player, in the player's frame. */
function station(sim) {
  const p = sim.player.flight;
  return p.position.clone()
    .addScaledVector(rightOf(p.quaternion, new Vector3()), 7)
    .addScaledVector(upOf(p.quaternion, new Vector3()), 3)
    .addScaledVector(forwardOf(p.quaternion, new Vector3()), -6);
}

test('the drone flies beside the player for its duration', () => {
  const sim = arena({ modules: [{ id: 'drone', level: 1 }] });
  assert.equal(sim.drone.active, false);
  press(sim, E);
  run(sim, 1, () => controls(sim, { throttle: 1 }));
  assert.equal(sim.drone.active, true);
  const off = sim.drone.pos.distanceTo(station(sim));
  assert.ok(off < 3, `the drone is ${off} from its station`);
  run(sim, 14.1, () => controls(sim));
  assert.equal(sim.drone.active, false, 'gone when the module runs out');
});

test("the drone shoots the player's target and its bolts count for the player", () => {
  const sim = arena({ modules: [{ id: 'drone', level: 1 }] });
  const dart = dartAhead(sim, 200);
  const hold = () => (placeAhead(sim, dart, 200), controls(sim)); // the dart stays 200 ahead
  press(sim, E);
  const ev = run(sim, 3, hold);
  assert.ok(droneShots(ev).length >= 8, `${droneShots(ev).length} drone shots`);
  assert.ok(dart.dmg.hull < 1000, 'the dart was hit');
  dart.dmg.hull = 5;
  run(sim, 1, hold);
  assert.equal(dart.alive, false);
  assert.equal(sim.kills, 1);
});

test("the drone's bolts leave its nose, a craft's radius ahead of it along the shot", () => {
  const sim = arena({ modules: [{ id: 'drone', level: 1 }] });
  const dart = dartAhead(sim, 200);
  press(sim, E);
  let shots = 0;
  for (let i = 0; i < Math.round(2 / DT); i++) {
    for (const e of droneShots(run(sim, DT, () => (placeAhead(sim, dart, 200, 30), controls(sim))))) {
      shots++;
      const from = sim.drone.pos.clone().addScaledVector(e.dir, DRONE_RADIUS);
      assert.ok(e.pos.distanceTo(from) < 1e-9, `${e.pos.distanceTo(sim.drone.pos).toFixed(3)} from its centre`);
    }
  }
  assert.ok(shots >= 4, `${shots} drone shots`);
});

test('the drone holds fire while the player is cloaked', () => {
  const sim = arena({ moduleSlots: 2, modules: [{ id: 'drone', level: 1 }, { id: 'cloak', level: 1 }] });
  const dart = dartAhead(sim, 200);
  const hold = () => (placeAhead(sim, dart, 200), controls(sim));
  press(sim, E);
  press(sim, F);
  assert.equal(sim.player.cloaked, true);
  assert.deepEqual(droneShots(run(sim, 3.5, hold)), []);
  assert.ok(droneShots(run(sim, 2, hold)).length > 0, 'it opens up again once the cloak ends');
});

test('the drone does not fire beyond its range or with no target', () => {
  const far = arena({ modules: [{ id: 'drone', level: 1 }] });
  const dart = dartAhead(far, 600);
  press(far, E);
  const ev = run(far, 2, () => (placeAhead(far, dart, 600), controls(far)));
  assert.ok(far.player.target, 'the dart is the player’s target');
  assert.deepEqual(droneShots(ev), [], 'past 450');
  const none = arena({ modules: [{ id: 'drone', level: 1 }] });
  press(none, E);
  assert.deepEqual(droneShots(run(none, 2, () => controls(none))), []);
});

test('the drone names the ship it can fire on, so the view faces it: on every step in range, fired or not, and only then', () => {
  const sim = arena({ moduleSlots: 2, modules: [{ id: 'drone', level: 1 }, { id: 'cloak', level: 1 }] });
  const dart = dartAhead(sim, 200);
  press(sim, E);
  let fired = 0;
  for (let k = 0; k < 180; k++) {
    const ev = run(sim, DT, () => (placeAhead(sim, dart, k < 120 ? 200 : 600), controls(sim)));
    if (droneShots(ev).length) fired++;
    // Between shots too: a name held only on the steps it fires would swing the craft back to its motion between them.
    assert.equal(sim.drone.target, k < 120 ? dart : null, `step ${k}: ${k < 120 ? 'in range' : 'past its range'}`);
  }
  assert.ok(fired > 5 && fired < 120, `${fired} of 120 steps in range fired`);
  placeAhead(sim, dart, 200);
  run(sim, DT, () => controls(sim));
  assert.equal(sim.drone.target, dart);
  press(sim, F);
  assert.ok(sim.player.cloaked);
  assert.equal(sim.drone.target, null, 'not while you cloak');
  dart.alive = false;
  assert.equal(droneShots(run(sim, DT, () => controls(sim))).length, 0);
  assert.equal(sim.drone.target, null, 'not a dead target');
  killPlayer(sim);
  assert.equal(sim.drone.target, null, 'nor once it is gone');
});

test('the drone goes when the player dies', () => {
  const sim = arena({ modules: [{ id: 'drone', level: 1 }] });
  press(sim, E);
  run(sim, 0.5, () => controls(sim));
  killPlayer(sim);
  assert.equal(sim.drone.active, false);
});

// The drone's flight and fire over a turning chase, fingerprinted on main before its redraw (allies PR 5): the
// redraw is render-only, so this trace never moves.
const DRONE_TRACE = 'b5ae7434a44459ef';

test("the drone's flight and fire are as they were before its redraw", () => {
  const sim = arena({ modules: [{ id: 'drone', level: 1 }] });
  const dart = dartAhead(sim, 200);
  press(sim, E);
  const trace = [];
  let shots = 0;
  for (let k = 0; k < 360; k++) {
    const ev = run(sim, DT, () => {
      if (k < 240) placeAhead(sim, dart, 200, 30);
      const q = sim.player.flight.quaternion;
      const aimDir = forwardOf(q, new Vector3()).addScaledVector(rightOf(q, new Vector3()), 0.5 * Math.sin(k / 40))
        .addScaledVector(upOf(q, new Vector3()), 0.3 * Math.cos(k / 55)).normalize();
      return controls(sim, { aimDir, throttle: k < 180 ? 1 : 0.2 });
    });
    shots += droneShots(ev).length;
    trace.push(sim.drone.active, ...sim.drone.pos.toArray().map((v) => v.toFixed(4)), droneShots(ev).length);
  }
  assert.ok(shots > 5, `${shots} drone shots: the trace covers its fire`);
  const hash = createHash('sha256').update(trace.join(',')).digest('hex').slice(0, 16);
  assert.equal(hash, DRONE_TRACE);
});
