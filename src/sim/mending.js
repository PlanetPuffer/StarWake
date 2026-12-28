// The repair drones' work on a ship's hull (the story design): so much of it a second, once the ship has been left alone.
// Both that mend go by it: the living hull's (wound.js) and, with the relic, a wreck's crew (wreckcrews.js).

/** They mend this share of the whole hull a second… */
export const MEND_RATE = 0.012;
/** …once it has gone this long unhit. */
export const MEND_AFTER = 4;

const LIFE = (d) => d.hull + d.shield + d.flesh;

/** `ship`'s hull as they mend it: `calm(dt)`, asked once a step, whether it has been left alone so long; `mend(dt, most)` a step of it, at most `most`: what was mended. */
export function createMending(ship) {
  let had = Infinity, quiet = MEND_AFTER;
  return {
    calm(dt) {
      const left = LIFE(ship.dmg);
      quiet = left < had - 1e-6 ? 0 : quiet + dt;
      had = left;
      return quiet >= MEND_AFTER;
    },
    mend(dt, most = Infinity) {
      const d = ship.dmg, was = d.hull;
      d.hull = Math.min(d.hullMax, was + Math.min(most, MEND_RATE * d.hullMax * dt));
      had = LIFE(d);
      return d.hull - was;
    },
  };
}
