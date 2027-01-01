// The attacks of the Hegemony's destroyer (the destroyers' design, §5), one at a time, in the turns of its side's (destroyer.js createTurns). Its railgun: a
// lane that follows its nose, then lies still; the slug down it at once, through every ship and rock; then the line of it burns. Its seismic charge: seismic.js; its great missile: bigmissile.js. Nothing is made a step.
import { Vector3 } from 'three';
import { FRIENDS, TURN_GAP, friendCaught, restOf } from './destroyer.js';
import { cradleFits, createCradle, lightCradle, stepCradle } from './bigmissile.js';
import { SEISMIC, createCharge, ringCatches, rollCharge, stepCharge, watchAstern } from './seismic.js';

/** Its railgun: its mark within `range` and `cone` (a cosine) of its nose; seconds the lane follows and lies still; the slug, and how fast it throws the ship back; then from `wait` after it the line burns `burn` seconds, `ember` each `every` in it, `most` times a ship. `lay`: how far off its nose (a cosine) the gun itself is laid. */
export const RAILGUN = Object.freeze({
  range: 700, cone: Math.cos(Math.PI / 9), follow: 1.7, hold: 0.9, width: 2.5, reach: 1500, damage: 21,
  kick: 10, wait: 0.5, burn: 3, ember: 1, every: 0.5, most: 6, lay: Math.cos(Math.PI / 45), from: Object.freeze([0, 7.5, -55.3]),
});
const OVER = 1e-9, WARNS = RAILGUN.follow + RAILGUN.hold;
const _from = new Vector3(), _lane0 = new Vector3(), _lane1 = new Vector3(); // (the last two: the lane its slug would go down, if it warned now)
const _to = new Vector3(), _nose = new Vector3(), _at = new Vector3(), _back = new Vector3();

/** One ship's: seconds to its next warning, how long its friends alone have `held` it back, the attack it is at and the last it made, its charge, its cradle, and its lane (`phase`: null, 'follow', 'hold', 'wait' or 'burn', `t` seconds left of it). */
export const createAttacks = (ship) => ({
  rest: TURN_GAP, held: 0, now: null, last: null, charge: createCharge(ship), cradle: createCradle(),
  lane: { ship, phase: null, t: 0, scale: 1, from: new Vector3(), to: new Vector3(), dir: new Vector3(0, 0, -1), met: new Map(), next: new Map() },
});

/** Each attack by name, in the order they are chosen: whether it `fits` now, whom it `catches` if begun now (none: it picks its marks), how it `starts`, and its `step`, true when its harm is over. The charge goes before the railgun, the great missile after it. */
const ATTACKS = Object.freeze({
  charge: Object.freeze({
    fits: (ship) => ship.attacks.charge.behind >= SEISMIC.dwell - OVER,
    catches: ringCatches,
    starts: (ship, mark, io) => rollCharge(ship.attacks.charge, io),
    step: (ship, mark, dt, io) => stepCharge(ship.attacks.charge, dt, io),
  }),
  railgun: Object.freeze({
    fits(ship, mark, io) {
      const f = ship.flight, far = _to.copy(mark.position).sub(f.position).length();
      if (!gunStands(ship) || far > RAILGUN.range || _to.dot(_nose.set(0, 0, -1).applyQuaternion(f.quaternion)) < far * RAILGUN.cone) return false;
      muzzleOf(ship, _at);
      if (io.stops(_at, mark.position, _back, ship)) return false;
      aims(ship, mark, io);
      return true;
    },
    catches(ship, who, io) {
      const { velocity } = who.flight;
      _from.copy(_lane0).addScaledVector(velocity, -WARNS); _to.copy(_lane1).addScaledVector(velocity, -WARNS); // (as the lane would lie to where it is now)
      return io.meets(who, _from, _to, RAILGUN.width + velocity.length() * WARNS * FRIENDS.sway) !== null;
    },
    starts(ship, mark, io) {
      const { lane } = ship.attacks;
      lane.phase = 'follow'; lane.t = RAILGUN.follow;
      lane.met.clear(); lane.next.clear();
      lay(lane, mark, io);
      io.warns(ship, lane, WARNS);
    },
    step: stepRail,
  }),
  missile: Object.freeze({
    fits: cradleFits,
    starts: (ship, mark, io) => lightCradle(ship, io),
    step: (ship, mark, dt, io) => stepCradle(ship, dt, io),
  }),
});
const ORDER = Object.freeze(Object.keys(ATTACKS));
const gunStands = (ship) => !ship.pieces.list.some((p) => p.does === 'gun' && p.off);
const muzzleOf = (ship, out) => out.fromArray(RAILGUN.from).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);

/** Where `lane`'s mark will be as the slug leaves, into `out`. */
export function leadOf(lane, mark, out) {
  return out.copy(mark.position).addScaledVector(mark.velocity, lane.t + (lane.phase === 'follow' ? RAILGUN.hold : 0));
}

/** The lane the slug of `ship` would go down if it warned now, both going on as they do. */
function aims(ship, mark, io) {
  _lane0.copy(_at).addScaledVector(ship.flight.velocity, WARNS);
  _lane1.copy(mark.position).addScaledVector(mark.velocity, WARNS).sub(_lane0).setLength(RAILGUN.reach).add(_lane0);
  if (io.stops(_lane0, _lane1, _back, ship)) _lane1.copy(_back);
}

let _held = false; // whether its friends kept it from one that fits
function may(name, ship, mark, io) {
  const { fits, catches } = ATTACKS[name];
  if (!fits(ship, mark, io)) return false;
  if (!catches || !friendCaught(ship, ship.attacks.held, catches, io)) return true;
  _held = true;
  return false;
}
/** The first it may begin that is not the last it made; that one only if there is nothing else. */
function choose(ship, mark, io) {
  const { last } = ship.attacks;
  _held = false;
  for (let i = 0; i < ORDER.length; i++) if (ORDER[i] !== last && may(ORDER[i], ship, mark, io)) return ORDER[i];
  return last !== null && may(last, ship, mark, io) ? last : null;
}

/**
 * `ship`'s attacks over `dt` at `mark` (a flight, or null), `able` false while it can start none. `io`: `time()`, `sector()`, `scale(ship)` (of its harm), `stops(from, to, out, ship)` (a
 * planet, a moon or a great hull on a line, with where), `cuts(from, to, width)` (rocks), `warns(ship, lane, seconds)`, `fires(ship, lane)`, `ships(each)`, `meets(who, from, to, width)` (how far along, or null) and `hurt(who, amount, at, back, ship)`;
 * `against(ship, who)`; for its charge `size(who)` (of a ball), `rocks(at, reach, out)`, `breaks(rock)`, `rolls(ship, charge, seconds, first)`, `hushes(ship, charge)` and `rings(ship, charge)`;
 * for its great missile `lights(ship, at, seconds)`, `launches(ship, from, vel, via)` (whether one left) and `comes(ship)` (whether any of it still comes at someone).
 */
export function stepAttacks(ship, mark, dt, io, able = true) {
  const a = ship.attacks;
  watchAstern(a.charge, dt, io);
  if (a.now === null) {
    a.rest = Math.max(0, a.rest - dt);
    if (a.rest > 0 || !able || !mark) return;
    const next = choose(ship, mark, io);
    if (next === null) a.held = _held ? a.held + dt : 0;
    if (next === null || !ship.turns.take(ship.id, io.time())) return;
    a.now = next; a.held = 0;
    ATTACKS[next].starts(ship, mark, io);
  } else if (ATTACKS[a.now].step(ship, mark, dt, io)) {
    a.last = a.now;
    a.now = null;
    a.rest = restOf(io.sector());
    ship.turns.end(ship.id, io.time());
  }
}

/** What a `ship` gone has left behind over `dt`, a line that burns or a charge; whether there is still any. */
export function stepLeft(ship, dt, io) {
  const { lane, charge } = ship.attacks;
  stepEmbers(lane, dt, io);
  return !stepCharge(charge, dt, io) || lane.phase !== null;
}

/** Called as `ship` leaves the field, dead or away: a lane not fired yet is gone, and a missile still in its cradle. Its line, once lit, burns out, and its charge goes off (`stepLeft`). */
export function dropAttacks(ship) {
  const { lane, cradle } = ship.attacks;
  if (lane.phase === 'follow' || lane.phase === 'hold') lane.phase = null;
  cradle.phase = null;
}

/** The lane from the muzzle along the nose, the gun laid in it on where the mark will be if that is as good as ahead. */
function lay(lane, mark, io) {
  const { ship } = lane;
  muzzleOf(ship, lane.from);
  lane.dir.set(0, 0, -1).applyQuaternion(ship.flight.quaternion);
  if (mark && leadOf(lane, mark, _to).sub(lane.from).normalize().dot(lane.dir) > RAILGUN.lay) lane.dir.copy(_to);
  ends(lane, io);
}
function ends(lane, io) {
  lane.to.copy(lane.from).addScaledVector(lane.dir, RAILGUN.reach);
  if (io.stops(lane.from, lane.to, _at, lane.ship)) lane.to.copy(_at);
}

function stepRail(ship, mark, dt, io) {
  const { lane } = ship.attacks;
  if (lane.phase === 'follow' || lane.phase === 'hold') {
    if (!gunStands(ship)) { lane.phase = null; return true; }
    lane.t -= dt;
    if (lane.phase === 'follow') {
      lay(lane, mark, io);
      if (lane.t <= OVER) { lane.phase = 'hold'; lane.t += RAILGUN.hold; }
    } else if (lane.t <= OVER) fire(lane, io);
    return false;
  }
  stepEmbers(lane, dt, io);
  return lane.phase === null;
}

let _lane = null, _io = null; // whose line `struck` and `singed` are asked about
function fire(lane, io) {
  ends(lane, io);
  lane.phase = 'wait'; lane.t += RAILGUN.wait;
  lane.scale = io.scale(lane.ship);
  lane.ship.flight.velocity.addScaledVector(lane.dir, -RAILGUN.kick);
  io.fires(lane.ship, lane);
  io.cuts(lane.from, lane.to, RAILGUN.width);
  _lane = lane; _io = io;
  io.ships(struck);
}
/** Its line after the slug, over `dt`: dark for a moment, then it burns whoever is in it. */
function stepEmbers(lane, dt, io) {
  if (lane.phase !== 'wait' && lane.phase !== 'burn') return;
  lane.t -= dt;
  if (lane.phase === 'wait' && lane.t <= OVER) { lane.phase = 'burn'; lane.t += RAILGUN.burn; }
  if (lane.phase !== 'burn') return;
  if (lane.t <= OVER) { lane.phase = null; return; }
  _lane = lane; _io = io;
  io.ships(singed);
}
/** Harms `who` by `amount` if it is on the line, where it enters it; whether it is. */
function harm(who, amount) {
  const t = _io.meets(who, _lane.from, _lane.to, RAILGUN.width);
  if (who === _lane.ship || t === null) return false;
  _io.hurt(who, amount * _lane.scale, _at.copy(_lane.from).lerp(_lane.to, t), _back.copy(_lane.dir).negate(), _lane.ship);
  return true;
}
const struck = (who) => { harm(who, RAILGUN.damage); };
function singed(who) {
  const was = _lane.met.get(who.id) ?? 0;
  if (was >= RAILGUN.most || _lane.t > (_lane.next.get(who.id) ?? Infinity) + OVER || !harm(who, RAILGUN.ember)) return;
  _lane.met.set(who.id, was + 1);
  _lane.next.set(who.id, _lane.t - RAILGUN.every);
}
