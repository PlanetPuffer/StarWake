// Great rockets (src/sim/vehicles.js `greatrockets`, greatrockets.js, ordnance.js): their sign, what they do, and each way to beat them (the ground war's design, section 7b).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { RAILS } from '../src/gen/shipkit/rails.js';
import { ATTACKERS } from '../src/gen/shipkit/vehicles.js';
import { createRng } from '../src/core/rng.js';
import { planVehicle } from '../src/gen/shipplan.js';
import { HITS_YOU } from '../src/sim/groundwar.js';
import { stageOf } from '../src/sim/warforces.js';
import { pairAt } from '../src/sim/greatrockets.js';
import { gunPoint } from '../src/sim/pivots.js';
import { VEHICLES } from '../src/sim/vehicles.js';
import { WALL, createWall, placeSheet } from '../src/sim/walls.js';
import { alone, placesOf, warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

const G = VEHICLES.greatrockets, of = (events, type, what) => events.filter((e) => e.type === type && (!what || e.what === what));

test('its rails rise for 4 seconds, both go, and then it waits 40', () => {
  for (const a of [0, 1]) {
    const { it, foes, before, run } = alone('greatrockets', a);
    foes[0].flight.position.copy(before(250));
    const events = run(60);
    const rises = of(events, 'rails', 'rise'), went = of(events, 'greatRocket');
    assert.ok(Math.abs(went[0].at - rises[0].at - 4) < 0.05, `army ${a}: ${went[0].at - rises[0].at}`);
    assert.ok(Math.abs(went[1].at - went[0].at - G.salvo.every) < 0.05);
    assert.ok(rises[1].at - went[1].at >= 40, `the next ${rises[1].at - went[1].at} s after`);
  }
});

test('one comes down where the most stand, on all within 35, half as hard at the edge, and the second elsewhere', () => {
  const { foes, before, run, it } = alone('greatrockets', 1, { n: 3 });
  foes[0].flight.position.copy(before(300, -60));
  foes[1].flight.position.copy(before(300, 60));
  foes[2].flight.position.copy(before(300, 85));
  const bursts = of(run(14), 'burst').filter((e) => e.kind === 'great');
  assert.equal(bursts.length, 2);
  assert.ok(bursts[0].pos.distanceTo(foes[0].flight.position) > 100 && Math.min(...foes.slice(1).map((e) => bursts[0].pos.distanceTo(e.flight.position))) < 20, 'the pair first');
  assert.ok(bursts[1].pos.distanceTo(foes[0].flight.position) < 20, 'then the one apart');
  const took = foes.map((e) => 1e5 - e.dmg.hull);
  assert.ok(took[0] > 100 && Math.abs(took[0] - took[1]) < 1, `the same where each comes down: ${took}`);
  assert.ok(took[2] < 0.9 * took[1] && took[2] > 0.5 * took[1], `less at the edge: ${took}`);
  assert.ok(it.ship.alive);
});

test('it comes down over a wall of light, on whoever is behind it', () => {
  for (const d of [140, 260, 380]) {
    const { sim, foes, before, run, it } = alone('greatrockets', 1, { n: 1 });
    foes[0].flight.position.copy(before(d));
    const wall = createWall(foes[0].id, true, 1.25), p = foes[0].flight.position, yaw = it.yaw + Math.PI;
    placeSheet(wall.sheet, p.x, p.y - 5, p.z, yaw);
    wall.up = true;
    sim.walls.push(wall);
    const events = run(13);
    assert.equal(of(events, 'wallHit').length, 0, `at ${d}: ${wall.sheet.high} high, ${WALL.ahead} before it`);
    assert.ok(foes[0].dmg.hull < 1e5, `at ${d} it is hit behind its wall`);
  }
});

/** Shots of yours, `n` of 10 each, at `at` along `dir` from 40 off. */
const shoot = (sim, at, dir, n, damage = 10) => { for (let i = 0; i < n; i++) sim.projectiles.spawn({ pos: at.clone().addScaledVector(dir, -40), vel: dir.clone().multiplyScalar(400), damage, owner: 'player', life: 0.4, radius: 0.5, source: -1 }); };
const _a = new Vector3(), _b = new Vector3();
const pairMiddle = (it) => { pairAt(it.ship, it.ship.sized, it.salvo.up, _a, _b); return _a.clone().lerp(_b, 0.5); };

test('shot on their rails they go up, and take whoever stands by with them, of either side; the hull alone does not feel it', () => {
  for (const a of [0, 1]) {
    const { sim, it, foes, before, run } = alone('greatrockets', a, { n: 2 }), side = new Vector3(), hull = sim.difficulty.hull;
    if (a === 0) it.ship.friendly = false; // (yours is not yours to shoot: as if it were theirs)
    foes[0].flight.position.copy(before(250));
    run(3);
    assert.equal(it.salvo.mode, 'set');
    foes[1].flight.position.copy(before(20, 30));
    side.set(-Math.cos(it.yaw), 0, Math.sin(it.yaw));
    it.ship.dmg.hull = it.ship.dmg.hullMax = 330 * hull;
    shoot(sim, pairMiddle(it), side, 5, 10 * hull);
    run(0.3);
    assert.ok(it.ship.alive && it.ship.dmg.hull === it.ship.dmg.hullMax, `army ${a}: 50 on the rockets are not on the hull (${it.ship.dmg.hull})`);
    shoot(sim, pairMiddle(it), side, 2, 10 * hull);
    const events = run(0.4);
    assert.equal(it.ship.alive, false);
    assert.equal(of(events, 'rails', 'blow').length, 1);
    assert.ok(1e5 - foes[1].dmg.hull > 100, `army ${a}: who stood by took ${1e5 - foes[1].dmg.hull}`);
    assert.equal(of(run(6), 'greatRocket').length, 0);
  }
});

test('lying loaded or bare it is only a hull; and one lost another way with them up goes up all the same', () => {
  const { sim, it, foes, before, run } = alone('greatrockets', 1, { n: 1 });
  run(1); // (with nobody in reach)
  it.ship.dmg.hull = it.ship.dmg.hullMax = 1e4;
  shoot(sim, pairMiddle(it), new Vector3(0, -1, 0), 10, 20);
  assert.equal(of(run(0.4), 'rails', 'blow').length, 0);
  assert.ok(it.ship.alive && it.ship.dmg.hull < 1e4);
  foes[0].flight.position.copy(before(250));
  run(3);
  foes[0].flight.position.copy(before(30));
  const was = foes[0].dmg.hull;
  it.ship.dmg.hull = 0.01;
  shoot(sim, it.ship.flight.position.clone(), new Vector3(0, -1, 0), 3, 50);
  shoot(sim, it.ship.flight.position.clone().setY(it.ship.flight.position.y - 2), new Vector3(Math.sin(it.yaw), 0, Math.cos(it.yaw)), 3, 50);
  assert.equal(of(run(0.4), 'rails', 'blow').length, 1);
  assert.ok(foes[0].dmg.hull < was);
});

/** One that has a target on the ground and has taken `owed` of you, run till its second has left: `{ ..., rocket (the second), events }`. */
function provoked(owed) {
  const it = alone('greatrockets', 1, { n: 1 }), { sim, foes, before, run, stay } = it;
  stay(before(120, 160, 190));
  shoot(sim, it.it.ship.flight.position.clone(), new Vector3(0, -1, 0), 1, owed * sim.difficulty.hull);
  run(0.3);
  foes[0].flight.position.copy(before(300));
  const events = [];
  for (let i = 0; i < 12 && of(events, 'greatRocket').length < 2; i++) events.push(...run(0.5));
  let rocket = null;
  sim.ordnance.forEachActive((o) => { if (o.skin > 0 && (!rocket || o.life > rocket.life)) rocket = o; });
  sim.ordnance.forEachActive((o) => { if (o.skin > 0 && o !== rocket) sim.ordnance.kill(o); });
  return { ...it, rocket, events };
}

test('the second is for you only once you have done it 60 of damage', () => {
  const calm = provoked(50), hit = provoked(61);
  assert.deepEqual(of(calm.events, 'greatRocket').map((e) => e.yours), [false, false]);
  assert.deepEqual(of(hit.events, 'greatRocket').map((e) => e.yours), [false, true]);
  assert.equal(hit.rocket.target, hit.sim.player);
  assert.equal(calm.rocket.target, null);
  assert.equal(hit.it.owed, 0, 'a hit is answered once');
});

test('with you out of its reach the second is for whoever of your wing is in it', () => {
  const { sim, it, foes, before, run, stay } = alone('greatrockets', 1, { n: 1 });
  stay(before(0, 0, 900));
  sim.callWing({ elite: false });
  const [mate] = sim.wing;
  mate.arrival = 0;
  foes[0].flight.position.copy(before(300));
  shoot(sim, it.ship.flight.position.clone(), new Vector3(0, -1, 0), 1, 61 * sim.difficulty.hull);
  const targets = new Set();
  run(9, () => {
    mate.flight.position.copy(before(120, 60, 120));
    mate.flight.velocity.set(0, 0, 0);
    sim.ordnance.forEachActive((o) => { if (o.skin > 0 && o.target) targets.add(o.target); });
  });
  assert.deepEqual([...targets], [mate]);
});

test('its tank lost, it still fires once it has loaded: it calls for an exchange itself', () => {
  let fired = 0;
  for (const seed of [1, 3]) {
    const sim = warSim({ sector: 8, seed }), { armies } = sim.groundFight, idle = new Map();
    sim.invincible = true;
    for (let i = 0; i < 100 / DT; i++) {
      for (const a of armies) for (const v of a.driven.list) if (v.kind === 'greatrockets') {
        for (const o of v.war.squad.all) if (o !== v) o.ship.alive = false;
        v.ship.dmg.hull = v.ship.dmg.hullMax = 1e5;
        const p = v.ship.flight.position, near = a.marks.some(({ e }) => { const d = e.flight.position.distanceTo(p); return e.alive && d > 160 && d < 380; });
        if (v.salvo.mode === 'set' && idle.get(v) > 0) fired++;
        idle.set(v, near && v.salvo.mode === 'pack' && v.salvo.timer === 0 ? (idle.get(v) ?? 0) + DT : 0);
        assert.ok(idle.get(v) < 25, `seed ${seed}, ${a.side}: loaded and with someone in reach for ${idle.get(v).toFixed(0)} s`);
      }
      sim.step(DT, controls(sim));
      sim.drainEvents();
    }
  }
  assert.ok(fired > 1, `${fired} salvos`);
});

test('it reaches somebody who does not move, and does 60 to them, not 160, by the share the sector gives', () => {
  const { sim, run } = provoked(61), share = sim.difficulty.damage * HITS_YOU[stageOf(8)];
  sim.invincible = false;
  const p = sim.player.dmg;
  p.shield = p.shieldMax = 0;
  p.hull = p.hullMax = 1e5;
  run(8);
  assert.ok(1e5 - p.hull > 25 * share && 1e5 - p.hull <= 61 * share, `${1e5 - p.hull} of ${share}`);
});

test('it turns 0.6 a second and flies 130, and one turned inside flies on and is done', () => {
  const { sim, rocket, run, stay } = provoked(61), whole = sim.player.dmg.hull + sim.player.dmg.shield, d = new Vector3(), serial = rocket.serial;
  let most = 0, was = null, turned = 0;
  sim.invincible = false;
  run(1);
  const start = sim.player.flight.position.clone(), way = new Vector3();
  run(8, () => {
    if (!rocket.active || rocket.serial !== serial) return;
    assert.ok(Math.abs(rocket.vel.length() - 130) < 1);
    d.copy(rocket.vel).normalize();
    if (was) most = Math.max(most, was.angleTo(d) / DT);
    was = d.clone();
    const near = rocket.pos.distanceTo(start);
    if (near < 110 || turned) { // you break across its way as it comes near, at 110
      if (!turned) way.crossVectors(d, new Vector3(0, 1, 0)).normalize();
      turned += DT;
      stay(start.clone().addScaledVector(way, 110 * turned));
    }
  });
  assert.ok(most < 0.62, `${most} a second`);
  assert.ok(turned > 1);
  assert.ok(rocket.target === null || rocket.serial !== serial, 'it has lost you');
  assert.equal(sim.player.dmg.hull + sim.player.dmg.shield, whole, 'and did nothing to you');
});

test('in the air it takes 30, not one shot; and your flares stop it', () => {
  const { sim, rocket, run } = provoked(61), serial = rocket.serial, here = () => rocket.active && rocket.serial === serial, hull = sim.difficulty.hull;
  assert.equal(rocket.skin, 30 * hull);
  const hit = () => { const dir = new Vector3(1, 0, 0).cross(rocket.vel).normalize(); sim.projectiles.spawn({ pos: rocket.pos.clone().addScaledVector(dir, -6).addScaledVector(rocket.vel, 0.01), vel: dir.multiplyScalar(500), damage: 16 * hull, owner: 'player', life: 0.1, radius: 0.5, source: -1 }); };
  run(0.6);
  hit();
  run(0.1);
  assert.ok(here() && rocket.skin < 30 * hull, 'one does not');
  hit();
  run(0.1);
  assert.ok(!here(), 'two do');
  const other = provoked(61), its = other.rocket.serial;
  other.sim.invincible = false;
  other.run(0.7);
  other.sim.flares.spawn({ pos: other.rocket.pos.clone().addScaledVector(other.rocket.vel, 0.15), vel: new Vector3(), life: 5, from: other.sim.player });
  const { hull: was, shield } = other.sim.player.dmg;
  const events = other.run(0.5);
  assert.ok(!(other.rocket.active && other.rocket.serial === its) && of(events, 'ordnanceHit').length > 0, 'a flare does');
  assert.deepEqual([other.sim.player.dmg.hull, other.sim.player.dmg.shield], [was, shield]);
});

test('its muzzles are where the pair stands, on any slope', () => {
  for (const side of ['compact', 'hegemony']) {
    const plan = planVehicle(createRng(1), side, 'greatrockets', 1.25), ship = { plan, pivots: plan.pivots.map(() => ({ yaw: 0, pitch: 0 })), flight: { position: new Vector3(3, 7, -5), quaternion: new Quaternion().setFromAxisAngle(new Vector3(1, 0.4, 0.7).normalize(), 0.5) } };
    const one = gunPoint(ship, 0, new Vector3()), two = gunPoint(ship, 1, new Vector3());
    pairAt(ship, 1.25, 1, _a, _b);
    const middle = _a.clone().lerp(_b, 0.5);
    assert.ok(one.clone().lerp(two, 0.5).distanceTo(middle) < 0.01, side);
    assert.ok(Math.abs(one.distanceTo(two) - 2 * 1.25 * RAILS.aside[side]) < 0.01);
    assert.ok(Math.abs(ATTACKERS[`${side} greatrockets`].main - 2) < 1e-9);
  }
});

test('of each heavy kind an army has one at a time, never more than twelve places, and one pair of its great rockets is under way', () => {
  for (const seed of [2, 5]) {
    const sim = warSim({ sector: 8, seed });
    sim.invincible = true;
    const seen = new Set();
    for (let i = 0; i < 90 / DT; i++) {
      sim.step(DT, controls(sim));
      sim.drainEvents();
      if (i % 20) continue;
      for (const a of sim.groundFight.armies) {
        assert.ok(placesOf(a) <= 12);
        for (const kind of ['shield', 'greatrockets', 'arcgun']) { const n = a.driven.list.filter((v) => v.kind === kind && v.ship.alive).length; assert.ok(n <= 1, `${n} of ${kind}`); if (n) seen.add(kind); }
        const air = [];
        sim.ordnance.forEachActive((o) => { if (o.skin > 0 && o.side === a.side) air.push(o); });
        assert.ok(air.length <= 2);
      }
    }
    assert.equal(seen.size, 3, [...seen].join());
  }
});

test('its hull broken as the rails rise, or between the two, nothing more leaves them, and what stands on them goes up once, for as many as are left', () => {
  for (const a of [0, 1]) {
    const did = {};
    for (const [name, till] of [['rising', (s) => s.mode === 'set' && s.up > 0.5], ['between', (s) => s.mode === 'fire' && s.sent === 1], ['gone', (s) => s.mode === 'stow']]) {
      const { sim, it, foes, before, run } = alone('greatrockets', a, { n: 2 });
      if (a === 0) it.ship.friendly = false; // (yours is not yours to shoot: as if it were theirs)
      foes[0].flight.position.copy(before(250));
      for (let t = 0; t < 12 && !till(it.salvo); t += DT) run(DT);
      assert.ok(till(it.salvo), name);
      foes[1].flight.position.copy(before(12, 22));
      const was = foes[1].dmg.hull;
      it.ship.dmg.hull = 0.01;
      shoot(sim, it.ship.flight.position.clone(), new Vector3(-Math.sin(it.yaw), -0.3, -Math.cos(it.yaw)).normalize(), 3, 50); // (a little down on it: along the ground a rise hides one so low)
      const events = run(6);
      assert.ok(!it.ship.alive, `${name}: it is lost`);
      assert.equal(of(events, 'greatRocket').length, 0, `army ${a}, ${name}: none leaves`);
      did[name] = [of(events, 'rails', 'blow').length, was - foes[1].dmg.hull];
    }
    assert.equal(did.rising[0], 1);
    assert.equal(did.between[0], 1);
    assert.deepEqual(did.gone, [0, 0]);
    assert.ok(did.between[1] > 0 && Math.abs(did.rising[1] - 2 * did.between[1]) < 0.05 * did.rising[1], `two do twice what one does: ${did.rising[1]}, ${did.between[1]}`);
  }
});

test('the first stands on its rail again half way through the wait, the second shortly before it may fire', () => {
  for (const a of [0, 1]) {
    const { it, foes, before, run } = alone('greatrockets', a);
    foes[0].flight.position.copy(before(250));
    assert.equal(it.ship.ai.loaded, 2, 'it comes loaded');
    let since = 0;
    const seen = [];
    run(60, () => {
      if (it.salvo.mode !== 'fire' && it.salvo.sent === 2) seen.push([(since += DT), it.ship.ai.loaded]);
    });
    const at = (t) => seen.find(([s]) => s >= t)?.[1];
    assert.deepEqual([at(1), at(19.5), at(20.5), at(37), at(38)], [0, 0, 1, 1, 2], `army ${a}`);
  }
});
