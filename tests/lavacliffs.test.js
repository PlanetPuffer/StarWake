// The lava country's steep faces stand in columns (src/render/places/lavaland.js), low ledges as well as great cliffs: none is a bare slab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planSurface, createTerrain } from '../src/gen/terrain.js';
import { planLava } from '../src/gen/places/lava.js';
import { buildGround } from '../src/render/places/lavaland.js';

const STEEP = 0.72, LARGEST = 2500; // how upright a face is whose way up is under this, and the most of one, in square units, without a column
/** The largest steep face of `seed`'s ground as drawn, over its lava and off its cones, that no column stands on. */
function barest(seed) {
  const country = planLava(seed), terrain = createTerrain(planSurface(seed, 'lava', null, country)), making = buildGround((x, z) => terrain.surfaceAt(x, z), country, null);
  let step; do step = making.next(); while (!step.done);
  const { n, step: wide, half, high, drawn } = step.value.near, bare = new Float32Array(n * n);
  for (let j = 1; j < n - 2; j++) for (let i = 1; i < n - 2; i++) {
    const k = j * n + i, corners = [k, k + 1, k + n, k + n + 1], [a, b, c, d] = corners.map((p) => drawn[p]), long = Math.hypot((b - a + d - c) / 2 / wide, 1, (c - a + d - b) / 2 / wide);
    if (1 / long > STEEP || Math.min(a, b, c, d) < country.liquid.level || corners.some((p) => high[p] - drawn[p] >= 5)) continue;
    if (!country.cones.some((o) => Math.hypot((i + 0.5) * wide - half - o.x, (j + 0.5) * wide - half - o.z) < o.size)) bare[k] = long * wide * wide;
  }
  let most = 0;
  for (let s = 0; s < bare.length; s++) {
    let face = 0;
    for (const todo = bare[s] ? [s] : []; todo.length;) { const k = todo.pop(); face += bare[k]; bare[k] = 0; for (const by of [-1, 1, -n, n, n + 1, n - 1, 1 - n, -n - 1]) if (bare[k + by]) todo.push(k + by); }
    most = Math.max(most, face);
  }
  return most;
}

test('no steep face of the basalt land is bare of columns', () => {
  for (const seed of [2, 8, 10]) { const face = barest(seed); assert.equal(planLava(seed).region.kind, 'basalt'); assert.ok(face < LARGEST, `seed ${seed}: a bare face of ${face.toFixed(0)}`); }
});
