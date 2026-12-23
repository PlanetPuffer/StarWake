// Your squadron (the war design, §3): the named pilots of your side's roster who fly with you, in place of the
// anonymous wingmen a squadron sector brings. The pick is the campaign's (campaign.js `squadron`); this is who of it
// launches with a run and how each flies: their own player ship and look from their seed, a wingman's kit of their
// tier, their tier's hull, and their traits and habit on the wing (wing.js). Pure; the world flies them.
import { createRng } from '../core/rng.js';
import { PRICES, SHIPS, SHARED_SHIPS, TRACKS, shipStats, trackIds } from './progress.js';
import { shieldFor } from './modules.js';
import { gunsAtRank, planKit } from './kits.js';
import { MAX_LEVEL, MIN_LEVEL } from './arsenal.js';
import { backgroundOf } from './voices/background.js';
import { MEDIC_STEP, RECOVERY, SEAT_STEP, TIERS, TIER_LEVEL, TIER_XP, UPGRADE_MAX, tierOf, traitsOf, upgradesOf } from './pilots.js';
import { ELITE_WING_HULL, mateTemper } from './wing.js';
import { wingOf } from './sectormix.js';
import { deedsToSay } from './memory.js';
import { trustOf } from './story.js';

/** Each habit (pilots.js HABITS) as a mate flies it on your wing (see wing.js), in words for their dossier. */
export const MATE_HABITS = Object.freeze({
  guardian: 'Goes after whoever is shooting at you, above anyone else',
  grudge: 'Goes after whoever hurt them, however long ago',
  hunter: 'Goes for your target above anyone else',
  jinker: 'Jinks hard with an enemy on their tail',
  stubborn: 'Never breaks off, however hurt',
  wingmate: 'Keeps close to your wing',
});

/** A mate's kit is a wingman's (kits.js ALLY_KIT) at this level by tier (pilots.js TIER_LEVEL): a rookie's with no module. */
export const MATE_LEVEL = TIER_LEVEL;
/**
 * A mate's hull and shield over an elite wingman's (ELITE_WING_HULL), by tier: a rookie three quarters of one, a regular
 * an elite wingman, a veteran twice one (as the war design first set them).
 */
const MATE_TIER_HULL = Object.freeze({ rookie: 0.75, regular: 1, veteran: 2 });
/** A mate's hull and shield over a plain wingman's, by tier (see MATE_TIER_HULL). */
export const MATE_HULL = Object.freeze(Object.fromEntries(TIERS.map((t) => [t, ELITE_WING_HULL * MATE_TIER_HULL[t]])));

/** The tier a mate of tier `tier` flies at with your rank's `floor` (ranks.js `mates`): the higher of the two. */
export const flownTier = (tier, floor) => TIERS[Math.max(TIERS.indexOf(tier), TIERS.indexOf(floor))];

/** The player ship pilot `p` flies, from their own seed: one of the six, a mate's with you and a rival's against you. */
export const mateShip = (p) => SHARED_SHIPS[createRng(p.seed).fork('ship').int(0, SHARED_SHIPS.length - 1)];

/**
 * A rival's hull and shield over a player's in the same ship at the same level, by tier (the rival flights design, §4,
 * the owner's of 2026-12-08: about 1.5× a rookie rising to about 2.5× a veteran, tuned with dodging doing most of the
 * work): with their dodging (wing.js DODGE) one rival takes the reference pilot at full upgrades about the owner's time
 * to kill (a rookie about 12 s, a regular 18, a veteran 25 to 30: tests/rivals.test.js). Dodging alone about doubles
 * it, so these sit under the owner's first figures.
 */
export const RIVAL_TOUGH = Object.freeze({ rookie: 1.3, regular: 1.35, veteran: 1.6 });
/**
 * A rival of `tier` in player ship `shipId` with `kit` (pilots.js rivalKit's), whatever the sector: `{ hull, shield,
 * regenDelay, regenRate }`, RIVAL_TOUGH of the tier times a player's in that ship at the kit's level: the hull the
 * ship's times its Hull track at that level, the shield the kit's (modules.js shieldFor) times the ship's, and its
 * Plating track at that level where the ship carries one (as progress.js shipStats builds yours). Its shield refills
 * at the kit's own rate.
 */
export function rivalToughness(shipId, kit, tier, tuning) {
  const s = SHIPS[shipId], k = RIVAL_TOUGH[tier], lift = (track) => (trackIds(shipId).includes(track) ? 1 + TRACKS[track].step * (kit.level - MIN_LEVEL) : 1);
  const shield = shieldFor({ id: kit.shield, level: kit.level }, tuning);
  return { hull: k * tuning.playerHull * s.hull * lift('hull'), shield: k * shield.capacity * s.shield * lift('plating'), regenDelay: shield.regenDelay, regenRate: shield.regenRate };
}

/** A rookie's kit carries its module from this level bought (a regular's level: see mateKit). */
export const ROOKIE_MODULE_AT = MATE_LEVEL.regular;
/**
 * A mate's kit at `tier` from their `seed`: a wingman's, drawn afresh at each tier as a rival's is. Its arms (its
 * primary and secondary, `arms`) fly at the tier's MATE_LEVEL; its shield and module at `level`, the higher of that and
 * the level `bought` for them (see MATE_TRACKS), at most MAX_LEVEL. A rookie's has no module unless one is bought to
 * ROOKIE_MODULE_AT. Your `rank` with the side opens the new primaries its gun may be swapped for (kits.js gunsAtRank): the
 * same draw against a rising threshold, so a mate who took one keeps one as you rise. (What a kit bought lifts is what
 * lands no more fire: the waves are sized by tier alone, see waveWorth.)
 */
export function mateKit(seed, tier, bought = MIN_LEVEL, rank = 0) {
  const kit = planKit(createRng(seed).fork(`wing kit ${tier}`), 'wingman', null, gunsAtRank(rank));
  const level = Math.min(MAX_LEVEL, Math.max(MATE_LEVEL[tier], bought));
  return { ...kit, level, arms: MATE_LEVEL[tier], module: tier === 'rookie' && level < ROOKIE_MODULE_AT ? null : kit.module };
}

// Squadron upgrades (docs/superpowers/specs/2026-12-07-squadron-upgrades-design.md): credits put into a pilot of your
// side. Training is experience toward their next tier; the rest are kept on the pilot (pilots.js `upgrades`), each a
// level from 1 (none) to its track's most.

/** Each level of armour past 1 adds this to a mate's hull and shield (as your Hull track adds to yours). */
export const ARMOUR_STEP = 0.15;
/** A mate's hull and shield times this at armour `level`. */
export const mateArmour = (level) => 1 + ARMOUR_STEP * (level - MIN_LEVEL);
/** A mate upgrade costs this many times the same step on your own ship (the owner's "a bit more expensive"). */
export const MATE_PRICE = 1.5;
/**
 * Training's price, by the tier trained from: MATE_PRICE times what the promotion would cost on your own ship, rounded
 * up to 50, whatever experience they have toward it (the promotion is worth the same). A rookie to a regular is two kit
 * levels (PRICES.level: 120 and 250) and a third more hull (two Hull levels, 150 and 300): 820, so 1,230; a regular to a
 * veteran is two kit levels (450 and 750) and twice the hull (past your Hull track's whole, 1,900): 3,100, so 4,650.
 */
export const TRAIN_PRICE = Object.freeze({ rookie: 1250, regular: 4650 });
/**
 * The tracks, in the page's order, each with its `name` and `blurb` for the page and its `max` level: `training`
 * (experience to their next tier, its level the tier, priced by TRAIN_PRICE); `kit`, the least level their wing kit
 * flies at (see mateKit), priced as an item's level of yours (PRICES.level); `armour` (see mateArmour), `seat` (see
 * pilots.js SEAT_STEP) and `medic` (pilots.js MEDIC_STEP), each priced as a level of your Hull track (PRICES.track).
 */
export const MATE_TRACKS = Object.freeze({
  training: Object.freeze({ name: 'Training', blurb: "Experience to their next tier: a regular's kit, module and hull, then a veteran's.", max: TIERS.length }),
  kit: Object.freeze({ name: 'Wing kit', blurb: `Their kit's shield a level stronger, and a rookie's kit gains its module at ${ROOKIE_MODULE_AT}; their guns and module stay at their tier's level.`, max: UPGRADE_MAX.kit, prices: PRICES.level }),
  armour: Object.freeze({ name: 'Armour', blurb: `+${ARMOUR_STEP * 100}% hull and shield a level, over their tier's.`, max: UPGRADE_MAX.armour, prices: PRICES.track }),
  seat: Object.freeze({ name: 'Ejection seat', blurb: `+${Math.round(SEAT_STEP * 100)}% a level to their odds of living through being shot down, with you or elsewhere on the front.`, max: UPGRADE_MAX.seat, prices: PRICES.track }),
  medic: Object.freeze({ name: 'Field medic', blurb: `${MEDIC_STEP === 1 ? 'A run' : `${MEDIC_STEP} runs`} less recovering a level, never under one.`, max: UPGRADE_MAX.medic, prices: PRICES.track }),
});

/**
 * The level of `track` pilot `p` flies at with your rank's mate floor `floor` (ranks.js `mates`): training's their
 * tier on the roster (1 a rookie, 3 a veteran), a kit's by mateKit, the rest as bought.
 */
export function mateLevel(p, track, floor) {
  if (track === 'training') return TIERS.indexOf(tierOf(p.xp)) + 1;
  const u = upgradesOf(p);
  return track === 'kit' ? Math.min(MAX_LEVEL, Math.max(MATE_LEVEL[flownTier(tierOf(p.xp), floor)], u.kit)) : u[track];
}

/**
 * Whether a field medic past `level` still takes a run off any recovery, with your rank's `recovery` perk off it too
 * (pilots.js settlePilots: never under a run).
 */
export const medicShortens = (level, recovery) => RECOVERY[1] - recovery - MEDIC_STEP * (level - MIN_LEVEL) > 1;
/**
 * What your own ship pays to unlock the module a kit level `next` gives pilot `p` (a rookie's at ROOKIE_MODULE_AT, with
 * your rank's mate floor `floor`), else 0: the module comes with that level, so it is priced in.
 */
function moduleUnlock(p, track, next, floor) {
  if (track !== 'kit' || next !== ROOKIE_MODULE_AT || flownTier(tierOf(p.xp), floor) !== 'rookie') return 0;
  return PRICES.unlock[mateKit(p.seed, 'rookie', ROOKIE_MODULE_AT).module] ?? 0;
}

/**
 * What raising `track` of pilot `id` of your side costs with `progress`: `{ price, level, next }` (the level they fly
 * at now and the one it buys), or why not (`{ reason }`): `'side'` flying for no side at war (the Bloom's has no
 * squadron), `'unknown'` for a pilot not on your side's roster or a track there is not, `'max'` at the track's most as
 * they fly (a veteran's kit and training, every Grand Marshal's mate's kit, and a field medic that can take no more
 * off a recovery: see medicShortens). A pilot recovering can be. Training costs TRAIN_PRICE; a rookie's kit level that
 * brings their module costs its unlock too (see moduleUnlock).
 */
export function mateQuote(progress, id, track) {
  const { campaign } = progress.war;
  if (!campaign.sides.includes(progress.side)) return { reason: 'side' };
  const p = campaign.rosters[progress.side].find((x) => x.id === id);
  if (!p || !Object.hasOwn(MATE_TRACKS, track)) return { reason: 'unknown' };
  const t = MATE_TRACKS[track], perks = shipStats(progress).perks, level = mateLevel(p, track, perks.mates);
  if (level >= t.max || (track === 'medic' && !medicShortens(level, perks.recovery))) return { reason: 'max' };
  if (track === 'training') return { price: TRAIN_PRICE[TIERS[level - 1]], level, next: level + 1 };
  return { price: MATE_PRICE * (t.prices[level - MIN_LEVEL] + moduleUnlock(p, track, level + 1, perks.mates)), level, next: level + 1 };
}

/**
 * How many of `mates` flying (squadronFor's, or as the harness models them: `{ tier }`) weigh on the waves as veterans
 * (see sectormix.js VETERAN_WAVE): the veterans, by the tier they fly at. What you buy a mate weighs nothing: their
 * kit's arms fly at their tier's level (see mateKit) and armour lands no more fire (both measured: tests/curvekit.js
 * MATE_FIRE). The waves are planned in whole ships, so a part of a veteran's weight moves nothing, and a kit that landed
 * fire between a regular's and a veteran's could be sized by neither (the war's squadron bands: a regular beside a
 * veteran leaves a gunned Compact pilot's sector 12 at 0.90005, its floor 0.9).
 */
export const waveWorth = (mates) => mates.filter((m) => m.tier === 'veteran').length;

/**
 * Raise `track` of pilot `id` of your side: a new progress with the credits paid (see mateQuote), or why not. Training
 * gives them the experience of their next tier.
 */
export function buyMate(progress, id, track) {
  const q = mateQuote(progress, id, track);
  if (q.reason) return { ok: false, reason: q.reason };
  if (progress.credits < q.price) return { ok: false, reason: 'credits' };
  const { campaign } = progress.war, side = progress.side;
  const raise = (p) => (track === 'training' ? { ...p, xp: TIER_XP[TIERS[q.next - 1]] } : { ...p, upgrades: { ...upgradesOf(p), [track]: q.next } });
  const roster = campaign.rosters[side].map((p) => (p.id === id ? raise(p) : p));
  return {
    ok: true,
    progress: { ...progress, credits: progress.credits - q.price, war: { ...progress.war, campaign: { ...campaign, rosters: { ...campaign.rosters, [side]: roster } } } },
  };
}

/**
 * Who of `campaign`'s squadron launches with a run flown for `side` with its rank's `perks` (ranks.js): the picked
 * pilots not recovering, in the order picked, as many as `squadSlots`, each as a mate: `{ id, side, given, family,
 * callsign, habit, traits, tier, ship, look, kit, armour, temper, background, kills, wing, last, deeds }`, their traits now, `tier` the one they fly at (see
 * flownTier: a Grand Marshal's arrive as veterans, their record untouched), their ship and look (the seed of its plan
 * and paint), kit (at the level bought for them, if higher) and temperament on the wing (wing.js mateTemper) from their
 * seed (its new primaries open by the rank in `perks`), and the armour level bought for them (see mateArmour). For
 * what they say (voices/): their `background`, the `kills` on their record, the runs flown on your `wing` before this
 * one, how the last of those went (`last`, see pilots.js settlePilots) and their deeds (memory.js deedsToSay). None for a side not at war.
 */
export function squadronFor(campaign, side, perks) {
  if (!campaign.sides.includes(side)) return [];
  const roster = campaign.rosters[side];
  return (campaign.squadron[side] ?? [])
    .map((id) => roster.find((p) => p.id === id))
    .filter((p) => p && p.out === 0)
    .slice(0, perks.squadSlots)
    .map((p) => mateOf(p, side, perks, roster));
}

/**
 * Who of `side`'s roster may be hired for a sector from your capital's bay (the hangar command design, §3) in a run
 * launched now: everyone fit to fly who does not launch with you, each as they would fly as your mate (see mateOf), in
 * the roster's order. None for a side not at war.
 */
export function hiresFor(campaign, side, perks) {
  if (!campaign.sides.includes(side)) return [];
  const roster = campaign.rosters[side], flying = new Set(squadronFor(campaign, side, perks).map((m) => m.id));
  return roster.filter((p) => p.out === 0 && !flying.has(p.id)).map((p) => mateOf(p, side, perks, roster));
}

/** Mate `m` as the wing's arrivals take them (see the world's addWingman). */
export const mateSpec = (m) => ({ ship: m.ship, look: m.look, callsign: m.callsign, temper: { ...m.temper }, kit: m.kit, pilot: m });

/** Pilot `p` of `side`'s `roster` as a mate flies with your rank's `perks` (see squadronFor). */
export function mateOf(p, side, perks, roster) {
  const tier = flownTier(tierOf(p.xp), perks.mates), u = upgradesOf(p);
  return {
    id: p.id, side, background: backgroundOf(p.seed, side), kills: p.record.kills, wing: p.record.you.wing, last: p.last ?? null, trust: trustOf(p), deeds: deedsToSay(p, roster), given: p.given, family: p.family, callsign: p.callsign, habit: p.habit, traits: traitsOf(p), tier,
    ship: mateShip(p), look: createRng(p.seed).fork('look').int(0, 0xffffffff), kit: mateKit(p.seed, tier, u.kit, perks.rank), armour: u.armour,
    temper: mateTemper(createRng(p.seed).fork('temper')),
  };
}

/**
 * The mates of `squadron` (a run's, as it stands) who fly a sector of `mix`: wherever a wing of your side flies (a
 * squadron sector's, an escort's when its card brings one, a defend's: see sectormix.js wingOf), the mates take its places
 * first, so as many of them as there are places; none in a sector with no wing.
 */
export const flyingMates = (squadron, mix) => squadron.slice(0, wingOf(mix));
