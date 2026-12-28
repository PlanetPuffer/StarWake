// What is an arc gun's own (the ground war's design, section 7b): whom its stroke jumps on to, and its coils, which stand open on its mount's back. When it fires is vehicles.js. Pure.
import { Vector3 } from 'three';

const _fwd = new Vector3(), _in = new Vector3();
const UP = new Vector3(0, 1, 0);
const BEHIND = 0.5; // a shot goes the way the mount faces to within 60 degrees: it comes from behind

/** Whether what struck `ship` going the way of `vel` (or, for a blast, from the way `from`) came at its mount's back. */
export function atCoils(ship, vel, from) {
  if (vel) _in.copy(vel); else if (from) _in.copy(from).negate(); else return false;
  _fwd.set(0, 0, -1).applyAxisAngle(UP, ship.pivots[0].yaw).applyQuaternion(ship.flight.quaternion);
  return _in.dot(_fwd) > BEHIND * _in.length();
}

/** Those of `foes` a stroke that hit `first` jumps on to, into `out`: the nearest `n` within `reach` of it that `may(e)` be. */
export function jumpsTo(first, foes, n, reach, may, out) {
  out.length = 0;
  for (let k = 0; k < n; k++) {
    let best = null, least = reach;
    for (const e of foes) {
      if (e === first || !e.alive || out.includes(e)) continue;
      const d = e.flight.position.distanceTo(first.flight.position);
      if (d <= least && may(e)) [best, least] = [e, d];
    }
    if (!best) break;
    out.push(best);
  }
  return out;
}
