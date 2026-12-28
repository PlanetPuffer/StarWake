// A capital's broadside as the ships near it meet it (see docs/superpowers/specs/2026-12-21-fleet-war-design.md §3): a
// shell from each main battery that bears (mainguns.js), each along a lane of its own, which glows for LANE_TIME before
// the first shell leaves. A lane is laid once, where its gun will be as it fires and its foe as the shell lands, and
// from then on is fixed in space: it never turns with its gun, so whoever was clear of it as it lit is clear of its
// shell. A shell passing within LANE_RADIUS of you hurts and throws you, once a broadside; it touches no other ship.
// Lanes, shells and what the view draws of both are one thing. Pure: capitalfight.js lays and fires them, the world hurts.
import { Quaternion, Vector3 } from 'three';
import { hullPoint, shipHit, toLocal } from './boss.js';
import { rightOf } from './flight.js';
import { barrelWay, layOn, mainGuns } from './mainguns.js';

export const LANE_TIME = 2;             // a lane glows this long before the first of its broadside's shells leaves (s)…
export const LANE_RADIUS = 10;          // …and a shell hurts you passing this near your middle…
export const SHELL_DAMAGE = 60;         // …by this much…
export const SHELL_THROW = 60;          // …and throws you off its lane this fast (u/s)
const SHELL_SPEED = 600;         // a shell's flight (u/s)
export const VOLLEY_STAGGER = 0.15;     // seconds between one gun's shell and the next's: a ripple down the flank
export const FLANK_GUNS = 4;            // shells from the plan's flank spots, when no main battery bears
const BEND = 0.35;                      // a shell leaves along its barrels this share of the way, then bends onto its mark
const SHIFT = 30;                       // each broadside lands this far along the hull from the last, in turn
const PIECES = 12;                      // a lane is measured in this many straight pieces

const _way = new Vector3(), _aim = new Vector3(), _at = new Vector3(), _axis = new Vector3(), _spin = new Vector3();
const _p = new Vector3(), _a = new Vector3(), _b = new Vector3();
const _turn = new Quaternion();
/** Where a capital will be: a stand-in for it, posed by `ahead`. */
const pose = () => ({ hull: null, flight: { position: new Vector3(), quaternion: new Quaternion() } });
const _gunner = pose(), _mark = pose();
const _strike = { off: new Vector3(), way: new Vector3() };

/** Remembers how fast `cap` turns (its `guns.turning`, rad/s about each axis), from how it faced a step ago. */
export function noteTurn(cap, dt) {
  const { guns, flight: { quaternion } } = cap;
  guns.facing ??= quaternion.clone();
  _turn.copy(quaternion).multiply(guns.facing.invert());
  guns.turning.set(_turn.x, _turn.y, _turn.z).multiplyScalar((2 * Math.sign(_turn.w || 1)) / dt);
  guns.facing.copy(quaternion);
}

/** `cap` as it will be `s` seconds on, holding its way and its turn, into the stand-in `out`. */
function ahead(cap, s, out) {
  const { position, quaternion, velocity } = cap.flight, rate = cap.guns.turning.length();
  out.hull = cap.hull;
  out.flight.position.copy(position).addScaledVector(velocity, s);
  out.flight.quaternion.copy(quaternion);
  if (rate > 1e-9) out.flight.quaternion.premultiply(_turn.setFromAxisAngle(_spin.copy(cap.guns.turning).divideScalar(rate), rate * s));
  return out;
}

/** The point `k` (0 to 1) of the way along `shell`'s lane, into `out`. */
export function lanePoint({ from, mid, to }, k, out) {
  return out.copy(from).multiplyScalar((1 - k) ** 2).addScaledVector(mid, 2 * k * (1 - k)).addScaledVector(to, k * k);
}

/** `shell`, on its way, is stopped `k` of the way along its lane, which ends there from now on: it lands on nothing. */
export function stopShell(shell, k) {
  lanePoint(shell, k, _p);
  shell.mid.lerpVectors(shell.from, shell.mid, k);
  shell.to.copy(_p);
  shell.travel *= k;
  shell.state = 'done';
}

/** The main batteries of `gunner` (`cap` as it will stand) that can fire at `mark` (its foe), their indices bow to stern. */
function bearing(cap, gunner, mark) {
  toLocal(gunner, mark.flight.position, _at);
  _axis.set(0, 0, -1).applyQuaternion(mark.flight.quaternion).applyQuaternion(_turn.copy(gunner.flight.quaternion).invert());
  const guns = mainGuns(cap.plan), out = [];
  guns.forEach((g, i) => { if (!cap.fallen.has(g.section) && layOn(g, _at, _axis).clear) out.push(i); });
  return out.sort((a, b) => guns[a].pivot.z - guns[b].pivot.z);
}

/** The flank of `cap` that faces `foe`: 1 starboard, -1 port. */
const flankTo = (cap, foe) => Math.sign(rightOf(cap.flight.quaternion, _way).dot(_p.copy(foe.flight.position).sub(cap.flight.position))) || 1;

/**
 * Shell `k` of `cap`'s at `foe`, from battery `gun` of its (-1: from flank spot `k`), leaving `at` seconds from now: at
 * `local` in the foe's frame, or with none at the point of its centreline abeam of the gun, `shift` along it, stopping
 * where it first meets the hull. A shell: `{ gun, from, mid, to (its lane, see lanePoint), local (where it lands, in the
 * foe's frame), at, travel (its flight, s), state ('laid', 'away', 'done'), damage (to its foe's bar) }`.
 */
function shellOf(cap, foe, { gun, k, at, shift = 0, local = null }) {
  const gunner = ahead(cap, at, _gunner), mark = ahead(foe, at + cap.flight.position.distanceTo(foe.flight.position) / SHELL_SPEED, _mark);
  const from = new Vector3(), mid = new Vector3(), to = new Vector3();
  if (gun < 0) {
    const [x, y, z] = cap.plan.guns[k % cap.plan.guns.length];
    hullPoint(gunner, from.set(flankTo(cap, foe) * x, y, z), from);
  } else {
    const g = mainGuns(cap.plan)[gun];
    toLocal(gunner, mark.flight.position, _at);
    _axis.set(0, 0, -1).applyQuaternion(mark.flight.quaternion).applyQuaternion(_turn.copy(gunner.flight.quaternion).invert());
    const lay = layOn(g, _at, _axis);
    barrelWay(g, lay.yaw, lay.elev, _way);
    hullPoint(gunner, from.copy(g.pivot).addScaledVector(_way, g.length), from);
    _way.applyQuaternion(gunner.flight.quaternion);
  }
  if (local) _aim.fromArray(local);
  else {
    const ends = foe.plan.guns, z = toLocal(mark, from, _p).z;
    _aim.set(0, ends[0][1], Math.min(ends.at(-1)[2], Math.max(ends[0][2], z)) + shift);
  }
  hullPoint(mark, _aim, to);
  if (gun < 0) mid.lerpVectors(from, to, 0.5);
  else mid.copy(from).addScaledVector(_way, BEND * from.distanceTo(to));
  if (!local) to.lerpVectors(mid, to, shipHit(mark, mid, to, 0, 1) ?? 1);
  return { gun, from, mid, to, local: toLocal(mark, to, new Vector3()), at, travel: from.distanceTo(to) / SHELL_SPEED, state: 'laid', damage: 0 };
}

/** `cap`'s guns that bear on `foe` `s` seconds on, or FLANK_GUNS flank spots (-1) with none. */
function gunsAt(cap, foe, s) {
  const guns = bearing(cap, ahead(cap, s, _gunner), ahead(foe, s, _mark));
  return guns.length ? guns : new Array(FLANK_GUNS).fill(-1);
}

/** A volley: its `shells`, at `foe`, `t` seconds after it was laid, its last step `step` long (the `last` of a fight, or not); `fired` once the first is away, `struck` once one of it has hit you. */
const volleyOf = (foe, shells, last = false) => ({ foe, shells, last, t: 0, step: 0, fired: false, struck: false });

/** `cap`'s next broadside at `foe`, laid now: its first shell leaves LANE_TIME from now, the rest VOLLEY_STAGGER apart, bow to stern. */
export function layBroadside(cap, foe) {
  const shift = ((cap.guns.volleys++ % 3) - 1) * SHIFT;
  return volleyOf(foe, gunsAt(cap, foe, LANE_TIME).map((gun, k) => shellOf(cap, foe, { gun, k, at: LANE_TIME + k * VOLLEY_STAGGER, shift })));
}

/**
 * The last shells of `cap`'s guns at its beaten foe `foe` (see finisher.js), laid now: one at each of `marks` (`{ pos (in
 * the foe's frame), at (s from now it lands, over LANE_TIME) }`), its guns in turn, faster than another if need be so that its lane
 * glows LANE_TIME first. They take nothing off a bar: what they do is the finisher's.
 */
export function layLast(cap, foe, marks) {
  const guns = gunsAt(cap, foe, LANE_TIME);
  return volleyOf(foe, marks.map(({ pos, at }, k) => {
    const shell = shellOf(cap, foe, { gun: guns[k % guns.length], k, at: LANE_TIME, local: pos });
    shell.travel = Math.min(shell.travel, at - LANE_TIME);
    shell.at = at - shell.travel;
    return shell;
  }), true);
}

/** Where a shot from `from` at `foe`, leaving `at` seconds from now, is to land: the point of its centreline `along` from its middle, into `out`; the foe as it will then be is left in `_mark`. */
export function shotMark(from, foe, at, along, out) {
  return hullPoint(ahead(foe, at + from.distanceTo(foe.flight.position) / SHELL_SPEED, _mark), out.set(0, 0, along), out);
}

/**
 * One shot from the point `from` at `foe`, laid now to leave `at` seconds from now (a cruiser's great gun: see cruiser.js):
 * a volley of one, straight at the point of its centreline `along` from its middle, stopping where it first meets the hull.
 */
export function layShot(from, foe, { at, along = 0 }) {
  const to = shotMark(from, foe, at, along, new Vector3());
  to.lerpVectors(from, to, shipHit(_mark, from, to, 0, 1) ?? 1);
  return volleyOf(foe, [{ gun: -1, from: from.clone(), mid: from.clone().lerp(to, 0.5), to, local: toLocal(_mark, to, new Vector3()), at, travel: from.distanceTo(to) / SHELL_SPEED, state: 'laid', damage: 0 }]);
}

/**
 * `cap`'s volley `dt` on: each shell leaves its gun as its time comes (`shellAway`), the first with the `broadside`
 * event, for `damage` in all shared among those of the volley, and `land(shell)` is called as each lands. A battery whose
 * section fell before that first shell never fires (its lane goes dark), unless that is all of them; from then on they
 * all fly. Called `off`, what is not yet away never leaves. Null a step after the last has landed: that one's last
 * stretch is still a shell's (see shellStrike).
 */
export function stepVolley(cap, dt, { off, damage, land, emit }) {
  const v = cap.volley;
  v.t += dt;
  v.step = dt;
  const due = (at) => v.t >= at - 1e-9;
  if (off) v.shells = v.shells.filter((s) => s.state !== 'laid');
  if (!v.fired && v.shells.some((s) => due(s.at))) {
    v.fired = true;
    const mains = mainGuns(cap.plan), up = v.shells.filter((s) => s.gun < 0 || !cap.fallen.has(mains[s.gun].section));
    if (up.length) v.shells = up;
    for (const s of v.shells) s.damage = damage / v.shells.length;
    emit({ type: 'broadside', id: cap.id, target: v.foe.id, last: v.last, shots: v.shells.map(({ from, to, at, travel }) => ({ from, to, delay: at - v.t, travel })) });
  }
  let left = false;
  for (const s of v.shells) {
    left ||= s.state !== 'done';
    if (s.state === 'laid' && due(s.at)) {
      s.state = 'away';
      emit({ type: 'shellAway', id: cap.id, shell: s, volley: v });
    }
    if (s.state === 'away' && due(s.at + s.travel)) {
      s.state = 'done';
      land(s);
    }
  }
  return left ? v : null;
}

/** How far along its lane (0 to 1) `shell` of volley `v` is `back` seconds ago; 0 while it waits in its gun. */
export const shellAt = (v, shell, back = 0) => Math.min(1, Math.max(0, (v.t - back - shell.at) / shell.travel));

/** One shot down a lane of its own (a cruiser's that leads a wave: see cruiserwave.js), to leave `at` seconds from now, for ship `foe` though it stops at nobody: a volley of one, its lane to be laid by `layLane`. */
export function openShot(foe, at) {
  return volleyOf(foe, [{ gun: -1, from: new Vector3(), mid: new Vector3(), to: new Vector3(), local: new Vector3(), at, travel: 0, state: 'laid', damage: 0 }]);
}

/** The one lane of `volley` laid from `from` to `to`. */
export function layLane({ shells: [s] }, from, to) {
  s.from.copy(from);
  s.to.copy(to);
  s.mid.lerpVectors(from, to, 0.5);
  s.travel = from.distanceTo(to) / SHELL_SPEED;
}

/** The distance squared from `p` to the segment `a` → `b`, its nearest point left in `_p`. */
function offSegment(p, a, b) {
  _p.copy(b).sub(a);
  const long = _p.lengthSq(), k = long > 0 ? Math.min(1, Math.max(0, ((p.x - a.x) * _p.x + (p.y - a.y) * _p.y + (p.z - a.z) * _p.z) / long)) : 0;
  return _p.multiplyScalar(k).add(a).distanceToSquared(p);
}

/**
 * The shell of `capitals`' volleys that passed within LANE_RADIUS of `p` over the last step, if any has: `{ way (its
 * heading), off (the way it throws you: out from its lane) }`, in a holder reused by every call, and its broadside is spent on you.
 */
export function shellStrike(capitals, p) {
  for (const { volley: v } of capitals) {
    if (!v?.fired || v.struck) continue;
    for (const s of v.shells) {
      const met = shellMeets(v, s, p);
      if (!met) continue;
      v.struck = true;
      return met;
    }
  }
  return null;
}

/** Shell `s` of `v` as it passed within LANE_RADIUS of `p` over the last step (see shellStrike), or null. */
export function shellMeets(v, s, p) {
  const was = shellAt(v, s, v.step);
  if (s.state === 'laid' || was === 1) return null; // in its gun yet, or landed before this step
  lanePoint(s, was, _a);
  lanePoint(s, shellAt(v, s), _b);
  if (offSegment(p, _a, _b) > LANE_RADIUS ** 2) return null;
  const { off, way } = _strike;
  way.copy(_b).sub(_a).normalize();
  off.copy(p).sub(_p);
  off.addScaledVector(way, -off.dot(way));
  if (off.lengthSq() < 1e-6) off.set(way.y, way.z, way.x).cross(way); // dead on: any way out
  off.normalize();
  return _strike;
}

/** Whether something `radius` big at `p` is in a lane that glows and lies still (one that `swings` follows its mark yet), a shell on its way down it yet to pass there. */
export function inLane(capitals, p, radius) {
  const near = (LANE_RADIUS + radius) ** 2;
  for (const { volley: v } of capitals) {
    if (!v || v.struck || v.swings) continue;
    for (const s of v.shells) {
      if (s.state === 'done') continue;
      const start = shellAt(v, s);
      lanePoint(s, start, _a);
      for (let i = 1; i <= PIECES; i++) {
        lanePoint(s, start + ((1 - start) * i) / PIECES, _b);
        if (offSegment(p, _a, _b) <= near) return true;
        _a.copy(_b);
      }
    }
  }
  return false;
}
