// How the Hegemony's destroyer flies (the destroyers' design, §2; its figures: destroyer.js): its nose on its mark, slowly in to where it holds, and there it
// stops and turns with them. It never backs off, rams or flees. What lies in its way it goes round, and it never comes on faster than it can stop short of it.
// Its attacks come here. Nothing here imports ai.js, which hands it its `helm`. Nothing is made a step.
import { Vector3 } from 'three';
import { REACH } from './destroyer.js';

const ROOM = REACH + 14; // what it keeps between its middle and the face of anything: it can turn on the spot there
const SEES = 420;        // how far off it starts round what is in its way
const AHEAD = Math.cos(Math.PI / 3); // one that cannot turn goes on only while its mark is this far ahead of it
const TIGHT = REACH + 4; // what it makes do with where ROOM leaves it no way at all
const _to = new Vector3(), _way = new Vector3(), _push = new Vector3(), _bent = new Vector3(), _off = new Vector3(), _nose = new Vector3(), _near = [], _friends = [];
/** The ways it may try round what is in its way: spread evenly over every side. */
const WAYS = Object.freeze(Array.from({ length: 128 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 128, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
  return new Vector3(r * Math.cos(a), y, r * Math.sin(a));
}));

/** Its controls for this step, its `mark` a flight, holding off it as `hold` says ([nearest, farthest]). */
export function flyDestroyer(ship, sim, helm, mark, hold) {
  const f = ship.flight, params = ship.pieces?.flight ?? helm.ROLE_STATS[ship.role].flight, c = (ship.helm ??= { boost: false, fire: false });
  const far = _to.copy(mark.position).sub(f.position).length(), middle = (hold[0] + hold[1]) / 2;
  _to.divideScalar(far || 1);
  _nose.set(0, 0, -1).applyQuaternion(f.quaternion);
  const lost = params.yawRate === 0 && _nose.dot(_to) < AHEAD;
  let pace = lost ? 0 : params.maxSpeed * Math.max(0, Math.min(1, (far - middle) / (hold[1] - middle)));
  _way.copy(_to);
  if (pace > 0) {
    _friends.length = _near.length = 0;
    for (const e of sim.enemies) if (e !== ship && e.alive && e.plates) _friends.push((e.bulk ??= { pos: e.flight.position, velocity: e.flight.velocity, radius: e.radius }));
    sim.obstacleGrid.query(f.position, SEES, _near);
    for (const o of sim.bodies) _near.push(o);
    const room = wayRound((ship.way ??= _to.clone()), f, far - middle);
    for (const o of _near) pace = Math.min(pace, short(f, o, params, room));
    // The push off what is about (its own kind, a capital's hull) bends that way, but never into what the way was chosen to miss.
    _bent.copy(_way).addScaledVector(helm.avoidance(ship, sim, _push, _friends), 2).normalize();
    if (clear(f, _bent, far - middle, room)) _way.copy(_bent);
  }
  helm.steerToward(f, _way, c);
  c.throttle = helm.throttleFor(f, params, pace);
  return c;
}
/** How far the face of `o` reaches: a big body's heat or ground, a rock's side. */
const faceOf = (o) => o.harm ?? o.radius;
/** Whether the way `dir` from `f` meets nothing of `_near` over the next `along` units, `room` kept from each face; from one already nearer than that it must not close. */
function clear(f, dir, along, room) {
  for (const o of _near) {
    if (o.alive === false) continue;
    const keep = faceOf(o) + room, d = _off.subVectors(o.pos, f.position).length(), on = _off.dot(dir);
    if (d - keep > SEES || on <= 0 || on - keep > along) continue;
    if (d <= keep || d * d - on * on < keep * keep) return false;
  }
  return true;
}
/**
 * Sets `_way`: on to its mark if that way is clear, else the clear way nearest to it and to the `last` it took (so that it does not swither between two),
 * round the side of what is there or back out of it. `last` is kept. Returns the room that way keeps.
 */
function wayRound(last, f, along) {
  for (let room = ROOM; room >= TIGHT; room -= ROOM - TIGHT) {
    if (clear(f, _to, along, room)) { last.copy(_way.copy(_to)); return room; }
    let best = -Infinity;
    for (const dir of WAYS) {
      const score = dir.dot(_to) + dir.dot(last);
      if (score > best && clear(f, dir, along, room)) { best = score; _way.copy(dir); }
    }
    if (best > -Infinity) { last.copy(_way); return room; }
  }
  return TIGHT; // shut in on every side: on towards its mark, as slowly as `short` lets it
}
/** The most it may make now and still stop `room` short of `o`, along its nose or as it drifts. */
function short(f, o, params, room) {
  if (o.alive === false) return Infinity;
  const keep = faceOf(o) + room, d = _off.subVectors(o.pos, f.position).length(), gap = d - keep;
  if (gap > SEES) return Infinity;
  const on = _off.dot(_nose), by = d * d - on * on;
  if (on <= 0 || by >= keep * keep) return Infinity; // it passes it
  return gap <= 0 ? (on < 0.25 * d ? params.maxSpeed * 0.3 : 0) : Math.sqrt(params.accel * 0.5 * Math.max(0, on - Math.sqrt(keep * keep - by)));
}
