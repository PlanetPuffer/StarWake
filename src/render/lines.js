// Thin glowing lines drawn fresh each frame: a sniper's aim line (red, brightening as it charges, blinking once
// it locks) and a shield drone's tether to each ship it wards (blue). One instanced open tube, scaled per line.
import * as THREE from 'three';

const AIM = new THREE.Color(1.6, 0.18, 0.12);
const TETHER = new THREE.Color(0.25, 0.6, 1.4);
const AIM_WIDTH = 0.12;
const TETHER_WIDTH = 0.07;
const Z = new THREE.Vector3(0, 0, 1);

/** A pool of up to `max` lines: begin(), add() each line, end(). */
export function createLines(scene, max) {
  const tube = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5); // from z 0 to 1
  const material = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const mesh = new THREE.InstancedMesh(tube, material, max);
  mesh.name = 'lines';
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.setColorAt(0, AIM); // the colour buffer exists from the start, so the first line changes no shader
  scene.add(mesh);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), d = new THREE.Vector3();
  let n = 0;
  return {
    begin() { n = 0; },
    /** A line from `from` to `to`, `width` across, in `color` (additive, so brighter is stronger). */
    add(from, to, color, width) {
      if (n >= max) return;
      d.copy(to).sub(from);
      const len = d.length();
      if (len < 1e-6) return;
      q.setFromUnitVectors(Z, d.divideScalar(len));
      mesh.setMatrixAt(n, m.compose(from, q, s.set(width, width, len)));
      mesh.setColorAt(n, color);
      n++;
    },
    end() {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      tube.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}

const _from = new THREE.Vector3();
const _to = new THREE.Vector3();
const _color = new THREE.Color();

/**
 * The raiders' lines for this frame into `lines` (anything with add()): each aiming sniper's line from its barrel
 * along its aim to where its beam would stop, and a tether from each shield drone to every ship it wards.
 * `poseOf(ship)` is where a ship is drawn.
 */
export function raiderLines(lines, sim, poseOf, time) {
  for (const e of sim.enemies) {
    if (!e.alive) continue;
    if (e.role === 'sniper' && e.ai.mode === 'aim') {
      const pose = poseOf(e), g = e.plan.guns[0];
      _from.set(g[0], g[1], g[2]).applyQuaternion(pose.quaternion).add(pose.position);
      _to.copy(e.ai.aim).multiplyScalar(e.ai.reach).add(_from);
      const blink = e.ai.locked ? 0.55 + 0.45 * Math.sin(time * 40) : 1;
      lines.add(_from, _to, _color.copy(AIM).multiplyScalar((0.25 + 0.75 * e.ai.charge) * blink), AIM_WIDTH);
    }
    const drone = e.wardedBy === null ? null : liveShip(sim, e.wardedBy);
    if (drone) lines.add(poseOf(drone).position, poseOf(e).position, TETHER, TETHER_WIDTH);
  }
}

function liveShip(sim, id) {
  for (const e of sim.enemies) if (e.id === id && e.alive) return e;
  return null;
}
