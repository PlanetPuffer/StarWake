// Shatter and fuse, as a behaviour any boss can carry by data: a boss whose ROLE_STATS has `shatter` breaks, in a
// phase that `shatters`, into `count` shards of role `into` that fight on as its parts, and fuses back from them after
// `fuse` seconds. Its plan says where each lies in it and which way it goes (`apart`: a Prism's three ships, see
// gen/warships/prism.js), a shard's which of them it is (`warship`, from 1). Its rule: `into`, `count`, `fuse` (seconds
// split before the shards fuse), `whole` (seconds whole again before it may shatter again), `regain` (the share of its
// maximum hull it gains as it fuses), `meet` and `line` (how near its own place in the whole, and how near in line with
// it in radians, every shard must come to fuse) and `kick` (the speed they break away at). Pure: the world shatters and
// fuses it (see stepSplit).
import { Quaternion, Vector3 } from 'three';
import { hullPoint } from './boss.js';

const _at = new Vector3(), _q = new Quaternion();

/** Where `shard` lies in `boss` when they are one, in the world, `boss` as it stands (into `out`). */
export const berthOf = (boss, shard, out) => hullPoint(boss, out.fromArray(boss.plan.apart[shard.plan.warship - 1].at), out);

/** Where a boss of `plan`, turned `quaternion`, stands for its live `shards` to lie about it with their mean where it is (into `out`). */
export function wholeAt(plan, quaternion, shards, out) {
  out.set(0, 0, 0);
  for (const s of shards) out.add(s.flight.position).sub(_at.fromArray(plan.apart[s.plan.warship - 1].at).applyQuaternion(quaternion));
  return out.divideScalar(shards.length);
}

/** The live shards' hull, summed. */
export const pooledHull = (shards) => shards.reduce((sum, s) => sum + (s.alive ? s.dmg.hull : 0), 0);

/** The hull a boss of maximum hull `max` fuses to from `pooled`: plus `rule.regain` of its maximum, never past `top` of it. */
export const fusedHull = (pooled, rule, max, top) => Math.min(pooled + rule.regain * max, top * max);

/** Whether `boss`'s fusing `shards` have met: every live one within `rule.meet` of its berth, and in line with it. */
export function fuseReady(boss, shards, rule) {
  if (!boss.split.fusing) return false;
  const live = shards.filter((s) => s.alive);
  return live.length > 0 && live.every((s) => s.flight.position.distanceTo(berthOf(boss, s, _at)) <= rule.meet && s.flight.quaternion.angleTo(_q.copy(boss.flight.quaternion)) <= rule.line);
}
