import { test } from 'node:test';
// The nebula laid out by seed (src/gen/places/nebula.js): its lane, its solids, and room for all that a sector holds.
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { BATTLE_ARENA_RADIUS, planSector, seedFor } from '../src/gen/scene.js';
import { LANE_HALF, START_OPEN, asNebula, nebulaFaults, offGas, offLane, planNebula, seaAt, viewOf } from '../src/gen/places/nebula.js';
import { hullGap } from '../src/sim/boss.js';
import { laneStart } from '../src/sim/escort.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { createSim } from '../src/sim/world.js';
import { matesAt, squadronSim } from './handskit.js';
import { controls } from './simkit.js';

const SEEDS = 200;
const plans = Array.from({ length: SEEDS }, (_, seed) => asNebula(planSector(seed, 'nebula', { descent: seed % 2 === 1 })));
const far = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));

test('the lane is clear from where you come in to the edge, of solids, rocks and gas', () => {
  for (const { seed, place, asteroids, satellites } of plans) {
    assert.deepEqual(nebulaFaults(place), [], `seed ${seed}`);
    for (const o of [...place.solids, ...asteroids, ...satellites]) assert.ok(offLane(o.pos, place.lane) - o.radius >= LANE_HALF - 1e-6, `seed ${seed}`);
    assert.ok(Math.hypot(...place.lane.points.at(-1)) > 1400, 'to the edge');
    for (const q of place.lane.points) {
      for (const p of place.pillars) assert.ok(offGas(q, p) > LANE_HALF);
      assert.ok(q[1] - seaAt(place.sea, q[0], q[2]) > 200, `seed ${seed}: over the sea`);
    }
  }
});

test('the lighthouse stands in about one sector of three, and its beam is seen from afar in the others', () => {
  const lit = plans.filter(({ place }) => place.lighthouse).length / SEEDS;
  assert.ok(lit >= 0.28 && lit <= 0.38, `${lit}`);
  for (const { place } of plans) assert.ok(place.lighthouse ? !place.far : place.far.away > 5000);
});

test('a station, a great hull, a boss and the gate find room, and the planet is open to you', () => {
  for (const { seed, place, planets, descent } of plans) {
    assert.ok(place.solids.every((s) => Math.hypot(...s.pos) - s.radius > START_OPEN - 200), 'round the middle, where you come in and a station stands');
    const open = (p, room) => place.solids.every((s) => far(s.pos, p) > s.radius + room) && planets.every((b) => far(b.pos, p) > b.radius + room);
    let boss = 0, ship = 0, n = 0;
    for (let turn = 0; turn < 24; turn++) for (const up of [-0.4, 0, 0.4]) { // where a boss comes (500 to 750 off) and a capital ship (900)
      const a = (turn / 24) * Math.PI * 2, at = (d) => [Math.sin(a) * Math.cos(up) * d, Math.sin(up) * d, -Math.cos(a) * Math.cos(up) * d];
      n++; boss += open(at(625), 200); ship += open(at(900), 260);
    }
    assert.ok(boss > n * 0.6 && ship > n * 0.5, `seed ${seed}: ${boss}, ${ship} of ${n}`);
    if (descent === null) continue;
    const p = planets[descent], reach = Math.hypot(...p.pos);
    for (let d = 0; d < reach - p.radius; d += 40) assert.ok(place.solids.every((s) => far(s.pos, p.pos.map((v) => (v / reach) * d)) > s.radius + 30), `seed ${seed}: the way to it`);
  }
});

test('six stands, in about equal share, each something great ahead of you with sky over the sea beside it', () => {
  const had = {};
  for (const { seed, place } of plans) {
    had[place.stand] = (had[place.stand] ?? 0) + 1;
    const { gas, sky } = viewOf(place);
    assert.ok(gas > 0.15 && sky > 0.1, `seed ${seed}, ${place.stand}: ${gas} gas, ${sky} sky`);
    assert.ok(place.pillars.length >= 3 && place.pillars.length <= 12, `seed ${seed}: ${place.pillars.length} pillars`);
  }
  assert.equal(Object.keys(had).length, 6);
  for (const [stand, n] of Object.entries(had)) assert.ok(n > SEEDS * 0.09 && n < SEEDS * 0.26, `${stand}: ${n} of ${SEEDS}`);
});

test('a pillar is as wide as its spine says', () => {
  const p = { spine: [[0, 0, 0, 100], [0, 400, 0, 200]] };
  assert.equal(offGas([500, 200, 0], p), 350);
  assert.equal(offGas([0, 700, 0], p), 100);
  assert.ok(offGas([0, 100, 0], p) < 0);
});

test('two sectors differ, and one seed twice is the same', () => {
  assert.equal(new Set(plans.map(({ place }) => JSON.stringify(place.pillars))).size, SEEDS);
  for (const p of plans.slice(0, 20)) assert.deepEqual(planNebula(planSector(p.seed, 'nebula', { descent: p.seed % 2 === 1 })), p.place);
});

test('only with `place` has the sim one: its lighthouse and buoys stop a ship, and great hulls keep off it', () => {
  const seed = Array.from({ length: 40 }, (_, i) => seedFor('nebula', i * 50)).find((s) => planNebula(planSector(s)).lighthouse);
  assert.equal(createSim({ seed }).plan.place, undefined);
  const sim = createSim({ seed, place: true }), { lighthouse, buoys } = sim.plan.place;
  assert.equal(sim.greatPieces.length, 3);
  for (const at of [lighthouse.at, lighthouse.lamp, buoys[0].pos]) assert.ok(sim.obstacleGrid.query({ x: at[0], y: at[1], z: at[2] }, 5, []).some((s) => s.hp === Infinity));
});

const nebulas = []; for (let at = -1; nebulas.length < 60; nebulas.push(at)) at = seedFor('nebula', at + 1);
const rivals = { kind: 'rival', sides: ['hegemony'] }, yours = { kind: 'yours', sides: ['hegemony'] };
const { ship } = squadronSim({ side: 'compact', number: 9, wing: 0, seed: 1 });

test('the prison barge, which steers among great pieces, comes to a nebula with a lighthouse', () => {
  const seed = nebulas.find((s) => planNebula(planSector(s)).lighthouse), sim = createSim({ ...sectorOptions({ ...createRun(seed, [], 'wayfarer', 'compact'), sectorSeed: seed, sector: 9, boss: 'barge', planet: false, twist: null, capital: null, battle: null, territory: rivals, mix: { kind: 'solo' } }), ship, place: true });
  sim.invincible = true;
  sim.spawnBoss(undefined, 'barge');
  for (let i = 0; i < 600; i++) sim.step(1 / 60, controls(sim));
  assert.ok(sim.boss?.alive);
});

// Every sector with something of its own in it, in 60 nebulas each: what stands, and what comes by on a line of its own, is clear of what is solid.
/** The least gap by `off` (a point's) from a solid of the sim's nebula, over its radius. */
const clearOf = (sim, off) => Math.min(...sim.plan.place.solids.map((s) => off(new Vector3(...s.pos)) - s.radius));
/** …and of the line of `route` that starts at `start`. */
const lineGap = (route, start) => (p) => start.clone().addScaledVector(route.dir, Math.max(0, Math.min(route.length, p.clone().sub(start).dot(route.dir)))).distanceTo(p);
const SPECIAL = {
  escort: { room: 90, more: { mix: { kind: 'escort', wing: 0 } }, gaps: (sim) => { const { route } = sim.mission; return [0, 1, 2].map((lane) => clearOf(sim, lineGap(route, laneStart(route, lane)))); } },
  intercept: { room: 150, more: { mix: { kind: 'intercept', wing: 0 } }, gaps: (sim) => [clearOf(sim, lineGap(sim.mission.route, sim.mission.route.start))] },
  defend: { room: 200, more: { mix: { kind: 'defend', wing: 0 }, territory: yours }, gaps: (sim) => [clearOf(sim, (p) => p.distanceTo(sim.station.flight.position)) - sim.station.radius] },
  battle: { room: 150, more: { battle: { rival: 'hegemony' }, arena: BATTLE_ARENA_RADIUS, boss: 'carrier', mix: { kind: 'battle', wing: 0 } }, gaps: (sim) => { for (let i = 0; i < 5; i++) sim.step(1 / 60, controls(sim)); assert.equal(sim.capitals.length, 2); return sim.capitals.map((c) => clearOf(sim, (p) => hullGap(c, p))); } },
  'a capital of yours': { room: 150, more: { mix: { kind: 'squadron', role: 'defence', wing: 3, capital: 'meridian' }, squadron: matesAt('compact', 'regular', 3, 1) }, gaps: (sim) => { assert.equal(sim.capitals.length, 1); return [clearOf(sim, (p) => hullGap(sim.capitals[0], p))]; } },
  'a raid': { room: 150, more: { capital: 'bastion', boss: 'carrier' }, gaps: (sim) => { const { position, quaternion } = sim.capitalSpot(650, 'bastion'); const cap = sim.warpCapital(position, quaternion, 'bastion', { arrived: true }); return [clearOf(sim, (p) => hullGap(cap, p))]; } },
};
for (const [kind, { room, more, gaps }] of Object.entries(SPECIAL)) test(`60 nebulas with ${kind}: clear of the lighthouse and the buoys`, () => {
  for (const seed of nebulas) {
    const run = { ...createRun(seed, [], 'wayfarer', 'compact'), sectorSeed: seed, sector: 9, boss: null, planet: false, twist: null, capital: null, battle: null, territory: rivals, mix: { kind: 'solo' }, ...more };
    const sim = createSim({ ...sectorOptions(run), ship, place: true });
    for (const gap of gaps(sim)) assert.ok(gap >= room, `seed ${seed}: ${Math.round(gap)} clear`);
  }
});
