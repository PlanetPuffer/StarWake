// A city's districts: each a required target under a one-way shield dome, powered by a generator outside it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTerrain, planSurface } from '../src/gen/terrain.js';
import { GUARD_FROM } from '../src/gen/sites.js';
import { DOME_RADIUS, planDistricts } from '../src/gen/districts.js';

const city = (seed) => createTerrain(planSurface(seed, 'city'));
const plan = (seed, sector) => planDistricts(city(seed), seed, { sector, start: { x: 0, z: 0 } });
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('a city has 3 districts at sector 5, one more every 3 sectors, up to 5', () => {
  for (const seed of [1, 2, 3]) {
    for (const [sector, n] of [[5, 3], [7, 3], [8, 4], [11, 5], [20, 5]]) assert.equal(plan(seed, sector).length, n, `seed ${seed} sector ${sector}`);
  }
  assert.deepEqual(DOME_RADIUS, [150, 250]);
});

test('domes stand apart, inside the arena and clear of the start; each generator stands just outside its own and every dome', () => {
  for (let seed = 1; seed <= 12; seed++) {
    const ds = plan(seed, 11), where = `seed ${seed}`;
    for (const [i, d] of ds.entries()) {
      assert.ok(d.dome >= DOME_RADIUS[0] && d.dome <= DOME_RADIUS[1], `${where}: dome ${d.dome}`);
      assert.ok(Math.max(Math.abs(d.x), Math.abs(d.z)) + d.dome <= 1700, `${where}: a dome past the arena`);
      assert.ok(flat(d, { x: 0, z: 0 }) >= d.dome + 300, `${where}: a dome over the start`);
      const g = flat(d.generator, d);
      assert.ok(g >= d.dome + 50 && g <= d.dome + 90, `${where}: a generator ${(g - d.dome).toFixed(0)} off its dome`);
      for (const [j, o] of ds.entries()) {
        assert.ok(flat(d.generator, o) > o.dome + 40, `${where}: generator ${i} inside dome ${j}`);
        if (j > i) assert.ok(flat(d, o) >= d.dome + o.dome + 100, `${where}: domes ${i} and ${j} crowd`);
      }
      assert.ok(Math.max(Math.abs(d.generator.x), Math.abs(d.generator.z)) <= 1800, `${where}: a generator past the arena`);
    }
  }
});

test("a district's target and guards stand under its dome, by the sectors they unlock from", () => {
  for (const seed of [1, 2, 3, 4]) {
    for (const sector of [5, 6, 9]) {
      for (const d of plan(seed, sector)) {
        assert.ok(['flak', 'battery', 'beamtower'].includes(d.target.role));
        assert.ok(sector >= GUARD_FROM[d.target.role], `a ${d.target.role} at sector ${sector}`);
        assert.equal(flat(d.target, d), 0);
        assert.ok(d.guards.length <= 2);
        for (const g of d.guards) {
          assert.ok(sector >= GUARD_FROM[g.role], `a ${g.role} guard at sector ${sector}`);
          assert.ok(flat(g, d) <= d.dome - 30, 'a guard at the dome edge');
        }
        if (d.generator.guard) {
          assert.ok(sector >= GUARD_FROM[d.generator.guard.role]);
          assert.ok(flat(d.generator.guard, d) > d.dome + 20, "a generator's guard under the dome");
        }
        for (const pad of [d.pad, d.generator.pad]) assert.ok(Number.isFinite(pad.level) && pad.radius > 0 && pad.rim > 0);
      }
    }
  }
});

test('the same seed gives the same districts; another seed differs', () => {
  assert.deepEqual(plan(5, 8), plan(5, 8));
  assert.notDeepEqual(plan(5, 8), plan(6, 8));
});
