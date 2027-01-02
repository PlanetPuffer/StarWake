import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { planRegion } from '../src/gen/places/regions.js';
import { planLava } from '../src/gen/places/lava.js';
import { planSurface, createTerrain } from '../src/gen/terrain.js';
import { planSites } from '../src/gen/sites.js';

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

test('the land is numbers only: none of its files asks for three.js', () => {
  const dir = new URL('../src/gen/places/', import.meta.url);
  for (const file of readdirSync(dir)) assert.doesNotMatch(readFileSync(new URL(file, dir), 'utf8'), /from 'three/, file);
});
