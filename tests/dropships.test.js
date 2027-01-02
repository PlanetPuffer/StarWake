// Dropships for any fight (src/sim/dropships.js), as the attack on your base flies them (src/sim/basefight.js): down to a
// landing ground, what they carry set down there, and off again; shot down before that, nothing. The Bloom pilot's own
// ground, where they first came, is held by tests/bloomground.test.js.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { shipGap, shipHit } from '../src/sim/boss.js';
import { DT, controls } from './simkit.js';
import { PILOTS, baseSim, baseWith } from './basefightkit.js';
import { LANDINGS, wallAt } from '../src/gen/baseplan.js';
import { drops, forceAt } from '../src/sim/baseattack.js';
import { VEHICLES_MOST } from '../src/sim/basedrops.js';
import { FLIERS_MOST } from '../src/sim/basefight.js';
import { LANDS } from '../src/sim/smallforce.js';
import { LANDER_RADIUS } from '../src/gen/shipplan.js';
import { landingWaves } from '../src/sim/dropships.js';

/** The attack flown for `seconds`, or till `until(sim)`; `each(sim)` after every step. No defence of yours fires. */
function fly(sim, seconds, { until = () => false, each = () => {} } = {}) {
  const events = [];
  for (let i = 0; i < seconds / DT && !until(sim); i++) {
    sim.step(DT, controls(sim));
    events.push(...sim.drainEvents());
    each(sim);
  }
  return events;
}
const bare = (more = {}) => baseSim({ base: baseWith({}, { free: false }), ...more });

test('one alone first, then two at a time', () => {
  assert.deepEqual([1, 2, 3, 6, 8].map(landingWaves), [[1], [1, 1], [1, 2], [1, 2, 2, 1], [1, 2, 2, 2, 1]]);
  assert.deepEqual([2, 4, 5, 6, 8, 14, 30].map((s) => drops(s)), [2, 3, 3, 4, 6, 6, 6]);
  assert.deepEqual([2, 4, 5, 6, 8, 14, 30].map((s) => forceAt(s)), [6, 8, 8, 10, 12, 16, 16], 'its force grows on: skipping one costs no less for the dropships being fewer');
});

test("a dropship comes down on a landing ground, sets its seven down and flies off as a raider, never over the town on its way in", () => {
  for (const [side, by] of PILOTS) {
    const sim = bare({ side, by, sector: 5 }), { landings } = sim.baseFight;
    const events = fly(sim, 90, { until: () => landings[0]?.phase === 'landed', each: () => {
      for (const { ship, phase } of landings) if (phase === 'glide') { const p = ship.flight.position; assert.ok(Math.hypot(p.x, p.z) > wallAt(Math.atan2(p.z, p.x)), 'over the wall'); }
    } });
    const [k] = landings, p = k.ship.flight.position;
    assert.equal(landings.length, 1); // (from sector 8 on the first wave has a second)
    assert.equal(events.filter((e) => e.type === 'dropship').length, 1);
    assert.equal(k.ship.side, by);
    assert.ok(!k.ship.friendly && !k.ship.landing);
    assert.ok(LANDINGS.some(({ x, z }) => Math.hypot(p.x - x, p.z - z) < 60), 'over one of the landing grounds');
    assert.deepEqual(k.squad.map((v) => [v.ship.alive, v.ship.side, v.ship.friendly, v.ship.fenced]), Array(LANDS).fill([true, by, false, false]));
  }
});

/** The corners of what `ship` is hit on, in the world. */
const corners = ({ hull, flight }) => hull.solids.map(({ center: m, half: h }) => [m.x, m.y, m.z, h.x, h.y, h.z]).flatMap(([x, y, z, a, b, c]) => [-1, 1].flatMap((i) => [-1, 1].flatMap((j) => [-1, 1].map((k) => new Vector3(x + i * a, y + j * b, z + k * c).applyQuaternion(flight.quaternion).add(flight.position)))));

test('it comes down on each landing ground clear of the wall, on its legs, and flies clear of the town and the ground', () => {
  const met = new Set();
  for (let seed = 1; met.size < 3; seed++) {
    const sim = bare({ seed }), { landings } = sim.baseFight;
    fly(sim, 25, { until: () => landings.length > 0 });
    const [k] = landings, { ship, on } = k;
    if (met.has(on.id)) continue;
    met.add(on.id);
    assert.equal(ship.plan.radius, LANDER_RADIUS);
    let least = Infinity, low = Infinity, i = 0;
    fly(sim, 150, { each: () => { // (its squad gone, it is over the town for the last of it)
      sim.baseFight.stands.tower.dmg.hull = sim.baseFight.stands.tower.dmg.hullMax;
      if (k.phase === 'landed') for (const v of k.squad) v.ship.alive = false;
      if (i++ % 6) return;
      for (const at of corners(ship)) {
        for (const s of sim.standing) least = Math.min(least, shipGap(s, at, 1));
        if (k.phase !== 'unload' && k.phase !== 'shut') low = Math.min(low, at.y - sim.terrain.surfaceAt(at.x, at.z));
      }
      if (k.phase !== 'unload') return;
      assert.ok(corners(ship).every((at) => Math.hypot(at.x - on.x, at.z - on.z) < on.r), `${on.id}: off its ground`);
      const legs = ship.flight.position.y - ship.plan.foot - sim.terrain.surfaceAt(on.x, on.z);
      assert.ok(Math.abs(legs) < 0.5, `${on.id}: its legs ${legs} over the ground`);
    } });
    assert.ok(ship.presses, 'it came for the tower');
    assert.ok(least > 4, `${on.id}: ${least} from what stands`);
    assert.ok(low > 1.5, `${on.id}: ${low} over the ground`);
  }
});

test('it is hit where it is drawn: on its hold and its engines, not beside them', () => {
  const sim = bare(), { landings } = sim.baseFight;
  fly(sim, 40, { until: () => landings[0]?.phase === 'glide' });
  const { ship } = landings[0], shot = (x, z) => shipHit(ship, ...[60, -60].map((y) => new Vector3(x, y, z).applyQuaternion(ship.flight.quaternion).add(ship.flight.position)), 0.3, 1) !== null;
  assert.deepEqual([shot(0, 0), shot(0, -25), shot(0, 38), shot(24, 17), shot(-24, 17)], [true, true, true, true, true]);
  assert.deepEqual([shot(24, -5), shot(34, 17), shot(20, -36)], [false, false, false]);
});

test('shot down with its load aboard, it sets nothing down; after that, its load drives on', () => {
  const sim = bare(), { landings, vehicles } = sim.baseFight;
  fly(sim, 40, { until: () => landings[0]?.phase === 'settle' });
  landings[0].ship.alive = false;
  fly(sim, 3);
  assert.equal(landings[0].phase, 'down');
  assert.equal(sim.baseFight.vehicles.length, 0);
  fly(sim, 90, { until: () => landings.length > 1 && landings[1].out });
  const out = landings.filter((k) => k.out).length;
  assert.ok(out > 0);
  for (const k of landings) k.ship.alive = false;
  fly(sim, 1);
  assert.equal(vehicles.length, out * LANDS);
});

test("the vehicles drive for the wall", () => {
  const sim = bare(), { landings } = sim.baseFight;
  fly(sim, 60, { until: () => landings[0]?.out });
  const { squad } = landings[0]; // (over an open base: how they come to a wall is vehicles.test.js's)
  const were = squad.map((v) => v.ship.flight.position.clone());
  fly(sim, 2.5 * Math.ceil(LANDS / 2)); // (two by two down the ramp, and each row waits for the one before it)
  for (const [i, v] of squad.entries()) assert.ok(v.ship.flight.position.distanceTo(were[i]) > 12, `${v.kind} ${i} drives`);
  fly(sim, 80);
  for (const v of squad) { // the tanks are through a wall at I by now; what fires from outside stays there
    const p = v.ship.flight.position, short = Math.hypot(p.x, p.z) - wallAt(Math.atan2(p.z, p.x));
    assert.ok(short < 130 && (v.kind === 'tank' || short > -20), `${v.kind} ${short.toFixed(0)} short of the wall`);
  }
});

test('its fliers are the ones their navy has by the sector, eight at most beside the dropships, and a dropship with no room waits', () => {
  for (const [side, by] of PILOTS.slice(0, 2)) {
    let most = 0;
    const sim = bare({ side, by, sector: 14 });
    fly(sim, 260, { each: ({ baseFight: { fliers, vehicles } }) => {
      most = Math.max(most, fliers.length);
      assert.ok(fliers.length <= FLIERS_MOST && vehicles.length <= VEHICLES_MOST);
      assert.ok(fliers.every((e) => e.side === by && !e.fenced));
    } });
    assert.ok(most >= FLIERS_MOST - 2, `${most} at once`);
  }
});

test('the same seed, the same attack', () => {
  const [a, b] = [0, 1].map(() => {
    const sim = baseSim({ seed: 5 });
    fly(sim, 70);
    return JSON.stringify([sim.enemies.map((e) => [e.role, e.flight.position.toArray(), e.dmg.hull]), sim.baseFight.landings.map((k) => k.phase)]);
  });
  assert.equal(a, b);
});

test('two that come together make for a landing ground each', () => {
  for (let seed = 1; seed <= 6; seed++) {
    const sim = bare({ seed }), { landings } = sim.baseFight;
    fly(sim, 160, { until: () => landings.length === 3, each: () => { for (const k of landings) if (k.phase === 'glide') k.ship.alive = false; } });
    assert.equal(landings.length, 3);
    assert.notEqual(landings[1].on.id, landings[2].on.id);
  }
});
