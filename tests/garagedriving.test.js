// The Garage's vehicles as they are drawn driving (src/render/base/driving.js): the parked meshes themselves, each at every moment where its way has it (sim/garageways.js),
// from its place to its post and back, with its treads or fans, its lamps, the lift and the gate; and nothing left of it when the base changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDriving } from '../src/render/base/driving.js';
import { garaged, parkedVehicle } from '../src/render/base/garaged.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { LEAF, rollHome, rollOut } from '../src/sim/garageways.js';

const DT = 1 / 30, WHITE = new THREE.Color(1, 1, 1);
/** `state` stood, with its `cars` by their place in the line, its three moving pieces, and `run(seconds)`, that says how many frames had anything move. */
function stood(state = BASE_STATES.garage3) {
  const driving = createDriving(), pieces = [0, -1, 1].map((by) => ({ by, mesh: new THREE.Object3D() })), all = {
    driving, pieces, time: 0, cars: [],
    stand(s) { all.cars = []; for (const v of garaged(s)) all.cars[v.i] = parkedVehicle(v); driving.stand(s, all.cars, pieces); },
    run(seconds) { let moved = 0; for (let t = 0; t < seconds - 1e-9; t += DT) if (driving.step(all.time += DT)) moved++; return moved; },
  };
  all.stand(state);
  driving.step(0);
  return all;
}
const where = ({ ship: { position: p } }) => [p.x, p.y, p.z];
const near = (a, b, most, at) => assert.ok(Math.hypot(...a.map((v, i) => v - b[i])) < most, `${at}: ${a.map((v) => v.toFixed(2))} against ${b.map((v) => v.toFixed(2))}`);
const silent = { wakes() {}, rolls() {}, lift() {}, gate() {} };

test('the parked meshes go themselves, from where they stand to their posts, and home to where the base as the fight left it has them', () => {
  const base = stood(), { vehicles } = BASE_STATES.garage3, starts = base.cars.map(where), way = rollOut(3, vehicles, 'north'), o = {};
  assert.equal(base.run(1), 0, 'nothing moves before the alarm');
  const lasts = base.driving.out('north');
  assert.ok(Math.abs(lasts - way.over) < 1e-9);
  assert.ok(base.run(1) > 0);
  way.runs.filter((r) => r.leaves > 3).forEach((r) => near(where(base.cars[r.i]), starts[r.i], 0.01, `${r.id} waits its turn`));
  for (let t = 1; t < lasts + 5; t += 1) {
    for (const r of way.runs) { way.at(r.i, t, o); near(where(base.cars[r.i]), [o.x, o.y + base.cars[r.i].foot, o.z], 1.1, `${r.id} at ${t}`); }
    base.run(1);
  }
  way.runs.forEach((r) => near(where(base.cars[r.i]).filter((_, k) => k !== 1), [r.post.x, r.post.z], 0.05, `${r.id} at its post`));
  assert.equal(base.run(2), 0, 'at their posts no shadow has to be drawn anew');
  const after = vehicles.map((v, i) => (i === 2 ? { ...v, hull: 0.4 } : v)), back = base.driving.home(after);
  assert.ok(Math.abs(back - rollHome(3, after, way).over) < 1e-9);
  base.run(back + 4);
  for (const v of garaged({ ...BASE_STATES.garage3, vehicles: after })) near(where(base.cars[v.i]), [v.at[0], v.at[1] + base.cars[v.i].foot, v.at[2]], 0.01, `${v.id} home`);
  assert.equal(base.run(1), 0);
  assert.deepEqual(base.pieces.map(({ mesh }) => mesh.position.length() < 1e-6), [true, true, true]);
});

test('the lift goes down for who drives off it and up behind it, down again for the hurt one that comes, and up with it; the gate opens and shuts', () => {
  const base = stood(BASE_STATES.garageheavy), [lift, left, right] = base.pieces.map(({ mesh }) => mesh.position), seen = [], step = () => { base.run(0.1); return lift.y; };
  const lasts = base.driving.out('west');
  let last = 0, least = 0;
  for (let t = 0; t < lasts + 5; t += 0.1) { const y = step(); seen.push(Math.abs(y - last)); last = y; least = Math.min(least, y); assert.ok(Math.abs(left.x + right.x) < 1e-9); }
  assert.ok(least < -4.8 && Math.abs(last) < 1e-6 && Math.max(...seen) < 0.35, 'down, up again, and never at once');
  assert.ok(Math.abs(Math.hypot(left.x, left.z) - Math.abs(LEAF.shut)) < 1e-6, 'shut behind the last');
  const home = base.driving.home(BASE_STATES.garageheavy.vehicles.map((v, i) => (i ? v : { ...v, hull: 0.3 })));
  least = 0; seen.length = 0;
  for (let t = 0; t < home + 5; t += 0.1) { const y = step(); seen.push(Math.abs(y - last)); last = y; least = Math.min(least, y); }
  assert.ok(least < -4.8 && Math.abs(last) < 1e-6 && Math.max(...seen) < 0.35, 'down for it, and up with it');
});

test('its treads run the way it goes, its lamps come up before it leaves and go down once it is home', () => {
  const base = stood(BASE_STATES.garage2), { vehicles } = BASE_STATES.garage2, way = rollOut(2, vehicles, 'west'), lampOf = (c) => { let u = null; c.ship.traverse(({ material }) => { u ??= material?.userData.u; }); return u.uLamp.value; };
  base.driving.out('west');
  const [first] = way.runs, c = base.cars[first.i], state = c.ship.userData.state;
  base.run(1);
  assert.ok(lampOf(c) > 2.5 && state.walk > 0);
  base.run(way.over + 3);
  const far = state.walk;
  const home = base.driving.home();
  let backed = false;
  for (let t = 0, was = 0; t < home; t += 0.1) { base.run(0.1); if (state.walk < was - 1e-6) backed = true; was = state.walk; }
  assert.ok(far > 0 && backed, 'backing off its post they run back');
  base.run(3);
  assert.ok(Math.abs(lampOf(c) - 1.5) < 1e-6);
});

test('what is drawn anew on the way stays on it; a Garage broken or gone ends it, with its pieces where they were', () => {
  const base = stood();
  base.driving.out('east');
  base.run(20);
  const was = base.cars.map(where);
  base.stand(BASE_STATES.garage3);
  base.cars.forEach((c, i) => near(where(c), was[i], 0.6, `car ${i}`));
  assert.ok(base.run(1) > 0);
  base.stand(BASE_STATES.garagebroken);
  assert.equal(base.run(1), 0);
  assert.ok(base.pieces.every(({ mesh }) => mesh.position.length() < 1e-6));
  assert.equal(base.driving.out('east'), 0);
  assert.equal(base.driving.home(), 0);
  base.stand(BASE_STATES.full);
  assert.equal(base.driving.out('west'), 0, 'a base without one sends nobody');
});

test('they raise dust in the open only, and are heard: each as it wakes, the lift, the gate', () => {
  const base = stood(BASE_STATES.garagehurt), heard = { wakes: 0, rolls: 0, lift: 0, gate: 0 }, ears = Object.fromEntries(Object.keys(heard).map((k) => [k, (at) => { assert.ok(Number.isFinite(at.x + at.y + at.z)); heard[k]++; }]));
  let puffs = 0;
  base.driving.raise(() => puffs++, WHITE); base.driving.hear(ears);
  assert.deepEqual([puffs, heard], [0, { wakes: 0, rolls: 0, lift: 0, gate: 0 }]);
  const way = rollOut(3, BASE_STATES.garagehurt.vehicles, 'west');
  base.driving.out('west');
  for (let t = 0; t < way.over + 4; t += 0.1) { base.run(0.1); base.driving.raise((p, x, z, speed, size) => { assert.ok(p.y < 205 && size > 0 && speed >= 0); puffs++; }, WHITE); base.driving.hear(ears); }
  assert.ok(puffs > 100 && puffs < 1200, `${puffs} puffs`);
  assert.deepEqual([heard.wakes, heard.gate], [way.runs.length, 2]);
  assert.ok(heard.rolls > way.runs.length * 4);
  base.driving.hear(silent);
});
