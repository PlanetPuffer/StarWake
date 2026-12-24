// The view's small roll at a close call (space events design §3). About the ray to the crosshair, so what you aim at
// stays under it; the ship is never moved.
import { Vector3 } from 'three';

export const ROLL = Object.freeze({
  angle: 0.045, // rad at its most
  time: 0.45,   // seconds there and back
});

export function createCloseRoll() {
  const _axis = new Vector3();
  let t = ROLL.time, way = 1;
  return {
    /** Something just passed you on `side`: right of you over 0, left under. */
    kick(side) {
      way = side < 0 ? -1 : 1;
      t = 0;
    },
    /**
     * Roll the placed `camera` about its ray to `sight` (what the crosshair is over) `dt` on; returns the angle. While
     * `steady` (you fire, or want less motion) there is none, and the one under way is dropped.
     */
    apply(camera, sight, dt, steady) {
      t = steady ? ROLL.time : Math.min(ROLL.time, t + dt);
      if (t >= ROLL.time) return 0;
      const angle = way * ROLL.angle * Math.sin((Math.PI * t) / ROLL.time);
      camera.rotateOnWorldAxis(_axis.copy(sight).sub(camera.position).normalize(), angle);
      return angle;
    },
  };
}
