// The collapse: a carrier's danger zone dragging the field in and swelling, as data on a phase that collapses, its
// spec: `drift` (how fast obstacles are dragged toward the zone's centre, u/s, there, falling evenly to nothing at
// `reach`), `reach`, `grow` (u/s the zone's radius grows by) up to `most` (its largest, as a share of its carrier's
// radius). The world chooses what is dragged and crumbles what comes inside (see world.js stepCollapses).
import { Vector3 } from 'three';

const _d = new Vector3();

/**
 * A step of `spec`'s collapse round `zone` (`{ center, radius, carrier: { radius } }`): each of `obstacles` (`{ pos }`)
 * within `reach` moves toward the centre by its drift, never past it, and the zone grows to `most`. Returns `out`
 * with those whose centres are then inside the zone.
 */
export function stepCollapse(spec, zone, obstacles, dt, out = []) {
  zone.radius = Math.min(zone.radius + spec.grow * dt, spec.most * zone.carrier.radius);
  const c = zone.center;
  for (const o of obstacles) {
    const d = _d.subVectors(c, o.pos).length();
    if (d < spec.reach && d > 0) o.pos.addScaledVector(_d, Math.min(d, spec.drift * (1 - d / spec.reach) * dt) / d);
    if (o.pos.distanceTo(c) < zone.radius) out.push(o);
  }
  return out;
}
