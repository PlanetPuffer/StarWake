// The Organ's guards as its sound sets them off (docs/superpowers/specs/2026-12-25-organ-design.md, "Ringing"): pale bars that
// leave a guard's edges and fade, for as long as it rings. One draw for all of them, and nothing made a frame.
import * as THREE from 'three';
import { GUARD, RING } from '../gen/warships/organguards.js';
import { calm as askedCalm } from './playership.js';

const MOST = 8, WAVES = 3;                     // guards in the air at once (sim/organwave.js), and bars that follow each other off an edge
const RATE = 2.6, OUT = [0.2, 1.7], WIDE = 0.1; // how often one leaves (a second), from how far off its edge to how far, and how thick (a guard's drawn units)
const BRIGHT = 0.75, DIES = 0.8;               // at its brightest; it dies away over its last so many seconds
const COLOR = new THREE.Color(0xd8efff);

const Y = new THREE.Vector3(0, 1, 0);
/** Each edge as its bar stands: where, which way it leaves, its turn and its length. */
const bars = Object.fromEntries(Object.entries(RING).map(([kind, edges]) => [kind, edges.map(([a, b]) => {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), at = from.clone().add(to).multiplyScalar(0.5), way = to.sub(from), long = way.length();
  return { at, out: new THREE.Vector3(at.x, at.y * 0.15, at.z * 0.4).normalize(), turn: new THREE.Quaternion().setFromUnitVectors(Y, way.divideScalar(long)), long };
})]));
const ROOM = MOST * WAVES * Math.max(...Object.values(bars).map((l) => l.length));

const _at = new THREE.Vector3(), _turn = new THREE.Quaternion(), _size = new THREE.Vector3(), _m = new THREE.Matrix4(), _c = new THREE.Color();

/** Under `scene`: `sync(sim, time, poseOf)` each frame, `poseOf(ship)` where it is drawn. */
export function createOrganRing(scene, { calm = askedCalm } = {}) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }), ROOM);
  mesh.name = 'organ ring';
  mesh.frustumCulled = mesh.visible = false;
  mesh.setColorAt(0, COLOR);
  scene.add(mesh);
  return {
    mesh,
    sync(sim, time, poseOf) {
      const guards = sim.boss?.role === 'organ' ? sim.boss.ai.bay.guards : null;
      let n = 0;
      for (let i = 0; guards && i < guards.length; i++) {
        const g = guards[i], { rings } = g.ai;
        if (!g.alive || !(rings > 0)) continue;
        const pose = poseOf(g), list = bars[g.role], u = GUARD[g.role], fade = BRIGHT * Math.min(1, rings / DIES), still = calm();
        for (let b = 0; b < list.length; b++) for (let w = 0; w < WAVES && n < ROOM; w++) {
          const { at, out, turn, long } = list[b], gone = still ? w / WAVES : (time * RATE + w / WAVES) % 1;
          _at.copy(at).addScaledVector(out, OUT[0] + (OUT[1] - OUT[0]) * gone).multiplyScalar(u).applyQuaternion(pose.quaternion).add(pose.position);
          _m.compose(_at, _turn.copy(pose.quaternion).multiply(turn), _size.set(WIDE * u, long * u, WIDE * u));
          mesh.setMatrixAt(n, _m);
          mesh.setColorAt(n++, _c.copy(COLOR).multiplyScalar(fade * (1 - gone)));
        }
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (n > 0) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}
