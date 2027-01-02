// The escape pods of your squadron's downed where they drift (sim.pods, see sim/rescue.js), until the rescue shuttle has
// them: the lifeboat (gen/shipkit/smallcraft.js), its drive cold and its lamp blinking, tumbling slowly. One instanced draw,
// hidden while none is out.
import * as THREE from 'three';
import { drifting } from '../sim/rescue.js';
import { createKit } from '../gen/shipkit/kit.js';
import { RESCUE, SMALL_UNIT, drawLifeboat } from '../gen/shipkit/smallcraft.js';
import { createMoves } from '../gen/shipkit/motion.js';
import { paintsOf, shipMaterial } from './kitship.js';

/** The most drawn: more than a squadron and a sector's hired pilots together. */
const MOST = 8;
/** Drawn a little larger than a capital's, as the one pod in its sky. */
const SIZE = 1.4;
/** The share of its paint it gives off: it is looked for against the dark. */
const FILL = 0.25;
/** Its lamp blinks so often a second, for this share of each. */
const BLINK = 0.8, LIT = 0.18;

/** One pod, the lifeboat: its geometry and its material. */
export function lifeboat() {
  const k = createKit();
  drawLifeboat(k);
  return { geometry: k.finish().scale(SMALL_UNIT, SMALL_UNIT, SMALL_UNIT), material: shipMaterial(paintsOf(RESCUE), { moves: createMoves([]), fill: FILL }) };
}

/** The drifting pods under `root`: `sync(pods, time)` each frame, `dispose()`. */
export function createLostPods(root) {
  const { geometry, material } = lifeboat(), { uLamp } = material.userData.u;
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
      uLamp.value = (time * BLINK) % 1 < LIT ? 3.2 : 0.15;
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
