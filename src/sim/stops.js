// What stops fire: a shield dome (domes.js) and a wall of light (walls.js) are two shapes of one thing. Each belongs to a side (`yours`, or theirs)
// and stops only the other's fire; each takes what stops at it as strain, bursts at `breakAt`, is down STOP_DOWN and comes back; `leak` of the
// strain goes away a second (none of a wall's). How a line meets one is its shape's: a dome is a shell round `center`, a wall has a `sheet`. Pure: the world calls these.
import { segmentSphereHit } from './collision.js';
import { meetsSheet } from './walls.js';

export const STOP_DOWN = 10; // seconds a broken one stays down

/** Where the way from `a` to `b` first meets `stop`, as a share of it, or null. What is fired under a dome of yours goes on; from inside one of theirs nothing of yours does. */
export function meets(stop, a, b) {
  if (!stop.up) return null;
  if (stop.sheet) return meetsSheet(stop.sheet, a, b);
  return stop.yours && a.distanceTo(stop.center) < stop.radius ? null : segmentSphereHit(a, b, stop.center, stop.radius);
}

/** `damage` stopping at `stop`: its strain, if it stands; true when this breaks it. */
export function strainStop(stop, damage) {
  if (!stop.up || stop.lost) return false;
  stop.strain += damage;
  if (stop.strain < stop.breakAt) return false;
  stop.up = false;
  stop.strain = 0;
  stop.down = STOP_DOWN;
  return true;
}

/** `stop` over `dt`: its strain leaks; a broken one counts down and comes back (true) once nothing holds it (`held`). */
export function recover(stop, dt, held) {
  if (stop.up) {
    stop.strain = Math.max(0, stop.strain - stop.leak * dt);
    return false;
  }
  stop.down = Math.max(0, stop.down - dt);
  if (stop.down > 0 || held) return false;
  stop.up = true;
  return true;
}
