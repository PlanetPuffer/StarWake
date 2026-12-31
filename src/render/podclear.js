// When a pod off the Crescent's seats is clear of its ship, for what is drawn behind it (bloomarmy.js): how far a point is from the ship's
// hull (gen/crescentplan.js solids), and how far a line from it runs before it meets the hull. The ship is at `ship.position`, turned
// `ship.quaternion`, `scale` times its size in space.
import { Quaternion, Vector3 } from 'three';
import { CRESCENT_PLAN } from '../gen/crescentplan.js';

const BOXES = CRESCENT_PLAN.solids.map(({ center, half, turn }) => ({ at: new Vector3(...center), half, back: turn ? turn.clone().invert() : new Quaternion() }));
const _q = new Quaternion(), _p = new Vector3(), _d = new Vector3(), _a = new Vector3(), _b = new Vector3();

/** `from`, and `way` if asked, in the ship's own frame. */
function local(ship, scale, from, way) {
  _q.copy(ship.quaternion).invert();
  _p.copy(from).sub(ship.position).applyQuaternion(_q).divideScalar(scale);
  if (way) _d.copy(way).applyQuaternion(_q);
}

/** Units from `from` to the nearest of the hull. */
export function shipGap(ship, scale, from) {
  local(ship, scale, from);
  let least = Infinity;
  for (const { at, half, back } of BOXES) {
    _a.copy(_p).sub(at).applyQuaternion(back);
    least = Math.min(least, Math.hypot(Math.max(0, Math.abs(_a.x) - half[0]), Math.max(0, Math.abs(_a.y) - half[1]), Math.max(0, Math.abs(_a.z) - half[2])));
  }
  return least * scale;
}

/** Units a line from `from` along `way` (of length 1) runs before it is within `margin` of the hull; Infinity if it never is. */
export function shipMeets(ship, scale, from, way, margin) {
  local(ship, scale, from, way);
  let first = Infinity;
  for (const { at, half, back } of BOXES) {
    _a.copy(_p).sub(at).applyQuaternion(back);
    _b.copy(_d).applyQuaternion(back);
    let enters = 0, leaves = Infinity;
    for (let i = 0; i < 3 && enters <= leaves; i++) {
      const o = _a.getComponent(i), v = _b.getComponent(i), side = half[i] + margin / scale;
      if (Math.abs(v) < 1e-9) { if (Math.abs(o) > side) leaves = -1; continue; }
      const one = (-side - o) / v, two = (side - o) / v;
      enters = Math.max(enters, Math.min(one, two));
      leaves = Math.min(leaves, Math.max(one, two));
    }
    if (enters <= leaves) first = Math.min(first, enters);
  }
  return first * scale;
}
