// Which part of a planet you come down on. A planet is some few kinds of region, one of them its great place, which about one
// landing in three is beside; from the others it shows far off (its smoke, its light). A landing is its seed: another seed, another
// part of the planet; the same seed, the same ground. Its draws come from a stream of their own, so a seed's sky, sun and wind
// (gen/terrain.js planSurface) stay as they are without it.
import { createRng } from '../../core/rng.js';

/** Each planet's regions: its great place, and the others. */
export const REGIONS = Object.freeze({
  lava: Object.freeze({ great: 'caldera', others: Object.freeze(['rivers', 'basalt', 'vents']) }),
});
const GREAT_ODDS = 1 / 3;
const FAR = [5200, 8200]; // how far off the great place stands from the other regions

/**
 * The region `seed` lands on of planet `place` (a key of REGIONS): `{ kind, great (it is the great place), toward (the way to the great
 * place, radians from -z toward +x), away (how far off its middle is; null beside it: the region's own layout says), r (the stream for laying the region out) }`.
 */
export function planRegion(seed, place) {
  const { great, others } = REGIONS[place], r = createRng(seed).fork(`places:${place}`);
  const here = r.next() < GREAT_ODDS, kind = r.pick(others), toward = r.range(0, Math.PI * 2), away = r.range(...FAR); // (all drawn either way)
  return { kind: here ? great : kind, great: here, toward, away: here ? null : away, r: r.fork('land') };
}
