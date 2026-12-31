// The Crescent's charge (see crescent.js): it stops what it does and swings its bow round on you, or on one of your wing.
// Its horns light from root to peak as its engines draw breath; then each peak still on it fires a beam, the two meeting
// at one point ahead of it, and it comes at its mark behind them. The beams stand fixed to the ship, a pair of jaws, and
// only its slow turning moves them: a ship that breaks aside in time is out of its way for good, and beside, over or behind them nothing
// burns. It runs on past its mark and lies spent, its flanks and its gate open. Pure of drawing.
import { Quaternion, Vector3 } from 'three';
import { PEAKS, SEATS } from '../gen/warships/crescent.js';
import { hullGap, hullPoint, shipHit } from './boss.js';
import { markFor, restAfter, spend } from './bossquarry.js';
import { CAPITAL_KEEP } from './bodyclear.js';
import { fireKind } from './sides.js';

/**
 * Seconds: the first `from` after it has come, then `every` after each run is over, down to `hurt` as its hull falls, never under `least` whoever it went for. Its mark is `near` to `reach` off as it begins.
 * It swings round at `swing` a second (radians) for `swingFor` at the most, winds up over `wind`, and runs at `speed` for `run` at the most, turning no more than
 * `steer` a second, and only while its mark is still in its way; it is over once its mark is `past` behind its middle, and it lies `spent` s, all on it taking `opens` times the harm. A beam or
 * the point they meet does `beam` harm (times the sector's) every `again` s it is on a ship; its hull, as it runs, `ram`. `limp`: its speed's share for each engine shot off.
 */
export const CHARGE = Object.freeze({
  from: 16, every: 38, hurt: 20, least: 14, near: 240, reach: 820, swing: 0.42, swingFor: 9, wind: 1.8, speed: 115, gain: 85, run: 8, steer: 0.035,
  past: 150, spent: 6, opens: 2, beam: 12, ram: 16, again: 0.7, limp: 0.75,
});
/** The beams' half width, and that of the light where they meet; how far ahead of the ship's middle that is; how long they take to reach it (s). */
export const BEAM = Object.freeze({ wide: 6, meet: 15, ahead: 430, grows: 0.25 });
const LOOKS = 0.25;    // it looks for a mark this often once it is ready
const LAID = 0.1;      // it has its mark ahead within this (radians)
const HALF = [58, 175]; // how far off its line, aside and over or under, a ship is still in its way
const FAR = 1300;      // it runs no farther than this from the sector's middle
const CREEP = 5;       // its way while it lies spent
const ATTACK = 'charge';

/** At your satellite, which stays where it is: it begins from `near` to `reach` off, gives up if it has come within `least` as it swings round, so that it never flies into it, and turns away once its beams have been on it. */
export const AT_SAT = Object.freeze({ near: 340, reach: 1300, least: 300 });

const _a = new Vector3(), _b = new Vector3(), _nose = new Vector3(), _way = new Vector3(), _axis = new Vector3();
const _q = new Quaternion();
const MEET = new Vector3(0, (PEAKS[0][1] + PEAKS[1][1]) / 2, -BEAM.ahead);

/** What a Crescent keeps of its charge: its `phase` (null, 'turn', 'wind', 'run', 'spent') and how long that has lasted; whom for, and your satellite if it is that (`sat`); whether it is only waiting for its horns and gate to be done; seconds to its next and, as it lies spent, its `rest` after that; what has been `told` of it; and when each ship was last burnt or struck. */
export const createCharge = () => ({ phase: null, t: 0, at: null, sat: null, due: false, next: CHARGE.from, rest: 0, told: new Set(), hit: new Map(), back: false });

/** What share of its speed its engines leave it. */
export const paceOf = (c) => c.drives.reduce((k, p) => (p.alive ? k : k * CHARGE.limp), 1);
/** Whether it charges now, or is about to: nothing else is begun then. */
export const charges = (c) => c.charge.phase !== null || c.charge.due;
/** Whether it lies spent, open to all you have. */
export const isSpent = (c) => c.charge.phase === 'spent';
/** Whether its hull runs a ship down (see `ram`), in place of what a plain hull does to one that flies into it. */
export const runsDown = (c) => c.charge?.phase === 'run';
/** Seconds between its charges as it stands: sooner as its hull falls. */
const everyOf = (c) => CHARGE.hurt + (CHARGE.every - CHARGE.hurt) * (c.dmg.hull / c.dmg.hullMax);

/** Its beams as they stand, into `out`: for each peak on it `{ n, from, to }` in the world (n: 0 the upper, 1 the lower), none but as it runs. */
export function beamsOf(c, out = []) {
  const room = (out.room ??= [0, 1].map((n) => ({ n, from: new Vector3(), to: new Vector3() })));
  out.length = 0;
  if (c.charge.phase !== 'run') return out;
  const grown = Math.min(1, c.charge.t / BEAM.grows);
  hullPoint(c, MEET, _b);
  c.peaks.forEach((p, n) => {
    if (!p.alive) return;
    hullPoint(c, _a.fromArray(PEAKS[n]), room[n].from);
    room[n].to.copy(room[n].from).lerp(_b, grown);
    out.push(room[n]);
  });
  return out;
}

/** Whether `pos` is in its way as it winds up or runs, and it would be there within `within` s. */
export function inTheWay(c, pos, within = Infinity) {
  const s = c.charge;
  if (!c.alive || (s.phase !== 'wind' && s.phase !== 'run')) return false;
  _a.copy(pos).sub(c.flight.position).applyQuaternion(_q.copy(c.flight.quaternion).invert());
  if (Math.abs(_a.x) > HALF[0] || Math.abs(_a.y) > HALF[1] || _a.z > 0) return false;
  const wait = s.phase === 'wind' ? CHARGE.wind - s.t : 0;
  return wait + Math.max(0, -_a.z - BEAM.ahead) / (CHARGE.speed * paceOf(c)) <= within;
}

/** Whether nothing it cannot break lies between it and `past` past `at`: nothing it keeps clear of (`clearOf`), no other great hull but `mark`. */
function open(c, at, { sim, clearOf }, past = CHARGE.past + 60, mark = null) {
  const from = c.flight.position, to = _b.copy(at).sub(from).setLength(at.distanceTo(from) + past).add(from);
  if (to.length() > FAR && to.length() > from.length()) return false;
  const wide = HALF[1] + CAPITAL_KEEP;
  for (const b of clearOf) if (fromLine(b.pos, from, to) < b.harm + wide) return false;
  return sim.solidHulls.every((h) => h === c || h === mark || shipHit(h, from, to, HALF[1], 1) === null);
}

/** How far `p` is from the length of line `from` to `to`. */
export function fromLine(p, from, to) {
  _way.copy(to).sub(from);
  const t = Math.max(0, Math.min(1, _axis.copy(p).sub(from).dot(_way) / Math.max(_way.lengthSq(), 1e-9)));
  return _axis.copy(from).addScaledVector(_way, t).distanceTo(p);
}

/**
 * Your satellite, if one that carries pods to your base goes for it next: one charge in two, once the first of its pods is away, while it stands and lies so that its beams reach it and it does not;
 * and only when it owes pods or has none left, so that it pays for that with their time: in the breath between two waves it was free, and a base with a satellite lost more than one with none.
 */
function satOf(c, world) {
  const l = c.laden, body = l?.onSat && l.left < SEATS.length && (l.goes || l.left === 0) && c.peaks.some((p) => p.alive) ? l.prey.body() : null; // (its beams alone do it harm)
  if (!body) return null;
  const off = body.flight.position.distanceTo(c.flight.position);
  return off >= AT_SAT.near && off <= AT_SAT.reach && open(c, body.flight.position, world, -BEAM.ahead / 2, body) ? body : null;
}

/** Its nose turned toward `at` by up to `most` radians, with no roll; how far off it still is. */
function swing(c, at, most) {
  const f = c.flight;
  _nose.set(0, 0, -1).applyQuaternion(f.quaternion);
  _way.copy(at).sub(f.position).normalize();
  const off = _nose.angleTo(_way);
  if (off < 1e-5) return 0;
  _axis.crossVectors(_nose, _way);
  if (_axis.lengthSq() < 1e-8) _axis.set(0, 1, 0).applyQuaternion(f.quaternion); // dead astern: about its top
  f.quaternion.premultiply(_q.setFromAxisAngle(_axis.normalize(), Math.min(off, most))).normalize();
  return Math.max(0, off - most);
}

/** How it flies as it charges, a step on: always under way, along its nose. `cruise`: its pace going round. */
export function flyCharge(c, cruise, dt) {
  const s = c.charge, f = c.flight, at = s.at?.flight.position;
  let pace = cruise;
  if (s.phase === 'turn') swing(c, at, CHARGE.swing * Math.min(1, 0.2 + s.t) * dt);
  else if (s.phase === 'wind') {
    swing(c, at, (CHARGE.swing + (CHARGE.steer - CHARGE.swing) * Math.min(1, s.t / (CHARGE.wind * 0.6))) * dt); // it settles on its line
    pace = cruise * (1 - 0.7 * (s.t / CHARGE.wind));
  } else if (s.phase === 'run') {
    if (inTheWay(c, at)) swing(c, at, CHARGE.steer * dt); // who has got out of its way it does not turn after
    pace = Math.min(CHARGE.speed * paceOf(c), cruise + CHARGE.gain * s.t);
  } else pace = CREEP + (CHARGE.speed - CREEP) * Math.exp(-1.5 * s.t);
  _nose.set(0, 0, -1).applyQuaternion(f.quaternion);
  if (s.phase === 'turn') f.velocity.lerp(_nose.multiplyScalar(pace), Math.min(1, 1.2 * dt));
  else if (s.phase === 'spent') f.velocity.setLength(Math.min(f.velocity.length(), pace)); // it slides on as it went
  else f.velocity.lerp(_nose.multiplyScalar(pace), Math.min(1, 5 * dt));
}

/**
 * `c`'s charge a step on, once it has flown. `world`: `{ sim, emit, clearOf, seen(), free(c), strike(hits, source, kind), cut(from, to, wide) }`: `free` is
 * whether its horns, cradle and gate are done, `strike` hurts the ships given and `cut` breaks the rocks a beam meets.
 */
export function stepCharge(c, world, dt) {
  const s = c.charge, { sim, emit } = world, to = (phase, type) => {
    Object.assign(s, { phase, t: 0 });
    const yours = s.at === sim.player, first = !s.told.has(type) && (yours || type === 'crescentSpent'); // what is said of it is said as it is for you
    if (first) s.told.add(type);
    emit({ type, id: c.id, pos: c.flight.position.clone(), first, ...(!yours && (s.at === s.sat ? { sat: true } : { mate: s.at.id })) });
  };
  s.t += dt;
  if (s.phase === null) {
    s.next -= dt;
    if (c.laden?.rushed && c.laden.left > 0) { // (hurt so far, it lets its last pods go first)
      s.due = false;
      return;
    }
    if (s.next > 1e-9) return;
    s.next = LOOKS;
    const off = (f) => f.position.distanceTo(c.flight.position);
    if (c.laden && !c.laden.onSat && (c.laden.waits += LOOKS) > everyOf(c)) c.laden.onSat = true; // (nobody else has come in reach for so long)
    s.sat = satOf(c, world);
    const mark = s.sat ?? markFor(c, sim, ATTACK, { seen: world.seen(), may: (f) => off(f) >= CHARGE.near && off(f) <= CHARGE.reach && open(c, f.position, world), squad: true });
    s.due = mark !== null;
    if (!mark || !world.free(c)) return;
    s.due = false;
    s.at = mark;
    if (!s.sat) markFor(c, sim, ATTACK, { seen: true, may: () => true, held: true, squad: true });
    return void to('turn', 'crescentTurns');
  }
  const lost = !s.at?.alive || (s.at === sim.player && !world.seen());
  if (s.phase === 'turn') {
    if (lost || s.t > CHARGE.swingFor || (s.sat && s.sat.flight.position.distanceTo(c.flight.position) < AT_SAT.least)) return void over(c, LOOKS * 16);
    _nose.set(0, 0, -1).applyQuaternion(c.flight.quaternion);
    if (_nose.angleTo(_way.copy(s.at.flight.position).sub(c.flight.position)) <= LAID) to('wind', 'crescentWinds');
  } else if (s.phase === 'wind') {
    if (s.t < CHARGE.wind - 1e-9) return;
    s.hit.clear();
    to('run', 'crescentCharges');
  } else if (s.phase === 'run') {
    burn(c, world);
    const struck = s.sat !== null && lights(c, s.sat);
    if (struck) c.laden.prey.strike();
    _nose.set(0, 0, -1).applyQuaternion(c.flight.quaternion);
    const past = _way.copy(s.at.flight.position).sub(c.flight.position).dot(_nose) < -CHARGE.past;
    const out = c.flight.position.length() > FAR && c.flight.position.dot(_nose) > 0;
    const stopped = s.t > 1 && c.flight.velocity.length() < 0.5 * CHARGE.speed * paceOf(c); // a body in its way
    if (!struck && !past && !out && !stopped && s.t < CHARGE.run / paceOf(c)) return;
    to('spent', 'crescentSpent');
    s.rest = s.sat ? everyOf(c) : restAfter(c, ATTACK, everyOf(c) + CHARGE.spent, sim.time, 0, 1, CHARGE.least + CHARGE.spent) - CHARGE.spent;
    if (c.laden) Object.assign(c.laden, { onSat: s.sat === null, waits: 0 });
    spend(c, ATTACK); // whom it ran at may turn on it as it lies spent
  } else if (s.t >= CHARGE.spent - 1e-9) over(c, Math.min(s.rest, everyOf(c))); // what it lost as it lay spent counts
}

/** Whether a beam of its, or the point they meet at, is on `body`. */
function lights(c, body) {
  return c.charge.t >= BEAM.grows && beamsOf(c, _beams).some(({ from, to }) => fromLine(body.flight.position, from, to) < BEAM.wide + 0.6 * body.radius);
}

/** It is over, `seconds` to its next: it comes about to go round again. */
function over(c, seconds) {
  spend(c, ATTACK);
  Object.assign(c.charge, { phase: null, t: 0, at: null, sat: null, due: false, next: seconds, back: true });
}

/** Broken as it charged, a step on: that is over, and it slows to `pace` as it goes to pieces. */
export function chargeDies(c, pace, dt) {
  if (c.charge.phase) over(c, Infinity);
  const v = c.flight.velocity, fast = v.length();
  if (fast > pace) v.setLength(pace + (fast - pace) * Math.exp(-1.5 * dt));
}

const _beams = [];
/** Whoever of you and your wing its beams, the point they meet or its hull is on now. */
function burn(c, { sim, strike, cut }) {
  const s = c.charge, beams = beamsOf(c, _beams), kind = fireKind(c.side, c.role), hits = [];
  const met = beams.length > 0 && s.t >= BEAM.grows ? hullPoint(c, MEET, new Vector3()) : null;
  for (const b of beams) cut(b.from, b.to, BEAM.wide);
  for (const ship of [sim.player, ...sim.wing]) {
    if (!ship.alive || ship.arrival > 0 || ship.landing || sim.time - (s.hit.get(ship.id) ?? -Infinity) < CHARGE.again) continue;
    const at = ship.flight.position;
    let amount = 0, from = null;
    for (const b of beams) if (fromLine(at, b.from, b.to) <= BEAM.wide + ship.radius) [amount, from] = [CHARGE.beam, b.from];
    if (met && met.distanceTo(at) <= BEAM.meet + ship.radius) [amount, from] = [CHARGE.beam, met];
    if (!amount && hullGap(c, at, ship.radius + 4) < ship.radius + 3) [amount, from] = [CHARGE.ram, c.flight.position];
    if (!amount) continue;
    s.hit.set(ship.id, sim.time);
    hits.push({ ship, amount: amount * sim.difficulty.damage, at: at.clone(), from: from.clone().sub(at).normalize() });
  }
  if (hits.length) strike(hits, c.id, kind);
}
