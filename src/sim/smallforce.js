// What drives at Cairn, and in a battle between two armies (`warSquadOf` on), is drawn smaller than it is built, and more of it comes: how large, how many a dropship lands, and what each has
// of what one of full size has (vehicles.js VEHICLES), so that a whole landing has the hull and does the harm a second of the few it stands for.

import { PLACES_OF } from './vehicles.js';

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

const many = (kinds, kind) => kinds.reduce((n, k) => n + (k === kind ? 1 : 0), 0);
/** Who lands for a squad of three, `few`: of two tanks and one other five and two, in rows of two; of a shield vehicle and who shelters by it that one, and four. */
export const landingOf = (few) => (few[0] === 'shield' ? [few[0], few[1], few[1], few[1], few[1]] : [...few, few[0], few[0], few[0], few[2]]);
/** What of a kill's pay and of its chances `ship` is: one of many's share (a raider's, baseraiders.js; a landed vehicle's, `landedShare`), else the whole. */
export const partOf = (ship) => ship.raider?.paysShare ?? ship.landedShare ?? 1;
/** `st` (one of VEHICLES) as it drives out of a dropship at Cairn, with `share` of its strength. */
export const landedOf = (st, share) => (share === 1 ? st : { ...sharedOf(st, share), hull: st.hull * share * THINNER });
/** What share of one of full size each `kind` of a landing has, that stands for `few`. */
export const shareOf = (few, kind) => many(few, kind) / many(landingOf(few), kind);
/** In a battle, whose armies fire at each other, such a one's shot at the ground is so much harder besides: as a smaller mark is missed the more, a squad would do that much less to another than one of three did. */
export const MISSED = 1.15;
/** …and a flak tank's burst so many times shorter: twice the flak tanks put as many shells in the sky as half of them did. */
export const BURSTS = 2;
/** `st` (one of VEHICLES) at `share` of its strength: that much of the hull, and of the harm a second of each of its guns, `harder` by so much at the ground (a flak tank's is for the sky, and a light gun as it goes at whoever flies), a burst cut by `bursts`. */
export function sharedOf(st, share, { harder = 1, bursts = SELDOM } = {}) {
  if (share === 1) return st;
  const light = (g) => ({ ...gun(g), ...(g.rakes && { rakes: { ...g.rakes, damage: g.rakes.damage * share * SELDOM * harder, gap: g.rakes.gap.map((s) => s * SELDOM) } }) }); // (a battle's rakes the ground too)
  const gun = (g) => {
    const seldom = g.burst ? bursts : g.every ? SELDOM : 1;
    return { ...g, damage: g.damage * share * seldom, ...(g.every && { every: g.every * seldom }), ...(g.burst && { burst: g.burst / seldom, apart: g.apart * seldom }) };
  };
  const own = gun(st);
  return { ...own, damage: own.damage * (st.burst ? 1 : harder), hull: st.hull * share, ...(st.light && { light: light(st.light) }) };
}

/** Who drives in a battle for a squad of `few` (vehicles.js squadOf): two for each, a heavy one as it is; its tanks before whoever keeps behind them, as that is how they leave their dropship. */
export const warSquadOf = (few) => few.flatMap((kind) => (PLACES_OF[kind] ? [kind] : [kind, kind]));
/** What share of one of full size each `kind` of those has: so a squad is as strong, and takes as many places, as it was. */
export const warShareOf = (kind) => (PLACES_OF[kind] ? 1 : 1 / 2);
