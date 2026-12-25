// A leviathan's acid cloud (and your spore pods' clouds, in their own colour): one instanced mesh of soft puffs, synced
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
// A leviathan's own cloud is thinner, so its body shows through its wake: drawn only `rim` past its reach, `glow` of a
// puff's, faint in the middle with its edge (where it starts to hurt) marked by `edge` more, and over the body itself
// only `body` as bright. Where it hurts is the sim's, and the same.
const THIN = Object.freeze({ rim: 1.08, glow: 0.62, edge: 0.6, body: 0.3 });
/** Your spore pods' clouds: a mauve haze, the Bloom's own colour, so it never reads as a leviathan's acid on you. */
export const SPORE_PUFF = new THREE.Color(0.75, 0.3, 0.85).multiplyScalar(0.4);

/** A view of a cloud of up to `max` puffs, each laid glowing `glow`, named `name`. */
export function createCloudView(scene, max, glow = PUFF, name = 'acidCloud') {
  const material = new THREE.MeshBasicMaterial({
    transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    depthWrite: false, toneMapped: false, fog: false,
  });
  const thin = { value: 0 }; // 1: the cloud laid is a leviathan's
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uThin = thin;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFacing;\nvarying vec3 vEye;\nvarying float vThin;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvFacing = normalMatrix * mat3(instanceMatrix) * position;\nvEye = mvPosition.xyz;\nvThin = smoothstep(1.0, 1.6, length((modelViewMatrix * instanceMatrix[3]).xyz) / length(instanceMatrix[0].xyz));');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFacing;\nvarying vec3 vEye;\nvarying float vThin;\nuniform float uThin;')
      .replace('#include <opaque_fragment>', `float facing = max(0.0, -dot(normalize(vFacing), normalize(vEye)));
float thick = facing * facing;
float marked = smoothstep(0.0, 0.3, facing) * (0.5 + ${THIN.edge.toFixed(2)} * (1.0 - smoothstep(0.3, 0.7, facing)));
outgoingLight *= mix(thick, marked, uThin) * vThin;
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
  let leviathan = null; // the last boss to share the sector with this cloud, if it was one

  /** How bright puff `p` of a leviathan's cloud is beside another's: less over its head and coils. */
  function over(p, reach) {
    let near = p.pos.distanceTo(leviathan.flight.position) - leviathan.radius;
    for (const coil of leviathan.parts) if (coil.alive) near = Math.min(near, p.pos.distanceTo(coil.flight.position) - coil.radius);
    return THIN.glow * THREE.MathUtils.lerp(THIN.body, 1, THREE.MathUtils.smoothstep(near, 0, reach));
  }

  return {
    /**
     * Place every live puff, a little past its reach, its glow thinning with its age, each turning slowly. `boss` is
     * the sector's, if any: a leviathan's cloud is drawn thinner (see THIN), its wake still so once it is dead.
     */
    sync(cloud, time, boss = null) {
      if (boss) leviathan = boss.role === 'leviathan' ? boss : null;
      thin.value = leviathan ? 1 : 0;
      let n = 0;
      cloud.forEachActive((p) => {
        const reach = puffReach(p);
        m.compose(p.pos, q.setFromAxisAngle(s.set(0.3, 1, 0.2).normalize(), time * 0.4 + p.index), s.setScalar(Math.max((leviathan ? THIN.rim : RIM) * reach, 1e-3)));
        mesh.setMatrixAt(n, m);
        mesh.setColorAt(n++, c.copy(glow).multiplyScalar((1 - p.age / p.life) * (leviathan ? over(p, reach) : 1)));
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
