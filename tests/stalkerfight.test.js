// A stalker in the attack on your base (src/sim/stalkers.js, vehicles.js): how it comes, walks, leaps your wall, fights and is shot apart.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { LANDINGS, LEVEL, SPOTS, TOWN_FOOT, WAYS, offWall } from '../src/gen/baseplan.js';
import { bend, footAt, reach } from '../src/gen/shipkit/legs.js';
import { WHEN } from '../src/gen/shipkit/stalkerleap.js';
import { drops } from '../src/sim/baseattack.js';
import { foeOf } from '../src/sim/baseguns.js';
import { shipHit } from '../src/sim/boss.js';
import { COUNTS, CROUCHED, LEGS, STALKERS_FROM, legAt, lies, stalkersAmong } from '../src/sim/stalkers.js';
import { laneFor, openAt } from '../src/sim/basevehicles.js';
import { SMALLER, STALKERS } from '../src/sim/smallforce.js';
import { VEHICLES } from '../src/sim/vehicles.js';
import { DT, controls } from './simkit.js';
import { baseSim, baseWith } from './basefightkit.js';
import { createGait, stepGait } from '../src/render/stalkerlook.js';
import { overlap, plotOf } from './vehiclekit.js';

const WALLS = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: 3 }])), OTHER = { hegemony: 'compact', compact: 'hegemony' };
/** A base's fight where nothing comes, with the stalkers of one dropship of `by` set down on the way to section `way`. */
function field({ by = 'hegemony', way = 4, walls = WALLS, base = {}, seed = 1 } = {}) {
  const sim = baseSim({ quiet: true, seed, by, side: OTHER[by], base: { ...baseWith({}, { free: false }), ...base, walls } }), w = WAYS.findIndex((k) => k.section === way), { driven } = sim.baseFight, on = LANDINGS.find((l) => l.id === WAYS[w].from);
  sim.player.flight.position.set(0, 800, 0);
  const cargo = driven.load(true), pair = driven.setDown(on.id, on, cargo, null, w), [v] = pair;
  return { sim, v, ship: v.ship, walker: v.walker, pair };
}
function run(sim, seconds, { until = () => false, each = () => {} } = {}) {
  const events = [];
  for (let i = 0; i < seconds / DT && !until(); i++) { sim.step(DT, controls(sim)); events.push(...sim.drainEvents()); each(); }
  return events;
}
const mend = (sim) => { for (const s of sim.standing) s.dmg.hull = s.dmg.hullMax; };
const types = (events) => events.map((e) => e.type).filter((t) => t.startsWith('stalker'));
const shoot = (sim, ship, damage) => { ship.dmg.hull = Math.min(ship.dmg.hull, damage); sim.projectiles.spawn({ pos: ship.flight.position.clone().add(new Vector3(0, 14, 0)), vel: new Vector3(0, -900, 0), damage: damage * 3, life: 1, radius: 1, owner: 'player' }); };

test('one in a whole attack from sector 7, two from 10, never among the first two loads nor two running, and the draws of the rest untouched', () => {
  for (let s = 5; s <= 16; s++) for (let seed = 1; seed < 60; seed++) {
    const at = [...stalkersAmong(createRng(seed), s, drops(s))].sort((a, b) => a - b);
    assert.equal(at.length, STALKERS_FROM.filter((k) => s >= k).length, `sector ${s}`);
    assert.ok(at.every((n, i) => n >= 2 && n < drops(s) && !(at[i - 1] >= n - 1)), `sector ${s}: ${at}`);
  }
});

test('its way has room for its legs from where it joins it to the tower, and is straight where it leaps', () => {
  WAYS.forEach((way, w) => {
    const { points, breach } = laneFor(w, 'stalker', 0);
    points.forEach((p, k) => {
      if (k > 5 && Math.abs(k - breach) > 6) assert.ok(openAt(p.x, p.z, 7.6 * SMALLER), `${way.from} ${way.section}: ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
      if (k) assert.ok(Math.hypot(p.x - points[k - 1].x, p.z - points[k - 1].z) < 12, `${way.section}: a jump`);
    });
    assert.ok(Math.hypot(points.at(-1).x, points.at(-1).z) < TOWN_FOOT + 14);
  });
});

for (const by of ['hegemony', 'compact']) for (const { section } of WAYS) test(`${by}: before section ${section} each of a pair stands and crouches, leaps over it whole, and walks on to the tower through nothing`, () => {
  const { sim, pair } = field({ by, way: section }), over = sim.standing.find((s) => s.stand.at === `wall${section}`), said = [], inside = (v) => !v.lane.points[v.next] || (v.waits && !v.leap && !pair[0].lane.points[pair[0].next] && Math.hypot(v.ship.flight.position.x, v.ship.flight.position.z) < TOWN_FOOT + 60);
  const seen = pair.map(({ ship }) => ({ still: 0, air: 0, was: ship.flight.position.clone(), k: 0 }));
  assert.equal(pair.length, STALKERS);
  run(sim, 200, { until: () => pair.every(inside), each: () => {
    mend(sim);
    pair.forEach((v, n) => {
      const { ship, walker } = v, p = ship.flight.position, its = seen[n], { was } = its;
      if (v.leap && !walker.air && offWall(p.x, p.z) > 20 && v.leap.t < WHEN.go) { its.still += DT; if (v.leap.t > 0) assert.ok(Math.hypot(p.x - was.x, p.z - was.z) < 0.01, 'it stands'); }
      if (walker.air) { its.air += DT; assert.equal(ship.grounded, false); } else assert.equal(ship.grounded, true);
      assert.ok(p.distanceTo(was) < 1.3, `jumped ${p.distanceTo(was).toFixed(2)} at ${p.toArray().map(Math.round)}`);
      assert.ok(ship.flight.velocity.length() < 80);
      was.copy(p);
      if (walker.air || its.k++ % 5) return;
      const plot = plotOf(v);
      plot.forEach(([x, z], i) => { const [a, b] = plot[(i + 1) % plot.length]; for (const s of sim.standing) if (s.alive) assert.equal(shipHit(s, new Vector3(x, LEVEL + 1.5, z), new Vector3(a, LEVEL + 1.5, b), 0, 1), null, `into the ${s.stand.at ?? s.stand.kind} at ${p.toArray().map(Math.round)}`); });
      if (n && !pair[0].walker.air) assert.ok(overlap(plotOf(pair[0]), plot) <= 0, `into each other at ${p.toArray().map(Math.round)}`);
    });
  } }).forEach((e) => said.push(e));
  pair.forEach((v, n) => {
    assert.ok(inside(v), `${n} stuck at ${v.ship.flight.position.toArray().map(Math.round)}`);
    assert.deepEqual(types(said.filter((e) => e.id === v.ship.id)), ['stalkerCrouch', 'stalkerLeap', 'stalkerLand']);
    assert.ok(seen[n].still > CROUCHED + 0.9, `${seen[n].still.toFixed(1)} s standing`);
    assert.ok(Math.abs(seen[n].air - (WHEN.land - WHEN.go)) < 0.1);
  });
  assert.ok(over.alive);
});

test('it walks through a wall that is down, and gets up and walks when the one it crouches before goes down', () => {
  const open = field({ walls: {} });
  assert.deepEqual(types(run(open.sim, 90, { until: () => !open.v.lane.points[open.v.next], each: () => mend(open.sim) })), []);
  const { sim, v, walker } = field();
  run(sim, 90, { until: () => v.leap?.held > 1 });
  assert.ok(walker.low > 1 && walker.jet > 0.5);
  sim.standing.find((s) => s.stand.at === 'wall4').alive = false;
  const said = run(sim, 60, { until: () => !v.lane.points[v.next], each: () => mend(sim) });
  assert.deepEqual(types(said), []);
  assert.equal(walker.low + walker.jet + walker.burn, 0);
});

test('the guns that hit the ground lay on it on the ground, those that hit what flies as it leaps', () => {
  const ids = Object.fromEntries(['fieldgun', 'mortar', 'rocketcarrier', 'battery', 'flakbattery', 'flak', 'popup', 'beamtower'].map((id, i) => [SPOTS.filter((s) => s.zone === 'inside')[i]?.id ?? `w${i - 7}`, id]));
  const { sim, v, ship, walker } = field({ base: { spots: baseWith(ids, { free: false }).spots } }), { guns } = sim.baseFight.guns;
  const hold = () => { mend(sim); ship.dmg.hull = ship.dmg.hullMax; walker.took.fill(0); for (const g of guns) g.ship.dmg.hull = g.ship.dmg.hullMax; };
  const takes = () => guns.filter(({ ship: g }) => { const f = g.flight.position.clone(); g.flight.position.copy(ship.flight.position).add(new Vector3(90, -20, 0)); const { mode } = g.ai; g.ai.mode = null; const on = foeOf(g, { ...sim, enemies: [ship], player: sim.player, time: sim.time }, { guns, tower: null }) === ship; g.flight.position.copy(f); g.ai.mode = mode; return on; }).map(({ ship: g }) => g.role).sort();
  run(sim, 90, { until: () => v.leap?.held > 0.5, each: hold });
  assert.deepEqual(takes(), ['beamtower', 'fieldgun', 'flak', 'mortar', 'popup', 'rocketcarrier'].filter((id) => guns.some((g) => g.ship.role === id)));
  run(sim, 9, { until: () => walker.air, each: hold });
  run(sim, 1, { each: hold });
  assert.ok(walker.air);
  const air = takes();
  for (const id of ['fieldgun', 'mortar', 'rocketcarrier']) assert.ok(!air.includes(id), id);
  for (const id of ['battery', 'flakbattery', 'popup']) assert.ok(air.includes(id), `${id}: ${air} of ${guns.map((g) => g.ship.role)}`);
});

test('shot down in the air it falls the way it was going', () => {
  const { sim, v, ship, walker } = field();
  run(sim, 90, { until: () => walker.air && v.leap.t > 2 });
  shoot(sim, ship, 5);
  const [blown] = run(sim, 0.2).filter((e) => e.type === 'explode' && e.id === ship.id);
  assert.ok(!ship.alive && blown.wreck.lies === ship.plan.foot);
  const inward = new Vector3(-ship.flight.position.x, 0, -ship.flight.position.z).normalize();
  assert.ok(blown.wreck.velocity.dot(inward) > 10, `${blown.wreck.velocity.toArray().map(Math.round)}`);
});

test('inside, it fires on the guns first and each of its shots leaves a gun of its own, then on the tower', () => {
  const { sim, v, ship } = field({ base: { spots: baseWith({ i1: 'battery' }, { free: false }).spots } }), at = new Set();
  run(sim, 120, { until: () => !v.lane.points[v.next], each: () => { mend(sim); if (v.aim && offWall(ship.flight.position.x, ship.flight.position.z) > 20) at.add(v.aim.kind); } });
  assert.ok(at.has('gun') && at.has('tower'), [...at].join());
  assert.ok(ship.ai.shots > 5);
  assert.equal(v.main, 2);
});

test('its legs: a shot along one takes that one; with one off it limps and still leaps, with two it lies, cannot leap, still fires and still dies', () => {
  const { sim, v, ship, walker } = field(), dir = new Vector3(), at = new Vector3();
  run(sim, 6);
  assert.equal(walker.tuck, 0);
  const speed = ship.flight.velocity.length();
  const leg = (n) => { // a shot that comes level from the side through its knee, and one down on its middle
    const { foot } = v.rig.legs[n];
    dir.set(-Math.sign(foot[0]), 0, 0).applyQuaternion(ship.flight.quaternion);
    return at.set(foot[0] * 0.8 * v.rig.size, 0.5, foot[2] * 0.8 * v.rig.size).applyQuaternion(ship.flight.quaternion).add(ship.flight.position).addScaledVector(dir, -4);
  };
  for (let n = 0; n < 4; n++) assert.equal(legAt(ship, leg(n), dir), n);
  assert.equal(legAt(ship, at.copy(ship.flight.position).setY(at.y + 8), new Vector3(0, -1, 0)), -1);
  const cut = (n) => { for (let i = 0; i < 40 && !walker.off.has(n); i++) { leg(n); sim.projectiles.spawn({ pos: at.clone(), vel: dir.clone().multiplyScalar(400), damage: ship.dmg.hullMax * 0.05, life: 0.2, radius: 0.5, owner: 'player' }); ship.dmg.hull = ship.dmg.hullMax; const said = run(sim, 0.1); if (walker.off.has(n)) return said.find((e) => e.type === 'legTorn'); } };
  assert.deepEqual(cut(1)?.takes, ['leg-2']);
  run(sim, 2);
  assert.ok(ship.flight.velocity.length() < speed * (LEGS.limps + 0.05) && walker.hang !== 0);
  run(sim, 120, { until: () => v.leap?.held > 0.3 });
  cut(0);
  assert.ok(lies(ship));
  const said = run(sim, 8), p = ship.flight.position.clone(), shots = ship.ai.shots;
  assert.deepEqual(types(said), []);
  run(sim, 12);
  assert.ok(p.distanceTo(ship.flight.position) < 0.01 && walker.low > 1);
  assert.ok(ship.ai.shots > shots, 'it fires on the wall before it');
  shoot(sim, ship, 5);
  run(sim, 0.2);
  assert.ok(!ship.alive);
});

/** Every dropship of `fight` whose tanks are out is gone: those that have landed stay, and the last of six waits for room. */
const cleared = (fight) => { for (const k of fight.landings) if (k.squad?.every((o) => !o.walker && !(o.ship.alive && o.from.landing))) k.ship.alive = false; };

test('a pair comes alone in its dropship, folded, walks out of it, and is worth what a whole one was', () => {
  for (const [by, seed] of [['hegemony', 1], ['compact', 2]]) {
    const sim = baseSim({ sector: 8, by, side: OTHER[by], seed, base: { ...baseWith({}, { free: false }), walls: WALLS } }), fight = sim.baseFight, all = drops(8) * (1 + COUNTS);
    let v = null, out = false;
    run(sim, 700, { until: () => out || fight.over, each: () => {
      mend(sim);
      cleared(fight);
      for (const o of fight.vehicles) if (!o.walker && !o.from.landing) o.ship.dmg.hull = -1, o.ship.alive = false;
      if (!v) { v = fight.vehicles.find((o) => o.walker) ?? null; if (v) { assert.equal(v.walker.tuck, 1); assert.equal(fight.landings.find((k) => k.squad?.includes(v)).squad.length, STALKERS); assert.equal(fight.worth(v.ship), COUNTS / STALKERS / all); } }
      if (v && !v.from.landing) out = true;
    } });
    assert.ok(out, `${by}: it never came`);
    assert.equal(v.walker.tuck, 0);
    assert.ok(v.ship.alive && v.next > v.exits);
  }
});

test('two leap no lower and land clear of each other and of whoever is there', () => {
  const { sim, v } = field(), { driven } = sim.baseFight, w = WAYS.findIndex((k) => k.section === 4), on = LANDINGS.find((l) => l.id === WAYS[w].from);
  run(sim, 6);
  const [o] = driven.setDown(on.id, on, driven.load(true), null, w);
  run(sim, 200, { until: () => !v.lane.points[v.next] && o.waits && !o.leap && offWall(o.ship.flight.position.x, o.ship.flight.position.z) < 200 && Math.hypot(o.ship.flight.position.x, o.ship.flight.position.z) < 200, each: () => { mend(sim); assert.ok(o.walker.air || v.walker.air || overlap(plotOf(v), plotOf(o)) === 0); } });
  assert.ok(Math.hypot(o.ship.flight.position.x, o.ship.flight.position.z) < 200, 'both are in');
});

test('its numbers', () => { const { hull, speed } = VEHICLES.stalker; assert.ok(hull > 2 * VEHICLES.tank.hull && speed < 1.2 * VEHICLES.tank.speed); });

test('drawn, a foot that is down stays on its spot of ground however it goes and turns, before its leap and after, and the others step', () => {
  for (const by of ['hegemony', 'compact']) {
    const { sim, v, ship, walker } = field({ by, way: 8 }), gait = createGait(v.rig), { size } = v.rig, held = [];
    let steps = 0, most = 0;
    const toe = [0, 0, 0];
    run(sim, 100, { until: () => !v.lane.points[v.next], each: () => {
      mend(sim);
      const { x, z } = ship.flight.position, c = Math.cos(v.yaw), s = Math.sin(v.yaw);
      stepGait(gait, v.rig, x, z, v.yaw, walker.air, DT);
      gait.spots.forEach((spot, n) => {
        const fx = gait.feet[2 * n] * size, fz = gait.feet[2 * n + 1] * size, at = [x + fx * c + fz * s, z + fz * c - fx * s];
        footAt(v.rig, n, { walk: gait.walk, stride: gait.stride, low: walker.low, tuck: walker.tuck, feet: gait.feet }, toe);
        most = Math.max(most, reach(v.rig, v.rig.legs[n], toe, bend()).far);
        if (!spot.down) { held[n] = null; return; }
        if (held[n]) assert.ok(Math.hypot(at[0] - held[n][0], at[1] - held[n][1]) < 1e-6, `foot ${n} slid`); else { held[n] = at; steps++; }
      });
    } });
    assert.ok(steps > 60, `${steps}`);
    assert.ok(most < 1, `${by}: a leg drawn out to ${most.toFixed(2)} of its length`);
  }
});

test('once it is off, its leap always ends inside with it on its way on, whenever the wall goes down or a second leg comes off', () => {
  for (const t of [1.5, 3, 3.95, 4.5]) for (const what of ['wall', 'legs']) {
    const { sim, v, ship, walker } = field({ base: { spots: baseWith({ i1: 'battery' }, { free: false }).spots } });
    run(sim, 90, { until: () => v.leap?.t > t, each: () => mend(sim) });
    if (what === 'wall') sim.standing.find((s) => s.stand.at === 'wall4').alive = false; else { walker.off.add(0).add(1); walker.took.fill(0); }
    run(sim, 4, { each: () => mend(sim) });
    const [x, z] = v.lane.way.points[v.lane.way.breach], p = ship.flight.position;
    assert.ok(!v.leap && ship.grounded && !ship.landing && v.next > v.lane.breach, `${what} at ${t}`);
    assert.ok(Math.hypot(p.x, p.z) < Math.hypot(x, z) - 15, `${what} at ${t}: inside`);
    assert.notEqual(v.aim?.kind, 'wall');
  }
});

test('one that lies burns out within half a minute, paid to whoever brought it down, and holds nobody up for ever', () => {
  const { sim, v, ship, walker } = field(), { driven } = sim.baseFight, w = WAYS.findIndex((k) => k.section === 4), on = LANDINGS.find((l) => l.id === WAYS[w].from);
  run(sim, 25);
  walker.off.add(0).add(1);
  walker.by = 'player';
  const tanks = driven.setDown(on.id, on, driven.load(false), null, w).filter((o) => o.kind === 'tank'), score = sim.score;
  let shots = 0;
  run(sim, 31, { until: () => !ship.alive, each: () => { mend(sim); shots = Math.max(shots, ship.ai.shots); } });
  assert.ok(!ship.alive && sim.score > score);
  assert.ok(shots > 0, 'it fires on, at the wall, from where it lies');
  run(sim, 60, { until: () => tanks.every((o) => o.ship.ai.shots > 0) });
  assert.ok(tanks.every((o) => o.ship.ai.shots > 0), 'the tanks behind it come to the wall');
});

test('with two legs off in the dropship it still fires, and the dropship leaves once it is gone', () => {
  const sim = baseSim({ sector: 8, base: { ...baseWith({}, { free: false }), walls: WALLS } }), fight = sim.baseFight;
  let v = null;
  run(sim, 700, { until: () => v?.next === 2, each: () => { mend(sim); cleared(fight); for (const o of fight.vehicles) if (!o.walker) o.ship.alive = false; v ??= fight.vehicles.find((o) => o.walker) ?? null; } });
  v.walker.off.add(0).add(1);
  sim.invincible = true;
  sim.player.flight.position.copy(v.ship.flight.position).add(new Vector3(60, 60, -60));
  let lit = false;
  run(sim, 45, { until: () => !v.from.landing, each: () => { mend(sim); sim.player.flight.velocity.set(0, 0, 0); lit ||= v.ship.pivots[1].fired > 0 || v.ship.ai.shots > 0; } });
  assert.ok(!v.from.landing && lit);
});

test('a stalker takes a way in that nobody of theirs is on, when there is one', () => {
  const sim = baseSim({ quiet: true, sector: 12, base: { ...baseWith({}, { free: false }), walls: WALLS } }), { driven } = sim.baseFight, on = LANDINGS.find((l) => l.id === 'east');
  for (let i = 0; i < 12; i++) {
    const cargo = driven.load(), w = driven.wayFrom('east');
    if (cargo.all.length === 1) continue;
    driven.setDown('east', on, cargo, null, w);
    if (driven.nextStalks()) { const taken = new Set(driven.list.map((v) => v.lane.way)); if (taken.size < 3) assert.ok(!taken.has(WAYS[driven.wayFrom('east')])); return; }
  }
  assert.fail('no stalker');
});

test('burnt out, it fires no more: no shot after its own end', () => {
  const { sim, v, ship, walker } = field();
  run(sim, 25);
  walker.off.add(0).add(1);
  run(sim, 20, { until: () => ship.ai.shots > 1, each: () => mend(sim) });
  Object.assign(v, { wait: 0 });
  ship.dmg.hull = 1e-3; // its last step, with its gun laid on the wall and loaded
  const said = run(sim, DT), end = said.findIndex((e) => e.type === 'explode' && e.id === ship.id);
  assert.ok(end >= 0 && !ship.alive);
  assert.ok(!said.some((e) => e.type === 'shot' && e.id === ship.id));
});
