// The landmark: one tall, unbreakable place on every surface (see gen/landmarks.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, SURFACE, createTerrain, planSurface } from '../src/gen/terrain.js';
import { PAD_RADIUS, PAD_RIM, planSites } from '../src/gen/sites.js';
import { LANDMARKS, planLandmark } from '../src/gen/landmarks.js';

const ROLES = ['generator', 'generator', 'flak', 'hive', 'generator', 'flak'];
const START = { x: 0, z: 0 };
/** A surface as a run's sim makes it: its sites, then the ground with their pads levelled (no sites out of a run). */
function surface(biome, seed, run = true) {
  const plan = planSurface(seed, biome);
  const sites = run ? planSites(createTerrain(plan), seed, { roles: ROLES, sector: 6, start: START }) : [];
  return { terrain: createTerrain(plan, sites.map((s) => s.pad)), sites };
}
const SEEDS = [1, 2, 3, 4, 5, 6, 7, 8, 50]; // 50: a rocky wreck whose stern once ended off the ground
const flat = (a, x, z) => Math.hypot(a[0] - x, a[2] - z);

test('the landmark is the same for the same surface', () => {
  for (const biome of BIOMES) {
    const { terrain, sites } = surface(biome, 3);
    assert.deepEqual(planLandmark(terrain, 3, { start: START, sites }), planLandmark(terrain, 3, { start: START, sites }));
  }
});

test("each biome has its own kind, tall, far from the start and inside the arena", () => {
  for (const biome of BIOMES) for (const seed of SEEDS) for (const run of [true, false]) {
    const { terrain, sites } = surface(biome, seed, run);
    const l = planLandmark(terrain, seed, { start: START, sites }), where = `${biome} seed ${seed}${run ? '' : ' (no run)'}`;
    assert.equal(l.kind, LANDMARKS[biome], where);
    const d = Math.hypot(l.x - START.x, l.z - START.z);
    assert.ok(d >= 800 && d <= 1500, `${where}: ${d.toFixed(0)} from the start`);
    const top = Math.max(...l.spheres.map((s) => s.pos[1] + s.radius)) - terrain.surfaceAt(l.x, l.z);
    assert.ok(top >= 150 && top <= 300, `${where}: ${top.toFixed(0)} tall`);
    assert.ok(Math.abs(l.height - top) < 1e-9, `${where}: its height is not its spheres' top`);
    for (const s of l.spheres) {
      assert.ok(Math.max(Math.abs(s.pos[0]), Math.abs(s.pos[2])) + s.radius <= SURFACE.half - 100, `${where}: past the arena`);
      assert.ok(flat(s.pos, l.x, l.z) + s.radius <= l.reach + 1e-9, `${where}: a sphere past its reach`);
    }
  }
});

test('the landmark keeps clear of every site and of the start', () => {
  for (const biome of BIOMES) for (const seed of SEEDS) {
    const { terrain, sites } = surface(biome, seed);
    assert.ok(sites.length > 0, `${biome} seed ${seed}: no sites`);
    const l = planLandmark(terrain, seed, { start: START, sites });
    for (const s of l.spheres) {
      for (const site of sites) {
        const gap = flat(s.pos, site.x, site.z) - s.radius;
        assert.ok(gap >= PAD_RADIUS + PAD_RIM + 55, `${biome} seed ${seed}: ${gap.toFixed(0)} from a site's centre`);
      }
      assert.ok(flat(s.pos, START.x, START.z) - s.radius >= 500, `${biome} seed ${seed}: in the start's clearing`);
    }
  }
});

test('nothing floats: every leg reaches under the floor, under any liquid', () => {
  for (const biome of BIOMES) for (const seed of SEEDS) {
    const { terrain, sites } = surface(biome, seed);
    const l = planLandmark(terrain, seed, { start: START, sites });
    assert.ok(l.legs.length > 0, `${biome} seed ${seed}: no legs`);
    for (const leg of l.legs) {
      const floor = terrain.heightAt(leg.x, leg.z);
      const into = l.spheres.some((s) => flat(s.pos, leg.x, leg.z) < s.radius && s.pos[1] - s.radius < floor - 1);
      assert.ok(into, `${biome} seed ${seed}: a leg at ${Math.round(leg.x)}, ${Math.round(leg.z)} stands on nothing`);
    }
  }
});

test("a rig or platform stands over the liquid, every other kind on dry ground", () => {
  for (const biome of BIOMES) for (const seed of SEEDS) {
    const { terrain, sites } = surface(biome, seed);
    const l = planLandmark(terrain, seed, { start: START, sites });
    const wet = terrain.liquidAt(l.x, l.z) !== null;
    assert.equal(wet, l.kind === 'rig' || l.kind === 'platform', `${biome} seed ${seed}: ${l.kind} ${wet ? 'in' : 'out of'} the liquid`);
  }
});

test('a wreck is a hulk for the hulk renderer; no other kind has one', () => {
  for (const biome of BIOMES) {
    const { terrain, sites } = surface(biome, 2);
    const l = planLandmark(terrain, 2, { start: START, sites });
    if (l.kind !== 'wreck') { assert.equal(l.wreck, null); continue; }
    assert.ok(Number.isInteger(l.wreck.seed) && l.wreck.pieces.length >= 1);
    for (const p of l.wreck.pieces) assert.ok(p.centers.length >= 2 && p.radius > 0 && Math.abs(Math.hypot(...p.axis) - 1) < 1e-9);
  }
});
