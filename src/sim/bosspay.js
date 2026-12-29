// What a boss pays: about one hangar upgrade at that point in a run (see the spec,
// docs/superpowers/specs/2026-11-25-boss-pay-design.md). Its whole take, at ×1, is its kill, all its parts and its
// share of the sector clear; the world pays it in score, so credits stay the score ÷ 10.

/**
 * Where in its sector's band each boss pays, 0 its bottom and 1 its top: by toughness, the order the bosses join the
 * pool (the game's own ladder of harder fights), the dreadnought above the carrier by its hull and parts, one even step
 * apart; the Arsenal between the Devilfish and the Storm Fort, by its toughness; the Swarm a step of its own between the Storm Fort
 * and the maelstrom (its design, §10); the Ghost between the maelstrom and the ovarch; the Organ between the ovarch and the prism. the prison barge between the Storm Fort and the Swarm. Every boss must have one (spawnBoss refuses a boss without): a new boss takes the place its toughness earns.
 */
export const BOSS_WEIGHT = Object.freeze({
  carrier: 0, dreadnought: 1 / 8, devilfish: 2 / 8, arsenal: 5 / 16, stormfort: 3 / 8, barge: 7 / 16, droneswarm: 4 / 8, maelstrom: 5 / 8, ghost: 11 / 16, ovarch: 6 / 8, organ: 13 / 16, prism: 7 / 8, ironmaw: 1, greatgate: 1, // (the Gate, the story's last, in no pool)
});

/**
 * The bands, `[sector, bottom, top]` in credits, each about one upgrade level of the hangar at that point: a level 2–3
 * in sectors 1–2, a level 3–4 in sectors 4–5, a level 4–5 by sector 8. Between them a band rises evenly; past the last
 * it keeps the growth of the last two.
 */
const BANDS = Object.freeze([[1, 150, 250], [2, 150, 250], [4, 400, 500], [5, 400, 500], [8, 700, 900]]);

/** Of a boss's pay, the share the sector clear pays, in full whoever finished it; its kill and its parts' pay the rest. */
export const BOSS_CLEAR_SHARE = 0.5;

/** Sector `s`'s band, `[bottom, top]` in credits (sector 1's below it). */
function bandAt(s) {
  const next = BANDS.findIndex(([from]) => from >= s); // the first band at or past `s` ends its stretch…
  const i = next === -1 ? BANDS.length - 1 : Math.max(1, next); // …or, past the last, the last stretch carries on
  const [s0, lo0, hi0] = BANDS[i - 1], [s1, lo1, hi1] = BANDS[i];
  const t = Math.max(0, (s - s0) / (s1 - s0));
  return [lo0 + t * (lo1 - lo0), hi0 + t * (hi1 - hi0)];
}

/** What a boss of `role` pays in sector `s`, in whole credits at ×1: its kill, all its parts and its share of the clear. */
export function bossPay(role, s) {
  if (!Object.hasOwn(BOSS_WEIGHT, role)) throw new Error(`boss '${role}' has no weight in BOSS_WEIGHT`);
  const [lo, hi] = bandAt(s);
  return Math.round(lo + BOSS_WEIGHT[role] * (hi - lo));
}

/**
 * What crippling a capital ship pays in sector `s` (a raid sector's, see capitalraid.js): the top of the sector's band,
 * what a boss of weight 1 pays, its clear's share and its parts' as a boss's. The bosses' ladder is untouched.
 */
export const capitalPay = (s) => Math.round(bandAt(s)[1]);

/** A fleet battle won pays this many times capitalPay (the fleet battles design, §6): the war's biggest fight. */
export const BATTLE_PAY = 1.5;
/**
 * What a fleet battle won pays in sector `s`, in whole credits at ×1: the rival capital's parts their share and the
 * win the clear's (BOSS_CLEAR_SHARE), as a boss's; the finishing bonus (FINISH_SHARE) on top of it.
 */
export const battlePay = (s) => Math.round(BATTLE_PAY * capitalPay(s));
/** An attack on your base pays by its size (baseattack.js attackPay): this share for beating it, the rest for its force (see basefight.js). */
export const ATTACK_WIN = 0.5;
/** Finishing the rival capital's core yourself pays this share of battlePay more (see world.js's battle clear). */
export const FINISH_SHARE = 0.25;

/**
 * What an objective sector puts at stake in sector `s` (see objectives.js): what a boss of the middle of the sector's
 * band pays, weight ½. The bosses' ladder is untouched.
 */
export const objectivePay = (s) => Math.round((bandAt(s)[0] + bandAt(s)[1]) / 2);
