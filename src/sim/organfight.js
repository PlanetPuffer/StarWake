// The Organ's fight (docs/superpowers/specs/2026-12-25-organ-design.md): how it holds its ground with its bank of horns on
// you, and comes after you when you leave it. What it throws is still to be built. What any ship flies and aims by is
// ai.js's, which hands it in (its HELM): that file imports this one.
import { Vector3 } from 'three';
import { phaseOf } from './boss.js';

/** Farther off than its phase's range it comes after you at `near`; farther than `far`, at `faster` times your ship's own cruising top speed, so no ship that is not boosting leaves it behind. */
export const COMES = Object.freeze({ near: 12, far: 900, faster: 1.1 });

export const createOrgan = () => ({ drift: new Vector3() });

const _way = new Vector3(), _go = new Vector3();
/** Its controls this step: its face brought round to you, always, and its place kept while you are in its range. */
export function organ(ship, sim, dt, { HOLD, ROLE_STATS, slide, target, uprightHelm }) {
  const params = ROLE_STATS.organ.flight;
  _way.copy(target(sim).position).sub(ship.flight.position);
  const off = _way.length();
  if (off < 1) return HOLD;
  _go.copy(_way).setLength(off > COMES.far ? COMES.faster * sim.player.params.maxSpeed : off > phaseOf(ship).range ? COMES.near : 0);
  const turn = uprightHelm(ship, sim, _way.divideScalar(off), params, 0);
  return { ...HOLD, ...slide(ship, sim, _go, params), ...turn };
}
