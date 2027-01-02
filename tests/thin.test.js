// Ground drawn with fewer triangles (src/render/places/thin.js) keeps its shape, its edge and its holes.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createSim } from '../src/sim/world.js';
import { planLava } from '../src/gen/places/lava.js';
import { buildGround } from '../src/render/places/lavaland.js';
import { thinned } from '../src/render/places/thin.js';

const done = (made) => { let s; do s = made.next(); while (!s.done); return s.value; };
/** Each edge of `index` that only one triangle has, as 'from,to'. */
const border = (index) => {
  const sides = new Set(); for (let k = 0; k < index.length; k += 3) for (let c = 0; c < 3; c++) sides.add(`${index[k + c]},${index[k + (c + 1) % 3]}`);
  return [...sides].filter((s) => !sides.has(s.split(',').reverse().join(',')));
};

test('a sheet keeps the points where it bends and its whole edge, and leaves the rest out without a gap', () => {
  const n = 65, high = new Float32Array(n * n), there = new Uint8Array((n - 1) ** 2).fill(1); // (a flat plain with one sharp hill, and a hole in its far corner)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) high[j * n + i] = Math.max(0, 40 - 9 * Math.hypot(i - 20, j - 12));
  for (let j = 40; j < 64; j++) for (let i = 40; i < 64; i++) there[j * (n - 1) + i] = 0;
  const [index] = done(thinned({ n, high }, there, [[0, 0, 64, 64]], 0.5)), used = new Set(index);
  assert.ok(index.length / 3 < 2600, `${index.length / 3} triangles of ${64 * 64 * 2}`);
  assert.ok(used.has(12 * n + 20), 'the top of the hill');
  for (const s of border(index)) { // every open side is one step long, and lies along the sheet's edge or the hole's
    const [a, b] = s.split(',').map(Number), [ax, az, bx, bz] = [a % n, Math.floor(a / n), b % n, Math.floor(b / n)];
    assert.equal(Math.abs(ax - bx) + Math.abs(az - bz), 1, s);
    assert.ok([ax, bx].every((v) => v === 0 || v === 64 || v === 40) || [az, bz].every((v) => v === 0 || v === 64 || v === 40), s);
  }
});

test('the lava country on Low: the same ground within two units or so where ships come, of a third of the triangles', () => {
  for (const seed of [1, 4]) {
    const sim = createSim({ seed, sector: { number: 6, planet: true, stage: 'surface' }, surface: { biome: 'lava', country: planLava(seed) } });
    const ground = done(buildGround((x, z) => sim.terrain.heightAt(x, z), sim.terrain.plan.country, new THREE.MeshBasicMaterial()));
    const count = () => ground.meshes.reduce((sum, m) => sum + m.geometry.index.count / 3, 0), all = count(), was = ground.meshes.map((m) => m.geometry.index);
    done(ground.draw(true));
    const few = count(); console.log(`seed ${seed}: ${all} triangles, ${few} on Low`);
    assert.ok(few < all / 3, `${few} of ${all}`);
    const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3();
    let worst = 0;
    for (let k = 0; k < 400; k++) {
      const x = ((k * 617) % 4000) - 2000 + 0.3, z = ((k * 1471) % 4000) - 2000 + 0.6;
      ray.set(from.set(x, 3000, z), down);
      const hit = ray.intersectObjects(ground.meshes)[0];
      assert.ok(hit, `a hole at ${x}, ${z}`);
      const cell = [0, 10].flatMap((a) => [0, 10].map((b) => ground.drawnAt(Math.floor(x / 10) * 10 + a, Math.floor(z / 10) * 10 + b))); // (a cell may be cut across either way)
      worst = Math.max(worst, hit.point.y - Math.max(...cell), Math.min(...cell) - hit.point.y);
    }
    assert.ok(worst < 2.5, `${worst} units off`);
    done(ground.draw(false));
    assert.ok(ground.meshes.every((m, i) => m.geometry.index === was[i]), 'and back to all of it');
  }
});
