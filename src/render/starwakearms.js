// What the Starwake you fight shows on its hull (sim/starwakefight.js). It changes its guns: the old pair slides back into it, its
// mounts stand bare, and the new ones slide out in their own colour, their light dying as they are ready to fire. Its running
// lights: one at its nose, so you know which way it looks. And the sign of its dash: light runs out along its wings as their plates lift.
import * as THREE from 'three';
import { CHANGE } from '../sim/starwakefight.js';
import { muzzleColor } from './effects.js';
import { kitScale } from './kitbuild.js';

const IN = 0.3, OUT = 0.6; // seconds the old pair takes to go in, and the new to come out
const LIGHT = 13;          // how wide the light at a mount is as they come (the hull is some 20 long)
const NOSE = new THREE.Vector3(0, 0, -6.9), LAMP = new THREE.Color(1.5, 1.05, 0.55), LAMP_WIDE = 2.4, RESTS = 0.45, GIVES = 0.12, DIMS = 2.5; // (places on it: the kit's units; RESTS: its share once it has stopped, when its hull too gives off no more than GIVES of its paint, DIMS s on: so near, under a sun, it would be a white glare)
const SIGN = new THREE.Color(2.5, 1.65, 0.7), ROW = 6, INNER = 1.4, TIP = 7.4, BACK = 2.6, SIGN_WIDE = 3.8, DAZZLES = 90; // its dash's sign: so many lights a wing, from the spine to the tip; nearer than DAZZLES they shrink, so that you see the ship that comes
const SEAT = new THREE.Vector3(0, 0.95, -2.9), SEAT_WIDE = 1.9; // the light in its open canopy, at the end
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const _at = new THREE.Vector3(), _glow = new THREE.Color();

/** `entry` (actors.js), the Starwake, at sim time `now`; `ev` its change just begun or done. */
export function armsChange(entry, ev, now) {
  entry.arms = ev.type === 'starwakeBare' ? { bare: now, out: Infinity, color: null } : { bare: -Infinity, out: now, color: new THREE.Color(muzzleColor('player', ev.main)) };
}

/** Its guns as the change under way has them, `now`: how far in they are and how bright, each 0 to 1. */
export const stowedAt = ({ bare, out }, now) => (now < out ? smooth((now - bare) / IN) : 1 - smooth((now - out) / OUT));
export const glowAt = ({ out }, now) => (now < out ? 0 : 1 - smooth((now - out) / CHANGE.fresh));

/** While `entry.arms`: its hull told, and a light at each mount. */
function showArms(entry, now, effects) {
  const { mesh, arms, ship } = entry, glow = glowAt(arms, now);
  mesh.userData.setArms?.(stowedAt(arms, now), arms.color ? _glow.copy(arms.color).multiplyScalar(4 * glow) : null);
  if (glow > 0 && !ship.hidden) for (const g of ship.plan.guns) effects.mountLight(_at.fromArray(g).applyQuaternion(mesh.quaternion).add(mesh.position), arms.color, LIGHT * glow);
  if (now > arms.out + CHANGE.fresh) entry.arms = null;
}

const _row = new THREE.Vector3();
/** Place `p` (the kit's units) on it, in the world. */
const on = (mesh, scale, p) => _at.copy(p).multiplyScalar(scale).applyQuaternion(mesh.quaternion).add(mesh.position);

/** Each frame of the duel, `entry` the Starwake and `you` your ship as it is drawn: its guns, its lamp, its dash's sign. */
export function showStar(entry, you, now, effects) {
  const { mesh, ship } = entry, scale = kitScale(ship.plan);
  if (entry.arms) showArms(entry, now, effects);
  if (ship.hidden) return;
  if (ship.stopped) mesh.userData.setFill?.(ship.palette.fill + (GIVES - ship.palette.fill) * smooth((now - (entry.rests ??= now)) / DIMS));
  if (ship.hatch) effects.mountLight(on(mesh, scale, SEAT), SIGN, SEAT_WIDE * ship.hatch);
  if (!ship.dim || ship.stopped) effects.mountLight(on(mesh, scale, NOSE), LAMP, LAMP_WIDE * (ship.stopped ? RESTS : 1));
  const wide = SIGN_WIDE * Math.min(1, mesh.position.distanceTo(you) / DAZZLES);
  for (let k = 0; k < ROW; k++) {
    const share = Math.min(1, ship.lifts * ROW - k);
    if (share <= 0) break;
    const x = INNER + ((TIP - INNER) * k) / (ROW - 1);
    for (let side = -1; side <= 1; side += 2) effects.mountLight(on(mesh, scale, _row.set(side * x, 0.5, 0.5 + (BACK * k) / ROW)), SIGN, wide * share);
  }
}
