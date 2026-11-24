// The city's ground: blocks of round towers, slabs and civic domes between avenues, open plazas, thinning outskirts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SURFACE, createTerrain, planSurface } from '../src/gen/terrain.js';
import { createProps, fieldChunks } from '../src/gen/props.js';
import { AVENUE, CITY_BLOCK, createCity } from '../src/gen/city.js';
import { feetOf, reachOf } from '../src/gen/formations.js';

const terrain = (seed = 7) => createTerrain(planSurface(seed, 'city'));
const all = (city) => fieldChunks(SURFACE.half).flatMap(([i, j]) => city.chunk(i, j));
const blockOf = (x, z) => [Math.floor(x / CITY_BLOCK), Math.floor(z / CITY_BLOCK)];

/** How far a building's footprint reaches each way from its centre along x and along z. */
function extent(b) {
  if (b.shape !== 'block') return [reachOf(b), reachOf(b)];
  const c = Math.abs(Math.cos(b.yaw)), s = Math.abs(Math.sin(b.yaw)), half = b.depth / 2;
  return [c * b.size + s * half, s * b.size + c * half];
}

test("no building reaches an avenue: each stays inside its block's lot", () => {
  for (const seed of [7, 8]) {
    for (const b of all(createCity(terrain(seed), seed, []))) {
      const [bx, bz] = blockOf(b.x, b.z), [ex, ez] = extent(b);
      const lo = AVENUE / 2, hi = CITY_BLOCK - AVENUE / 2;
      assert.ok(b.x - ex >= bx * CITY_BLOCK + lo - 1e-6 && b.x + ex <= bx * CITY_BLOCK + hi + 1e-6, `seed ${seed}: a ${b.kind} at x ${b.x.toFixed(0)} reaches the avenue`);
      assert.ok(b.z - ez >= bz * CITY_BLOCK + lo - 1e-6 && b.z + ez <= bz * CITY_BLOCK + hi + 1e-6, `seed ${seed}: a ${b.kind} at z ${b.z.toFixed(0)} reaches the avenue`);
    }
  }
});

test('the city leaves plazas, thins to nothing at the outskirts, and is built up at its heart', () => {
  for (const seed of [7, 8]) {
    const built = new Map();
    for (const b of all(createCity(terrain(seed), seed, []))) built.set(blockOf(b.x, b.z).join(','), true);
    let heart = 0, heartBuilt = 0, arena = 0, empty = 0;
    for (let bx = -13; bx < 13; bx++) {
      for (let bz = -13; bz < 13; bz++) {
        const cx = (bx + 0.5) * CITY_BLOCK, cz = (bz + 0.5) * CITY_BLOCK, m = Math.max(Math.abs(cx), Math.abs(cz)), has = built.has(`${bx},${bz}`);
        if (m > 2100) assert.ok(!has, `seed ${seed}: block ${bx},${bz} past the outskirts is built`);
        if (m < 1300) { heart++; if (has) heartBuilt++; }
        if (m < SURFACE.half) { arena++; if (!has) empty++; }
      }
    }
    assert.ok(heartBuilt / heart >= 0.6, `seed ${seed}: ${heartBuilt} of ${heart} heart blocks built`);
    assert.ok(empty / arena >= 0.12, `seed ${seed}: ${empty} of ${arena} arena blocks open`);
  }
});

test('the city has all three kinds of building, solid and unbreakable, and the same seed gives the same city', () => {
  const t = terrain(), a = all(createCity(t, 7, [])), b = all(createCity(t, 7, []));
  assert.deepEqual(a, b);
  assert.deepEqual([...new Set(a.map((p) => p.shape))].sort(), ['block', 'dome', 'tower']);
  for (const p of a) {
    assert.equal(p.big, true);
    assert.ok(p.spheres.length > 0, `a ${p.kind} with no spheres`);
  }
  assert.notDeepEqual(all(createCity(terrain(8), 8, [])).slice(0, 5), a.slice(0, 5));
});

test("a city's buildings keep out of its clearings", () => {
  const clearings = [{ x: 0, z: 0, r: 300 }, { x: 900, z: -400, r: 145 }];
  for (const p of all(createCity(terrain(), 7, clearings))) {
    for (const c of clearings) assert.ok(Math.hypot(p.x - c.x, p.z - c.z) >= c.r + reachOf(p) - 1e-6, `a ${p.kind} in a clearing`);
  }
});

test("a tower's spheres follow its tiers: they reach its top, and none pokes out past its tier", () => {
  for (const p of all(createCity(terrain(), 7, [])).filter((q) => q.shape === 'tower')) {
    const top = Math.max(...p.spheres.map((s) => s.pos[1] + s.radius));
    assert.ok(Math.abs(top - (p.y + p.height)) <= 2, `a tower ${p.height.toFixed(0)} tall whose spheres top out at ${(top - p.y).toFixed(0)}`);
    assert.equal(p.height, p.tiers.reduce((h, [, th]) => h + th, 0));
    let h = 0;
    for (const [r, th] of p.tiers) {
      const inTier = p.spheres.filter((s) => s.pos[1] >= p.y + h - 1e-6 && s.pos[1] <= p.y + h + th + 1e-6);
      for (const s of inTier) assert.ok(s.radius <= r + 1 && Math.hypot(s.pos[0] - p.x, s.pos[2] - p.z) < 1e-6, 'a sphere wider than its tier');
      h += th;
    }
    for (let k = 1; k < p.tiers.length; k++) {
      assert.ok(p.tiers[k][0] < p.tiers[k - 1][0], 'a tier wider than the one under it');
      assert.ok(p.tiers[k][1] < p.tiers[k - 1][1], 'a tier taller than the one under it');
    }
    for (const [r, th] of p.tiers) assert.ok(th >= r - 1e-9, 'a tier shorter than it is wide');
  }
});

test('a building stands on the ground: its base under the ground all across its footprint', () => {
  const t = terrain();
  for (const p of all(createCity(t, 7, []))) {
    for (const [x, z, r] of feetOf(p)) {
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        assert.ok(p.y <= t.heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r) + 1e-6, `a ${p.kind} floats`);
      }
    }
  }
});

test("a city map's solid spheres stay within the obstacle grid's budget", () => {
  for (const seed of [7, 8]) {
    const n = all(createCity(terrain(seed), seed, [])).reduce((s, p) => s + p.spheres.length, 0);
    assert.ok(n <= 16000, `seed ${seed}: ${n} spheres`);
  }
});

test("a city surface's props are its buildings", () => {
  const t = terrain(), props = createProps(t, 7, []), city = createCity(t, 7, []);
  for (const [i, j] of [[0, 0], [2, -3], [-5, 4]]) {
    assert.deepEqual(props.chunk(i, j), city.chunk(i, j));
    assert.deepEqual(props.big(i, j), city.chunk(i, j));
  }
});
