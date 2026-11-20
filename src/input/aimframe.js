// The aim frame: the direction the player tells the ship to fly toward, plus an
// "up" for the view. The mouse turns it about its own axes (so loops work and
// there is no world up to get stuck on); the camera looks along it, and the
// sim's autopilot turns the ship's nose after it. Axes as in flight.js:
// forward = -Z, up = +Y, right = +X.
import { Quaternion, Vector3 } from 'three';

const DEG = Math.PI / 180;
const AXIS_X = new Vector3(1, 0, 0);
const AXIS_Y = new Vector3(0, 1, 0);
const AXIS_Z = new Vector3(0, 0, 1);
const _q = new Quaternion();
const _f = new Vector3();
const _u = new Vector3();
const _sky = new Vector3();
const _axis = new Vector3();
const LEVEL_SKIP = Math.sin(5 * DEG); // looking within 5° of straight up or down, there is no horizon to level to

export function createAimFrame() {
  const quaternion = new Quaternion();
  return {
    quaternion,
    forward: (out) => out.set(0, 0, -1).applyQuaternion(quaternion),
    up: (out) => out.set(0, 1, 0).applyQuaternion(quaternion),
    /** Yaw right and pitch up by these angles, about the frame's own axes. */
    rotate(yaw, pitch) {
      quaternion.multiply(_q.setFromAxisAngle(AXIS_Y, -yaw));
      quaternion.multiply(_q.setFromAxisAngle(AXIS_X, pitch));
      quaternion.normalize();
    },
    /** Mouse movement in pixels: right yaws right, down pitches down (up with invertY). */
    turn(dx, dy, degPerPx, invertY) {
      this.rotate(dx * degPerPx * DEG, (invertY ? dy : -dy) * degPerPx * DEG);
    },
    /** Roll about the aim direction; positive rolls right. */
    roll(radians) {
      quaternion.multiply(_q.setFromAxisAngle(AXIS_Z, -radians)).normalize();
    },
    /**
     * Roll about the aim direction so the frame's up turns toward `up` (the sky's), at most `rate` rad/s: in a
     * planet's atmosphere the view keeps its horizon level. Looking nearly straight up or down it does nothing.
     */
    level(up, rate, dt) {
      _f.set(0, 0, -1).applyQuaternion(quaternion);
      _sky.copy(up).addScaledVector(_f, -up.dot(_f));
      if (_sky.length() < LEVEL_SKIP) return;
      _sky.normalize();
      _u.set(0, 1, 0).applyQuaternion(quaternion);
      const angle = Math.atan2(_axis.crossVectors(_u, _sky).dot(_f), _u.dot(_sky));
      const max = rate * dt;
      this.roll(angle < -max ? -max : angle > max ? max : angle);
    },
    /** Keep the aim within `maxRad` of the ship's nose, rotating the whole frame back toward it. */
    leash(noseDir, maxRad) {
      _f.set(0, 0, -1).applyQuaternion(quaternion);
      const angle = _f.angleTo(noseDir);
      if (angle <= maxRad) return;
      _axis.crossVectors(_f, noseDir);
      if (_axis.lengthSq() < 1e-12) _axis.set(0, 1, 0).applyQuaternion(quaternion); // pointing straight away: any perpendicular will do
      quaternion.premultiply(_q.setFromAxisAngle(_axis.normalize(), angle - maxRad)).normalize();
    },
    reset(q) {
      quaternion.copy(q).normalize();
    },
  };
}
