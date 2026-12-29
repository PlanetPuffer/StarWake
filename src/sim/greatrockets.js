// What is a great rocket's own (the ground war's design, section 7b): the pair as they stand on their rails, which a shot meets apart from the hull under them, and what each kind of
// vehicle on the heavy hull does with a hit on it (`struckHull`, asked by the world's hurt). How they rise and leave is vehicles.js, how they fly ordnance.js. Pure.
import { Vector3 } from 'three';
import { RAILS, railAt } from '../gen/shipkit/rails.js';
import { ATTACKERS } from '../gen/shipkit/vehicles.js';

const NEAR = 1.6;  // a shot that passes this much further than either rocket stands from the line between the two meets them, at Cairn's size
const FAR = 90;    // …and it is followed so far past where it met the hull's sphere
const _tail = new Vector3(), _nose = new Vector3(), _way = new Vector3(), _on = new Vector3();

/** Where the two rockets of `ship` stand, `size` times Cairn's, with its rails `up` (0 to 1): the line between them from their tails, into `a`, to their noses, into `b`. */
export function pairAt(ship, size, up, a, b) {
  const { foot, rails = 1 } = ATTACKERS[ship.plan.design], f = ship.flight;
  [a, b].forEach((out, i) => { const [x, y, z] = railAt((i ? RAILS.nose : -RAILS.tail) * rails, up); out.set(x, y - foot, z).multiplyScalar(size).applyQuaternion(f.quaternion).add(f.position); });
}
/** How near the way from `o` along the unit vector `d` for `far` passes to the line from `a` to `b`. */
export function passes(o, d, far, a, b) {
  let least = Infinity;
  for (let i = 0; i <= 12; i++) { // (a dozen places on a line of 20 are near enough)
    _on.lerpVectors(a, b, i / 12).sub(o);
    const t = Math.max(0, Math.min(far, _on.dot(d)));
    least = Math.min(least, _on.addScaledVector(d, -t).lengthSq());
  }
  return Math.sqrt(least);
}
/** Whether what struck `ship` at `at`, going the way of `vel` (or, for a blast, from the way `from`), meets its rockets on their rails. */
export function meetsPair(ship, size, up, at, vel, from) {
  if (!at || (!vel && !from)) return false;
  if (vel) _way.copy(vel).normalize(); else _way.copy(from).negate().normalize();
  pairAt(ship, size, up, _tail, _nose);
  return passes(at, _way, FAR, _tail, _nose) < (RAILS.aside[ATTACKERS[ship.plan.design].side] + NEAR) * size;
}
