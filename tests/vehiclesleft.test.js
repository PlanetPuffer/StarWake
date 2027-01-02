// A vehicle you left past your wall, found again when you come back (sim/vehicles.js `again`): its lane still knows where the wall is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANDINGS, WAYS } from '../src/gen/baseplan.js';
import { laneFor } from '../src/sim/basevehicles.js';
import { baseSim, baseWith } from './basefightkit.js';
import { DT, controls } from './simkit.js';

test('one left past your wall, short of it or on it comes back where it was, its lane still knowing where the wall is', () => {
  const sim = baseSim({ sector: 8, size: 'siege', base: baseWith({}, { free: false, wall: 0 }) }), { driven } = sim.baseFight, { id } = LANDINGS[0];
  const way = WAYS.findIndex((w) => w.from === id), gone = (squad) => { for (const v of squad) v.ship.alive = false; return squad.map((v) => v.kind); };
  let n = 0, kinds = gone(driven.again(n, null, 0, id));
  while (kinds[0] !== 'shield') kinds = gone(driven.again(++n, null, 0, id));
  const lanes = kinds.map((kind, i) => laneFor(way, kind, i, i > 0 && i < 3)); // (the two behind the shield vehicle keep to its lane)
  for (const past of [12, 2, 1, 0, -3]) { // places past the wall
    const left = lanes.map((lane, i) => ({ kind: kinds[i], i, way, left: lane.left[lane.breach + past], hull: 1 }));
    left.forEach((one, i) => {
      const squad = driven.again(n, [one], 0, id), [v] = squad; // (alone: of two left at one place, one comes back behind the other)
      const whole = lanes[i], at = whole.points[whole.breach + past], p = v.ship.flight.position, { points, breach, hold } = v.lane;
      assert.deepEqual(points[breach], whole.points[whole.breach], `${v.kind}, ${past} past: the wall's place`);
      assert.ok(Math.hypot(p.x - at.x, p.z - at.z) < 0.5, `${v.kind}, ${past} past: where it was left`);
      assert.deepEqual(points[v.next], whole.points[whole.breach + past + 1], `${v.kind}, ${past} past: on to the next place`);
      assert.equal(v.next > hold, whole.breach + past + 1 > whole.hold, `${v.kind}, ${past} past: short of where it stops, or not`);
      for (let t = 0; t < 2 / DT; t++) sim.step(DT, controls(sim)); // (a shield vehicle looks for where your guns are)
      gone(squad);
    });
  }
});
