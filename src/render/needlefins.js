// Needlefins: every live fin of every shoal as one InstancedMesh (at most MAX_SHOALS × SHOAL_SIZE), posed from the
// view's interpolated pose for each fin. A bunching shoal's fins glint together, the tell before its run.
import * as THREE from 'three';
import { createMoves } from '../gen/shipkit/motion.js';
import { NEEDLEFIN_SHELL, needlefinKit } from '../gen/shipkit/needlefin.js';
import { SHOAL_SIZE } from '../sim/ai.js';
import { MAX_SHOALS } from '../sim/world.js';
import { shipMaterial } from './kitship.js';
import { shellMaterial, shellPaints } from './shellcoat.js';

const MAX_FINS = MAX_SHOALS * SHOAL_SIZE;
const GIVES = 0.34;              // the share of its paint a fin gives off, so its far side is not black
const LIGHT = 1.4, GLINT = 3;    // how bright its light is, and how many times that while it bunches
const NEAR = 80, FAR = 500, MORE = 0.5; // between these far off its light grows by this share, or it would sink into the dark

/** The fins' mesh: `update(entries, eye)` poses one instance per live fin among the view's ship entries, as seen from `eye`. */
export function createFins() {
  const paints = shellPaints(NEEDLEFIN_SHELL.inner), { u } = shipMaterial(paints, { moves: createMoves([]) }).userData;
  u.uShare.value = u.uShare.value.map(() => GIVES);
  const material = shellMaterial(u, { ...NEEDLEFIN_SHELL, herd: true });
  const geometry = needlefinKit().finish(), own = new THREE.InstancedBufferAttribute(new Float32Array(3 * MAX_FINS), 3); // (see shellcoat.js: its light's run, how dead it is, how bright)
  geometry.setAttribute('own', own);
  const mesh = new THREE.InstancedMesh(geometry, material, MAX_FINS);
  mesh.count = 0;
  mesh.frustumCulled = false;
  const m = new THREE.Matrix4(), s = new THREE.Vector3();
  return {
    object: mesh,
    update(entries, eye) {
      let i = 0;
      for (const { ship, mesh: pose } of entries) {
        if (ship.role !== 'needlefin' || !ship.alive || i >= MAX_FINS) continue;
        mesh.setMatrixAt(i, m.compose(pose.position, pose.quaternion, s.setScalar(ship.radius)));
        const light = LIGHT * (1 + MORE * THREE.MathUtils.smoothstep(pose.position.distanceTo(eye), NEAR, FAR));
        own.setZ(i, ship.ai.shoal?.mode === 'bunch' ? light * GLINT : light);
        i++;
      }
      mesh.count = i;
      mesh.instanceMatrix.needsUpdate = own.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
