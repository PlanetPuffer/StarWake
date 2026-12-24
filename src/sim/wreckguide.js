// How a ship finds its way round and through the dead ship (see deadship.js and docs/superpowers/specs/2026-12-23-dead-ship-design.md,
// "Can enemies fly in it?"). A pilot's own mind (ai.js, wing.js) feels a wall only as it is about to hit it, which in here
// is too late. So the controls it asks for pass through the guide near the wreck: with a clear course and what it is after in
// sight it flies as it likes; else it is led from point to point (the plan's `points`, which can fly to which worked out
// once) toward it; and it is never let fly faster than it can turn away from the wall ahead of it.
import { Vector3 } from 'three';
import { hullGap, hullOf, nearHull, shipHit, toLocal } from './boss.js';
import { hullAvoidance } from './capital.js';
import { ROLE_STATS, dormant, flightOf, quarry, steerToward } from './ai.js';
import { forwardOf } from './flight.js';
import { hallsOf, withinWreck } from './wreckinside.js';
import { ROLE_RADIUS } from '../gen/shipplan.js';

/** Two points are joined where a ball this big can fly straight between them. */
const PAD = 8;
/** A pilot looks again for its way this often. */
const LOOK = 0.25;
/** The guide has a ship this near the wreck's bounds, or on course to be in it within COMING seconds. */
const NEAR = 60, COMING = 2.5;
/** Its own course is good enough while it is clear for this long, with this much to spare beyond its size. */
const AHEAD = 1.3, SPARE = 4;
/** On its way to a point it still feels the walls it would meet within this many seconds, this strongly. */
const FEEL = 0.8, PUSH = 1.2;
/** The point it is led to is passed at this distance, and the next is then its mark. */
const PASSED = 18;
/** A point off to its side counts as this much farther a radian: it would rather go on than come about. */
const TURN = 50;
/** One hard by a wall takes any point it can see past it by this. */
const TIGHT = 0.5;
/** It needs this long to answer, and flies no faster near the walls than this. */
const REACT = 0.65, FASTEST = 72;
/** …and never held slower than this (a slow one, than a third of its best), so that one with its nose at a wall still comes round. */
const CRAWL = 14;
/** How far ahead of it the wall on its course is looked for. */
const SIGHT = 260;
/** One that stays out (see tooBig) waits this near the point outside the hole nearest what it is after. */
const WAITING = 40;
const _to = new Vector3(), _local = new Vector3(), _dir = new Vector3(), _course = new Vector3();

/** A gunboat, and any role that comes as big, stays out of its halls; a pilot goes in whatever they fly. */
const tooBig = (ship) => !ship.mind && ROLE_RADIUS[ship.role]?.[0] >= ROLE_RADIUS.gunboat[0];

export function createWreckGuide(wreck) {
  const world = wreck.plan.points.map((p) => p.clone().applyQuaternion(wreck.flight.quaternion).add(wreck.flight.position)), n = world.length;
  const outside = wreck.plan.points.map((p) => !withinWreck(wreck.plan, p)), within = (p) => withinWreck(wreck.plan, toLocal(wreck, p, _local));
  const clear = (a, b, pad, body = wreck) => shipHit(body, a, b, pad, 1) === null;
  /** The ways about `body`: how far each point is from each, and from each quarry (by `time` when last worked out). */
  function waysAbout(body) {
    const far = world.map(() => new Float64Array(n).fill(Infinity));
    for (let i = 0; i < n; i++) {
      far[i][i] = 0;
      for (let j = 0; j < i; j++) if (clear(world[i], world[j], PAD, body)) far[i][j] = far[j][i] = world[i].distanceTo(world[j]);
    }
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) far[i][j] = Math.min(far[i][j], far[i][k] + far[k][j]);
    return { body, far, reached: new WeakMap() };
  }
  // For a ship too big to go in, its halls are filled in: every wall it feels, sees by and is led round is that hull's.
  const open = waysAbout(wreck), shut = waysAbout({ ...wreck, hull: hullOf({ solids: [...wreck.plan.solids, ...hallsOf(wreck.plan)] }) });

  /** How far each point is from `goal` by `ways`. */
  function reach(goal, time, { body, far, reached }) {
    let r = reached.get(goal);
    if (!r) reached.set(goal, (r = { at: -Infinity, far: new Float64Array(n) }));
    if (time - r.at < LOOK) return r.far;
    r.at = time;
    r.far.fill(Infinity);
    for (let b = 0; b < n; b++) {
      if (!clear(goal, world[b], TIGHT, body)) continue;
      const d = world[b].distanceTo(goal);
      for (let a = 0; a < n; a++) r.far[a] = Math.min(r.far[a], far[a][b] + d);
    }
    return r.far;
  }

  /** The point `ship` should make for to reach `goal`, or null: of those it can fly straight to, the one on the shortest way. */
  function next(ship, goal, time, ways) {
    const p = ship.flight.position, left = goal ? reach(goal, time, ways) : null, pad = Math.max(TIGHT, Math.min(ship.radius + 2, hullGap(ways.body, p) - 0.5));
    const order = [];
    for (let i = 0; i < n; i++) {
      const d = world[i].distanceTo(p);
      if (d > PASSED) order.push([d + (left ? left[i] : 0) + TURN * _to.copy(world[i]).sub(p).angleTo(ship.flight.velocity), i]);
    }
    order.sort((a, b) => a[0] - b[0]);
    for (const wide of [pad, TIGHT]) for (const [d, i] of order) if (d < Infinity && clear(p, world[i], wide, ways.body)) return world[i];
    return null;
  }

  /** The point outside it that is nearest to `goal`, in its halls, by the ways in. */
  function hole(goal, time) {
    const left = reach(goal, time, open);
    let best = -1;
    for (let i = 0; i < n; i++) if (outside[i] && (best < 0 || left[i] < left[best])) best = i;
    return world[best];
  }

  return {
    points: world,
    /** The controls `ship` flies by near the wreck in place of `c`, its own; `goal`, where what it is after is (null: nothing). */
    lead(ship, goal, sim, c) {
      const f = ship.flight, v = f.velocity.length();
      if (ship.stun > 0 || ship.dock || ship.latch || ship.mount || ROLE_STATS[ship.role]?.moored || dormant(ship)) return c;
      const waits = ship.led?.hold && f.position.distanceTo(ship.led.hold) < 2 * WAITING; // still about its hole
      if (!waits && !nearHull(wreck, f.position, NEAR) && clear(f.position, _to.copy(f.velocity).multiplyScalar(COMING).add(f.position), ship.radius + SPARE)) {
        ship.led = null;
        return c;
      }
      const led = (ship.led ??= { at: -Infinity, seen: true, to: null, hold: null, back: false }), big = tooBig(ship), caught = big && within(f.position);
      const ways = big && !caught ? shut : open, { body } = ways; // one caught in it is led out as any other is
      if (sim.time - led.at >= LOOK) {
        led.at = sim.time;
        led.seen = goal === null || clear(f.position, goal, ship.radius * 0.8);
        led.hold = big && goal !== null && within(goal) ? hole(goal, sim.time) : null;
        const free = !caught && !led.hold && led.seen && clear(f.position, _to.copy(f.velocity).multiplyScalar(AHEAD).add(f.position), ship.radius + SPARE, body);
        led.to = free ? null : next(ship, led.hold ?? (caught ? hole(f.position, sim.time) : goal), sim.time, ways);
      }
      if (led.hold && !caught && f.position.distanceTo(led.hold) < WAITING) {
        // At the hole it turns its guns on what is in there. Few can stand still: at its slowest, one comes about while it
        // has the room to, and noses in again from farther off.
        led.to = null;
        const params = ship.params ?? flightOf(ship), gap = hullGap(body, f.position) - ship.radius;
        led.back = gap < (led.back ? WAITING / 2 : SPARE) + (2 * v) / params.yawRate;
        _dir.copy(goal).sub(f.position).normalize();
        if (led.back) _dir.negate();
        return { ...c, ...steerToward(f, _dir), fire: c.fire && led.seen, boost: false, throttle: -1, brake: true };
      }
      const out = { ...c, fire: c.fire && (led.seen || ship.mind?.foe === null) }; // a pilot with no foe fires at what crosses its nose
      const params = ship.params ?? flightOf(ship);
      if (led.to) _dir.copy(led.to).sub(f.position).normalize();
      else forwardOf(f.quaternion, _dir);
      if (led.to) {
        hullAvoidance(ship, body, FEEL, SPARE, PUSH, _dir);
        Object.assign(out, steerToward(f, _dir.normalize()));
      }
      // as fast as it can still turn off the wall its course meets
      const off = _course.copy(f.velocity).angleTo(_dir);
      const room = v > 1e-6 ? (shipHit(body, f.position, _to.copy(f.velocity).multiplyScalar(SIGHT / v).add(f.position), ship.radius + 1, 1) ?? 1) * SIGHT : SIGHT;
      // A boost needs a second of it clear. Led, only a pilot boosts (to keep up, or shake a leech off): any other's is a dash at its mark.
      if (c.boost && (!led.to || ship.mind) && room >= params.boostSpeed) return out;
      out.boost = false;
      const slowest = Math.min(CRAWL, params.maxSpeed / 3), near = led.hold ? Math.cos(off) * f.position.distanceTo(led.hold) / 2 : FASTEST; // to its hole it comes in slowly, and turns to it slowly, or it swings wide
      const most = Math.max(slowest, Math.min(FASTEST, near, room / (off / Math.min(params.yawRate, params.alignRate) + REACT)));
      if (v > most) {
        out.throttle = -1;
        out.brake = v > most * 1.1;
      } else if (led.to && v < most * 0.8) out.throttle = 0.7;
      return out;
    },
  };
}

/** Where what `ship` is after is, for the guide: a pilot's foe, else where they rally (null for one breaking off), one of your wing's else you; any other's quarry. */
export function after(ship, sim) {
  if (!ship.mind) return quarry(ship, sim).position;
  return ship.mind.foe?.flight.position ?? ship.rally ?? (ship.wing && !ship.leaving ? sim.player.flight.position : null);
}
