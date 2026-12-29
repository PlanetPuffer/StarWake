// Derelict satellites: dead satellites drifting through a space sector as scenery you can shoot open. Plain data from
// the sector seed's own fork, so the rocks, hulks and bodies keep their layouts; the sim breaks them as rocks.
import { CLEAR_RADIUS, FIELD_RADIUS, ROCK_EXTENT } from './field.js';
import { add, basis, dist, gaussian, len, scale, unitVector } from './geom.js';

/** The six kinds, by what the Encounters page calls each (drawn by gen/shipkit/deadsatellites.js). */
export const SATELLITE_NAMES = Object.freeze({ comsat: 'Relay, one wing snapped', dish: 'Great dish', telescope: 'Telescope', sentry: "A navy's gun satellite", station: 'Little station', depot: 'Fuel depot' });
export const SATELLITE_DESIGNS = Object.freeze(Object.keys(SATELLITE_NAMES));
/** How many derelicts each environment holds, [fewest, most] (twice as many in a salvage field). */
export const SATELLITE_COUNTS = Object.freeze({ wrecks: [6, 9], ringed: [4, 6], belt: [3, 5], nebula: [2, 4], corona: [2, 3] });
/** A derelict's radius, [smallest, largest]; its hull grows with it (a rock's hit points at that radius). */
export const SATELLITE_RADIUS = Object.freeze([8, 20]);
/** A middling derelict's radius: the one its Encounters entry quotes and shows. */
export const SATELLITE_MIDDLE = (SATELLITE_RADIUS[0] + SATELLITE_RADIUS[1]) / 2;
const SPIN = [0.04, 0.2];   // radians a second: a slow tumble
const RING_HALF = 30;       // how far off the ring plane a ringed giant's derelicts drift
const ATTEMPTS = 40;

/**
 * Where `env`'s derelicts are drawn: near a hulk (wrecks), in the ring plane through the spawn with normal `normal`
 * (ringed), inside a cloud bank (nebula), near a rock (belt), or anywhere in the field (corona; the heat is kept out
 * after).
 */
function sampler(r, env, { rocks, hulks, normal, clouds, field }) {
  const anywhere = () => {
    const v = scale(unitVector(r), field * Math.cbrt(r.next()));
    v[1] *= 0.5;
    return v;
  };
  switch (env) {
    case 'wrecks':
      if (!hulks.length) return anywhere;
      return () => {
        const h = r.pick(hulks);
        return add(h.pos, scale(unitVector(r), h.radius + 15 + Math.abs(gaussian(r)) * 70));
      };
    case 'ringed': {
      const [u, w] = basis(normal);
      return () => {
        const a = r.range(0, Math.PI * 2), d = Math.sqrt(r.next()) * field;
        return add(add(scale(u, Math.cos(a) * d), scale(w, Math.sin(a) * d)), scale(normal, r.range(-RING_HALF, RING_HALF)));
      };
    }
    case 'nebula':
      return () => {
        const c = r.pick(clouds);
        return add(c.pos, scale(unitVector(r), c.radius * 0.8 * Math.cbrt(r.next())));
      };
    case 'belt':
      if (!rocks.length) return anywhere;
      return () => {
        const k = r.pick(rocks);
        return add(k.pos, scale(unitVector(r), k.radius + 20 + r.next() * 80));
      };
    default:
      return anywhere;
  }
}

/**
 * The derelicts of a sector in `env`, each `{ pos, radius, design, axis, spin }`, drawn from `r` (its own fork): its
 * SATELLITE_COUNTS, twice that with `salvage`, as many as fit inside the field (`field` in radius), clear of the
 * spawn, the `rocks`, the `hulks` and each other, and outside `heat` of the `star` (its heat radius).
 */
export function planSatellites(r, env, {
  rocks = [], hulks = [], normal = null, clouds = [], star = null, heat = 0, salvage = false, field = FIELD_RADIUS,
} = {}) {
  const [lo, hi] = SATELLITE_COUNTS[env];
  const count = r.int(lo, hi) * (salvage ? 2 : 1);
  const draw = sampler(r, env, { rocks, hulks, normal, clouds, field });
  const placed = [];
  for (let i = 0; i < count; i++) {
    const radius = r.range(...SATELLITE_RADIUS);
    for (let attempt = 0; attempt < ATTEMPTS; attempt++) {
      const pos = draw();
      const l = len(pos);
      if (l + radius > field || l - radius < CLEAR_RADIUS) continue;
      if (star && dist(star.pos, pos) - radius <= heat) continue;
      if ([...rocks, ...hulks, ...placed].some((o) => dist(o.pos, pos) < (o.radius + radius) * ROCK_EXTENT)) continue;
      placed.push({ pos, radius, design: r.pick(SATELLITE_DESIGNS), axis: unitVector(r), spin: r.range(SPIN[0], SPIN[1]) });
      break;
    }
  }
  return placed;
}
