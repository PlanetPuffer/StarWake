// The Storm Fort's fight (docs/superpowers/specs/2026-12-25-storm-fort-design.md): how it holds its ground, turning. What
// any ship flies by is ai.js's, which hands it in (its HELM): that file imports this one.
import { Vector3 } from 'three';
import { phaseOf } from './boss.js';

export const TURN = 0.05;  // it turns this fast about its upright axis (radians a second): a whole turn in two minutes
const DRIFT = 12;          // farther off than its phase's range it drifts after you this fast (u/s)

/** Its mind as it arrives. */
export const createStormfort = () => ({ drift: new Vector3() });

/** Its controls this step: turning always, and drifting level after you while you are out of its range. */
export function stormfort(ship, sim, dt, { HOLD, ROLE_STATS, target }) {
  const f = ship.flight, { drift } = ship.ai;
  drift.copy(target(sim).position).sub(f.position);
  const off = drift.length();
  drift.setY(0);
  if (off > phaseOf(ship).range && drift.lengthSq() > 1) drift.setLength(DRIFT);
  else drift.set(0, 0, 0);
  return { ...HOLD, yaw: TURN / ROLE_STATS.stormfort.flight.yawRate, drift };
}
