// STAND-INS for the attackers' ground vehicles, so that the guns that shoot at the ground have something to shoot at: a
// convoy's truck with a vehicle's hull and speed, driven down one of the ways to the wall, where it stops and does
// nothing. Used by basefight.js alone; the real vehicles (the home-planet design's §4, "Vehicle") take this file's place.
import { Vector3 } from 'three';

/** Each kind's hull and speed, as the design's table has them. */
export const STAND_INS = Object.freeze({ tank: { hull: 150, speed: 9 }, siegegun: { hull: 110, speed: 7 }, flaktrack: { hull: 110, speed: 9 } });
/** Squad `n`'s three: two tanks, and a siege gun or a flak track in turn. */
export const squadOf = (n) => ['tank', 'tank', n % 2 ? 'flaktrack' : 'siegegun'];
const ABREAST = 16, SHORT = 26; // units: between two side by side; how far from the wall's line they stop

const UP = new Vector3(0, 1, 0), _to = new Vector3();

/** One made and set to drive `way` (baseplan.js WAYS), `i` of its squad: `{ ship, step(dt) }`. `make(hull, x, z, yaw)`, the world's. */
export function createStandIn(make, kind, way, i, ground) {
  const { hull, speed } = STAND_INS[kind], [[ax, az], ...rest] = way.points.slice(0, way.breach + 1), aside = (i - 1) * ABREAST;
  const long = Math.hypot(rest[0][0] - ax, rest[0][1] - az), nx = -(rest[0][1] - az) / long, nz = (rest[0][0] - ax) / long; // side by side all the way
  const at = ([x, z]) => [x + nx * aside, z + nz * aside], points = rest.map(at), [x, z] = at([ax, az]);
  const ship = make(hull, x, z, Math.atan2(x - points[0][0], z - points[0][1])), f = ship.flight, high = f.position.y - ground(x, z);
  return {
    ship,
    step(dt) {
      if (!ship.alive || points.length === 0) return;
      const [tx, tz] = points[0], left = Math.hypot(tx - f.position.x, tz - f.position.z), stop = points.length === 1 ? SHORT : 0;
      if (left <= stop + speed * dt) {
        points.shift();
        f.velocity.set(0, 0, 0);
        return;
      }
      if (ship.stun > 0) return void f.velocity.set(0, 0, 0);
      f.velocity.copy(_to.set(tx - f.position.x, 0, tz - f.position.z)).multiplyScalar(speed / left);
      f.position.addScaledVector(f.velocity, dt);
      f.position.y = ground(f.position.x, f.position.z) + high;
      f.quaternion.setFromAxisAngle(UP, Math.atan2(-f.velocity.x, -f.velocity.z));
    },
  };
}
