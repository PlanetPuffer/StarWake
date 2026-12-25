// A city's districts: each a required target under a one-way shield dome, powered by a generator outside it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTerrain, planSurface } from '../src/gen/terrain.js';
import { GUARD_FROM, STAND_INS } from '../src/gen/sites.js';
import { DOME_RADIUS, NETWORK_FROM, planDistricts } from '../src/gen/districts.js';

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

/** The sector a guard of `role` stands from, or one that stands in for another. */
const from = (role) => GUARD_FROM[role] ?? STAND_INS[role].from;

test("a district's target and guards stand under its dome, by the sectors they unlock from", () => {
  for (const seed of [1, 2, 3, 4]) {
    for (const sector of [5, 6, 9]) {
      for (const d of plan(seed, sector)) {
        assert.ok(['flak', 'battery', 'beamtower'].includes(d.target.role));
        assert.ok(sector >= GUARD_FROM[d.target.role], `a ${d.target.role} at sector ${sector}`);
        assert.equal(flat(d.target, d), 0);
        assert.ok(d.guards.length <= 2);
        for (const g of d.guards) {
          assert.ok(sector >= from(g.role), `a ${g.role} guard at sector ${sector}`);
          assert.ok(flat(g, d) <= d.dome - 30, 'a guard at the dome edge');
        }
        if (d.generator.guard) {
          assert.ok(sector >= from(d.generator.guard.role));
          assert.ok(flat(d.generator.guard, d) > d.dome + 20, "a generator's guard under the dome");
        }
        for (const pad of [d.pad, d.generator.pad]) assert.ok(Number.isFinite(pad.level) && pad.radius > 0 && pad.rim > 0);
      }
    }
  }
});

test('a stand-in takes a guard\'s place in some districts, one of a kind at most, from its sector', () => {
  const seen = (sector) => {
    const n = Object.fromEntries(Object.keys(STAND_INS).map((role) => [role, 0]));
    for (let seed = 1; seed <= 30; seed++) for (const d of plan(seed, sector)) {
      const roles = [...d.guards, ...(d.generator.guard ? [d.generator.guard] : [])].map((g) => g.role);
      for (const role in n) {
        const here = roles.filter((r) => r === role).length;
        assert.ok(here <= 1, `seed ${seed}: ${here} of ${role} in one district`);
        n[role] += here;
      }
    }
    return n;
  };
  assert.deepEqual(seen(4), { flakbattery: 0, popup: 0, rocketcarrier: 0, repairrig: 0, smokegun: 0 });
  const late = seen(9);
  for (const role in late) assert.ok(late[role] > 0, `no ${role} in any city`);
});

test('the same seed gives the same districts; another seed differs', () => {
  assert.deepEqual(plan(5, 8), plan(5, 8));
  assert.notDeepEqual(plan(5, 8), plan(6, 8));
});

test("each district's target stands on a roof, a raised plaza or a tower top inside its dome and its pad, its guards clear of it", () => {
  const kinds = new Set();
  for (let seed = 1; seed <= 12; seed++) {
    for (const d of plan(seed, 11)) {
      const s = d.stand, where = `seed ${seed}: a ${s.kind}`;
      kinds.add(s.kind);
      assert.ok(['roof', 'plaza', 'tower'].includes(s.kind), where);
      assert.equal(s.shape, s.kind === 'tower' ? 'tower' : 'block', where);
      assert.ok(flat(s, d) === 0 && flat(d.target, s) === 0, `${where} off its district's centre`);
      assert.ok(s.reach > 0 && s.reach + 10 <= d.pad.radius, `${where} past its pad`);
      assert.ok(s.height >= 28 && s.height <= 95, `${where} ${s.height.toFixed(0)} high`);
      assert.ok(s.height + 40 < d.dome, `${where} through its dome`);
      assert.equal(s.top, s.shape === 'tower' ? s.height - 2.5 : s.height, `${where}: its target's seat`);
      if (s.shape === 'tower') {
        assert.ok(s.tiers.every(([r, th]) => th >= r), `${where}: a tier shorter than it is wide`);
        assert.ok(s.tiers.at(-1)[0] >= 20, `${where}: its top too small to stand a target on`);
        assert.ok(Math.abs(s.tiers.reduce((h, [, th]) => h + th, 0) - s.height) < 1e-9, where);
      } else assert.ok(s.depth >= 40 && s.size >= s.depth / 2 && s.height >= s.depth / 2, `${where}: its roof too small, or its spheres past its top`);
      for (const g of d.guards) assert.ok(flat(g, s) >= s.reach + 14, `${where}: a guard in it`);
    }
  }
  assert.deepEqual([...kinds].sort(), ['plaza', 'roof', 'tower']);
});

test('the stands leave the districts where they stood: their domes, targets and generators as before them', () => {
  // Pinned from main before the stands (the ground sites design, §1): [x, z, dome, target, generator x, z].
  const at = plan(5, 11).map((d) => [Math.round(d.x), Math.round(d.z), Math.round(d.dome), d.target.role, Math.round(d.generator.x), Math.round(d.generator.z)]);
  assert.deepEqual(at, [
    [-693, -1001, 168, 'beamtower', -946, -982], [432, 621, 163, 'battery', 669, 562], [825, 170, 237, 'flak', 1098, 68],
    [661, 1450, 241, 'battery', 955, 1452], [-1125, 1049, 212, 'battery', -1420, 1070],
  ]);
});

test('from NETWORK_FROM a city may make one district a shield network: one or two relays on rooftops just outside its dome', () => {
  let networks = 0, cities = 0;
  for (let seed = 1; seed <= 30; seed++) {
    for (const sector of [5, NETWORK_FROM - 1, NETWORK_FROM, 11]) {
      const ds = plan(seed, sector), where = `seed ${seed} sector ${sector}`, withRelays = ds.filter((d) => d.relays.length);
      if (sector < NETWORK_FROM) { assert.equal(withRelays.length, 0, where); continue; }
      cities++;
      assert.ok(withRelays.length <= 1, `${where}: more than one network`);
      if (!withRelays.length) continue;
      networks++;
      const d = withRelays[0];
      assert.ok(d.relays.length >= 1 && d.relays.length <= 2, where);
      for (const [k, relay] of d.relays.entries()) {
        const out = flat(relay, d) - d.dome;
        assert.ok(out >= 60 && out <= 140, `${where}: a relay ${out.toFixed(0)} off its dome`);
        assert.ok(Math.max(Math.abs(relay.x), Math.abs(relay.z)) <= 1800, `${where}: a relay past the arena`);
        assert.equal(relay.stand.kind, 'roof', where);
        assert.ok(relay.stand.top >= 30 && relay.stand.top <= 50, `${where}: a roof ${relay.stand.top.toFixed(0)} high`);
        assert.ok(Math.abs(flat(relay.edge, relay) - flat(relay, d) + flat(relay.edge, d)) < 1e-6, `${where}: its roof's edge is not on the way to its dome`);
        for (const o of ds) {
          assert.ok(flat(relay, o) > o.dome + 40, `${where}: a relay under a dome`);
          assert.ok(flat(relay, o.generator) >= 80, `${where}: a relay crowds a generator`);
          // its line, from its roof's edge to its dome, crosses no other dome
          if (o !== d) for (let i = 0; i <= 20; i++) {
            const e = { x: relay.edge.x + ((d.x - relay.edge.x) * i) / 20, z: relay.edge.z + ((d.z - relay.edge.z) * i) / 20 };
            if (flat(e, d) >= d.dome) assert.ok(flat(e, o) > o.dome + 20, `${where}: a relay's line crosses another dome`);
          }
        }
        for (const other of d.relays.slice(k + 1)) assert.ok(flat(relay, other) >= 120, `${where}: relays crowd`);
      }
    }
  }
  assert.ok(networks >= cities * 0.3 && networks <= cities * 0.7, `${networks} networks in ${cities} cities`);
});

test("the relays leave a city's districts as they were: their domes and generators pinned from before them", () => {
  const before = {
    1: [[1491, 1090, 1587, 1322], [-586, 76, -343, 35], [1061, -1211, 853, -1371], [-1432, -967, -1725, -1018], [615, -1460, 854, -1313]],
    2: [[881, 550, 593, 594], [-760, 681, -684, 425], [-328, -854, -504, -639], [458, -542, 583, -300], [1459, -139, 1697, 35]],
    3: [[-747, -153, -492, -200], [871, -142, 689, -38], [-1439, -282, -1711, -208], [-387, 884, -335, 1165], [1091, -718, 1316, -928]],
  };
  for (const [seed, spots] of Object.entries(before)) {
    assert.deepEqual(plan(Number(seed), 11).map((d) => [d.x, d.z, d.generator.x, d.generator.z].map(Math.round)), spots, `seed ${seed}`);
  }
});
