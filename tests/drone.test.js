// The wingman drone: flies beside the player and shoots the player's target.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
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

test('the drone goes when the player dies', () => {
  const sim = arena({ modules: [{ id: 'drone', level: 1 }] });
  press(sim, E);
  run(sim, 0.5, () => controls(sim));
  killPlayer(sim);
  assert.equal(sim.drone.active, false);
});
