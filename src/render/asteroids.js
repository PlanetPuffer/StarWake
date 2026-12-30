// Asteroids: the six stones of the field's material (stones.js), each drawn as two InstancedMeshes, a fine one for the
// rocks near the camera and a plain one for the rest. Instances follow the sim's asteroid list, including fragments added
// later or reusing a broken rock's slot (never a derelict satellite's: those draw apart, see satellites.js). A rock sheds
// its crust and cracks as it loses hp, and as it breaks throws out pieces of its own stone (rubble.js).
import * as THREE from 'three';
import { inOneGo } from '../core/steps.js';
import { createRubble } from './rubble.js';
import { takeStones } from './stones.js';
import { WAIT } from './warmup.js';

const HEADROOM = 200; // rocks of a shape there may be more of than the field began with
const NEAR = 14;      // a rock is drawn fine within so many of its radii

/**
 * The rocks of `sim`, made in steps, for they are shaped one kind at a time: `object` for the scene, `update(time, camera)`
 * each frame. `bake` is gfx's (see createBakes).
 */
export function* buildAsteroids(sim, bake) {
  if (sim.asteroids.every((a) => a.variant === null)) return { object: new THREE.Group(), update() {}, dispose() {} }; // (a rock comes only of another)
  const group = new THREE.Group(), field = takeStones(sim.plan.material), forget = [];
  const counts = new Array(field.stones.length).fill(HEADROOM);
  for (const a of sim.asteroids) if (a.variant !== null) counts[a.variant]++;
  const meshes = [];
  for (const [v, stone] of field.stones.entries()) {
    forget.push(bake(stone.bake));
    meshes.push([stone.fine, stone.plain].map((geometry) => {
      const mesh = new THREE.InstancedMesh(geometry, stone.material, counts[v]);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(counts[v] * 3), 3); // there from the start, so the view compiles the shader the rocks draw with
      mesh.count = 0;
      mesh.frustumCulled = false;
      group.add(mesh);
      return mesh;
    }));
    yield WAIT;
  }
  const rubble = createRubble(sim);
  group.add(rubble.object);
  const drawn = meshes.flat(), whole = []; // whole: each slot's rock as it was last seen, till it breaks
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), axis = new THREE.Vector3();

  return {
    object: group,
    update(time, camera) {
      rubble.update(time);
      for (const mesh of drawn) mesh.count = 0;
      for (let i = 0; i < sim.asteroids.length; i++) {
        const a = sim.asteroids[i];
        if (a.variant === null) continue; // a derelict, or the rogues' litter (rogueview.js)
        const last = whole[i];
        if (last && !last.alive) rubble.burst(last); // its slot may hold a piece of it by now
        whole[i] = a.alive ? a : null;
        if (!a.alive) continue;
        const mesh = meshes[a.variant][camera.position.distanceTo(a.pos) < a.radius * NEAR ? 0 : 1], k = mesh.count;
        if (k >= mesh.instanceMatrix.count) continue;
        mesh.count++;
        q.setFromAxisAngle(axis.fromArray(a.axis), a.spin * time + i);
        mesh.setMatrixAt(k, m.compose(a.pos, q, s.setScalar(a.radius)));
        const own = (i * 0.61803) % 1;
        mesh.instanceColor.setXYZ(k, 0.82 + 0.36 * own, 1 - Math.max(0, Math.min(1, a.hp / a.hpMax)), own);
      }
      for (const mesh of drawn) {
        for (const buffer of [mesh.instanceMatrix, mesh.instanceColor]) {
          buffer.clearUpdateRanges();
          buffer.addUpdateRange(0, mesh.count * buffer.itemSize);
          buffer.needsUpdate = true;
        }
      }
    },
    dispose() {
      for (const f of forget) f();
      for (const mesh of drawn) { mesh.dispose(); mesh.removeFromParent(); } // its instances freed; its stone is kept, and may be the next sector's too
      rubble.dispose();
      field.release();
    },
  };
}

export const createAsteroids = (sim, bake) => inOneGo(buildAsteroids(sim, bake));
