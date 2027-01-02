// What drives at Cairn is drawn smaller than it is built, and more of it comes: how large, how many a dropship lands, and what each has
// of what one of full size has (vehicles.js VEHICLES), so that a whole landing has the hull and does the harm a second of the few it stands for.

/** How large every vehicle at Cairn is, theirs and your Garage's, in hull, room, lanes and muzzles: 1 is as built. */
export const SMALLER = 0.6;
/** What a dropship lands, and what stalkers, which come with nobody else, count as on the ground; how many of those it lands, for the one they stand for. */
export const LANDS = 7, STALKERS = 2;
/** One of several that stand for fewer fires this many times as seldom (of a burst, so many fewer in the same time), each shot the harder for it: fewer shells in the air at once. */
export const SELDOM = 1.5;

/**
 * …and its hull this many times what its share of one of full size comes to: a smaller mark is missed the more, so that with the whole of it
 * a tank lived 24.1 s where one of full size does 22.6, and a siege ran past its length (with this, 21.0 s, and it does not). Theirs as they
 * land only: what you bought for your Garage has its own hull (garagefight.js), and a shield vehicle, which comes alone, all of it.
 */
export const THINNER = 0.75;
/**
 * What of its worth on one of full size a hit by gun `role` of your base's is on one that lands for a share of one: a gun that is laid misses a smaller mark no more than a large one, so
 * as much less as the hull is thinner; and of a siege mortar's, whose one shell reaches most of a landing where it reached one or two, as much less again (so for the Bloom's packs: ON_CROWD,
 * basepods.js). A ship of the base's own has the first of these too. Not a gun on one you have marked, which it has as it is: there it is you who would miss. Without this a base fighting alone had them in two thirds of the time, and won 31 sieges of 36 where it had won 19.
 */
export const gunsOnMany = (role) => THINNER * (role === 'mortar' ? 0.45 : 1);

const many = (kinds, kind) => kinds.reduce((n, k) => n + (k === kind ? 1 : 0), 0);
/** Who lands for a squad of three, `few`: of two tanks and one other five and two, in rows of two; of a shield vehicle and who shelters by it that one, and four. */
export const landingOf = (few) => (few[0] === 'shield' ? [few[0], few[1], few[1], few[1], few[1]] : [...few, few[0], few[0], few[0], few[2]]);
/** What of a kill's pay and of its chances `ship` is: one of many's share (a raider's, baseraiders.js; a landed vehicle's, `landedShare`), else the whole. */
export const partOf = (ship) => ship.raider?.paysShare ?? ship.landedShare ?? 1;
/** `st` (one of VEHICLES) as it drives out of a dropship at Cairn, with `share` of its strength. */
export const landedOf = (st, share) => (share === 1 ? st : { ...sharedOf(st, share), hull: st.hull * share * THINNER });
/** What share of one of full size each `kind` of a landing has, that stands for `few`. */
export const shareOf = (few, kind) => many(few, kind) / many(landingOf(few), kind);
/** `st` (one of VEHICLES) at `share` of its strength: that much of the hull, and of the harm a second of each of its guns. */
export function sharedOf(st, share) {
  if (share === 1) return st;
  const gun = (g) => (g.every || g.burst ? { ...g, damage: g.damage * share * SELDOM, ...(g.every ? { every: g.every * SELDOM } : { burst: g.burst / SELDOM, apart: g.apart * SELDOM }) } : { ...g, damage: g.damage * share });
  return { ...gun(st), hull: st.hull * share, ...(st.light && { light: gun(st.light) }) };
}
