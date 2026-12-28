// The way out over the ground a flier's pull-up keeps (ai.js pullUp, mustEscape): its forecast ends as soon as nothing there is
// (`terrain.highest`) can be come down to, and tells what the whole of it does.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { createRng } from '../src/core/rng.js';
import { BASE_PLAN, OUTPOSTS } from '../src/gen/baseplan.js';
import { createTerrain } from '../src/gen/terrain.js';
import { pullUp } from '../src/sim/ai.js';
import { FLIGHT_DEFAULTS, createFlightState } from '../src/sim/flight.js';

// Over the base's own land few come near the height it is cut short by; over flat ground as high as `highest` says, all do.
for (const [over, flat] of [['peaks and valleys', false], ['flat ground at its highest', true]]) test(`a way out cut short over everything there is steers as the whole of it does, over ${over}, at any speed and slant`, () => {
  const rng = createRng(3).fork('wayout'), base = createTerrain(BASE_PLAN), land = flat ? { ...base, surfaceAt: () => base.highest, normalAt: (x, z, out) => out.set(0, 1, 0) } : base, asked = [0, 0];
  const grounds = [land.highest, Infinity].map((highest, i) => ({ ...land, highest, surfaceAt: (x, z) => { asked[i]++; return land.surfaceAt(x, z); } }));
  let climbs = 0;
  for (let k = 0; k < 20000; k++) {
    const maxSpeed = rng.range(20, 130), accel = rng.pick([4, 12, 30, 60]), o = rng.pick(OUTPOSTS), x = o.x + rng.range(-400, 400), z = o.z + rng.range(-400, 400);
    const params = { ...FLIGHT_DEFAULTS, maxSpeed, minSpeed: rng.range(0, 15), accel, boostSpeed: maxSpeed * 1.8, pitchRate: rng.range(0.3, 3), yawRate: rng.range(0.3, 3), rollRate: rng.range(0.4, 4) };
    const f = createFlightState({ position: new Vector3(x, Math.max(land.surfaceAt(x, z) + 5, rng.range(flat ? base.highest : 60, 620)), z), params });
    f.quaternion.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize();
    f.velocity.set(rng.range(-1, 1), rng.range(-1, 0.5), rng.range(-1, 1)).setLength(rng.range(0, 1.6) * maxSpeed);
    f.throttle = rng.next();
    if (rng.chance(0.2)) Object.assign(f, { knock: 0.5, knockMax: 0.6 }).spin.set(rng.range(-2, 2), rng.range(-2, 2), rng.range(-2, 2));
    const c = { pitch: rng.range(-1, 1), yaw: rng.range(-1, 1), roll: rng.range(-1, 1), throttle: rng.range(-1, 1), boost: rng.chance(0.3), fire: false }, floats = rng.chance(0.2);
    const [cut, whole] = grounds.map((terrain) => {
      const ship = { flight: f, radius: 5, climbOut: { until: 0, found: 0, dir: new Vector3() } };
      return { c: pullUp(ship, { time: 1, terrain }, c, { params, goal: null, floats }), out: ship.climbOut };
    });
    assert.deepEqual(cut, whole);
    if (whole.out.until > 1) climbs++;
  }
  assert.ok(climbs > 1500 && climbs < 15000, `${climbs} must climb`);
  assert.ok(asked[0] < 0.97 * asked[1], `${asked[0]} looks at the ground, ${asked[1]} for the whole`);
});
