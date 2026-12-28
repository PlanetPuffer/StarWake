// The Starwake you fight changes its guns (sim/starwakefight.js), as its hull shows it: the old pair slides back into it, its
// mounts stand bare, and the new ones slide out in their own colour, their light dying as they are ready to fire.
import * as THREE from 'three';
import { CHANGE } from '../sim/starwakefight.js';
import { muzzleColor } from './effects.js';

const IN = 0.3, OUT = 0.6; // seconds the old pair takes to go in, and the new to come out
const LIGHT = 7;           // how wide the light at a mount is as they come (the hull is some 20 long)
const smooth = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const _at = new THREE.Vector3(), _glow = new THREE.Color();

/** `entry` (actors.js), the Starwake, at sim time `now`; `ev` its change just begun or done. */
export function armsChange(entry, ev, now) {
  entry.arms = ev.type === 'starwakeBare' ? { bare: now, out: Infinity, color: null } : { bare: -Infinity, out: now, color: new THREE.Color(muzzleColor('player', ev.main)) };
}

/** Its guns as the change under way has them, `now`: `{ stowed, glow }`, each 0 to 1. */
export function armsAt({ bare, out }, now) {
  if (now < out) return { stowed: smooth((now - bare) / IN), glow: 0 };
  return { stowed: 1 - smooth((now - out) / OUT), glow: 1 - smooth((now - out) / CHANGE.fresh) };
}

/** Each frame while `entry.arms`: its hull told, and a light at each mount. */
export function showArms(entry, now, effects) {
  const { mesh, arms, ship } = entry, { stowed, glow } = armsAt(arms, now);
  mesh.userData.setArms?.(stowed, arms.color ? _glow.copy(arms.color).multiplyScalar(2.5 * glow) : null);
  if (glow > 0 && !ship.hidden) for (const g of ship.plan.guns) effects.mountLight(_at.fromArray(g).applyQuaternion(mesh.quaternion).add(mesh.position), arms.color, LIGHT * glow);
  if (now > arms.out + CHANGE.fresh) entry.arms = null;
}
