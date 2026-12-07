// Your squadron (the war design, §3): the named pilots of your side's roster who fly with you, in place of the
// anonymous wingmen a squadron sector brings. The pick is the campaign's (campaign.js `squadron`); this is who of it
// launches with a run and how each flies: their own player ship and look from their seed, a wingman's kit of their
// tier, their tier's hull, and their traits and habit on the wing (wing.js). Pure; the world flies them.
import { createRng } from '../core/rng.js';
import { PRICES, SHIP_IDS, shipStats } from './progress.js';
import { planKit } from './kits.js';
import { MAX_LEVEL, MIN_LEVEL } from './arsenal.js';
import { PILOT_HULL, TIERS, tierOf, traitsOf, upgradesOf } from './pilots.js';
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

/**
 * A mate's kit at `tier` from their `seed`: a wingman's, drawn afresh at each tier as a rival's is, at MATE_LEVEL or
 * the level `bought` for them (see MATE_TRACKS), the higher, at most MAX_LEVEL.
 */
export function mateKit(seed, tier, bought = MIN_LEVEL) {
  const kit = planKit(createRng(seed).fork(`wing kit ${tier}`), 'wingman');
  return { ...kit, level: Math.min(MAX_LEVEL, Math.max(MATE_LEVEL[tier], bought)), module: tier === 'rookie' ? null : kit.module };
}

// Squadron upgrades (docs/superpowers/specs/2026-12-07-squadron-upgrades-design.md): credits put into a pilot of your
// side, kept on the pilot (pilots.js `upgrades`). Two tracks, each a level 1 (none) to 5.

/** Each level of armour past 1 adds this to a mate's hull and shield (as your Hull track adds to yours). */
export const ARMOUR_STEP = 0.15;
/** A mate's hull and shield times this at armour `level`. */
export const mateArmour = (level) => 1 + ARMOUR_STEP * (level - MIN_LEVEL);
/** A mate upgrade costs this many times the same step on your own ship (the owner's "a bit more expensive"). */
export const MATE_PRICE = 1.5;
/**
 * The tracks: `kit`, the least level their wing kit flies at (see mateKit), priced as an item's level of yours
 * (PRICES.level); `armour`, priced as a level of your Hull track (PRICES.track). Each in words for the page.
 */
export const MATE_TRACKS = Object.freeze({
  kit: Object.freeze({ name: 'Wing kit', blurb: "Their kit's secondary, shield and module (a regular's and up) a level stronger; its primary is the same at every level.", prices: PRICES.level }),
  armour: Object.freeze({ name: 'Armour', blurb: `+${ARMOUR_STEP * 100}% hull and shield a level, over their tier's.`, prices: PRICES.track }),
});

/** The level of `track` pilot `p` flies at with your rank's mate floor `floor` (ranks.js `mates`): kit by mateKit. */
export function mateLevel(p, track, floor) {
  const u = upgradesOf(p);
  return track === 'kit' ? Math.min(MAX_LEVEL, Math.max(MATE_LEVEL[flownTier(tierOf(p.xp), floor)], u.kit)) : u.armour;
}

/**
 * What raising `track` of pilot `id` of your side costs with `progress`: `{ price, level, next }` (the level they fly
 * at now and the one it buys), or why not (`{ reason }`): `'side'` flying for no side at war (the Bloom's has no
 * squadron), `'unknown'` for a pilot not on your side's roster or a track there is not, `'max'` at level 5 as they fly
 * (a veteran's kit, and every Grand Marshal's mate's). A pilot recovering can be.
 */
export function mateQuote(progress, id, track) {
  const { campaign } = progress.war;
  if (!campaign.sides.includes(progress.side)) return { reason: 'side' };
  const p = campaign.rosters[progress.side].find((x) => x.id === id);
  if (!p || !Object.hasOwn(MATE_TRACKS, track)) return { reason: 'unknown' };
  const level = mateLevel(p, track, shipStats(progress).perks.mates);
  if (level >= MAX_LEVEL) return { reason: 'max' };
  return { price: MATE_PRICE * MATE_TRACKS[track].prices[level - MIN_LEVEL], level, next: level + 1 };
}

/**
 * How many of `mates` flying (squadronFor's, or as the harness models them: `{ kit: { level } }`) weigh on the waves as
 * veterans (see sectormix.js VETERAN_WAVE): those whose wing kit flies above a regular's level (3), a veteran's (5) or
 * one raised for them to 4 or 5, which lands most of a veteran's fire (tests/curvekit.js MATE_FIRE). Their armour
 * weighs nothing: it lands no more fire (measured). Counted by halves (a level 4 kit as half a veteran), two mates at 4
 * in a Compact squadron of three places left a gunned Compact pilot's sector 12 under its floor (0.8999, band 0.9).
 */
export const waveWorth = (mates) => mates.filter((m) => m.kit.level > MATE_LEVEL.regular).length;

/** Raise `track` of pilot `id` of your side: a new progress with the credits paid (see mateQuote), or why not. */
export function buyMate(progress, id, track) {
  const q = mateQuote(progress, id, track);
  if (q.reason) return { ok: false, reason: q.reason };
  if (progress.credits < q.price) return { ok: false, reason: 'credits' };
  const { campaign } = progress.war, side = progress.side;
  const roster = campaign.rosters[side].map((p) => (p.id === id ? { ...p, upgrades: { ...upgradesOf(p), [track]: q.next } } : p));
  return {
    ok: true,
    progress: { ...progress, credits: progress.credits - q.price, war: { ...progress.war, campaign: { ...campaign, rosters: { ...campaign.rosters, [side]: roster } } } },
  };
}

/**
 * Who of `campaign`'s squadron launches with a run flown for `side` with its rank's `perks` (ranks.js): the picked
 * pilots not recovering, in the order picked, as many as `squadSlots`, each as a mate: `{ id, side, given, family,
 * callsign, habit, traits, tier, ship, look, kit, armour, temper }`, their traits now, `tier` the one they fly at (see
 * flownTier: a Grand Marshal's arrive as veterans, their record untouched), their ship and look (the seed of its plan
 * and paint), kit (at the level bought for them, if higher) and temperament on the wing (wing.js mateTemper) from their
 * seed, and the armour level bought for them (see mateArmour). None for a side not at war.
 */
export function squadronFor(campaign, side, perks) {
  if (!campaign.sides.includes(side)) return [];
  const roster = campaign.rosters[side];
  return (campaign.squadron[side] ?? [])
    .map((id) => roster.find((p) => p.id === id))
    .filter((p) => p && p.out === 0)
    .slice(0, perks.squadSlots)
    .map((p) => {
      const tier = flownTier(tierOf(p.xp), perks.mates), u = upgradesOf(p);
      return {
        id: p.id, side, given: p.given, family: p.family, callsign: p.callsign, habit: p.habit, traits: traitsOf(p), tier,
        ship: mateShip(p), look: createRng(p.seed).fork('look').int(0, 0xffffffff), kit: mateKit(p.seed, tier, u.kit), armour: u.armour,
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
