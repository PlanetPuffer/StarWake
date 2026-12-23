// The escape pods of your squadron's downed where they drift (sim.pods, see sim/rescue.js), until the rescue shuttle has
// them: the pods a dying capital throws off (see pods.js) with their drives cold, tumbling slowly. One instanced draw,
// hidden while none is out.
import * as THREE from 'three';
import { drifting } from '../sim/rescue.js';
import { podGeometry } from './pods.js';

/** The most drawn: more than a squadron and a sector's hired pilots together. */
const MOST = 8;
/** Drawn a little larger than a capital's, as the one pod in its sky. */
const SIZE = 1.4;

/** The drifting pods under `root`: `sync(pods, time)` each frame, `dispose()`. */
export function createLostPods(root) {
  const geometry = podGeometry(false), material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 });
  const mesh = new THREE.InstancedMesh(geometry, material, MOST), pose = new THREE.Object3D();
  mesh.name = 'lost pods';
  mesh.frustumCulled = false; // its bounds are one pod's
  mesh.visible = false;
  root.add(mesh);
  return {
    mesh,
    sync(pods, time) {
      let n = 0;
      for (const p of pods) {
        if (n >= MOST || !drifting(p)) continue;
        pose.position.copy(p.pos);
        pose.rotation.set(0.3 + time * 0.11, p.ship + time * 0.17, 0.2);
        pose.scale.setScalar(SIZE);
        pose.updateMatrix();
        mesh.setMatrixAt(n++, pose.matrix);
      }
      mesh.visible = n > 0;
      if (n === 0) return;
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      root.remove(mesh);
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
