// The small guns of a destroyer as they fire (the destroyers' design, §5; figures and ports: destroyer.js): each of its own clock at the nearest foe it bears
// on, out of a port flush in the hull, never through it.
import { Quaternion, Vector3 } from 'three';
import { leadTarget } from './ai.js';
import { BOXES, PORTS, SMALL, bears } from './destroyer.js';

const LOOK = 0.1; // s: how long a gun that is due and has nobody waits before it looks again
const _turn = new Quaternion(), _local = new Vector3(), _from = new Vector3(), _dir = new Vector3();

/** One ship's four, each `left` seconds from its next shot: they do not fire as one. */
export const createSmallGuns = () => ({ left: [0, 1, 2, 3].map((i) => (i * SMALL.every) / 4) });

/** `ship`'s guns over `dt`. `foes(ship)`: whom its fire is for, asked only as a gun is due; `fire(ship, from, dir)` sends a bolt. One it cannot see is no mark, nor a part of a great ship (§7). Nothing is made but the bolts. */
export function stepSmallGuns(ship, foes, dt, fire, navy = 'hegemony') {
  const { left } = ship.small, f = ship.flight;
  let marks = null;
  for (let i = 0; i < left.length; i++) {
    if ((left[i] -= dt) > 0) continue;
    left[i] = LOOK;
    if (!marks) { marks = foes(ship); _turn.copy(f.quaternion).invert(); }
    const port = PORTS[navy][i];
    let mark = null, near = SMALL.range;
    for (const o of marks) {
      if (o.alive === false || o.hidden || o.unseen || o.mount) continue;
      const d = reach(f, o.flight, port, navy);
      if (d < near) { mark = o.flight; near = d; }
    }
    if (!mark) continue;
    _from.fromArray(port).applyQuaternion(f.quaternion).add(f.position);
    leadTarget(_from, mark.position, mark.velocity, SMALL.speed, _dir);
    fire(ship, _from, _dir.sub(_from).normalize());
    left[i] = SMALL.every;
  }
}
/** How far `mark` is from `f`, or Infinity where the gun at `port` does not bear on it. */
function reach(f, mark, port, navy) {
  const d = mark.position.distanceTo(f.position);
  return d < SMALL.range && bears(BOXES[navy], port, _local.copy(mark.position).sub(f.position).applyQuaternion(_turn)) ? d : Infinity;
}
