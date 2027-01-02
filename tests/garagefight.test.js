// The Garage's vehicles in an attack on your base (src/sim/garagefight.js): out at the alarm, at their posts, mended by the rule, home after it, and in the save as it left them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { GARAGE, GARAGE_GATE } from '../src/gen/garageplan.js';
import { DROPSHIPS } from '../src/gen/shipkit/dropships.js';
import { shipGap } from '../src/sim/boss.js';
import { pivotPoint } from '../src/sim/pivots.js';
import { LEVEL, gateAt, inWall, offWall } from '../src/gen/baseplan.js';
import { BASE_STATES } from '../src/render/base/showing.js';
import { createHeavyFire } from '../src/render/heavyfire.js';
import { UNALIGNED } from '../src/sim/sides.js';
import { groundOfWave } from '../src/sim/baseboth.js';
import { BAY, createGarageFight, mendsBy } from '../src/sim/garagefight.js';
import { COLUMNS, LEAF, touch } from '../src/sim/garageways.js';
import { BASES, EVERYTHING, baseSim, crossed } from './basefightkit.js';
import { flyBaseFight } from './basepilots.js';
import { DT, controls } from './simkit.js';

const ALL = ['garage3', 'garageheavy', 'garage2'];
/** The usual base of sector 8 with the Garage and vehicles of BASE_STATES[name]. */
const withGarage = (name = 'garage3', base = BASES.tenth) => ({ ...structuredClone(base), lots: { ...base.lots, [GARAGE.id]: { ...BASE_STATES[name].lots[GARAGE.id] } }, vehicles: BASE_STATES[name].vehicles.map(({ ready, ...v }) => v) });
const share = ({ ship: { dmg } }) => dmg.hull / dmg.hullMax;
function stood(o = {}) { const { name, ...of } = o, sim = baseSim({ base: withGarage(name), quiet: true, ...of }); return { sim, fight: sim.baseFight, garage: sim.baseFight.garage, events: [] }; }
/** Steps `s` on for `seconds`, you far over it all, till `until()`. */
function on(s, seconds, until = () => false, each = () => {}) {
  for (let i = 0; i < seconds / DT && !until(); i++) {
    s.sim.player.flight.position.set(0, 3000, 0);
    s.sim.step(DT, controls(s.sim));
    s.events.push(...s.sim.drainEvents().filter((e) => e.type === 'garage'));
    each(i);
  }
  return s;
}
/** Every shot in the air in `s` is gone: what burns is hit by nobody. */
const noShots = ({ sim: { projectiles } }) => projectiles.forEachActive((p) => projectiles.kill(p));
const posted = ({ garage: { cars } }) => cars.every((c) => c.at === 'post' || c.at === 'down');
/** Whether any two that live, or one that drives and a wreck, are in each other. */
const entangled = ({ cars }) => cars.flatMap((a, i) => cars.slice(i + 1).filter((b) => (a.at !== 'down' || b.at !== 'down') && touch(a.pose, a.body, b.pose, b.body, 0)).map((b) => `${a.id} ${a.at} and ${b.id} ${b.at} at ${a.pose.x.toFixed(0)}, ${a.pose.z.toFixed(0)}`));

test('one quick repair is kept for each before anyone has a second', () => {
  let left = 4;
  const had = [0, 0, 0, 0, 0, 0], comes = (i) => { const how = mendsBy(left, had[i] > 0, had.filter((n, k) => k !== i && n === 0).length); if (how === 'quick') { left--; had[i]++; } return how; };
  assert.deepEqual([0, 0, 0, 1, 2, 0, 3, 4].map(comes), ['quick', 'timed', 'timed', 'quick', 'quick', 'timed', 'quick', 'timed'], "the design's example: six at bay III, one of them always in the thick of it");
  assert.equal(mendsBy(3, true, 2), 'quick', 'more are left than others wait for');
  assert.equal(mendsBy(2, true, 2), 'timed');
  assert.equal(mendsBy(1, false, 5), 'quick', 'the first to come has one');
  assert.equal(mendsBy(0, false, 0), 'timed');
});

test('at the alarm they leave their places and drive to their posts, none through another, the gate open for them and shut behind the last', () => {
  for (const name of ALL) {
    const s = stood({ name }), { cars } = s.garage, from = cars.map(({ pose: { x, z } }) => [x, z]), wrong = new Set();
    let opened = false;
    on(s, 110, () => posted(s) && s.garage.gate === LEAF.shut, (i) => { opened ||= s.garage.open; if (i % 6 === 0) for (const w of entangled(s.garage)) wrong.add(w); });
    assert.deepEqual([...wrong], [], name);
    assert.ok(posted(s) && opened && !s.garage.open, name);
    cars.forEach((c, i) => {
      assert.ok(Math.hypot(c.pose.x - from[i][0], c.pose.z - from[i][1]) > 80 && offWall(c.pose.x, c.pose.z) > 40 && !inWall(c.pose.x, c.pose.z), `${name}: ${c.id} is out`);
      assert.ok(c.ship.flight.position.distanceTo(new Vector3(c.pose.x, c.pose.y + c.foot, c.pose.z)) < 1e-6 && !c.ship.hidden);
    });
    assert.equal(s.events.filter((e) => e.what === 'out').length, 1);
  }
});

test('a base with no Garage, a broken one or an empty one has none of it', () => {
  for (const base of [BASES.tenth, withGarage('garagebroken'), withGarage('garageempty')]) assert.equal(baseSim({ base }).baseFight.garage, null);
  assert.equal(createGarageFight({}, { base: BASES.full, line: [] }), null);
});

/** All of them at their posts, nobody of theirs about. */
function atPosts(o) { const s = stood(o); on(s, 110, () => posted(s)); assert.ok(posted(s)); s.events.length = 0; return s; }

test('one that is down to a third drives in, is mended at once and stands at its post again; with no quick repair left it takes the time, for seven tenths of its hull', () => {
  const s = atPosts(), { garage } = s, [, tank] = garage.cars, { post } = tank, wrong = new Set(), look = (i) => { if (i % 6 === 0) for (const w of entangled(garage)) wrong.add(w); };
  let inIt = 0;
  for (const [how, left, takes] of [['quick', 1, BAY.takes], ['timed', BAY.to, BAY.timed[2]]]) {
    tank.ship.dmg.hull = tank.ship.dmg.hullMax * 0.3;
    inIt = 0;
    on(s, 5, () => tank.wish !== null);
    on(s, 260, () => tank.at === 'post' && !tank.wish, (i) => { inIt += tank.at === 'bay' && tank.mend ? DT : 0; look(i); });
    assert.equal(tank.at, 'post');
    assert.deepEqual(tank.post, post);
    assert.ok(Math.abs(share(tank) - left) < 1e-6, `${how}: ${share(tank)}`);
    assert.ok(Math.abs(inIt - takes) < 0.1, `${how}: ${inIt} s`);
  }
  assert.deepEqual([...wrong], []);
  assert.deepEqual(s.events.filter((e) => ['quick', 'timed'].includes(e.what)).map((e) => [e.what, e.left]), [['quick', 3], ['timed', 3]], 'three are kept for the other four');
});

test('never more than half of them are away, and no more in the bay than it holds', () => {
  const s = atPosts(), { cars } = s.garage;
  for (const c of cars) c.ship.dmg.hull = c.ship.dmg.hullMax * 0.3;
  let most = 0, most2 = 0;
  on(s, 400, () => cars.every((c) => c.had > 0 || share(c) > BAY.to - 1e-6) && posted(s), () => {
    most = Math.max(most, cars.filter((c) => c.at !== 'post').length);
    most2 = Math.max(most2, cars.filter((c) => c.at === 'bay').length);
  });
  assert.ok(most <= Math.ceil(cars.length / 2) && most2 <= BAY.at[2], `${most} away, ${most2} in it`);
  assert.ok(cars.every((c) => share(c) > BAY.to - 1e-6), 'each had its turn');
});

test('the Garage broken: whoever is out stays out and goes to no bay; whoever had not left is shut in, whole', () => {
  const s = atPosts(), { garage } = s, broken = s.sim.standing.find((o) => o.stand.at === GARAGE.id);
  broken.alive = false;
  for (const c of garage.cars) c.ship.dmg.hull = c.ship.dmg.hullMax * 0.2;
  on(s, 20);
  assert.ok(posted(s) && garage.cars.every((c) => !c.wish));
  const t = stood();
  on(t, 4);
  t.sim.standing.find((o) => o.stand.at === GARAGE.id).alive = false;
  on(t, 100);
  const shut = t.garage.cars.filter((c) => c.at === 'in');
  assert.ok(shut.length > 0 && shut.every((c) => share(c) === 1));
});

test('one that falls on the road lies there; the others push it out of their way and never drive through it', () => {
  const s = stood(), { garage } = s, wrong = new Set();
  const gone = (c) => c.at === 'out' && c.pose.z < -120 && !inWall(c.pose.x, c.pose.z); // (on the road round, to the north)
  on(s, 60, () => garage.cars.some(gone));
  const first = garage.cars.find(gone), at = { ...first.pose };
  first.ship.alive = false;
  on(s, 110, () => posted(s), (i) => { if (i % 3 === 0) for (const w of entangled(garage)) wrong.add(w); });
  assert.deepEqual([...wrong], []);
  assert.equal(first.at, 'down');
  const far = Math.hypot(first.pose.x - at.x, first.pose.z - at.z);
  assert.ok(far > 1 && far < 40, `pushed ${far.toFixed(0)}`);
  assert.equal(garage.left, garage.of - 1);
  assert.deepEqual(s.events.filter((e) => e.what === 'lost').map((e) => e.left), [garage.of - 1]);
  assert.equal(garage.keep(withGarage()).vehicles[first.i].broken, true);
});

test('when it is over they drive home and park, and the save has each as it was left', () => {
  for (const name of ALL) {
    const s = atPosts({ name }), { garage } = s, [a, b] = garage.cars, wrong = new Set();
    a.ship.dmg.hull = a.ship.dmg.hullMax * 0.6;
    b.ship.alive = false;
    for (let i = 0; i < 260 / DT && !garage.settled; i++) { garage.step(DT, true); if (i % 6 === 0) for (const w of entangled(garage)) wrong.add(w); }
    assert.deepEqual([...wrong], [], name);
    assert.ok(garage.cars.every((c) => c === b || c.at === 'parked'), garage.cars.map((c) => c.at).join());
    const { vehicles } = garage.keep(withGarage(name));
    assert.ok(Math.abs(vehicles[a.i].hull - 0.6) < 1e-6 && vehicles[b.i].broken === true);
    assert.ok(vehicles.every((v, i) => i === a.i || i === b.i || (v.hull === BASE_STATES[name].vehicles[i].hull && !v.broken)));
  }
});

test('the gate: what is fired or flown goes through it open and stops in it shut, whatever the level of the wall', () => {
  for (const level of [1, 2, 3]) {
    const base = withGarage(), s = stood({ base: { ...base, walls: Object.fromEntries(Object.entries(base.walls).map(([k, w]) => [k, { ...w, level }])) } });
    const [x, z] = gateAt(GARAGE_GATE.side), out = new Vector3(x, 0, z).normalize(), wall = s.sim.standing.find((o) => o.stand.open);
    const free = () => { // an enemy's shot from 30 outside to 30 inside, 6 over the ground
      const was = wall.dmg.hull;
      s.sim.projectiles.spawn({ pos: new Vector3(x, LEVEL + 6, z).addScaledVector(out, 30), vel: out.clone().multiplyScalar(-400), damage: 5, owner: 'enemy', side: 'hegemony', life: 0.15, radius: 0.5 });
      on(s, 0.2);
      return wall.dmg.hull === was;
    };
    assert.equal(free(), false, `shut, wall ${level}`);
    on(s, 30, () => s.garage.open);
    assert.equal(free(), true, `open, wall ${level}`);
    on(s, 110, () => posted(s) && !s.garage.open);
    assert.equal(free(), false, `shut again, wall ${level}`);
  }
});

test('in a whole attack they fight: they hit and are hit, and never leave the plateau before the wall; the same each time', () => {
  const run = () => {
    const s = { sim: baseSim({ seed: 3, base: withGarage() }), events: [] };
    s.garage = s.sim.baseFight.garage;
    const ids = new Set(s.garage.cars.map((c) => c.ship.id));
    let fired = 0, hurt = 0, near = 0;
    for (let i = 0; i < 190 / DT; i++) {
      s.sim.player.flight.position.set(0, 3000, 0);
      s.sim.step(DT, controls(s.sim));
      for (const e of s.sim.drainEvents()) if (ids.has(e.id) && ['shot', 'missile', 'mortarFire'].includes(e.type)) fired++;
      hurt = Math.max(hurt, ...s.garage.cars.map((c) => 1 - share(c)));
      if (i % 30 === 0) near += entangled(s.garage).length;
    }
    return { fired, hurt, near, at: s.garage.cars.map((c) => [c.at, c.pose.x, c.pose.z, share(c)]) };
  };
  const a = run();
  assert.ok(a.fired > 20 && a.hurt > 0.05, `${a.fired} shots, ${a.hurt.toFixed(2)} of a hull`);
  assert.equal(a.near, 0);
  assert.deepEqual(run(), a);
});

test('fought above and below: what is left of them crosses with you, and they fight on by it', () => {
  const o = { seed: 2, sector: 9, kind: 'both', base: withGarage() }, sim = baseSim(o), s = { sim, garage: sim.baseFight.garage, events: [] };
  on(s, 90);
  const [a, b] = s.garage.cars;
  a.ship.dmg.hull = a.ship.dmg.hullMax * 0.5;
  b.ship.alive = false;
  on(s, 0.5);
  const above = crossed(sim, o), at = { ...b.pose }, was = above.baseFight.handBack().garage;
  assert.ok(Math.abs(was.cars[0].hull - 0.5) < 0.2 && was.cars[1].hull === 0);
  const below = crossed(above, o), { garage } = below.baseFight;
  assert.equal(garage.cars[1].at, 'down');
  assert.ok(Math.hypot(garage.cars[1].pose.x - at.x, garage.cars[1].pose.z - at.z) < 1);
  assert.ok(garage.cars.every((c, i) => i === 1 || c.at === 'post'));
  assert.equal(below.baseFight.settle().base.vehicles[1].broken, true);
});

test('one that is on its way in as the Garage breaks drives out again as it is, and fights on', () => {
  const s = atPosts(), { garage } = s, [, tank] = garage.cars;
  tank.ship.dmg.hull = tank.ship.dmg.hullMax * 0.3;
  on(s, 60, () => tank.at === 'home');
  on(s, 3);
  s.sim.standing.find((o) => o.stand.at === GARAGE.id).alive = false;
  on(s, 5, () => tank.at !== 'home');
  on(s, 240, () => tank.at === 'post');
  assert.equal(tank.at, 'post');
  assert.ok(Math.abs(share(tank) - 0.3) < 1e-6 && garage.quick === garage.level + 1);
});

test('the attack over with the Garage broken, they stay at their posts', () => {
  const s = atPosts(), { garage } = s;
  s.sim.standing.find((o) => o.stand.at === GARAGE.id).alive = false;
  for (let i = 0; i < 60 / DT; i++) garage.step(DT, true);
  assert.ok(garage.settled && garage.cars.every((c) => c.at === 'post'));
});

test('the attack won with one in the bay: it is mended as it would have been', () => {
  const s = atPosts(), [, tank] = s.garage.cars;
  tank.ship.dmg.hull = tank.ship.dmg.hullMax * 0.3;
  on(s, 200, () => tank.mend);
  s.sim.standing.length = 0; // (as basefight.js does)
  for (let i = 0; i < 10 / DT; i++) s.garage.step(DT, true);
  assert.equal(share(tank), 1);
});

test('back from above they stand before the side the wave that is on comes down on, and fight on though the Garage has broken; whoever it shut in stays in', () => {
  const o = { seed: 2, sector: 9, kind: 'both', base: withGarage() }, sim = baseSim(o), s = { sim, garage: sim.baseFight.garage, events: [] };
  on(s, 4);
  const [shut] = s.garage.cars.filter((c) => c.at === 'out' && c.stand.on !== 'yard').slice(-1);
  sim.baseFight.garage.cars.forEach((c) => { if (c === shut) c.at = 'in'; });
  on(s, 100, () => s.garage.cars.every((c) => c === shut || c.at === 'post'));
  Object.assign(sim.standing.find((e) => e.stand.at === GARAGE.id), { alive: false });
  on(s, 0.5);
  const above = crossed(sim, o), { order, waves, broken } = above.baseFight.handBack(), { garage } = crossed(above, o).baseFight, before = COLUMNS[groundOfWave({ order }, Math.max(0, waves.wave))].map(([at]) => at);
  assert.ok(broken.includes(GARAGE.id));
  assert.ok(garage, 'the Garage broke, they did not');
  const under = garage.cars.find((c) => c.i === shut.i);
  assert.ok(under.at === 'in' && under.ship.hidden && under.ship.struckHull(40) === 0, 'under the roof nothing gets at it');
  assert.ok(garage.cars.every((c) => c.i === shut.i || c.at === 'post'));
  assert.ok(garage.cars.every((c) => c.i === shut.i || before.includes(c.post.s)));
});

test("the Garage's great rockets and arc gun are drawn as they fire, for a pilot of a navy and of none", () => {
  for (const side of ['compact', UNALIGNED]) { // (its shots are its pilot's side's)
    const sim = baseSim({ seed: 1, sector: 8, base: withGarage('garageheavy', BASES.full) }), called = new Set(), seen = new Set();
    const fire = createHeavyFire(new Group(), sim, new Proxy({}, { get: (_, name) => () => called.add(name) }));
    for (let i = 0; i < 330 / DT && seen.size < 2 && sim.phase !== 'over'; i++) {
      sim.player.flight.position.set(0, 3000, 0);
      sim.step(DT, controls(sim));
      for (const e of sim.drainEvents()) if (e.type === 'greatRocket' || (e.type === 'warArc' && e.what === 'strikes')) { fire.handle({ ...e, side }); seen.add(e.type); }
      if (i % 6 === 0) fire.update(6 * DT, i * DT);
    }
    assert.deepEqual([...seen].sort(), ['greatRocket', 'warArc'], `${side}`);
    assert.ok(called.has('greatMuzzle') && called.has('arcSpark') && called.has('flame'));
  }
});

/** Vehicle `ship` of theirs is destroyed in `s` by one of the Garage's, or by a gun of the base's. */
const broke = (s, ship, by = s.garage.cars[0].ship.id) => { if (!ship.alive) return; ship.ai.hitBy = by; s.sim.baseFight.fell(ship); ship.alive = false; };
test('a dropship whose squad they have broken goes for them a while, not for the tower; with none of them out it goes for that', () => {
  const s = stood({ base: { ...withGarage('garage3'), ships: [] }, quiet: false }), f = s.fight, { tower } = f.stands;
  on(s, 120, () => posted(s) && f.landings[0]?.phase === 'landed', () => { for (const e of f.fliers) e.alive = false; for (const { ship } of [...s.garage.cars, ...f.vehicles]) ship.dmg.hull = ship.dmg.hullMax; }); // (none of them hurt, which would take it from its post)
  const [k] = f.landings, { ship } = k, all = () => { for (const e of f.fliers) e.alive = false; for (const v of [...f.vehicles]) broke(s, v.ship); for (const o of f.landings) if (o !== k) o.ship.alive = false; };
  assert.ok(posted(s) && k.phase === 'landed' && ship.alive && !ship.presses);
  const whole = tower.dmg.hull, hulls = s.garage.cars.map((c) => c.ship.dmg.hull), least = [...hulls];
  on(s, 25, undefined, () => { all(); ship.dmg.hull = ship.dmg.hullMax; s.garage.cars.forEach((c, i) => { least[i] = Math.min(least[i], c.ship.dmg.hull); }); });
  assert.ok(ship.presses?.ofGarage && ship.atTower === undefined, 'it is over one of them');
  assert.equal(tower.dmg.hull, whole);
  assert.ok(least.some((h, i) => h < hulls[i]), 'and hits it');
  for (const c of s.garage.cars) c.ship.alive = false;
  on(s, 25, undefined, () => { all(); ship.dmg.hull = ship.dmg.hullMax; });
  assert.ok(ship.presses === tower && tower.dmg.hull < whole);
});

const goes = (l) => l.out && l.phase !== 'landed' && l.squad?.length > 0;
test('whose doing it was that a dropship has no squad crosses with it, before it goes for anyone', () => {
  for (const byCar of [true, false]) {
    const o = { seed: 2, sector: 9, kind: 'both', quiet: false, base: { ...withGarage('garage3'), ships: [] } }, s = stood(o), f = s.fight;
    on(s, 200, () => f.landings.some(goes));
    const k = f.landings.find(goes);
    for (const v of [...k.squad]) broke(s, v.ship, byCar ? undefined : f.guns.guns[0].ship.id);
    assert.equal(k.harries, undefined);
    const below = crossed(crossed(s.sim, o), o), its = () => below.baseFight.landings.find((l) => l.drop.i === k.drop.i && l.drop.w === k.drop.w);
    on({ sim: below, events: [] }, 20, () => its()?.ship.presses);
    const there = its();
    assert.equal(Boolean(there.ship.presses.ofGarage), byCar);
  }
});

/** An attack fought in both places, with a dropship and its two stalkers down (the fourth load of this attack is of them). */
function withStalker() {
  const o = { base: { ...withGarage('garage3'), ships: [] }, seed: 1, size: 'siege', sector: 14, kind: 'both', quiet: false }, rode = { n: 3, w: 1, i: 1, at: 'down', gone: 1, t: 0, alone: 0, went: 0, hull: 1, shield: 0, pace: 1, on: null, squad: null, stands: null };
  const first = baseSim(o);
  on({ sim: first, events: [] }, 1);
  const s = { o, events: [], sim: crossed(crossed(first, o), o, (both) => both.drops.push(rode)) };
  on(s, DT);
  return s;
}
const its = ({ sim }) => sim.baseFight.landings.find((l) => l.drop?.n === 3), walkerIn = (s) => its(s).squad.find((v) => v.walker);
/** A shot of `by`, one of yours, flies along `vel` from `from` at `ship`, for `share` of its hull. */
function shoots(s, by, ship, from, vel, share) {
  s.sim.projectiles.spawn({ pos: from, vel, damage: (share * ship.dmg.hullMax) / s.sim.baseFight.takes(ship, by.id), life: 0.2, radius: 0.5, owner: 'enemy', source: by.id, side: by.side });
  on(s, 0.1);
}
/** Legs 0 and 2 of stalker `v` are shot off, the first by `one`, the last by `by`. */
function cripple(s, { ship, rig }, one, by) {
  const out = new Vector3();
  for (const n of [0, 2]) for (let i = 0; i < 40 && !ship.ai.walker.off.has(n); i++) {
    const { foot } = rig.legs[n], turn = (v) => v.applyQuaternion(ship.flight.quaternion), dir = turn(out.set(-Math.sign(foot[0]), 0, 0)).clone();
    ship.dmg.hull = ship.dmg.hullMax;
    shoots(s, n ? by : one, ship, turn(new Vector3(foot[0] * 0.8 * rig.size, 0.5, foot[2] * 0.8 * rig.size)).add(ship.flight.position).addScaledVector(dir, -4), dir.multiplyScalar(400), 0.05);
  }
}
test('a stalker that burns out is lost by whose shot had its last leg off, below, after a crossing and while you are above', () => {
  for (const byCar of [true, false]) for (const where of ['below', 'crossed', 'above']) {
    const s = withStalker(), v = walkerIn(s), lame = () => its(s).squad.some((o) => o.ship.alive && o.walker.off.size > 0), car = s.sim.baseFight.garage.cars[1].ship, gun = s.sim.baseFight.guns.guns[0].ship;
    on(s, 5);
    cripple(s, v, byCar ? gun : car, byCar ? car : gun);
    assert.equal(v.walker.off.size, 2);
    v.ship.dmg.hull = v.ship.dmg.hullMax * 0.05;
    if (where !== 'below') {
      s.sim = crossed(s.sim, s.o);
      on(s, where === 'above' ? 4 : DT, undefined, () => noShots(s));
      s.sim = crossed(s.sim, s.o, ({ drops }) => assert.equal(drops.find((d) => d.n === 3).squad.length, where === 'above' ? 1 : 2)); // (the other of the two walks on)
      on(s, DT, undefined, () => noShots(s));
    }
    noShots(s);
    on(s, 3, () => !lame(), () => noShots(s)); // (one that is shot as it burns is lost by whose shot it was: the test after this)
    assert.ok(!lame() && its(s).squad.some((o) => o.ship.alive), `${where}: it is burnt out, and the other walks`);
    assert.equal(Boolean(its(s).byCar), byCar, where);
  }
});

test('one that still walks and is killed by nobody of yours, and one the guns kill, are not lost by whoever had a leg off it', () => {
  for (const by of [-1, 'gun']) {
    const s = withStalker(), { ship } = walkerIn(s), f = s.sim.baseFight;
    ship.ai.walker.off.add(0);
    ship.ai.walker.source = f.garage.cars[0].ship.id;
    broke(s, ship, by === 'gun' ? f.guns.guns[0].ship.id : by);
    assert.equal(its(s).byCar, false);
  }
});

test("a load shot off with its dropship's deck is lost by whose shot it was", () => {
  for (const byCar of [true, false]) {
    const s = stood({ base: { ...withGarage('garage3'), ships: [] }, quiet: false, by: 'compact', side: 'hegemony' }), f = s.fight, k = f.landings, down = new Vector3(0, -1, 0), { at } = DROPSHIPS.compact.targets.deck;
    on(s, 200, () => k[0]?.phase === 'glide' && k[0].t > 8);
    const { ship } = k[0], turn = (v) => v.applyQuaternion(ship.flight.quaternion);
    Object.assign(ship.dmg, { shield: 0, regenRate: 0, hull: 1000, hullMax: 1000 });
    for (let i = 0; i < 20 && ship.lander.cargo; i++) {
      ship.dmg.hull = 1000;
      const vel = turn(down.clone()).multiplyScalar(-900);
      shoots(s, (byCar ? s.garage.cars[0] : f.guns.guns[0]).ship, ship, turn(new Vector3(...at).addScaledVector(down, 25)).add(ship.flight.position).addScaledVector(vel, -DT), vel, 0.1);
    }
    assert.deepEqual([ship.alive, k[0].squad, Boolean(k[0].byCar)], [true, [], byCar]);
  }
});

test('a dropship whose squad the guns have broken goes for the tower at once', () => {
  const s = stood({ base: { ...withGarage('garage3'), ships: [] }, quiet: false }), f = s.fight;
  on(s, 120, () => posted(s) && f.landings[0]?.phase === 'landed', () => { for (const e of f.fliers) e.alive = false; });
  for (const v of [...f.vehicles]) broke(s, v.ship, f.guns.guns[0].ship.id);
  on(s, 0.1);
  assert.equal(f.landings[0].ship.presses, f.stands.tower);
});

test('a dropship is over them for so long and no longer, though they are still out; and once at the tower it stays there, a crossing or not', () => {
  const o = { seed: 2, sector: 9, kind: 'both', base: withGarage() }, sim = baseSim(o), s = { sim, garage: sim.baseFight.garage, events: [] }, whole = (f) => { for (const e of f.fliers) e.alive = false; for (const c of f.garage.cars) c.ship.dmg.hull = c.ship.dmg.hullMax; f.stands.tower.dmg.hull = f.stands.tower.dmg.hullMax; };
  const only = (f, k) => { whole(f); for (const l of f.landings) { for (const v of l.squad ?? []) broke(s, v.ship); if (l !== k) l.ship.alive = false; else if (l.ship.alive) l.ship.dmg.hull = l.ship.dmg.hullMax; } };
  on(s, 200, () => posted(s) && sim.baseFight.landings.some((l) => l.phase === 'landed' && l.ship.alive), () => whole(sim.baseFight));
  const k = sim.baseFight.landings.find((l) => l.phase === 'landed' && l.ship.alive), { tower } = sim.baseFight.stands, from = sim.time;
  on(s, 90, () => k.ship.presses === tower, () => only(sim.baseFight, k));
  assert.ok(k.ship.presses === tower && sim.time - from > 43 && sim.time - from < 50 && s.garage.cars.some((c) => s.garage.fights(c.ship)), `${sim.time - from} s`);
  const below = crossed(crossed(sim, o), o), again = { sim: below, garage: below.baseFight.garage, events: [] };
  on(again, 1, undefined, () => whole(below.baseFight));
  const same = below.baseFight.landings.find((l) => l.drop.n === k.drop.n);
  assert.equal(same.ship.presses, below.baseFight.stands.tower);
});

test('of the raids that would go for a building some go for them while they are out, each raider at another, and some for the town, in an assault too; none at the tower does', () => {
  const at = { cars: 0, town: 0 };
  for (let seed = 101; seed <= 106; seed++) {
    const jobs = new Map();
    flyBaseFight({ base: EVERYTHING, size: 'assault', seed, hands: 'away', seconds: 300, watch({ baseFight: { fliers } }) { for (const { raid, raids } of fliers) if (raid && !raid.far && raids?.alive) jobs.set(raid.job, (jobs.get(raid.job) ?? new Set()).add(raids)); } });
    const cars = (job) => [...(jobs.get(job) ?? [])].map((e) => Boolean(e.ofGarage));
    assert.ok(jobs.has(0) && [0, 3, 4].flatMap(cars).every((car) => !car), `seed ${seed}: one at the tower is drawn off it`);
    if (cars(2).length) at[cars(2).some(Boolean) ? 'cars' : 'town']++;
  }
  assert.ok(at.cars > 0 && at.town > 0, JSON.stringify(at));
});

test('nobody stands back from its post into the way of one that goes by', () => {
  const s = { sim: baseSim({ seed: 3, base: withGarage() }), events: [] };
  s.garage = s.sim.baseFight.garage;
  let near = 0;
  on(s, 190, undefined, (i) => { if (i % 15 === 0) near += entangled(s.garage).length; });
  assert.equal(near, 0);
});

test('a raider leaves one of them alone that turns home', () => {
  let on = null, after = null;
  flyBaseFight({ base: EVERYTHING, size: 'siege', hands: 'away', seconds: 520, watch({ baseFight: { fliers, garage } }) {
    const e = fliers.find((o) => o.raid?.job % 4 === 2 && o.raids?.ofGarage);
    if (after) return;
    if (on && (!on.e.raid || !on.e.alive)) on = null;
    if (on && !garage.fights(on.car)) after = on.e.raids === on.car ? null : on.e.raids ?? 'none';
    if (e && !on) { on = { e, car: e.raids }; const c = garage.cars.find((o) => o.ship === e.raids); c.at = 'home'; c.run = { ...c.run, arrives: Infinity }; }
  } });
  assert.ok(after, 'it is sent at another');
});

test("their siege guns shell your guns and the town while any is in reach, not the Garage's vehicles nor the Garage; a tank or a stalker that one of the vehicles hits turns on it", () => {
  const laid = { town: 0, wrong: 0 }, from = new Vector3(), looked = new Map();
  let turned = 0;
  flyBaseFight({ hands: 'away', base: EVERYTHING, sector: 8, seed: 101, size: 'siege', seconds: 480, watch(sim) {
    for (const v of sim.baseFight.vehicles) {
      if (v.turned?.ofGarage) turned++;
      if (v.kind !== 'siegegun' || !v.aim || looked.get(v) === v.aim.e) continue;
      looked.set(v, v.aim.e);
      pivotPoint(v.ship, 0, from);
      const { guns: { guns } } = sim.baseFight, near = (e) => e.alive && !e.hidden && shipGap(e, from, 1) <= v.st.reach, spared = v.aim.e.ofGarage || v.aim.e.stand?.at === GARAGE.id;
      if (!spared) laid.town++;
      else if (guns.some(({ ship }) => near(ship)) || sim.standing.some((s) => s.stand.kind === 'building' && s.stand.at !== GARAGE.id && near(s))) laid.wrong++;
    }
  } });
  assert.ok(laid.town > 5 && laid.wrong === 0, JSON.stringify(laid));
  assert.ok(turned > 0, 'none turned on them');
});

test("the Bloom's soldiers shoot at none of them that the broken Garage has shut in", () => {
  const s = stood({ base: { ...withGarage(), ships: [] }, by: 'bloom', size: 'raid', quiet: false, sector: 9 }), { sim, garage } = s;
  let laid = 0;
  on(s, 1.5);
  sim.standing.find((e) => e.stand.at === GARAGE.id).alive = false;
  on(s, 200, () => sim.baseFight.over, (i) => { if (i % 30 === 0) for (const { on: at } of sim.baseFight.vehicles) if (at) { laid++; assert.ok(!at.e.hidden, 'one under the roof'); } });
  assert.ok(garage.cars.some((c) => c.at === 'in') && laid > 100, `${laid}`);
});
