// How far a hull of solids (a capital ship's, or a section of one broken up) keeps clear of the sector's big bodies:
// from its solids, not a sphere round it, to each body's `harm` (a planet's surface, a star's heat: see world.js). A
// capital is placed clear and steers clear (see capital.js); this is the floor neither it nor a section ever passes
// (see docs/superpowers/specs/2026-11-26-capital-ships-design.md "Built: clear of the bodies").
import { Quaternion, Vector3 } from 'three';
import { hullGap, solidContact } from './boss.js';
import { forwardOf } from './flight.js';

/** A hull never comes nearer a body's harm than this, crawling, fighting, drifting or broken up. */
export const CAPITAL_KEEP = 60;

const _moved = new Vector3();
const _turned = new Quaternion();
const _q = new Quaternion();
// the ways holdClear tries turning a hull: about its top, either way, and about its side
const TURNS = [new Vector3(0, 1, 0), new Vector3(0, -1, 0), new Vector3(1, 0, 0), new Vector3(-1, 0, 0)];
const _out = new Vector3();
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

/** As bodyGap, with the way off `b` from where the hull is nearest it into `out`. */
export function bodyWay(hull, position, quaternion, b, out) {
  _probe.hull = hull;
  _probe.flight.position = position;
  _probe.flight.quaternion = quaternion;
  let gap = Infinity;
  for (const s of hull.solids) {
    const off = solidContact(_probe, s, b.pos, _out, gap);
    if (off < gap) [gap] = [off], out.copy(_out).negate();
  }
  return gap - b.harm;
}

/**
 * The least of `bodyGap` over `bodies`, or `enough` (Infinity by default) if none comes nearer: a body its reach keeps
 * farther than the least so far (or than `enough`) is not measured.
 */
export function bodyClearance(hull, position, quaternion, bodies, enough = Infinity) {
  let gap = enough;
  for (const b of bodies) {
    if (b.pos.distanceTo(position) - hull.reach - b.harm >= gap) continue;
    gap = Math.min(gap, bodyGap(hull, position, quaternion, b));
  }
  return gap;
}

/** Whether `ship` where it now is lies `floor` or more off every one of `bodies`. */
const isClear = (ship, bodies, floor) => bodyClearance(ship.hull, ship.flight.position, ship.flight.quaternion, bodies, floor) >= floor;

/**
 * `ship` (with a hull) has just moved from `position` and turned from `quaternion`, `before` clear of `bodies`: a step
 * that leaves it nearer a body's harm than CAPITAL_KEEP, and nearer than it was, is not taken whole. In turn it tries
 * its move without the turn (under way, given a `turn`, the most it may turn this step: as far on along its old
 * heading; adrift, the same drift), then its move with a turn of that much
 * either way about its top and its side, so a long hull alongside a body swings whichever end clear rather than
 * stand; then the same without the move. The first that keeps it no nearer is taken; else it stays as it was, its way
 * stopped.
 */
export function holdClear(ship, position, quaternion, before, bodies, turn = 0) {
  if (!bodies.length) return;
  const f = ship.flight, floor = Math.min(before, CAPITAL_KEEP);
  if (isClear(ship, bodies, floor)) return;
  _turned.copy(f.quaternion);
  if (turn > 0) _moved.copy(forwardOf(quaternion, _moved)).multiplyScalar(f.position.distanceTo(position)).add(position); // under way: on along its old heading
  else _moved.copy(f.position); // adrift: the same drift
  for (const moving of [true, false]) {
    f.position.copy(moving ? _moved : position);
    f.quaternion.copy(moving ? quaternion : _turned);
    if (isClear(ship, bodies, floor)) break;
    let found = false;
    for (let i = 0; turn > 0 && i < TURNS.length && !found; i++) {
      f.quaternion.copy(quaternion).multiply(_q.setFromAxisAngle(TURNS[i], turn));
      found = isClear(ship, bodies, floor);
    }
    if (found) break;
    if (!moving) { // nothing keeps it clear: it stays as it was
      f.quaternion.copy(quaternion);
      f.velocity.set(0, 0, 0);
    }
  }
  if (f.position.equals(position)) f.velocity.set(0, 0, 0);
}
