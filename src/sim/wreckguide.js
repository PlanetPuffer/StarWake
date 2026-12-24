// How a ship finds its way round and through the dead ship (see deadship.js and docs/superpowers/specs/2026-12-23-dead-ship-design.md,
// "Can enemies fly in it?"). A pilot's own mind (ai.js, wing.js) feels a wall only as it is about to hit it, which in here
// is too late. So the controls it asks for pass through the guide near the wreck: with a clear course and what it is after in
// sight it flies as it likes; else it is led from point to point (the plan's `points`, which can fly to which worked out
// once) toward it; and it is never let fly faster than it can turn away from the wall ahead of it.
import { Vector3 } from 'three';
import { hullGap, nearHull, shipHit } from './boss.js';
import { hullAvoidance } from './capital.js';
import { flightOf, dormant, quarry, steerToward } from './ai.js';
import { forwardOf } from './flight.js';

/** Two points are joined where a ball this big can fly straight between them. */
const PAD = 8;
/** A pilot looks again for its way this often. */
const LOOK = 0.25;
/** The guide has a ship this near the wreck's bounds, or on course to be in it within COMING seconds. */
const NEAR = 60, COMING = 2.5;
/** Its own course is good enough while it is clear for this long, with this much to spare beyond its size. */
const AHEAD = 1.3, SPARE = 4;
/** The point it is led to is passed at this distance, and the next is then its mark. */
const PASSED = 18;
/** It needs this long to answer, and flies no faster near the walls than this. */
const REACT = 0.35, FASTEST = 85;
const _to = new Vector3(), _dir = new Vector3(), _nose = new Vector3();

export function createWreckGuide(wreck) {
  const world = wreck.plan.points.map((p) => p.clone().applyQuaternion(wreck.flight.quaternion).add(wreck.flight.position)), n = world.length;
  const clear = (a, b, pad) => shipHit(wreck, a, b, pad, 1) === null;
  const far = world.map(() => new Float64Array(n).fill(Infinity));
  for (let i = 0; i < n; i++) {
    far[i][i] = 0;
    for (let j = 0; j < i; j++) if (clear(world[i], world[j], PAD)) far[i][j] = far[j][i] = world[i].distanceTo(world[j]);
  }
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) far[i][j] = Math.min(far[i][j], far[i][k] + far[k][j]);

  /** What each quarry is reached from: how far each point is from it, by the way there. */
  const reached = new WeakMap();
  function reach(flight, time) {
    let r = reached.get(flight);
    if (!r) reached.set(flight, (r = { at: -Infinity, far: new Float64Array(n) }));
    if (time - r.at < LOOK) return r.far;
    r.at = time;
    r.far.fill(Infinity);
    for (let b = 0; b < n; b++) {
      const d = world[b].distanceTo(flight.position);
      if (d > 400 || !clear(flight.position, world[b], 2)) continue;
      for (let a = 0; a < n; a++) r.far[a] = Math.min(r.far[a], far[a][b] + d);
    }
    return r.far;
  }

  /** The point `ship` should make for to reach `goal` (a flight), or null: of those it can fly straight to, the one on the shortest way. */
  function next(ship, goal, time) {
    const p = ship.flight.position, left = goal ? reach(goal, time) : null, pad = Math.max(0.5, Math.min(ship.radius + 2, hullGap(wreck, p) - 0.5));
    const order = [];
    for (let i = 0; i < n; i++) {
      const d = world[i].distanceTo(p);
      if (d > PASSED && d < 700) order.push([d + (left ? left[i] : 0), i]);
    }
    order.sort((a, b) => a[0] - b[0]);
    for (const [d, i] of order) if (d < Infinity && clear(p, world[i], pad)) return world[i];
    return null;
  }

  return {
    points: world,
    /** The controls `ship` flies by near the wreck in place of `c`, its own; `goal`, the flight of what it is after (null: nothing). */
    lead(ship, goal, sim, c) {
      const f = ship.flight, v = f.velocity.length();
      if (ship.stun > 0 || ship.dock || ship.latch || ship.mount || dormant(ship)) return c;
      if (!nearHull(wreck, f.position, NEAR) && clear(f.position, _to.copy(f.velocity).multiplyScalar(COMING).add(f.position), ship.radius + SPARE)) {
        ship.led = null;
        return c;
      }
      const led = (ship.led ??= { at: -Infinity, seen: true, to: null });
      if (sim.time - led.at >= LOOK) {
        led.at = sim.time;
        led.seen = goal === null || clear(f.position, goal.position, ship.radius * 0.8);
        const free = clear(f.position, _to.copy(f.velocity).multiplyScalar(AHEAD).add(f.position), ship.radius + SPARE);
        led.to = free && led.seen ? null : next(ship, goal, sim.time);
      }
      const out = { ...c, boost: false, fire: c.fire && led.seen };
      const params = flightOf(ship);
      if (led.to) _dir.copy(led.to).sub(f.position).normalize();
      else forwardOf(f.quaternion, _dir);
      if (led.to) {
        hullAvoidance(ship, wreck, 0.8, SPARE, 1.2, _dir);
        Object.assign(out, steerToward(f, _dir.normalize()));
      }
      // as fast as it can still turn off the wall its course meets
      const look = 220, off = v > 1e-6 ? Math.max(_nose.copy(f.velocity).angleTo(_dir), 0) : 0;
      const t = v > 1e-6 ? shipHit(wreck, f.position, _to.copy(f.velocity).multiplyScalar(look / v).add(f.position), ship.radius + 1, 1) : null;
      const room = (t ?? 1) * look, most = Math.min(FASTEST, room / (off / Math.min(params.yawRate, params.alignRate) + REACT + 0.3));
      if (v > most) {
        out.throttle = -1;
        out.brake = v > most * 1.1;
      } else if (led.to && v < most * 0.8) out.throttle = 0.7;
      return out;
    },
  };
}

/** What an enemy is after, for the guide: its quarry's flight. */
export const after = (ship, sim) => (ship.role === 'rival' ? ship.mind.foe?.flight ?? null : quarry(ship, sim));
