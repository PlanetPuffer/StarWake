// The Garage's vehicles as they are drawn driving (src/render/base/driving.js): the parked meshes themselves, each at every moment where its way has it (sim/garageways.js),
// from its place to its post and back, with its treads or fans, its lamps, the lift and the gate; and nothing left of it when the base changes.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createDayClock } from '../src/core/dayclock.js';
import { inOneGo } from '../src/core/steps.js';
import { buildBase } from '../src/render/base.js';
import { createDriving } from '../src/render/base/driving.js';
import { garaged, parkedVehicle } from '../src/render/base/garaged.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { LEAF, rollHome, rollOut } from '../src/sim/garageways.js';
import { stubGfx } from './stubgfx.js';

const DT = 1 / 30, WHITE = new THREE.Color(1, 1, 1);
/** `state` stood, with its `cars` by their place in the line, its three moving pieces, and `run(seconds)`, that says how many frames had anything move. */
function stood(state = BASE_STATES.garage3) {
  const group = new THREE.Group(), driving = createDriving(group), pieces = [0, -1, 1].map((by) => ({ by, mesh: new THREE.Object3D() })), all = {
    driving, group, pieces, time: 0, cars: [],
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

const FIGHT = { ...BASE_STATES.garage3, shields: false, fight: true }, HIT = { ...FIGHT, lots: { ...FIGHT.lots, l3: { ...FIGHT.lots.l3, broken: true } } }, RUIN = { ...FIGHT, lots: { ...FIGHT.lots, l10: { ...FIGHT.lots.l10, broken: true } } };
/** The base itself in `state`, `at(time)` drawn; `cars()` its vehicles that are to be seen, as places. */
function whole(state) {
  const base = inOneGo(buildBase(stubGfx().gfx, createDayClock())), camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 500, 0);
  base.show(state);
  const cars = () => { const out = []; base.object.traverse((o) => { if (o.userData.kit && o.rotation.order === 'YXZ' && o.visible) out.push(o.position.clone()); }); return out; };
  return { base, cars, at: (time) => base.update(time, camera, 'high') };
}

test('what breaks in the fight takes nobody off the road, at no step of its being drawn; nor does the Garage itself, but for those still in it', () => {
  const { base, cars, at } = whole(FIGHT);
  at(0);
  const lasts = base.rollOut('north-west');
  at(20);
  const out = cars();
  assert.equal(out.length, 5);
  let steps = 0;
  for (const _ of base.showing(HIT)) { steps++; assert.deepEqual(cars().map(({ x, z }) => [x, z]), out.map(({ x, z }) => [x, z])); }
  assert.ok(steps > 3);
  at(lasts + 1);
  const posts = cars();
  base.show(RUIN);
  assert.deepEqual(cars().map(({ x }) => x), posts.map(({ x }) => x), 'they stand at their posts still');
  base.show({ ...RUIN, lots: { ...RUIN.lots, l3: { ...RUIN.lots.l3, broken: true } } });
  assert.equal(cars().length, 5);
  assert.equal(base.rollHome(), 0, 'and have no way into the ruin');
  base.show(FIGHT);
  base.show({ ...FIGHT, fight: false });
  near(cars()[0].toArray(), whole(BASE_STATES.garage3).cars()[0].toArray(), 0.01, 'at peace again they are parked');
});

test('a fight over or another begun, or the base left, finds them parked, the lift up and the gate as it was', () => {
  const attack = () => ({ over: null, wave: 1, towerShare: () => 1 }), { base, cars, at } = whole(FIGHT), starts = cars(), first = attack(), second = attack(), parked = (why) => cars().forEach((p, i) => near(p.toArray(), starts[i].toArray(), 0.01, why));
  const drive = (fight) => { base.react(fight); base.rollOut('west'); at(time += 1 / 60); at(time += 40); assert.ok(cars().every((p, i) => p.distanceTo(starts[i]) > 60)); };
  let time = 0;
  at(time);
  drive(first); base.react(second); parked('another fight');
  drive(second); base.react(null); parked('none');
  drive(first); base.rest(); parked('left');
});

test('called home before all are there, they go on to their posts first; a second call changes nothing', () => {
  const base = stood(), { vehicles } = BASE_STATES.garage3, lasts = base.driving.out('north'), way = rollOut(3, vehicles, 'north');
  base.run(12);
  const was = base.cars.map(where), back = base.driving.home();
  assert.ok(Math.abs(back - (lasts - 12 + rollHome(3, vehicles, way).over)) < 0.1);
  assert.equal(base.driving.home(), 0);
  let last = was;
  for (let t = 0; t < back + 4; t += 0.1) { base.run(0.1); const now = base.cars.map(where); now.forEach((p, i) => near(p, last[i], 4.2, `car ${i} at ${t.toFixed(1)}`)); last = now; }
  garaged(BASE_STATES.garage3).forEach((v) => near(where(base.cars[v.i]), [v.at[0], v.at[1] + base.cars[v.i].foot, v.at[2]], 0.01, v.id));
});

test('a wreck stays where it fell, dark; and with all of them wrecks the gate opens again for the peace', () => {
  const base = stood(), { vehicles } = BASE_STATES.garage3, lasts = base.driving.out('west');
  base.run(lasts + 4);
  const was = base.cars.map(where), back = base.driving.home(vehicles.map((v) => ({ ...v, ready: false, broken: true })));
  assert.equal(back, 0);
  base.run(5);
  base.cars.forEach((c, i) => { near(where(c), was[i], 0.6, `car ${i}`); c.ship.traverse(({ material }) => { if (material?.userData.u) assert.equal(material.userData.u.uLamp.value, 0); }); });
  assert.ok(base.pieces.every(({ mesh }) => mesh.position.length() < 1e-6));
});

const LEFT = BASE_STATES.garage3.vehicles.map((v, i) => (i === 1 ? { ...v, ready: false, broken: true } : i === 2 ? { ...v, hull: 0.4 } : v));
const flat = (list) => list.map(({ x, z }) => [+x.toFixed(2), +z.toFixed(2)]), fresh = (state) => flat(whole(state).cars());

test('the Garage broken with some still in it: those are lost to sight, and there again once it stands', () => {
  const { base, cars, at } = whole(FIGHT);
  at(0);
  base.rollOut('west');
  const gone = rollOut(3, FIGHT.vehicles, 'west').runs.filter((r) => r.leaves < 5).length;
  at(5);
  assert.ok(gone > 0 && gone < 5);
  base.show(RUIN);
  assert.equal(cars().length, gone);
  at(40);
  base.show(FIGHT);
  assert.equal(cars().length, 5);
});

test('the Garage broken as they drive home: who is on the road stays there; called home but not yet on the way, they stay at their posts', () => {
  const { base, cars, at } = whole(FIGHT);
  at(0);
  const lasts = base.rollOut('west');
  at(lasts + 1);
  const home = base.rollHome(LEFT);
  at(lasts + 2); at(lasts + 1 + home * 0.4);
  const road = flat(cars());
  base.show(RUIN);
  assert.deepEqual(flat(cars()), road);
  at(lasts + home * 3);
  assert.deepEqual(flat(cars()), road);
  const early = whole(FIGHT);
  early.at(0);
  early.base.rollOut('west'); early.at(lasts - 1); early.base.rollHome(LEFT);
  early.base.show(RUIN);
  early.at(lasts + 1);
  const posts = flat(early.cars());
  early.at(lasts + 60);
  assert.deepEqual([posts.length, flat(early.cars())], [5, posts]);
});

test('one wreck lies where it fell, drawn anew too, till the fight is over; the others all come home, and the next state shown finds each where it has it', () => {
  const { base, cars, at } = whole(FIGHT), state = { ...FIGHT, vehicles: LEFT };
  at(0);
  const lasts = base.rollOut('north');
  at(lasts + 1);
  const post = flat(cars())[1], home = base.rollHome(LEFT);
  base.show(state);
  assert.deepEqual(flat(cars())[1], post);
  at(lasts + 1 + home / 2); at(lasts + 1 + home + 6);
  const own = fresh(state);
  flat(cars()).forEach((p, i) => (i === 1 ? assert.deepEqual(p, post) : near(p, own[i], 0.02, `car ${i}`)));
  base.show({ ...state, fight: false });
  assert.deepEqual(flat(cars()), own);
});

test('home, and the same state shown again: they stand as it has them, not as they came home', () => {
  const { base, cars, at } = whole(FIGHT), starts = flat(cars());
  at(0);
  const lasts = base.rollOut('west');
  at(lasts + 1);
  const home = base.rollHome(LEFT);
  at(lasts + 2); at(lasts + home + 10);
  assert.notDeepEqual(flat(cars()), starts);
  base.show(FIGHT);
  assert.deepEqual(flat(cars()), starts);
});

test('who never left a Garage that broke is not to be seen on the road later, though all were called home', () => {
  const { base, cars, at } = whole(FIGHT);
  at(0);
  const lasts = base.rollOut('west');
  at(5);
  base.rollHome();
  base.show(RUIN);
  const left = cars().length;
  assert.ok(left > 0 && left < 5);
  at(lasts + 1); at(lasts + 60);
  base.show({ ...RUIN, lots: { ...RUIN.lots, l3: { ...RUIN.lots.l3, broken: true } } });
  assert.equal(cars().length, left);
});

test('the others home, a wreck still lies where it fell as more breaks, the Garage too, till the fight is over', () => {
  const { base, cars, at } = whole(FIGHT);
  at(0);
  const lasts = base.rollOut('west');
  at(lasts + 1);
  const post = flat(cars())[1], home = base.rollHome(LEFT);
  at(lasts + 2); at(lasts + home + 10);
  base.show({ ...HIT, vehicles: LEFT });
  assert.deepEqual(flat(cars())[1], post);
  base.show({ ...RUIN, vehicles: LEFT });
  assert.deepEqual(flat(cars()), [post]);
  const peace = { ...FIGHT, vehicles: LEFT, fight: false };
  base.react(null);
  base.show(peace);
  assert.deepEqual(flat(cars()), fresh(peace));
});

test('one no longer ready stays in at the next alarm, though it stands as it did', () => {
  const { base, cars, at } = whole(BASE_STATES.garagehurt), { vehicles } = BASE_STATES.garagehurt, k = vehicles.findIndex((v) => v.hull < 1 && !v.broken);
  const now = { ...BASE_STATES.garagehurt, vehicles: vehicles.map((v, i) => (i === k ? { ...v, ready: !v.ready } : v)) }, went = (b) => { const was = flat(b.cars()); b.at(0); b.base.rollOut('west'); b.at(90); return flat(b.cars()).filter((p, i) => p[0] !== was[i][0]).length; };
  assert.ok(k >= 0);
  base.show(now);
  assert.equal(went({ base, cars, at }), went(whole(now)));
  assert.notEqual(went(whole(now)), went(whole(BASE_STATES.garagehurt)));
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
  const open = stood(); // its wall by the gate down: no leaves to hear
  open.driving.stand(BASE_STATES.garage3, null, open.pieces.slice(0, 1));
  heard.gate = 0;
  for (let t = open.driving.out('west') + 4; t > 0; t -= 0.1) { open.run(0.1); open.driving.hear(ears); }
  assert.equal(heard.gate, 0);
});

test('in an attack only the wrecks are drawn here, each where it fell, those too that have no stand in the Garage; after it all are as they were parked', () => {
  const base = stood(), lies = (x) => ({ x, y: 160, z: -300, yaw: 0.4, pitch: 0, roll: 0 }), far = { flight: { velocity: new THREE.Vector3() } }, starts = base.cars.map(where);
  const garage = { lift: 1, gate: 0, cars: BASE_STATES.garage3.vehicles.map(({ id, make }, i) => ({ i, id, make, at: i === 1 || i === 7 ? 'down' : 'post', pose: lies(20 * i), ship: far })) };
  garage.cars.push({ ...garage.cars[1], i: 7, pose: lies(140) }); // (never drawn as the base stood)
  assert.equal(base.driving.fight(garage), true);
  assert.deepEqual(base.cars.slice(0, 5).map(({ ship }) => ship.visible), [false, true, false, false, false]);
  assert.equal(base.cars[1].ship.position.x, 20);
  assert.deepEqual(base.group.children.map((m) => [m.visible, m.position.x]), [[true, 140]]);
  assert.equal(base.driving.fight(garage), false, 'nothing has moved since');
  assert.equal(base.driving.halt(), true);
  assert.ok(base.cars.slice(0, 5).every(({ ship }) => ship.visible) && base.driving.stale, 'and the wrecks are to be drawn anew');
  base.cars.slice(0, 5).forEach((c, i) => near(where(c), starts[i], 1e-9, `${i}`));
});
