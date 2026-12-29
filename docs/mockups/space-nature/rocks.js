// The asteroids of a choice (window.LOOK.rocks: 'A', 'B' or 'C'; anything else is today's), in place of
// src/render/asteroids.js in the mockup's build. Two meshes a shape: a fine one for what is near, a plain one for the rest.
import * as THREE from 'three';
import { inOneGo } from '../../../src/core/steps.js';
import * as today from '../../../src/render/asteroids.js';
import { bakeShape } from './shapes.js';
import { stoneMaterial } from './stone.js';
import { createSmall } from './small.js';

export const { ROCK_LOOKS, rockGeometry } = today;
const VARIANTS = 6, HEADROOM = 200, DETAILS = [17, 5], NEAR = 14; // a rock is drawn fine within so many of its radii

export function* buildAsteroids(sim) {
  const look = window.LOOK?.rocks, sw = window.starwake;
  const stones = SHAPED.has(look) && sw ? yield* shaped(sim, look, sw.gfx) : yield* today.buildAsteroids(sim);
  if (sw && window.LOOK?.small && window.LOOK.small !== 'today') {
    const small = createSmall(sim, window.LOOK.small, sw.gfx, stones.shapes), group = new THREE.Group();
    group.add(stones.object, small.object);
    return { object: group, update(time) { stones.update(time); small.update(time); }, dispose() { stones.dispose(); small.dispose(); } };
  }
  return stones;
}
const SHAPED = new Set(['A', 'B', 'C']);

function* shaped(sim, look, gfx) {
  const group = new THREE.Group(), stuff = sim.plan.material, shapes = [], forget = [], meshes = [];
  const n = new Array(VARIANTS).fill(HEADROOM);
  for (const a of sim.asteroids) if (a.satellite === null) n[a.variant]++;
  for (let v = 0; v < VARIANTS; v++) {
    forget.push(gfx.bake((renderer) => {
      shapes[v] = bakeShape(renderer, look, stuff, (sim.seed % 997) * 31 + v, DETAILS);
      const material = stoneMaterial(renderer, shapes[v], look, stuff);
      meshes[v] = shapes[v].geometries.map((g) => {
        const m = new THREE.InstancedMesh(g, material, n[v]);
        m.count = 0; m.setColorAt(0, new THREE.Color(1, 0, 0)); m.frustumCulled = false;
        group.add(m);
        return m;
      });
    }));
    yield;
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), axis = new THREE.Vector3(), own = new THREE.Color();
  window.ROCKS = { shapes: shapes.map((x) => x.spread) };
  return {
    object: group, shapes,
    update(time) {
      const eye = gfx.camera.position;
      for (const pair of meshes) for (const mesh of pair) mesh.count = 0;
      for (let i = 0; i < sim.asteroids.length; i++) {
        const a = sim.asteroids[i];
        if (!a.alive || a.satellite !== null) continue;
        const mesh = meshes[a.variant][eye.distanceTo(a.pos) < a.radius * NEAR ? 0 : 1];
        if (mesh.count >= mesh.instanceMatrix.count) continue;
        q.setFromAxisAngle(axis.fromArray(a.axis), a.spin * time + i);
        mesh.setMatrixAt(mesh.count, m.compose(a.pos, q, s.setScalar(a.radius)));
        const lot = (i * 0.61803) % 1;
        mesh.setColorAt(mesh.count++, own.setRGB(0.82 + 0.36 * lot, 1 - Math.max(0, Math.min(1, a.hp / a.hpMax)), lot, THREE.LinearSRGBColorSpace));
      }
      for (const pair of meshes) for (const mesh of pair) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
    },
    dispose() {
      for (const f of forget) f();
      for (const x of shapes) { x.dispose(); for (const g of x.geometries) g.dispose(); }
      for (const pair of meshes) { pair[0].material.dispose(); for (const mesh of pair) mesh.dispose(); }
    },
  };
}
export const createAsteroids = (sim) => inOneGo(buildAsteroids(sim));
