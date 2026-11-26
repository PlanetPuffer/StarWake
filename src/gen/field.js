// A sector's rock field. Each shape is a way of drawing candidate positions;
// rocks are placed biggest first, spaced so their drawn shapes never touch
// each other or a hulk, and kept inside the field and clear of the spawn point.
import { createSpatialGrid } from '../sim/collision.js';
import { len, dist, add, scale, normalize, unitVector, gaussian, basis, toV } from './geom.js';

/** The field's radius in a sector of the default arena; it grows with a larger arena (see planSector). */
export const FIELD_RADIUS = 900;
export const CLEAR_RADIUS = 60;
/** A drawn rock may bump out this far past its collision radius; rocks are spaced so their drawn shapes never touch. */
export const ROCK_EXTENT = 1.15;
export const MIN_R = 3;
/** How far a ringed giant's debris strays from its ring plane. */
export const SLAB_HALF = 45;
const PLACE_ATTEMPTS = 40;
const CELL = 90;

/** A function drawing one candidate position for `shape` (null when a draw is rejected outright). */
function sampler(r, shape, normal, hulks, field) {
  switch (shape) {
    case 'disc': // a thick belt: uniform over the disc, flattened vertically
      return () => {
        const a = r.range(0, Math.PI * 2), d = Math.sqrt(r.next()) * field;
        return [Math.cos(a) * d, gaussian(r) * 110, Math.sin(a) * d];
      };
    case 'clusters': {
      const clusters = Array.from({ length: r.int(3, 6) }, () => {
        const dir = unitVector(r);
        dir[1] *= 0.35;
        return { center: scale(normalize(dir), r.range((250 * field) / FIELD_RADIUS, (700 * field) / FIELD_RADIUS)), sigma: r.range(90, 170) };
      });
      return () => {
        const c = r.pick(clusters);
        return add(c.center, [gaussian(r) * c.sigma, gaussian(r) * c.sigma, gaussian(r) * c.sigma]);
      };
    }
    case 'slab': { // a thin disc around the plane through the spawn with normal `normal`
      const [u, w] = basis(normal);
      return () => {
        const a = r.range(0, Math.PI * 2), d = Math.sqrt(r.next()) * field;
        const h = gaussian(r) * 16;
        if (Math.abs(h) > SLAB_HALF) return null;
        return add(add(scale(u, Math.cos(a) * d), scale(w, Math.sin(a) * d)), scale(normal, h));
      };
    }
    case 'sparse': // an even scatter through the field, flattened vertically
      return () => {
        const v = scale(unitVector(r), field * Math.cbrt(r.next()));
        v[1] *= 0.5;
        return v;
      };
    case 'debris': { // wreckage: most chunks drift near a hulk, the rest (all of it, with no hulk) are scattered
      const scatter = sampler(r, 'sparse', null, [], field);
      return () => {
        if (!hulks.length || !r.chance(0.65)) return scatter();
        const h = r.pick(hulks);
        return add(h.pos, scale(unitVector(r), h.radius + Math.abs(gaussian(r)) * 90 + 10));
      };
    }
    default:
      throw new Error(`unknown field shape '${shape}'`);
  }
}

/**
 * The rocks of a field `field` in radius: `count` tries, `maxRadius` the largest, drawn from `shape`, kept out of
 * `hulks` ([{ pos, radius }]).
 */
export function planField(r, { count, maxRadius, shape, normal = null, hulks = [], field = FIELD_RADIUS }) {
  const radii = Array.from({ length: count }, () => MIN_R + (maxRadius - MIN_R) * r.next() ** 3).sort((a, b) => b - a);
  const draw = sampler(r, shape, normal, hulks, field);
  const grid = createSpatialGrid(CELL);
  for (const h of hulks) grid.insert(h, toV(h.pos), h.radius);
  const reach = Math.max(maxRadius, ...hulks.map((h) => h.radius)); // the largest thing a new rock could touch
  const placed = [];
  const near = [];
  for (const radius of radii) {
    for (let attempt = 0; attempt < PLACE_ATTEMPTS; attempt++) {
      const pos = draw();
      if (!pos) continue;
      const l = len(pos);
      if (l > field || l - radius < CLEAR_RADIUS) continue;
      near.length = 0;
      grid.query(toV(pos), (radius + reach) * ROCK_EXTENT, near);
      if (near.some((o) => dist(o.pos, pos) < (o.radius + radius) * ROCK_EXTENT)) continue;
      const rock = {
        pos, radius,
        axis: unitVector(r),
        spin: r.range(0.05, 0.5) * (12 / Math.max(radius, 12)),
        variant: r.int(0, 5),
      };
      grid.insert(rock, toV(pos), radius);
      placed.push(rock);
      break;
    }
  }
  return placed;
}
