import { test } from 'node:test';
// The nebula laid out by seed (src/gen/places/nebula.js): its lane, its solids, and room for all that a sector holds.
import assert from 'node:assert/strict';
import { planSector, seedFor } from '../src/gen/scene.js';
import { LANE_HALF, START_OPEN, asNebula, nebulaFaults, offLane, pillarAt, planNebula, seaAt } from '../src/gen/places/nebula.js';
import { createSim } from '../src/sim/world.js';

const SEEDS = 200;
const plans = Array.from({ length: SEEDS }, (_, seed) => asNebula(planSector(seed, 'nebula', { descent: seed % 2 === 1 })));
const far = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));

test('the lane is clear from where you come in to the edge, of solids, rocks and gas', () => {
  for (const { seed, place, asteroids, satellites } of plans) {
    assert.deepEqual(nebulaFaults(place), [], `seed ${seed}`);
    for (const o of [...place.solids, ...asteroids, ...satellites]) assert.ok(offLane(o.pos, place.lane) - o.radius >= LANE_HALF - 1e-6, `seed ${seed}`);
    assert.ok(Math.hypot(...place.lane.points.at(-1)) > 1400, 'to the edge');
    for (const q of place.lane.points) {
      for (const p of place.pillars) { const c = pillarAt(p, q[1]); assert.ok(Math.hypot(c.x - q[0], c.z - q[2]) > c.wide + LANE_HALF); }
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

test('two sectors differ, and one seed twice is the same', () => {
  assert.equal(new Set(plans.map(({ place }) => JSON.stringify(place.pillars))).size, SEEDS);
  assert.equal(new Set(plans.map(({ place }) => place.stand)).size, 4);
  for (const p of plans.slice(0, 20)) assert.deepEqual(planNebula(planSector(p.seed, 'nebula', { descent: p.seed % 2 === 1 })), p.place);
});

test('only with `place` has the sim one: its lighthouse and buoys stop a ship, and great hulls keep off it', () => {
  const seed = Array.from({ length: 40 }, (_, i) => seedFor('nebula', i * 50)).find((s) => planNebula(planSector(s)).lighthouse);
  assert.equal(createSim({ seed }).plan.place, undefined);
  const sim = createSim({ seed, place: true }), { lighthouse, buoys } = sim.plan.place;
  assert.equal(sim.greatPieces.length, 3);
  for (const at of [lighthouse.at, lighthouse.lamp, buoys[0].pos]) assert.ok(sim.obstacleGrid.query({ x: at[0], y: at[1], z: at[2] }, 5, []).some((s) => s.hp === Infinity));
});
