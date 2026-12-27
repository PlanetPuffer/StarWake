// How a cruiser that leads a wave (crescent.js, cruiserwave.js) comes into its sector clear of every body, and the ring round
// the middle it goes on from there. Pure.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { CAPITAL_KEEP, bodyClearance } from './bodyclear.js';

/** It comes in this far from the sector's middle and goes round it at this distance. */
export const COMES_IN = 1200, RING = 700;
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
