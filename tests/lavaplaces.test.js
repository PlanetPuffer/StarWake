import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { planRegion } from '../src/gen/places/regions.js';
import { planLava } from '../src/gen/places/lava.js';
import { roomOf, worksOf } from '../src/gen/places/foundry.js';
import { planSurface, createTerrain } from '../src/gen/terrain.js';
import { planSites } from '../src/gen/sites.js';
import { createHeights } from '../src/gen/places/heights.js';
import { createSim } from '../src/sim/world.js';
import { STRIP } from '../src/gen/battlefield.js';
import { warSim } from './groundwarkit.js';
import { DT, controls } from './simkit.js';

const START = { x: 0, z: 0 }, SEEDS = Array.from({ length: 200 }, (_, i) => i + 1);
const ROLES = ['hive', 'generator', 'hive', 'generator', 'hive', 'hive'];
const ground = (seed) => createTerrain(planSurface(seed, 'lava', null, planLava(seed)));

test('the great place is beside 28 to 38 landings of a hundred, and every other kind of region is met', () => {
  const kinds = {};
  for (let seed = 1; seed <= 4000; seed++) { const { kind } = planRegion(seed, 'lava'); kinds[kind] = (kinds[kind] ?? 0) + 1; }
  assert.ok(kinds.caldera / 40 >= 28 && kinds.caldera / 40 <= 38, `${kinds.caldera / 40} in a hundred`);
  for (const kind of ['rivers', 'basalt', 'vents']) assert.ok(kinds[kind] / 40 > 15, `${kind}: ${kinds[kind]}`);
  const near = SEEDS.filter((s) => planRegion(s, 'lava').great).length / 2;
  assert.ok(near >= 28 && near <= 38, `${near} in a hundred of the first 200`);
});

test('one landing twice is the same ground, in whatever order it is asked for; two landings are not', () => {
  const at = (seed, back) => { const { land } = planLava(seed), p = Array.from({ length: 300 }, (_, i) => [(i * 377) % 3900 - 1950, (i * 911) % 3900 - 1950]); return back ? p.reverse().map(([x, z]) => land(x, z)).reverse() : p.map(([x, z]) => land(x, z)); };
  for (const seed of [1, 2, 3, 4]) {
    assert.deepEqual(at(seed), at(seed, true));
    assert.notDeepEqual(at(seed), at(seed + 4));
  }
});

test('a seed keeps its sky, its sun, its wind and its colours on the new land', () => {
  for (const seed of SEEDS.slice(0, 20)) {
    const a = planSurface(seed, 'lava'), b = planSurface(seed, 'lava', null, planLava(seed));
    for (const key of ['sky', 'ground', 'sunElevation', 'sunAzimuth', 'wind']) assert.deepEqual(b[key], a[key], key);
  }
});

test('over 200 landings the start is open and dry, and every target has its place on dry ground', () => {
  for (const seed of SEEDS) {
    const terrain = ground(seed), where = `seed ${seed} (${terrain.plan.country.region.kind})`, middle = terrain.heightAt(0, 0);
    for (let i = 0; i < 90; i++) {
      const h = terrain.heightAt(Math.cos(i) * i * 2.5, Math.sin(i) * i * 2.5);
      assert.ok(h > terrain.plan.liquid.level && h < middle + 110, `${where}: ${h} by the start, ${middle} at it`);
    }
    const sites = planSites(terrain, seed, { roles: ROLES, sector: 6, start: START });
    assert.equal(sites.reduce((sum, s) => sum + s.targets.length, 0), ROLES.length, where);
    for (const { targets } of sites) for (const t of targets) assert.ok(t.level > terrain.plan.liquid.level, `${where}: a target under the lava`);
  }
});

test('a sheet is its function at the corners and straight between them, whether its squares were filled beforehand or as they were asked for', () => {
  const made = (x, z) => 30 * Math.sin(x / 170) + 20 * Math.cos(z / 130), a = createHeights(made), b = createHeights(made);
  for (const _ of a.fill()) { /* to the end */ }
  for (const [x, z] of [[0, 0], [-310, 640], [2230, -2240], [2260, -2300], [-4160, 4140], [4180, 4200]]) assert.equal(a.at(x, z), Math.fround(made(x, z)), `at ${x}, ${z}`);
  for (let i = 0; i < 400; i++) { const x = (i * 377.3) % 8800 - 4400, z = (i * 911.7) % 8800 - 4400; assert.equal(a.at(x, z), b.at(x, z)); assert.ok(Math.abs(a.at(x, z) - made(x, z)) < 0.5, `${x}, ${z}`); }
});

test('a sim made on a land filled beforehand works none of it out: that is done in steps, behind the jump', () => {
  for (const seed of [1, 2, 3, 4]) {
    const country = planLava(seed);
    for (const _ of country.sheet.fill()) { /* to the end */ }
    const filled = country.sheet.filled();
    createSim({ seed, surface: { biome: 'lava', country }, sector: { number: 6, curve: 6 } });
    assert.equal(country.sheet.filled(), filled, `seed ${seed} (${country.region.kind})`);
  }
});

test('the land is numbers only: none of its files asks for three.js', () => {
  const dir = new URL('../src/gen/places/', import.meta.url);
  for (const file of readdirSync(dir)) assert.doesNotMatch(readFileSync(new URL(file, dir), 'utf8'), /from 'three/, file);
});

test('the foundry and what is left about the land are solid, clear of the start and of every target, and its ladles move', () => {
  let great = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const country = planLava(seed), built = worksOf(country);
    for (const { spheres } of built) for (const { pos: [x, , z], radius } of spheres) assert.ok(Math.hypot(x, z) - radius > 220, `seed ${seed}`);
    if (country.works) { great++; assert.ok(built.length === 1 && built[0].spheres.length < 450); } else assert.ok(built.length >= 1, `seed ${seed} has nothing built`);
  }
  assert.ok(great > 50);
  for (const seed of [1, 3, 5]) {
    const sim = createSim({ seed, sector: { number: 6, planet: true, stage: 'surface' }, surface: { biome: 'lava', country: planLava(seed) } });
    for (const w of sim.countryWorks) {
      for (const { spheres } of [w]) for (const { pos, radius } of spheres) assert.ok(sim.obstacleGrid.query(sim.zero.clone().fromArray(pos), 1, []).some((o) => o.radius === radius), 'solid');
      for (const site of sim.sites ?? []) for (const c of site.clear ?? []) assert.ok(w.spheres.every(({ pos, radius }) => Math.hypot(pos[0] - c.x, pos[2] - c.z) + radius > c.r * 0.5), `seed ${seed}: a target stands in it`);
      if (!w.moving) continue;
      const was = w.moving.spheres.map((s) => [...s.pos]); let put = 0;
      const { insert } = sim.obstacleGrid; sim.obstacleGrid.insert = (...a) => { put++; insert(...a); };
      for (let i = 0; i < 240; i++) sim.step(DT, controls(sim));
      for (const { pos, radius } of w.moving.spheres) assert.ok(sim.obstacleGrid.query(sim.zero.clone().fromArray(pos), 1, []).some((o) => o.radius === radius && o.pos.x === pos[0]), 'solid where it has swung to');
      assert.ok(put < 20000, `${put} balls put in the grid anew in two seconds: for what moves about the foundry, all of it is`);
      w.moving.move(12);
      assert.ok(w.moving.spheres.some((s, i) => Math.hypot(...s.pos.map((v, k) => v - was[i][k])) > 20));
    }
  }
});

test('no part of what is built lies outside its own reach, whatever moves about it, nor the reach far outside what is built', () => {
  for (let seed = 1; seed <= 60; seed++) for (const { pos, reach, spheres, moving } of worksOf(planLava(seed))) {
    const far = ({ pos: at, radius }) => Math.hypot(at[0] - pos[0], at[1] - pos[1], at[2] - pos[2]) + radius, most = Math.max(...spheres.map(far));
    assert.ok(most <= reach && reach < most + 20, `seed ${seed}: ${most} of ${reach}`);
    for (let time = 0; moving && time < 120; time += 3) { moving.move(time); assert.ok(Math.max(...moving.spheres.map(far)) <= reach, `seed ${seed} at ${time} s`); }
  }
});

test('a battlefield on a caldera leaves its foundry alone, and nothing left about the land hangs over the ground it dug', () => {
  for (const seed of [1, 5, 12, 13]) {
    const country = planLava(seed), room = roomOf(country.works), sim = warSim({ seed, sector: 5, role: 'attack', walker: true, biome: 'lava', country }), { at } = sim.groundFight.field;
    for (let v = STRIP.from; v <= STRIP.to; v += 20) assert.ok(Math.hypot(at.x(0, v) - room.x, at.z(0, v) - room.z) > room.r + STRIP.half, `seed ${seed}: the strip at ${v}`);
    for (const w of sim.countryWorks) if (w.clear) assert.ok(Math.abs(sim.terrain.heightAt(w.clear.x, w.clear.z) - country.land(w.clear.x, w.clear.z)) < 3, `seed ${seed}: ground changed under it`);
  }
});

test('one to three islets stand in every caldera’s lake, clear of its foundry', () => {
  const met = new Set();
  for (let seed = 1; seed <= 60; seed++) {
    const { works, great, region } = planLava(seed);
    if (region.kind !== 'caldera') continue;
    met.add(great.isles.length);
    assert.ok(great.isles.length >= 1 && great.isles.length <= 3, `seed ${seed}: ${great.isles.length}`);
    for (const { x, z, size } of great.isles) for (const s of worksOf({ works, left: [], land: () => 0 })[0].spheres) if (s.pos[1] - s.radius < 0) assert.ok(Math.hypot(s.pos[0] - x, s.pos[2] - z) > size * 0.5, `seed ${seed}: in the works`);
  }
  assert.ok(met.size > 1);
});
