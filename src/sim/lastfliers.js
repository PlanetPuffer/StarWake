import { Vector3 } from 'three';
import { forwardOf } from './flight.js';

/**
 * The end of an attack on your base, asked by both its fights (basefight.js, basespace.js): with none of its force left it is won once nobody of theirs flies any more. Those left fight on for
 * `leaves` s, then turn and fly off, each gone once it is `off` units from you; one that has not got away `gone` s after that is gone as soon as you look elsewhere.
 */
export const LAST = Object.freeze({ leaves: 45, gone: 20, off: 1500 });
const OUT = Object.freeze({ far: 9000, up: 900 }), SEEN = 0.35; // the point they fly for, from you; and the cosine of how far off your nose you still see one
const _to = new Vector3(), _nose = new Vector3();

/** Whether your base's tower falls were you gone now: `over`, how the attack has ended, if it has; `told`, whether only fliers are left; `share`, of the tower's hull. */
export const lostIfLeft = (over, told, share) => over === null && !told && share < 0.5;

/** How long only fliers are left, and whether you were told: what the record of an attack fought in two places keeps. */
export const lastBegins = () => ({ t: 0, told: false });

/** `ships(out)` puts those of theirs that fly in `out`; `waiting()`: how many more are on their way after you; `leave(e)` takes one away, and `unhand(e)` has it let go of whoever it has hold of; `state`: as it was left; `ground`: whether there was a force on the ground. */
export function createLastFliers({ sim, emit, ships, leave, unhand, waiting = () => 0, state = lastBegins(), ground = false }) {
  const left = [];
  /** `e` breaks off, whatever it was at. */
  function turnsAway(e, away) {
    unhand(e);
    Object.assign(e, { leaves: true, raid: null, raids: null, keeps: null, escort: null });
    away.y = 0;
    if (away.lengthSq() < 1) away.set(0, 0, 1);
    e.bound = away.normalize().multiplyScalar(OUT.far).add(sim.player.flight.position);
    e.bound.y += OUT.up;
  }
  const last = {
    state: { ...state },
    /** How many of them fly, with nothing else left: 0 until then. */
    up: 0,
    /** None of the force is left: `dt` more of it. Returns whether nobody flies any more. */
    step(dt) {
      const { state: s } = last, { position, quaternion } = sim.player.flight;
      left.length = 0;
      ships(left);
      last.up = left.length + waiting();
      if (last.up === 0) return true;
      if (!s.told) emit({ type: 'lastFliers', ground });
      s.told = true;
      s.t += dt;
      if (s.t < LAST.leaves) return false;
      for (const e of left) {
        const off = _to.copy(e.flight.position).sub(position).length();
        if (off > LAST.off || (s.t >= LAST.leaves + LAST.gone && _to.dot(forwardOf(quaternion, _nose)) < SEEN * off)) leave(e);
        else if (!e.leaves) turnsAway(e, _to.clone());
      }
      return false;
    },
  };
  return last;
}
