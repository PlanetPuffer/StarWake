// Shatter and join, as a behaviour any boss can carry by data: a boss whose ROLE_STATS has `shatter` breaks, in a phase
// that `shatters`, into a ship of each role of `into`, that fight on as its parts, and joins again from them after `fuse`
// seconds, for as long as all of them live. Its plan says where each lies in it and which way it goes (`apart`, by role:
// a Prism's three, see gen/warships/prism.js). Its rule: `into`, `fuse` (seconds apart before they come together), `whole`
// (seconds as one before it may shatter again), `meet` and `line` (how near its own place in the whole, and how near in
// line with it in radians, every one must come to join) and `kick` (the speed they break away at). Pure: the world
// shatters and joins it (see stepSplit).
import { Quaternion, Vector3 } from 'three';
import { hullPoint } from './boss.js';

const _at = new Vector3(), _q = new Quaternion();

/** Where `ship` lies in `boss` when they are one, in the world, `boss` as it stands (into `out`). */
export const berthOf = (boss, ship, out) => hullPoint(boss, out.fromArray(boss.plan.apart[ship.role].at), out);

/** Where a boss of `plan`, turned `quaternion`, stands for its live `ships` to lie about it with their mean where it is (into `out`). */
export function wholeAt(plan, quaternion, ships, out) {
  out.set(0, 0, 0);
  for (const s of ships) out.add(s.flight.position).sub(_at.fromArray(plan.apart[s.role].at).applyQuaternion(quaternion));
  return out.divideScalar(ships.length);
}

/** The live ships' hull, summed. */
export const pooledHull = (ships) => ships.reduce((sum, s) => sum + (s.alive ? s.dmg.hull : 0), 0);

/** Whether `boss`'s fusing `ships` have met: every live one within `rule.meet` of its berth, and in line with it. */
export function fuseReady(boss, ships, rule) {
  if (!boss.split.fusing) return false;
  const live = ships.filter((s) => s.alive);
  return live.length > 0 && live.every((s) => s.flight.position.distanceTo(berthOf(boss, s, _at)) <= rule.meet && s.flight.quaternion.angleTo(_q.copy(boss.flight.quaternion)) <= rule.line);
}
