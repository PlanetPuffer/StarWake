// An Ovarch's acid cloud (and your spore pods' clouds, in their own colour): one instanced mesh of soft puffs, synced
// from a sim cloud each frame. Each puff is drawn to look the reach the sim gives it (shrinking as it fades) and thins as it
// goes. It is thickest at its middle and gone at its rim, and covers what is behind it by as much as it glows: however
// many puffs lie over each other they thicken into one bank of their own colour, FULL bright, and never burn out to white.
// One the camera comes up to thins away before it is inside, so it neither pops nor shows the edges of its faces.
import * as THREE from 'three';
import { puffReach } from '../sim/cloud.js';
import { ACID } from './effects.js';

const FULL = 0.8; // the brightest channel of the deepest cloud
const RIM = 1.25; // a puff is drawn this much past its reach: its rim is too thin to see, so it looks as wide as it hurts
const PUFF = ACID.clone().multiplyScalar(0.3); // a new puff's glow; it thins to nothing over its life
/** Your spore pods' clouds: a mauve haze, the Bloom's own colour, so it never reads as acid on you. */
export const SPORE_PUFF = new THREE.Color(0.75, 0.3, 0.85).multiplyScalar(0.4);

/** A view of a cloud of up to `max` puffs, each laid glowing `glow`, named `name`. */
export function createCloudView(scene, max, glow = PUFF, name = 'acidCloud') {
  const material = new THREE.MeshBasicMaterial({
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    depthWrite: false, toneMapped: false, fog: false,
  });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFacing;\nvarying vec3 vEye;\nvarying float vThin;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFacing = normalMatrix * mat3(instanceMatrix) * position;\nvEye = mvPosition.xyz;\nvThin = smoothstep(1.0, 1.6, length((modelViewMatrix * instanceMatrix[3]).xyz) / length(instanceMatrix[0].xyz));');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFacing;\nvarying vec3 vEye;\nvarying float vThin;')
      .replace('#include <opaque_fragment>', `float facing = max(0.0, -dot(normalize(vFacing), normalize(vEye)));
float thick = facing * facing;
outgoingLight *= thick * vThin;
diffuseColor.a = min(1.0, max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) / ${FULL.toFixed(2)});
#include <opaque_fragment>`);
  };
  const mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), material, max);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.setColorAt(0, glow); // the colour buffer exists from the start, so the first puff changes no shader
  scene.add(mesh);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const c = new THREE.Color();
  return {
    /**
     * Place every live puff, a little past its reach, its glow thinning with its age, each turning slowly. A boss takes its cloud with it (see bossDown).
     */
    sync(cloud, time) {
      let n = 0;
      cloud.forEachActive((p) => {
        const reach = puffReach(p);
        m.compose(p.pos, q.setFromAxisAngle(s.set(0.3, 1, 0.2).normalize(), time * 0.4 + p.index), s.setScalar(Math.max(RIM * reach, 1e-3)));
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n++, c.copy(glow).multiplyScalar(1 - p.age / p.life));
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
