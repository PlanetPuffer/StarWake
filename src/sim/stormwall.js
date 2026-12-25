// A Storm Fort's walls (docs/superpowers/specs/2026-12-25-storm-fort-design.md): four rods on one line leave a bastion's
// cradles, the outermost first, swing out across the way of whoever the wall is for, brake, and open like jackknives,
// which spreads the line between them into wires. Only then does current run out along them from the fort, and it waits
// while a ship too near to turn is about to cross. A rod is a ship like any other, which any weapon breaks: it and all
// beyond it are dead. The rules only; stormfortfight.js says when and for whom, render/stormlight.js draws it.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { CRADLES, LIE, UNIT } from '../gen/warships/stormfort.js';

/** Seconds: between one rod and the next, a rod's kick clear of its cradle, its flight, its opening, and the current's run from the fort to the last rod. */
const STEP = 0.32, KICK = 0.3, FLY = 1.6, OPEN = 0.75, RUN = 0.8;
export const RODS = 4;
const DRAWN = (RODS - 1) * STEP + KICK + FLY + OPEN; // all of them stood, the wires drawn
/** When all of a wall is live, after its first rod leaves. */
export const LIVE = DRAWN + 0.2 + RUN;
/**
 * Its rods stand `apart`, their wires `tall` up and down; live, for `stands` seconds, it does `damage` to a ship that
 * crosses it, not `again` for so long. It is laid across where they will be `room` seconds after it is live, its middle no nearer
 * the fort's than `near` nor farther than `far`, and every rod `clear` of it. The current `waits` this long at most while a ship would cross within
 * `room`. A bastion's cradles take `reload` to fill again, and a wall let go falls for `fades`.
 */
export const WALL = Object.freeze({ apart: 56, tall: 55, damage: 22, again: 1.5, stands: 8, room: 1.4, near: 290, clear: 250, far: 900, waits: 2.5, reload: 20, fades: 1.6 });
const HALF = ((RODS - 1) / 2) * WALL.apart; // of its length
const TAU = 2 * Math.PI, LEAVES = 0.25; // the way round the ring its rods leave (radians)
const ORDER = [1, 3, 2, 0]; // a bastion's cradles, its innermost rod's first

const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _q = new Quaternion(), _m = new Matrix4();
const BESIDE = 30;  // a ship that would cross this far past its edge may yet drift into it
const AHEAD = 19;   // a folded rod's masts lie forward: it is hit about a middle this far on
const UP = Object.freeze(new Vector3(0, 1, 0)), O = Object.freeze(new Vector3());
const ease = (a, b, t) => { const u = Math.min(1, Math.max(0, (t - a) / (b - a))); return u * u * (3 - 2 * u); };

/** Where the rod of cradle `c` lies on `ship`, into `out`: its middle `p`, the way out of the hull `n`, and the way it leaves `ahead`. */
function berth(ship, c, out) {
  const { p, n, ahead } = CRADLES[c], { position, quaternion } = ship.flight;
  out.n.fromArray(n).applyQuaternion(quaternion);
  out.ahead.fromArray(ahead).applyQuaternion(quaternion);
  out.p.fromArray(p).applyQuaternion(quaternion).addScaledVector(out.n, LIE).sub(out.ahead).multiplyScalar(UNIT).add(position);
  return out;
}

/**
 * A wall of `ship`'s across the way of `who`, who will be at `at` going `heading` once it has been live for `room`; or null
 * with no way to lay it: too far off, going nowhere level, or every bastion's cradles empty. Its rods are still to be made.
 */
export function layWall(ship, at, heading, who) {
  const face = heading.clone().setY(0);
  if (face.lengthSq() < 1e-6) return null;
  const along = face.normalize().clone().cross(UP), mid = at.clone().sub(ship.flight.position), flat = Math.hypot(mid.x, mid.z), { cradles } = ship.ai;
  if (flat < WALL.near) {
    const k = WALL.near / Math.max(1, flat);
    mid.set(mid.x * k, mid.y, mid.z * k);
  }
  if (mid.dot(along) < 0) along.negate(); // out from the fort: rod 0 is the one nearest it
  const past = Math.abs(mid.x * face.x + mid.z * face.z), inner = mid.dot(along) - HALF; // how far off its line passes the fort's middle, and how far along that rod 0 is
  if (past < WALL.clear) mid.addScaledVector(along, Math.max(0, inner > 0 ? Math.sqrt(WALL.clear ** 2 - past ** 2) - inner : 0));
  if (mid.length() > WALL.far) return null;
  _b.copy(mid).applyQuaternion(_q.copy(ship.flight.quaternion).invert());
  const round = Math.atan2(-_b.x, -_b.z) - LEAVES;
  let third = -1, least = Infinity; // the bastion behind it, the way its rods leave
  cradles.forEach((empty, k) => {
    const off = (((round - (k * TAU) / 3) % TAU) + TAU) % TAU;
    if (empty <= 0 && off < least) [third, least] = [k, off];
  });
  if (third < 0) return null;
  cradles[third] = WALL.reload;
  mid.add(ship.flight.position);
  const from = ORDER.map((n) => third * RODS + n), berths = from.map((c) => berth(ship, c, { p: new Vector3(), n: new Vector3(), ahead: new Vector3() }));
  return {
    who, t: 0, held: 0, face, cradles: from, berths,
    places: ORDER.map((_, n) => mid.clone().addScaledVector(along, n * WALL.apart - HALF).addScaledVector(UP, (n % 2) * 6)),
    rods: [], lost: Infinity, dead: ORDER.map(() => null), // its first broken rod, and when each went dead
    end: LIVE + WALL.stands, met: new Map(), // when it last hurt each ship, by id
  };
}

export const newPose = () => ({ gone: false, p: new Vector3(), ahead: new Vector3(), open: 0, burn: 0, brake: 0 });
const _pose = newPose();

/** The curve from rod `n` of `w`'s cradle, kicked `up` clear of it, to its place, that it comes into the way the wall looks: the place `v` (0 to 1) of the way, into `out`. */
function wayAt({ berths, places, face }, n, up, v, out) {
  const from = berths[n], to = places[n], long = from.p.distanceTo(to), k = 1 - v;
  _a.copy(from.p).addScaledVector(from.n, up);
  _b.copy(from.ahead).addScaledVector(from.n, 0.35).setLength(long * 0.42).add(_a);
  return out.copy(_a).multiplyScalar(k * k * k).addScaledVector(_b, 3 * k * k * v).addScaledVector(_b.copy(to).addScaledVector(face, -long * 0.38), 3 * k * v * v).addScaledVector(to, v * v * v);
}

/** How rod `n` of wall `w` stands at the wall's `t`, into `out`: `gone` from its cradle, `p` its middle, `ahead` its nose, `open` 0 (folded along its way) to 1, `burn` and `brake` its motors'. */
export function rodPose(w, n, t, out) {
  const since = t - (RODS - 1 - n) * STEP, go = since - KICK, up = 20 * ease(-0.02, KICK, since);
  const s = Math.min(1, Math.max(0, go / FLY)), u = 1 - (1 - s ** 1.9) ** 2.5, v = Math.min(1, u + 0.01);
  wayAt(w, n, up, v, out.ahead).sub(wayAt(w, n, up, v - 0.02, _c)).normalize();
  wayAt(w, n, up, u, out.p);
  out.gone = since > 0;
  out.open = ease(FLY - 0.15, FLY + OPEN - 0.15, go);
  out.burn = go > 0 ? 1 - ease(0.55, 0.72, s) : 0;
  out.brake = s < 1 ? ease(0.66, 0.78, s) : 1 - ease(FLY, FLY + 0.25, go);
  return out;
}

/** Whether rod `n` of wall `w` has left its cradle. */
export const rodGone = (w, n) => w.t > (RODS - 1 - n) * STEP;

/** How far the current of a wall has come at its `t`: 0 to 1 down the cable from the fort, then as much again for each span between two rods. */
export const currentAt = (t) => Math.max(0, ((t - (LIVE - RUN)) / RUN) * RODS);

/** Whether a ship would cross wall `w` too soon to turn away. */
function crowded(w, each) {
  const middle = _a.copy(w.places[1]).lerp(w.places[2], 0.5), along = _c.copy(w.places[RODS - 1]).sub(w.places[0]).setY(0).normalize();
  let near = false;
  each((o) => {
    const { position, velocity } = o.flight, off = _b.copy(position).sub(middle), t = -off.dot(w.face) / velocity.dot(w.face);
    if (!(t > 0 && t < WALL.room)) return;
    off.addScaledVector(velocity, t); // where it would cross
    near ||= Math.abs(off.dot(along)) < HALF + BESIDE && Math.abs(off.y) < WALL.tall + BESIDE;
  });
  return near;
}

/** Wall `w` goes dead: at its end, as its fort's ring spins up, or with its first rod. */
export const letGo = (w) => { w.end = Math.min(w.end, w.t); };
/** Whether wall `w` has fallen. */
export const wallOver = (w) => w.t > w.end + WALL.fades;

/** Wall `w` of `ship`'s a step on: its rods on their way, then what crosses it. `io`: as stormfortfight.js stepStorm's, with `addRod(ship, at)` and `dropRod(rod)`. */
export function stepWall(ship, w, dt, io) {
  const unlit = currentAt(w.t) === 0;
  if (unlit && w.t < w.end && w.held < WALL.waits && currentAt(w.t + dt) > 0 && crowded(w, io.each)) w.held += dt;
  else w.t += dt;
  if (unlit && w.t < w.end && currentAt(w.t) > 0) io.emit('lit', w.places[0].clone(), w.who);
  for (let n = 0; n < RODS; n++) stepRod(ship, w, n, dt, io);
  if (w.lost === 0) letGo(w);
  if (w.t >= w.end) return;
  for (let n = 1; n < Math.min(RODS, w.lost) && currentAt(w.t) >= n + 1; n++) crossed(ship, w, n, dt, io);
}

/** Its rod `n` a step on: aboard, it is a piece of the fort and turns with it; away, it goes to its place; broken, or past a broken one, it is dead. */
function stepRod(ship, w, n, dt, { addRod, dropRod, emit }) {
  if (!rodGone(w, n)) {
    berth(ship, w.cradles[n], w.berths[n]);
    if (w.dead[n] === null && (n >= w.lost || w.t >= w.end)) w.dead[n] = w.t; // it stays in its cradle
    return;
  }
  if (w.dead[n] !== null) return;
  const rod = (w.rods[n] ??= addRod(ship, w.berths[n].p)), f = rod.flight;
  if (!rod.alive) {
    w.lost = Math.min(w.lost, n);
    emit('rod', f.position.clone());
  }
  if (n >= w.lost || w.t >= w.end) {
    w.dead[n] = w.t;
    if (rod.alive) dropRod(rod);
    return;
  }
  const { p, ahead, open } = rodPose(w, n, w.t, _pose);
  p.addScaledVector(ahead, AHEAD * (1 - open));
  f.velocity.copy(p).sub(f.position).divideScalar(dt);
  f.position.copy(p);
  if (open < 0.5) f.quaternion.setFromUnitVectors(UP, ahead); // folded, its long way lies along its way
  else f.quaternion.setFromRotationMatrix(_m.lookAt(O, w.face, UP));
}

/** What went through the live wires between rods `n - 1` and `n` of `w` this step. */
function crossed(ship, w, n, dt, { damage, each, emit, radius }) {
  const a = w.places[n - 1], b = w.places[n];
  each((o) => {
    if (w.t - (w.met.get(o.id) ?? -Infinity) < WALL.again) return;
    const f = o.flight, r = radius(o), off = _a.copy(f.position).sub(a), out = off.dot(w.face), was = out - f.velocity.dot(w.face) * dt;
    if (Math.min(out, was) > r || Math.max(out, was) < -r || Math.abs(off.y) > WALL.tall) return;
    const u = off.dot(_b.copy(b).sub(a)) / _b.lengthSq();
    if (u < 0 || u > 1) return;
    w.met.set(o.id, w.t);
    emit('zap', f.position.clone(), o);
    const from = w.face.clone().multiplyScalar(was > 0 ? -1 : 1);
    f.velocity.multiplyScalar(0.5); // before the hurt
    damage(o, WALL.damage, f.position.clone(), from, ship);
  });
}
