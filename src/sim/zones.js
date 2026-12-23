// A danger zone: a sphere round a point on its carrier (a boss's event horizon, a creature's aura, a hazard) that
// hurts whoever is inside every second, more the deeper they are, as data on whoever carries it, its spec: `radius`
// (units, or with `share` a share of its carrier's radius), `dps` (damage a second at its rim), `core` (how many times
// that at its centre; it rises evenly from the rim in), `at` (its centre in the carrier's own frame). Its radius is
// its state's, so it can change while it lives. The world places it on its carrier and drains the player inside it
// (see world.js stepZones).
import { Vector3 } from 'three';
import { hullPoint } from './boss.js';

const _at = new Vector3();

/** A zone's state from its spec, sized for `carrier` (`{ radius }`, for a `share`). */
export function createZone(spec, carrier) {
  return { spec, radius: spec.share ? spec.radius * carrier.radius : spec.radius, center: new Vector3(), carrier: null };
}

/** Put a zone on its carrier: its centre the carrier's point `at`. */
export function placeZone(zone, ship) {
  hullPoint(ship, _at.fromArray(zone.spec.at), zone.center);
  zone.carrier = ship;
}

/** The zone's damage a second at `pos`: its `dps` at its rim, rising to `core` times that at its centre; 0 outside. */
export function zoneDps(zone, pos) {
  const d = zone.center.distanceTo(pos);
  if (d >= zone.radius) return 0;
  const { dps, core } = zone.spec;
  return dps * (1 + (core - 1) * (1 - d / zone.radius));
}

/** The highest damage a second of `zones` at `pos` (overlapping zones never add up), each times its carrier's `scale`. */
export function zonesDps(zones, pos, scale = null) {
  let most = 0;
  for (const z of zones) most = Math.max(most, zoneDps(z, pos) * (scale ? scale(z.carrier) : 1));
  return most;
}
