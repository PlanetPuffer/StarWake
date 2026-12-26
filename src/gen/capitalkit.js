// What the navies' capital ships' plans are made with (capitalplan.js, bastionplan.js).
import { Matrix4, Quaternion, Vector3 } from 'three';
import { ROLE_RADIUS } from './shipplan.js';

/** A hangar slot: a player ship lands in it comfortably. */
export const BAY = Object.freeze({ long: 40, tall: 36, deep: 32 });
/** A point-defence mount's base radius: the biggest turret's that stands on one. */
export const PD_SIZE = ROLE_RADIUS.pdturret[1];

/**
 * A point-defence turret cannot depress within this of the hull it stands on (the capital raid design, §2): low on the
 * hull is the blind side. The cosine of the widest angle off its normal it fires at (see boss.js createMount).
 */
export const DEAD_CONE = 15 * (Math.PI / 180);
export const PD_CONE = Math.sin(DEAD_CONE);

/** A box solid (see sim/solids.js), `part` what it is of the ship. */
export const box = (part, center, half, turn = null) => ({ type: 'box', part, center, half, turn });

/** The turn that takes a solid's (or a fitting's) own y to `y` and its own z to `z` (null if it is none). */
export function basis(y, z) {
  const u = new Vector3(...y), a = new Vector3(...z);
  const q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(u, a), u, a));
  return Math.abs(q.w) > 1 - 1e-12 ? null : q;
}

/** `o` and all in it, never to change. */
export const freeze = (o) => {
  if (o && typeof o === 'object' && !(o instanceof Quaternion)) {
    Object.values(o).forEach(freeze);
    Object.freeze(o);
  }
  return o;
};
