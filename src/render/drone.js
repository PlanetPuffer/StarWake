// The wingman drone: a small glowing octahedron with a soft halo, drawn where
// the sim's drone is (interpolated between steps) while its module runs.
import * as THREE from 'three';
import { glowTexture } from './textures.js';

export const DRONE_COLOR = new THREE.Color(0x8ff0ff);
const RADIUS = 0.9;

export function createDroneView(scene) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.OctahedronGeometry(RADIUS),
    new THREE.MeshBasicMaterial({ color: DRONE_COLOR.clone().multiplyScalar(2.4), toneMapped: false }),
  );
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: DRONE_COLOR.clone().multiplyScalar(0.7),
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, // fog tints additive glows into haze
  }));
  halo.scale.setScalar(RADIUS * 7);
  group.add(body, halo);
  group.visible = false;
  scene.add(group);

  return {
    /** `drone` is `sim.drone`; `alpha` the interpolation between its last two steps. */
    update(drone, alpha, time) {
      group.visible = drone.active;
      if (!drone.active) return;
      group.position.lerpVectors(drone.prev, drone.pos, alpha);
      body.rotation.set(time * 1.3, time * 2.9, 0);
      halo.material.opacity = 0.75 + 0.25 * Math.sin(time * 9);
    },
    dispose() {
      scene.remove(group);
      body.geometry.dispose();
      body.material.dispose();
      halo.material.dispose();
    },
  };
}
