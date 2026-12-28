// Convoys, a surface's moving targets (the ground sites design, §3): their odds and kinds, their roads (planned in
// gen/convoys.js), and their drive (sim/convoys.js). A boss-less surface has no way out but its targets, so a road
// never leaves the arena, never runs on liquid (but over it on a bridge) or under a dome, and a convoy on it never stalls: every vehicle either
// falls to your fire in the open or reaches its shelter, and then it is off the objective.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, createTerrain, planSurface } from '../src/gen/terrain.js';
import {
  CITY_CARS, CONVOYS, CONVOY_FROM, CONVOY_ODDS, CONVOY_VEHICLES, INSIDE, ROAD_EDGE, ROAD_STEP, convoyKind, planConvoyDistricts, planConvoySites, roadLength,
} from '../src/gen/convoys.js';
import { LAYOUTS, planSites } from '../src/gen/sites.js';
import { CITY_BLOCK } from '../src/gen/city.js';
import { districtClear, districtCount } from '../src/gen/districts.js';
import { MIN_SPEED, createConvoy, stepConvoy } from '../src/sim/convoys.js';

const raw = (biome, seed) => createTerrain(planSurface(seed, biome));
const ROLES = ['generator', 'flak', 'battery', 'generator', 'flak', 'beamtower'];
const SECTOR = 9, START = { x: 0, z: 0 }, SEEDS = 60;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const ROADS = BIOMES.filter((b) => b !== 'ocean');
/** Every surface over seeds 1–SEEDS a biome at SECTOR whose convoy roll came up: [biome, seed, terrain, plan]. */
const ROLLED = ROADS.flatMap((biome) => Array.from({ length: SEEDS }, (_, i) => i + 1).filter((seed) => convoyKind(seed, SECTOR, biome)).map((seed) => {
  const terrain = raw(biome, seed);
  const plan = biome === 'city'
    ? planConvoyDistricts(terrain, seed, { sector: SECTOR, start: START })
    : planConvoySites(terrain, seed, { roles: ROLES, sector: SECTOR, start: START });
  return [biome, seed, terrain, plan];
}));
const PLANNED = ROLLED.filter(([, , , plan]) => plan.convoy);

test("a city's train has a long run to its station: no pilot who goes for another target first loses it outright", () => {
  for (let seed = 601; seed <= 650; seed++) {
    const plan = planConvoyDistricts(raw('city', seed), seed, { sector: SECTOR, start: START });
    if (plan.convoy) assert.ok(roadLength(plan.convoy.points) >= 1700, `seed ${seed}: ${roadLength(plan.convoy.points).toFixed(0)}`);
  }
});

test('a train tilts with its deck as it climbs', () => {
  const points = [0, 20, 40, 60].map((x) => ({ x, z: 0, y: 40 + x / 4 }));
  const c = createConvoy({ points }, { top: 10, space: 2 }, null, [3]);
  assert.ok(Math.abs(c.nx[1] + 0.25 * c.ny[1]) < 1e-9 && c.ny[1] > 0.9, `${c.nx[1]} ${c.ny[1]}`);
});

test('convoys come from sector 5, about one surface in three, never on an ocean, in their biome\'s kinds', () => {
  for (let seed = 1; seed <= 300; seed++) assert.equal(convoyKind(seed, CONVOY_FROM - 1, 'rocky'), null);
  const rolled = Array.from({ length: 1200 }, (_, i) => convoyKind(i + 1, CONVOY_FROM, 'rocky')).filter(Boolean).length / 1200;
  assert.ok(Math.abs(rolled - CONVOY_ODDS) < 0.04, `${rolled}`);
  for (let seed = 1; seed <= 300; seed++) assert.equal(convoyKind(seed, 12, 'ocean'), null);
  const kinds = (biome) => new Set(Array.from({ length: 300 }, (_, i) => convoyKind(i + 1, 9, biome)).filter(Boolean));
  assert.deepEqual([...kinds('city')], ['train']);
  assert.deepEqual([...kinds('alien')], ['brood']);
  assert.deepEqual([...kinds('desert')].sort(), ['train', 'trucks']);
  for (const biome of ['rocky', 'forest', 'ice', 'lava']) assert.deepEqual([...kinds(biome)], ['trucks'], biome);
});

test('a convoy stands in place of three of the roles (a city\'s train of two cars in place of a district), and none where no road fits', () => {
  for (const [biome, seed, terrain, plan] of ROLLED) {
    const where = `${biome} seed ${seed}`;
    if (biome === 'city') {
      assert.equal(plan.districts.length, districtCount(SECTOR) - (plan.convoy ? 1 : 0), where);
      if (plan.convoy) assert.equal(plan.convoy.count, CITY_CARS, where);
      continue;
    }
    const roles = plan.convoy ? ROLES.slice(0, ROLES.length - CONVOY_VEHICLES) : ROLES;
    assert.deepEqual(plan.sites, planSites(terrain, seed, { roles, sector: SECTOR, start: START }), where);
    if (plan.convoy) {
      assert.equal(plan.convoy.count, CONVOY_VEHICLES, where);
      assert.equal(CONVOYS[plan.convoy.kind].role, biome === 'alien' ? 'crawler' : plan.convoy.kind === 'train' ? 'railcar' : 'truck', where);
    }
  }
  // The odd surface's ground has no road; most have one.
  for (const biome of ROADS) {
    const rolled = ROLLED.filter(([b]) => b === biome), planned = rolled.filter(([, , , p]) => p.convoy);
    // (Rocky worlds' mountains leave a road for about one roll in three; see the spec's Built: PR 4.)
    assert.ok(planned.length >= rolled.length / (biome === 'rocky' ? 4 : 2), `${biome}: ${planned.length} roads of ${rolled.length}`);
  }
});

test('every road stays in the arena, on dry ground, out of every site and every dome, from one site into a shelter by another', () => {
  for (const [biome, seed, terrain, { sites, districts, convoy }] of PLANNED) {
    const where = `${biome} seed ${seed}`, { points, shelter, length } = convoy, liquid = terrain.plan.liquid;
    assert.ok(Math.abs(roadLength(points) - length) < 1e-6 && length >= 600 && length <= 2000, `${where}: ${length}`);
    points.forEach((p, i) => { if (i) assert.ok(flat(points[i - 1], p) <= ROAD_STEP + 1e-6, `${where}: a gap at ${i}`); });
    const door = points.findIndex((p) => flat(p, shelter.door) < 1e-6);
    assert.ok(door > 0 && Math.abs(flat(points[door], points[points.length - 1]) - INSIDE) < 1e-6, `${where}: the road ends ${INSIDE} into its shelter`);
    for (const [i, p] of points.entries()) {
      assert.ok(Math.max(Math.abs(p.x), Math.abs(p.z)) <= ROAD_EDGE, `${where}: out of the arena at ${i}`);
      if (liquid && p.y === undefined) assert.ok(terrain.heightAt(p.x, p.z) >= liquid.level, `${where}: on liquid at ${i}`);
      if (liquid && p.y !== undefined) assert.ok(p.y >= liquid.level, `${where}: a bridge under the liquid at ${i}`);
      if (sites) {
        for (const site of sites) {
          if (site.dome) assert.ok(flat(p, site.dome) >= site.dome.radius + 40, `${where}: under a dome at ${i}`);
          if (i < door) for (const c of site.clear) assert.ok(flat(p, c) >= c.r, `${where}: through a ${site.kind} at ${i}`);
        }
      } else {
        for (const d of districts) assert.ok(flat(p, d) >= d.dome + 40, `${where}: under a dome at ${i}`);
        for (const c of districts.flatMap(districtClear)) assert.ok(flat(p, c) >= c.r + 20, `${where}: through a district at ${i}`);
        const off = (v) => Math.abs(v - Math.round(v / CITY_BLOCK) * CITY_BLOCK);
        assert.ok(Math.min(off(p.x), off(p.z)) <= 16 + 1e-6, `${where}: off the avenues at ${i}`);
      }
    }
    // It never doubles back or crosses itself, nor runs mostly on bridges (and a city's train never on one).
    for (let i = 0; i < points.length; i++) for (let j = i + 16; j < points.length; j++) assert.ok(flat(points[i], points[j]) >= 40, `${where}: the road meets itself at ${i} and ${j}`);
    const decked = points.filter((p) => p.y !== undefined).length / points.length;
    assert.ok(biome === 'city' ? decked === 1 && convoy.viaduct : decked <= 0.4, `${where}: ${decked.toFixed(2)} on bridges`);
    // From by one site to by another; a city's from by a district to the station at its line's far terminal.
    if (sites) assert.ok(flat(points[0], sites[convoy.from]) <= 560 && flat(shelter.door, sites[convoy.to]) <= 560 && convoy.from !== convoy.to, `${where}: not from one to another`);
    else assert.ok(shelter.kind === 'station' && districts[convoy.from] && Math.max(Math.abs(shelter.door.x), Math.abs(shelter.door.z)) >= 600, `${where}: not to a terminal`);
  }
  // Every biome but the ocean has its convoys, between sites of every layout it stands.
  for (const biome of ROADS) {
    const mine = PLANNED.filter(([b]) => b === biome);
    assert.ok(mine.length >= 5, `${biome}: ${mine.length}`);
    if (biome === 'city') continue;
    const ends = new Set(mine.flatMap(([, , , { sites, convoy }]) => [sites[convoy.from].kind, sites[convoy.to].kind]));
    const stood = new Set(mine.flatMap(([, , , { sites }]) => sites.map((s) => s.kind)));
    for (const kind of stood) assert.ok(ends.has(kind), `${biome}: no road by a ${LAYOUTS[kind].name} (${[...ends]})`);
  }
});

/** Drive `c` in steps of `dt` until every vehicle is out or `most` seconds; `each(t)` after every step. The seconds. */
function drive(c, dt, most, each = () => {}) {
  let t = 0;
  while (t < most && c.vehicles.some((v) => !v.out)) {
    stepConvoy(c, dt);
    t += dt;
    each(t);
  }
  return t;
}

test('on every road a convoy never stalls, keeps its gaps, and every vehicle reaches its shelter in time, the rest going on when one is down', () => {
  for (const [biome, seed, terrain, { convoy }] of PLANNED) {
    const where = `${biome} seed ${seed}`, spec = CONVOYS[convoy.kind], radii = Array.from({ length: convoy.count }, (_, k) => 11 + k);
    const c = createConvoy(convoy, spec, terrain, radii), most = c.length / MIN_SPEED + 30;
    assert.ok(Math.min(...c.limit) >= MIN_SPEED && Math.max(...c.limit) <= spec.top, where);
    let last = c.vehicles.map((v) => v.s);
    const took = drive(c, 1 / 30, most, () => {
      const on = c.vehicles.filter((v) => !v.out);
      if (on.length) assert.ok(on[0].s > last[c.vehicles.indexOf(on[0])], `${where}: the lead stopped`);
      c.vehicles.forEach((v, k) => assert.ok(v.s - last[k] <= spec.top / 30 + 1e-9, `${where}: vehicle ${k} jumped`));
      for (let k = 1; k < on.length; k++) assert.ok(on[k - 1].s - on[k].s >= on[k - 1].radius + on[k].radius + spec.space - 1e-6, `${where}: too close`);
      last = c.vehicles.map((v) => v.s);
    });
    assert.ok(c.vehicles.every((v) => v.escaped), `${where}: still on the road after ${took.toFixed(0)} s`);
    // One down partway: the rest drive on to the shelter.
    const d = createConvoy(convoy, spec, terrain, radii);
    drive(d, 1 / 30, c.length / spec.top / 2);
    d.vehicles[Math.floor(convoy.count / 2)].out = true;
    let was = d.vehicles.map((v) => v.s); // no car behind it jumps into its place (a train's are coupled to it)
    drive(d, 1 / 30, most, () => {
      d.vehicles.forEach((v, k) => assert.ok(v.s - was[k] <= spec.top / 30 + 1e-9, `${where}: vehicle ${k} jumped with one down`));
      was = d.vehicles.map((v) => v.s);
    });
    assert.deepEqual(d.vehicles.map((v) => v.escaped), d.vehicles.map((_, k) => k !== Math.floor(convoy.count / 2)), where);
  }
});
