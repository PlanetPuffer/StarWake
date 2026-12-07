// How far a hull of solids (a capital ship's, or a section of one broken up) keeps clear of the sector's big bodies:
// from its solids, not a sphere round it, to each body's `harm` (a planet's surface, a star's heat: see world.js). A
// capital is placed clear and steers clear (see capital.js); this is the floor neither it nor a section ever passes
// (see docs/superpowers/specs/2026-11-26-capital-ships-design.md "Built: clear of the bodies").
import { hullGap } from './boss.js';

/** A hull never comes nearer a body's harm than this, crawling, fighting, drifting or broken up. */
export const CAPITAL_KEEP = 60;

const _probe = { hull: null, flight: { position: null, quaternion: null } };

/** The bodies of `bodies` a hull `hull` at `position` may come within `within` of (past their harm), into `out`. */
export function bodiesNear(hull, position, bodies, within, out) {
  out.length = 0;
  for (const b of bodies) if (b.pos.distanceTo(position) - hull.reach - b.harm < within) out.push(b);
  return out;
}

/** How far hull `hull` at `position`, turned `quaternion`, keeps clear of body `b`'s harm (negative: into it). */
export function bodyGap(hull, position, quaternion, b) {
  _probe.hull = hull;
  _probe.flight.position = position;
  _probe.flight.quaternion = quaternion;
  return hullGap(_probe, b.pos) - b.harm;
}

/** The least of `bodyGap` over `bodies` (Infinity with none); a body its reach keeps farther than that is not measured. */
export function bodyClearance(hull, position, quaternion, bodies) {
  let gap = Infinity;
  for (const b of bodies) {
    if (b.pos.distanceTo(position) - hull.reach - b.harm >= gap) continue;
    gap = Math.min(gap, bodyGap(hull, position, quaternion, b));
  }
  return gap;
}

/**
 * `ship` (with a hull) has just moved from `position` and turned from `quaternion`, `before` clear of `bodies`: a step
 * that leaves it nearer a body's harm than CAPITAL_KEEP, and nearer than it was, is not taken. It stays where it was,
 * its way stopped, and keeps its new turn only if the turn alone brings it no nearer.
 */
export function holdClear(ship, position, quaternion, before, bodies) {
  if (!bodies.length) return;
  const f = ship.flight;
  const after = bodyClearance(ship.hull, f.position, f.quaternion, bodies);
  if (after >= CAPITAL_KEEP || after >= before) return;
  f.position.copy(position);
  f.velocity.set(0, 0, 0);
  if (bodyClearance(ship.hull, f.position, f.quaternion, bodies) < Math.min(before, CAPITAL_KEEP)) f.quaternion.copy(quaternion);
}
