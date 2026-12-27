// The warning before the old guard's thorns (sim/lastwatch.js): a green light that swells on the half of him still grown over, and is gone as they
// are thrown. His seams blaze with it (actors.js), but at fighting distance only the light is seen.
import * as THREE from 'three';
import { lampsDue } from './grazerwake.js';

const LIGHT = { out: 0.8, up: 0.15, size: [1.2, 4.5], burns: 0.1, color: new THREE.Color(0x7dff4a).multiplyScalar(0.4), heart: new THREE.Color(0xeaffd8).multiplyScalar(0.45) }; // out on his left and up, in his radii
const _at = new THREE.Vector3();

/** `entry`'s old guard this frame, `dt` on. */
export function thornLight({ ship, mesh, own }, dt, effects) {
  const glows = ship.guarding.glows;
  if (glows > 0 && lampsDue(own, dt)) effects.lamp(_at.set(-LIGHT.out, LIGHT.up, 0).multiplyScalar(ship.radius).applyQuaternion(mesh.quaternion).add(mesh.position), LIGHT.size[0] + (LIGHT.size[1] - LIGHT.size[0]) * glows, LIGHT.color, LIGHT.heart, LIGHT.burns);
}
