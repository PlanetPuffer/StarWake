// The drones of the Compact's destroyer (the destroyers' design, §5, C5): three in a rack on either flank. Someone close, a rack lets its three out; each goes to a
// place of its own by its ship, hangs there and fires at whoever is nearest. No passes, no ramming, no formation. A rack fills again once its last is gone, never once it is
// shot off. They are enemies of the role `deckdrone`, moved here and not by ai.js; the world steps them and makes them (world.js railIo).
import { DECK_DRONE_UNIT, DRONE_GUN } from '../gen/warships/swarm.js';
import { dishStands } from './destroyer.js';
import { Quaternion, Vector3 } from 'three';

/**
 * Someone within `near` of it for `waits` s (`blind`: once its dish is gone), a full rack's lamps light for `lights` s and its drones leave, the other's no sooner than `apart` s after. Each slides straight `out` of its cell (from its
 * ship's middle, clear of all its hull as that turns), then flies to its place, `off` from the middle, at `speed` beside its ship, and sways `sways` about it. It turns at `turn` radians a second, fires first `first` s
 * after it is there and then `every` s, at the nearest within `reach` of it. The rack is full `again` s after its last is gone, the new ones on their way up for the last `rises`.
 */
export const DRONES = Object.freeze({
  hull: 62, near: 350, waits: 1.5, blind: Object.freeze({ near: 500, waits: 0.5 }), lights: 0.8, apart: 10, again: 20, rises: 3, out: 66, speed: 45, off: Object.freeze([102, 150]), sways: 5, turn: 1.5, first: 2, every: 3.2, reach: 350,
  bolt: Object.freeze({ damage: 2, speed: 220, spread: 2 }), radius: 4.15, muzzle: DRONE_GUN * DECK_DRONE_UNIT,
  lean: 0.0633, // the racks stand along the hull's side, which draws in to the stern: their cells face so far aft (radians)
  cells: Object.freeze([[5.31, -0.15, 0.314], [5.18, -0.15, 2.364], [5.05, -0.15, 4.414]].map(([x, y, z]) => Object.freeze([x * 5, y * 5, z * 5]))), // a right rack's (as they are drawn: gen/shipkit/destroyers.js MUZZLES); the left's the other way
});
const SIDES = Object.freeze([1, -1]), NAMES = Object.freeze(['rack-r', 'rack-l']), OVER = 1e-9, EASE = 2, AIMED = Math.cos(0.12), KEEPS = 60;
/** The ways a rack's three may go, bow to stern, in their ship's frame (a right rack's): each above, level and below. */
const WAYS = [[-0.75, 0], [0, 0], [0.75, 0]].map(([z]) => [0.55, -0.55, 0.05].map((y) => new Vector3(1, y, z).normalize()));
const _v = new Vector3(), _to = new Vector3(), _at = new Vector3(), _q = new Quaternion(), _look = new Quaternion(), FORE = new Vector3(0, 0, -1);
/** How a drone sits in a right rack's cell and in a left one's, in its ship's frame: its nose out of it. */
export const OUT = SIDES.map((s) => new Quaternion().setFromUnitVectors(new Vector3(0, 0, -1), new Vector3(s * Math.cos(DRONES.lean), 0, Math.sin(DRONES.lean))));

/** One ship's racks, full: `near` s someone has been close, `rest` s to the next that may open, `at` the one about to (-1: none), `t` s of its lamps left, `opened` how many it has let out; each rack's `t` s since its last was gone, and its `out`. */
export const createRacks = () => ({ near: 0, rest: 0, at: -1, t: 0, opened: 0, list: NAMES.map((name) => ({ name, full: true, t: 0, out: [] })) });
/** Whether rack `name` of `ship` still hangs on it. */
export function rackStands(ship, name) {
  for (const p of ship.pieces.list) if (p.name === name) return !p.off;
  return false;
}
/** How far the new ones of `rack` have come up into their cells: 0 none yet, 1 they sit (and light). */
export const risen = (rack) => (rack.full ? 1 : Math.max(0, 1 - (DRONES.again - rack.t) / DRONES.rises));
/** The rack of `ship` that can open, or -1. */
function ready(ship) {
  const { list } = ship.attacks.racks;
  for (let i = 0; i < list.length; i++) if (list[i].full && rackStands(ship, list[i].name)) return i;
  return -1;
}

/** How near someone must come to `ship` for a rack to open, and for how long. */
const opens = (ship) => (dishStands(ship) ? DRONES : DRONES.blind);

/** The turn that lets a rack out, as destroyer.js `stepTurn` takes it: over as they leave. */
export const letsOut = Object.freeze({
  fits: (ship) => ship.attacks.racks.near >= opens(ship).waits - OVER && ship.attacks.racks.rest <= OVER && ready(ship) >= 0,
  starts(ship, mark, io) {
    const { racks } = ship.attacks;
    racks.at = ready(ship);
    racks.t = DRONES.lights;
    io.glows(ship, _v.set(SIDES[racks.at] * DRONES.cells[1][0], 0, DRONES.cells[1][2]).applyQuaternion(ship.flight.quaternion).add(ship.flight.position), DRONES.lights);
  },
  step(ship, mark, dt, io) {
    const { racks } = ship.attacks, rack = racks.list[racks.at];
    if (!rackStands(ship, rack.name)) { racks.at = -1; return true; }
    if ((racks.t -= dt) > OVER) return false;
    for (let i = 0; i < DRONES.cells.length; i++) rack.out.push(leave(ship, racks, racks.at, i, io));
    Object.assign(rack, { full: false, t: 0 });
    Object.assign(racks, { at: -1, rest: DRONES.apart, opened: racks.opened + 1 });
    io.leaves(ship, racks.opened);
    return true;
  },
});

/** The drone of cell `i` of rack `r` leaves it, for the place clearest of the others'. */
function leave(ship, racks, r, i, io) {
  const { position, quaternion } = ship.flight, s = SIDES[r], [x, y, z] = DRONES.cells[i];
  const e = io.drone(ship, _v.set(x * s, y, z).applyQuaternion(quaternion).add(position), _q.copy(quaternion).multiply(OUT[r]));
  const own = { out: false, from: x, way: x, s, y, z, rel: new Vector3(), place: new Vector3(), vel: new Vector3(), pace: 0, there: false, next: 0, sway: io.draw() * Math.PI * 2, t: 0 };
  let best = -1;
  for (const way of WAYS[i]) {
    const off = DRONES.off[0] + (DRONES.off[1] - DRONES.off[0]) * io.draw();
    _at.copy(way).multiplyScalar(off);
    _at.x *= s;
    _at.applyQuaternion(quaternion);
    let room = KEEPS;
    for (const k of racks.list) for (const o of k.out) room = Math.min(room, o.deck.place.distanceTo(_at));
    if (room > best + OVER) { best = room; own.place.copy(_at); }
  }
  e.deck = own;
  return e;
}

/** `ship`'s racks and all it has out, over `dt`: who is close, the filling, and each drone's flight and fire; `able` false while nothing of it fires. */
export function stepRacks(ship, dt, io, able = true) {
  const { racks } = ship.attacks;
  racks.near = io.close(ship, opens(ship).near) ? racks.near + dt : 0;
  racks.rest = Math.max(0, racks.rest - dt);
  for (const rack of racks.list) {
    for (let i = rack.out.length - 1; i >= 0; i--) if (!rack.out[i].alive) { rack.out[i] = rack.out[rack.out.length - 1]; rack.out.pop(); }
    for (const e of rack.out) fly(e, ship, dt, io, able);
    if (rack.full || rack.out.length || !rackStands(ship, rack.name)) continue;
    rack.t += dt;
    if (rack.t >= DRONES.again - OVER) rack.full = true;
  }
}

/** Drone `e` of `ship` through `dt`: out of its cell as its ship turns, then beside it, which carries it along but never round. */
function fly(e, ship, dt, io, able) {
  const d = e.deck, f = e.flight, { position, quaternion, velocity } = ship.flight;
  _at.copy(f.position);
  if (!d.out) {
    d.pace = Math.min(DRONES.speed, d.pace + DRONES.speed * EASE * dt);
    d.way += d.pace * dt;
    d.rel.set(d.way * d.s, d.y, d.z + (d.way - d.from) * Math.tan(DRONES.lean)).applyQuaternion(quaternion);
    f.quaternion.copy(quaternion).multiply(OUT[d.s > 0 ? 0 : 1]);
    if (d.way >= DRONES.out) { d.out = true; d.vel.set(0, 0, -d.pace).applyQuaternion(f.quaternion); }
  } else {
    d.t += dt;
    _to.copy(d.place);
    _to.x += Math.sin(d.t * 0.5 + d.sway) * DRONES.sways;
    _to.y += Math.sin(d.t * 0.37 + d.sway * 2) * DRONES.sways;
    _to.sub(d.rel);
    const far = _to.length();
    if (!d.there && far < DRONES.sways) { d.there = true; d.next = DRONES.first; }
    _to.multiplyScalar(Math.min(DRONES.speed, far * EASE) / Math.max(far, OVER));
    d.vel.lerp(_to, 1 - Math.exp(-4 * dt));
    d.rel.addScaledVector(d.vel, dt);
  }
  f.position.copy(position).add(d.rel);
  f.velocity.copy(velocity).add(d.vel);
  if (!d.out) return;
  const mark = io.nearest(e, DRONES.reach);
  if (!d.there) d.next = DRONES.first; else d.next = Math.max(0, d.next - dt);
  if (!mark) return;
  io.leads(f.position, mark.position, mark.velocity, DRONES.bolt.speed, _to);
  _to.sub(f.position).normalize();
  f.quaternion.rotateTowards(_look.setFromUnitVectors(_v.copy(FORE).applyQuaternion(f.quaternion), _to).multiply(f.quaternion), DRONES.turn * dt);
  if (d.next > OVER || !able || e.stun > 0 || _v.copy(FORE).applyQuaternion(f.quaternion).dot(_to) < AIMED || !io.clear(ship, f.position, mark.position)) return;
  d.next = DRONES.every;
  io.shoots(e, _at.copy(f.position).addScaledVector(_v.copy(FORE).applyQuaternion(f.quaternion), DRONES.muzzle), _to);
}

/** All of `ship`'s that are out, to `each`: it is gone, and they go dead with it. */
export function dropDrones(ship, each) {
  for (const rack of ship.attacks.racks.list) for (const e of rack.out.splice(0)) if (e.alive) each(e);
}
