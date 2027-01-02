import { Vector3 } from 'three';
import { forwardOf } from './flight.js';

/**
 * The end of a fight that ships of theirs may outlive, asked by both of an attack on your base (basefight.js, basespace.js) and by a battle between two armies (groundwar.js): with nothing else of it left to win it is won once nobody of theirs flies any more. Those left fight on for
 * `leaves` s, then turn and fly off, each gone once it is out of your view and `off` units from you, or a speck at `speck`; one that has not got away `gone` s after that is gone as soon as you look elsewhere.
 */
export const LAST = Object.freeze({ leaves: 45, gone: 20, off: 1500, speck: 2600 });
const OUT = Object.freeze({ far: 9000, up: 900 }), SEEN = 0.35; // the point they fly for, from you; and the cosine of how far off your nose you still see one
const _to = new Vector3(), _nose = new Vector3();

/** Whether your base's tower falls were you gone now: `over`, how the attack has ended, if it has; `told`, whether only fliers are left; `share`, of the tower's hull. */
export const lostIfLeft = (over, told, share) => over === null && !told && share < 0.5;

/** How long only fliers are left, whether you were told, and (`climb`) that the last are over the planet: what the record of an attack fought in two places keeps. */
export const lastBegins = () => ({ t: 0, told: false });

/** `ships(out)` puts those of theirs that fly in `out`; `waiting()`: how many more are on their way after you; `overPlanet()`: how many are over the planet while you are under it, and stay there; `leave(e)` takes one away, and `unhand(e)` has it let go of whoever it has hold of; `state`: as it was left; `ground`: whether there was a force on the ground. */
export function createLastFliers({ sim, emit, ships, leave, unhand, waiting = () => 0, overPlanet = () => 0, state = lastBegins(), ground = false }) {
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
    /** How many, if all of those are over the planet and you under it; else 0. */
    overPlanet: 0,
    /** None of the force is left: `dt` more of it. Returns whether nobody flies any more. */
    step(dt) {
      const { state: s } = last, { position, quaternion } = sim.player.flight;
      left.length = 0;
      ships(left);
      const here = left.length + waiting(), high = overPlanet();
      last.up = here + high;
      last.overPlanet = here > 0 ? 0 : high;
      if (last.up === 0) return true;
      if (last.overPlanet > 0 ? !s.climb : !s.told) emit({ type: 'lastFliers', ground, overPlanet: last.overPlanet });
      s.told = true;
      if (last.overPlanet > 0) s.climb = true;
      s.t += dt;
      if (s.t < LAST.leaves) return false;
      for (const e of left) {
        const off = _to.copy(e.flight.position).sub(position).length();
        const seen = _to.dot(forwardOf(quaternion, _nose)) >= SEEN * off;
        if (off > LAST.speck || (!seen && (off > LAST.off || s.t >= LAST.leaves + LAST.gone))) leave(e);
        else if (!e.leaves) turnsAway(e, _to.clone());
      }
      return false;
    },
  };
  return last;
}
