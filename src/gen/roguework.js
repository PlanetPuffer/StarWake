// Where the rogues are at work in their space (docs/superpowers/specs/2026-12-29-rogue-sector-design.md, section 5), as
// plain data beside a finished layout (roguespace.js): cutters at a fresh cut, a crane on the great wreck with a hauler
// under it, carriers from the cuts to that hauler, and two tugs with a ring of hull. Every place and every way of theirs is
// clear of the great pieces and of what lies loose, so none of them ever has to steer round one.
import { Quaternion, Vector3 } from 'three';
import { HULLS, middleOf, onHull } from './roguehull.js';
import { CRANE, LOOSE, PIECES, pieceSpheres } from './roguesolids.js';

/** Gangs of cutters, and how many cut in each: the ship you pass first has the most. */
export const CUTTERS = Object.freeze([3, 2, 2, 2]);
/** Places a cutter works in turn. */
export const SPOTS = 3;
/** The ring the tugs haul, and how far ahead of it and to each side they fly. */
export const RING = Object.freeze({ name: 'slice', size: 0.62, ahead: 84, beside: 26 });
/** The hauler's radius (its drawing, the freighters' tanker, is this long to each end and a little less), and how far it hangs under the crane's tip. */
export const HAULER = Object.freeze({ radius: 170, under: 205 });
/**
 * The room the hauler takes at `at`, nose along `course`: spheres in two rows that hold the tanker's cradle and globes
 * (gen/shipkit/freighters.js, in its drawing's units, a tenth of its radius).
 */
export function haulerRoom(at, course) {
  const unit = HAULER.radius / 10, nose = course.clone().normalize(), side = new Vector3().crossVectors(nose, new Vector3(0, 1, 0)).normalize();
  return [-7, -3.5, 0, 3.5, 7].flatMap((z) => [-1.6, 1.6].map((x) => ({ pos: at.clone().addScaledVector(nose, z * unit).addScaledVector(side, x * unit), radius: 2.9 * unit })));
}
const EDGE = 60;      // from the arena's edge, where a way out ends
const CARRIERS = 3;
const SEAT = 220; // nobody works or passes so near where you come in, but beyond this

const V = (a) => new Vector3(...a);
const between = (a, b, t, out) => out.copy(a).lerp(b, t);
/** How far `u` along a carrier's way ({ from, mid, to }) is, into `out`. */
export function alongWay({ from, mid, to }, u, out) {
  const a = (1 - u) ** 2, b = 2 * u * (1 - u), c = u * u;
  return out.set(a * from[0] + b * mid[0] + c * to[0], a * from[1] + b * mid[1] + c * to[1], a * from[2] + b * mid[2] + c * to[2]);
}

/** What stands in the way of `pieces` and loose things: `free(p, room)` whether nothing is within `room` of point `p`; `open(a, b, room)` the same of the line between two. */
function field(pieces, loose) {
  const at = new Vector3(), big = pieces.map((p) => ({ pos: V(p.pos), reach: p.reach, spheres: p.spheres.map((s) => ({ pos: V(s.pos), radius: s.radius })) }));
  const small = loose.map((s) => ({ pos: V(s.pos), radius: s.radius }));
  const free = (p, room) => small.every((s) => s.pos.distanceToSquared(p) >= (s.radius + room) ** 2)
    && big.every((b) => b.pos.distanceToSquared(p) >= (b.reach + room) ** 2 || b.spheres.every((s) => s.pos.distanceToSquared(p) >= (s.radius + room) ** 2));
  const open = (a, b, room) => { const n = Math.max(1, Math.ceil(a.distanceTo(b) / 12)); for (let i = 0; i <= n; i++) if (!free(between(a, b, i / n, at), room)) return false; return true; };
  return { free, open };
}

/** Where a cutter may work at the sawn end (+z) of `piece`, round its rim: `{ a, cut, from }`, the place on its edge and where the ship hangs. */
function rimOf(piece, { free, open }) {
  const h = HULLS[piece.name], [, my, mz] = middleOf(h), turn = new Quaternion(...piece.turn), at = V(piece.pos), out = [];
  const world = ([x, y, z]) => new Vector3(x * h.unit, (y - my) * h.unit, (z - mz) * h.unit).multiplyScalar(piece.size).applyQuaternion(turn).add(at);
  for (let i = 0; i < 60; i++) {
    const a = i / 60;
    let z = h.to;
    while (z > h.to - 0.06 && !(h.skin(a, z) && h.skin(a, z - 0.012))) z -= 0.004; // the edge is torn
    if (z <= h.to - 0.06) continue;
    const cut = world(onHull(h, a, z)), way = world(onHull(h, a, z, -1)).sub(cut).normalize(), astern = new Vector3(0, 0, 1).applyQuaternion(turn);
    for (const [off, back] of [[34, 24], [26, 32], [40, 14]]) {
      const from = cut.clone().addScaledVector(way, off).addScaledVector(astern, back);
      if (!free(from, 11) || !open(from, between(from, cut, 0.55, new Vector3()), 4)) continue;
      out.push({ a, cut, from });
      break;
    }
  }
  return out;
}

/** `count` cutters round `rim`, SPOTS places each, no two of them near one another; null with no room for them. */
function cuttersOn(r, rim, count, { open }) {
  const span = 0.75 / count, first = r.next(), out = [];
  for (let c = 0; c < count; c++) {
    const mine = rim.filter(({ a }) => (((a - first - c / count) % 1) + 1) % 1 < span);
    const spots = [];
    for (const s of mine) if (!spots.length || (s.from.distanceTo(spots.at(-1).from) > 16 && open(s.from, spots.at(-1).from, 7))) { spots.push(s); if (spots.length === SPOTS) break; }
    if (spots.length < 2) return null;
    out.push(spots.map(({ cut, from }) => ({ cut: cut.toArray(), from: from.toArray() })));
  }
  return out;
}

/** The crane on the great wreck, the hauler under its tip and the way out for it. */
function yard(r, wreck, arena, ground) {
  const turn = new Quaternion(...wreck.turn), up = new Vector3(0, 1, 0).applyQuaternion(turn), along = new Vector3(0, 0, 1).applyQuaternion(turn);
  const places = [-0.16, -0.08, 0, 0.08, 0.16].flatMap((z) => [-1, 1].map((side) => [r.next(), z, side])).sort((a, b) => a[0] - b[0]);
  for (const [, z, side] of places) {
    const foot = new Vector3(side * 0.12 * PIECES.half.wide, 58, z * PIECES.half.long).multiplyScalar(wreck.size).applyQuaternion(turn).add(V(wreck.pos));
    const lies = turn.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), side > 0 ? -Math.PI / 2 : Math.PI / 2)); // its jib is along its -z
    const tip = V(CRANE.tip).applyQuaternion(lies).add(foot), at = tip.clone().addScaledVector(up, -HAULER.under);
    for (const way of [1, -1]) for (const [lift, veer] of [[0, 0], [0, 0.25], [0.25, 0], [-0.25, 0], [0, 0.5], [0.4, 0.3], [-0.4, 0.3]]) {
      const course = along.clone().multiplyScalar(way).addScaledVector(up, lift).addScaledVector(new Vector3(side, 0, 0).applyQuaternion(turn), veer).normalize(), b = at.dot(course);
      const out = at.clone().addScaledVector(course, Math.sqrt(b * b + (arena - EDGE) ** 2 - at.lengthSq()) - b);
      const room = haulerRoom(at, course), run = out.clone().sub(at);
      if (room.some((s) => s.pos.length() - s.radius < SEAT || !ground.free(s.pos, s.radius + 8) || !ground.open(s.pos, s.pos.clone().add(run), s.radius + 6))) continue;
      const crane = { name: 'crane', pos: foot.toArray(), turn: lies.toArray(), size: 1 };
      crane.spheres = pieceSpheres('crane').map(([x, y, w, radius]) => ({ pos: new Vector3(x, y, w).applyQuaternion(lies).add(foot).toArray(), radius }));
      crane.reach = Math.max(...pieceSpheres('crane').map(([x, y, w, radius]) => Math.hypot(x, y, w) + radius));
      return { crane, hauler: { at: at.toArray(), up: up.toArray(), out: out.toArray(), tip: tip.toArray(), hold: at.clone().addScaledVector(up, 0.245 * HAULER.radius + 20).toArray() } };
    }
  }
  return null;
}

/** Up to CARRIERS ways from the cuts to where the hauler takes things on, each clear for a ship and the plate under it. */
function carries(r, rims, hauler, { free, open }) {
  const out = [], hold = V(hauler.hold), up = V(hauler.up), at = new Vector3(), last = new Vector3();
  const starts = rims.flatMap((rim) => rim.filter((_, i) => i % 5 === 0)).map((s) => [s.from.distanceTo(hold) + r.range(0, 200), s]).sort((a, b) => a[0] - b[0]);
  for (const [, { cut, from: near }] of starts) {
    if (out.length === CARRIERS) break;
    const from = near.clone().add(near.clone().sub(cut).multiplyScalar(0.35)), to = hold.clone().addScaledVector(up, 12 + 9 * out.length);
    if (!free(from, 16) || out.some((w) => V(w.from).distanceTo(from) < 60)) continue;
    const middle = between(from, to, 0.5, new Vector3()), across = to.clone().sub(from).cross(up).normalize();
    for (const [lift, side] of [[60, 0], [120, 0], [120, 90], [120, -90], [200, 0], [-140, 0], [200, 160], [200, -160], [300, 0]]) {
      const way = { from: from.toArray(), mid: middle.clone().addScaledVector(up, lift).addScaledVector(across, side).toArray(), to: to.toArray() };
      let clear = true;
      alongWay(way, 0, last);
      for (let i = 1; clear && i <= 50; i++) { alongWay(way, i / 50, at); clear = at.length() > SEAT && open(last, at, i > 47 ? 6 : 15); last.copy(at); }
      if (!clear) continue;
      out.push(way);
      break;
    }
  }
  return out;
}

/** The ring's way: from far out to a place by the great wreck, clear for all of it and its tugs. */
function haul(r, wreck, hauler, arena, ground) {
  const reach = Math.max(...pieceSpheres(RING.name).map(([x, y, z, s]) => Math.hypot(x, y, z) + s)) * RING.size, room = reach + 14, by = V(wreck.pos), berth = V(hauler.at), way = new Vector3();
  for (let i = 0; i < 400; i++) {
    const to = by.clone().add(way.set(r.range(-1, 1), r.range(-0.6, 0.6), r.range(-1, 1)).normalize().multiplyScalar(r.range(330, 480)));
    const from = way.set(r.range(-1, 1), r.range(-0.5, 0.5), r.range(-1, 1)).normalize().multiplyScalar(r.range(600, 1300)).clone(), dir = to.clone().sub(from), long = dir.length();
    if (long < 700 || long > 1500 || to.distanceTo(berth) < HAULER.radius + 100 || Math.max(to.length(), from.length()) > arena - reach - EDGE) continue;
    dir.divideScalar(long);
    if (way.copy(from).addScaledVector(dir, Math.min(long, Math.max(0, -from.dot(dir)))).length() < SEAT + reach) continue;
    const past = to.clone().addScaledVector(dir, RING.ahead + 20);
    if (past.length() > arena - EDGE || !ground.open(from, past, room)) continue;
    const b = past.dot(dir), edge = past.clone().addScaledVector(dir, Math.sqrt(b * b + arena * arena - past.lengthSq()) - b);
    if (!ground.open(past, edge, RING.beside + 12)) continue; // the ring laid, they fly on this way, out of the sector
    const turn = new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), dir).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), r.range(0.15, 0.4))).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), r.range(-0.3, 0.3)));
    return { from: from.toArray(), to: to.toArray(), turn: turn.toArray(), reach };
  }
  return null;
}

/**
 * The gangs' places by rng `r` in a layout of `ships` in an arena `arena` in radius: `cutters` (`[{ ship, places }]`, each
 * cutter's places `[{ cut, from }]`), `crane` (a great piece), `hauler` (`{ at, up, out, tip, hold }`), `carriers` (their
 * ways, see alongWay), `tow` (`{ from, to, turn, reach }`) and `lamps` (`[{ at, reach, power }]`), hung where they work. Null
 * where one of them has no room: the layout is thrown away.
 */
export function planWork(r, ships, arena) {
  const loose = ships.flatMap((s) => s.scrap), pieces = ships.flatMap((s) => s.pieces), ground = field(pieces, loose);
  const wreck = ships.find((s) => s.kind === 'wreck').pieces[0], place = yard(r, wreck, arena, ground);
  if (!place) return null;
  const berth = haulerRoom(V(place.hauler.at), V(place.hauler.out).sub(V(place.hauler.at)));
  const all = field([...pieces, place.crane], [...loose, ...berth.map((s) => ({ pos: s.pos.toArray(), radius: s.radius }))]), cutters = [], rims = [], lamps = [];
  const cuts = ships.map((s, ship) => ({ ship, s })).filter(({ s }) => s.kind !== 'wreck');
  for (const { ship, s } of cuts) {
    if (cutters.length === CUTTERS.length) break;
    for (const piece of s.pieces.filter((p) => /slice|bow/.test(p.name) && V(p.pos).length() > SEAT + p.reach)) {
      const rim = rimOf(piece, all), places = cuttersOn(r, rim, CUTTERS[cutters.length], all);
      if (!places) continue;
      cutters.push({ ship, places });
      rims.push(rim);
      const [x, y, z] = places[0][0].cut, high = new Vector3(0, 0.8 * 81 * piece.size, 0.4 * PIECES[piece.name].long * piece.size).applyQuaternion(new Quaternion(...piece.turn)).add(V(piece.pos));
      lamps.push({ at: [x, y, z], reach: 150, power: 1.5 }, { at: high.toArray(), reach: 170, power: 1.7 });
      break;
    }
  }
  const carriers = carries(r, rims, place.hauler, all);
  const tow = haul(r, wreck, place.hauler, arena, all);
  if (cutters.length < CUTTERS.length || carriers.length < 2 || !tow) return null;
  const turn = new Quaternion(...wreck.turn), on = (x, y, z) => new Vector3(x, y, z).multiplyScalar(wreck.size).applyQuaternion(turn).add(V(wreck.pos)).toArray();
  lamps.push({ at: V(place.hauler.tip).addScaledVector(V(place.hauler.up), -5).toArray(), reach: 160, power: 1.8 }, { at: on(-40, 40, -230), reach: 150, power: 1.5 }, { at: on(30, 30, 210), reach: 150, power: 1.5 });
  return { cutters, ...place, carriers, tow, lamps };
}

/** The plates the gangs hold, a loose thing each once let go: the carriers' first, in the paint of the ships they are off, the last the one on the crane's hook. */
export function heldBy({ ships, work }) {
  const wreck = ships.find((s) => s.kind === 'wreck').tint, turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2).toArray(), { half } = LOOSE.plate;
  return [...work.carriers.map((_, i) => ships[work.cutters[i % work.cutters.length].ship].tint), wreck].map((tint, i, all) => {
    const size = i === all.length - 1 ? 0.62 : 0.42;
    return { pos: [0, 0, 0], radius: Math.hypot(...half) * size, axis: [0, 1, 0], spin: 0, variant: null, satellite: null, litter: { kind: 'plate', turn, size, half: half.map((h) => h * size), tint } };
  });
}

/** The ring the tugs haul, as a great piece of the world's that `move(x, y, z)` moves: about the origin until they have it. */
export function createRing({ turn, reach }) {
  const q = new Quaternion(...turn), pos = new Vector3(), whole = { name: RING.name };
  const spheres = pieceSpheres(RING.name).map(([x, y, z, r]) => ({ pos: new Vector3(x, y, z).multiplyScalar(RING.size).applyQuaternion(q), radius: r * RING.size, hp: Infinity, hpMax: Infinity, alive: true, whole }));
  return { pos, radius: reach, reach, spheres, move(x, y, z) { pos.x += x; pos.y += y; pos.z += z; for (const s of spheres) { s.pos.x += x; s.pos.y += y; s.pos.z += z; } } };
}
