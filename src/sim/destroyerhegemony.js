// How the Hegemony's destroyer flies (the destroyers' design, §2; its figures: destroyer.js): its nose on its mark, slowly in to where it holds, and there it
// stops and turns with them. It never backs off, rams or flees. What lies in its way it goes round, and it never comes on faster than it can stop short of it.
// Its attacks come here. Nothing here imports ai.js, which hands it its `helm`. Nothing is made a step.
import { Vector3 } from 'three';
import { REACH } from './destroyer.js';

const ROOM = REACH + 14; // what it keeps between its middle and the face of anything: it can turn on the spot there
const SEES = 420;        // how far off it starts round what is in its way
const AHEAD = Math.cos(Math.PI / 3); // one that cannot turn goes on only while its mark is this far ahead of it
const _to = new Vector3(), _way = new Vector3(), _push = new Vector3(), _off = new Vector3(), _nose = new Vector3(), _near = [], _friends = [];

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
    round(f, _near, far - middle);
    round(f, sim.bodies, far - middle);
    for (const o of _near) pace = Math.min(pace, short(f, o, params));
    for (const o of sim.bodies) pace = Math.min(pace, short(f, o, params));
    _way.addScaledVector(helm.avoidance(ship, sim, _push, _friends), 2).normalize();
  }
  helm.steerToward(f, _way, c);
  c.throttle = helm.throttleFor(f, params, pace);
  return c;
}
/** How far the face of `o` reaches: a big body's heat or ground, a rock's side. */
const faceOf = (o) => o.harm ?? o.radius;
/** Turns `_way` past the side of whichever of `list` it would meet first over the next `along` units. */
function round(f, list, along) {
  let first = null, soon = along;
  for (const o of list) {
    if (o.alive === false) continue;
    const keep = faceOf(o) + ROOM, d = _off.subVectors(o.pos, f.position).length(), on = _off.dot(_way);
    if (d - keep > SEES || on <= 0 || on - keep > along || d * d - on * on >= keep * keep) continue;
    if (d - keep < soon) { soon = d - keep; first = o; }
  }
  if (!first) return;
  const keep = faceOf(first) + ROOM, d = _off.subVectors(first.pos, f.position).length(), on = _off.dot(_way);
  _off.divideScalar(d || 1);
  _way.addScaledVector(_off, -on / (d || 1)); // the side of it the way goes by
  if (_way.lengthSq() < 1e-6) _way.set(0, 1, 0).applyQuaternion(f.quaternion).addScaledVector(_off, -_way.dot(_off));
  _way.normalize();
  const s = Math.min(1, keep / (d || 1)); // the edge of it seen from here; nearer than that, straight along it and a little out
  _way.multiplyScalar(s).addScaledVector(_off, d > keep ? Math.sqrt(1 - s * s) : -0.3).normalize();
}
/** The most it may make now and still stop ROOM short of `o`, along its nose or as it drifts. */
function short(f, o, params) {
  if (o.alive === false) return Infinity;
  const keep = faceOf(o) + ROOM, d = _off.subVectors(o.pos, f.position).length(), gap = d - keep;
  if (gap > SEES) return Infinity;
  const on = _off.dot(_nose), by = d * d - on * on;
  if (on <= 0 || by >= keep * keep) return Infinity; // it passes it
  return gap <= 0 ? (on < 0.25 * d ? params.maxSpeed * 0.3 : 0) : Math.sqrt(params.accel * 0.5 * Math.max(0, on - Math.sqrt(keep * keep - by)));
}
