// Gun mounts that turn (see docs/superpowers/specs/2026-11-25-aimed-guns-design.md). A plan's `pivots` each carry
// some of its guns: `{ at, up, face, guns, yaw, pitch, rate, kick, lit, stow }`, where `at` is the mount's centre in the
// ship's frame, `up` the axis it yaws about and `face` the way its barrels point at rest (defaults +Y and -Z),
// `guns` which of the plan's guns it carries (their points planned at rest), `yaw` its limits about `up` ([min, max]
// radians, or null all the way round) and `pitch` above and below its rest plane, `rate` how fast each turns
// (radians a second), `trunnion` how far ahead of its yaw axis its barrels hinge up and down (0 if not given), `kick` how
// far its barrels slide back as it fires (out, below 0: a hatch), `lit` whether its glow is its own and `stow` the pitch
// it starts at (level if not given). One may ride another (`on`, that one's place in the list, itself on the ship): it goes
// round with its yaw. A ship with pivots carries `pivots`, one `{ yaw, pitch, fired }` each
// (`fired`: the sim time of its last shot). Its frame is the ship's, turned to its rest frame, then by its yaw about its
// up and its pitch about its right. Pure: nothing here draws random numbers.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { forwardOf } from './flight.js';
import { hypot2 } from './hypot.js';

export const ON_AIM = (3 * Math.PI) / 180; // a mounted gun fires only with its barrel this near its aim

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0);
const rests = new WeakMap();
const _q = new Quaternion(), _r = new Quaternion(), _t = new Quaternion(), _f = new Quaternion(), _o = new Quaternion(), _c = new Quaternion(), _v = new Vector3(), _w = new Vector3(), _b = new Vector3();

/** A pivot's rest frame in its ship's: its face turned to -Z and its up to +Y (cached per pivot). */
export function restOf(spec) {
  let q = rests.get(spec);
  if (!q) {
    const face = new Vector3().fromArray(spec.face ?? [0, 0, -1]).normalize(), up = new Vector3().fromArray(spec.up ?? [0, 1, 0]).normalize();
    q = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(face, up), up, face.negate()));
    rests.set(spec, q);
  }
  return q;
}

const within = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v), clamp = (v, limits) => within(v, limits[0], limits[1]);

/** A ship's pivots as they start: facing ahead at their stow pitch inside their limits, never fired. */
export const createPivots = (plan) => (plan.pivots ?? []).map((spec) => ({ yaw: 0, pitch: clamp(spec.stow ?? 0, spec.pitch), fired: -Infinity }));

/** The pivot carrying gun `g` of `plan`, or -1. */
export function pivotOf(plan, g) {
  const pivots = plan.pivots;
  if (!pivots) return -1;
  for (let k = 0; k < pivots.length; k++) if (pivots[k].guns.includes(g)) return k;
  return -1;
}

/** Pivot `k`'s turn from its rest frame (into `out`): its yaw about its up, then its pitch about its right. */
const turnOf = (ship, k, out) => out.setFromAxisAngle(Y, ship.pivots[k].yaw).multiply(_r.setFromAxisAngle(X, ship.pivots[k].pitch));

/** How far what pivot `k` rides has gone round (into `out`): none, for one on the ship itself. */
function carriedBy(ship, k, out) {
  const { on } = ship.plan.pivots[k];
  return on === undefined ? out.identity() : out.copy(restOf(ship.plan.pivots[on])).multiply(_r.setFromAxisAngle(Y, ship.pivots[on].yaw)).multiply(_c.copy(restOf(ship.plan.pivots[on])).invert());
}
/** Point `p` of the ship's frame, on pivot `k`'s mount, gone round with what that rides, in place. */
function carry(ship, k, p) {
  const { on } = ship.plan.pivots[k];
  if (on === undefined) return p;
  _w.fromArray(ship.plan.pivots[on].at);
  return p.sub(_w).applyQuaternion(carriedBy(ship, k, _o)).add(_w);
}

/** Pivot `k`'s frame at rest in the world (into `out`), gone round with what it rides. */
function seatOf(ship, k, out) {
  const spec = ship.plan.pivots[k];
  out.copy(ship.flight.quaternion);
  return (spec.on === undefined ? out : out.multiply(carriedBy(ship, k, _o))).multiply(restOf(spec));
}

/**
 * Gun `g`'s muzzle in its ship's frame (into `out`): its planned point (on a wing that swings, as far from there to its
 * `swept` point as the wing is folded: see swing.js), turned with its pivot about its centre if it has one.
 */
export function gunLocal(ship, g, out) {
  const plan = ship.plan;
  out.fromArray(plan.guns[g]);
  if (ship.wings) out.lerp(_w.fromArray(plan.swept[g]), 1 - ship.wings.t);
  const k = pivotOf(plan, g);
  if (k >= 0) {
    const spec = plan.pivots[k], rest = restOf(spec);
    const { yaw, pitch } = ship.pivots[k], ahead = spec.trunnion ?? 0;
    _w.fromArray(spec.at);
    out.sub(_w).applyQuaternion(_q.copy(rest).invert());
    out.z += ahead;
    out.applyAxisAngle(X, pitch);
    out.z -= ahead;
    out.applyAxisAngle(Y, yaw).applyQuaternion(rest).add(_w);
    carry(ship, k, out);
  }
  return out;
}

/** Gun `g`'s muzzle in the world (into `out`): gunLocal placed by its ship's flight. */
export const gunPoint = (ship, g, out) => gunLocal(ship, g, out).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);

const _gun = new Vector3();
/** The middle of `ship`'s guns, in world space, written to `out`: where a gun on its centre line fires from. */
export function gunCentre(ship, out) {
  out.set(0, 0, 0);
  const n = ship.plan.guns.length;
  for (let g = 0; g < n; g++) out.add(gunPoint(ship, g, _gun));
  return out.divideScalar(n);
}

/** Pivot `k`'s centre (its `at`) in the world (into `out`): where it aims from. */
export const pivotPoint = (ship, k, out) => carry(ship, k, out.fromArray(ship.plan.pivots[k].at)).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);

/** Pivot `k`'s barrel direction in the world (into `out`). */
export const barrel = (ship, k, out) => barrelFrom(seatOf(ship, k, _f), ship, k, out);
/** The same, from its frame at rest, `seat` (turned in place). */
const barrelFrom = (seat, ship, k, out) => forwardOf(seat.multiply(turnOf(ship, k, _t)), out);

const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)); // into [-pi, pi]

/**
 * Pivot `k`'s yaw and pitch for world direction `want`, inside its limits (into `out` as [yaw, pitch]): along its up
 * there is no heading to turn to, so its yaw holds. `seat`: its frame at rest (see seatOf).
 */
function anglesFor(ship, k, want, out, seat = seatOf(ship, k, _f)) {
  const spec = ship.plan.pivots[k], p = ship.pivots[k];
  const l = _v.copy(want).applyQuaternion(_q.copy(seat).invert());
  const flat = hypot2(l.x, l.z);
  const yaw = flat < 1e-6 ? p.yaw : Math.atan2(-l.x, -l.z);
  out[0] = spec.yaw ? clamp(yaw, spec.yaw) : yaw;
  out[1] = clamp(Math.atan2(l.y, flat), spec.pitch);
  return out;
}

const _angles = [0, 0];

/** The angle between the barrels of a mount at `yaw`, `pitch` and at `yaw2`, `pitch2`. */
function between(yaw, pitch, yaw2, pitch2) {
  const dot = Math.cos(pitch) * Math.cos(pitch2) * Math.cos(yaw - yaw2) + Math.sin(pitch) * Math.sin(pitch2);
  return Math.acos(dot > 1 ? 1 : dot < -1 ? -1 : dot);
}

/** Turns pivot `k` toward world direction `want` for `dt`, from its frame at rest `seat`. */
function swing(ship, k, want, dt, seat) {
  const spec = ship.plan.pivots[k], p = ship.pivots[k], aim = anglesFor(ship, k, want, _angles, seat), yaw = aim[0], pitch = aim[1];
  const dy = spec.yaw ? yaw - p.yaw : wrap(yaw - p.yaw), most = spec.rate[0] * dt;
  p.yaw = spec.yaw ? p.yaw + within(dy, -most, most) : wrap(p.yaw + within(dy, -most, most));
  const dp = pitch - p.pitch, up = spec.rate[1] * dt;
  p.pitch += within(dp, -up, up);
}

/**
 * Turn pivot `k` toward world direction `want` (a unit vector) for `dt`: each of its yaw and pitch at most its rate,
 * inside its limits, an unlimited yaw the short way round. Returns the angle left between its barrel and `want`: a
 * `want` outside its limits stays that far off, however long it turns.
 */
export function turnPivot(ship, k, want, dt) {
  const seat = seatOf(ship, k, _f);
  swing(ship, k, want, dt, seat);
  return barrelFrom(seat, ship, k, _b).angleTo(want);
}
/** The same, for one with nothing to fire at: how far off it is left is not worked out. */
export const easePivot = (ship, k, want, dt) => swing(ship, k, want, dt, seatOf(ship, k, _f));

/**
 * The angle left between pivot `k`'s barrel and the nearest aim inside its limits to world direction `want`: what it
 * can still turn toward it (0 once it has reached its limit, for a `want` past it).
 */
export function reachLeft(ship, k, want) {
  const p = ship.pivots[k];
  const aim = anglesFor(ship, k, want, _angles);
  return between(p.yaw, p.pitch, aim[0], aim[1]);
}

/** Whether pivot `k`'s limits let its barrel bear on world direction `want` closely enough to fire along it. */
export function reaches(ship, k, want) {
  const p = ship.pivots[k], { yaw, pitch } = p;
  [p.yaw, p.pitch] = anglesFor(ship, k, want, _angles);
  const off = barrel(ship, k, _b).angleTo(want);
  p.yaw = yaw;
  p.pitch = pitch;
  return off < ON_AIM;
}
