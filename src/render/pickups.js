// Drops: small spinning, bobbing gems where the sim's pickups float — green hull patches, gold credit chips, violet
// consumables and, larger and pod-shaped, a brood's pink seeds — each with a soft additive shell. They blink through
// their last seconds before they fade.
import * as THREE from 'three';

/** A drop's colour by kind, in the scene and on the radar. */
export const PICKUP_COLORS = { hull: new THREE.Color(0x6dff9a), credits: new THREE.Color(0xffd25a), consumable: new THREE.Color(0xb48cff), seed: new THREE.Color(0xff6fb4) };
const SIZE = 1.3;
const BLINK_FROM = 4; // seconds of life left when the blinking starts
const BLINK_HZ = 4;

/** A pickup's opacity: steady, then blinking between 0.25 and 1 through its last four seconds. */
export function pickupAlpha(life) {
  if (life >= BLINK_FROM) return 1;
  return 0.625 + 0.375 * Math.cos(2 * Math.PI * BLINK_HZ * life);
}

/** A pool of `max` gems, one per slot of the sim's pickup pool. */
export function createPickups(max) {
  const object = new THREE.Group();
  const gem = new THREE.OctahedronGeometry(SIZE);
  const pod = new THREE.IcosahedronGeometry(SIZE, 1).scale(0.95, 0.95, 1.7); // a seed
  for (let i = 0; i < max; i++) {
    const core = new THREE.Mesh(gem, new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false, fog: false }));
    const shell = new THREE.Mesh(gem, new THREE.MeshBasicMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, // fog tints additive glows into haze
    }));
    shell.scale.setScalar(1.9);
    const mesh = new THREE.Group();
    mesh.add(core, shell);
    mesh.userData.core = core;
    mesh.userData.shell = shell;
    mesh.visible = false;
    object.add(mesh);
  }

  return {
    object,
    /** `pickups` is `sim.pickups`, slot for slot. */
    sync(pickups, time) {
      pickups.forEach((p, i) => {
        const mesh = object.children[i];
        mesh.visible = p.alive;
        if (!p.alive) return;
        const { core, shell } = mesh.userData;
        const a = pickupAlpha(p.life), seed = p.kind === 'seed';
        core.geometry = shell.geometry = seed ? pod : gem;
        shell.scale.setScalar(seed ? 1.9 + 0.35 * Math.sin(time * 5) : 1.9); // a seed breathes
        mesh.position.copy(p.pos);
        mesh.position.y += Math.sin(time * 3 + i) * 0.4;
        mesh.rotation.set(time * 0.7 + i, time * 1.9, 0);
        core.material.color.copy(PICKUP_COLORS[p.kind]).multiplyScalar(2.2);
        core.material.opacity = a;
        shell.material.color.copy(PICKUP_COLORS[p.kind]).multiplyScalar(0.5);
        shell.material.opacity = 0.35 * a;
      });
    },
  };
}
