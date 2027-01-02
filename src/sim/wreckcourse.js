// The course of a great ship among the great pieces of a dead fleet (the prison barge in the rogues' space: docs/superpowers/specs/2026-12-29-prison-barge-design.md).
// In open space it flies legs round the player wherever they are (course.js). Here nine places in ten at the wrecks' own level would not hold a
// hull as long as the barge's, and no wreck breaks. So it goes from berth to berth: places where it can come round, whichever way it lies, over the
// wrecks, under them and between, each reached by a straight way that is clear for the whole of it. All of them hang together: a berth no way
// leads to is none. From one it takes the way that suits a leg past the player best; where none it can reach passes near them, it is on its way
// there round the outside, from berth to berth, the way that takes it least long. Nobody is out of its reach for good, over the wrecks or under them; and
// with all of yours out of its reach it makes haste, so that nobody waits long for it, eased again before anyone is in reach.
// Its spec's `among`: `{ long, wide, over, under, berth, comes, haste }`, how far it reaches from its middle, half its beam, how far it stands over and hangs under its middle, how
// far off a piece it passes, how much more room than its own length it asks to come round in; and its
// `haste`: `most`, its speed then on the straight, `turns`, how much sooner it is through a turn as wide as ever, both wholly from `over` more than `beyond` off all of yours, counted as near as they could be `soon` seconds on. What it keeps clear of so does not move: the pieces, the hauler where
// it lies (once that flies off, ai.js avoidance) and the whole way the ring is hauled along. So its berths and the ways between them are laid out once, and nothing is drawn.
import { Vector3 } from 'three';
import { HAULER } from '../gen/roguework.js';
import { CLIMB_MOST, forwardOf } from './flight.js';
import { BERTH, CORNER, REST, pace, passes, sideOfLeg, toward } from './course.js';

/** How far over and under the arena's middle there are berths, how far apart on the level, and how far past the arena's edge its middle may go on its way round. */
const LEVELS = Object.freeze([0, -150, 150, -300, 300, -450, 450, -600, 600, -750, 750, -900, 900]);
const APART = 150, STATIONS = 300, PAST = 35;
const ROUND = Object.freeze([185, 335]), CUT = 0.01; // …or so far, where more than this share of its berths would else be cut off from the rest: there a way leads round
const LINK = 800;   // a berth no station sees is reached by way of another no farther off than this
const THERE = 45, SPARE = 50; // it is at its berth so near its middle, and from no farther off every way out of it is clear
const NEAR = 1.3;   // a way that passes within so many times its spec's `reach` of the player suits; or, with no berth so near, the nearest and this much farther…
const MORE = 200;
const ONTO = 300;   // it steers for its way so far on
const LEAST = 500;  // it would go this far at least before it comes round again…
const BESIDE = 600; // …and pass them no farther off than this
const PARKED = 35, BOW = 0.8, STOPS = 200, WAITS = 5; // one who goes slower than this before its bow (from this share of its length off its middle, to so far past it) it waits for so long, then comes on slowly: nobody holds it where it is
/** What a berth costs: for a whole reach too near them or too far, for 300 off their level (less under them: more of its guns see up than down), for a way over them, for one too far off or too short, for showing the same side again, and for coming all the way round. */
const COSTS = Object.freeze({ reach: 8, over: 1, under: 0.75, crowds: 12, far: 3, short: 2, side: 0.4, round: 0.6 });

const EASES = 0.8, SETTLES = 3; // in haste it eases for a turn at this share of what its engines can; s a turn takes besides the turning, for the way round to be told in time
const PITCHED = Math.tan(CLIMB_MOST); // it climbs and dives as steeply as a great ship may; its ends stand so much higher and lower for every unit off its middle
/** Whether something `r` round (dx, dy, dz) off the middle of a ship of `among`'s height, `wide` to every side of it whichever way it lies, is clear of it by its berth. */
function off({ over, under, berth }, wide, dx, dy, dz, r) {
  const out = Math.hypot(dx, dz), lift = PITCHED * Math.min(out, wide);
  return Math.hypot(Math.max(0, out - wide), Math.max(0, dy > 0 ? dy - over - lift : -dy - under - lift)) >= r + berth;
}
const nets = new WeakMap(); // by the pieces of a sector
/** What stands in `sim`'s sector for good, each `{ pos, reach, spheres }`: the great pieces, and in the rogues' litter the hauler, and the way the ring is hauled along. */
function standing({ greatPieces, plan }) {
  if (!plan.litter) return greatPieces; // a nebula's lighthouse
  const { tow, hauler } = plan.litter.work, from = new Vector3(...tow.from), to = new Vector3(...tow.to), n = Math.ceil(from.distanceTo(to) / tow.reach), at = new Vector3(...hauler.at);
  const lane = Array.from({ length: n + 1 }, (_, i) => ({ pos: from.clone().lerp(to, i / n), radius: 1.12 * tow.reach })); // (so far apart, they cover the lane between them too)
  return [...greatPieces.filter((p) => !p.move), { pos: at, reach: HAULER.radius, spheres: [{ pos: at, radius: HAULER.radius }] },
    { pos: from.clone().lerp(to, 0.5), reach: from.distanceTo(to) / 2 + 2 * tow.reach, spheres: lane }];
}
const stands = (sim) => net(sim).stands;
/** Whether a ship of `among`'s size, `wide` to every side of its middle (x, y, z) however it lies there, is clear of all that stands. */
export function clearOfPieces(sim, among, wide, x, y, z, all = stands(sim)) {
  for (const { pos, reach, spheres } of all) {
    if (off(among, wide, pos.x - x, pos.y - y, pos.z - z, reach)) continue;
    for (const s of spheres) if (!off(among, wide, s.pos.x - x, s.pos.y - y, s.pos.z - z, s.radius)) return false;
  }
  return true;
}
const _ahead = new Vector3(), _aside = new Vector3(), _over = new Vector3(), _by = new Vector3();
/** Whether the whole of it is clear all the way as it goes straight from `from` to `to`, with `more` room than its berth. */
export function wayClear(sim, among, from, to, more = 0, all = stands(sim)) {
  const long = _ahead.copy(to).sub(from).length(), { over, under, wide, berth } = among;
  _aside.set(_ahead.z, 0, -_ahead.x).normalize();
  _over.crossVectors(_ahead.divideScalar(long || 1), _aside);
  const gap = (pos) => {
    const on = _by.copy(pos).sub(from).dot(_ahead), up = _by.dot(_over);
    return Math.hypot(Math.max(0, -among.long - on, on - long - among.long), Math.max(0, Math.abs(_by.dot(_aside)) - wide), Math.max(0, up - over, -up - under)) - berth - more;
  };
  for (const { pos, reach, spheres } of all) if (gap(pos) < reach && spheres.some((s) => gap(s.pos) < s.radius)) return false;
  return true;
}
/** Whether it could go from `from` to `to` as steeply as it climbs, the turn at each end left out. */
const gentle = (from, to, spare = 0) => { const flat = Math.hypot(to.x - from.x, to.z - from.z) - spare; return flat >= 2 * CORNER && Math.abs(to.y - from.y) <= PITCHED * (flat - CORNER); };

/**
 * `{ stands, berths, stations, ways }`: what stands there; every berth, `[Vector3]`; the few of them, wide apart, its long ways round go by; and from each of those the ways to others,
 * `[{ to, dir (level, of length 1), far }]`. Laid out the first time it is asked for `among`.
 */
function net(sim, among) {
  let its = nets.get(sim.greatPieces);
  if (!its) nets.set(sim.greatPieces, its = { stands: standing(sim), berths: null, stations: null, ways: null });
  if (among && !its.berths) layOut(sim, among, its);
  return its;
}
function layOut(sim, among, its) {
  const all = [], some = [], wide = among.long + among.comes;
  /** Calls `fn` with each place where it can come round `apart` from the next, from `least` to `most` off the arena's middle. */
  const each = (apart, least, most, fn) => {
    const first = -STATIONS * Math.ceil(most / STATIONS);
    for (const y of LEVELS) for (let x = first; x <= most; x += apart) for (let z = first; z <= most; z += apart) {
      const far = Math.hypot(x, y, z);
      if (far <= least || far > most || !clearOfPieces(sim, among, wide, x, y, z, its.stands)) continue;
      const at = new Vector3(x, y, z);
      if (sim.bodies.every((b) => at.distanceTo(b.pos) - b.clear > wide)) fn(at);
    }
  };
  each(APART, -1, sim.plan.arena + PAST, (at) => (at.x % STATIONS || at.z % STATIONS ? all : some).push(at));
  const joined = (a, b) => gentle(a, b, SPARE) && wayClear(sim, among, a, b, SPARE, its.stands);
  const ways = [], part = [], partOf = (i) => { while (part[i] !== i) i = part[i] = part[part[i]]; return i; };
  const station = (i) => { // the ways between `some[i]` and those before it
    ways.push([]);
    part.push(i);
    for (let k = 0; k < i; k++) {
      if (!joined(some[i], some[k])) continue;
      const dir = some[k].clone().sub(some[i]).setY(0), far = dir.length();
      dir.divideScalar(far);
      ways[i].push({ to: k, dir, far });
      ways[k].push({ to: i, dir: dir.clone().negate(), far });
      part[partOf(i)] = partOf(k);
    }
    return i;
  };
  for (let i = 0; i < some.length; i++) station(i);
  const by = [], alone = []; // each other berth, and a station it has a way to; one that joins two parts else apart is a station itself
  for (const b of all) {
    const has = new Map();
    some.forEach((s, i) => { if (!has.has(partOf(i)) && joined(b, s)) has.set(partOf(i), i); });
    if (has.size > 1) station(some.push(b) - 1);
    else (has.size ? by : alone).push([b, [...has.values()][0]]);
  }
  for (let more = true; more;) { // …and so is one by way of which another is reached that no station sees
    more = false;
    for (let n = alone.length - 1; n >= 0; n--) {
      const [b] = alone[n], over = by.find(([c]) => b.distanceTo(c) <= LINK && joined(b, c));
      if (!over) continue;
      if (some[over[1]] !== over[0]) over[1] = station(some.push(over[0]) - 1);
      by.push([b, over[1]]);
      alone.splice(n, 1);
      more = true;
    }
  }
  const main = () => { const size = some.map(() => 0); some.forEach((_, i) => size[partOf(i)]++); return size.indexOf(Math.max(...size)); };
  // Those that hang together, the most of them: one cut off from the rest is no berth.
  const kept = () => { const whole = main(); return [...some.keys()].filter((i) => partOf(i) === whole); };
  const others = () => { const whole = main(); return by.filter(([b, i]) => partOf(i) === whole && !some.includes(b)).map(([b]) => b); };
  let past = PAST;
  for (const out of ROUND) {
    if (kept().length + others().length >= (1 - CUT) * (some.length + by.length + alone.length)) break;
    each(STATIONS, sim.plan.arena + past, sim.plan.arena + out, (at) => station(some.push(at) - 1));
    past = out;
  }
  const stations = kept(), now = new Map(stations.map((i, k) => [i, k]));
  its.stations = stations.map((i) => some[i]);
  its.ways = stations.map((i) => ways[i].map((w) => ({ ...w, to: now.get(w.to) })));
  its.berths = [...its.stations, ...others()];
}
/** Every berth of `sim`'s sector for a ship of `among`'s size: `[Vector3]`. */
export const berthsOf = (sim, among) => net(sim, among).berths;

/** How long it takes in all haste over a straight way `far` long, off one turn and into the next; and over a turn by `by`, the cosine of its angle. */
const straight = (far, { turn, among: { haste: { most, turns } } }, accel) => {
  const over = (2 * accel * turns * turns * EASES) / (1 + EASES), slow = turn * turns, top = Math.min(most, Math.sqrt(slow * slow + over * far)); // gaining speed and losing it again, as far as it goes
  return (2 * (top - slow)) / over + (far - (top * top - slow * slow) / over) / top;
};
const turned = (by, { among: { haste } }, yawRate) => SETTLES + Math.acos(Math.max(-1, Math.min(1, by))) / (yawRate * haste.turns);

/** How far along the straight way from `a` to `b`, 0 to 1, it comes within `near` of `mark`, or 2 if it does not. */
function comesNear(a, b, mark, near) {
  _by.copy(b).sub(a);
  const long = _by.lengthSq(), on = _over.copy(mark).sub(a).dot(_by) / long, room = near * near - _over.addScaledVector(_by, -on).lengthSq(), first = on - Math.sqrt(Math.max(0, room) / long);
  return room < 0 || first > 1 || on + Math.sqrt(room / long) < 0 ? 2 : Math.max(0, first);
}
/**
 * The ways round till within `near` of `mark`: `long(from, k, dir, far)`, the seconds they take one that comes from `from` to station `k` on the way `dir`, `far` long, and `on(from, k, dir)`, the stations it goes by
 * after that. The turn there is told as it is, those after it as square ones.
 */
function waysTo(its, mark, near, spec, { accel, yawRate }) {
  const { stations, ways } = its, square = turned(0, spec, yawRate);
  its.takes ??= ways.map((from) => from.map(({ far }) => straight(far, spec, accel)));
  const ends = ways.map((from, k) => from.map(({ to }) => comesNear(stations[k], stations[to], mark, near))); // how far along each it is there, or past 1
  const left = stations.map(() => Infinity), via = stations.map(() => -1), open = new Set(left.keys()); // from each station: the least time, and the station next on it
  its.takes.forEach((times, k) => times.forEach((time, i) => { if (ends[k][i] <= 1 && ends[k][i] * time < left[k]) { left[k] = ends[k][i] * time; via[k] = ways[k][i].to; } }));
  const last = left.slice();
  for (;;) { // the station with least left, whose is known then, and what the others have left by way of it
    let at = -1;
    for (const k of open) if (left[k] < Infinity && (at < 0 || left[k] < left[at])) at = k;
    if (at < 0) break;
    open.delete(at);
    ways[at].forEach(({ to }, i) => { const long = its.takes[at][i] + square + left[at]; if (long < left[to]) { left[to] = long; via[to] = at; } });
  }
  const best = [Infinity, -1]; // of the ways out of `k` for one come to it on the way `dir`: how long, and which
  const after = (k, dir) => {
    best[0] = Infinity;
    ways[k].forEach((w, i) => { const long = turned(dir.dot(w.dir), spec, yawRate) + (ends[k][i] > 1 ? its.takes[k][i] + square + left[w.to] : ends[k][i] * its.takes[k][i]); if (long < best[0]) { best[0] = long; best[1] = i; } });
    return best;
  };
  return {
    long(from, k, dir, far) { const end = comesNear(from, stations[k], mark, near), time = straight(far, spec, accel); return end > 1 ? time + after(k, dir)[0] : end * time; },
    on(from, k, dir) {
      if (comesNear(from, stations[k], mark, near) <= 1) return [];
      const i = after(k, dir)[1], route = [];
      if (i < 0) return route;
      for (let n = ways[k][i].to, there = ends[k][i] <= 1; ; n = via[n]) {
        route.push(stations[n]);
        if (there) return route;
        there = left[n] === last[n];
      }
    },
  };
}

const _nose = new Vector3(), _way = new Vector3(), _back = new Vector3(), _p = new Vector3();
/** The berth to go to next, `{ at, side }`, or null with none in reach from where it is. */
function next(course, ship, mark, spec, params, sim) {
  const f = ship.flight, from = f.position, { among } = spec, clear = spec.wide + BERTH, C = COSTS, its = net(sim, among), wheel = spec.turn / params.yawRate;
  forwardOf(f.quaternion, _nose);
  const near = Math.max(NEAR * spec.reach, its.berths.reduce((least, b) => Math.min(least, b.distanceTo(mark)), Infinity) + MORE), ranked = [];
  its.berths.forEach((at, k) => {
    _way.copy(at).sub(from).setY(0).normalize();
    const off = _nose.angleTo(_way);
    if (!gentle(from, at, (1 - Math.cos(off)) * wheel)) return; // (it gains no height towards it as it comes round)
    const flat = Math.hypot(at.x - from.x, at.z - from.z), up = at.y - mark.y, by = passes(from, at, mark), away = at.distanceTo(mark);
    const side = sideOfLeg(_way, _back.copy(from).sub(mark));
    ranked.push({ at, k, side, flat, away, off, way: _way.clone(), cost: (C.reach * Math.abs(away - spec.reach)) / spec.reach + ((up > 0 ? C.over : C.under) * Math.abs(up)) / 300 + (C.crowds * Math.max(0, clear - by)) / clear
      + (C.far * Math.max(0, by - BESIDE)) / BESIDE + (C.short * Math.max(0, LEAST - flat)) / LEAST + (side === course.shown ? C.side : 0) + (C.round * off) / Math.PI });
  });
  const open = ({ at }) => wayClear(sim, among, from, at), suits = ranked.filter((r) => r.away <= near).sort((a, b) => a.cost - b.cost).find(open);
  if (suits) return suits;
  // None near them in reach: on the way round to one, by the way laid out for them where they still are.
  const [then] = course.route;
  if (then && course.sought.distanceTo(mark) < spec.moved && gentle(from, then) && open({ at: then })) {
    course.route.shift();
    return { at: then, side: sideOfLeg(_way.copy(then).sub(from).setY(0), _back.copy(from).sub(mark)) };
  }
  const { stations } = its, by = waysTo(its, mark, Math.max(among.haste.beyond - 20, stations.reduce((least, b) => Math.min(least, b.distanceTo(mark)), Infinity) + MORE), spec, params);
  const first = ranked.filter((r) => r.k < stations.length).map((r) => ({ ...r, long: turned(Math.cos(r.off), spec, params.yawRate) + by.long(from, r.k, r.way, r.flat) })).sort((a, b) => a.long - b.long).find(open) ?? null;
  course.route = first ? by.on(from, first.k, first.way) : [];
  course.sought.copy(mark);
  return first;
}

/** Into `dir` the way to steer from `at` for the straight way of its leg, back onto that from wherever its turn has swung it, for that is what is clear; returns how far on the level its berth is. */
function along({ start, to, dir }, at) {
  _way.copy(to).sub(start);
  const long = _way.length(), on = Math.max(0, _p.copy(at).sub(start).dot(_way) / (long || 1));
  toward(at, _p.copy(start).addScaledVector(_way, Math.min(1, (on + ONTO) / (long || 1))), dir, PITCHED);
  return Math.hypot(to.x - at.x, to.z - at.z);
}
const hasty = (from, to, haste) => from + (to - from) * haste;
/** How far `at` is past `beyond` of `one` of yours, wherever they could be `soon`, in shares of `over`. */
const awayFrom = (at, { flight: { position, velocity } }, { beyond, over, soon }) => (at.distanceTo(position) - soon * velocity.length() - beyond) / over;
/** How far it makes haste, 0 to 1, where it is, `at`: wholly with all of yours `beyond` it and `over` more, not at all once one is, or soon will be, within `beyond`; nor with you down, for then it is on its way to nobody. */
function hasteAt(at, haste, sim) {
  if (!sim.player.alive) return 0;
  let least = Math.min(1, awayFrom(at, sim.player, haste));
  for (const w of sim.wing) if (w.alive) least = Math.min(least, awayFrom(at, w, haste));
  return Math.max(0, least);
}
/** `flight`, how it flies, at `haste` into `out`: it turns no tighter than ever, only sooner through it. `races`: it is faster than it ever is without; it sheds that with all its engines have. */
function hurried(out, flight, haste, { most, turns }, races) {
  const quick = hasty(1, turns, haste), pulls = races ? turns : quick;
  Object.assign(out, flight, { pitchRate: flight.pitchRate * quick, yawRate: flight.yawRate * quick, rollRate: flight.rollRate * quick, accel: flight.accel * pulls * pulls, maxSpeed: hasty(flight.maxSpeed, most, haste) });
  return out;
}

/**
 * `ship`'s course a step on round the player at `mark`, as course.js stepCourse's: sets `dir`, the way to steer, and `speed`. A new leg begins as the last is flown out, and,
 * where it has room to come round, once the player has gone `moved` from where it found them or come into its way, as the boss's phase (with someone in its reach) or its `spec` changes, and as its point is missed.
 * With all of yours out of its reach it makes haste: `flies`, how it flies then (null: as ever), by `haste`; none while `steady`.
 */
export function stepAmong(course, ship, mark, going, spec, flight, sim, dt) {
  const { position: at, quaternion, velocity } = ship.flight;
  course.age += dt;
  course.haste = course.steady ? 0 : hasteAt(at, spec.among.haste, sim);
  const fast = velocity.length() > flight.maxSpeed;
  course.flies = course.haste > 0 || fast ? hurried(course.hasty, flight, course.haste, spec.among.haste, fast) : null;
  const params = course.flies ?? flight, slow = spec.turn * hasty(1, spec.among.haste.turns, course.haste);
  let left = along(course, at);
  const crossed = passes(at, _p.copy(at).addScaledVector(course.dir, left), mark) < spec.wide + BERTH && _back.copy(mark).sub(at).dot(course.dir) > 0;
  const missed = left < (2 * slow) / params.yawRate && forwardOf(quaternion, _nose).dot(course.dir) < 0;
  const done = course.spec !== spec || left < THERE, stale = missed || crossed || (course.phase !== ship.phase && course.haste === 0) || course.from.distanceTo(mark) > spec.moved;
  const races = velocity.length() > 1.5 * slow && course.haste > 0;
  // (in her haste she brakes for a new way only where, slowed, she will have room to come round to it: braking first and looking after, she slowed and opened up again for nothing)
  const coast = races ? (velocity.lengthSq() - (1.5 * slow) ** 2) / (2 * params.accel) : 0;
  const room = () => clearOfPieces(sim, spec.among, ship.radius, at.x + course.dir.x * coast, at.y + course.dir.y * coast, at.z + course.dir.z * coast);
  const due = (done || (stale && (!races || room()))) && course.age > (course.legs === 0 || (done && !course.draws) ? 0 : REST);
  if (due && (done || !races)) {
    course.age = 0;
    const to = done || clearOfPieces(sim, spec.among, ship.radius, at.x, at.y, at.z) ? next(course, ship, mark, spec, flight, sim) : null;
    course.draws = to === null && done; // from where it is, short of its berth's middle, no way is clear: it draws up to that, whence there is one
    if (to) {
      Object.assign(course, { shown: to.side, spec, phase: ship.phase, slow: true });
      course.to.copy(to.at);
      course.from.copy(mark);
      course.legs++;
      course.start.copy(at);
      left = along(course, at);
    }
  }
  pace(course, spec, at, forwardOf(quaternion, _nose), mark, left);
  const ahead = _back.copy(mark).sub(at).dot(course.dir), parked = crossed && going.length() < PARKED && ahead > BOW * ship.radius && ahead < ship.radius + STOPS;
  course.waited = parked ? course.waited + dt : 0;
  // (due a new leg halfway along one, it is through its haste first: it would come round far wider than it has room for)
  if (course.flies) course.speed = course.run && !due ? Math.min(hasty(spec.run, spec.among.haste.most, course.haste), Math.sqrt(slow * slow + 2 * EASES * params.accel * Math.max(0, left - CORNER))) : slow;
  if (parked && course.waited < WAITS) course.speed = 0;
  else if (parked || course.draws) course.speed = Math.min(course.speed, spec.slow);
}
