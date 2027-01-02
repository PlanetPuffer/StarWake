// The lava country's steep faces stand in columns (src/render/places/lavaland.js), low ledges as well as great cliffs: none is a bare slab.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { planSurface, createTerrain } from '../src/gen/terrain.js';
import { planLava } from '../src/gen/places/lava.js';
import { createSim, SPOT_CLEAR } from '../src/sim/world.js';
import { GEYSER } from '../src/sim/hazards.js';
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

test('a vent\'s crack lies clear of the ground on Low as on High', () => {
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), run = (making) => { let s; do s = making.next(); while (!s.done); return s.value; };
  for (const seed of [1, 10, 21]) {
    const sim = createSim({ seed, surface: { biome: 'lava' } }), { terrain } = sim, ground = run(buildGround((x, z) => terrain.heightAt(x, z), terrain.plan.country, new THREE.MeshBasicMaterial(), null, sim.clearings.filter((c) => c.r <= SPOT_CLEAR)));
    const clear = (v) => { let n = 0; for (let k = 0; k < 13; k++) { const far = k ? GEYSER.radius * (k % 2 ? 0.35 : 0.7) : 0; ray.set(new THREE.Vector3(v.x + Math.cos(k) * far, 2000, v.z + Math.sin(k) * far), down); if (ray.intersectObjects(ground.meshes)[0].point.y < v.y + 0.3) n++; } return n; };
    const high = sim.hazards.vents.map(clear); run(ground.draw(true)); const low = sim.hazards.vents.map(clear);
    assert.ok(high.length > 0 && high.every((n) => n > 0), `seed ${seed}, High: ${high}`); assert.ok(low.every((n, i) => n >= high[i] - 1), `seed ${seed}: of 13 points ${low} clear on Low, ${high} on High`); // (one: a cell may be halved the other way)
  }
});
