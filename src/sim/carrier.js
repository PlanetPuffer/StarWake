// The carrier mothership's geometry and phases, and ship shapes. A ship is hit as one sphere (its bounding radius,
// scaled) unless it has a hull: a list of spheres placed in the world each step from its plan's `spheres`. A
// mounted ship (a carrier's turret or hangar bay) does not fly: each step it is pinned to its mount on the host.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { segmentSphereHit } from './collision.js';

export const CARRIER_ARMOR = 0.4;  // the hull takes this share of the damage while a hangar bay stands
export const BREACH = 0.12;        // a bay destroyed deals this share of the carrier's maximum hull to it
export const CARRIER_FIGHTERS = 6; // a carrier launches no more while this many of its fighters fly
/** Each phase from the carrier's hull fraction `at` down: seconds between a bay's launches, the turrets' fire-interval scale, and the range the carrier keeps. */
export const CARRIER_PHASES = Object.freeze([
  Object.freeze({ at: 1, launch: 9, fire: 1, range: 420 }),
  Object.freeze({ at: 0.6, launch: 6, fire: 0.7, range: 420 }),
  Object.freeze({ at: 0.3, launch: 4, fire: 0.5, range: 300 }),
]);
const SEAT = { turret: 0.35, hangar: 0.3 }; // a part sits this many of its radii out from its mount, along the mount's normal

const Y = new Vector3(0, 1, 0);
const NOSE = new Vector3(0, 0, -1);
const _m = new Matrix4();
const _v = new Vector3();

/** The phase (1–3) a carrier is in at hull fraction `fraction`. */
export function carrierPhase(fraction) {
  let phase = 1;
  CARRIER_PHASES.forEach((p, i) => { if (fraction <= p.at) phase = i + 1; });
  return phase;
}

/** A ship's hull spheres from its plan, unplaced (see placeHull); null for a ship that is one sphere. */
export const hullOf = (plan) => plan.spheres?.map(([x, y, z, radius]) => ({ local: new Vector3(x, y, z), pos: new Vector3(), radius })) ?? null;

/** Put a ship's hull spheres where its pose puts them. */
export function placeHull(ship) {
  const f = ship.flight;
  for (const s of ship.hull) s.pos.copy(s.local).applyQuaternion(f.quaternion).add(f.position);
}

/**
 * A part's mount on `host` from the plan's `{ pos, normal }`: its rest turn on the host turns a turret's top (+Y),
 * or a hangar bay's mouth (-Z), to face along the normal.
 */
export function createMount(host, { kind, pos, normal }) {
  const n = new Vector3(...normal);
  return {
    host, kind, offset: new Vector3(...pos), normal: n,
    rest: new Quaternion().setFromUnitVectors(kind === 'turret' ? Y : NOSE, n),
    up: new Vector3(), // the normal in the world, set by pin
  };
}

/** Pin a mounted ship to its host: seated on its mount, moving with the host, and (a turret with an aim) facing it. */
export function pin(part) {
  const m = part.mount, h = m.host.flight, f = part.flight;
  m.up.copy(m.normal).applyQuaternion(h.quaternion);
  f.position.copy(m.offset).applyQuaternion(h.quaternion).add(h.position).addScaledVector(m.up, part.radius * SEAT[m.kind]);
  f.velocity.copy(h.velocity);
  const aim = part.ai.aim;
  if (m.kind === 'turret' && aim && aim.lengthSq() > 0) f.quaternion.setFromRotationMatrix(_m.lookAt(f.position, _v.copy(f.position).add(aim), m.up));
  else f.quaternion.copy(h.quaternion).multiply(m.rest);
}

/**
 * Where (0–1) the segment p0 → p1 first comes within `pad` of the ship, or null. A ship with a hull is its spheres;
 * any other is its bounding radius times `scale`.
 */
export function shipHit(ship, p0, p1, pad, scale) {
  if (!ship.hull) return segmentSphereHit(p0, p1, ship.flight.position, ship.radius * scale + pad);
  let best = null;
  for (const s of ship.hull) {
    const t = segmentSphereHit(p0, p1, s.pos, s.radius + pad);
    if (t !== null && (best === null || t < best)) best = t;
  }
  return best;
}

/** How far `p` is outside the ship (negative inside): from its hull spheres, or its bounding radius times `scale`. */
export function shipGap(ship, p, scale) {
  if (!ship.hull) return ship.flight.position.distanceTo(p) - ship.radius * scale;
  let gap = Infinity;
  for (const s of ship.hull) gap = Math.min(gap, s.pos.distanceTo(p) - s.radius);
  return gap;
}
