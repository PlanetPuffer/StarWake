// Shatter and fuse, as a behaviour any boss can carry by data: a boss whose ROLE_STATS has `shatter` breaks, in a
// phase that `shatters`, into `count` shards of role `into` that fight on as its parts, and fuses back from them after
// `fuse` seconds. Its rule: `into`, `count`, `fuse` (seconds split before the shards fuse), `whole` (seconds whole
// again before it may shatter again), `regain` (the share of its maximum hull it gains as it fuses), `meet` (how near
// their mean, in shard radii, every shard must come to fuse), `spread` (how far out, in its radii, the shards break
// off) and `kick` (the speed they break away at). Pure: the world shatters and fuses it (see stepSplit).
import { Vector3 } from 'three';

const _mean = new Vector3();

/** Where `count` shards break off, in the boss's frame: evenly round its upright axis, `spread` out, the first at its front (-Z). */
export function shardSpots(count, spread) {
  return Array.from({ length: count }, (_, k) => {
    const a = (2 * Math.PI * k) / count;
    return new Vector3(-Math.sin(a) * spread, 0, -Math.cos(a) * spread);
  });
}

/** The live shards' hull, summed. */
export const pooledHull = (shards) => shards.reduce((sum, s) => sum + (s.alive ? s.dmg.hull : 0), 0);

/** The hull a boss of maximum hull `max` fuses to from `pooled`: plus `rule.regain` of its maximum, never past `top` of it. */
export const fusedHull = (pooled, rule, max, top) => Math.min(pooled + rule.regain * max, top * max);

/** Whether `split`'s fusing shards have met: every live one within `meet` of its radii of their mean. */
export function fuseReady(split, shards, meet) {
  if (!split.fusing) return false;
  const live = shards.filter((s) => s.alive);
  if (!live.length) return false;
  _mean.set(0, 0, 0);
  for (const s of live) _mean.add(s.flight.position);
  _mean.divideScalar(live.length);
  return live.every((s) => s.flight.position.distanceTo(_mean) <= meet * s.radius);
}
