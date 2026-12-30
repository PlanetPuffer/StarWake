// The course of a great ship among the great pieces of a dead fleet (the prison barge in the rogues' space: docs/superpowers/specs/2026-12-29-prison-barge-design.md).
// In open space it flies legs round the player wherever they are (course.js). Here nine places in ten at the wrecks' own level would not hold a
// hull a kilometre long, and no wreck breaks. So it goes from berth to berth: places where it can come round, whichever way it
// lies, over the wrecks, under them and between, each reached by a straight way that is clear for the whole of it. Of those it can
// reach it takes the one that suits a leg past the player best: near their level, by their side, not over them. Once under way between two berths it does
// not turn till it is at one, so that nothing of it ever swings into a wreck; one in its way there it waits for.
// Its spec's `among`: `{ long, wide, over, under, berth, comes }`, how far it reaches from its middle, half its beam, how far it stands over and hangs under its middle, how far off a
// piece it passes, and how much more room than its own length it asks to come round in. Everything here is worked out from where things are: nothing is drawn.
import { Vector3 } from 'three';
import { forwardOf } from './flight.js';
import { BERTH, CORNER, REST, pace, passes, sideOfLeg, toward } from './course.js';

/** How far over and under the arena's middle there are berths, and how far apart on the level. */
export const LEVELS = Object.freeze([0, -150, 150, -300, 300, -450, 450, -600, 600, -750, 750, -900, 900]);
const APART = 150;
const PIECES = 90;  // a way is looked at each so far on
const LEAST = 500;  // it would go this far at least before it comes round again…
const BESIDE = 600; // …and pass them no farther off than this
const PARKED = 35, BOW = 0.8, STOPS = 200, WAITS = 5; // one who goes slower than this before its bow (from this share of its length off its middle, to so far past it) it waits for so long, then comes on slowly: nobody holds it where it is
/** What a berth costs: for a whole reach too near them or too far, for 300 off their level (less under them: more of its guns see up than down), for a way over them, for one too far off or too short, for showing the same side again, and for coming all the way round. */
const COSTS = Object.freeze({ reach: 8, over: 1, under: 0.75, crowds: 12, far: 3, short: 2, side: 0.4, round: 0.6 });

/** Whether something `r` round (dx, dy, dz) off the middle of a level ship of `among`'s height, `wide` to every side of it, is clear of it by its berth. */
const off = ({ over, under, berth }, wide, dx, dy, dz, r) => Math.hypot(Math.max(0, Math.hypot(dx, dz) - wide), Math.max(0, dy > 0 ? dy - over : -dy - under)) >= r + berth;
/** Whether a level ship of `among`'s size, `wide` to every side of its middle (x, y, z), is clear of all that stands of the great pieces of `sim` and of the rogues' hauler. */
export function clearOfPieces({ greatPieces, gangs }, among, wide, x, y, z) {
  const hauler = gangs?.bulk;
  if (hauler?.alive && !off(among, wide, hauler.flight.position.x - x, hauler.flight.position.y - y, hauler.flight.position.z - z, hauler.radius)) return false;
  for (const { pos, reach, spheres } of greatPieces) {
    if (off(among, wide, pos.x - x, pos.y - y, pos.z - z, reach)) continue;
    for (const s of spheres) if (!off(among, wide, s.pos.x - x, s.pos.y - y, s.pos.z - z, s.radius)) return false;
  }
  return true;
}

const laid = new WeakMap(); // by the pieces of a sector
/** Every berth of `sim`'s sector for a ship of `among`'s size: `[Vector3]`, none of it past the arena's edge. */
export function berthsOf(sim, among) {
  const had = laid.get(sim.greatPieces);
  if (had) return had;
  const out = [], most = sim.plan.arena - among.long, wide = among.long + among.comes;
  for (const y of LEVELS) for (let x = -most; x <= most; x += APART) for (let z = -most; z <= most; z += APART) {
    if (Math.hypot(x, y, z) > most || !clearOfPieces(sim, among, wide, x, y, z)) continue;
    const at = new Vector3(x, y, z);
    if (sim.bodies.every((b) => at.distanceTo(b.pos) - b.clear > wide)) out.push(at);
  }
  laid.set(sim.greatPieces, out);
  return out;
}

const _to = new Vector3();
/** Whether the straight way from `from` to `to`, climbing as it does, is clear for the whole of `ship`. */
function wayClear(sim, among, ship, from, to) {
  const long = from.distanceTo(to), n = Math.max(1, Math.ceil((long + ship.radius) / PIECES));
  for (let i = n; i >= 0; i--) { // its bow is so far ahead of its middle
    const share = (i / n) * (1 + ship.radius / Math.max(1, long));
    _to.set(from.x + (to.x - from.x) * share, from.y + (to.y - from.y) * Math.min(1, share), from.z + (to.z - from.z) * share);
    if (!clearOfPieces(sim, among, among.wide, _to.x, _to.y, _to.z)) return false;
  }
  return true;
}

const STEEPEST = Math.tan((15 * Math.PI) / 180); // as course.js toward climbs
const _nose = new Vector3(), _way = new Vector3(), _back = new Vector3(), _p = new Vector3();
/** The berth to go to next, or null with none in reach. */
function next(course, ship, mark, spec, sim) {
  const f = ship.flight, from = f.position, { among } = spec, clear = spec.wide + BERTH, C = COSTS;
  forwardOf(f.quaternion, _nose);
  const ranked = [];
  for (const at of berthsOf(sim, among)) {
    const flat = Math.hypot(at.x - from.x, at.z - from.z), up = at.y - mark.y;
    if (flat < 2 * CORNER || Math.abs(at.y - from.y) > STEEPEST * (flat - CORNER)) continue;
    const by = passes(from, at, mark), away = at.distanceTo(mark);
    _way.copy(at).sub(from).setY(0).normalize();
    const side = sideOfLeg(_way, _back.copy(from).sub(mark));
    ranked.push({ at, side, cost: (C.reach * Math.abs(away - spec.reach)) / spec.reach + ((up > 0 ? C.over : C.under) * Math.abs(up)) / 300 + (C.crowds * Math.max(0, clear - by)) / clear
      + (C.far * Math.max(0, by - BESIDE)) / BESIDE + (C.short * Math.max(0, LEAST - flat)) / LEAST + (side === course.shown ? C.side : 0) + (C.round * _nose.angleTo(_way)) / Math.PI });
  }
  ranked.sort((a, b) => a.cost - b.cost);
  return ranked.find(({ at }) => clearOfPieces(sim, among, among.long + among.comes, at.x, at.y, at.z) && wayClear(sim, among, ship, from, at)) ?? null;
}

/**
 * `ship`'s course a step on round the player at `mark`, as course.js stepCourse's: sets `dir`, the way to steer, and `speed`. A new leg begins as the last is flown out, and,
 * where it has room to come round, once the player has gone `moved` from where it found them or come into its way, as the boss's phase or its `spec` changes, and as its point is missed.
 */
export function stepAmong(course, ship, mark, going, spec, params, sim, dt) {
  const { position: at, quaternion } = ship.flight;
  course.age += dt;
  let left = toward(at, course.to, course.dir);
  const crossed = passes(at, _p.copy(at).addScaledVector(course.dir, left), mark) < spec.wide + BERTH && _back.copy(mark).sub(at).dot(course.dir) > 0;
  const missed = left < (2 * spec.turn) / params.yawRate && forwardOf(quaternion, _nose).dot(course.dir) < 0;
  const done = course.spec !== spec || left < CORNER, stale = missed || crossed || course.phase !== ship.phase || course.from.distanceTo(mark) > spec.moved;
  if ((done || stale) && course.age > (course.legs === 0 || (done && !course.waits) ? 0 : REST)) {
    course.age = 0;
    const to = done || clearOfPieces(sim, spec.among, ship.radius, at.x, at.y, at.z) ? next(course, ship, mark, spec, sim) : null;
    course.waits = to === null && done;
    if (to) {
      Object.assign(course, { shown: to.side, spec, phase: ship.phase, slow: true });
      course.to.copy(to.at);
      course.from.copy(mark);
      course.legs++;
      left = toward(at, course.to, course.dir);
    }
  }
  pace(course, spec, at, forwardOf(quaternion, _nose), mark, left);
  const ahead = _back.copy(mark).sub(at).dot(course.dir), parked = crossed && going.length() < PARKED && ahead > BOW * ship.radius && ahead < ship.radius + STOPS;
  course.waited = parked ? (course.waited ?? 0) + dt : 0;
  if (course.waits || (parked && course.waited < WAITS)) course.speed = 0;
  else if (parked) course.speed = Math.min(course.speed, spec.slow);
}
