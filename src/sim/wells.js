// A gravity well: a pull toward a point that any carrier (a boss, an elite, a creature, a hazard) holds by data, its
// spec. The pull is the spec's `strength` (u/s²) anywhere within `core` of its centre, falling evenly to nothing at
// `reach`; a `swirl` share of it runs round the carrier's up axis on top (by the right hand), so it whirls as it pulls.
// Unguided shots feel it `bend` times as hard as ships (0: shots fly straight). Its centre is `at` in the carrier's own
// frame, or the name of a point on its plan (an intake's `'maw'`). A `pulse` (null: steady, at full strength) rests at
// `rest` of its strength, then each `period` rises to all of it over `rise` (the tell), holds it for `hold` and falls
// back over `fall`; a carrier with phases may give each its own period, which only ever lengthens or shortens a rest (a
// surge under way runs its course, and one never starts part way up). A suction intake is a well with more fields: a
// `cone` (radians off its carrier's nose, -Z) it pulls within, nothing pulling outside it (left out: all round); a
// `drift` (u/s) it drags rocks, wreck hulks and drops in at, at its full strength (as its pull falls off, so does its
// drag; left out: none); a `bite`, how near its centre what it drags in is chewed up, or taken into its carrier's
// hoard if a drop; a `most`, the largest rock or hulk radius it drags (left out: any); and a `hold`, how many drops its
// carrier's hoard holds (left out: any number; the well's own, not its pulse's `hold`) (see world.js stepIntakes).
// The world places each well on its carrier, runs its pulse and pulls by it (see world.js stepWells).
import { Vector3 } from 'three';
import { hullPoint } from './boss.js';
import { forwardOf, upOf } from './flight.js';
import { leadTarget } from './ai.js';

export const LEAD_STEP = 1 / 60; // bentLead flies a shot in steps this long (the world's)…
const LEAD_PASSES = 10;         // …correcting its aim by its miss at most this many times…
const LEAD_NEAR = 0.5;          // …stopping once it comes this near

const _in = new Vector3();
const _round = new Vector3();
const _one = new Vector3();
const _toCentre = new Vector3(); // wellDrag's
const _p = new Vector3();
const _v = new Vector3();
const _q = new Vector3();
const _to = new Vector3();
const _miss = new Vector3();
const _rel = new Vector3();
const _g = new Vector3();
const _was = new Vector3();
const _seg = new Vector3();
const smooth = (t) => t * t * (3 - 2 * t);

/** How long a pulse's surge lasts: its rise, hold and fall. */
const surgeOf = (pulse) => pulse.rise + pulse.hold + pulse.fall;

/**
 * A well's state from its spec, carried by a ship of plan `plan`: its centre in the carrier's frame (`at`: its spec's,
 * or the plan's point its spec names), where it is (see placeWell), and its pulse's level and `clock`, the seconds
 * since its last rise began. It starts at the start of a rest, so its first surge comes a rest after it does.
 */
export function createWell(spec, plan = null) {
  const at = typeof spec.at === 'string' ? plan[spec.at] : spec.at;
  return {
    spec, at, clock: spec.pulse ? surgeOf(spec.pulse) : 0, level: spec.pulse ? spec.pulse.rest : 1,
    center: new Vector3(), axis: new Vector3(0, 1, 0), front: new Vector3(0, 0, -1), carrier: null,
  };
}

/** The share (rest to 1) of its strength a pulse pulls `clock` seconds after its rise began: up, held, down, rested. */
export function pulseLevel(pulse, clock) {
  const { rest, rise, hold, fall } = pulse;
  let share = 0;
  if (clock < rise) share = smooth(clock / rise);
  else if (clock < rise + hold) share = 1;
  else if (clock < rise + hold + fall) share = 1 - (clock - rise - hold) / fall;
  return rest + (1 - rest) * share;
}

/** How far a well is through a surge: 0 at rest (or steady), 1 at its peak. */
export function surgeShare(well) {
  const pulse = well.spec.pulse;
  return pulse && pulse.rest < 1 ? (well.level - pulse.rest) / (1 - pulse.rest) : 0;
}

/**
 * Run a well's pulse `dt` on, a rise beginning every `period` (its spec's unless its carrier's phase gives one), or
 * as soon as its surge has run when that is longer. A period shortened under a rest already past it starts the rise
 * now. Returns true on the step its rise begins (a surge's tell starts).
 */
export function stepWell(well, dt, period = well.spec.pulse?.period) {
  const pulse = well.spec.pulse;
  if (!pulse) return false;
  const cycle = Math.max(period, surgeOf(pulse)), before = well.clock, after = before + dt;
  const rises = after >= cycle;
  if (rises) well.clock = before >= cycle ? 0 : after - cycle;
  else well.clock = after;
  well.level = pulseLevel(pulse, well.clock);
  return rises;
}

/** Put a well on its carrier: its centre the carrier's point `at`, its axis the carrier's up, its front its nose. */
export function placeWell(well, ship) {
  hullPoint(ship, _one.fromArray(well.at), well.center);
  upOf(ship.flight.quaternion, well.axis);
  forwardOf(ship.flight.quaternion, well.front);
  well.carrier = ship;
}

/**
 * The well's pull at `pos` (u/s², times `scale`), into `out`: inward by its shape and level, its swirl round its axis;
 * none outside its cone, if it has one.
 */
export function wellPull(well, pos, out, scale = 1) {
  const { strength, core, reach, swirl, cone } = well.spec;
  _in.copy(well.center).sub(pos);
  const d = _in.length();
  if (d < 1e-6 || d >= reach) return out.set(0, 0, 0);
  if (cone !== undefined && -_in.dot(well.front) < d * Math.cos(cone)) return out.set(0, 0, 0); // behind its mouth
  const a = strength * well.level * scale * (d <= core ? 1 : (reach - d) / (reach - core));
  _in.divideScalar(d);
  out.copy(_in).multiplyScalar(a);
  if (swirl) out.addScaledVector(_round.crossVectors(_in, well.axis), a * swirl);
  return out;
}

/**
 * How fast an intake (a well with a `drift`) drags a rock or a hulk at `pos` toward its centre (u/s): its drift, as
 * much of it as the share of its strength it pulls toward its centre with there (its swirl drags nothing; none outside
 * its cone or reach, or with no drift).
 */
export function wellDrag(well, pos) {
  const { drift = 0, strength } = well.spec;
  if (!drift) return 0;
  const d = _toCentre.copy(well.center).sub(pos).length();
  return d < 1e-6 ? 0 : (drift * wellPull(well, pos, _g).dot(_toCentre)) / (strength * d);
}

/**
 * The pull of `wells` at `pos` together, into `out`: a ship's, or with `shot` an unguided shot's (each well's times its
 * `bend`). A well whose carrier is `except` is skipped (a carrier is never pulled by its own, nor its shots bent).
 */
export function pullOfWells(wells, pos, out, shot = false, except = null) {
  out.set(0, 0, 0);
  for (const w of wells) {
    if (w.carrier === except && except !== null) continue;
    const scale = shot ? w.spec.bend : 1;
    if (scale) out.add(wellPull(w, pos, _one, scale));
  }
  return out;
}

/**
 * Where to aim an unguided shot so it meets a target through the wells' bend (into `out`): the shot leaves `from` at
 * `speed` along the aim plus its shooter's velocity `carry`, lives `life`, and a well whose carrier is `except` doesn't
 * bend it; the target is at `at` moving at `atVel`. From the straight lead, the shot is flown as the world flies one
 * (bent, then moved, a LEAD_STEP at a time) to where it comes nearest the target, and the aim moved by its miss there,
 * until it misses by under LEAD_NEAR (at most LEAD_PASSES times). With no well to bend it, or a life too short to fly
 * a step, the straight lead; null when even that has no solution.
 */
export function bentLead(wells, { from, carry, speed, life, except = null }, at, atVel, out) {
  if (!leadTarget(from, at, _rel.copy(atVel).sub(carry), speed, out)) return null;
  if (life < LEAD_STEP || !wells.some((w) => w.spec.bend && w.carrier !== except)) return out;
  for (let pass = 0; pass < LEAD_PASSES; pass++) {
    _p.copy(from);
    _v.copy(out).sub(from).normalize().multiplyScalar(speed).add(carry);
    let best = Infinity;
    for (let t = LEAD_STEP; t <= life + 1e-9; t += LEAD_STEP) {
      _v.addScaledVector(pullOfWells(wells, _p, _g, true, except), LEAD_STEP);
      _was.copy(_p);
      _p.addScaledVector(_v, LEAD_STEP);
      _q.copy(at).addScaledVector(atVel, t);
      _seg.copy(_p).sub(_was); // its nearest along this step's travel, as a hit is found on it
      const k = Math.min(1, Math.max(0, _to.copy(_q).sub(_was).dot(_seg) / Math.max(_seg.lengthSq(), 1e-12)));
      const d = _q.distanceTo(_seg.multiplyScalar(k).add(_was));
      if (d > best) break; // past its nearest
      best = d;
      _miss.copy(_q).sub(_seg);
    }
    out.add(_miss);
    if (best < LEAD_NEAR) break;
  }
  return out;
}
