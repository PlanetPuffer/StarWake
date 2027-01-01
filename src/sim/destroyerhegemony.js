// How the Hegemony's destroyer flies (the destroyers' design, §2; its figures: destroyer.js): its nose on its mark, slowly in to where it holds, and there it
// stops and turns with them. It never backs off, rams or flees. What lies in its way it goes round, and it never comes on faster than it can stop short of it.
// While its railgun warns it stops and lays its nose where the slug will go (its attacks: hegemonyattacks.js); a charge dropped, it holds straight on. Nothing here imports ai.js, which hands it its `helm`. Nothing is made a step.
import { Vector3 } from 'three';
import { REACH } from './destroyer.js';
import { leadOf } from './hegemonyattacks.js';

const ROOM = REACH + 14; // what it keeps between its middle and the face of anything: it can turn on the spot there
const SEES = 420;        // how far off it starts round what is in its way
const AHEAD = Math.cos(Math.PI / 3); // one that cannot turn goes on only while its mark is this far ahead of it
const PAST = 3;        // how many times over it steers for what its nose lacks of the railgun's lead
const TIGHT = REACH + 4; // what it makes do with where ROOM leaves it no way at all
const _to = new Vector3(), _way = new Vector3(), _push = new Vector3(), _bent = new Vector3(), _nose = new Vector3(), _near = [], _friends = [];
/** What is about it this step, in plain numbers (a number handed back from a call is made on the heap): five to each, the way to its middle, how far off that is and how far its face reaches. */
const _seen = [];
let _count = 0, _along = 0, _room = 0; // how far on, and how wide of a face, `clear` is asked to look
/** The ways it may try round what is in its way: spread evenly over every side. */
const WAYS = Object.freeze(Array.from({ length: 128 }, (_, i) => {
  const y = 1 - (2 * i + 1) / 128, r = Math.sqrt(1 - y * y), a = i * Math.PI * (3 - Math.sqrt(5));
  return new Vector3(r * Math.cos(a), y, r * Math.sin(a));
}));

/** Its controls for this step, its `mark` a flight, holding off it as `hold` says ([nearest, farthest]). */
export function flyDestroyer(ship, sim, helm, mark, hold) {
  const f = ship.flight, params = ship.pieces?.flight ?? helm.ROLE_STATS[ship.role].flight, c = (ship.helm ??= { boost: false, fire: false });
  const lane = ship.attacks?.lane;
  if (lane?.phase === 'follow' || lane?.phase === 'hold') {
    if (lane.phase === 'hold') _way.copy(lane.dir);
    else { // steered past the lead by what its nose still lacks: the helm eases off as it comes on to a way, and would end the follow short of it
      leadOf(lane, mark, _way).sub(f.position).normalize();
      _nose.set(0, 0, -1).applyQuaternion(f.quaternion);
      _way.addScaledVector(_to.copy(_way).sub(_nose), PAST).normalize();
    }
    helm.steerToward(f, _way, c);
    c.throttle = helm.throttleFor(f, params, 0);
    return c;
  }
  const rolling = ship.attacks?.charge.phase;
  if (rolling === 'roll' || rolling === 'hush') { // straight on, away from it
    helm.steerToward(f, _way.set(0, 0, -1).applyQuaternion(f.quaternion), c);
    c.throttle = helm.throttleFor(f, params, f.velocity.length());
    return c;
  }
  const far = _to.copy(mark.position).sub(f.position).length(), middle = (hold[0] + hold[1]) / 2;
  _to.divideScalar(far || 1);
  _nose.set(0, 0, -1).applyQuaternion(f.quaternion);
  const lost = params.yawRate === 0 && _nose.dot(_to) < AHEAD;
  let pace = lost ? 0 : params.maxSpeed * Math.max(0, Math.min(1, (far - middle) / (hold[1] - middle)));
  _way.copy(_to);
  if (pace > 0) {
    _friends.length = _near.length = 0;
    for (let i = 0; i < sim.enemies.length; i++) { // (by number, as in `look`: walked by its iterator, a list makes it anew each step)
      const e = sim.enemies[i];
      if (e !== ship && e.alive && e.plates) _friends.push((e.bulk ??= { pos: e.flight.position, velocity: e.flight.velocity, radius: e.radius }));
    }
    sim.obstacleGrid.query(f.position, SEES, _near);
    look(f, sim.bodies, look(f, _near, 0));
    const room = wayRound((ship.way ??= _to.clone()), far - middle);
    pace = short(pace, params, room);
    // The push off what is about (its own kind, a capital's hull) bends that way, but never into what the way was chosen to miss.
    _bent.copy(_way).addScaledVector(helm.avoidance(ship, sim, _push, _friends), 2).normalize();
    if (clear(_bent)) _way.copy(_bent);
  }
  helm.steerToward(f, _way, c);
  c.throttle = helm.throttleFor(f, params, pace);
  return c;
}
/** How far the face of `o` reaches: a big body's heat or ground, a rock's side. */
const faceOf = (o) => o.harm ?? o.radius;
/** Takes down what of `list` is near enough to matter, after the `n` already taken; returns how many there are now. */
function look(f, list, n) {
  const p = f.position;
  for (let k = 0; k < list.length; k++) {
    const o = list[k];
    if (o.alive === false) continue;
    const x = o.pos.x - p.x, y = o.pos.y - p.y, z = o.pos.z - p.z, d = Math.sqrt(x * x + y * y + z * z), face = faceOf(o);
    if (d - face - ROOM > SEES) continue;
    const i = n++ * 5;
    _seen[i] = x; _seen[i + 1] = y; _seen[i + 2] = z; _seen[i + 3] = d; _seen[i + 4] = face;
  }
  return (_count = n);
}
/** Whether the way `dir` meets nothing it has seen over the next `_along` units, `_room` kept from each face; from one already nearer than that it must not close. */
function clear(dir) {
  for (let i = 0; i < _count * 5; i += 5) {
    const keep = _seen[i + 4] + _room, d = _seen[i + 3], on = _seen[i] * dir.x + _seen[i + 1] * dir.y + _seen[i + 2] * dir.z;
    if (on <= 0 || on - keep > _along) continue;
    if (d <= keep || d * d - on * on < keep * keep) return false;
  }
  return true;
}
/**
 * Sets `_way`: on to its mark if that way is clear, else the clear way nearest to it and to the `last` it took (so that it does not swither between two),
 * round the side of what is there or back out of it. `last` is kept. Returns the room that way keeps.
 */
function wayRound(last, along) {
  _along = along;
  for (let room = ROOM; room >= TIGHT; room -= ROOM - TIGHT) {
    _room = room;
    if (clear(_to)) { last.copy(_way.copy(_to)); return room; }
    let best = -Infinity;
    for (let i = 0; i < WAYS.length; i++) { // (by number: a frozen list walked by its iterator makes a result a step of it)
      const dir = WAYS[i];
      const score = dir.x * (_to.x + last.x) + dir.y * (_to.y + last.y) + dir.z * (_to.z + last.z);
      if (score > best && clear(dir)) { best = score; _way.copy(dir); }
    }
    if (best > -Infinity) { last.copy(_way); return room; }
  }
  return TIGHT; // shut in on every side: on towards its mark, as slowly as `short` lets it
}
/** The most of `pace` it may make now and still stop `room` short of all it has seen, along its nose or as it drifts. */
function short(pace, params, room) {
  for (let i = 0; i < _count * 5; i += 5) {
    const keep = _seen[i + 4] + room, d = _seen[i + 3], gap = d - keep, on = _seen[i] * _nose.x + _seen[i + 1] * _nose.y + _seen[i + 2] * _nose.z, by = d * d - on * on;
    if (on <= 0 || by >= keep * keep) continue; // it passes it
    pace = Math.min(pace, gap <= 0 ? (on < 0.25 * d ? params.maxSpeed * 0.3 : 0) : Math.sqrt(params.accel * 0.5 * Math.max(0, on - Math.sqrt(keep * keep - by))));
  }
  return pace;
}
