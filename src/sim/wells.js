// A gravity well: a pull toward a point that a carrier holds by data, its spec, as a suction intake. The pull is the
// spec's `strength` (u/s²) anywhere within `core` of its centre, falling evenly to nothing at `reach`, and only within a
// `cone` (radians off its carrier's nose, -Z). Its centre is `at`, the name of a point on its carrier's plan (an intake's
// `'maw'`), or a point in its frame. It drags rocks, wreck hulks and drops in at `drift` (u/s), at its full strength (as
// its pull falls off, so does its drag); `bite` is how near its centre what it drags in is chewed up, or taken into its
// carrier's hoard if a drop; `most` the largest rock or hulk radius it drags (left out: any); and `hold` how many drops
// its carrier's hoard holds (left out: any number) (see world.js stepIntakes). The world places each well on its carrier
// and pulls by it (see world.js stepWells).
import { Vector3 } from 'three';
import { hullPoint } from './boss.js';
import { forwardOf } from './flight.js';

const _in = new Vector3();
const _one = new Vector3();
const _toCentre = new Vector3(); // wellDrag's
const _g = new Vector3();

/** A well's state from its spec, carried by a ship of plan `plan`: its centre in the carrier's frame (`at`) and where it is (see placeWell). */
export function createWell(spec, plan = null) {
  const at = typeof spec.at === 'string' ? plan[spec.at] : spec.at;
  return { spec, at, center: new Vector3(), front: new Vector3(0, 0, -1), carrier: null };
}

/** Put a well on its carrier: its centre the carrier's point `at`, its front its nose. */
export function placeWell(well, ship) {
  hullPoint(ship, _one.fromArray(well.at), well.center);
  forwardOf(ship.flight.quaternion, well.front);
  well.carrier = ship;
}

/** The well's pull at `pos` (u/s²), into `out`: inward by its shape; none outside its cone. */
export function wellPull(well, pos, out) {
  const { strength, core, reach, cone } = well.spec;
  _in.copy(well.center).sub(pos);
  const d = _in.length();
  if (d < 1e-6 || d >= reach) return out.set(0, 0, 0);
  if (cone !== undefined && -_in.dot(well.front) < d * Math.cos(cone)) return out.set(0, 0, 0); // behind its mouth
  return out.copy(_in).multiplyScalar((strength * (d <= core ? 1 : (reach - d) / (reach - core))) / d);
}

/** How fast an intake drags a rock or a hulk at `pos` toward its centre (u/s): its drift, as much of it as the share of its strength it pulls with there. */
export function wellDrag(well, pos) {
  const { drift = 0, strength } = well.spec;
  if (!drift) return 0;
  const d = _toCentre.copy(well.center).sub(pos).length();
  return d < 1e-6 ? 0 : (drift * wellPull(well, pos, _g).dot(_toCentre)) / (strength * d);
}

/** The pull of `wells` at `pos` together, into `out`. A well whose carrier is `except` is skipped (a carrier is never pulled by its own). */
export function pullOfWells(wells, pos, out, except = null) {
  out.set(0, 0, 0);
  for (const w of wells) {
    if (w.carrier === except && except !== null) continue;
    out.add(wellPull(w, pos, _one));
  }
  return out;
}
