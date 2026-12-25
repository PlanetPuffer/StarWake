// The Storm Fort's fight (docs/superpowers/specs/2026-12-25-storm-fort-design.md): how it holds its ground, turning. What
// any ship flies by is ai.js's, which hands it in (its HELM): that file imports this one.
import { Vector3 } from 'three';
import { phaseOf } from './boss.js';

export const TURN = 0.05;  // it turns this fast about its upright axis (radians a second): a whole turn in two minutes
const DRIFT = 12;          // farther off than its phase's range it drifts after you this fast (u/s)

const _way = new Vector3();

/** Its mind as it arrives. */
export const createStormfort = () => ({ drift: new Vector3() });

/** Its controls this step: turning always, and drifting level after you while you are out of its range. */
export function stormfort(ship, sim, dt, { HOLD, ROLE_STATS, slide, target }) {
  const params = ROLE_STATS.stormfort.flight;
  _way.copy(target(sim).position).sub(ship.flight.position);
  const off = _way.length();
  _way.setY(0);
  if (off > phaseOf(ship).range && _way.lengthSq() > 1) _way.setLength(DRIFT);
  else _way.set(0, 0, 0);
  return { ...HOLD, ...slide(ship, sim, _way, params), yaw: TURN / params.yawRate };
}
