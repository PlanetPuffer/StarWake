// How a cruiser that leads a wave (crescent.js, cruiserwave.js) comes into its sector clear of every body, and the ring round
// the middle it goes on from there; and how each of them is under way, round what lies in it. Pure.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { CAPITAL_KEEP, bodyClearance, bodyWay } from './bodyclear.js';

/** It comes in this far from the sector's middle and goes round it at this distance. */
export const COMES_IN = 1200, RING = 700;
/** It makes for the distance it keeps at this share a second of what is left to it, and comes nearer a body likewise… */
export const EASE = 0.2;
const SETTLE = 0.5;             // …and is on a new way in about two seconds
const BERTH = CAPITAL_KEEP + 10; // it goes round a body this far off
const STEEP = 0.1;              // a body whose way off is within some 18 degrees of a round's normal is not in that round (the sine, squared)
const EDGE = 0.2;               // it goes on round a body till its way leads off it by this share of its pace: no to and fro at its side
const WAYS = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, Math.PI]; // how far round from the way it is called it may come instead
const ROUND = Array.from({ length: 16 }, (_, i) => (i * Math.PI) / 8);
const TILTS = [0, 0.35, -0.35, 0.7, -0.7, 1.2, -1.2, Math.PI / 2];
const ORIGIN = new Vector3(), UP = new Vector3(0, 1, 0);
const _a = new Vector3(), _b = new Vector3(), _q = new Quaternion(), _m = new Matrix4();

/** How it lies at `at` as it goes round `normal`: its nose along its way, its side to the middle. */
export function lieAt(at, normal, out) {
  _a.crossVectors(normal, at).normalize();
  return out.setFromRotationMatrix(_m.lookAt(ORIGIN, _a, normal));
}

/** The way round the middle for `hull` that starts at `from` and keeps farthest off every one of `bodies`: its normal. With `nose`, the way it points: of those that keep well clear, the one it need turn least for. */
export function wayRound(hull, bodies, from, nose = null) {
  let best = null, room = -Infinity;
  const out = from.clone().normalize(), flat = new Vector3().crossVectors(UP, out);
  if (flat.lengthSq() < 1e-4) flat.set(1, 0, 0);
  flat.normalize();
  const up = new Vector3().crossVectors(out, flat);
  for (const tilt of nose ? ROUND : TILTS) {
    const normal = up.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(flat, Math.sin(tilt)).normalize();
    let least = CAPITAL_KEEP * 3;
    for (let i = 0; i < 16; i++) {
      _b.copy(out).applyAxisAngle(normal, (i / 16) * 2 * Math.PI).multiplyScalar(RING);
      least = Math.min(least, bodyClearance(hull, _b, lieAt(_b, normal, _q), bodies, CAPITAL_KEEP * 3));
    }
    if (nose) least = Math.min(least, CAPITAL_KEEP) + 20 * _b.crossVectors(normal, out).dot(nose);
    if (least > room + 1e-6) [best, room] = [normal, least];
  }
  return best;
}

/** Where `hull` comes in, COMES_IN out: along `from`, or the nearest way to it that keeps clear of every body to its ring, else the clearest. */
export function wayIn(hull, bodies, from) {
  const out = from.clone().normalize(), way = new Vector3(), normal = new Vector3();
  let best = null, room = -Infinity;
  for (const turn of WAYS) {
    way.copy(out).applyAxisAngle(UP, turn);
    normal.copy(UP).addScaledVector(way, -way.y);
    if (normal.lengthSq() < 1e-4) normal.set(1, 0, 0);
    normal.normalize();
    let least = CAPITAL_KEEP;
    for (const far of [COMES_IN, (COMES_IN + RING) / 2, RING]) {
      _b.copy(way).multiplyScalar(far);
      least = Math.min(least, bodyClearance(hull, _b, lieAt(_b, normal, _q), bodies, CAPITAL_KEEP));
    }
    if (least > room + 1e-6) [best, room] = [way.clone(), least];
    if (room >= CAPITAL_KEEP) break;
  }
  return best.multiplyScalar(COMES_IN);
}

const _out = new Vector3(), _off = new Vector3(), _on = new Vector3();

/**
 * `ship`'s velocity a step on toward `want`, which is `pace` long and is written over. One of `near` (the bodies about it) that lies in its
 * way it does not stop at but goes round, BERTH off it: along it, on the side its round takes it (`normal`), till its way leads clear of it.
 * `ship.rounds`: the normal of the way it takes round what lies in its way now, or null.
 */
export function wayOn(ship, want, pace, near, dt) {
  const f = ship.flight;
  let most = 0, room = 0;
  for (const b of near) {
    const gap = bodyWay(ship.hull, f.position, f.quaternion, b, _off) - BERTH, over = (ship.rounds ? EDGE * pace : 0) - gap * EASE - want.dot(_off);
    if (over > most) [most, room] = [over, gap], _out.copy(_off);
  }
  if (most === 0) ship.rounds = null;
  else {
    if (!ship.rounds || _on.crossVectors(ship.rounds, _out).lengthSq() < STEEP) {
      if (_on.crossVectors(ship.normal, _out).lengthSq() < STEEP) _on.copy(want).addScaledVector(_out, -want.dot(_out)); // it lies over or under its round: on past it
      if (_on.lengthSq() < 1e-6) _on.set(_out.y, _out.z, _out.x).cross(_out);
      ship.rounds = new Vector3().crossVectors(_out, _on).normalize();
      _on.crossVectors(ship.rounds, _out);
    }
    const nearer = Math.max(-pace, Math.min(pace, room * EASE));
    want.copy(_on.normalize()).multiplyScalar(Math.sqrt(pace * pace - nearer * nearer)).addScaledVector(_out, -nearer);
  }
  f.velocity.lerp(want, Math.min(1, SETTLE * dt));
  for (const b of near) { // on its old way still, it comes no nearer any of them than as it may
    const may = (bodyWay(ship.hull, f.position, f.quaternion, b, _off) - BERTH) * EASE, toward = -f.velocity.dot(_off);
    if (toward > may) f.velocity.addScaledVector(_off, toward - may);
  }
}
