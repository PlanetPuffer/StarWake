// Where the guns point, on screen. Plain math on Three.js objects (no DOM), so
// Node can test it. The chase camera follows the aim, which leads the ship's
// nose through a turn, so the screen centre is not where shots go; the sight
// is drawn here.
import { Vector3 } from 'three';
import { forwardOf } from '../sim/flight.js';

const _f = new Vector3();
const _v = new Vector3();

/** The point `distance` units straight down the nose from `position`. */
export function boresight(position, quaternion, distance, out) {
  return out.copy(forwardOf(quaternion, _f)).multiplyScalar(distance).add(position);
}

/**
 * Screen pixel of a world point, and whether it lies in front of the camera.
 * Behind the camera the projection mirrors, so callers flip x/y around the centre.
 * The camera's world matrices must be current (they are after a render).
 */
export function projectToScreen(world, camera, width, height) {
  _v.copy(world).applyMatrix4(camera.matrixWorldInverse);
  const inFront = _v.z < 0;
  _v.applyMatrix4(camera.projectionMatrix);
  return { x: (_v.x * 0.5 + 0.5) * width, y: (-_v.y * 0.5 + 0.5) * height, inFront };
}
