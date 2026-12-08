// Turning a velocity toward a point at a bounded rate: shared by the ordnance pool's missiles and blades and the bolt
// pool's Needle darts. Pure; nothing is allocated.
import { Vector3 } from 'three';

const _want = new Vector3();
const _dir = new Vector3();
const _axis = new Vector3();

/**
 * Turn `vel` (a thing at `from`) toward the point `at` by at most `maxTurn` radians, and set it to `speed` along the
 * new heading. Nothing changes when `at` is `from`. Dead behind, any axis square to the heading serves.
 */
export function turnToward(vel, from, at, maxTurn, speed) {
  _want.copy(at).sub(from);
  if (_want.lengthSq() < 1e-9) return vel;
  _want.normalize();
  _dir.copy(vel).normalize();
  const angle = _dir.angleTo(_want);
  if (angle <= maxTurn) _dir.copy(_want);
  else {
    _axis.crossVectors(_dir, _want);
    if (_axis.lengthSq() < 1e-12) {
      _axis.set(_dir.y, -_dir.x, 0);
      if (_axis.lengthSq() < 1e-12) _axis.set(0, _dir.z, -_dir.y);
    }
    _dir.applyAxisAngle(_axis.normalize(), maxTurn);
  }
  return vel.copy(_dir).multiplyScalar(speed);
}

/** The angle (radians) between heading `vel` and the line from `from` to `at`; 0 when `at` is `from`. */
export function offHeading(vel, from, at) {
  _want.copy(at).sub(from);
  return _want.lengthSq() < 1e-9 ? 0 : vel.angleTo(_want);
}
