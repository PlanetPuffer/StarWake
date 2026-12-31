// The Crescent's beam (see crescent.js): it stops what it does, swings its bow round on you, or on one of your wing, and
// slows till it all but stands. Each of its horns throws a thin beam from its peak to one point ahead of its bow; a ball of
// light grows there, and from that a thin line is laid on its mark, ahead of it as it flies, and holds still for a moment.
// Then one beam burns out of the ball along that line, the horns feeding it, and turns after its mark too slowly for one
// that has broken aside. A horn shot off is no ball: the other fires alone from its peak, half as hard. With neither it has
// no beam. Then it lies spent, its flanks and its gate open. Pure of drawing.
import { Quaternion, Vector3 } from 'three';
import { PEAKS, SEATS } from '../gen/warships/crescent.js';
import { hullPoint, shipHit } from './boss.js';
import { markFor, restAfter, spend } from './bossquarry.js';
import { CAPITAL_KEEP } from './bodyclear.js';
import { fireKind } from './sides.js';

/**
 * Seconds: the first `from` after it has come, then `every` after each is over, down to `hurt` as its hull falls, never under `least` whoever it was for. Its mark is `near` to `reach` off as it begins.
 * It swings round at `swing` a second (radians) for `swingFor` at the most, winds up over `wind`, burns for `fire`, and lies `spent` s, all on it taking `opens` times the harm.
 * The beam does `harm` (times the sector's; half of it from one horn) every `again` s it is on a ship. `limp`: its speed's share for each engine shot off.
 */
export const BURNS = Object.freeze({
  from: 16, every: 38, hurt: 20, least: 14, near: 240, reach: 820, swing: 0.42, swingFor: 9, wind: 1.8, fire: 2.6, spent: 6, opens: 2, harm: 7.5, again: 0.7, limp: 0.75,
});
/**
 * The beam's half width, that of the light it comes out of and of the two that feed it; how far ahead of the ship's middle that light is; how `long` the beam is at the most, and
 * how soon it is that long (s). Its line is `shown` that long after the wind-up begins and lies `still` for the last of it. It turns after its mark at `lays` a second (radians) till then
 * and at `follows` as it burns, never past `bound` off its nose, so that it stays clear of its own hull.
 */
export const BEAM = Object.freeze({ wide: 6, meet: 15, feeds: 2.5, ahead: 215, long: 1300, grows: 0.25, shown: 0.5, still: 0.35, lays: 0.8, follows: 0.1, bound: 0.9 });
const LOOKS = 0.25;  // it looks for a mark this often once it is ready
const LAID = 0.1;    // it has its mark ahead within this (radians)
const NEAR = 40;     // who is this near its line is in its way
const CREEP = 5;     // its way once it has slowed
const ATTACK = 'beam';

/** At your satellite: it begins from `near` to `reach` off, and its beam is one of a cruiser's shots at that once it has been on it for `holds` s. */
export const AT_SAT = Object.freeze({ near: 340, reach: 1300, holds: 1.6 });

const _a = new Vector3(), _b = new Vector3(), _nose = new Vector3(), _way = new Vector3(), _axis = new Vector3();
const _q = new Quaternion();
const BALL = new Vector3(0, (PEAKS[0][1] + PEAKS[1][1]) / 2, -BEAM.ahead), TIPS = PEAKS.map((p) => new Vector3().fromArray(p));

/**
 * What a Crescent keeps of its beam: its `phase` (null, 'turn', 'wind', 'fire', 'spent') and how long that has lasted; whom for, and your satellite if it is that (`sat`), how long
 * the beam has been `on` that; whether it is only waiting for its horns and gate to be done; seconds to its next and, as it lies spent, its `rest` after that; what has been `told` of it;
 * when each ship was last burnt; how many `horns` it was begun with; and the line it burns or will burn along: which `way`, `from` where and `to` where, and whether that `meets` your satellite.
 */
export const createBeam = () => ({ phase: null, t: 0, at: null, sat: null, on: 0, due: false, next: BURNS.from, rest: 0, told: new Set(), hit: new Map(), back: false, horns: 0, meets: false, way: new Vector3(0, 0, -1), from: new Vector3(), to: new Vector3() });

/** What share of its speed its engines leave it. */
export const paceOf = (c) => c.drives.reduce((k, p) => (p.alive ? k : k * BURNS.limp), 1);
/** Whether it is about its beam now, or about to be: nothing else is begun then. */
export const beaming = (c) => c.beam.phase !== null || c.beam.due;
/** Whether it lies spent, open to all you have. */
export const isSpent = (c) => c.beam.phase === 'spent';
/** Seconds between its beams as it stands: sooner as its hull falls. */
const everyOf = (c) => BURNS.hurt + (BURNS.every - BURNS.hurt) * (c.dmg.hull / c.dmg.hullMax);
/** The share of its whole strength a beam begun with so many `horns` has. */
export const strengthOf = (horns) => (horns > 1 ? 1 : 0.5);
/** How many of its horns have their peak yet. */
const horns = (c) => (c.peaks[0].alive ? 1 : 0) + (c.peaks[1].alive ? 1 : 0);
/** Whether its beam is `alight`: it winds up or burns. */
const alight = (s) => s.phase === 'wind' || s.phase === 'fire';

/** The light between its horns: how much of it there is (0 none, 1 all), and where, into `out`. One horn makes none. */
export function ballOf(c, out) {
  const s = c.beam;
  if (!alight(s) || s.horns < 2) return 0;
  hullPoint(c, BALL, out);
  return s.phase === 'fire' ? 1 : Math.min(1, s.t / BURNS.wind);
}

/** What burns now, into `out`: `{ from, to, wide }` in the world: the beam first once it fires, then what its horns feed the ball with (from the wind-up's beginning on, harmless till it fires). */
export function beamsOf(c, out = []) {
  const s = c.beam, room = (out.room ??= [0, 1, 2].map(() => ({ from: new Vector3(), to: new Vector3(), wide: 0 })));
  out.length = 0;
  if (!alight(s)) return out;
  if (s.phase === 'fire') {
    const b = room[0];
    b.from.copy(s.from);
    b.to.copy(s.from).lerp(s.to, Math.min(1, s.t / BEAM.grows));
    b.wide = BEAM.wide;
    out.push(b);
  }
  if (s.horns < 2) return out;
  const grown = s.phase === 'fire' ? 1 : Math.min(1, s.t / BEAM.grows);
  hullPoint(c, BALL, _b);
  for (let n = 0; n < 2; n++) {
    const b = room[n + 1];
    hullPoint(c, TIPS[n], b.from);
    b.to.copy(b.from).lerp(_b, grown);
    b.wide = BEAM.feeds;
    out.push(b);
  }
  return out;
}

/** The thin line that warns of its beam, before that burns: whether there is one, and its two ends into `from` and `to`. */
export function lineOf(c, from, to) {
  const s = c.beam;
  if (s.phase !== 'wind' || s.t < BEAM.shown) return false;
  from.copy(s.from);
  to.copy(s.to);
  return true;
}

/** Whether `pos` is in the way of its beam, that burning or its line laid. */
export function inTheWay(c, pos) {
  const s = c.beam;
  return c.alive && (s.phase === 'fire' || (s.phase === 'wind' && s.t >= BEAM.shown)) && fromLine(pos, s.from, s.to) < NEAR;
}

/** Whether nothing its beam would not break lies between it and `at`: nothing it keeps clear of (`clearOf`), no other great hull but `mark`. */
function open(c, at, { sim, clearOf }, mark = null) {
  const from = c.flight.position;
  for (const b of clearOf) if (fromLine(b.pos, from, at) < b.harm + CAPITAL_KEEP) return false;
  return sim.solidHulls.every((h) => h === c || h === mark || shipHit(h, from, at, NEAR, 1) === null);
}

/** How far `p` is from the length of line `from` to `to`. */
export function fromLine(p, from, to) {
  _way.copy(to).sub(from);
  const t = Math.max(0, Math.min(1, _axis.copy(p).sub(from).dot(_way) / Math.max(_way.lengthSq(), 1e-9)));
  return _axis.copy(from).addScaledVector(_way, t).distanceTo(p);
}

/**
 * Your satellite, if one that carries pods to your base goes for it next: one beam in two, once the first of its pods is away, while it stands and lies so that the beam reaches it;
 * and only when it owes pods or has none left, so that it pays for that with their time: in the breath between two waves it was free, and a base with a satellite lost more than one with none.
 */
function satOf(c, world) {
  const l = c.laden, body = l?.onSat && l.left < SEATS.length && (l.goes || l.left === 0) ? l.prey.body() : null;
  if (!body) return null;
  const off = body.flight.position.distanceTo(c.flight.position);
  return off >= AT_SAT.near && off <= AT_SAT.reach && open(c, body.flight.position, world, body) ? body : null;
}

/** Its nose turned toward `at` by up to `most` radians, with no roll. */
function swing(c, at, most) {
  const f = c.flight;
  _nose.set(0, 0, -1).applyQuaternion(f.quaternion);
  _way.copy(at).sub(f.position).normalize();
  const off = _nose.angleTo(_way);
  if (off < 1e-5) return;
  _axis.crossVectors(_nose, _way);
  if (_axis.lengthSq() < 1e-8) _axis.set(0, 1, 0).applyQuaternion(f.quaternion); // dead astern: about its top
  f.quaternion.premultiply(_q.setFromAxisAngle(_axis.normalize(), Math.min(off, most))).normalize();
}

/** The unit vector `way` turned toward another by up to `most` radians. */
function toward(way, goal, most) {
  const off = way.angleTo(goal);
  if (off <= most) way.copy(goal);
  else way.applyAxisAngle(_axis.crossVectors(way, goal).normalize(), most);
}

/** How it flies about its beam, a step on: its bow comes round and settles on its mark, and it slows till it all but stands. */
export function flyBeam(c, dt) {
  const s = c.beam, f = c.flight;
  if (s.phase === 'turn') swing(c, s.at.flight.position, BURNS.swing * Math.min(1, 0.2 + s.t) * dt);
  else if (s.phase === 'wind') swing(c, s.at.flight.position, BURNS.swing * Math.max(0, 1 - s.t / (BURNS.wind * 0.6)) * dt);
  const pace = CREEP + (f.velocity.length() - CREEP) * Math.exp(-0.6 * dt);
  _nose.set(0, 0, -1).applyQuaternion(f.quaternion);
  f.velocity.lerp(_nose.multiplyScalar(pace), Math.min(1, 1.2 * dt)).setLength(pace);
}

/** The line it burns along turned by up to `most` radians toward where its mark will be in `ahead` s (null: held as it lies), and how far that reaches: to the first great hull or body in it, or your satellite's hull. */
function lay(c, { sim, clearOf }, ahead, most) {
  const s = c.beam, { from, to, way } = s;
  hullPoint(c, s.horns < 2 ? TIPS[c.peaks[0].alive ? 0 : 1] : BALL, from);
  if (ahead !== null) {
    _a.copy(s.at.flight.position).addScaledVector(s.at.flight.velocity, ahead).sub(from).normalize();
    toward(way, _a, most);
  }
  _nose.set(0, 0, -1).applyQuaternion(c.flight.quaternion);
  const off = _nose.angleTo(way);
  if (off > BEAM.bound) toward(way, _nose, off - BEAM.bound);
  let long = BEAM.long;
  for (const b of clearOf) long = Math.min(long, toBall(b.pos, b.harm, from, way));
  to.copy(from).addScaledVector(way, long);
  for (const h of sim.solidHulls) if (h !== c) stopAt(h, s);
  const sat = c.laden?.prey.body();
  s.meets = Boolean(sat) && (stopAt(sat, s) || fromLine(sat.flight.position, from, to) < BEAM.wide + sat.radius);
}

/** The line `from` to `to` cut short at ship `h`'s hull, if that lies in it: whether it did. */
function stopAt(h, { from, to }) {
  const at = shipHit(h, from, to, BEAM.wide, 1);
  if (at !== null) to.lerpVectors(from, to, at);
  return at !== null;
}

/** How far along `way` from `from` the ball of `radius` about `pos` begins. */
function toBall(pos, radius, from, way) {
  const along = _b.copy(pos).sub(from).dot(way), under = radius * radius - (_b.lengthSq() - along * along);
  if (under <= 0 || along + Math.sqrt(under) < 0) return Infinity;
  return Math.max(0, along - Math.sqrt(under));
}

/** `phase` begins, and is told of. */
function begins(c, { sim, emit }, phase, type) {
  const s = c.beam, yours = s.at === sim.player, first = !s.told.has(type) && (yours || type === 'crescentSpent'); // what is said of it is said as it is for you
  s.phase = phase;
  s.t = 0;
  if (first) s.told.add(type);
  emit({ type, id: c.id, pos: c.flight.position.clone(), first, ...(!yours && (s.at === s.sat ? { sat: true } : { mate: s.at.id })) });
}

/**
 * `c`'s beam a step on, once it has flown. `world`: `{ sim, emit, clearOf, seen(), free(c), strike(hits, source, kind), cut(from, to, wide) }`: `free` is
 * whether its horns, cradle and gate are done, `strike` hurts the ships given and `cut` breaks the rocks a beam meets.
 */
export function stepBeam(c, world, dt) {
  const s = c.beam, { sim } = world, left = horns(c);
  s.t += dt;
  if (s.phase === null) {
    s.next -= dt;
    if (left === 0 || (c.laden?.rushed && c.laden.left > 0)) { // (hurt so far, it lets its last pods go first)
      s.due = false;
      return;
    }
    if (s.next <= 1e-9) looks(c, world);
    return;
  }
  if (s.phase === 'spent') {
    if (s.t >= BURNS.spent - 1e-9) over(c, Math.min(s.rest, everyOf(c))); // what it lost as it lay spent counts
    return;
  }
  const lost = !s.at.alive || (s.at === sim.player && !world.seen());
  if (s.phase === 'turn') {
    if (lost || left === 0 || s.t > BURNS.swingFor) return void over(c, LOOKS * 16);
    _nose.set(0, 0, -1).applyQuaternion(c.flight.quaternion);
    if (_nose.angleTo(_way.copy(s.at.flight.position).sub(c.flight.position)) > LAID) return;
    s.horns = left;
    begins(c, world, 'wind', 'crescentWinds');
    return void lay(c, world, BURNS.wind, Math.PI);
  }
  if (left < s.horns) return void ends(c, world); // a horn it burns with has gone
  if (s.phase === 'wind') {
    const more = BURNS.wind - s.t;
    lay(c, world, lost || more < BEAM.still ? null : more, BEAM.lays * dt);
    if (more > 1e-9) return;
    s.hit.clear();
    s.on = 0;
    return void begins(c, world, 'fire', 'crescentFires');
  }
  lay(c, world, lost ? null : 0, BEAM.follows * dt);
  burn(c, world);
  if (s.sat && s.meets && s.on < AT_SAT.holds && s.t >= BEAM.grows && (s.on += dt) >= AT_SAT.holds) c.laden.prey.strike(strengthOf(s.horns));
  if (s.t >= BURNS.fire - 1e-9) ends(c, world);
}

/** It looks for one to turn on, your satellite first, and does so once it has nothing else in hand. */
function looks(c, world) {
  const s = c.beam, { sim } = world, off = (f) => f.position.distanceTo(c.flight.position);
  s.next = LOOKS;
  if (c.laden && !c.laden.onSat && (c.laden.waits += LOOKS) > everyOf(c)) c.laden.onSat = true; // (nobody else has come in reach for so long)
  s.sat = satOf(c, world);
  const mark = s.sat ?? markFor(c, sim, ATTACK, { seen: world.seen(), may: (f) => off(f) >= BURNS.near && off(f) <= BURNS.reach && open(c, f.position, world), squad: true });
  s.due = mark !== null;
  if (!mark || !world.free(c)) return;
  s.due = false;
  s.at = mark;
  if (!s.sat) markFor(c, sim, ATTACK, { seen: true, may: () => true, held: true, squad: true });
  begins(c, world, 'turn', 'crescentTurns');
}

/** Its beam goes out, and it lies spent. */
function ends(c, world) {
  const s = c.beam;
  begins(c, world, 'spent', 'crescentSpent');
  s.rest = s.sat ? everyOf(c) : restAfter(c, ATTACK, everyOf(c) + BURNS.spent, world.sim.time, 0, 1, BURNS.least + BURNS.spent) - BURNS.spent;
  if (c.laden) Object.assign(c.laden, { onSat: s.sat === null, waits: 0 });
  spend(c, ATTACK); // whom it burnt at may turn on it as it lies spent
}

/** It is over, `seconds` to its next: it comes about to go round again. */
function over(c, seconds) {
  spend(c, ATTACK);
  Object.assign(c.beam, { phase: null, t: 0, at: null, sat: null, due: false, next: seconds, back: true });
}

/** Broken with its beam in hand, a step on: that is over, and it slows to `pace` as it goes to pieces. */
export function beamDies(c, pace, dt) {
  if (c.beam.phase) over(c, Infinity);
  const v = c.flight.velocity, fast = v.length();
  if (fast > pace) v.setLength(pace + (fast - pace) * Math.exp(-1.5 * dt));
}

const _beams = [], _hits = [];
/** Whoever of you and your wing is in the beam now, in what feeds it or in the light it comes out of; and the rocks in it. */
function burn(c, world) {
  beamsOf(c, _beams);
  for (const b of _beams) world.cut(b.from, b.to, b.wide);
  _hits.length = 0;
  burnt(c, world.sim.player, world.sim);
  for (const w of world.sim.wing) burnt(c, w, world.sim);
  if (_hits.length) world.strike(_hits, c.id, fireKind(c.side, c.role));
}

function burnt(c, ship, sim) {
  const s = c.beam, at = ship.flight.position;
  if (!ship.alive || ship.arrival > 0 || ship.landing || sim.time - (s.hit.get(ship.id) ?? -Infinity) < BURNS.again) return;
  let from = null;
  for (const b of _beams) if (from === null && fromLine(at, b.from, b.to) <= b.wide + ship.radius) from = b.from;
  if (from === null && s.horns > 1 && s.from.distanceTo(at) <= BEAM.meet + ship.radius) from = s.from;
  if (from === null) return;
  s.hit.set(ship.id, sim.time);
  _hits.push({ ship, amount: BURNS.harm * strengthOf(s.horns) * sim.difficulty.damage, at: at.clone(), from: from.clone().sub(at).normalize() });
}
