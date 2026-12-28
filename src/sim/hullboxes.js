// How a long vehicle of a battle lies on the ground: whether it has room to turn, and the boxes it is met by (the ground war's design, section 7d): those of its hull stand still in it (shipkit/breakers.js, lances.js `fields`), the last is its gun's, which is laid here as that is
// drawn: a siege gun's barrel and a pair of great rockets lift about their hinge, an arc gun's horns go round with its house. Pure.
import { Quaternion, Vector3 } from 'three';
import { ease } from '../gen/shipkit/vehicleparts.js';
import { solidSpread, solidBounds } from './solids.js';

const RIGHT = new Vector3(1, 0, 0), UP = new Vector3(0, 1, 0), _hinge = new Vector3(), _turn = new Quaternion();

/** How far `ship`'s gun is turned from how it is drawn lying ahead, about its own axis (radians): `lifts` [at rest, standing, from and till which share of its setting out], or with its mount. */
const angleOf = (ship, { lifts }) => (lifts ? lifts[0] + (lifts[1] - lifts[0]) * ease(ship.ai.out, lifts[2], lifts[3]) : ship.pivots[0].yaw);

/** How far apart two hulls on the ground are, each `{ x, z, yaw, long, wide }` (its half length and width), below 0 one in the other. */
export function apart(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  let gap = -Infinity;
  for (let i = 0; i < 4; i++) {
    const yaw = (i < 2 ? a.yaw : b.yaw) + (i % 2) * (Math.PI / 2), x = Math.sin(yaw), z = Math.cos(yaw), of = (o) => { const s = Math.sin(o.yaw), c = Math.cos(o.yaw); return o.long * Math.abs(s * x + c * z) + o.wide * Math.abs(c * x - s * z); };
    gap = Math.max(gap, Math.abs(dx * x + dz * z) - of(a) - of(b));
  }
  return gap;
}
/** The last box of `ship`'s hull where its gun is now (`moves`: ATTACKERS'). Nothing is done while that stands as it did. */
export function layGun(ship, moves) {
  const { hull, plan } = ship, solid = hull.solids.at(-1), angle = angleOf(ship, moves), gun = (ship.gunBox ??= { rest: solid.center.clone(), angle: 0 });
  if (gun.angle === angle) return;
  gun.angle = angle;
  const { at, trunnion } = plan.pivots[0];
  if (moves.lifts) _hinge.set(0, at[1], at[2] - trunnion); else _hinge.fromArray(at);
  _turn.setFromAxisAngle(moves.lifts ? RIGHT : UP, angle);
  solid.center.copy(gun.rest).sub(_hinge).applyQuaternion(_turn).add(_hinge);
  (solid.inv ??= new Quaternion()).copy(_turn).invert();
  solid.turn = (gun.turn ??= new Quaternion()).copy(_turn);
  hull.min.set(Infinity, Infinity, Infinity);
  hull.max.set(-Infinity, -Infinity, -Infinity);
  hull.reach = 0;
  for (const s of hull.solids) { solidBounds(s, hull.min, hull.max); hull.reach = Math.max(hull.reach, s.center.length() + s.extent); }
  hull.spread = solidSpread(solid);
  hull.clusters = null; // (they are made anew when next asked for)
}
