// PROTOTYPE for measuring only (the cruisers design): the numbers of a fleet battle's cruisers and their way.
import { Vector3 } from 'three';
import { forwardOf } from './flight.js';
export const CRUISERS_ON = 1;       // 0: none (the baseline)
export const PD_ON = 1;
export const SHOT_ON = 1; // each side's job
export const LAMP_HULL = 125;
export const BREECH_HULL = 525;
export const RAM_HULL = 260;
export const TWIN_HULL = 45; // hull at multiplier 1
export const LAMP_EVERY = 3;
export const LAMP_REACH = 600;
export const SHOT_EVERY = 20;
export const SHOT_CHARGE = 6;
export const SHOT_DAMAGE = 30;
export const SHOT_SPOIL = 0.25; // of the breech's hull, hurt while it charges
export const CRUISER_SPEED = 2.2;
export const CRUISER_TURN = (3 * Math.PI) / 180; // times a capital's; radians a second
export const STATION = { vigil: [220, 200, 280], bombard: [150, -260, 300] }; // toward the foe, along the capital's way, over it
const _t = new Vector3(), _f = new Vector3(), _s = new Vector3();
export function stationOf(cap, foe, design, out) {
  _t.copy(foe.flight.position).sub(cap.flight.position).normalize();
  forwardOf(cap.flight.quaternion, _f);
  _f.addScaledVector(_t, -_f.dot(_t)).normalize();
  _s.crossVectors(_t, _f).normalize();
  if (_s.y < 0) _s.negate();
  const [a, b, c] = STATION[design];
  return out.copy(cap.flight.position).addScaledVector(_t, a).addScaledVector(_f, b).addScaledVector(_s, c);
}
export const HUNT_KIND = 2; // which ships go for a cruiser first: 0 none, 1 raiders, 2 raiders and breakers
export const HUNTED = { raid: HUNT_KIND >= 1, break: HUNT_KIND >= 2 };
