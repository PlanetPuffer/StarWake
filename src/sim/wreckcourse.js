// The course of a great ship among the great pieces of a dead fleet (the prison barge in the rogues' space: docs/superpowers/specs/2026-12-29-prison-barge-design.md).
// In open space it flies legs round the player wherever they are (course.js). Here nine places in ten at the wrecks' own level would not hold a
// hull a kilometre long, and no wreck breaks. So it goes from berth to berth: places where it can come round, whichever way it lies, over the
// wrecks, under them and between, each reached by a straight way that is clear for the whole of it. All of them hang together: a berth no way
// leads to is none. From one it takes the way that suits a leg past the player best; where none it can reach passes near them, it is on its way
// there round the outside, from berth to berth, the shortest way. Nobody is out of its reach for good, over the wrecks or under them.
// Its spec's `among`: `{ long, wide, over, under, berth, comes }`, how far it reaches from its middle, half its beam, how far it stands over and hangs under its middle, how
// far off a piece it passes, how much more room than its own length it asks to come round in. What it keeps clear of never moves: the pieces, the hauler where
// it lies and the whole way the ring is hauled along. So its berths and the ways between them are laid out once, and nothing is drawn.
import { Vector3 } from 'three';
import { HAULER } from '../gen/roguework.js';
import { forwardOf } from './flight.js';
import { BERTH, CORNER, REST, pace, passes, sideOfLeg, toward } from './course.js';

/** How far over and under the arena's middle there are berths, how far apart on the level, and how far past the arena's edge its middle may go on its way round. */
const LEVELS = Object.freeze([0, -150, 150, -300, 300, -450, 450, -600, 600, -750, 750, -900, 900]);
const APART = 150, PAST = 35;
const LINK = 800;   // berths farther apart than this are joined by way of others, where there are such ways
const THERE = 45, SPARE = 50; // it is at its berth so near its middle, and from no farther off every way out of it is clear
const NEAR = 1.3;   // a way that passes within so many times its spec's `reach` of the player suits; or, with no berth so near, the nearest and this much farther…
const MORE = 200;
const LEAST = 500;  // it would go this far at least before it comes round again…
const BESIDE = 600; // …and pass them no farther off than this
const PARKED = 35, BOW = 0.8, STOPS = 200, WAITS = 5; // one who goes slower than this before its bow (from this share of its length off its middle, to so far past it) it waits for so long, then comes on slowly: nobody holds it where it is
/** What a berth costs: for a whole reach too near them or too far, for 300 off their level (less under them: more of its guns see up than down), for a way over them, for one too far off or too short, for showing the same side again, and for coming all the way round. */
const COSTS = Object.freeze({ reach: 8, over: 1, under: 0.75, crowds: 12, far: 3, short: 2, side: 0.4, round: 0.6 });

const STEEPEST = Math.tan((15 * Math.PI) / 180); // as course.js toward climbs
const PITCHED = Math.tan((18 * Math.PI) / 180); // flight.js CLIMB_MOST: its ends stand so much higher and lower for every unit off its middle
/** Whether something `r` round (dx, dy, dz) off the middle of a ship of `among`'s height, `wide` to every side of it whichever way it lies, is clear of it by its berth. */
function off({ over, under, berth }, wide, dx, dy, dz, r) {
  const out = Math.hypot(dx, dz), lift = PITCHED * Math.min(out, wide);
  return Math.hypot(Math.max(0, out - wide), Math.max(0, dy > 0 ? dy - over - lift : -dy - under - lift)) >= r + berth;
}
const nets = new WeakMap(); // by the pieces of a sector
/** What stands in `sim`'s sector for good, each `{ pos, reach, spheres }`: the great pieces, the hauler, and the way the ring is hauled along. */
function standing({ greatPieces, plan }) {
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
const gentle = (from, to, spare = 0) => { const flat = Math.hypot(to.x - from.x, to.z - from.z) - spare; return flat >= 2 * CORNER && Math.abs(to.y - from.y) <= STEEPEST * (flat - CORNER); };

/** `{ stands, berths, links }`: what stands there, every berth, `[Vector3]`, and from each the berths near it with a clear way to them, `[[k, how far]]`. Laid out the first time it is asked for `among`. */
function net(sim, among) {
  let its = nets.get(sim.greatPieces);
  if (!its) nets.set(sim.greatPieces, its = { stands: standing(sim), berths: null, links: null });
  if (among && !its.berths) layOut(sim, among, its);
  return its;
}
function layOut(sim, among, its) {
  const all = [], most = sim.plan.arena + PAST, wide = among.long + among.comes, first = -APART * Math.ceil(most / APART);
  for (const y of LEVELS) for (let x = first; x <= most; x += APART) for (let z = first; z <= most; z += APART) {
    if (Math.hypot(x, y, z) > most || !clearOfPieces(sim, among, wide, x, y, z, its.stands)) continue;
    const at = new Vector3(x, y, z);
    if (sim.bodies.every((b) => at.distanceTo(b.pos) - b.clear > wide)) all.push(at);
  }
  const links = all.map(() => []), part = all.map((_, i) => i), partOf = (i) => { while (part[i] !== i) i = part[i] = part[part[i]]; return i; };
  const join = (i, k, far) => {
    if (!gentle(all[i], all[k], SPARE) || !wayClear(sim, among, all[i], all[k], SPARE, its.stands)) return;
    links[i].push([k, far]);
    links[k].push([i, far]);
    part[partOf(i)] = partOf(k);
  };
  const longer = [];
  for (let i = 0; i < all.length; i++) for (let k = 0; k < i; k++) {
    const far = all[i].distanceTo(all[k]);
    if (far <= LINK) join(i, k, far);
    else longer.push([i, k, far]);
  }
  for (const [i, k, far] of longer) if (partOf(i) !== partOf(k)) join(i, k, far); // …what no short ways join
  // Those that hang together, the most of them: one cut off from the rest is no berth.
  const size = new Map();
  for (let i = 0; i < all.length; i++) size.set(partOf(i), (size.get(partOf(i)) ?? 0) + 1);
  const main = [...size].reduce((a, b) => (b[1] > a[1] ? b : a))[0], kept = [...all.keys()].filter((i) => partOf(i) === main);
  const now = new Map(kept.map((i, k) => [i, k]));
  its.berths = kept.map((i) => all[i]);
  its.links = kept.map((i) => links[i].map(([k, far]) => [now.get(k), far]));
}
/** Every berth of `sim`'s sector for a ship of `among`'s size: `[Vector3]`. */
export const berthsOf = (sim, among) => net(sim, among).berths;

/** How far it is by the ways between them from each berth to the nearest of those within `near` of `mark`. */
function farFrom({ berths, links }, mark, near) {
  const far = berths.map((b) => (b.distanceTo(mark) <= near ? 0 : Infinity)), open = new Set(far.keys());
  for (;;) {
    let at = -1;
    for (const i of open) if (far[i] < Infinity && (at < 0 || far[i] < far[at])) at = i;
    if (at < 0) return far;
    open.delete(at);
    for (const [k, long] of links[at]) far[k] = Math.min(far[k], far[at] + long);
  }
}

const _nose = new Vector3(), _way = new Vector3(), _back = new Vector3(), _p = new Vector3();
/** The berth to go to next, `{ at, side }`, or null with none in reach from where it is. */
function next(course, ship, mark, spec, sim) {
  const f = ship.flight, from = f.position, { among } = spec, clear = spec.wide + BERTH, C = COSTS, its = net(sim, among);
  forwardOf(f.quaternion, _nose);
  const near = Math.max(NEAR * spec.reach, its.berths.reduce((least, b) => Math.min(least, b.distanceTo(mark)), Infinity) + MORE), ranked = [];
  its.berths.forEach((at, k) => {
    if (!gentle(from, at)) return;
    const flat = Math.hypot(at.x - from.x, at.z - from.z), up = at.y - mark.y, by = passes(from, at, mark), away = at.distanceTo(mark);
    _way.copy(at).sub(from).setY(0).normalize();
    const side = sideOfLeg(_way, _back.copy(from).sub(mark));
    ranked.push({ at, k, side, flat, away, cost: (C.reach * Math.abs(away - spec.reach)) / spec.reach + ((up > 0 ? C.over : C.under) * Math.abs(up)) / 300 + (C.crowds * Math.max(0, clear - by)) / clear
      + (C.far * Math.max(0, by - BESIDE)) / BESIDE + (C.short * Math.max(0, LEAST - flat)) / LEAST + (side === course.shown ? C.side : 0) + (C.round * _nose.angleTo(_way)) / Math.PI });
  });
  const open = ({ at }) => wayClear(sim, among, from, at), suits = ranked.filter((r) => r.away <= near).sort((a, b) => a.cost - b.cost).find(open);
  if (suits) return suits;
  const far = farFrom(its, mark, near); // none near them in reach: on the way round to one
  return ranked.map((r) => ({ ...r, long: r.flat + far[r.k] })).sort((a, b) => a.long - b.long).find(open) ?? null;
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
  const done = course.spec !== spec || left < THERE, stale = missed || crossed || course.phase !== ship.phase || course.from.distanceTo(mark) > spec.moved;
  if ((done || stale) && course.age > (course.legs === 0 || (done && !course.draws) ? 0 : REST)) {
    course.age = 0;
    const to = done || clearOfPieces(sim, spec.among, ship.radius, at.x, at.y, at.z) ? next(course, ship, mark, spec, sim) : null;
    course.draws = to === null && done; // from where it is, short of its berth's middle, no way is clear: it draws up to that, whence there is one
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
  if (parked && course.waited < WAITS) course.speed = 0;
  else if (parked || course.draws) course.speed = Math.min(course.speed, spec.slow);
}
