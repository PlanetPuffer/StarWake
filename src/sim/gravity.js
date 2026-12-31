// The pull of planets, moons and the star on ships. A body's surface pull grows with its radius and falls
// off with the square of the distance, fading out between 2 and 3 radii, so only flying near one is felt.
// Every pull is weaker than a ship's acceleration, so it bends a course without trapping anyone.
import { Vector3 } from 'three';

export const GRAVITY = Object.freeze({
  perRadius: 0.02, // surface pull per unit of radius, in u/s²: a 500-radius planet pulls 10
  fadeFrom: 2,     // radii from the centre where the pull starts fading
  reach: 3,        // radii from the centre where it is gone
});

const _d = new Vector3();

/** The pull at `pos` from `bodies` (`{ pos, radius, draws }`; `draws` false: none of its), in u/s², written to `out`. Inside a body it holds at surface strength. */
export function gravityAt(bodies, pos, out) {
  out.set(0, 0, 0);
  for (const b of bodies) {
    if (b.draws === false) continue;
    _d.copy(b.pos).sub(pos);
    const d = _d.length();
    const r = b.radius;
    if (d >= r * GRAVITY.reach || d < 1e-6) continue;
    const ratio = r / Math.max(d, r);
    const t = Math.min(1, Math.max(0, (d - r * GRAVITY.fadeFrom) / (r * (GRAVITY.reach - GRAVITY.fadeFrom))));
    const g = GRAVITY.perRadius * r * ratio * ratio * (1 - t * t * (3 - 2 * t));
    out.addScaledVector(_d, g / d);
  }
  return out;
}
