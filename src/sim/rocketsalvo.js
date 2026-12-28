// A salvo of rockets from a mount that sets itself before it fires: it lifts, sends them one after another, and lies down empty. One rule
// for the rocket carrier, which stands at a site (groundcrew.js), and the rocket rack, which drives with an army (vehicles.js). Its
// rockets fly straight down their tubes, hunting nobody: a third of them where the mount is laid, the others wide to either side of it.
import { Vector3 } from 'three';
import { FAN } from '../gen/shipkit/groundcrew.js';
import { gunPoint } from './pivots.js';

const POD = 4, TURNS = [1, 0, 2]; // four rockets a pod; the pods take turns, the middle one first
const RIGHT = new Vector3(1, 0, 0), UP = new Vector3(0, 1, 0);

/** A salvo's state: `mode` ('pack', 'set', 'fire' or 'stow'), `timer` what is still to wait, `up` how far it is set (0 packed to 1 firing), `charge` its warning, `sent` the rockets gone of it. */
export const salvoState = (timer) => ({ mode: 'pack', timer, up: 0, charge: 0, sent: 0 });
/**
 * Steps salvo `s` of `count` rockets for `dt`, once it is begun (its `mode` made 'set'): it lifts over `set` seconds, sends one `every` so often and packs up over `stow`.
 * Gives 'rocket' as one leaves, 'last' with the last, 'packed' as it has packed up, or null. Its `timer` is run down by whoever has it, and is theirs to set after the last.
 */
export function stepSalvo(s, { set, every, stow }, count, dt) {
  if (s.mode === 'stow') {
    s.up = Math.max(0, s.up - dt / stow);
    if (s.up > 0) return null;
    s.mode = 'pack';
    return 'packed';
  }
  if (s.mode === 'set') {
    s.up = Math.min(1, s.up + dt / set);
    s.charge = s.up;
    if (s.up < 1) return null;
    Object.assign(s, { mode: 'fire', timer: 0, sent: 0 });
  }
  if (s.mode !== 'fire' || s.timer > 0) return null;
  s.timer = every;
  if (++s.sent < count) return 'rocket';
  Object.assign(s, { mode: 'stow', charge: 0 });
  return 'last';
}
/** Salvo `s` is broken off: it packs up with the rockets it has left, and waits `rest` before another. */
export function breakSalvo(s, rest) {
  if (s.mode === 'set' || s.mode === 'fire') Object.assign(s, { mode: 'stow', charge: 0, timer: rest });
}

/** Where the rocket that has just gone, `sent` in all, leaves `ship` and the way it goes (a unit vector): down its own tube, a side pod's `FAN` off the middle one's. */
export function rocketOf(ship, sent, from, way) {
  const n = sent - 1, pod = TURNS[n % 3], g = pod * POD + Math.floor(n / 3), { yaw, pitch } = ship.pivots[0], a = (1 - pod) * FAN;
  gunPoint(ship, g, from);
  return way.set(-Math.sin(a), 0, -Math.cos(a)).applyAxisAngle(RIGHT, pitch).applyAxisAngle(UP, yaw).applyQuaternion(ship.flight.quaternion);
}
