// The hostile satellites a sector may hold (see the world's placeHostile): at most MAX_HOSTILES, outside the waves,
// drawn from the sector's own 'hostile satellites' stream so a sector without one is unchanged.

export const MAX_HOSTILES = 1;

/** A relay (it calls reinforcements) stands from this sector, in this share of sectors… */
export const RELAY_FROM = 3;
export const RELAY_ODDS = 1 / 3;
/** …and a mine tender from this sector, in this share of the rest of the sectors in these fields. */
export const TENDER_FROM = 5;
export const TENDER_ODDS = 1 / 4;
export const TENDER_FIELDS = Object.freeze(['belt', 'wrecks']);
/**
 * How far from the start each is placed: a relay out where you must find it, though within the edge arrows' and the
 * lock's reach (800) from the start; a tender nearer, across the space the sector's fight passes through.
 */
export const HOSTILE_RANGE = Object.freeze({ relay: Object.freeze([500, 750]), tender: Object.freeze([250, 450]) });

/** The hostile satellite sector `s` in `environment` holds, from `rng`: 'relay', 'tender' or null; none in a `planet` sector. */
export function planHostile(rng, s, environment, planet = false) {
  if (planet) return null;
  if (s >= RELAY_FROM && rng.chance(RELAY_ODDS)) return 'relay';
  if (s >= TENDER_FROM && TENDER_FIELDS.includes(environment) && rng.chance(TENDER_ODDS)) return 'tender';
  return null;
}
