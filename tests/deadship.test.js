// The dead ship: its plan, where it lies, and what it stops (see docs/superpowers/specs/2026-12-23-dead-ship-design.md,
// src/gen/deadshipplan.js and src/sim/deadship.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion, Vector3 } from 'three';
import { WAY, deadShip } from '../src/gen/deadshipplan.js';
import { ENVIRONMENTS, STAR_HEAT_RANGE, planSector, seedFor } from '../src/gen/scene.js';
import { hulkSpheres } from '../src/gen/hulks.js';
import { hullGap, hullOf, shipHit } from '../src/sim/boss.js';
import { BODY_ROOM, DEAD_SHIP_FROM, FIELD_ROOM, FIELD_TIMES, ODDS, START_ROOM, clearRound, layDeadShip } from '../src/sim/deadship.js';
import { advanceRun, createRun, deadShipAt, restartSector, routeCards, sectorOptions } from '../src/sim/run.js';
import { fillTerritory } from '../src/sim/territory.js';
import { SOLO } from '../src/sim/sectormix.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { GATE_RADIUS, createSim } from '../src/sim/world.js';
import { castFor, lineFor, newWar } from '../src/sim/campaign.js';
import { createRng } from '../src/core/rng.js';
import { quiet } from './flightkit.js';
import { DT, controls } from './simkit.js';

const SEEDS = Array.from({ length: 60 }, (_, i) => i + 1);
/** A plan's solids as a hull at the origin. */
const standing = (plan) => ({ hull: hullOf(plan), flight: { position: new Vector3(), quaternion: new Quaternion() } });
/** The least and the greatest z any corner of `plan`'s solids has: the tip of its bow, and of its stern. */
function span(plan) {
  const zs = plan.solids.flatMap(({ center, half, turn }) => [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => {
    const v = new Vector3(x * half[0], y * half[1], z * half[2]);
    return center[2] + (turn ? v.applyQuaternion(turn) : v).z;
  }))));
  return [Math.min(...zs), Math.max(...zs)];
}
/** `n` ways evenly round a sphere. */
const ways = (n) => Array.from({ length: n }, (_, j) => {
  const u = -1 + (2 * (j + 0.5)) / n, a = j * 2.39996, s = Math.sqrt(1 - u * u);
  return new Vector3(s * Math.cos(a), u, s * Math.sin(a));
});

test('the line through it, bow to stern, keeps 20 clear of every wall, whatever the seed', () => {
  const p = new Vector3();
  for (const seed of SEEDS) {
    const { line, ...plan } = deadShip(seed), ship = standing(plan);
    let least = Infinity;
    for (let i = 0; i + 1 < line.length; i++) {
      const n = Math.ceil(line[i].distanceTo(line[i + 1]) / 3);
      for (let k = 0; k <= n; k++) least = Math.min(least, hullGap(ship, p.lerpVectors(line[i], line[i + 1], k / n)));
    }
    assert.ok(least >= 20, `seed ${seed}: ${least.toFixed(1)}`);
    const [bow, stern] = span(plan);
    assert.ok(line[0].z < bow && line.at(-1).z > stern, `seed ${seed}: it starts and ends outside`);
  }
});

test('from every piece of it there is sky in view', () => {
  const rays = ways(400), end = new Vector3();
  for (const seed of SEEDS) {
    const plan = deadShip(seed), ship = standing(plan);
    for (const piece of plan.pieces) {
      for (const at of piece.middles) {
        const seen = rays.filter((d) => shipHit(ship, at, end.copy(at).addScaledVector(d, 1500), 0, 1) === null).length;
        assert.ok(seen >= 8, `seed ${seed}, ${piece.kind}: ${seen} of 400`); // 2% of all there is to see: a patch 16° across
      }
    }
  }
});

test('six ways in or more, each wide enough for any ship, its outside out in the open', () => {
  for (const seed of SEEDS) {
    const plan = deadShip(seed), ship = standing(plan);
    assert.ok(plan.ways.length >= 6);
    for (const { kind, inside, outside } of plan.ways) {
      assert.equal(shipHit(ship, inside, outside, 16, 1), null, `seed ${seed}: the ${kind} way`);
      const away = outside.clone().sub(inside).setLength(1000).add(outside);
      assert.equal(shipHit(ship, outside, away, 16, 1), null, `seed ${seed}: beyond the ${kind} way`);
    }
    assert.deepEqual([...new Set(plan.ways.map((w) => w.kind))].sort(), ['bow', 'break', 'ribs', 'roof', 'side', 'stern']);
  }
});

test('never two the same, never two tight pieces together, always the size of a capital', () => {
  const orders = new Set(), breaks = new Set(), order = (plan) => plan.pieces.map((p) => p.kind + p.flip).join();
  for (const seed of SEEDS) {
    const plan = deadShip(seed), kinds = plan.pieces.map((p) => p.kind), tight = kinds.map((k) => k === 'way' || k === 'twin');
    orders.add(order(plan));
    breaks.add(plan.breakAt);
    assert.equal(kinds.length, 9);
    assert.equal(kinds[4], 'heart');
    assert.ok(tight.every((t, i) => !t || !tight[i + 1]), kinds.join(' '));
    assert.ok(!tight[3] && !tight[5], 'nothing tight at the middle hall\'s doors');
    const [bow, stern] = span(plan);
    assert.ok(stern - bow > 1000 && stern - bow < 1050, `${(stern - bow).toFixed(0)} long`);
    assert.ok(plan.solids.length < 130, `${plan.solids.length} solids`);
  }
  assert.equal(orders.size, SEEDS.length);
  assert.deepEqual([...breaks].sort(), [4, 5]);
  assert.deepEqual(deadShip(7), deadShip(7));
  assert.ok(WAY.wide === 58 && WAY.high === 52);
});

test('its slanted corners run along the hull they join, past the break too', () => {
  const along = (s) => new Vector3(0, 0, 1).applyQuaternion(s.turn ?? new Quaternion());
  for (const seed of SEEDS) {
    const { solids } = deadShip(seed), far = (a, b) => Math.hypot(...a.center.map((c, i) => c - b.center[i]));
    const plates = solids.filter((s) => s.part === 'floor' || s.part === 'roof' || s.part === 'side');
    for (const corner of solids.filter((s) => s.part === 'corner')) {
      const plate = plates.reduce((best, s) => (far(s, corner) < far(best, corner) ? s : best));
      assert.ok(along(corner).dot(along(plate)) > 0.9999, `seed ${seed}: a corner out of line`);
    }
  }
});

test('it lies in any sector clear of your start, the bodies and the edge, its roof to the sun and the field out of it', () => {
  const up = new Vector3();
  for (const environment of ENVIRONMENTS) {
    let ahead = 0;
    for (const seed of SEEDS) {
      const plan = planSector(seed, environment), ship = layDeadShip(seed, plan), where = `${environment} ${seed}`;
      assert.ok(ship, `${where}: it has a berth`);
      const gap = hullGap(ship, new Vector3());
      assert.ok(gap >= START_ROOM && gap < 2 * START_ROOM, `${where}: ${gap.toFixed(0)} from your start`);
      assert.ok(ship.flight.position.length() + ship.radius < plan.arena - 100, `${where}: inside the edge`);
      for (const p of plan.planets) assert.ok(hullGap(ship, new Vector3(...p.pos)) - p.radius >= BODY_ROOM, `${where}: off a planet`);
      const star = new Vector3(...plan.star.pos);
      assert.ok(hullGap(ship, star) - plan.star.radius * STAR_HEAT_RANGE >= BODY_ROOM, `${where}: out of the heat`);
      assert.ok(up.set(0, 1, 0).applyQuaternion(ship.flight.quaternion).dot(star.normalize()) > 0.6, `${where}: its roof to the sun`);
      const field = clearRound(plan, ship);
      for (const o of [...field.asteroids, ...field.satellites, ...hulkSpheres(field.wrecks)]) assert.ok(hullGap(ship, new Vector3(...o.pos)) - o.radius >= FIELD_ROOM, `${where}: a rock in it`);
      assert.ok(field.asteroids.length > plan.asteroids.length * 0.5, `${where}: ${field.asteroids.length} of ${plan.asteroids.length} rocks left`);
      const { x, z } = ship.flight.position;
      if (-z > Math.abs(x)) ahead++;
    }
    assert.ok(ahead > SEEDS.length * 0.75, `${environment}: ahead of you in ${ahead} of ${SEEDS.length}`);
  }
});

/** A belt whose dead ship lies among rocks, which are taken out for it. */
const ROCKY = seedFor('belt', 4300);
const runAt = (over = {}) => ({
  ...createRun(3, [], 'wayfarer', 'compact'), sector: 8, boss: null, planet: false, twist: null, mix: SOLO,
  territory: fillTerritory('rival1', 'compact', 'hegemony'), sectorSeed: ROCKY, deadShip: true, ...over,
});
const simAt = (over = {}) => createSim({
  ...sectorOptions(runAt(over)), tuning: { ...TUNING_DEFAULTS },
  loadout: mergeLoadout({ primary: { id: 'pulse', level: 3 }, secondaries: [{ id: 'seeker', level: 3 }], shield: { id: 'standard', level: 3 }, modules: [] }),
});

test('in a sector it is a solid hull like any other; without one the sector has none', () => {
  const sim = simAt(), plain = simAt({ deadShip: false });
  assert.ok(sim.solidHulls.includes(sim.deadShip));
  assert.equal(plain.deadShip, null);
  assert.equal(plain.solidHulls.length, 0);
  assert.ok(sim.asteroids.length < plain.asteroids.length);
  for (const a of sim.asteroids) assert.ok(hullGap(sim.deadShip, a.pos) - a.radius >= FIELD_ROOM);
  const at = sim.deadShip.flight.position.clone();
  sim.invincible = true;
  for (let i = 0; i < 600; i++) sim.step(DT, controls(sim));
  assert.ok(sim.solidHulls.includes(sim.deadShip) && sim.deadShip.flight.position.equals(at), 'it does not move');
});

/** `sim` quiet, your ship `back` short of a wall of the dead ship, facing it: the reactor in the middle hall, seen from the way past it. `at`, the wall's face. */
function atWall(sim, back) {
  const ship = sim.deadShip, reactor = ship.plan.solids.find((s) => s.part === 'reactor');
  const world = (v) => v.applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
  const middle = new Vector3(...reactor.center), out = new Vector3(-ship.plan.pieces[4].flip, 0, 0);
  if (reactor.turn) out.applyQuaternion(reactor.turn);
  const at = world(middle.clone().addScaledVector(out, reactor.half[0])), normal = out.applyQuaternion(ship.flight.quaternion);
  const f = sim.player.flight;
  f.position.copy(at).addScaledVector(normal, back);
  f.quaternion.setFromUnitVectors(new Vector3(0, 0, -1), normal.clone().negate());
  f.velocity.set(0, 0, 0);
  return { at, normal, behind: at.clone().addScaledVector(normal, -2 * reactor.half[0] - 12) };
}

test('shots, missiles and ships stop on its walls', () => {
  const sim = simAt();
  sim.invincible = true;
  const { at, normal, behind } = atWall(sim, 40);
  const foe = sim.spawnEnemy('gunboat', behind);
  assert.ok(foe);
  const hull = foe.dmg.hull + foe.dmg.shield, from = at.clone().addScaledVector(normal, 20);
  const hold = () => { foe.flight.position.copy(behind); foe.flight.velocity.set(0, 0, 0); sim.player.flight.velocity.set(0, 0, 0); };
  assert.ok(sim.projectiles.spawn({ pos: from.clone(), vel: normal.clone().multiplyScalar(-400), damage: 10, owner: 'player', life: 1, radius: 0.6 }));
  for (let i = 0; i < 30; i++) { sim.step(DT, controls(sim)); hold(); }
  assert.equal(foe.dmg.hull + foe.dmg.shield, hull, 'a shot stopped');
  // a missile of yours after the ship behind it, and one of its after you
  for (const [owner, target, pos] of [['player', foe, from.clone()], ['enemy', sim.player, behind.clone().addScaledVector(normal, 10)]]) {
    const vel = target.flight.position.clone().sub(pos).setLength(200), events = [];
    sim.drainEvents();
    assert.ok(sim.ordnance.spawn({ kind: 'missile', pos, vel, damage: 20, life: 5, turnRate: 3, speed: 200, target, targetId: target.id, owner, side: owner === 'enemy' ? foe.side : null }));
    for (let i = 0; i < 60; i++) { sim.step(DT, controls(sim)); hold(); events.push(...sim.drainEvents()); }
    const struck = events.find((e) => e.type === 'ordnanceHit');
    assert.ok(struck && struck.targetId === null && hullGap(sim.deadShip, struck.pos) < 3, `the ${owner}'s missile struck the wall`);
  }
  assert.equal(foe.dmg.hull + foe.dmg.shield, hull, 'and not the ship behind it');
  // and your ship
  const f = sim.player.flight;
  f.velocity.copy(normal).multiplyScalar(-60);
  let least = Infinity;
  for (let i = 0; i < 90; i++) { sim.step(DT, controls(sim, { throttle: 1 })); least = Math.min(least, hullGap(sim.deadShip, f.position)); }
  assert.ok(least > 0, `your ship stayed out of it (${least.toFixed(1)})`);
});

test('nothing spawns in it and no gate opens in it, though you are inside', () => {
  const sim = simAt();
  sim.invincible = true;
  const events = [], inIt = sim.deadShip.plan.pieces[4].middles[0].clone().applyQuaternion(sim.deadShip.flight.quaternion).add(sim.deadShip.flight.position);
  for (let i = 0; i < 60 * 240 && sim.phase !== 'gate'; i++) {
    sim.player.flight.position.copy(inIt);
    sim.player.flight.quaternion.copy(sim.deadShip.flight.quaternion); // facing its bow, so the first place tried for the gate is in its halls
    sim.player.flight.velocity.set(0, 0, 0);
    sim.step(DT, controls(sim));
    const now = sim.drainEvents();
    events.push(...now.filter((e) => e.type === 'spawn').map((e) => e.ship.flight.position.clone()));
    if (i % 120 === 0) sim.killAllEnemies();
  }
  assert.equal(sim.phase, 'gate');
  assert.ok(events.length > 5);
  for (const p of events) assert.ok(hullGap(sim.deadShip, p) >= FIELD_ROOM, `one spawned ${hullGap(sim.deadShip, p).toFixed(0)} from a wall`);
  assert.ok(hullGap(sim.deadShip, sim.gate.pos) > GATE_RADIUS + 60);
});

test('which sectors have one: ordinary solo ones without a boss from sector 3, by the odds of whose pilot flies there, more in the wreck fields', () => {
  const card = { mix: SOLO, boss: null, planet: false, twist: null, capital: null, battle: null, territory: fillTerritory('open', 'compact', 'hegemony') };
  const share = (environment, over = {}, from = {}) => {
    let n = 0;
    for (let seed = 1; seed <= 900; seed++) if (deadShipAt({ ...runAt({ sector: 6, lastTrap: 6, deadShip: false, ...from }), seed }, { ...card, sectorSeed: seedFor(environment, seed * 31), ...over })) n++;
    return n / 900;
  };
  for (const [side, odds] of [['compact', ODDS.navy], [null, ODDS.none], ['bloom', ODDS.bloom]]) {
    assert.ok(Math.abs(share('belt', {}, { side }) - odds) < 0.05, `${side}`);
    assert.ok(Math.abs(share('wrecks', {}, { side }) - Math.min(1, odds * FIELD_TIMES)) < 0.05, `${side}, a wreck field`);
  }
  assert.ok(share('wrecks', {}, { sector: DEAD_SHIP_FROM - 1 - 1 }) === 0 && share('wrecks', {}, { sector: DEAD_SHIP_FROM - 1 }) > 0);
  const never = [
    { boss: 'carrier' }, { planet: true }, { capital: 'bastion' }, { battle: { rival: 'hegemony' } }, { mix: { kind: 'squadron', role: 'attack', wing: 3 } },
    { mix: { kind: 'escort', wing: 0 } }, { mix: { kind: 'solo', wing: 0, duel: true } }, { territory: { kind: 'rival', sides: ['bloom'] } },
  ];
  for (const over of never) assert.equal(share('wrecks', over), 0, JSON.stringify(over));
});

test('a run has the ones deadShipAt says, a sector a Snare waits before too, once you are out of it; each goes with its sector', () => {
  let had = 0, trapped = 0;
  for (let seed = 1; seed <= 60; seed++) {
    let run = createRun(seed, [], 'wayfarer', 'compact');
    assert.equal(run.deadShip, false);
    for (let i = 0; i < 9; i++) {
      const card = routeCards(run)[0], due = deadShipAt(run, card);
      run = advanceRun(run, { cleared: true, pilotLog: {}, flight: null, space: null, ...quiet() }, card);
      assert.equal(run.deadShip, due);
      assert.equal(sectorOptions(run).sector.deadShip, due && run.leg !== 'trap' ? true : undefined);
      if (due) had++;
      if (due && run.leg === 'trap') {
        trapped++;
        assert.equal(sectorOptions({ ...run, leg: 'space' }).sector.deadShip, true);
      }
      assert.equal(restartSector(run).deadShip, false);
    }
  }
  assert.ok(had > 15 && trapped > 3, `${had}, ${trapped} past a Snare`);
});

test('about half of all runs meet one by sector 10, whoever flies', () => {
  for (const side of ['compact', null, 'bloom']) {
    const rng = createRng(3).fork('half of runs'), wars = Array.from({ length: 10 }, (_, i) => newWar(i + 1).campaign), n = 300;
    let met = 0;
    for (let r = 0; r < n; r++) {
      const campaign = wars[r % wars.length];
      let run = createRun(rng.int(0, 2 ** 31), [], 'wayfarer', side, {}, side ? lineFor(campaign, side) : 0, castFor(campaign, side)), any = false;
      while (run.sector < 10) {
        run = advanceRun(run, { cleared: true, pilotLog: {}, flight: null, space: null, ...quiet() }, rng.pick(routeCards(run)));
        any ||= run.deadShip;
      }
      if (any) met++;
    }
    assert.ok(met / n > 0.41 && met / n < 0.59, `${side}: ${(100 * met / n).toFixed(0)}% of runs`);
  }
});
