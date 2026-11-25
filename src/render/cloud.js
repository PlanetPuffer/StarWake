// A leviathan's acid cloud: one instanced mesh of soft acid-green puffs, synced from the sim's cloud each frame. Each
// puff is drawn at the reach the sim gives it (shrinking as it fades) and thins as it goes: additive, so dimming its
// colour is its fading.
import * as THREE from 'three';
import { puffReach, CLOUD_LIFE } from '../sim/cloud.js';
import { ACID } from './effects.js';

const PUFF = ACID.clone().multiplyScalar(0.35); // a new puff's glow; it thins to nothing over its life

export function createCloudView(scene, max) {
  const material = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), material, max);
  mesh.name = 'acidCloud';
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.setColorAt(0, PUFF); // the colour buffer exists from the start, so the first puff changes no shader
  scene.add(mesh);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const c = new THREE.Color();

  return {
    /** Place every live puff at its reach, its glow thinning with its age, each turning slowly. */
    sync(cloud, time) {
      let n = 0;
      cloud.forEachActive((p) => {
        m.compose(p.pos, q.setFromAxisAngle(s.set(0.3, 1, 0.2).normalize(), time * 0.4 + p.index), s.setScalar(Math.max(puffReach(p), 1e-3)));
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n++, c.copy(PUFF).multiplyScalar(1 - p.age / CLOUD_LIFE));
      });
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      mesh.geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
