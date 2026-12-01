// Where a fleet battle is met (the fleet battles design, §1, "Built: PR 4"): a route card marked as one, naming the
// rival, from BATTLE_FROM, about one card in BATTLE_ODDS after that, never two sectors running, and one due once
// BATTLE_DUE sectors have passed without one being offered (as planets become due). It claims its part of the sector
// mix's special share by the seam the mix left (sectormix.js SPECIAL_KINDS): its cards are drawn from the odds solo
// held for it, its mix BATTLE_MIX. Pure: its own module so the sector mix can read it without the battle's sim rules.

/** A battle comes from this sector: the curve's top and the borders past, the war's biggest fight is a late-run sector. */
export const BATTLE_FROM = 7;
/**
 * A card's odds of being drawn a battle, out of the sector mix's special share (as a run share, sectormix.js
 * runShare). Before BATTLE_FROM, and wherever the card rules turn one away, its slice falls back to solo. The rules
 * turn away about a third (a third of the cards are planet cards, and none comes right after a battle or second in a
 * draw), so drawn at 1/6 a battle is about one card in ten from BATTLE_FROM (one in 10.2), one sector in 10 flown
 * (measured in tests/battleroute.test.js): the spec's "about one card in eight", as near as the special share allows
 * beside the three objectives (see sectormix.js SPECIAL_KINDS).
 */
export const BATTLE_ODDS = 1 / 6;
/** Once this many sectors from BATTLE_FROM on have offered no battle, the next route offers one (see run.js routeCards). */
export const BATTLE_DUE = 10;

/**
 * A battle won gives this many times a cleared sector's standing (the fleet battles design, §6): a solo sector's two
 * (its clear and its boss, see run.js masteryGained) times three, the clear and the rival capital downed counting two
 * of the six.
 */
export const BATTLE_STANDING = 3;

/** A battle sector's mix: no wing (your side's fleet is its allies). */
export const BATTLE_MIX = Object.freeze({ kind: 'battle', wing: 0 });

/** Whether `mix` (null: none) is a fleet battle's. */
export const isBattle = (mix) => mix?.kind === BATTLE_MIX.kind;

/**
 * Whether a route card for sector `k` may hold `mix`'s battle: a battle's mix, from BATTLE_FROM, never a `planet`
 * card (a battle has no descent), never right `after` a battle sector (the run's `battle`: never two running), and not
 * when a card before it in the draw already `held` one (at most one a draw, so one can always be avoided).
 */
export function battleCard(mix, { k, planet, after, held }) {
  return isBattle(mix) && k >= BATTLE_FROM && !planet && !after && !held;
}
