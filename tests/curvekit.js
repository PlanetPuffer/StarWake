// The difficulty curve's model (not a test file itself): each sector's waves and boss as work for the player's guns,
// the threat of the field they keep full, and what a sector costs a stock or a maxed Wayfarer. It reads the real
// planWaves, difficulty, ROLE_STATS, bossParts and ITEMS; the threat table below is the model's own, worked out from
// each role's numbers as the sim exports them. See the spec, docs/superpowers/specs/2026-11-24-difficulty-curve-design.md, "The harness".
// With sides (docs/superpowers/specs/2026-11-26-sides-design.md, §2 and §3) a sector's territory says who is in its
// waves: each group's side leans its toughness and types its fire on the pilot's layers, every side's ships draw the
// quarry roles of every other off you, rogue raids join, and a squadron's wing fights beside you (the sector mix: in
// your space or the rival's, see sectormix.js); with the creature
// expansion (§7) the creatures that hunt are drawn off you by the other sides' ships in turn.
import assert from 'node:assert/strict';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { ENVIRONMENTS } from '../src/gen/scene.js';
import {
  AIM_TIME, BUZZ_CLOSE, BUZZ_CONTACT, BUZZ_DASH, BUZZ_FLOOR, BUZZ_GRIND, BUZZ_ORBIT, BUZZ_TELL, FRIGATE_RELOAD, JELLY_PULSE, JELLY_WAVE, LAY_TIME, LUNGE_TIME, MIMIC_GAP, MINE_GAP, RAKE_TIME, REARM_TIME, ROLE_STATS, RUN_UP,
  SCAVENGER_SPEW, SHELL_EVERY, SHELL_OPEN, SHELL_TELL, SHOAL_EVERY, SHOAL_RUN, SHOAL_SIZE, SHOAL_TELL, SNIPER_REST, SPORE_LIFE, SNIPE_DAMAGE, STRAFER_BURST_TIME,
  STRAFER_ORBIT, VEIL_EVERY, VEIL_TELL, PREY_ROLES, QUARRY_GUARD, QUARRY_ROLES, QUARRY_YOU, PREY_YOU, REAVER_ESCORTS, RIDER_YOU,
} from '../src/sim/ai.js';
import { CONVOY_SIZE, planEscort } from '../src/sim/escort.js';
import { FRAMES, TEAR } from '../src/sim/launchdoors.js';
import { TURRET_DAMAGE, planDefend } from '../src/sim/defend.js';
import { planIntercept } from '../src/sim/intercept.js';
import { bossParts } from '../src/sim/bossparts.js';
import { bossStats } from '../src/sim/stages.js';
import { SWARM, droneCount } from '../src/sim/droneswarm.js';
import { SQUAD } from '../src/sim/squad.js';
import { BROOD_HEED, BROOD_SHY, BROOD_VOLLEY, STAGE_FIRE, broodWave } from '../src/sim/brood.js';
import { BOSS_PHASES, bossForm } from '../src/sim/boss.js';
import { FREE, SEAL_TIME } from '../src/sim/staying.js';
import { SPRAY_BURN_KIND, createPrimary, followOn, primaryShot, taperAt } from '../src/sim/guns.js';
import { kindOf, multiplier, sporeKind } from '../src/sim/matchups.js';
import { ITEMS, atLevel, statsFor } from '../src/sim/arsenal.js';
import { SOFT } from '../src/sim/ghostfight.js';
import { FIGHTERS } from '../src/sim/abilities.js';
import { BLOOM_EDGE, classFor, fireKind, leanRole, ownSide, SIDE_IDS } from '../src/sim/sides.js';
import { fusionStats } from '../src/sim/fusion.js';
import { shieldFor } from '../src/sim/modules.js';
import { secondaryStats } from '../src/sim/weapons.js';
import { SHIPS, SHIP_IDS, TRACKS, shipStats, traitOf } from '../src/sim/progress.js';
import { DRONE } from '../src/sim/pack.js';
import { FLANK } from '../src/sim/batteries.js';
import { STOLEN as STOLEN_GUNS, TENDRIL } from '../src/sim/rack.js';
import { FINALE_PAY, SECTOR_CREDITS, bossMean, bossPool, difficulty, packOf, pickRole, planWaves, surfaceMix } from '../src/sim/run.js';
import { FLIER_GAP, WAVE_GAP, planLanding } from '../src/sim/landingforce.js';
import { CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { CRESCENT_PLAN } from '../src/gen/crescentplan.js';
import { CRUISER_PLANS, VIGIL } from '../src/gen/cruiserplan.js';
import { AT_ONCE, BRINGS, IN_ALL } from '../src/sim/crescent.js';
import { BURN, COVER, FIRES, PAYS, SIEGE, TOUGH, leadsLast } from '../src/sim/cruiserwave.js';
import { PACK as BORNE_PACK } from '../src/sim/crescentbrood.js';
import { BURNS } from '../src/sim/crescentbeam.js';
import { THORN, THORN_TELL } from '../src/sim/crescentthorns.js';
import { FLYERS_FROM, GUNNER, SHUTTER, STRIKER } from '../src/sim/bloomflyers.js';
import { THORNS } from '../src/gen/warships/crescent.js';
import { BATTERY, BAY, COOLANT, EMITTER, NODE, RAIDED, SCRAMBLE, TURRET, scrambleOf } from '../src/sim/capitalraid.js';
import { REGROW_TOUGH, ROOT } from '../src/sim/hiveark.js';
import { WING_GUN, eliteCount, eliteOdds, wingGrowth } from '../src/sim/wing.js';
import { bloomHeld, bloomIn, raiderSide } from '../src/sim/territory.js';
import { answeredRoom, extraShips } from '../src/sim/bayorders.js';
import { HUSK_SHARE, WAKE_CAP, WAKE_HULL } from '../src/sim/wake.js';
import { SIDE_ROLES } from '../src/gen/sidekits.js';
import { SOLO, fieldRoom, isSquadron, wingOf } from '../src/sim/sectormix.js';
import { PLATFORM_DAMAGE } from '../src/sim/capitalguard.js';
import { COVER_DAMAGE, capitalOf } from '../src/sim/yourcapital.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import {
  BARB_COUNT, BARB_DAMAGE, BITE_DAMAGE, BROOD, ELITE_HULL, ENEMY_MINE, ENEMY_MISSILE, FIN_NIP, FINS_PER_SLOT, LEECH_DRAIN,
  CLEAR_BONUS, COMBO_MAX, COMBO_WINDOW, ELITE_POINTS, MAX_ENEMIES, POINTS, WING_SHARE, RAKE_DAMAGE, RAMMER_BLAST_DAMAGE, SPORE_DAMAGE,
  RELATCH, RIDER_MISFIRE, RIDER_SHAKE,
} from '../src/sim/world.js';
import { bossPay } from '../src/sim/bosspay.js';
import { waveWorth } from '../src/sim/squadron.js';

/** The sector a stock Wayfarer finds fair today: every band is a multiple of its numbers there. */
export const REFERENCE_SECTOR = 3;
/**
 * The side the curve's own raiders fly for: the rogues, who build every role as its stats say (no lean), so the
 * reference is the roles' own numbers. The curve's own sectors hold no territory (null): every raider a rogue, no
 * raids. A real sector's territory decides who is in its waves (see territory.js and run.js planWaves), and its mix
 * whether a wing flies with you (see sectormix.js). A sector is modelled as `held`, `{ territory, mix }`, or null for
 * the curve's own; `held.finale` marks a boss-less one (the boss odds design, §2: its last wave a finale, see
 * sectorWaves), `{ territory: null, mix: null, finale: true }` the curve's own so.
 */
export const REFERENCE_RAIDERS = 'rogue';
/**
 * A squadron's wingmen, as the model takes them, measured in the sim (a plain wing of three, both playable sides,
 * sectors 4, 8 and 12, five seeds each, the wave phase only): each one lands this share of its guns' full damage on
 * enemies (it flies to its fights, misses, and some are shot down: 0.14 to 0.17 of WING_GUN at its growth)…
 */
export const WING_FIRE = 0.16;
/** …and is alive, drawing the quarry roles off you, this share of the waves (0.95 to 1 measured). */
export const WING_PRESENCE = 0.97;
/**
 * A squadron's wing arrives elite at the wing's odds (see wing.js eliteOdds, lifted by your rank: the rank perks
 * design): at the plain odds eliteCount wingmen in place of the wing, at the rank's lift the whole wing (see
 * planWing), each landing this many times a plain wingman's share (its kit gun
 * at KIT_DPS and its secondary). Measured in the sim as WING_FIRE was (a wing of three forced plain or elite, both
 * playable sides, sectors 4 and 12, five seeds each, the wave phase: 1.64 to 1.87 times a plain wingman's landed
 * damage, every wingman alive throughout).
 */
export const ELITE_WING_FIRE = 1.75;

/**
 * Your side's capital in a squadron sector (see yourcapital.js), as the model takes it, measured in the sim (a wing of
 * three launched from it, both playable sides, sectors 4, 8 and 12, defence and attack, five seeds each, 90 s of the
 * wave phase, the pilot holding still at its start): its turrets land COVER_LANDED of their COVER_DAMAGE bolts a
 * second on the waves (in your side's kind), by design (the Bastion's fewer: its guns face up and down, its bays'
 * out), and the wing it launches lands HOME_WING of what the same wing does warped in, by design (its allies breaking
 * off to be repaired aboard, and flying out from it to the fight).
 */
export const COVER_LANDED = Object.freeze({ meridian: 1.26, bastion: 0.78, hiveark: 0.56 });
/** …and how many bolts of PLATFORM_DAMAGE its two gun platforms land besides, its defences improved twice (a `platforms` mix; see capitalguard.js): the same measure, with `--levels '{"defences":2}'`. */
export const PLATFORMS_LANDED = Object.freeze({ meridian: 0.21, bastion: 0.1, hiveark: 0 });
export const HOME_WING = Object.freeze({ meridian: 0.76, bastion: 0.98, hiveark: 1 }); // your brood flies with you, not from the ark
/**
 * The damage a second the Hive-ark's skimmers land on the waves, before the wing's growth (see hivehome.js), measured
 * with its cover (tests/tools/coverlanded.mjs: a brood of two, sectors 4, 8 and 12, attacked by each navy).
 */
export const HIVE_SKIMMERS = 0.12;

/**
 * Your squadron's mates (the war design, §3) land this many times a plain wingman's share, by the tier they fly at:
 * measured in the sim as ELITE_WING_FIRE was (a squadron attack of three, both playable sides, sectors 4, 8 and 12,
 * five seeds each, the wave phase, each mate a pilot of the fresh roster at their own traits and habit, their kit drawn
 * at the tier; the same seeds' anonymous wing measured beside them read its elites at 1.80). A mate's elite hull and
 * kit are spent by their traits: inaccuracy (spread and lead), breaking off hurt and slower re-picks cost a regular
 * about 40% of an elite wingman's landed fire (1.05 against 1.80).
 */
export const MATE_FIRE = Object.freeze({ rookie: 0.92, regular: 1.05, veteran: 1.36, 'rookie+': 0.92 * 1.03, 'regular+': 1.05 * 1.001, 'veteran+': 1.36 });
/*
 * Squadron upgrades (see squadron.js MATE_TRACKS): a mate with everything bought them, their wing kit and armour at
 * level 5, is modelled as `'<tier>+'`, landing MATE_FIRE of their tier times what that adds, measured in the sim as
 * MATE_FIRE was (a squadron attack of three, both playable sides, sectors 4, 8 and 12, 20 seeds, the wave phase of 90
 * s, the pilot invincible and still, paired seed by seed): a kit bought lifts its shield, not its arms, module or nova
 * blast (see squadron.js mateKit), so a regular's ×1.001 (±0.1%) and a rookie's ×1.03 (±1.8%, the module a rookie's
 * kit gains at 3 the most of it: ×1.024 at 3); armour ×1.00 at every tier; a veteran's kit is at 5 already. A mate
 * with less bought lands between their tier's and their `'+'`'s at the same weight on the waves (squadron.js
 * waveWorth: the tier's), so the two bracket them on every band. The ejection seat, field medic and training add none
 * (training makes a mate a plain tier).
 */
/**
 * A mate who trusts you fully (story.js TRUST), modelled as `'<tier>!'` or `'<tier>+!'`, lands this many times as much:
 * they come for you once a sector as your hull goes. Measured by tests/tools/aid.mjs fire, seed by seed against the same
 * flight at no trust, in 720 pairs (both playable sides, wings of 2, 3 and 4, sectors 4, 8 and 12, the first 90 s of the
 * waves, your hull taken under a third in every one, so somebody came): x1.006 +-0.010 over all, x0.98 to x1.05 by side and
 * wing, each +-0.03; held at the highest of those and a little over.
 */
export const TRUST_FIRE = 1.06;
/** The tier of the model's mate `t`: `'+'` is everything bought, `'!'` full trust. */
const tierIn = (t) => t.replace(/[+!]/g, '');
const mateFire = (t) => MATE_FIRE[t.replace('!', '')] * (t.endsWith('!') ? TRUST_FIRE : 1);
/** What the model's `mates` flying (see tierIn) weigh on the waves, in veterans (see squadron.js waveWorth). */
const worthOf = (mates) => waveWorth(mates.map((t) => ({ tier: tierIn(t) })));
/** A mate is beside you this share of the waves: their hull is 1.125 to 3 times a plain wingman's, who lived 0.95 to 1. */
export const MATE_PRESENCE = 1;

/**
 * In a squadron sector the wing waits for you and hunts by turns (src/sim/pairs.js), and so lands this share of what the
 * same wing lands fighting on its own (WING_FIRE and the rest above, which the objective sectors keep), by how many of
 * them fly (from 0 to 4): the anonymous `wing`'s, and each mate's by their tier. Measured in the sim beside the build
 * before it, the same seeds (both playable sides, sectors 4, 8 and 12, 16 seeds each and each its own roster, 90 s
 * of the wave phase, flown by tests/handskit.js's good pilot: beside one who holds still, they wait). Three hunt one at a
 * time where four hunt two, so a wing of three lands the least; a veteran loses the most, their secondaries waiting on
 * the gap they all share.
 */
export const PAIRS_FIRE = Object.freeze({
  wing: Object.freeze([0, 0.82, 0.87, 0.52, 0.6]),
  rookie: Object.freeze([0, 0.83, 0.83, 0.5, 0.58]),
  regular: Object.freeze([0, 0.86, 0.86, 0.47, 0.56]),
  veteran: Object.freeze([0, 0.82, 0.82, 0.43, 0.51]),
});

/** The places filled by ships bought aboard your capital (`{ plain, elite }`, see the world's bay orders; null: none). */
const boughtCount = (bought) => (bought?.plain ?? 0) + (bought?.elite ?? 0);

/**
 * A Bloom pilot's creature as the model takes its fire, in plain wingmen's, by stage: STAGE_FIRE times 1.05, the ratio
 * first measured (tests/tools/wingshare.mjs: two grown, then at 0.9, did the share of the killing a navy's wing of two
 * did) and kept as the stages spread. It waits and takes turns as a squadron does.
 */
export const BROOD_FIRE = Object.freeze(Object.fromEntries(Object.entries(STAGE_FIRE).map(([stage, fire]) => [stage, fire * 1.05])));
/** PAIRS_FIRE for a brood, which never hunts fewer than two: three land more each than a squadron's three. */
export const BROOD_PAIRS = Object.freeze([0, 0.86, 0.86, 0.68, 0.56]);
/**
 * A brood (the `stages` flying, of a brood of `size` that arrived) as squadronWing gives a wing, landing `presence` times
 * what was measured. Its volley and how it draws fire go by `size`, as the world fixes them (broodwing.js); its turns by who flies.
 */
const broodWing = (stages, size = stages.length, presence = 1) => ({
  wingmen: (stages.length * BROOD_HEED[size]) / size / BROOD_SHY, // as the guard is counted (QUARRY_GUARD): enemies pay them little heed
  fire: presence * stages.reduce((n, stage) => n + BROOD_FIRE[stage] * BROOD_PAIRS[stages.length] * BROOD_VOLLEY[size], 0),
});

/**
 * A squadron's wing of `count` in sector `s` with your rank's `lift` to its elite odds, as the model takes it on the
 * average over its arrival: `wingmen` beside you (at their presence, see WING_PRESENCE) and `fire`, their landed guns
 * in plain wingmen. Your `mates` (the tiers they fly at) take places first, one each, at MATE_FIRE and MATE_PRESENCE;
 * the places left are anonymous: an elite arrival at the plain odds is eliteCount of them; one that came of the lift
 * keeps the count (see wing.js planWing); `regulars` (a Colonel's, launched from your capital) are all elites, the
 * count kept. `pairs` whether they wait for you, as in a squadron sector (PAIRS_FIRE).
 */
export function squadronWing(s, count, lift = 0, regulars = false, mates = [], pairs = false, bought = null) {
  const named = mates.slice(0, count), rest = count - named.length, extra = boughtCount(bought);
  const share = (who, flying) => (pairs ? PAIRS_FIRE[tierIn(who)][flying + extra] : 1); // bought ships take turns too
  const wing = (odds, n, each) => ({ // an arrival of `n` anonymous wingmen beside the mates, at `odds`
    wingmen: odds * (named.length * MATE_PRESENCE + n * WING_PRESENCE),
    fire: odds * (named.reduce((sum, t) => sum + mateFire(t) * share(t, named.length + n), 0) + n * each * share('wing', named.length + n)),
  });
  const halved = eliteOdds(s), kept = eliteOdds(s, lift) - halved;
  const arrivals = rest === 0 || regulars ? [wing(1, rest, ELITE_WING_FIRE)]
    : [wing(1 - halved - kept, rest, 1), wing(halved, eliteCount(rest), ELITE_WING_FIRE), wing(kept, rest, ELITE_WING_FIRE)];
  // What was bought beside them, whatever the card brought: each arrival's odds sum to 1.
  const flying = named.length + rest, plain = bought?.plain ?? 0, elite = bought?.elite ?? 0;
  return {
    wingmen: arrivals.reduce((n, a) => n + a.wingmen, extra * WING_PRESENCE),
    fire: arrivals.reduce((n, a) => n + a.fire, extra ? (plain + elite * ELITE_WING_FIRE) * share('wing', flying) : 0),
  };
}
/**
 * The bands (see the spec, "The bands"), as multiples of the reference. The kill times (from 1.8× and 2.1×) and the
 * gunned floor (from 1×) are the owner's, for the sides (the sides design, "Built: PR 2"): Hegemony armour takes the
 * pulse's edge, and infighting and the Compact's shields against kinetic fire ease the late sectors.
 */
export const BANDS = Object.freeze({
  clear: { last: 12, attrition: 1.5, killTime: 2 },   // a maxed Wayfarer can clear every sector to 12
  deep: { last: 15, attrition: 2, killTime: 2.2 },    // looser to 15
  step: 1.08,          // no wall: past sector 6, each sector at most this far above the one before, of the same kind (see curve.test.js stepBand)
  kinds: 1.23,         // a step from one kind of sector into another (see curve.test.js stepBand): the owner's accepted figure
  upgrades: 3,        // a stock Wayfarer's sector 8 at least this
  gunned: 0.9,         // a Wayfarer maxed with its guns maxed too: sector 12 at least this
});
/**
 * A Bloom incursion's own ceilings (the incursion design, §2), attrition only above the main bands': a card you chose.
 * Its kill time, and every other band, as any sector's.
 */
export const INCURSION = Object.freeze({ clear: { attrition: 1.8, killTime: BANDS.clear.killTime }, deep: { attrition: 2.4, killTime: BANDS.deep.killTime } });
/** The attrition and kill-time ceilings a sector `held` (see sectorWaves; null: the curve's own) is held to. */
export const ceilingsOf = (held) => (bloomHeld(held?.territory ?? null) ? INCURSION : BANDS);
/** The last sector the bands are measured to. */
export const LAST = 15;
/**
 * Each side's gear fitted (the sides design, §6), the bands held for flying for that side: the primary in place of
 * the pulse blasters and the second item in place of the stock one in its slot (see pilot).
 */
export const GEAR_FITS = Object.freeze({
  compact: [['beamcarbine', {}], ['pulse', { shield: 'refractor' }], ['beamcarbine', { shield: 'refractor' }]],
  hegemony: [['massdriver', {}], ['pulse', { secondary: 'siegemortar' }], ['massdriver', { secondary: 'siegemortar' }]],
  bloom: [['acidsprayer', {}], ['pulse', { secondary: 'sporepod' }], ['acidsprayer', { secondary: 'sporepod' }]], // the creature expansion, PR 5
});
/**
 * The new common primaries (the new primaries design, §7), each measured at the rank that sells it (rankFor): those held
 * to every band flying for a side, by side (every side on the Arc caster, energy as the pulse blasters are; the
 * Hegemony also on the kinetic Needle and Ricochet guns, the side its refit leans to), and those held instead between the scatter gun and the
 * rail driver, the common kinetic guns already sold (no band figure past the worse of the two: the design's ruling,
 * "No kinetic primary holds every band for every pilot, with any numbers").
 */
export const PRIMARY_FITS = Object.freeze({ compact: ['arccaster'], hegemony: ['needlegun', 'arccaster', 'ricochet'], bloom: ['arccaster'] });
export const PRIMARY_ENVELOPE = Object.freeze({ compact: ['needlegun', 'ricochet'], hegemony: [], bloom: ['needlegun', 'ricochet'] });
/** The lowest rank that sells every item among `ids` (the stock ones have no rank): side gear and the new primaries are bought by rank. */
export const rankFor = (ids) => Math.max(0, ...ids.map((id) => ITEMS[id]?.rank ?? 0));

/**
 * Every band, for a pilot's sector costs `of` (`[{ s, stock, maxed }]`, a cost per sector to LAST) and `gunned`, its
 * sector 12 with its guns maxed too; no wall from the sector after `from` (a kind of sector a run meets only from
 * there; see BORDER_FROM). Each a multiple of `ref`, the reference's cost (REFERENCE_SECTOR, a stock Wayfarer).
 * Without `ceilings`, all but the attrition and kill-time ceilings (a boss-less sector's: see holdsShapes).
 */
export function holdsBands(of, gunned, ref, from = 6, { ceilings = BANDS } = {}) {
  if (ceilings) for (const { s, maxed } of of) {
    const band = s <= BANDS.clear.last ? ceilings.clear : ceilings.deep;
    assert.ok(times(maxed.attrition, ref.attrition) <= band.attrition, `sector ${s}: attrition ${times(maxed.attrition, ref.attrition).toFixed(2)}×`);
    assert.ok(times(maxed.killTime, ref.killTime) <= band.killTime, `sector ${s}: kill time ${times(maxed.killTime, ref.killTime).toFixed(2)}×`);
  }
  for (let s = Math.max(7, from + 1); s <= LAST; s++) assert.ok(of[s - 1].maxed.attrition / of[s - 2].maxed.attrition <= BANDS.step, `sector ${s}: a wall (${((of[s - 1].maxed.attrition / of[s - 2].maxed.attrition - 1) * 100).toFixed(1)}%)`);
  assert.ok(of[11].maxed.attrition > of[5].maxed.attrition, 'sector 12 is harder than sector 6');
  assert.ok(times(of[7].stock.attrition, ref.attrition) >= BANDS.upgrades, `upgrades matter: stock sector 8 at ${times(of[7].stock.attrition, ref.attrition).toFixed(2)}×`);
  assert.ok(times(gunned.attrition, ref.attrition) >= BANDS.gunned, `the gun tracks leave the curve standing: ${times(gunned.attrition, ref.attrition).toFixed(2)}×`);
}

const times = (v, r) => v / r; // as a multiple of the reference

/** `held` (see sectorWaves; null: the curve's own) as a boss-less sector, its last wave a finale (the boss odds design, §2). */
export const finaleOf = (held) => ({ territory: held?.territory ?? null, mix: held?.mix ?? null, ...held, finale: true });

/**
 * How much harder a boss-less sector may come out than the boss sector it replaces (the owner's ruling of 2026-12-07,
 * the boss odds design's amendment: "it's ok if the final wave bossless is harder"): its cost at most this many times
 * the boss version's.
 */
export const BOSSLESS_OVER = 1.1;
/** The first sector that can come boss-less: sector 1 always has its boss (run.js createRun). */
export const BOSSLESS_FROM = 2;

/**
 * A boss-less sector `fin` (its row, as holdsBands takes them) against the boss sector it replaces, `of`, boss
 * included (the owner's ruling of 2026-12-07), each its maxed pilot's: `killTime`, the time it takes to clear (the
 * finale's waves) over the boss version's (its waves and its boss, `killTime + bossTime`), the band; and `attrition`,
 * over the boss version's, a diagnostic only: the model has no boss fire on you, so the boss version's attrition is
 * its waves' alone, and a boss-less sector's waves are always more (see holdsShapes).
 */
export const overBoss = (of, fin) => ({
  killTime: fin.maxed.killTime / (of.maxed.killTime + of.maxed.bossTime),
  attrition: fin.maxed.attrition / of.maxed.attrition,
});

/**
 * Every band on both shapes an ordinary sector comes in (the boss odds design, §2 and its amendment): `of` and
 * `gunned` its boss sectors' and `fin` and `finGunned` its boss-less ones' (each as holdsBands takes them). A boss
 * sector holds every band. A boss-less one is measured against the boss sector it replaces (overBoss, at most
 * BOSSLESS_OVER, the owner's ruling of 2026-12-07: the time to clear it against its boss version's, boss included) in
 * place of the attrition and kill-time ceilings, and holds every
 * other band; a step within a shape is held to BANDS.step. From a boss sector into a boss-less one is a change of kind
 * the card names (BANDS.kinds, the owner's ruling of 2026-12-07: on the waves alone it reads as a step up, in play a
 * step down); from a boss-less one into a boss sector is held to BANDS.step. Over a fleet battle, a change of kind
 * into a boss-less sector is measured into its boss version (the owner's ruling of 2026-12-07; see curve.test.js).
 * A boss-less sector's waves are never less
 * work than its boss sector's, so a step from an ordinary sector into any other kind (an objective, a capital raid) is
 * bound by the boss shape's, which the other kinds' checks measure.
 */
export function holdsShapes(of, gunned, fin, finGunned, ref, from = 6, { ceilings = BANDS } = {}) {
  holdsBands(of, gunned, ref, from, { ceilings });
  holdsBands(fin, finGunned, ref, from, { ceilings: false });
  for (let s = 1; s <= LAST; s++) assert.ok(fin[s - 1].maxed.attrition >= of[s - 1].maxed.attrition, `sector ${s}: a boss-less sector's waves less work than its boss sector's`);
  for (let s = BOSSLESS_FROM; s <= LAST; s++) {
    const over = overBoss(of[s - 1], fin[s - 1]).killTime;
    assert.ok(over <= BOSSLESS_OVER, `sector ${s}: boss-less, its clear ×${over.toFixed(3)} its boss sector's`);
  }
  for (let s = Math.max(7, from + 1); s <= LAST; s++) {
    const into = fin[s - 1].maxed.attrition / of[s - 2].maxed.attrition, back = of[s - 1].maxed.attrition / fin[s - 2].maxed.attrition;
    assert.ok(into <= BANDS.kinds, `sector ${s}: a wall from a boss sector into a boss-less one (${((into - 1) * 100).toFixed(1)}%)`);
    assert.ok(back <= BANDS.step, `sector ${s}: a wall from a boss-less sector into a boss sector (${((back - 1) * 100).toFixed(1)}%)`);
  }
}

/** The most `fin` comes out over `of` (see overBoss) on any sector from BOSSLESS_FROM, each measure. */
export const mostOverBoss = (of, fin) => fin.reduce((m, r, i) => {
  if (r.s < BOSSLESS_FROM) return m;
  const over = overBoss(of[i], r);
  return { killTime: Math.max(m.killTime, over.killTime), attrition: Math.max(m.attrition, over.attrition) };
}, { killTime: 0, attrition: 0 });

/** The tightest of `of` and `fin` (see holdsShapes) against the bands, for a test's diagnostic line. */
export function shapesNote(of, gunned, fin, finGunned, ref) {
  const most = (rows, k) => Math.max(...rows.map((r) => times(r.maxed[k], ref[k]) / (r.s <= BANDS.clear.last ? BANDS.clear[k] : BANDS.deep[k])));
  const into = Math.max(...fin.slice(6).map((r, i) => r.maxed.attrition / of[i + 5].maxed.attrition));
  const over = mostOverBoss(of, fin);
  return `boss: attrition ${(100 * most(of, 'attrition')).toFixed(1)}% of its band, kill time ${(100 * most(of, 'killTime')).toFixed(1)}%, gunned ${times(gunned.attrition, ref.attrition).toFixed(3)}×; `
    + `boss-less over its boss sector: clear ×${over.killTime.toFixed(3)} (attrition ×${over.attrition.toFixed(3)} its waves'), gunned ${times(finGunned.attrition, ref.attrition).toFixed(3)}×; into it ×${into.toFixed(3)}`;
}

/** Seeds averaged per sector and environment. */
export const SEEDS = 120;
/** A sector planned with no mix shift (see run.js mixShift): the creatures' shares and the elites' odds as they were. */
export const NO_SHIFT = Object.freeze({ creatures: 1, secondElite: 0 });

/** A lone elite deals up to this many times its role's damage: the elites design's kit budget. */
export const ELITE_THREAT = 1.75;
/** A ship's rank in a planned group (see shipsOf): plain (false) or an elite (true). */
const hullOf = (rank) => (rank === true ? ELITE_HULL : 1);
const threatOf = (rank) => (rank === true ? ELITE_THREAT : 1);
/**
 * A rival flight's terms (the rival flights design, §8), measured in tests/rivals.test.js against one rival in the sim
 * (tests/rivalkit.js duel), by tier, every trait at the tier's mean (rivalkit.js TIER_TRAIT), over RIVAL_SEEDS seeds of
 * ship, kit and habit:
 * - RIVAL_FLOOR: the least median time (seconds) the reference pilot at full upgrades on a maxed rail driver takes to
 *   down one, a little under the owner's targets of 2026-12-08 (a rookie about 12 s, a regular 18, a veteran 25 to 30);
 * - RIVAL_THREAT: what one lands a second on that pilot's hull and shield, weaving, before the sector's damage
 *   multiplier (sector 1's is 1), at RIVAL_FIRE: the term the ceiling band (PR 2) is measured with.
 * Their toughness by ship and tier is squadron.js rivalToughness's, and has no term here.
 */
export const RIVAL_SEEDS = 48;
export const RIVAL_FLOOR = Object.freeze({ rookie: 10, regular: 15, veteran: 25 });
export const RIVAL_THREAT = Object.freeze({ rookie: 2.6, regular: 4.8, veteran: 9 });
/** The median of those duels (seconds), held within 25% in tests/rivals.test.js: the time the flight's ceiling counts. */
export const RIVAL_SECONDS = Object.freeze({ rookie: 12.4, regular: 17.3, veteran: 29.3 });
/**
 * A sector with a rival flight is at most this many times the kill time and the attrition of the same sector without one
 * (§8), from FLIGHT_CEILING_FROM at the sizes it draws (below it a sector's own waves are too little to compare with).
 * The coordinating session's choice (2026-12-22); the owner may change it.
 */
export const FLIGHT_CEILING = 7, FLIGHT_CEILING_FROM = 4;

/**
 * What a flight of `tiers`, the leader first, adds to sector `s` for `player`: `seconds` to down them one at a time
 * until their nerve breaks (squad.js; those left get away), and `exposure`, the attrition of it: the two still standing
 * that may come for you landing RIVAL_THREAT meanwhile, against your hull. No wingmen: a model to compare by.
 */
export function flightCost(s, player, tiers) {
  const n = tiers.length, against = player.against(null);
  let nerve = n, seconds = 0, exposure = 0;
  for (let k = 0; k < n && (k === 0 || !SQUAD.breaks(nerve, n)); k++) {
    const t = RIVAL_SECONDS[tiers[k]];
    seconds += t;
    exposure += (t * tiers.slice(k, k + SQUAD.onYou).reduce((a, tier) => a + RIVAL_THREAT[tier], 0) * difficulty(s).damage) / against;
    nerve -= k === 0 ? SQUAD.leaderLoss : SQUAD.loss;
  }
  return { seconds, exposure };
}
/**
 * A bounty ace's terms (the bounty ace design, §6), measured in tests/aces.test.js against one ace alone in the rivals'
 * duel (tests/rivalkit.js), by sector, over ACE_SEEDS seeds of kit:
 * - ACE_FLOOR: the least median time (seconds) the reference pilot takes to down it, a little under the owner's targets
 *   of 2026-12-21 (about 22 s in sector 4 rising to about 34 in 12);
 * - ACE_CEILING: no `median` over this, and at most `long` of the seeds past 60 s, so the duel never drags;
 * - ACE_THREAT: what it lands a second on that pilot's hull and shield, weaving, at the sector's damage;
 * - ACE_LIGHT: a lighter pilot's median (seconds) at most, and at most how much of the fights past 90 s, by sector: at
 *   `level` 1 with nothing upgraded, at 3 half upgraded (rivalkit.js duel). Sectors 2 and 3 are the undodging ace's of
 *   before the buff (85 and 88 s, two fights in five past 90 s) with a margin, 4 and 6 the coordinating session's of
 *   2026-12-21: a fight in the early sectors stays gentle (the spec's §4).
 * No band case holds an ace (each plans a sector with no twist), so these are all that measure one.
 */
export const ACE_SEEDS = 48;
export const ACE_FLOOR = Object.freeze({ 4: 18, 8: 25, 12: 29, 15: 31 });
export const ACE_CEILING = Object.freeze({ median: 40, long: 5 });
export const ACE_THREAT = Object.freeze({ 4: 15, 8: 17, 12: 17.5, 15: 17.5 });
export const ACE_LIGHT = Object.freeze([
  { sector: 2, level: 1, median: 105, long: 0.65 },
  { sector: 3, level: 1, median: 105, long: 0.65 },
  { sector: 4, level: 1, median: 45, long: 0.25 },
  { sector: 6, level: 3, median: 35, long: 0.25 },
].map(Object.freeze));
/**
 * Of what an attack deals, the share that lands on a player who keeps moving, by how it is dealt. A minelayer's mines and
 * a courier's (`astern`, dropped before a ship that chases it) are measured: `node tests/tools/mines.mjs theirs --seeds 24`,
 * the mean of its average and good hands, who take no heed of a mine after them (boosting away, 1% and 10% land).
 */
export const LANDS = { bolt: 0.25, beam: 0.5, missile: 0.4, mine: 0.15, astern: 0.48, blast: 0.3, latch: 0.3, contact: 0.5, ring: 0.6, barb: 0.2 };
const BOLT = TUNING_DEFAULTS.enemyBoltDamage;
const at = (damage, every, lands) => (damage / every) * LANDS[lands];
const mid = ([lo, hi]) => (lo + hi) / 2;
/** How many of the Crescent's six spitters bear on a place 140 to 250 off its hull, the mean all round it (tests/crescentguns.test.js holds it to this). */
export const SPITS_BEAR = 2.3;
/** The packs a Crescent bears in a fight, as an average pilot meets them at sector 6 (tools/crescentfight.mjs). */
const BORNE = 4;
/** Seconds a beam takes of it, from its winding up to the end of its rest, and from one to the next with its hull half gone (4 to turn upon you); and how often one that is on a ship all the while burns it. */
const BEAM_TAKES = BURNS.wind + BURNS.fire + BURNS.spent, BEAM_CYCLE = 4 + BEAM_TAKES + (BURNS.every + BURNS.hurt) / 2, BEAM_TICKS = Math.ceil(BURNS.fire / BURNS.again);
const CRESCENT_PARTS = (kind) => CRESCENT_PLAN.parts.filter((p) => p.kind === kind).length;
/** How many of a navy's cruiser's four twin guns bear on a place 140 to 300 off its hull, the mean all round it (tests/cruiserwave.test.js holds them to this). */
export const TWINS_BEAR = Object.freeze({ vigil: 2, bombard: 3.6 });
/** Of the harm an average pilot does the ships of a Vigil's wave, the share done to one under a lamp (tools/crescentfight.mjs --taken), and so how much more work they are. */
const UNDER_LAMPS = 0.55, COVERED = 1 + UNDER_LAMPS * (1 / COVER.takes - 1);
/**
 * What a navy's destroyer, its drones with it, lands a second on an average hand who fights it alone, before the sector's multiplier: measured, as its attacks are aimed at where he is going
 * and land by how he flies (`node tests/tools/destroyerduel.mjs --hands average --drones 1`, harm a minute over 60 and over sector 8's 1.3; tests/destroyersectorfights.test.js holds them to it).
 */
export const DESTROYER_HARM = Object.freeze({ hegemony: 1.13, compact: 1.57 });
/**
 * What the model of waves takes a navy's destroyer for: `work`, times what its hull and shield say; `threat`, times DESTROYER_HARM; `room`, the ships it counts as on the field. Set so that the
 * wave it comes in costs as much as the same wave without it, in work, in threat and in room (so in both), in the mean of sectors 5, 8 and 12 (600 seeds each, rounded up): it stands for the
 * ships whose place it takes. Flown, such a wave is less: 0.56 to 0.84 of the time and 0.51 to 0.82 of the harm (average and good hands, 200 to 400 sectors each; the middle figures, the spec's
 * build 5). So this is rounded up from all that was flown: one is never taken for cheaper than what it replaces, in either. Duels do not tell it: their figure leans on how far off they begin,
 * and one alone with its pilot is not the eight ships that fire at once.
 * To measure again, as its weight, hull or attacks change: `node tests/tools/destroyersectors.mjs --hands average,good --seeds 200` prints both, the flown wave and the model's. tests/destroyersectorfights.test.js holds the model's.
 */
export const DESTROYER_STANDS = Object.freeze({
  destroyerhegemony: Object.freeze({ work: 0.33, threat: 13.4, room: 7.6 }),
  destroyercompact: Object.freeze({ work: 0.27, threat: 9.7, room: 7.6 }),
});
/** The share of its time a gunner's guns fire: all but one breath a round. */
const GUNNER_FIRES = 1 - GUNNER.breath / (GUNNER.turn * GUNNER.runs + GUNNER.breath);
/** Seconds a shutter takes to fill, by your fire or its friends' (12 s by theirs alone: tests/bloomflyers.test.js). */
const SHUTTER_FILLS = 10;
/** How many times its hull a shutter costs a first gun, for what its plates keep: the mean of the nine in tests/bloomflyers.test.js, by a gunner's times. */
const SHUTTER_PLATES = 3.7;
const VIGIL_LAMPS = VIGIL.parts.filter((p) => p.vital).length;
/** A dart's break-off and a strafer's attack run, as the model takes them: each ends early most times (see ai.js). */
const DART_BREAK = 4;  // up to BREAK_TIME 8, most end once it is out past its range
const STRAFER_RUN = 1.5; // up to RUN_TIME 3.5, most end when its burst is done or it closes
/** The share of a Tether's tractor cycle (its aim, a hold boosted free in its `strain`, its rest) it holds you. */
const TETHER_HELD = (({ aim, strain, rest }) => strain / (aim + strain + rest))(ROLE_STATS.tether.tractor);
/**
 * Each role's damage per second on the field, before the sector's damage multiplier: one cycle of its attack over the
 * cycle's length (the sim's own numbers, from ai.js and world.js), times the share that lands.
 */
export const THREAT = Object.freeze({
  dart: at(BOLT * (REARM_TIME / ROLE_STATS.dart.fireInterval), REARM_TIME + DART_BREAK, 'bolt'), // attacks REARM_TIME, then breaks off
  skimmer: at(BOLT * (REARM_TIME / ROLE_STATS.skimmer.fireInterval), REARM_TIME + DART_BREAK, 'bolt'), // flies as a dart does (see ai.js dart), spitting acid bolts
  strafer: at(BOLT * Math.round(STRAFER_BURST_TIME / ROLE_STATS.strafer.fireInterval), STRAFER_RUN + mid(STRAFER_ORBIT), 'bolt'), // a burst on a run, then its ring
  gunboat: at(BOLT, ROLE_STATS.gunboat.fireInterval, 'bolt'),                   // its turret, held on the player
  rammer: at(RAMMER_BLAST_DAMAGE, RUN_UP, 'blast'),                              // one blast a run-up
  sniper: at(SNIPE_DAMAGE, AIM_TIME + mid(SNIPER_REST), 'beam'),                 // aims, then moves
  minelayer: at(ENEMY_MINE.damage * Math.ceil(LAY_TIME / MINE_GAP), LAY_TIME + RUN_UP, 'mine'), // a lay's mines, the first as it starts, then the run-up
  courier: at(ENEMY_MINE.damage, ROLE_STATS.courier.mines.gap, 'astern'), // an intercept's: a mine astern each gap, as if you were always within its reach
  frigate: at(2 * ENEMY_MISSILE.damage, mid(FRIGATE_RELOAD), 'missile'),        // a pair of missiles a reload
  shielder: 0,                                                                  // it wards; it never fires
  pulsedrone: at(ROLE_STATS.pulsedrone.wave.damage, ROLE_STATS.pulsedrone.pulse.every, 'ring'), // a wave a pulse (its missiles popped are the player's loss, not its damage)
  scavenger: at(ROLE_STATS.scavenger.spew.damage * ROLE_STATS.scavenger.spew.count, SCAVENGER_SPEW, 'bolt'), // a spit's base fan a clock (what it chews adds, when there is any; the drops it takes are the player's loss, not its damage)
  buzzsaw: at(BUZZ_CONTACT.damage * (BUZZ_GRIND / BUZZ_CONTACT.rest), (BUZZ_ORBIT - BUZZ_FLOOR) / BUZZ_CLOSE + BUZZ_TELL + BUZZ_DASH, 'contact'), // a whole grind a circling in, its tell and its dash
  leech: at(LEECH_DRAIN, 1, 'latch'),                                           // its drain while latched
  jelly: at(JELLY_WAVE.damage, JELLY_PULSE, 'ring'),                                  // a shock ring each pulse
  spore: at(SPORE_DAMAGE, SPORE_LIFE / 2, 'contact'),                           // pops once, about halfway through its life
  needlefin: at(FIN_NIP, SHOAL_EVERY + SHOAL_TELL + SHOAL_RUN, 'contact'),      // one fin's nip on each of its shoal's runs
  veilwing: at(RAKE_DAMAGE, VEIL_EVERY + VEIL_TELL + RAKE_TIME, 'contact'),     // a rake a pass
  destroyerhegemony: DESTROYER_HARM.hegemony,                                   // all its attacks, its small guns and its friends' share of them, measured
  destroyercompact: DESTROYER_HARM.compact,                                     // (its drones' too)
  barbshell: at(BARB_COUNT * BARB_DAMAGE, SHELL_EVERY + SHELL_TELL + SHELL_OPEN, 'barb'), // a volley each time it opens
  striker: at(STRIKER.damage, STRIKER.line + mid(STRIKER.rest), 'blast'),       // a shot that goes off beside you, a line and a rest
  gunner: at(ROLE_STATS.gunner.boltDamage * GUNNER_FIRES, ROLE_STATS.gunner.fireInterval, 'bolt'), // its guns in turn, but for its breath
  shutter: at(SHUTTER.bolts * SHUTTER.damage, SHUTTER_FILLS + SHUTTER.runs / 2 + SHUTTER.opens + SHUTTER.bare + SHUTTER.shuts, 'blast'), // all it threw, once it is filled and has come near
  mimic: at(BITE_DAMAGE, MIMIC_GAP + LUNGE_TIME, 'contact'),                    // a bite a lunge
  // Aims its spine's lance, then rests. Its ward adds no work: the model's pilot kills the Aegis (or its ring) first,
  // so the ships it shelters take what they always did.
  aegis: at(ROLE_STATS.aegis.lance.damage, ROLE_STATS.aegis.lance.aim + mid(ROLE_STATS.aegis.lance.rest), 'beam'),
  reaver: at(BOLT, ROLE_STATS.reaver.fireInterval, 'bolt'),                     // its stolen turret, held on the player, as a gunboat's
  // Its guns, held on the player as a gunboat's turret is; for the share of its tractor's cycle it holds you (the
  // model's pilot boosts free in its `strain`: a hold a cycle) they land as on a ship held still.
  tether: at(BOLT, ROLE_STATS.tether.fireInterval, 'bolt') * (1 - TETHER_HELD) + at(BOLT, ROLE_STATS.tether.fireInterval, 'contact') * TETHER_HELD,
  dropship: at(BOLT, ROLE_STATS.dropship.fireInterval, 'bolt'), // its domes in turn, held on the player as a gunboat's turret is (as if it were never still landing)
  flak: at(BOLT, ROLE_STATS.flak.fireInterval, 'bolt'), // a beachhead's, held on the player as if they never left its cone
  // The Crescent's (see shipsOf): its share of the fire of the spitters that bear on a place near it, as if you never left them, and of its thorns, a row each time one is due
  // (`barb`'s share of nine is near two: the strict side, for a row closes on one place and seldom lands more than one).
  // Both hold off as it winds up, fires its beam and lies spent, BEAM_TAKES of every so many seconds; a beam is counted as if you never left it, half of which lands: what crescentfight's average hand, who seldom breaks aside, takes of one.
  linewinch: ((at(BOLT * SPITS_BEAR, CRESCENT_PLAN.fireEvery.pdturret, 'bolt') + at(THORN.damage * THORNS[0].length, THORN.every + THORN_TELL, 'barb')) * (1 - BEAM_TAKES / BEAM_CYCLE)
    + at(BEAM_TICKS * BURNS.harm, BEAM_CYCLE, 'beam')) / CRESCENT_PARTS('winch'),
  // A navy's cruiser's (see cruiserwave.js and shipsOf), as if you never left it: its twin guns that bear, and the Vigil's lamps, a burn each time one is
  // due, as if none had a ship to cover; or the Bombard's great shot, on its breech.
  lampgun: (at(BOLT * TWINS_BEAR.vigil, FIRES.vigil.pdturret, 'bolt') + at(BURN.line.damage, BURN.gap, 'beam')) / VIGIL_LAMPS,
  breech: at(BOLT * TWINS_BEAR.bombard, FIRES.bombard.pdturret, 'bolt') + at(SIEGE.harm, SIEGE.every, 'blast'),
  recoilram: 0,
  keellens: 0,
  burner: 0, // it burns the ground, never you
  rider: 0, // it deals nothing: on you it takes your gun's (see RIDER_GUN), on another ship it takes the ship
});

/**
 * The rider (the creature expansion, §2), as the model takes it. On you it costs your gun, not your hull: while it
 * rides you RIDER_GUN of your damage is lost, RIDER_MISFIRE of the shots jammed and RIDER_AIM more off the nose's drift
 * (the aim assist off while it rides: a guess, see docs/backlog.md). It rides you RIDER_ON of the time it is on you:
 * the model's pilot boosts it off in RIDER_SHAKE and a react, then it cannot latch for RELATCH and flies back for
 * RIDER_BACK. On another ship it takes nothing off you: a taken rival is counted as it was (its threat on you, its
 * share of the field), so the time it spends limp, and the rivals it turns on, save you nothing in the model; and a
 * taken wingman never meets the model (no wave with a rider has a wing: see territory.js). Its soak counts as any
 * creature's.
 */
export const RIDER_AIM = 0.15;
const RIDER_REACT = 0.5, RIDER_BACK = 1.5;
export const RIDER_GUN = RIDER_MISFIRE + RIDER_AIM;
export const RIDER_ON = (RIDER_SHAKE + RIDER_REACT) / (RIDER_SHAKE + RIDER_REACT + RELATCH + RIDER_BACK);

/**
 * The plates the model takes a Reaver to have standing (see its `plating`), by the sector's environment: it bolts one
 * on a wreck or derelict stripped. A fight's wrecks are few and short-lived (a big ship's, about 20 s), so about two;
 * a wreck field holds 3–6 derelict hulks (see scene.js) and it arrives beside one, out of its reach of you (see the
 * world's arriveBeside), 3 s a hulk and flying between them at 65, so about three by the time you close (a guess
 * under its cap of four). Its hull takes `cover` less each. A plate's own hull is not counted: it goes down with the
 * Reaver, and nothing makes you shoot it first.
 */
export const REAVER_PLATES = Object.freeze({ fight: 2, derelicts: 3 });
/** The plates a Reaver has standing in environment `env` (null: the fight's alone), see REAVER_PLATES. */
export const platesIn = (env) => (env === 'wrecks' ? REAVER_PLATES.derelicts : REAVER_PLATES.fight);
/**
 * The roles whose fire's kind is not their side's, as shares of their threat by kind: a Reaver's stolen turret
 * starts on energy or kinetic evenly (see the world's addEnemy), and turns to the kind of each wreck it strips.
 */
const STOLEN = Object.freeze({ reaver: Object.freeze([['energy', 0.5], ['kinetic', 0.5]]) });

/** The roles whose damage is their body's (a bite, a nip, a rake, a pop, a grind, a drain): untyped, whoever's they are. */
const CONTACT = new Set(['leech', 'spore', 'needlefin', 'veilwing', 'mimic', 'buzzsaw']);

/** The kind of damage `role`'s threat deals flying for `side` (see sides.js fireKind): null for contact. */
export const threatKind = (role, side) => (CONTACT.has(role) ? null : fireKind(side, role));
/** `role`'s threat flying for `side` by kind, as `[kind, share]` pairs (`none` for untyped): a stolen gun's its own split. */
const threatKinds = (role, side) => STOLEN[role] ?? [[threatKind(role, side) ?? 'none', 1]];

/**
 * The side gear's model (the sides design, §6). A ramped primary (see guns.js stepPrimary) is taken at its average
 * over the fire it is held for, from cold: the mass driver's spin and the beam carbine's warmth over a wave (both kept
 * from ship to ship). How long that is depends on the gun's own damage,
 * so armedCost settles it in each sector. A secondary's worth is its sustained damage, a shot a recharge on the ships
 * it CATCHES (a lock's one, a mortar's blast more), in place of the stock seeker's: the curve's pilots carry the seeker
 * and the model never counted it. A refractor's return is the field's bolts landing on it while the shield holds (its
 * share of the effective hull), turned back at their share and landing as bolts do. Its regen delay is not modelled:
 * the share is the shield's as if it were always up in that proportion.
 * The Bloom's (the creature expansion, PR 5): the acid sprayer's droplets are a primary's damage per second, as any
 * gun's; its burn adds its damage per second (`burn`, of SPRAY_BURN_KIND) on the one ship the stream is held on (the
 * stream keeps it burning while on it; what it burns on after a kill is lost, and the other ships a sweep sets burning
 * are not counted). A spore pod's cloud deals its `damage` a second for its `linger` to the ships inside it, of SPORES
 * (acid on a shield, untyped below it, as the sim's sporeKind: an untyped hit takes no refit's kind multiplier): CATCHES
 * for it is how many, on average over its linger (a fight's ships fly through it; a pack it bursts beside is in it at
 * first, then scatters, and the puffs shrink as they fade), the model's own assumption, not the sim's (see the backlog).
 */
export const CATCHES = Object.freeze({ seeker: 1, siegemortar: 1.6, sporepod: 0.5, penetrator: 1 });
/**
 * The penetration missile's breach (the weapons and Nightjar design, §1 and §4), which raises your damage on the ships it
 * breaches: BREACH_GAIN what that multiplies your whole fire by on the waves, at level 1 and at level 5, measured in the
 * sim by tests/tools/missiles.mjs (`waves --seeds 8`, scripted hands: hull and shield taken off enemies over what would
 * have been with no breach, sectors 4, 8 and 12 together; a sector alone 1.07 to 1.13). On a boss, the hit's factor for
 * BOSS_BREACHED of the fight (as long breached as it then shrugs one off; its parts' links are not counted).
 */
export const BREACH_GAIN = Object.freeze({ l1: 1.104, l5: 1.095 });
export const BOSS_BREACHED = 0.5;
/**
 * The model's name for the spore pod cloud's kind, which is no one kind (see matchups.js sporeKind): acid on a shield,
 * untyped on every other layer. layerMul reads it; the pilot's refit kinds never touch it (none is the Bloom's).
 */
export const SPORES = 'spores';
/** The kinds the second items' damage is modelled as, where it is not the item's own damageKind. */
const SECOND_KINDS = Object.freeze({ sporepod: SPORES });
/** `kind`'s multiplier on `layer` (see matchups.js multiplier), SPORES as the spore cloud deals it. */
const layerMul = (kind, layer) => (kind === SPORES ? multiplier(sporeKind(layer === 'shield'), layer) : multiplier(kind, layer));
/** The roles whose attacks are projectiles, which a refractor turns back: bolts (a Reaver's and a Tether's too), a scavenger's spew and barbs. */
const BOLT_ROLES = new Set(['linewinch', 'lampgun', 'breech', 'dropship', 'flak', 'dart', 'skimmer', 'gunner', 'shutter', 'strafer', 'gunboat', 'scavenger', 'barbshell', 'reaver', 'tether']);
/** The roles whose attacks are missiles and mines, which Needles shoot down and a barrier stops. */
const ORDNANCE_ROLES = new Set(['frigate', 'minelayer', 'courier']);

/**
 * The side abilities' model (the sides design, §5): each is taken at its average over its cycle (its `duration`, then
 * its `cooldown`), used as soon as it is ready, uniformly through the sector: a player who times it well gets more.
 * - Armour surge: what the field deals is cut by its `cut` for the share of the cycle it runs.
 * - Phase blink: nothing lands for its window (`duration`) a cycle; the jump itself is not modelled.
 * - Tractor clamp: one ship of the field (its average size, as cost has it) is silenced for the hold a cycle.
 * - Beam surge: on an energy primary, each extra ship pierced finds another ship PIERCE_FINDS of the time while it runs.
 * - Mortar strike: its shells as damage of its kind, each landing on STRIKE_CATCHES ships at full damage (the blasts
 *   spread over the mark and fall off to their edges), a strike a cycle.
 * - Arc burst: its ring as damage of its kind on ARC_CATCHES ships at full damage (it reaches what is close, falling
 *   off to its edge), a burst a cycle.
 * - Aegis bubble: its `own` bubble takes what the field deals you while it is up (all it can hold, at most what lands
 *   in its `duration`), a bubble a cycle. Its bubbles on the wing are not counted: the curve has no wing.
 * - Call Needles: while they are out (their `duration`), the field's missiles and mines on you fall by NEEDLE_STOPS
 *   (their screen shoots them down), and their guns add FIGHTERS wingmen's bolts (WING_GUN, grown with the sector as
 *   the wing's are, no side's lean: it is not your ship's fire) at ESCORT_FINDS (an escort fires only at what crosses
 *   its nose).
 * - Barrier: while it stands, the field's bolts, missiles and mines on you fall by FRONT_SHARE (those from ahead).
 * - Ram prow: RAM_FINDS ships struck a run, each for its `damage` of its kind and silenced for its `hold` (as the
 *   clamp's, one of the field's average size).
 * - Call Talons: while they are out, FIGHTERS fighters' guns (their `rate` and `damage`, grown as the wing's, no lean)
 *   landing TALON_LANDS of the time, as damage of their kind.
 * - Siege lock: while it runs, the primary's damage per second times its `rateMul` and `damageMul`, and the field's
 *   on you times SIEGE_EXPOSED: a ship stopped dead is easier to hit than LANDS has it.
 * The Bloom's (the creature expansion, §5; PR 4b), each a ship or ships of the Bloom's that fight for you while it runs:
 * - Rider: one ship of the field (its average size, as the clamp's) is taken for the ride: silenced on you, and its
 *   fire turned on the field, RIDDEN_FIRE of what one slot of the field lands on you a second, untyped (its own kind,
 *   as mixed as the field's).
 * - Raise: a woken ship fights for you for its run: WOKEN_FIRE of one slot's fire, untyped. A use always finds a wreck
 *   (a fight leaves them every few seconds).
 * - Shoal: its `count` skimmers for its run, each landing what a skimmer lands on a moving ship (THREAT.skimmer) at
 *   the sector's damage multiplier (theirs grows as every enemy's does), acid.
 * As for the calls, what they draw off you (the field's quarry roles take them as rivals beside you) is not counted,
 * nor how soon the field kills them: their guns are their whole worth here.
 * The Bloom's last three (PR 4c), its own body:
 * - Regrow: its `heal` share of your bare hull (`bare`, under the flesh and shield) a cycle off what the field deals
 *   you (at most what lands in a cycle), as the aegis bubble's soak is taken: the hull it knits is taken as raw damage
 *   that never landed, whatever kind it came as.
 * - Acid spit: its gout's `damage` and its burn (`burn` over `burnTime`) on SPIT_CATCHES ships a cycle, as damage of
 *   its kind (acid), your own hit (your edge on it): it reaches what is close ahead, a cone where the arc burst is a ring.
 * - Shed: while its husk is out (its `duration`), the field's quarry roles' fire on you (the waves' `quarryPerSlot`,
 *   what a decoy draws: ai.js sideQuarry) falls by HUSK_DRAWS (those within its reach). What it sheds and the drains
 *   it keeps off are not modelled: nothing latches onto a Bloom pilot today, and the curve has no drains.
 * The Starwake's own (docs/superpowers/specs/2026-12-28-starwake-own-ability-design.md):
 * - Starfall: each time it is ready, a shell worth FALL's `worth` seconds of your fire over what the gun would have done
 *   while it was `held`.
 */
/**
 * What a Starfall's shell is worth over the gun it silences, in seconds of all your fire, and the seconds it is held, at
 * levels 1 and 5: measured, not tuned (`node tests/tools/starfall.mjs`, 72 seeds good and 48 average, its gain "by its own harm": the mean
 * of nine guns and the two hands, x1.053, x1.065 and x1.083 at levels 1, 3 and 5; by hand 1.040 to 1.104, a weak one's 1.184 to
 * 1.270). Hands let go once it is enough for the foes before them, long before its time is up, so a level pays by the
 * recharge and by how many foes it reaches. Flown whole the enemies lose more than that (x1.173, x1.226, x1.287): a foe gone sooner is one the hands need
 * not turn after, which the model, whose gun never stops and never misses, has no word for. Measure it again if its
 * numbers or its fall change.
 */
export const FALL = Object.freeze({ l1: { worth: 2.43, held: 0.91 }, l5: { worth: 2.55, held: 0.96 } });
export const PIERCE_FINDS = 0.3;
export const STRIKE_CATCHES = 0.5;
export const ARC_CATCHES = 0.75;
export const NEEDLE_STOPS = 0.8;
export const ESCORT_FINDS = 0.15;
export const FRONT_SHARE = 0.5;
export const RAM_FINDS = 1;
export const TALON_LANDS = 0.35;
export const SIEGE_EXPOSED = 1.6;
export const RIDDEN_FIRE = 1;
/** The abilities whose strike is other ships' fire (the calls' fighters, what the Bloom's bring), not yours: no edge of yours on it. */
const SHIPS_STRIKE = new Set(['needles', 'talons', 'launchrider', 'wakewreck', 'callshoal']);
export const WOKEN_FIRE = 1;
/**
 * The ships an acid spit's gout catches a use, on average, its whole burn on each: less than the arc burst's ring
 * (ARC_CATCHES), a whole sphere about you where the gout is a narrow cone ahead (25°) that finds your target when it is
 * close, and the gout alone kills the lightest ships (a dart, a rammer, a sniper) before their burn lands.
 */
export const SPIT_CATCHES = 0.5;
/** Of the field's quarry roles, the share a Shed's husk draws while it is out: those within its reach (600–800). */
export const HUSK_DRAWS = 0.75;

/** A ramp filling linearly over `fill` seconds, then held: its average over `over` seconds of fire from cold. */
export const rampAverage = (fill, over) => (over <= fill ? over / (2 * fill) : (fill / 2 + (over - fill)) / over);

/**
 * How far off the model takes your damage to land with a gun that falls off with distance (the scatter gun: the weapons
 * design, §4): the sim's damage-weighted mean distance for scripted hands (`node tests/tools/scatter.mjs`: 121 to 159
 * over sectors 4, 8 and 12, average and good hands), inside the 150 it is at its hardest to. The mean of the falloff at
 * each hit is a few hundredths under that, so the gun is rated a little high.
 */
export const ENGAGE = 140;
/**
 * The share of your scatter spread the model takes to land, against the pulse blasters' rated at all of theirs (the
 * weapons design, §4): measured, not tuned. `node tests/tools/scatter.mjs --aimed --seeds 48` (sectors 4, 8 and 12):
 * scripted hands, holding the trigger while their aim has the ship, landed 21.6% of their pellets and 45.4% of their
 * bolts (average: 0.47), 19.5% and 37.6% (good: 0.52). By seed it runs from 0.27 to 1.71 (sd 0.21 and 0.09). Without
 * `--aimed` the figure is 0.85 to 1.03, set by hands circling a minelayer and pouring the pulse blasters' bolts into
 * space. Measure it again if the pattern or the hands change.
 */
export const SPREAD_LANDED = 0.5;
/**
 * The fire the Nightjar's own cloak keeps off you (the weapons design, §4), measured in the sim and not tuned: the share
 * of the time with an enemy out it flies dark, less what still lands on it there (`node tests/tools/nightjar.mjs`: its
 * `held`), at levels 1 and 5, no perks. The mean of four hands, average and good, each firing on as ever and holding fire
 * for it (sectors 4, 8 and 12, 48 seeds each): 0.083, 0.107, 0.077 and 0.098 at level 1; 0.105, 0.191, 0.097 and 0.161 at
 * level 5. What the strike adds is not in the model, nor the fire a pilot holds to get it: in a model
 * whose gun never stops and never misses, holding fire is only a loss, where the tool's hands gain by it. Measure it
 * again if the cloak's numbers or what an enemy does about a cloaked ship change.
 */
export const DARK_HELD = Object.freeze({ l1: 0.091, l5: 0.139 });
/**
 * What the Switchblade's wings are worth, as the cloak's fire kept off is: a share (`held`) off what a sector's fire costs
 * it, since in the sim they are damage for damage taken. Measured, not tuned (`node tests/tools/switchblade.mjs --seeds 48`:
 * its `held`, against the same ship with wings that do nothing), at levels 1 and 5, no perks: the mean of the three ways
 * that use them (easing the throttle on a target, braking on it, and diving in and running folded), by average and good
 * hands, in sectors 4, 8 and 12. Average: -0.068, 0.149 and 0.244 at level 1; 0.124, 0.109 and 0.112 at level 5. Good:
 * 0.047, 0.106 and 0.206; 0.069, -0.063 and 0.025. Each is good to about 0.07. `fire` and `hits` are the shares of its
 * damage dealt and of the shots that landed on it with the wings open, by the same six. Measure it again if a stance's
 * numbers or the rule that opens and folds them change.
 */
export const WINGS = Object.freeze({ l1: { held: 0.114, fire: 0.87, hits: 0.84 }, l5: { held: 0.063, fire: 0.845, hits: 0.77 } });
const { folded: FOLDED, open: OPEN } = traitOf('switchblade', 'swingwing');
/** The share the wings `w` (a shipStats record's) hold off at `level`: as measured, moved by what its perks and Hinges make of each stance (measured with neither, but for the Hinges at that level). */
export function wingsHeld(w, level) {
  const at = (k) => atLevel(WINGS.l1[k], WINGS.l5[k], level), fire = at('fire'), hits = at('hits');
  const hinged = 1 + TRACKS.hinges.step * (level - 1); // as it was measured
  const deals = (f, o) => f + (o - f) * fire, takes = (size, open) => (1 - hits) * size + hits * open;
  const deal = deals(w.folded.damage, w.open.damage) / deals(FOLDED.damage, OPEN.damage);
  const take = takes(w.folded.size / FOLDED.size, w.open.taken) / takes(1, OPEN.taken * hinged);
  return 1 - ((1 - at('held')) * take) / deal;
}
/**
 * A Wayfarer with every level at `level` (the hull, engine and boost tracks, its Tractor, its primary and its shield)
 * and its gun tracks (fire rate, range, damage) at `guns`, flying for `side` (null: none, the curve's own pilots) with
 * `primary` (the curve's own: the pulse blasters), `shield` (the standard) and `secondary` (the seeker): its primary's
 * damage kind and damage per second through its gun and its side's lean (a ramped one's full, with `ramp`: its `fill`
 * time and its damage per second `open` from cold; see armedCost), its
 * effective hull (hull plus shield; a Bloom pilot's flesh too) and `bare`, its hull alone, `against(kind)`, its effective hull against damage of `kind` (each layer over that
 * kind's multiplier on it, the shield's and its side's class's; untyped for an unaligned pilot, as in the sim), its
 * `side`, and what the gear adds that cost leaves out: `burn`, its primary's burn (`{ kind, dps }`, the acid
 * sprayer's), `extra`, its second item in place of the seeker (`{ kind, own, seeker }`: the item's kind and sustained
 * damage per second, and the seeker's, which armedCost turns each into your gun's work), `refract` with `shieldShare` (see armedCost), and
 * `ability`, the side ability fitted at `level` (none unless given: see the abilities' model above), as `{ id, st, duty,
 * cycle }` (its numbers, the share of its cycle it runs, and its cycle); `auto(sector)`, what fires by itself there, and `taken`, what
 * a side ship's perks leave of what lands on you; `held`, the share of the field's fire a ship's own cloak keeps off (see DARK_HELD; given, it is
 * rated at that: 0, as if it never went dark); `rack`, the stolen guns a Grafter is taken to wear (see RACK).
 */
export function pilot(level, guns = 1, side = null, primary = 'pulse', { shield = 'standard', secondary = 'seeker', ability = null, ship: flown = 'wayfarer', perks = [], flat = false, held = null, rack = 'usual', landed = null, gain = atLevel(BREACH_GAIN.l1, BREACH_GAIN.l5, level) } = {}) {
  const tracks = { hull: level, engines: level, boost: level, [SHIPS[flown].signature]: level, rate: guns, range: guns, damage: guns };
  const ship = shipStats({ ship: flown, shipSeed: 0, fleet: { [flown]: { tracks, secondarySlots: 1, moduleSlots: 1 } }, mastery: perks.length ? { [flown]: { points: 100, perks } } : {}, side, standing: {} });
  const gun = createPrimary(primary, level, { player: !flat }), kind = kindOf(primary);
  const dpsAt = (r) => {
    gun.ramp = r;
    const shot = primaryShot(gun, TUNING_DEFAULTS, null, ship);
    const far = shot.taper ? taperAt(shot.taper, ENGAGE) : 1; // a gun that falls off is rated where you fire it from
    const lands = landed ?? (shot.taper ? SPREAD_LANDED : 1); // and a spread by what lands of it (`landed`: a tool's)
    return (shot.damage * far * lands * shot.pellets * followOn(gun.stats) * ship.kinds[kind]) / shot.period; // an arc's leaps as often as they find a ship (guns.js)
  };
  const fill = gun.stats.warmUp ?? gun.stats.spinUp;
  const sh = shieldFor({ id: shield, level }, TUNING_DEFAULTS), capacity = sh.capacity * ship.shield;
  const bare = TUNING_DEFAULTS.playerHull * ship.hull, flesh = bare * ship.flesh, hull = bare + flesh + capacity, cls = classFor(side); // flesh: the Bloom's, counted once as the shield is
  const against = (k) => (k && cls ? capacity / multiplier(k, 'shield') + flesh / multiplier(k, 'creature') + bare / multiplier(k, cls) : hull);
  const sustained = (id) => {
    const st = secondaryStats(id, level, ship);
    return ((st.damage * (st.linger ?? 1) * CATCHES[id]) / st.recharge) * (kindOf(id) ? ship.kinds[kindOf(id)] : 1); // a spore pod's cloud, its damage a second over its linger
  };
  const burn = primaryShot(gun, TUNING_DEFAULTS, null, ship).burn;
  const missile = secondaryStats(secondary, level, ship);
  return {
    side, kind, kinds: ship.kinds, dps: dpsAt(fill === undefined ? 0 : 1), hull, bare, against,
    ramp: fill === undefined ? null : { fill, open: dpsAt(0) },
    burn: { kind: SPRAY_BURN_KIND, dps: burn * (SPRAY_BURN_KIND ? ship.kinds[SPRAY_BURN_KIND] : 1) },
    extra: { kind: SECOND_KINDS[secondary] ?? kindOf(secondary), own: sustained(secondary), seeker: sustained('seeker') },
    refract: sh.returnShare * ship.kinds.energy, shieldShare: capacity / hull,
    breach: missile.breachFactor ? { gain, factor: missile.breachFactor } : null,
    ability: ability && abilityOf(ability, level),
    held: held ?? (ship.cloak ? atLevel(DARK_HELD.l1, DARK_HELD.l5, level) : ship.wings ? wingsHeld(ship.wings, level) : 0),
    taken: ship.pack ? packTaken(ship.pack) : 1,
    auto: autoOf(ship, rack), // a side ship's guns that fire by themselves, beside yours
  };
}

/**
 * The pack as the model takes it (the side ships design, §10): a drone bolt `worth` so many times the game's own
 * (sim/pack.js DRONE.damage, so a change to that moves every band the pack is held to), the share of its fire that
 * `lands` and the share of a sector the drones are out (`up`). Like the rest of the model, whose gun lands every shot,
 * this is the pack's worth beside your gun, not what the sim lands of it: in the sim (`node tests/tools/sideships.mjs
 * sim`) the hands land little of their own gun, so the game's drone damage is set to keep the pack's share of the
 * ship's damage near the model's quarter.
 */
export const PACK = { worth: 5, lands: 0.3, up: 0.85 }; // an object so tests/tools/sideships.mjs can try others
/** A pack's damage a second (`ship` a shipStats record with one): energy, with the ship's lean, as your shots. */
export function packDps(ship) {
  const lift = (k) => learned(ship.pack).reduce((n, l) => n * (l[k] ?? 1), 1);
  return ship.pack.count * DRONE.rate * PACK.worth * DRONE.damage * ship.pack.damage * ship.kinds.energy * PACK.lands * lift('lands') * PACK.up * lift('up');
}
/**
 * What each of the Shepherd's perks is worth in the model (the side ships design, §10), as times on what its pack
 * `lands`, on the share of it out (`up`) and on what lands on you (`taken`); its cost is in the ship's own record.
 * `lands` was set from the sim (`node tests/tools/sideships.mjs sim --perks`): a pack that fights on while you do not
 * fire lands one and a half to nearly four times as much beside your gun, so each perk's cost in damage was raised
 * until the two together come to about what the design gave the perk. `up` and `taken` are the design's own: in the
 * sim about as many drones are out with the perks as without, and about as much lands on you.
 */
export const PACK_PERKS = {
  finish: { lands: 1.74, up: 0.83 / 0.85 }, picket: { lands: 2.12, taken: 0.99 }, guard: { lands: 1.35, taken: 0.985 }, hunt: { lands: 1.39 },
  mind: { lands: 1.36, taken: 0.99 }, tactics: { lands: 1.12, up: 1.04 },
};
const learned = (pack) => Object.entries(PACK_PERKS).filter(([k]) => pack[k]).map(([, l]) => l);
const packTaken = (pack) => learned(pack).reduce((n, l) => n * (l.taken ?? 1), 1);
/**
 * The Ironclad's batteries as the model takes them (the side ships design, §10): a slug and a shell `worth` so many
 * times the game's own (sim/batteries.js FLANK, so a change to those moves every band the ship is held to), the share
 * of the turrets' slugs that `lands`, the share of a volley's shells that catches something (`catches`) and the seconds
 * a loaded flank `waits` for an enemy to set it off; with Wide arcs the turrets land `wideLands` times as much and the
 * flank waits `wideWaits` as long, and with Fast traverse the turrets land `fastLands` times as much. As with the pack,
 * this is the batteries' worth beside your gun, not what the sim lands of them: the game's damage is set from the sim
 * (`node tests/tools/sideships.mjs sim --ship ironclad`) to keep their share of the ship's damage near the model's.
 */
export const BATTERIES = { worth: 1.6, lands: 0.3, catches: 0.5, waits: 4, wideLands: 1.2, wideWaits: 0.75, fastLands: 1.2 }; // an object so tests/tools/sideships.mjs can try others
/** The turrets' damage a second and the broadsides', both energy (`ship` a shipStats record with them), with the ship's lean. */
export function batteryDps(ship) {
  const t = ship.turrets, wide = t.arc < 20, fast = t.traverse > 120;
  const lands = BATTERIES.lands * (wide ? BATTERIES.wideLands : 1) * (fast ? BATTERIES.fastLands : 1);
  const turrets = t.count * FLANK.rate * t.rate * BATTERIES.worth * FLANK.damage * t.damage * t.bore * lands;
  const volley = (t.count * t.volley.shells * BATTERIES.worth * FLANK.volley.damage * t.damage * BATTERIES.catches) / (t.volley.reload + BATTERIES.waits * (wide ? BATTERIES.wideWaits : 1));
  return [{ kind: 'energy', dps: (turrets + volley) * ship.kinds.energy }];
}
/**
 * The Grafter's stolen guns as the model takes them (docs/superpowers/specs/2026-12-23-bloom-ship-design.md, §5): each
 * kind `worth` so many times the damage a second it deals in the game (sim/rack.js STOLEN, here STOLEN_GUNS, so a change to that moves
 * every band the ship is held to), which comes to 7.4 for a repeater, a lance ×1.15, a cannon or a launcher ×1.3; and
 * the share of the time they are `fed`, firing faster, times what the tendril's reach and a meal's length make of it
 * (`fedAt`: the design's §6, 37% and 25% of the time with Long and Quick tendril, 42% and 20% with Long meal and Rush, 31%
 * with none). What the model does not see: the sixth more guns Quick tendril tears off, and Rush's boost. As with the pack this is their worth beside your gun, not what
 * the sim lands of them. `worn` is what a pilot has by sector, in `n` places: the `usual` guns, which every band and parity is held
 * to, and the `best` there are, held to every band.
 */
export const RACK = {
  worth: { repeater: 2.96, lance: 6.863, cannon: 2.091, launcher: 4.81 }, fed: 0.3,
  fedAt: { reach: { 70: 0.8, 80: 1, 110: 1.2 }, feast: { 3: 0.65, 5: 1, 8: 1.35 } },
  worn: {
    usual: (s, n) => (s >= 7 ? ['lance', 'cannon', ...Array(n - 2).fill('repeater')] : Array(Math.min(n, s)).fill('repeater')),
    best: (s, n) => ['launcher', 'cannon', 'lance', 'cannon'].slice(0, n), // a second cannon only fills an empty place
  },
}; // an object so tests/tools/sideships.mjs can try others
/** The stolen guns' damage a second in sector `s` with `worn` guns (RACK.worn): acid, with the ship's lean. */
export function rackDps(ship, worn, s) {
  const { count, reach, feast } = ship.rack, fed = RACK.fed * RACK.fedAt.reach[reach] * RACK.fedAt.feast[feast];
  if (!(fed > 0)) throw new Error(`the model has no share of the time fed for a reach of ${reach} and a meal of ${feast} s: measure it (tests/tools/sideships.mjs sim)`);
  const own = RACK.worn[worn](s, count).reduce((n, kind) => n + (RACK.worth[kind] * STOLEN_GUNS[kind].damage * (STOLEN_GUNS[kind].missiles ?? 1)) / STOLEN_GUNS[kind].every, 0);
  return own * (1 + (TENDRIL.fed - 1) * fed) * ship.rack.damage * ship.kinds.acid;
}
/** The stolen guns `ship` is measured with in the bands: a Grafter's usual and best, any other's none (one pilot). */
export const racksOf = (ship) => (SHIPS[ship].traits.some((t) => t.id === 'tendril') ? Object.keys(RACK.worn) : ['usual']);
/** What fires by itself on `ship`, by sector: `(s) => [{ kind, dps }]`. */
function autoOf(ship, worn) {
  const steady = [...(ship.pack ? [{ kind: 'energy', dps: packDps(ship) }] : []), ...(ship.turrets ? batteryDps(ship) : [])];
  return (s) => (ship.rack ? [...steady, { kind: 'acid', dps: rackDps(ship, worn, s) }] : steady);
}
/** Your damage a second in sector `s` with what fires by itself. */
const withAuto = (p, s) => p.dps + (p.auto?.(s) ?? []).reduce((n, a) => n + a.dps, 0);

/**
 * The ships a pilot of `side` is measured in: the Wayfarer, and the side's own side ship (the side ships design, §10),
 * which holds every band flown on the pulse blasters, at its rank and above.
 */
export const flownBy = (side) => ['wayfarer', ...SHIP_IDS.filter((id) => SHIPS[id].side && SHIPS[id].side === side)];
export const inShip = (ship) => (ship === 'wayfarer' ? '' : ` in the ${SHIPS[ship].name}`);
/** `steps` (the ranks a band is measured at) from the rank `ship` is sold at, that rank first; none measured where `steps` is null. */
export const ranksFor = (ship, steps) => {
  const from = SHIPS[ship].rank ?? 0;
  return steps.includes(null) ? [null] : [...new Set([from, ...steps.filter((r) => r >= from)])];
};
/** pilot() on the pulse blasters in `ship`, with what else pilot takes in `more`. */
export const flying = (ship, level, guns, side, perks = [], more = {}) => pilot(level, guns, side, 'pulse', { ship, perks, ...more });
/** Ability `id` at `level` (see pilot's `ability`). */
export function abilityOf(id, level) {
  const st = statsFor(id, level), cycle = st.duration + st.cooldown;
  return { id, level, st, cycle, duty: st.duration / cycle };
}

/**
 * What ability `a` (see pilot) changes in a sector, on a pilot with primary damage `kind` and damage kinds `kinds`, in
 * a field of `size` ships on average dealing it `dealt` a second, the share `shots` of that as bolts, `ordnance` as
 * missiles and mines and `quarry` from the quarry roles, at the sector's damage multiplier `damage`, its bare hull `bare`: `gun` (its damage per second times this), `taken`
 * (what the field deals it times this) and `strike` (damage per second of `strikeKind`: the ability's own, or what
 * its ships fire; null, untyped), `ships` whether that is other ships' fire (no edge of yours on it).
 */
export function abilityEffect(a, kind, kinds, { size, dealt, shots, ordnance, quarry = 0, damage, bare = 0 }) {
  const out = { gun: 1, taken: 1, strike: 0, strikeKind: a ? kindOf(a.id) : null, ships: SHIPS_STRIKE.has(a?.id) };
  if (!a) return out;
  const { st, duty, cycle } = a, wing = wingGrowth(damage);
  if (a.id === 'armoursurge') out.taken = 1 - st.cut * duty;
  else if (a.id === 'phaseblink') out.taken = 1 - duty;
  else if (a.id === 'tractorclamp') out.taken = 1 - duty / size;
  else if (a.id === 'beamsurge') out.gun = kind === 'energy' ? 1 + duty * st.pierce * PIERCE_FINDS : 1;
  else if (a.id === 'starfall') out.gun = 1 + atLevel(FALL.l1.worth, FALL.l5.worth, a.level) / (atLevel(FALL.l1.held, FALL.l5.held, a.level) + st.cooldown);
  else if (a.id === 'mortarstrike') out.strike = (st.shells * st.damage * STRIKE_CATCHES * kinds[kindOf(a.id)]) / cycle;
  else if (a.id === 'arcburst') out.strike = (st.damage * ARC_CATCHES * kinds[kindOf(a.id)]) / cycle;
  else if (a.id === 'aegisbubble') out.taken = 1 - Math.min(st.own, dealt * st.duration) / (dealt * cycle);
  else if (a.id === 'needles') {
    out.taken = 1 - duty * NEEDLE_STOPS * ordnance;
    out.strike = duty * FIGHTERS * WING_GUN.rate * WING_GUN.damage * wing * ESCORT_FINDS;
  } else if (a.id === 'barrier') out.taken = 1 - duty * FRONT_SHARE * (shots + ordnance);
  else if (a.id === 'ramprow') {
    out.strike = (RAM_FINDS * st.damage * kinds[kindOf(a.id)]) / cycle;
    out.taken = 1 - (RAM_FINDS * st.hold) / (cycle * size);
  } else if (a.id === 'talons') out.strike = duty * FIGHTERS * st.rate * st.damage * wing * TALON_LANDS;
  else if (a.id === 'launchrider') {
    out.taken = 1 - duty / size;
    out.strike = duty * RIDDEN_FIRE * (dealt / size);
  } else if (a.id === 'wakewreck') out.strike = duty * WOKEN_FIRE * (dealt / size);
  else if (a.id === 'callshoal') {
    out.strike = duty * st.count * THREAT.skimmer * damage;
    out.strikeKind = fireKind('bloom', 'skimmer');
  } else if (a.id === 'regrow') out.taken = 1 - Math.min(st.heal * bare, dealt * cycle) / (dealt * cycle);
  else if (a.id === 'acidspit') {
    out.strike = ((st.damage + st.burn * st.burnTime) * SPIT_CATCHES * kinds[kindOf(a.id)]) / cycle;
  } else if (a.id === 'shed') out.taken = 1 - duty * HUSK_DRAWS * quarry;
  else if (a.id === 'siegelock') {
    out.gun = 1 + duty * (st.rateMul * st.damageMul - 1);
    out.taken = 1 + duty * (SIEGE_EXPOSED - 1);
  }
  return out;
}

/**
 * What sector `s` costs `player` (see pilot) with its gear counted, then cost as ever:
 * - a ramped gun at its average over the fire it is held for (a wave's work or a ship's, over its own damage per
 *   second, settled to a fixed point);
 * - its extra damage, and a refractor's return (the bolts of the field as full as cost has it), as damage per second
 *   of the primary's kind, each scaled by how much more work its own kind has in that sector's waves (so a second
 *   weapon of another kind is worth what it kills);
 * - its side ability, as the abilities' model says: its gun's share, its strike as a second weapon, and what it is dealt;
 * - the fire its own cloak keeps off it (DARK_HELD).
 * Its sector is `held` (see sectorWaves; the reference's rogues, null, unless given), a squadron's wing lifted by
 * `lift` (your rank's), your squadron's `mates` (the tiers they fly at) in its first places.
 */
export function armedCost(s, player, held = null, lift = 0, regulars = false, mates = [], brood = []) {
  const you = player.side ?? null; // its own waves (a Bloom pilot's bring no creatures) and its edge, as its bands plan them
  const fought = held?.ground ? groundOf : wavesOf; // a Bloom pilot's own ground (see groundWaves)
  const waves = fought(s, player.kind, held, lift, regulars, mates, you, edgeOf(you), brood);
  const { hull, damage } = difficulty(s);
  let soak = 0, slots = 0, field = 0;
  for (const w of waves.waves) {
    soak += w.soak;
    slots += w.slots;
    field += w.soak * Math.min(w.slots, waves.field);
  }
  const work = (kind, edge = edgeOf(you)) => fought(s, kind, held, lift, regulars, mates, you, edge, brood).waves.reduce((n, w) => n + w.soak, 0);
  const inKind = (kind, dps, edge = undefined) => (dps === 0 ? 0 : dps * (work(player.kind) / work(kind, edge))); // `edge` 1: fire not yours, which your refit's edge never reaches
  let gun = player.dps;
  if (player.ramp) {
    const { fill, open } = player.ramp;
    const hold = (hull * soak) / waves.waves.length; // the work one hold of fire meets
    for (let i = 0; i < 50; i++) gun = open + (player.dps - open) * rampAverage(fill, hold / gun);
  }
  const returned = player.refract > 0
    ? player.refract * waves.boltPerSlot * damage * (field / soak) * player.shieldShare * LANDS.bolt
    : 0;
  const size = field / soak, perSlot = waves.perSlot * damage;
  const ab = abilityEffect(player.ability, player.kind, player.kinds, {
    size, dealt: perSlot * size, shots: waves.boltPerSlot / waves.perSlot, ordnance: waves.ordnancePerSlot / waves.perSlot,
    quarry: waves.quarryPerSlot / waves.perSlot, damage, bare: player.bare,
  });
  const extra = inKind(player.extra.kind, player.extra.own) - inKind(kindOf('seeker'), player.extra.seeker); // the second item's own kind, in place of the seeker's
  const dps = gun * ab.gun + inKind(player.burn.kind, player.burn.dps) + extra + inKind('energy', returned) + inKind(ab.strikeKind, ab.strike, ab.ships ? 1 : undefined);
  const raised = breachGain(player.breach);
  const c = cost(s, { ...player, dps: dps + gun * ab.gun * (raised.waves - 1), bossDps: dps * raised.boss }, { waves, boss: held?.finale || held?.ground ? 0 : bossOf(s, player.kind) }); // a boss-less sector's (see sectorWaves) has none
  const taken = ab.taken * (player.taken ?? 1) * (1 - player.held);
  return taken === 1 ? c : { ...c, attrition: c.attrition * taken };
}

/**
 * A sector `s` whose capital sells you ships (the hangar command design, §4.2), as armedCost has a sector: `card` is it
 * as it opened (`{ mix, mates }`), and `buys` each order in turn: `plain` and `elite` ships, a `hired` pilot's tier, and
 * when: `wave`, by index (-1: before the first; never the last, which nothing is sold into), and `when` in it: 'out',
 * once the last of it is on the field, so nothing answers them until the next; or 'spent', once it is beaten, which is as
 * the next one opens. The waves after gain what a card of as many places has over the one before, and the field its
 * room, as the world adds them (bayorders.js extraShips and answeredRoom). Each stretch is its share of the work and
 * the fire of the sector fought with that wing throughout.
 */
export function boughtCost(s, player, { territory, card, buys, finale = false }, lift = 0, regulars = false) {
  const opened = card.mix.wing, roomOf = (places, mates) => fieldRoom(territory, { ...card.mix, wing: places }, mates);
  const steps = [{ mix: card.mix, mates: card.mates, room: roomOf(opened, card.mates.length) }];
  let bought = { plain: 0, elite: 0 };
  for (const { plain = 0, elite = 0, hired = null } of buys) {
    const was = steps.at(-1), mates = hired ? [...was.mates, hired] : was.mates, places = was.mix.wing + plain + elite + (hired ? 1 : 0);
    bought = { plain: bought.plain + plain, elite: bought.elite + elite };
    const room = steps[0].room + answeredRoom((n) => roomOf(n, n === opened ? card.mates.length : mates.length), opened, places);
    steps.push({ mix: { ...card.mix, wing: places }, mates, room, bought });
  }
  const grows = { steps: steps.map(({ mix, mates }) => ({ mix, mates })), waves: buys.map((b) => b.wave) };
  /** The part of wave `w` flown once `buys[i]` has come, and, bought with all of that wave out, the `room` its last ships came into. */
  const since = (w, i) => {
    if (!buys[i]) return { part: i < 0 ? 1 : 0, room: null };
    const sells = w.at + w.left - 1, { wave } = buys[i]; // the last wave that sells: a later time is as that one is beaten
    if (w.at !== Math.min(wave, sells)) return { part: w.at > Math.min(wave, sells) ? 1 : 0, room: null };
    if (wave > sells || buys[i].when !== 'out') return { part: 0, room: null };
    const room = since(w, i - 1).room ?? steps[i].room; // none came since an order before it, placed so too
    return { part: Math.min(1, (MAX_ENEMIES + room) / w.slots), room };
  };
  let last = null, killTime = 0, attrition = 0;
  const time = (i) => (i < 0 ? '-1 spent' : `${buys[i]?.wave} ${buys[i]?.when}`);
  steps.forEach((step, i) => {
    if (time(i) === time(i - 1)) return; // the next order came with this one, or before the first wave: never flown so
    const held = { territory, mix: step.mix, ...(step.bought ? { bought: step.bought } : {}), grows, room: step.room, finale };
    const { waves, field } = wavesOf(s, player.kind, held, lift, regulars, step.mates, player.side ?? null);
    let work = 0, exposed = 0, ofWork = 0, ofExposed = 0;
    for (const w of waves) {
      const { part, room } = since(w, i - 1), share = part - since(w, i).part, all = Math.min(w.slots, field);
      work += w.soak;
      exposed += w.soak * all;
      ofWork += w.soak * share;
      ofExposed += w.soak * share * (room === null ? all : Math.min(w.slots, MAX_ENEMIES + room));
    }
    if (ofWork === 0) return;
    last = armedCost(s, player, held, lift, regulars, step.mates);
    killTime += (last.killTime * ofWork) / work;
    attrition += (last.attrition * ofExposed) / exposed;
  });
  return { ...last, killTime, attrition };
}

/**
 * A Bloom pilot's home sector `s` with the Hive-ark (`held`), as armedCost has a sector, where one creature of `brood`, of
 * stage `lost`, falls and is regrown in the maw (the brood shop design): a function of `fell` and `back`, how far through
 * its waves, in waves (1.5: half way through the second; Infinity: never). The waves are the brood's as it arrived; the
 * one back is a hatchling; and all of it lands `presence` times what was measured. Each stretch is its share of the work
 * and the fire of the sector flown so throughout.
 */
export function regrownIn(s, player, held, { brood, lost, presence = 1 }, lift = 0) {
  const rest = brood.filter((_, i) => i !== brood.indexOf(lost)), as = { ...held, sized: brood, presence };
  const [whole, short, regrown] = [brood, rest, [...rest, 'hatchling']].map((flown) => ({
    cost: armedCost(s, player, as, lift, false, [], flown),
    ...wavesOf(s, player.kind, as, lift, false, [], player.side, edgeOf(player.side), flown),
  }));
  return (fell, back) => {
    let last = null, killTime = 0, attrition = 0;
    for (const [{ cost: c, waves, field }, from, to] of [[whole, 0, fell], [short, fell, back], [regrown, back, Infinity]]) {
      if (from === to) continue;
      let work = 0, fire = 0, ofWork = 0, ofFire = 0;
      for (const w of waves) {
        const share = Math.max(0, Math.min(w.at + 1, to) - Math.max(w.at, from)), all = w.soak * Math.min(w.slots, field);
        work += w.soak;
        fire += all;
        ofWork += w.soak * share;
        ofFire += all * share;
      }
      if (ofWork === 0) continue;
      last = c;
      killTime += (c.killTime * ofWork) / work;
      attrition += (c.attrition * ofFire) / fire;
    }
    return { ...last, killTime, attrition };
  };
}

/** What a breaching missile (see pilot's `breach`) multiplies your gun by, on the waves and on a boss (see BREACH_GAIN). */
export function breachGain(breach) {
  if (!breach) return { waves: 1, boss: 1 };
  return { waves: breach.gain, boss: 1 + BOSS_BREACHED * (breach.factor - 1) };
}

const memo = new Map();
/**
 * sectorWaves (its sector `held`) and bossSoak for sector `s` against `kind`, each worked out once; and the waves the
 * world plans for a sector, which sectorWaves, escortWaves and defendWaves measure (read, never changed) for every
 * flight and wing.
 */
const remember = (key, make) => (memo.has(key) ? memo.get(key) : memo.set(key, make()).get(key));
/** Everything remembered dropped, between checks that share none of it (their plans fill a heap). */
export const forget = () => memo.clear();
export const wavesOf = (s, kind, held = null, lift = 0, regulars = false, mates = [], you = null, edge = edgeOf(you), brood = []) => remember(`waves ${s} ${kind} ${JSON.stringify(held)} ${lift} ${regulars} ${mates} ${you} ${edge} ${brood}`, () => sectorWaves(s, { kind, held, lift, regulars, mates, brood, you, edge }));
const groundOf = (s, kind, held, lift, regulars, mates, you, edge = edgeOf(you), brood = []) => remember(`ground ${s} ${kind} ${JSON.stringify(held)} ${edge} ${brood}`, () => groundWaves(s, { kind, held, brood, edge }));
export const bossOf = (s, kind) => remember(`boss ${s} ${kind}`, () => bossSoak(s, { kind }));
export const STOCK = pilot(1);
export const MAXED = pilot(5);  // the curve's reach: every level the Wayfarer had before the gun tracks
export const GUNNED = pilot(5, 5); // and its gun tracks maxed too

/**
 * `role`'s toughness (`{ class, hull, shield, flesh }`) as `side` builds it (see sides.js leanRole; null: as its stats
 * say, a boss's), or fused from `host` (see fusion.js): its flesh creature-class, its hull its host build's.
 */
const buildOf = (role, side = null, host = null) => (host ? fusionStats(role, host) : { flesh: 0, ...(side ? leanRole(side, ROLE_STATS[role]) : ROLE_STATS[role]) });

/**
 * How much of the player's damage (of `kind`) a `role` at hull multiplier `tough` soaks, built so (see buildOf), layer
 * by layer, in environment `env` (see platesIn). `own`: the hull a boss's form gives its part (see boss.js BOSS_FORMS).
 */
export const soak = (role, tough, kind, side = null, host = null, env = null, edge = 1, own = null) => {
  const { shield, flesh, class: cls, ...build } = buildOf(role, side, host), hull = own ?? build.hull;
  const plated = role === 'shutter' ? 1 / SHUTTER_PLATES : 1 - (ROLE_STATS[role].plating?.cover ?? 0) * platesIn(env); // a Reaver's plates (see REAVER_PLATES)
  return (tough * (shield / (layerMul(kind, 'shield') * edge) + flesh / layerMul(kind, 'creature') + hull / layerMul(kind, cls))) / plated; // edge: your hits on a shield (the Bloom's, see sides.js)
};

/**
 * The side `role` in group `g` flies for: a creature the Bloom's, a side-unique role its own side's, else its group's,
 * else the `raiders`'.
 */
const sideOf = (role, g, raiders) => (ROLE_STATS[role].creature ? 'bloom' : ownSide(role) ?? g.side ?? raiders);

/**
 * Of a ship's threat, the share that falls on you with `rivals` hostile ships beside it on the field (see rivalsOf): a
 * quarry role takes the nearest hostile ship, counting you at QUARRY_YOU of your distance (see ai.js pickQuarry), so
 * with each about as near it picks you one time in 1 + QUARRY_YOU times the rivals; a creature that hunts (see ai.js
 * PREY_ROLES) takes its prey the same way, counting you at PREY_YOU. The rest stay on you, and so does a hunter whose
 * attack is a pulse (AREA): it hurts every hostile ship it reaches, so its prey only moves it, and the ships it drifts
 * after are the ones about you. (No wave is fenced, so every creature in one hunts.) The share's form, 1 / (1 + k × n),
 * takes each ship beside it as about as near as you: at PREY_YOU it is an average, not a measurement (see
 * docs/backlog.md, PR 8). A rider takes its prey the same way, counting you at RIDER_YOU.
 */
export const onYou = (role, rivals) => {
  if (QUARRY_ROLES.includes(role)) return 1 / (1 + QUARRY_YOU * rivals);
  if (role === 'rider') return 1 / (1 + RIDER_YOU * rivals); // it prefers a ship it can take (see ai.js RIDER_YOU)
  if (PREY_ROLES.includes(role) && !AREA.has(role)) return 1 / (1 + PREY_YOU * rivals);
  return 1;
};
/** The hunters whose attack is a pulse that hurts all it reaches, not a strike on their prey: the jelly's ring. */
const AREA = new Set(['jelly']);

/**
 * The ships a planned group puts on the field: [role, count, rank] rows (see hullOf: a lone elite leading it), a
 * jelly's brood beside it, a Reaver's escorts, a cruiser's parts. A rival flight on it is not modelled: the bands run with no flight (the
 * rival flights design, §8).
 */
export function shipsOf(g) {
  if (g.wake) return [[g.role, g.count, false]]; // a woken wreck rises alone, plain
  if (g.role === 'crescent') { // what breaks it soonest, and a pack of its own beside it, the last of it a gunner where they come (the rest of what it bears: see groupCost)
    const flyer = g.flyers ? 1 : 0;
    return [['linewinch', CRESCENT_PARTS('winch'), false], ['skimmer', BORNE_PACK.alive - flyer, false], ['gunner', flyer, false]];
  }
  if (g.role === 'vigil') return [['lampgun', VIGIL_LAMPS, false]];
  if (g.role === 'bombard') return [['breech', 1, false], ['recoilram', 2, false]];
  const ships = g.role === 'needlefin' ? [['needlefin', SHOAL_SIZE, false]] : [[g.role, g.count, g.elite === true]];
  if (g.lead) ships.splice(0, 1, [g.role, 1, true], [g.role, g.count - 1, false]);
  if (ROLE_STATS[g.role].brood) ships.push([ROLE_STATS[g.role].brood, BROOD * g.count, false]);
  if (g.role === 'reaver') ships.push(['dart', REAVER_ESCORTS * g.count, false]);
  return ships;
}
/** The room under MAX_ENEMIES `count` of `role` take, as the world counts it: a shoal by its fins, a Reaver with its escorts. */
const slotsOf = (role, count) => (role === 'needlefin' ? Math.ceil(SHOAL_SIZE / FINS_PER_SLOT) : role === 'reaver' ? count * (1 + REAVER_ESCORTS) : count);
/** The room a planned group takes: its ships', its brood's too; a navy's destroyer as many as it stands for. */
const roomOf = (g) => (g.wake ? g.count : (DESTROYER_STANDS[g.role]?.room ?? 1) * slotsOf(g.role, g.count) + (ROLE_STATS[g.role].brood ? BROOD * g.count : 0));

/** What a pilot flying for `you` multiplies its hits on a shield by: its side's refit's edge (the Bloom's), else 1. */
const edgeOf = (you) => (you === 'bloom' ? BLOOM_EDGE : 1);

/**
 * What a planned group `g` puts on the field, against the player's damage `kind`, its raiders flying for its own side
 * or `raiders`: `soak` (at hull multiplier 1), `threat` (damage per second before the damage multiplier, on you: a
 * quarry role's share of it, and a hunting creature's, with `rivals` hostile ships beside it, see onYou), `byKind`
 * (that threat by the kind it deals, `none` for untyped), `bolts` (the part of it fired as bolts, which a refractor
 * turns back), `ordnance` (the part of it fired as missiles and mines), `quarry` (the part of it from the quarry
 * roles, which a decoy or a Shed's husk draws: see ai.js sideQuarry) and `slots` (its room on the field, its brood's
 * too), in environment `env` (a Reaver's plates, see platesIn); and `ridden`, the share of the time a rider of it
 * rides you (RIDER_ON, at its share on you). A `fenced` group (an intercept's courier, see interceptWaves) keeps its
 * role's own toughness, unleaned, and its fire is untyped, as the world's makeShip has it.
 */
export function groupCost(g, kind = STOCK.kind, { raiders = REFERENCE_RAIDERS, rivals = 0, env = null, you = null, edge = 1 } = {}) {
  let work = 0, threat = 0, bolts = 0, ordnance = 0, quarry = 0, ridden = 0;
  const byKind = {};
  for (const [role, n, rank] of shipsOf(g)) {
    const side = g.fenced ? null : sideOf(role, g, raiders);
    if (you !== null && side === you) continue; // on your side (a Bloom pilot's creatures): it takes room, not your fire, and never fires on you
    if (role === 'rider') ridden += n * RIDER_ON * onYou(role, rivals);
    work += n * soak(role, hullOf(rank), kind, side, g.host, env, edge) * (g.wake ? WAKE_HULL : TOUGH[g.role] ?? DESTROYER_STANDS[g.role]?.work ?? 1); // a woken wreck, a navy's cruiser's parts and its destroyer at their share
    const dps = n * THREAT[role] * (DESTROYER_STANDS[role]?.threat ?? 1) * threatOf(rank) * onYou(role, rivals);
    for (const [k, share] of g.fenced ? [['none', 1]] : threatKinds(role, g.host ?? side)) byKind[k] = (byKind[k] ?? 0) + dps * share; // a fusion fires its host's kind (see world.js fireOf)
    threat += dps;
    if (BOLT_ROLES.has(role)) bolts += dps;
    if (ORDNANCE_ROLES.has(role)) ordnance += dps;
    if (QUARRY_ROLES.includes(role)) quarry += dps;
  }
  if (g.role === 'crescent') { // its other packs, the last of each a striker or a gunner in turn where they come
    const of = (role, n) => n * soak(role, hullOf(false), kind, 'bloom', null, env, edge), rest = BORNE - 1, strikers = g.flyers ? Math.ceil(rest / 2) : 0, gunners = g.flyers ? rest - strikers : 0;
    work += of('skimmer', rest * BORNE_PACK.pack - strikers - gunners) + of('striker', strikers) + of('gunner', gunners);
  }
  return { soak: work, threat, byKind, bolts, ordnance, quarry, ridden, slots: roomOf(g) };
}

/**
 * How many hostile ships stand beside one ship of side `side` in a wave of planned `groups` on the field it keeps, on
 * average: the field (its slots, at most `field`: MAX_ENEMIES and its territory's room) less that ship, times the share of the wave's toughness on
 * other sides (a ship stays on the field as long as it takes to kill, so a shoal's fins or a jelly's spores, gone in a
 * hit, count for little), and `wing`, the wingmen beside you (at WING_PRESENCE). Its toughness untyped, its hull and shield as its side
 * builds them: you are not all that kills it, so the share is not your weapon's. A fenced group (an intercept's courier)
 * is no other side's quarry and takes none: it is left out.
 */
function rivalsOf(groups, raiders, wing, field) {
  const bySide = {};
  let all = 0, slots = 0;
  for (const g of groups) {
    if (g.fenced) continue;
    for (const [role, n, rank] of shipsOf(g)) {
      const side = sideOf(role, g, raiders), { hull, shield, flesh } = buildOf(role, side, g.host);
      const work = n * hullOf(rank) * (hull + shield + flesh) * (g.wake ? WAKE_HULL : DESTROYER_STANDS[g.role]?.work ?? 1);
      all += work;
      bySide[side] = (bySide[side] ?? 0) + work;
    }
    slots += roomOf(g);
  }
  return (side) => (all > 0 ? ((all - (bySide[side] ?? 0)) / all) * (Math.min(slots, field) - 1) : 0) + wing;
}

/**
 * Sector `s`'s waves over SEEDS seeds in every environment (no twist, space sectors), as the world plans them (the
 * `waves`, `elites`, `wave sides` and `rogue raid` forks), `held` as `{ territory, mix }` (null: the curve's own, every raider
 * a rogue and no raids): `waves`, each `{ soak, slots }` against `kind` (soak at hull multiplier 1), `perSlot`, the
 * average threat of one field slot before the damage multiplier, `perSlotBy`, that by the kind it deals (`none` for
 * untyped), `boltPerSlot`, its bolts', `ordnancePerSlot`, its missiles' and mines', `quarryPerSlot`, its quarry
 * roles' (what a decoy draws), `wingDps`, a squadron's
 * wing's damage per second before its growth (its wingmen at WING_FIRE, their energy bolts in the player's kind by the
 * work each kind has in these waves; HOME_WING of that launched from your capital), and `coverDps`, your capital's
 * turrets', before the same growth (COVER_LANDED bolts a second, in your side's kind by the work it has; none without
 * it). A quarry role's threat, and a hunting creature's, is its share on you beside the hostile ships of its wave and
 * the wing (see onYou). `shift` plans it without the sector's own mix shift (NO_SHIFT). `lift` is your rank's lift
 * to the wing's elite odds, `regulars` whether your capital launches its wing as regulars (a Colonel's) and `mates`
 * the tiers of your squadron flying (see squadronWing): their room on the field and a veteran's larger waves (see
 * sectormix.js MATE_ROOM). Every band runs with no rival flight (seating.js), as with no twist. `gunLoss` is the share of your gun's damage a rider on you
 * takes (see RIDER_GUN), over the waves weighted by their work (a wave with one takes it for as long as that wave
 * lasts, the rider counted alive throughout). `sparesBoss`: your capital's there, so neither its turrets nor the wing
 * it launched touch the boss (see wing.js spares). `finale` (`held.finale` unless given) plans a boss-less sector (the
 * boss odds design, §2): its last wave FINALE_SCALE times its size and led by an elite (see run.js planWaves); cost it
 * with no boss (`boss: 0`). `held.spaceWaves` plans a planet sector's space leg instead (the boss odds design, §4): its
 * first that many waves, no finale (see run.js waveCount); cost it with no boss, as its surface is unmeasured. `keep`
 * false: the plans are not memoized (see below).
 */
export function sectorWaves(s, { kind = STOCK.kind, shift, held = null, lift = 0, regulars = false, mates = [], brood = [], woken = true, you = null, edge = edgeOf(you), finale = held?.finale === true, keep = true } = {}) {
  const territory = held?.territory ?? null, mix = held?.mix ?? null;
  const led = finale ? leadsLast({ territory, number: s, you }) : null, bought = held?.bought ?? null, sized = held?.sized ?? brood, flying = mates.slice(0, wingOf(mix) - boughtCount(bought)), veterans = worthOf(flying);
  // The plans are kept once for every pilot but a Bloom one, whose own waves differ (see run.js planWaves `you`), and
  // but where the Bloom is, sized by who flies there (INCURSION_WAVES, UNALIGNED_BLOOM_BORDER): the memo holds many,
  // and a heap holds only so many.
  const plansOf = (of, worth) => ENVIRONMENTS.flatMap((env) => Array.from({ length: SEEDS }, (_, seed) => {
    const forks = territory ? { territory, mix: of, sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'), reaverRng: createRng(seed).fork('reaver'), veterans: worth } : {};
    return { env, seed, waves: planWaves(createRng(seed).fork('waves'), s, env, { eliteRng: createRng(seed).fork('elites'), ...forks, ...(shift ? { shift } : {}), you, finale, destroyers: finale ? { from: 0 } : null, spaceWaves: held?.spaceWaves ?? null, weight: 1 + broodWave(sized), cruiser: led }) };
  }));
  const grows = held?.grows ?? null; // bought into (see boughtCost): the card's waves, each after an order with what it brings
  const plan = () => {
    if (!grows) return plansOf(mix, veterans);
    const [first, ...grown] = grows.steps.map((step) => plansOf(step.mix, worthOf(step.mates)));
    return first.map((p, k) => {
      const more = grown.map((plans, i) => extraShips((i ? grown[i - 1] : first)[k].waves, plans[k].waves));
      return { ...p, waves: p.waves.map((w, at) => [...w, ...more.flatMap((extra, i) => (at > Math.min(grows.waves[i], p.waves.length - 2) ? extra[at] : []))]) };
    });
  };
  // `keep` false plans afresh and keeps nothing (a check over many one-off shapes, as the planet space check's: kept,
  // they ran the heap out).
  const whole = led ? () => withCruiser(plan(), led, you, s) : plan;
  const planned = keep ? remember(`plans ${s} ${grows ? JSON.stringify([territory, grows]) : `${JSON.stringify(held?.sized ? { territory, mix } : held)} ${veterans}`} ${JSON.stringify(shift)} ${bloomIn(territory) ? you : you === 'bloom'} ${finale} ${broodWave(sized)}`, whole) : whole();
  return measureWaves(s, planned, { kind, territory, mix, room: held?.room, wingmen: isSquadron(mix) ? mix.wing : 0, bought, lift, regulars, mates: flying, brood, size: held?.sized?.length, presence: held?.presence, woken, you, edge });
}

/**
 * The model of planned waves, as sectorWaves gives it, over `plans` (each `{ env, waves }`, a plan's waves of groups in
 * its environment) for sector `s` held by `territory` with `mix`'s field room (or `room`), `wingmen` beside you (`lift`, your
 * rank's to their elite odds, `regulars` whether your capital launches them as regulars, `mates` your squadron's
 * tiers among them) and `charge`, the ships of your side's the wing guards beside you (an escort's freighters, a
 * defend's station): with one, each wingman, on guard, counts as 1 / QUARRY_GUARD of a ship beside you, as pickQuarry
 * weighs it (see onYou). With your side's capital in `mix`, its cover too (see sectorWaves); with `station`, the side
 * whose defend's station stands, its turrets' as the cover (STATION_LANDED bolts a second of TURRET_DAMAGE, in that
 * side's kind by the work it has).
 */
function measureWaves(s, plans, { kind, territory, mix, room = null, wingmen, bought = null, lift, regulars = false, mates = [], brood = [], size = brood.length, presence = 1, charge = 0, station = null, defended = null, woken = false, you = null, edge = edgeOf(you) }) {
  const home = capitalOf(mix), coverSide = home ? CAPITAL_PLANS[home].side : station, coverKind = coverSide ? fireKind(coverSide, 'pdturret') : null;
  const raiders = raiderSide(territory), squad = brood.length ? broodWing(brood, size, presence) : squadronWing(s, wingmen - boughtCount(bought), lift, regulars && home !== null, mates, isSquadron(mix), bought), wing = squad.wingmen;
  const beside = charge > 0 ? wing / QUARRY_GUARD + charge : wing;
  const field = MAX_ENEMIES + (room ?? fieldRoom(territory, mix, mates.length)), wakes = woken && bloomIn(territory);
  const { waves, total: soaked } = soaksOf(plans, kind, raiders, wakes, you, edge), { by, threat, bolts, ordnance, quarry, slots, ridden } = threatsOf(plans, raiders, wakes, beside, field, you);
  const lost = waves.reduce((n, w, i) => n + w.soak * RIDER_GUN * Math.min(1, ridden[i]), 0);
  const versus = (other) => (other === kind ? 1 : soaked / soaksOf(plans, other, raiders, wakes, you, edge).total);
  const energy = wing > 0 ? soaksOf(plans, 'energy', raiders, wakes, you, 1).worked : 0, covered = coverKind ? soaksOf(plans, coverKind, raiders, wakes, you, 1).worked : 0; // the wing's and the cover's fire has no edge
  let claims = 0, risen = 0;
  for (const { waves: plan } of wokenOf(plans, raiders, wakes)) {
    for (const { claimed } of plan) {
      for (const c of claimed) {
        claims += c.count;
        risen += c.count * (1 - WAKE_STOPPED);
      }
    }
  }
  const perSlotBy = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v / slots]));
  const wingDps = squad.fire > 0 ? squad.fire * WING_FIRE * WING_GUN.damage * WING_GUN.rate * (soaked / energy) * (home ? HOME_WING[home] : 1) : 0;
  const coverDps = home ? (COVER_LANDED[home] * COVER_DAMAGE + (mix.platforms ? PLATFORMS_LANDED[home] * PLATFORM_DAMAGE : 0) + (home === 'hiveark' ? HIVE_SKIMMERS : 0)) * (soaked / covered) : station ? STATION_LANDED[station] * TURRET_DAMAGE * (soaked / covered)
    : defended ? GROUND_LANDED[defended] * (soaked / toughnessOf(plans, raiders)) : 0;
  return {
    waves, perSlot: threat / slots, perSlotBy, boltPerSlot: bolts / slots, ordnancePerSlot: ordnance / slots, quarryPerSlot: quarry / slots, wingDps, coverDps, sparesBoss: home !== null && home !== 'hiveark', field,
    plans: plans.length, gunLoss: lost / soaked, claims: claims / plans.length, risen: risen / plans.length, versus,
  };
}

// Wrecks waking (the creature expansion, §1; see src/sim/wake.js): where the Bloom is (its space or a border with it),
// the sector's first WAKE_CAP ships that can wake are claimed as they die. Of the claims, WAKE_STOPPED are shot away:
// that costs the growth's work (HUSK_SHARE of what would rise), while the field's fire goes on. The rest rise as fusions
// of what they were (their host the side that built them) at WAKE_HULL of their fused toughness, in the wave they died
// in: their work, their threat and their room on the field. A claim stopped by another's fire, or one whose growth is
// only partly shot before it rises, is not modelled. WAKE_STOPPED is the model's own assumption, not the sim's (see
// docs/backlog.md): the growth is marked, warned of and a few shots' work, so about half are taken in time.

/** Of the wrecks the Bloom claims, the share the pilot shoots away before they rise, as the model takes it. */
export const WAKE_STOPPED = 0.5;

// The Crescent, the Bloom's cruiser (see crescent.js): it leads a boss-less incursion's last wave from CRESCENT_FROM. In
// the model it is one more ship of that wave: its four winches' hull (what the target key gives a pilot, and less than
// its own), its spitters' fire, and what it hauls: its own wrecks and then the wave's, IN_ALL of them, each a claim as
// the growth's are (WAKE_STOPPED of them shot on the line or in the gate). Where it is, the growth claims none.
// A navy's (see cruiserwave.js) is likewise one more ship of its wave: its parts that count, and its fire; the Vigil's lamps
// make the rest of its wave COVERED times the work.
/** `plans` of sector `s` with the cruiser `design` in each one's last wave, for a pilot of `you`. */
function withCruiser(plans, design, you, s) {
  const host = SIDE_IDS.find((id) => id !== you), it = design === 'crescent'
    ? { role: design, count: 1, side: 'bloom', leads: true, flyers: s >= FLYERS_FROM.gunner, hauls: BRINGS.map((role) => ({ role, count: 1, host })) }
    : { role: design, count: 1, side: CRUISER_PLANS[design].side, leads: true };
  return plans.map(({ waves, ...plan }) => ({ ...plan, waves: waves.map((groups, w) => (w < waves.length - 1 ? groups : [...groups, it])) }));
}

/** Whether a ship of `role` can wake (see wake.js wakeAs): a non-creature of a shared raider role or a side-unique one. */
const canWake = (role) => !ROLE_STATS[role].creature && (SIDE_ROLES.has(role) || ownSide(role) !== null);

/**
 * The claims in a sector's planned waves `plan` (its raiders flying for `raiders`): for each wave, `[{ role, count,
 * host }]`, the sector's first WAKE_CAP ships that can wake, wave by wave and group by group, each to rise as a fusion
 * of its `host`, the side that built it (a fusion's own host); in the Crescent's wave, what it hauls (see withCruiser).
 */
function claimsOf(plan, raiders) {
  let left = WAKE_CAP;
  return plan.map((groups) => {
    const hauler = groups.find((g) => g.hauls), claimed = [];
    if (hauler) left = IN_ALL;
    for (const c of hauler?.hauls.slice(0, IN_ALL) ?? []) {
      claimed.push(c);
      left -= c.count;
    }
    for (const g of groups) {
      for (const [role, n] of shipsOf(g)) {
        if (left <= 0 || !canWake(role)) continue;
        const count = Math.min(n, left);
        left -= count;
        claimed.push({ role, count, host: g.host ?? sideOf(role, g, raiders) });
      }
    }
    return claimed;
  });
}

/** The work of the growth on one claim `c` against `kind`: HUSK_SHARE of the fusion it would rise as, creature-class flesh. */
function huskSoak(c, kind) {
  const { hull, flesh } = fusionStats(c.role, c.host);
  return (HUSK_SHARE * WAKE_HULL * (hull + flesh)) / layerMul(kind, 'creature');
}

// measureWaves's sums over a sector's plans, each worked out once for the plans: a group's soak turns on the kind
// against it, its threat on the ships beside it (see groupCost), and neither on your squadron's tiers or your rank.
const sums = new WeakMap();
const sumOf = (plans, key, make) => {
  const of = sums.get(plans) ?? sums.set(plans, new Map()).get(plans);
  return of.has(key) ? of.get(key) : of.set(key, make()).get(key);
};

/**
 * `plans` with their wrecks waking where `wakes` (see claimsOf): each wave's `claimed` and its `groups`, the risen
 * (WAKE_STOPPED of the claims shot away) among them.
 */
const wokenOf = (plans, raiders, wakes) => sumOf(plans, `woken ${raiders} ${wakes}`, () => plans.map(({ env, waves: plan }) => {
  const claimed = wakes ? claimsOf(plan, raiders) : plan.map(() => []);
  return {
    env,
    waves: plan.map((planned, i) => {
      const rising = claimed[i].map((c) => ({ role: c.role, count: c.count * (1 - WAKE_STOPPED), host: c.host, side: 'bloom', wake: true }));
      return { groups: rising.length ? [...planned, ...rising] : planned, claimed: claimed[i] };
    }),
  };
}));

/**
 * Over `plans` (their wrecks waking where `wakes`), against `kind`, its raiders `raiders`: each wave's `{ soak, slots }`
 * (and its place in its sector, `at`, with `left` to come)
 * (every claim's growth shot at; a cruiser a row of its own before its wave's: no ship of the field, and the model's pilot
 * breaks it last, as the flown hands do (tools/crescentfight.mjs), with the AT_ONCE raiders it keeps beside it), their `total` soak, and `worked`, the groups' alone summed group by group (as the
 * wing's and the cover's work always was).
 */
const soaksOf = (plans, kind, raiders, wakes, you = null, edge = 1) => sumOf(plans, `soak ${kind} ${raiders} ${wakes} ${you} ${edge}`, () => {
  const waves = [];
  let worked = 0;
  for (const { env, waves: plan } of wokenOf(plans, raiders, wakes)) {
    for (const [at, { groups, claimed }] of plan.entries()) {
      let soak = 0, slots = 0;
      const covered = groups.some((g) => g.role === 'vigil') ? COVERED : 1;
      for (const c of claimed) soak += c.count * huskSoak(c, kind); // every claim's growth is shot at; WAKE_STOPPED of them die of it
      for (const g of groups) {
        const c = groupCost(g, kind, { raiders, env, you, edge });
        worked += (g.leads ? 1 : covered) * c.soak;
        if (g.leads) {
          waves.push({ soak: c.soak, slots: c.slots + (g.hauls ? AT_ONCE : 0), left: plan.length - 1 - at, at });
          continue;
        }
        soak += covered * c.soak;
        slots += c.slots;
      }
      waves.push({ soak, slots, left: plan.length - 1 - at, at });
    }
  }
  return { waves, total: waves.reduce((n, w) => n + w.soak, 0), worked };
});

/**
 * Over `plans` (their wrecks waking where `wakes`), its raiders `raiders`, `beside` hostile ships' worth beside you on
 * its `field` (see rivalsOf): the threat on you (`by` the kind it deals), its bolts' and ordnance's, the slots, and each
 * wave's `ridden` (see groupCost).
 */
const threatsOf = (plans, raiders, wakes, beside, field, you = null) => sumOf(plans, `threat ${raiders} ${wakes} ${beside} ${field} ${you}`, () => {
  const by = {}, ridden = [];
  let threat = 0, bolts = 0, ordnance = 0, quarry = 0, slots = 0;
  for (const { env, waves: plan } of wokenOf(plans, raiders, wakes)) {
    for (const { groups } of plan) {
      const rivalsFor = rivalsOf(groups, raiders, beside, field);
      let rides = 0;
      for (const g of groups) {
        const c = groupCost(g, STOCK.kind, { raiders, rivals: rivalsFor(sideOf(g.role, g, raiders)), env, you }); // its threat is the same against any kind
        if (g.leads) ridden.push(0);
        rides += c.ridden;
        threat += c.threat;
        bolts += c.bolts;
        ordnance += c.ordnance;
        quarry += c.quarry;
        for (const [k, v] of Object.entries(c.byKind)) by[k] = (by[k] ?? 0) + v;
        slots += c.slots;
      }
      ridden.push(rides);
    }
  }
  return { by, threat, bolts, ordnance, quarry, slots, ridden };
});

// An escort (the objective sectors design, "Escort"; see escort.js): no waves and no boss, but the holder's attacks on
// the convoy, each a wave of the sector's raiders with no field's creatures, and the convoy's freighters beside you,
// drawing the quarry roles off you as any ship of your side does (the wing on guard less, see ai.js QUARRY_GUARD), and the wing's fire as a squadron's. CONVOY_PRESENCE is the
// model's own assumption, not the sim's (see docs/backlog.md).

/** Of the convoy's freighters, the share alive through the attacks, drawing them off you, as the model takes it. */
export const CONVOY_PRESENCE = 0.7;

/**
 * An escort sector `s` `held` (`{ territory, mix }`, its mix an escort's) as sectorWaves has a sector's waves: its
 * attacks over as many seeds as sectorWaves plans (the `convoy` fork, as the world plans it), with the convoy beside
 * you and the escort's wing, if its card brought one, `mates` (the tiers of your squadron) taking its places first.
 */
export function escortWaves(s, { kind = STOCK.kind, held, lift = 0, mates = [] }) {
  const { territory, mix } = held;
  const flying = mates.slice(0, wingOf(mix)), veterans = worthOf(flying);
  const plans = remember(`escort plans ${s} ${JSON.stringify(held)} ${veterans}`, () => Array.from({ length: ENVIRONMENTS.length * SEEDS }, (_, seed) => ({
    env: null, waves: planEscort(createRng(seed).fork('convoy'), s, { territory, mix, veterans }).attacks.map((a) => a.groups),
  })));
  return measureWaves(s, plans, { kind, territory, mix, wingmen: wingOf(mix), lift, mates: flying, charge: CONVOY_SIZE * CONVOY_PRESENCE });
}

// A defend (the objective sectors design, "Defend"; see defend.js): no waves and no boss, but the holder's attacks on
// your side's station, each a wave of the sector's raiders with no field's creatures; the station beside you, drawing
// the quarry roles off you as any ship of your side does (the wing on guard less, see ai.js QUARRY_GUARD), its turrets
// firing as your capital's cover does, and the wing's fire as a squadron's.

/**
 * The station, as the model takes it, measured in the sim (a defend with no wing, both playable sides, sectors 4, 8
 * and 12, five seeds each, the timer's whole run, the pilot holding still beside it and not firing, the station kept
 * standing): its turrets land STATION_LANDED of their TURRET_DAMAGE bolts a second on the attackers, by design (the
 * Compact's station has six turrets, the Hegemony's eight: 0.78 to 1.17 and 1.25 to 1.83 by sector)…
 */
export const STATION_LANDED = Object.freeze({ compact: 1.03, hegemony: 1.6 });
/**
 * …and it draws the quarry roles off you as this many ships beside you would, as the model's share reads it (see
 * onYou): measured the same way, of the attackers that take a quarry a quarter to two fifths go for the station (it
 * counts at ai.js QUARRY_STATION, to its hull), 0.51 to 1.28 ships by sector and side.
 */
export const STATION_BESIDE = 0.75;

/**
 * A defend sector `s` `held` (`{ territory, mix }`, its mix a defend's, in your space) by a pilot flying for `side`,
 * as sectorWaves has a sector's waves: its attacks over as many seeds as sectorWaves plans (the `station` fork, as the
 * world plans it), with the station beside you and its turrets firing, and the defend's wing, if its card brought one,
 * `mates` (the tiers of your squadron) taking its places first.
 */
export function defendWaves(s, { kind = STOCK.kind, held, side, lift = 0, mates = [] }) {
  const { territory, mix } = held;
  const flying = mates.slice(0, wingOf(mix)), veterans = worthOf(flying);
  const plans = remember(`defend plans ${s} ${JSON.stringify(held)} ${veterans}`, () => Array.from({ length: ENVIRONMENTS.length * SEEDS }, (_, seed) => ({
    env: null, waves: planDefend(createRng(seed).fork('station'), s, { territory, mix, veterans }).attacks.map((a) => a.groups),
  })));
  return measureWaves(s, plans, { kind, territory, mix, wingmen: wingOf(mix), lift, mates: flying, charge: STATION_BESIDE, station: side });
}

// A Bloom pilot's own ground (the Bloom descent design, §2; see landingforce.js): a planet sector's surface leg, no
// boss, its waves the landings', each its dropships, their beachheads (fenced: their own toughness, untyped fire) and
// the attackers' fliers that can come before the next lands. All of a wave is fought at once and every flier killed:
// the hardest reading, since a dropship fires only once it has landed, a beachhead stands only once set down, and the
// ground is held with the fliers left. The nests and spitters stand beside you.

/**
 * The spitters and the nests' young, as the model takes them, measured in the sim (tests/tools/groundlanded.mjs:
 * sectors 4, 8 and 12): the hull and shield they take off the attackers a second, by attacker, over the wing's growth.
 * The mean of the three, as the station's is: 8.5 to 11.1 against the Compact, 7.2 to 9.7 against the Hegemony.
 */
export const GROUND_LANDED = Object.freeze({ compact: 10, hegemony: 8.9 });
/** …and they draw the quarry roles off you as this many ships beside you would (see onYou), measured the same way (0.7 to 1.1). */
export const GROUND_BESIDE = 0.9;

/** The hull and shield of every ship in `plans`, untyped: what GROUND_LANDED is measured against. */
const toughnessOf = (plans, raiders) => sumOf(plans, `toughness ${raiders}`, () => plans.reduce((n, { waves }) => n + waves.reduce((m, groups) => m + groups.reduce((k, g) => k + shipsOf(g).reduce((j, [role, count, rank]) => {
  const { hull, shield, flesh } = buildOf(role, g.fenced ? null : sideOf(role, g, raiders));
  return j + count * hullOf(rank) * (hull + shield + flesh);
}, 0), 0), 0), 0));

/** The surface leg of a home sector `s` held as `{ territory, mix, ground: true }` for a Bloom pilot with `brood`, as sectorWaves gives a sector's waves. */
export function groundWaves(s, { kind = STOCK.kind, held, brood = [], edge = edgeOf('bloom') }) {
  const { territory, mix } = held;
  const often = (WAVE_GAP / mid(FLIER_GAP)) * (1 + broodWave(brood)); // more with a brood beside you, as the world has it
  const plans = remember(`ground plans ${s} ${often} ${JSON.stringify(territory)}`, () => ENVIRONMENTS.flatMap((env) => Array.from({ length: SEEDS }, (_, seed) => {
    const rng = createRng(seed).fork('ground fliers');
    const air = surfaceMix(s, env, 'alien', territory, 'bloom').filter(([role]) => role !== 'mimic' && role !== 'barbshell'), sum = air.reduce((n, [, p]) => n + p, 0);
    const fliers = () => { const role = pickRole(rng, air.map(([r, p]) => [r, p / sum])); return { role, count: packOf(role) }; };
    return { env, waves: planLanding(s).waves.map((n) => [
      { role: 'dropship', count: n }, { role: 'flak', count: n, fenced: true }, { role: 'burner', count: n, fenced: true },
      ...Array.from({ length: Math.floor(often + rng.next()) }, fliers),
    ]) };
  })));
  return measureWaves(s, plans, { kind, territory, mix, wingmen: 0, lift: 0, brood, charge: GROUND_BESIDE, defended: territory.sides[0], you: 'bloom', edge });
}

// An intercept (the objective sectors design, "Intercept"; see intercept.js): no waves and no boss, but the holder's
// courier, fenced (its toughness its role's own, its mines untyped, no other side's quarry), out with its escort as the
// first attack, then its rearguard, each a wave of the sector's raiders with no field's creatures; the wing flying with
// you, its fire a squadron's. Nothing of your side's stands beside you to draw them off.

/**
 * An intercept sector `s` `held` (`{ territory, mix }`, its mix an intercept's) as sectorWaves has a sector's waves:
 * its attacks over as many seeds as sectorWaves plans (the `courier` fork, as the world plans it), the courier with its
 * escort, and the intercept's wing, if its card brought one, `mates` (tiers) of it your squadron's.
 */
export function interceptWaves(s, { kind = STOCK.kind, held, lift = 0, mates = [] }) {
  const { territory, mix } = held;
  const flying = mates.slice(0, wingOf(mix)), veterans = worthOf(flying);
  const plans = remember(`intercept plans ${s} ${JSON.stringify(held)} ${veterans}`, () => Array.from({ length: ENVIRONMENTS.length * SEEDS }, (_, seed) => {
    const waves = planIntercept(createRng(seed).fork('courier'), s, { territory, mix, veterans }).attacks.map((a) => a.groups);
    waves[0] = [{ role: 'courier', count: 1, fenced: true }, ...waves[0]];
    return { env: null, waves };
  }));
  return measureWaves(s, plans, { kind, territory, mix, wingmen: wingOf(mix), lift, mates: flying });
}

// A capital raid (see docs/superpowers/specs/2026-11-26-capital-ships-design.md "Built: PR 2"): a rival's space with
// no waves but the capital's fighters and no boss but the capital's parts. Its two numbers here are the model's own
// assumptions, not the sim's: RETURN_WORK and TURRETS_ON_YOU (see docs/backlog.md).

/**
 * The work a raid's fighters ask over their soak: one hurt to RETREAT_AT that gets back to a bay comes out again whole,
 * so its hull above that is worked twice. With about one in six of them getting away (most are finished as they turn
 * for home), a tenth more.
 */
export const RETURN_WORK = 1.1;
/** Of a capital's turrets standing, the share that has you in its cone and range at once: one face of its four. */
export const TURRETS_ON_YOU = 0.25;
/** Of the Hive-ark's bared roots, the share you let withdraw: their sacs grow back, to be burst and burned again. */
export const ROOTS_MISSED = 0.25;

/**
 * A capital raid's fighters, as sectorWaves has a sector's waves (the scramble, see capitalraid.js SCRAMBLE): one wave an
 * alarm, the patrol the first, as a group comes only when you open a new section, so what is out is one alarm's and not
 * the whole defence at once. Every fighter flies for `holder` (no other side on the field, so none drawn off you, and no
 * wing: a raid is solo), its soak RETURN_WORK times. The same in every sector. The follower comes after the win, so it is
 * outside the model, as the finisher is.
 */
export function raidWaves(holder, { kind = STOCK.kind, side: you = null } = {}) {
  const host = SIDE_IDS.find((id) => id !== you); // whose wrecks the Bloom's fusions are (see world.js openRaid)
  const field = MAX_ENEMIES + fieldRoom({ kind: 'rival', sides: [holder] }, SOLO);
  const work = (k) => SCRAMBLE.reduce((n, _, i) => n + scrambleOf(i, holder).reduce((m, g) => m + groupCost(g, k, { raiders: holder }).soak, 0), 0);
  const versus = (other) => (other === kind ? 1 : work(kind) / work(other));
  const waves = [], by = {};
  let threat = 0, bolts = 0, ordnance = 0, quarry = 0, slots = 0;
  for (let k = 0; k < SCRAMBLE.length; k++) {
    let work = 0, room = 0;
    for (const g of scrambleOf(k, holder)) {
      const c = groupCost(g.fusion ? { ...g, host } : g, kind, { raiders: holder });
      work += c.soak * RETURN_WORK;
      threat += c.threat;
      bolts += c.bolts;
      ordnance += c.ordnance;
      quarry += c.quarry;
      for (const [key, v] of Object.entries(c.byKind)) by[key] = (by[key] ?? 0) + v;
      room += c.slots;
    }
    waves.push({ soak: work, slots: room });
    slots += room;
  }
  const perSlotBy = Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v / slots]));
  return { waves, perSlot: threat / slots, perSlotBy, boltPerSlot: bolts / slots, ordnancePerSlot: ordnance / slots, quarryPerSlot: quarry / slots, wingDps: 0, coverDps: 0, sparesBoss: false, field, plans: 1, gunLoss: 0, versus };
}

/** The orders a raid's three sections may be taken in. */
const ORDERS = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];

/**
 * A capital's parts as the work to cripple it, at hull multiplier 1, against `kind` (the capital raid design, §2): each
 * section's ring emitters, batteries or coolant lines, its fire control, and one bay of each pair that burns together,
 * averaged over `looks` looks; and `standing`, by gun role, how many fire on average while you break them, the sections
 * taken one at a time in any order: a section's batteries fire until they are broken, its turrets until its fire control
 * is, the time each takes as its work.
 */
export function capitalParts(design, { kind = STOCK.kind, looks = 6 } = {}) {
  const plan = CAPITAL_PLANS[design];
  let work = 0;
  const standing = {};
  for (let look = 1; look <= looks; look++) {
    const parts = bossParts(plan, look), twins = new Set();
    const sections = plan.sections.map((_, s) => {
      const of = (...roles) => parts.filter((p) => roles.includes(p.role) && (p.mount.section ?? p.mount.shields) === s);
      const sum = (list) => list.reduce((a, p) => a + soak(p.role, 1, kind), 0);
      const bays = of(BAY).filter((p) => !twins.has(p.mount.twin) && twins.add(p.mount.twin));
      return {
        open: sum(of(EMITTER, BATTERY, COOLANT)), control: sum(of(NODE)),
        // A living one's sacs bare a root a pair to burn, and a pair whose root you miss grows back to burst again.
        gut: sum(bays) + (plan.maw ? bays.length * soak(ROOT, 1, kind) * (1 + ROOTS_MISSED) + ROOTS_MISSED * REGROW_TOUGH * sum(bays) : 0),
        guns: { [TURRET]: of(TURRET).length, [BATTERY]: of(BATTERY).length },
      };
    });
    const all = sections.reduce((n, x) => n + x.open + x.control + x.gut, 0);
    work += all / looks;
    for (const order of ORDERS) {
      let done = 0;
      for (const s of order) {
        const x = sections[s];
        const share = { [BATTERY]: (done + x.open) / all, [TURRET]: (done + x.open + x.control) / all };
        for (const [role, n] of Object.entries(x.guns)) if (n) standing[role] = (standing[role] ?? 0) + (n * share[role]) / ORDERS.length / looks;
        done += x.open + x.control + x.gut;
      }
    }
  }
  return { work, standing };
}

/**
 * What a capital raid in sector `s` costs `player`, in a rival's space held by `holder`: cost over its fighters
 * (raidWaves) with its parts as the boss's work (capitalParts), and to its attrition the turrets' fire while you break
 * the parts (the time that work takes, alongside the fighters' own), TURRETS_ON_YOU of those standing on average, each
 * role a bolt each fire interval, typed by its side, at the sector's damage multiplier. `fireEvery` tries other intervals than its plan's (see tests/tools/raidband.mjs).
 */
export function raidCost(s, player, holder, { side = null, fireEvery = CAPITAL_PLANS[RAIDED[holder]].fireEvery } = {}) {
  const parts = capitalParts(RAIDED[holder], { kind: player.kind });
  const c = cost(s, player, { waves: raidWaves(holder, { kind: player.kind, side }), boss: parts.work });
  let fire = 0, felt = 0;
  for (const [role, n] of Object.entries(parts.standing)) {
    const dps = TURRETS_ON_YOU * n * at(BOLT, fireEvery[role], 'bolt') * difficulty(s).damage;
    fire += dps;
    felt += dps / player.against(threatKind(role, holder));
  }
  return { ...c, attrition: c.attrition + c.bossTime * felt, turretFire: fire };
}

/** The share of a Ghost's fight it is dark in, when next to nothing lands, and the share of the rest it is soft in (held to its timing pilots by ghosttime.test.js). */
export const GHOST = Object.freeze({ soft: 0.59, dark: 0.2 });

/**
 * The boss's soak in sector `s` at hull multiplier 1, averaged over its pool by each boss's weight (BOSS_DRAW) and
 * `looks` looks each: `work`, host and parts, and `pool`, for how long each lasts (see bossSeconds): its `soft` work (its shield and its parts, which never
 * harden), its `hull` that hardens with the kind's multiplier on it, `mul`, its knee and free share, the `share` of the
 * hull it has as one and the share `apart` in as many `ships`, each of which hardens by itself, the `seals` its hull stops at, and the share of the fight it is `dark` in. A boss with forms (see boss.js BOSS_FORMS) is read in the one it flies at `s`.
 */
export function bossSoak(s, { kind = STOCK.kind, looks = 6 } = {}) {
  const pool = bossPool(s).map((role) => {
    if (ROLE_STATS[role].bodies) return soakOfBodies(role, s, kind);
    const { class: cls, hull, shield, knee, free = FREE, parts: staged = {} } = bossStats(role, s), phases = BOSS_PHASES[role].slice(1), mul = layerMul(kind, cls);
    const apart = phases.find((p) => p.shatters)?.at ?? 0, ships = ROLE_STATS[role].shatter?.into.length ?? 1; // a Prism's three take the rest of its hull
    let parts = 0;
    for (let look = 1; look <= looks; look++) parts += bossParts(planShip(createRng(look), role, null, null, 1, bossForm(role, s)?.fit), look).reduce((n, p) => n + soak(p.role, 1, kind, null, null, null, 1, staged[p.role]?.hull), 0) / looks;
    // An Arsenal's frames each tear a share of its hull off as they blow, some loaded and some not.
    const left = hull * (role === 'arsenal' ? 1 - (FRAMES * (TEAR.full + TEAR.empty)) / 2 : 1);
    const whole = shield / layerMul(kind, 'shield') + left / mul, hard = left / mul;
    const eased = role === 'ghost' ? 1 + (SOFT.times - 1) * GHOST.soft : 1, dark = role === 'ghost' ? GHOST.dark : 0;
    return { role, work: whole + parts, soft: whole + parts - hard, hull: left, share: 1 - apart, apart, ships, mul, knee: knee * eased, free: free * eased, dark, seals: phases.filter((p) => !p.shatters && p.fallen === undefined).length }; // a stage a fallen body makes seals no host
  });
  return { work: bossMean(pool.map((b) => b.role), (_, i) => pool[i].work), pool };
}

/**
 * bossSoak's row for a boss that is only its bodies (a Swarm): their hulls, `share` of one of them taken whole, each
 * hardening and sealing by itself; its drones are soft work that never hardens (your fire tears them by their raw hull). One
 * that shows itself only after them (`last`) is a row of its own, by its own numbers.
 */
function soakOfBodies(role, s, kind) {
  const { into, at, last } = ROLE_STATS[role].bodies, { class: cls, hull, knee, free = FREE, marks } = ROLE_STATS[into];
  const mul = layerMul(kind, cls), soft = ROLE_STATS[role].swarm ? droneCount(s) * SWARM.hull : 0;
  const bodies = (hull, share, knee, free, marks) => ({ role, work: (share * hull) / mul, soft: 0, hull, share, mul, knee, free, dark: 0, seals: share * marks.length, apart: 0, ships: 1 });
  const first = bodies(hull, at.length, knee, free, marks), own = last && ROLE_STATS[last], late = own && bodies(own.hull, 1, own.knee, own.free ?? FREE, own.marks);
  return { ...first, soft, work: first.work + soft + (late?.work ?? 0), last: late ?? null };
}

/**
 * Seconds boss `b` (one of bossSoak's `pool`) lasts at hull multiplier `tough` under `dps`: its soft work at the whole
 * of it, its hull at what steady fire takes off a hardened one (see staying.js: the free share, and past it `knee` over
 * `knee` and the excess), and its seals, all of it in what is left of the fight beside its dark. Like the rest of the model it leaves out the armour its guards give and the
 * tears they leave (but an Arsenal's: see bossSoak), and every weapon but the gun.
 */
export function bossSeconds(b, tough, dps) {
  const taken = (fire) => { // shares of a full hull a second
    const past = Math.max(0, fire - b.free);
    return (Math.min(fire, b.free) + (past * b.knee) / (b.knee + past)) * b.mul;
  };
  const fire = dps / (b.hull * tough), apart = b.apart > 0 ? (b.apart * b.ships) / taken(fire * b.ships) : 0; // one ship at a time, each an even share of the hull
  return ((b.soft * tough) / dps + b.share / taken(fire) + apart + b.seals * SEAL_TIME) / (1 - b.dark) + (b.last ? bossSeconds(b.last, tough, dps) : 0);
}

/**
 * What sector `s` costs `player` (STOCK, MAXED or one like them): `work` (the waves' soak a sector, at the sector's
 * hull multiplier), `bossWork`, `threat` (a full field's damage per second, at its damage multiplier), `killTime` (the
 * waves' work over the damage per second on them, the player's, a squadron's wing's and your capital's turrets', the
 * last two grown as the sim grows them),
 * `bossTime`, and `attrition`: for each wave its kill time times the threat of the field it keeps, full or not, over
 * the player's effective hull against each kind of it. The player's damage on the waves is less what riders on it take
 * (the waves' `gunLoss`); on the boss it is whole, as no rider comes with a boss. An index to compare sectors by, not a prediction of deaths.
 * `waves` and `boss` reuse a sectorWaves and a bossSoak; `boss` may be plain work instead, which never hardens nor seals
 * (a capital raid's parts; 0 for no boss).
 */
export function cost(s, player, { waves = sectorWaves(s, { kind: player.kind }), boss = bossSoak(s, { kind: player.kind }) } = {}) {
  const { hull, damage } = difficulty(s);
  const wing = waves.wingDps * wingGrowth(damage), cover = waves.coverDps * wingGrowth(damage);
  // what fires by itself carries no rider; each as much of its worth as its damage kind has the waves' work
  const auto = (player.auto?.(s) ?? []).reduce((n, a) => n + a.dps * waves.versus(a.kind), 0);
  const dps = player.dps * (1 - waves.gunLoss) + auto + wing + cover, bossDps = (player.bossDps ?? player.dps) + auto + (waves.sparesBoss ? 0 : wing);
  let work = 0, exposure = 0;
  for (const w of waves.waves) {
    work += w.soak;
    exposure += w.soak * Math.min(w.slots, waves.field);
  }
  work = (work * hull) / waves.plans;
  exposure = (exposure * hull) / waves.plans;
  const bossWork = (boss.work ?? boss) * hull;
  const bossTime = boss.pool ? bossMean(boss.pool.map((b) => b.role), (_, i) => bossSeconds(boss.pool[i], hull, bossDps)) : bossWork / bossDps;
  const perSlot = waves.perSlot * damage;
  const hullsPerSlot = Object.entries(waves.perSlotBy).reduce((n, [k, v]) => n + (v * damage) / player.against(k === 'none' ? null : k), 0);
  return {
    work, bossWork, threat: perSlot * waves.field,
    killTime: work / dps, bossTime,
    attrition: (exposure / dps) * hullsPerSlot, dps,
  };
}

/**
 * What a cleared sector `s` `held` (see sectorWaves) pays `player` in credits, as the model has it: the
 * waves' points (each ship's POINTS, an elite's ELITE_POINTS times), the clear bonus, the boss's whole take (bossPay,
 * averaged over the pool by their weights) and SECTOR_CREDITS, the points at ÷ 10. Of each wave's ships the pilot kills its share of
 * the damage on them, the wing the rest (its kills at WING_SHARE, or in full in a squadron sector, with no combo) but
 * your capital's turrets' share, which pays nothing. The
 * pilot's kills come one each kill time (a ship's soak over the pilot's damage per second, as the wing kills others
 * meanwhile), so its combo climbs one a kill up to COMBO_MAX while that is inside COMBO_WINDOW and starts over each
 * wave, else it stays 1. Chips, drops and bounties are left out: chips and drops are alike in every kind of sector; rogue bounties are not
 * (open space pays about 160 a sector, rival space only its raids'), but a squadron sector and rival space have the same raids.
 * From REAVER_FROM a raid may be a Reaver's instead (160, about a whole open sector's bounties), at REAVER_OPEN_ODDS in
 * open space and REAVER_ODDS elsewhere: open space's lead grows, which leaving bounties out only understates.
 * A boss-less sector (`finale`, `held.finale` unless given; the boss odds design, §3) pays its finale's ships and no
 * boss pay, nothing in its place.
 */
export function sectorCredits(s, player, held = null, { finale = held?.finale === true, brood = [], you = brood.length ? 'bloom' : null } = {}) {
  const { hull, damage } = difficulty(s);
  const territory = held?.territory ?? null, mix = held?.mix ?? null;
  const waves = wavesOf(s, player.kind, finale ? { territory, mix, finale } : held, 0, false, [], you, edgeOf(you), brood);
  const wing = waves.wingDps * wingGrowth(damage), cover = waves.coverDps * wingGrowth(damage);
  const led = finale ? leadsLast({ territory, number: s, you }) : null;
  const own = withAuto(player, s), mine = own / (own + wing + cover), wings = wing / (own + wing + cover);
  let points = 0;
  for (const env of ENVIRONMENTS) {
    for (let seed = 0; seed < SEEDS; seed++) {
      const forks = territory ? { territory, mix, sideRng: createRng(seed).fork('wave sides'), raidRng: createRng(seed).fork('rogue raid'), reaverRng: createRng(seed).fork('reaver') } : {};
      const planned = planWaves(createRng(seed).fork('waves'), s, env, { eliteRng: createRng(seed).fork('elites'), ...forks, finale, destroyers: finale ? { from: 0 } : null, cruiser: led, you, weight: 1 + broodWave(brood) });
      const met = led ? withCruiser([{ waves: planned }], led, you, s)[0].waves : planned;
      for (const [w, groups] of met.entries()) {
        let pay = 0, ships = 0, work = 0;
        for (const g of groups) {
          for (const [role, n, rank] of shipsOf(g)) {
            pay += n * (POINTS[role] ?? 0) * (PAYS[g.role] ? PAYS[g.role] / FINALE_PAY : 1) * (rank && !g.finale ? ELITE_POINTS : 1); // the finale's lead pays as a plain ship (run.js FINALE_PAY)
            ships += n;
          }
          work += groupCost(g, player.kind, { raiders: raiderSide(territory), env }).soak;
        }
        const kills = Math.max(1, Math.round(mine * ships)), gap = (work * hull) / ships / own;
        const combo = gap < COMBO_WINDOW ? Array.from({ length: kills }, (_, k) => Math.min(COMBO_MAX, k + 1)).reduce((a, b) => a + b, 0) / kills : 1;
        const share = finale && w === planned.length - 1 && led !== 'crescent' ? FINALE_PAY : 1; // a boss-less sector's final wave (run.js FINALE_PAY)
        points += share * pay * (mine * combo + wings * (isSquadron(mix) || brood.length ? 1 : WING_SHARE)); // a brood's kills pay in full
      }
    }
  }
  const boss = finale ? 0 : bossMean(bossPool(s), (b) => bossPay(b, s));
  return Math.floor((points / waves.plans + CLEAR_BONUS * s) / 10) + boss + SECTOR_CREDITS;
}
