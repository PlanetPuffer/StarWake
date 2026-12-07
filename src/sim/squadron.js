// Your squadron (the war design, §3): the named pilots of your side's roster who fly with you, in place of the
// anonymous wingmen a squadron sector brings. The pick is the campaign's (campaign.js `squadron`); this is who of it
// launches with a run and how each flies: their own player ship and look from their seed, a wingman's kit of their
// tier, their tier's hull, and their traits and habit on the wing (wing.js). Pure; the world flies them.
import { createRng } from '../core/rng.js';
import { SHIP_IDS } from './progress.js';
import { planKit } from './kits.js';
import { PILOT_HULL, TIERS, tierOf, traitsOf } from './pilots.js';
import { ELITE_WING_HULL, mateTemper } from './wing.js';
import { wingOf } from './sectormix.js';

/** Each habit (pilots.js HABITS) as a mate flies it on your wing (see wing.js), in words for their dossier. */
export const MATE_HABITS = Object.freeze({
  guardian: 'Goes after whoever is shooting at you, above anyone else',
  grudge: 'Goes after whoever hurt them, however long ago',
  hunter: 'Goes for your target above anyone else',
  jinker: 'Jinks hard with an enemy on their tail',
  stubborn: 'Never breaks off, however hurt',
  wingmate: 'Keeps close to your wing',
});

/** A mate's kit is a wingman's (kits.js ALLY_KIT) at this level by tier: a rookie's with no module. */
export const MATE_LEVEL = Object.freeze({ rookie: 1, regular: 3, veteran: 5 });
/**
 * A mate's hull and shield over a plain wingman's, by tier: as much over an elite wingman's (ELITE_WING_HULL) as a
 * named pilot of the tier is over an elite (pilots.js PILOT_HULL), so a regular is an elite wingman.
 */
export const MATE_HULL = Object.freeze(Object.fromEntries(TIERS.map((t) => [t, (ELITE_WING_HULL * PILOT_HULL[t]) / PILOT_HULL.regular])));

/** The tier a mate of tier `tier` flies at with your rank's `floor` (ranks.js `mates`): the higher of the two. */
export const flownTier = (tier, floor) => TIERS[Math.max(TIERS.indexOf(tier), TIERS.indexOf(floor))];

/** The player ship pilot `p` flies with you, from their own seed: one of the six. */
export const mateShip = (p) => SHIP_IDS[createRng(p.seed).fork('ship').int(0, SHIP_IDS.length - 1)];

/** A mate's kit at `tier` from their `seed`: a wingman's, at MATE_LEVEL, drawn afresh at each tier as a rival's is. */
export function mateKit(seed, tier) {
  const kit = planKit(createRng(seed).fork(`wing kit ${tier}`), 'wingman');
  return { ...kit, level: MATE_LEVEL[tier], module: tier === 'rookie' ? null : kit.module };
}

/**
 * Who of `campaign`'s squadron launches with a run flown for `side` with its rank's `perks` (ranks.js): the picked
 * pilots not recovering, in the order picked, as many as `squadSlots`, each as a mate: `{ id, side, given, family,
 * callsign, habit, traits, tier, ship, look, kit, temper }`, their traits now, `tier` the one they fly at (see
 * flownTier: a Grand Marshal's arrive as veterans, their record untouched), their ship and look (the seed of its plan
 * and paint), kit and temperament on the wing (wing.js mateTemper) from their seed. None for a side not at war.
 */
export function squadronFor(campaign, side, perks) {
  if (!campaign.sides.includes(side)) return [];
  const roster = campaign.rosters[side];
  return (campaign.squadron[side] ?? [])
    .map((id) => roster.find((p) => p.id === id))
    .filter((p) => p && p.out === 0)
    .slice(0, perks.squadSlots)
    .map((p) => {
      const tier = flownTier(tierOf(p.xp), perks.mates);
      return {
        id: p.id, side, given: p.given, family: p.family, callsign: p.callsign, habit: p.habit, traits: traitsOf(p), tier,
        ship: mateShip(p), look: createRng(p.seed).fork('look').int(0, 0xffffffff), kit: mateKit(p.seed, tier),
        temper: mateTemper(createRng(p.seed).fork('temper')),
      };
    });
}

/**
 * The mates of `squadron` (a run's, as it stands) who fly a sector of `mix`: wherever a wing of your side flies (a
 * squadron sector's, an escort's when its card brings one, a defend's: see sectormix.js wingOf), the mates take its places
 * first, so as many of them as there are places; none in a sector with no wing.
 */
export const flyingMates = (squadron, mix) => squadron.slice(0, wingOf(mix));
