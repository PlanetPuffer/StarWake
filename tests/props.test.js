// Surface props: the scatter per chunk, and the big ones solid in the sim.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES, createTerrain, planSurface } from '../src/gen/terrain.js';
import { PROP_CHUNK, PROP_KINDS, createProps, fieldChunks } from '../src/gen/props.js';

const terrain = (biome, seed = 7) => createTerrain(planSurface(seed, biome));
const all = (props, half = 2000) => fieldChunks(half).flatMap(([i, j]) => props.chunk(i, j));

test('the scatter is the same for the same seed, chunk and clearings', () => {
  const t = terrain('rocky'), clear = [{ x: 0, z: 0, r: 150 }];
  assert.deepEqual(createProps(t, 7, clear).chunk(2, -1), createProps(t, 7, clear).chunk(2, -1));
  assert.notDeepEqual(createProps(t, 7, clear).chunk(2, -1), createProps(t, 8, clear).chunk(2, -1));
});

test('every biome makes small and big props; small ones are never solid, big ones always', () => {
  for (const biome of BIOMES) {
    const props = all(createProps(terrain(biome), 7, []));
    const small = props.filter((p) => !p.big), big = props.filter((p) => p.big);
    assert.ok(small.length > 200, `${biome}: ${small.length} small props`);
    assert.ok(big.length > 20, `${biome}: ${big.length} big props`);
    assert.ok(small.every((p) => p.spheres.length === 0 && p.height < 8), biome);
    assert.ok(big.every((p) => p.spheres.length > 0 && p.height >= 30 && p.height <= 150), biome);
  }
});

test('a prop belongs to the chunk holding its base, and keeps out of clearings and off liquid unless it stands in water', () => {
  for (const biome of BIOMES) {
    const t = terrain(biome), clear = [{ x: 300, z: -200, r: 120 }];
    const props = createProps(t, 7, clear);
    for (const [i, j] of fieldChunks(2000)) {
      for (const p of props.chunk(i, j)) {
        assert.equal(Math.floor(p.x / PROP_CHUNK), i);
        assert.equal(Math.floor(p.z / PROP_CHUNK), j);
        assert.ok(Math.hypot(p.x - 300, p.z + 200) > 120 + p.size, `${biome}: a ${p.kind} in the clearing`);
        const wet = PROP_KINDS[biome][p.big ? 'big' : 'small'].find((k) => k.name === p.kind).wet;
        assert.equal(!!t.liquidAt(p.x, p.z), wet, `${biome}: a ${p.kind} ${wet ? 'on dry ground' : 'in liquid'}`);
      }
    }
  }
});

test('no big prop floats: its lowest sphere reaches under the ground all round its base', () => {
  for (const biome of BIOMES) {
    const t = terrain(biome);
    for (const p of all(createProps(t, 7, [])).filter((q) => q.big)) {
      const low = p.spheres.reduce((a, s) => (s.pos[1] < a.pos[1] ? s : a));
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2, x = low.pos[0] + Math.cos(a) * low.radius * 0.7, z = low.pos[2] + Math.sin(a) * low.radius * 0.7;
        assert.ok(low.pos[1] - low.radius * 0.7 < t.heightAt(x, z), `${biome}: a ${p.kind} floats at (${p.x | 0}, ${p.z | 0})`);
      }
    }
  }
});
