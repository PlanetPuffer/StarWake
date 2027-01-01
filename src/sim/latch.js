// Latching: one ship riding a spot on another's hull, whoever the host is (you, a wingman, a rival raider). The leech
// and the rider latch so (see the world's stepCreatures), each counting only its own kind on a host. A latched ship carries
// `latch: { host, offset }` (null when free): `offset` is its spot in the host's own frame, on the host's upper rear
// hull, scaled to the host's size. The world pins it there each step and flings it off on release. Draws only on the
// rng it is given.
import { Vector3 } from 'three';

const _out = new Vector3();

/** `ship` latches onto `host`, at a spot on its upper rear hull drawn from `rng`. */
export function attach(ship, host, rng) {
  const offset = new Vector3(rng.range(-0.4, 0.4), 0.55, rng.range(0.15, 0.6)).multiplyScalar(host.radius);
  ship.latch = { host, offset };
}

/** The live ships of `ships` latched onto `host`, only those of `role` if one is given. */
export const ridersOn = (ships, host, role = null) => ships.filter((e) => e.alive && e.latch?.host === host && (!role || e.role === role));

/** The hosts the live latched ships of `ships` ride, only those of `role` if one is given. */
export function hostsOf(ships, role = null) {
  const hosts = new Set();
  for (const e of ships) if (e.latch && e.alive && (!role || e.role === role)) hosts.add(e.latch.host);
  return hosts;
}

/** A latched `ship` rides its spot on its host: placed there, turned and moving as its host. */
export function pinLatched(ship) {
  const { host, offset } = ship.latch, h = host.flight, f = ship.flight;
  f.position.copy(offset).applyQuaternion(h.quaternion).add(h.position);
  f.quaternion.copy(h.quaternion);
  f.velocity.copy(h.velocity);
}

/**
 * A latched `ship` comes off its host: put `gap` clear of the host's hull (past both radii) straight out from its
 * spot, and flung that way at `speed` on top of the host's own velocity. It is free (`latch` null).
 */
export function detach(ship, gap, speed) {
  const { host, offset } = ship.latch, h = host.flight;
  const out = _out.copy(offset).applyQuaternion(h.quaternion).normalize();
  ship.flight.position.copy(h.position).addScaledVector(out, host.radius + ship.radius + gap);
  ship.flight.velocity.copy(h.velocity).addScaledVector(out, speed);
  ship.latch = null;
}
