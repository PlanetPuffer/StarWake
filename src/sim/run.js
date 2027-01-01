// A run: a chain of sectors that get harder until you die. Each sector is its own sim, built from a seed drawn from
// the run seed and the route chosen at each warp, so a run replays from its seed and its choices. The run record
// carries what crosses a warp (score, kills, defeats, hull, the selected secondary, what twists have paid, the
// consumables carried and the one selected, what the warp shop was paid, the ship it was launched in) and banks the
// run into saved progress once, when it ends.
import { FLYERS_FROM } from './bloomflyers.js';
import { broodRoom } from './broodshop.js';
import { BOUGHT, SEEDS, broodOf, hatch, mergeBrood, sectorBrood, settleBrood } from './brood.js';
import { createRng, hashSeed } from '../core/rng.js';
import { ARENA_RADIUS, BATTLE_ARENA_RADIUS, ENVIRONMENTS, ROGUE_SPACE, environmentOf, planSector, seedFor } from '../gen/scene.js';
import { GAS, SHORE } from '../gen/terrain.js';
import { GIVEN_SHIP, SHIP_IDS, cleanAmount, isRecord, masteryEntry, rankOf, standingOf } from './progress.js';
import { PLAYABLE_SIDES, SIDE_IDS, SIM_SIDES, ownSide, standingRank } from './sides.js';
import { NO_PERKS, rankPerks } from './ranks.js';
import { addCounts, addSideCounts } from './encounters.js';
import { TWIST_IDS, twistReward } from './twists.js';
import { KITS, aceKitAt, gunsAtSector, planKit } from './kits.js';
import { copyCarry } from './consumables.js';
import { darkState } from './dark.js';
import { satelliteOver } from './rivalsat.js';
import { leftAbove } from './satbelow.js';
import { BORDER_FROM, INCURSION_PAY, ROGUE_HELD, alienWorld, bloomHeld, bloomIn, drawSlot, drawTerritory, fillTerritory, rogueHeld, territoryFor } from './territory.js';
import { BATTLE_DUE, BATTLE_FROM, BATTLE_MIX, BATTLE_STANDING, battleCard, isBattle } from './battleroute.js';
import { SOLO, drawMix, homeMix, isSquadron, waveScale } from './sectormix.js';
import { NO_TALLY, bankWar, mergeWarLine, tallySector } from './campaign.js';
import { RAIDED, raidAt, raidCard } from './capitalraid.js';
import { partsOf } from './capitalparts.js';
import { FRESH, afterMeeting, nextFrom } from './roguecruiserback.js';
import { AS_BUILT, battleEnd, capitalPerks, homeAfter, launchHome, leftBeside, mended, scarsAfter, withBroken } from './capitalstate.js';
import { withCapital, yourCapital } from './yourcapital.js';
import { foldMet } from './pilots.js';
import { offerStory } from './storycard.js';
import { beginsAt, crewsMend, guardComes, gunsFly } from './storyrelics.js';
import { lampOf } from './guardhelp.js';
import { bankVoyage, dronesTame, launchVoyage, peaceKept, storyWon, roadLit, voyageAfter, voyageHere } from './voyage.js';
import { DUEL, duelDue, duelTier, theirShips } from './duel.js';
import { bankHeard } from './voices/heard.js';
import { isObjective, objectiveCard } from './objectives.js';
import { FRONT_WAVES, frontOn } from './fronts.js';
import { withDestroyers } from './destroyerwaves.js';
import { ROGUE_BOSS, ROGUE_FROM, ROGUE_ODDS, ROGUE_WAVES, givesWay, wayPast } from './roguecard.js';
import { DEAD_SHIP_FROM, FIELD_TIMES, ODDS } from './deadship.js';
import { BETWEEN, FEAST, bayOn, portPays, quieter, thingAt, yardOn, yardWork } from './base.js';
import { angered, attackCard, comesFrom, comesNext, inSpace, isBaseFight, settleAlone, worthTaking } from './baseattack.js';

/** Darts fly in packs of this many. */
export const DART_PACK = 3;
/** Skimmers (the Bloom's fighters) arrive in shoals of between these many, uneven by design (see planWaves). */
export const SKIMMER_SHOAL = Object.freeze([2, 5]);
/** The most of `role` that spawn together as one group: a dart pack, a skimmer shoal at its biggest, a pair of grazers, else one. */
export const packOf = (role) => (role === 'dart' ? DART_PACK : role === 'grazer' ? 2 : role === 'skimmer' ? SKIMMER_SHOAL[1] : 1);
export const PLANET_FROM = 3;      // planet sectors start at this sector…
/**
 * Grazers (grazer.js) fly over a planet from this sector, a pair in place of this share of its strafers' turns: two ships
 * for one, the next group twice as long in coming, so half its strafers and never more ships (see the world's directSurface).
 */
export const GRAZERS_FROM = 3, GRAZER_TURNS = 1 / 3;
/**
 * A warden (warden.js) keeps one site of a surface from this sector, on this share of planets; whether it does or not, the
 * turns that draw a gunboat pass empty there: about as many come as did gunboats, never more ships (see the world's planFliers).
 */
export const WARDENS_FROM = 5, WARDEN_ODDS = 0.6;
const PLANET_ODDS = 1 / 3;  // …each one with these odds, never two in a row
/**
 * The top of the curve: past this sector waves stop growing, enemies' damage stops and their hull grows more slowly;
 * their mix carries the rise (see mixShift).
 */
export const CURVE_TOP = 6;
const HULL_STEP = 0.12;    // the enemies' hull grows this much a sector to CURVE_TOP…
const HULL_LATE = 0.06;    // …and this much after it…
const HULL_CAP = 2.5;      // …up to this
const DAMAGE_STEP = 0.06;  // their damage grows this much a sector to CURVE_TOP
const BOSS_DAMAGE_STEP = 0.04; // past it a boss's own attacks alone grow on, this much a sector on that scale…
const BOSS_DAMAGE_CAP = 1.8;   // …up to this
/** A cleared sector pays this many credits on top of its score. */
export const SECTOR_CREDITS = 100;
const NONE = Object.freeze([]);
const NO_FRONTS = Object.freeze({ won: 0, lost: 0 });

/** Sector 1's environments: the corona's heat edge and the nebula's fog are kept for later sectors. */
export const OPENING = Object.freeze(['belt', 'ringed', 'wrecks']);
/** Each boss and the sector it joins the pool from: sectors 1 and 2 draw from the gentler two. */
const BOSS_FROM = Object.freeze({ carrier: 1, dreadnought: 1, devilfish: 3, arsenal: 3, stormfort: 4, maelstrom: 5, ghost: 5, droneswarm: 5, ovarch: 6, organ: 6, prism: 7, ironmaw: 8 });
/**
 * How often each boss comes up beside the others in its sector's pool (the Arsenal design, §10): the warships most, the
 * odd ones a third as often. 0: known but never drawn (a boss still being built). Every boss has one.
 */
export const BOSS_DRAW = Object.freeze({ carrier: 3, dreadnought: 3, devilfish: 1, arsenal: 3, stormfort: 2, maelstrom: 1, ghost: 3, droneswarm: 2, ovarch: 1, organ: 2, prism: 1, ironmaw: 2 });
const THIRD_CARD_FROM = 3; // from this sector a route has 3 cards…
const THIRD_CARD_ODDS = 1 / 3; // …with these odds
const PLANET_DUE = 3; // sectors flown from PLANET_FROM on with no planet, after which a route offers one at least
const TWIST_FROM = 2; // from this sector a card may have a twist…
const TWIST_ODDS = 1 / 2; // …with these odds
/**
 * An ordinary sector (see isOrdinary) has a boss with these odds, the owner's number "for now" (the boss odds design,
 * §1): each card draws it on its own stream (see withBossOdds). One without ends on a bigger final wave (FINALE_SCALE).
 */
export const BOSS_ODDS = 0.5;
/** At most this many boss-less ordinary sectors in a row: past them every ordinary card of the next draw has its boss. */
export const BOSSLESS_MAX = 2;
/**
 * A planet sector's flow (the boss odds design, §4), drawn on its card's boss odds stream after its boss: it opens in
 * orbit and goes straight down with these odds (no space waves)…
 */
export const PLANET_STRAIGHT_DOWN = 0.25;
/** …else it flies this many space waves first, with these odds, capped at an ordinary sector's waves less one. */
export const PLANET_WAVES = Object.freeze({ 1: 0.5, 2: 0.3, 3: 0.2 });
/**
 * The twists that need a space wave to happen in (an elite wave, a bounty's ace, an ambush's first wave, a salvage
 * field's drift, which comes only in waves and breathers): a planet card with one never opens straight down, but flies
 * its drawn waves, and nor does one with an ion storm and no boss (the storm is a space leg's: with a boss it storms
 * the orbit leg; without, only the waves). The builder's ruling, PR 2: so the card's twist is met, and its reward
 * earned, not paid for a sector that never played it.
 */
export const WAVE_TWISTS = Object.freeze(['elite', 'bounty', 'ambush', 'salvage']);

/**
 * Whether a card or a run's sector (`{ mix, capital, battle, front }`) is an ordinary sector, a solo or a squadron one: not an
 * objective, a capital raid, a fleet battle, a squadron duel, a battle on a planet's ground or an attack on your base (none of which has a boss come, whatever its card drew).
 */
export const isOrdinary = (x) => !x.capital && !x.battle && !isObjective(x.mix) && !x.mix?.duel && !x.front && !isBaseFight(x.mix);
/** Whether a card or a run's sector is an ordinary one with a boss to end it (see isOrdinary). */
export const bossSector = (x) => isOrdinary(x) && Boolean(x.boss);

/** The bosses sector `s` knows, each drawn as often as its weight (BOSS_DRAW). */
export const bossPool = (s) => Object.keys(BOSS_FROM).filter((b) => BOSS_FROM[b] <= s);
/** One of `bosses` by their `weights`, from one number of `rng`, as a plain pick takes, so nothing drawn after shifts. */
export function drawBoss(rng, bosses, weights = BOSS_DRAW) {
  let left = rng.next() * bosses.reduce((n, b) => n + weights[b], 0);
  return bosses.find((b) => (left -= weights[b]) < 0);
}
/** The mean of `value(boss, i)` over `bosses`, each as often as it is drawn: what the difficulty model averages by. */
export const bossMean = (bosses, value, weights = BOSS_DRAW) =>
  bosses.reduce((n, b, i) => n + (weights[b] ? weights[b] * value(b, i) : 0), 0) / bosses.reduce((n, b) => n + weights[b], 0);

/** The type of the planet a planet sector from `seed`, as sector `sector` held by `territory`, descends to, for a pilot of `side`. */
const descentBiome = (seed, sector, territory, side) => {
  const plan = planSector(seed, null, { descent: true, sector, alien: alienWorld(territory, side) });
  return plan.planets[plan.descent].type;
};

/** The odds your capital `home` (see homeAfter) joins a squadron sector with: null once lost, a whole one's where none is kept. */
const joining = (home) => (home?.lost ? null : capitalPerks(home ?? AS_BUILT).odds);

/** A drawn card's territory as a solo sector from the same draw (see territoryFor), kept off the card the route returns. */
const SOLO_AT = Symbol('solo territory');

/** Whether the run's sector is a planet of the route's: your own base's is none. */
const routePlanet = (run) => run.planet && !isBaseFight(run.mix);

/**
 * The next sector's cards, one for each way the route can go: 2, or from THIRD_CARD_FROM 3 with THIRD_CARD_ODDS, each
 * `{ index, sectorSeed, environment, planet, biome, boss, spaceWaves }`. Drawn from the run seed, the sector number and the route
 * so far, so a run replays from its seed and its choices. No two share an environment, none repeats the sector just
 * flown's, and none has its boss, drawn from the pool of the next sector's place on the curve (see curveAfter: a
 * fleet battle holds the curve), as a capital raid's opening is; the rest goes by the sector number. About half have
 * none (`boss` null: see withBossOdds, drawn last on streams of their own). From PLANET_FROM
 * each card is a planet sector with PLANET_ODDS, never after a planet sector, and one at least is once PLANET_DUE sectors flown from PLANET_FROM on had none; `biome` is its planet's type
 * and `spaceWaves` its flow (see planetFlow; null on a card that is not a planet's)
 * (the alien world where the Bloom holds the sector or a part of it, or a Bloom pilot's own: see territory.js alienWorld).
 * From TWIST_FROM each card has a twist (see twists.js) with TWIST_ODDS, drawn apart from the rest; `twist` is null
 * for none. Each card's `mix` (solo or a squadron's attack or defence, see sectormix.js) and `territory` (who holds it,
 * see territory.js, partly decided by the mix) are drawn apart again, each on its own stream, from the side the run
 * flies for and the front line it launched with (the war design: never what the run has done since), so the rest of
 * the card is the same whoever you fly for and wherever the line stands. A solo card in a rival's space may hold a
 * capital raid (see drawRaids, drawn apart once more): `capital` is its
 * capital ship's design (null for none), and such a card has no twist and its boss never comes. A squadron card may
 * hold your side's capital (see yourcapital.js, drawn apart too): its mix carries the design as `capital`. Your rank's `perks`
 * (see ranks.js; none by default) may add a card: a Brigadier's `routeExtra` in your own territory, drawn after the
 * rest from its own stream (see extraCard), so no other card's draw shifts. A squadron card may be a squadron duel's
 * (see offerDuels), which `log`, the pilot log of the sector just flown (the sim's `pilotLog`), is asked about: a mate
 * downed in it is fit no longer. `homeNow` is your capital after that sector (homeAfter): how often it comes, and lost, never,
 * nor a battle to fly it in. `voyage` is the story after that sector (voyageAfter): its chapter's sector may stand in for a card (storycard.js offerStory).
 * Then a planet's card may be a battle on its ground (offerFronts): `front`, null for none. Last of all one card may be rogue space (offerRogues).
 * Redrawn with the gate key (storyrelics.js redraw), every card is drawn anew from the same odds, but for the ones that are owed.
 */
export function routeCards(run, perks = NO_PERKS, log = {}, homeNow = run.home, voyage = run.voyage) {
  const k = run.sector + 1;
  const route = `${run.route.join('.')}${run.voyage?.redrawn === k ? ' redrawn' : ''}`; // every stream below goes by it, so a redrawn deal is another of the same odds
  const rng = createRng(hashSeed(run.seed, 'route', k, route));
  const count = k >= THIRD_CARD_FROM && rng.chance(THIRD_CARD_ODDS) ? 3 : 2;
  const here = environmentOf(run.sectorSeed);
  const envs = ENVIRONMENTS.filter((e) => e !== here);
  for (let i = envs.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [envs[i], envs[j]] = [envs[j], envs[i]];
  }
  const allowed = k >= PLANET_FROM && !routePlanet(run);
  const planets = Array.from({ length: count }, () => allowed && rng.chance(PLANET_ODDS));
  const due = allowed && k - 1 - Math.max(run.lastPlanet, PLANET_FROM - 1) >= PLANET_DUE;
  if (due && !planets.includes(true)) planets[rng.int(0, count - 1)] = true;
  const level = curveAfter(run); // the next sector's place on the curve, which its boss and a capital raid's opening go by
  const bosses = bossPool(level).filter((b) => b !== run.boss);
  const twists = createRng(hashSeed(run.seed, 'twist', k, route));
  const territories = createRng(hashSeed(run.seed, 'territory', k, route));
  const mixes = createRng(hashSeed(run.seed, 'sector mix', k, route));
  const yours = createRng(hashSeed(run.seed, 'your capital', k, route));
  const odds = joining(homeNow), lost = homeNow?.lost === true;
  let battle = false; // whether one of these cards is a fleet battle
  const cards = planets.map((planet, index) => {
    const sectorSeed = seedFor(envs[index], hashSeed(run.seed, 'card', k, route, index));
    const twist = k >= TWIST_FROM && twists.chance(TWIST_ODDS) ? twists.pick(TWIST_IDS) : null;
    const mixed = drawMix(mixes, run.side, k, run.war.line ?? 0);
    const fight = !lost && battleCard(mixed, { k, planet, after: run.battle, held: battle }); // a battle turned away is solo, as its slice was before it landed
    battle ||= fight;
    // A Bloom pilot's home sector, on a stream of the card's own, so no other draw shifts.
    const home = run.side === 'bloom' ? homeMix(createRng(hashSeed(run.seed, 'home sector', k, route, index)), k, run.war.line ?? 0, planet) : null;
    const drawnMix = home ?? (isBattle(mixed) && !fight ? SOLO : mixed);
    const mix = withCapital(drawnMix, yourCapital(yours, { side: run.side, mix: drawnMix, planet, odds }));
    const draw = drawSlot(territories, run.side);
    const territory = territoryFor(draw, run.side, k, mix);
    const solo = territoryFor(draw, run.side, k, SOLO); // where it falls back to, an objective the card rules turn away (see keepObjectives)
    return {
      index, sectorSeed, environment: envs[index], planet, biome: planet ? descentBiome(sectorSeed, k, isObjective(mix) ? solo : territory, run.side) : null, // an objective is never a planet's: such a card falls back to solo
      boss: drawBoss(rng, bosses), twist: fight ? null : twist, mix, territory, battle: fight ? { rival: territory.sides[0] } : null, [SOLO_AT]: solo,
    };
  });
  const extra = run.territory?.kind === 'yours' ? Math.min(perks.routeExtra, envs.length - count) : 0;
  for (let i = 0; i < extra; i++) cards.push(extraCard(run, k, route, count + i, envs[count + i], allowed, bosses, odds));
  const placed = keepAWayOn(run, k, route, offerDuels(run, k, route, offerBattle(run, k, route, keepObjectives(run, k, cards), count, lost), log));
  const owed = (run.bossless ?? 0) >= BOSSLESS_MAX;
  const drawn = offerStory(withBossOdds(run, k, route, level, drawRaids(run, k, route, level, placed, count)), { run, k, voyage, mates: fitMates(run, log).length, owed });
  return offerRogues(run, k, route, offerFronts(run, k, route, drawn, owed), allowed);
}

/**
 * `cards` (sector `k`'s, drawn for `run` along `route`, as they would be without it) with one of them rogue space, or as they are: from
 * ROGUE_FROM with ROGUE_ODDS, once a run, taken or passed (`rogueOffered` on each card says it, for the run to note: see sectorOf), in place of a
 * card that givesWay and only beside one that is a wayPast it. Drawn on a stream of its own, so nothing else on any card moves. It goes down to the
 * shore where a planet is `allowed`, and ends on its own boss (ROGUE_BOSS) always. A run that begins late is dealt none on the way there: nobody chose it.
 */
function offerRogues(run, k, route, cards, allowed) {
  if (k < ROGUE_FROM || run.rogueOffered || k <= (run.skipped ?? 0) + 1) return cards;
  const rng = createRng(hashSeed(run.seed, 'rogue space', k, route));
  const places = cards.filter((c) => givesWay(c) && cards.some((other) => other !== c && wayPast(other)));
  if (!rng.chance(ROGUE_ODDS) || places.length === 0) return cards;
  const taken = rng.pick(places);
  return cards.map((c) => ({
    ...c, rogueOffered: true,
    ...(c === taken && { environment: ROGUE_SPACE, territory: ROGUE_HELD, planet: allowed, biome: allowed ? SHORE : null, spaceWaves: allowed ? ROGUE_WAVES : null, boss: ROGUE_BOSS, twist: null }),
  }));
}

/**
 * `cards` (sector `k`'s, drawn for `run` along `route`) with the battles on the ground dealt (fronts.js frontOn), each on a stream
 * of its card's own, so nothing else on any card moves: such a card has FRONT_WAVES waves above its planet and no boss, so none where the run is `owed` one.
 */
function offerFronts(run, k, route, cards, owed) {
  return cards.map((c) => {
    const front = owed ? null : frontOn(createRng(hashSeed(run.seed, 'ground battle', k, route, c.index)), c, { k, side: run.side });
    return front ? { ...c, front, boss: null, spaceWaves: FRONT_WAVES } : { ...c, front: null };
  });
}

/**
 * `cards` (sector `k`'s, drawn for `run` along `route`) with a way on that is no Bloom incursion (the incursion design,
 * §1): where every card drawn is one, the last is placed again from the rest of the map (drawSlot without incursions),
 * on a stream of its own, so no other draw on any card shifts. A planet's world is its new space's.
 */
function keepAWayOn(run, k, route, cards) {
  if (!cards.every((c) => bloomHeld(c.territory))) return cards;
  const last = cards[cards.length - 1];
  const draw = drawSlot(createRng(hashSeed(run.seed, 'way on', k, route)), run.side, { incursions: false });
  const territory = territoryFor(draw, run.side, k, last.mix);
  const biome = last.planet ? descentBiome(last.sectorSeed, k, territory) : null;
  return [...cards.slice(0, -1), { ...last, territory, biome }];
}

/**
 * `cards` (sector `k`'s, drawn for `run` along `route`, the first `count` the route's own and the rest a rank's extra, its
 * curve place `level`) with the capital raids drawn (see capitalraid.js raidCard) on a stream of their own, each card
 * carrying `capital`, a raid's no twist. It comes once every card's mix and space are settled, so a card turned solo, or
 * placed again, is met as any in its space. A navy's raid is one of the route's own cards alone, at most one a draw, and
 * gives way to a Hive-ark on any card of it, so there is always a way on past both.
 */
function drawRaids(run, k, route, level, cards, count) {
  const rng = createRng(hashSeed(run.seed, 'capital raid', k, route));
  const terms = ({ mix, territory, planet }) => ({ k: level, mix, territory, planet, side: run.side });
  let drawn = cards.some((c) => raidAt(terms(c)) === RAIDED.bloom);
  return cards.map((c) => {
    const capital = raidCard(rng, { ...terms(c), raids: run.capitalRaids, drawn: drawn || c.index >= count });
    drawn ||= capital !== null;
    return { ...c, capital, twist: capital ? null : c.twist };
  });
}

/**
 * `cards` (sector `k`'s, drawn for `run` along `route`, its curve place `level`) with the boss odds drawn (the boss odds
 * design, §1): each card, whatever its mix, draws whether it has a boss with BOSS_ODDS, the first draw of a stream of
 * its own (by its index), so no other draw on any card shifts; one drawn without carries `boss: null`. An ordinary
 * card (see isOrdinary) keeps its boss all the same when the run has flown BOSSLESS_MAX boss-less ordinary sectors in a
 * row (`run.bossless`). Only an ordinary card's boss ever comes; a planet card's boss-less sector ends on its surface.
 * Then a planet card's flow (§4), `spaceWaves`, on the same stream (null on any other card): see planetFlow.
 */
function withBossOdds(run, k, route, level, cards) {
  const due = (run.bossless ?? 0) >= BOSSLESS_MAX;
  return cards.map((c) => {
    const r = createRng(hashSeed(run.seed, 'boss odds', k, route, c.index));
    const drawn = r.chance(BOSS_ODDS);
    const boss = !c.mix.duel && (drawn || (isOrdinary(c) && due)) ? c.boss : null;
    return { ...c, boss, spaceWaves: c.planet ? planetFlow(r, level, c.twist, boss) : null };
  });
}

/**
 * A planet card's space waves before its descent (the boss odds design, §4), from `r` (its boss odds stream, after the
 * boss): 0, straight down from orbit, with PLANET_STRAIGHT_DOWN, else a count from PLANET_WAVES, capped at sector
 * `level`'s waves less one so its space never outweighs an ordinary sector's (a count over the cap is the cap). Both
 * draws are always made, so the stream never shifts. A `twist` of WAVE_TWISTS, or an ion storm with no `boss`, never
 * goes straight down.
 */
function planetFlow(r, level, twist, boss) {
  const down = r.chance(PLANET_STRAIGHT_DOWN), u = r.next();
  let n = 0, sum = 0;
  for (const [count, p] of Object.entries(PLANET_WAVES)) {
    sum += p;
    n = Number(count);
    if (u < sum) break;
  }
  const spaced = WAVE_TWISTS.includes(twist) || (twist === 'ion' && !boss); // met only in the sector's space
  return down && !spaced ? 0 : Math.min(n, waveCount(level) - 1);
}

/**
 * `cards` (sector `k`'s, drawn for `run` along `route`, the first `count` the route's own and the rest a rank's extra)
 * with a fleet battle offered when one is due (see battleroute.js): once BATTLE_DUE sectors from BATTLE_FROM on have
 * offered none (`run.lastBattle`, the last sector that did) and the draw holds none, one of the route's own solo cards
 * with no planet becomes a battle in the rival's space, with no twist, picked on its own stream so
 * nothing else on the cards moves; with none such, it waits a sector, and with your capital `lost` to the run it never comes. Every card then carries `battleOffered`, whether
 * the draw holds a battle, for the run to note (see advanceRun).
 */
function offerBattle(run, k, route, cards, count, lost) {
  const due = !lost && SIDE_IDS.includes(run.side) && !run.battle && k - 1 - Math.max(run.lastBattle, BATTLE_FROM - 1) >= BATTLE_DUE;
  const solo = cards.filter((c) => c.mix.kind === SOLO.kind && !c.planet && c.index < count);
  let out = cards;
  if (due && !cards.some((c) => c.battle) && solo.length > 0) {
    const pick = createRng(hashSeed(run.seed, 'fleet battle', k, route)).pick(solo);
    const territory = fillTerritory('rival1', run.side, null);
    out = cards.map((c) => (c === pick ? { ...c, mix: BATTLE_MIX, territory, twist: null, battle: { rival: territory.sides[0] } } : c));
  }
  const offered = out.some((c) => c.battle);
  return out.map((c) => ({ ...c, battleOffered: offered }));
}

/** The run's mates still fit: those it launched with but the ones downed, `log` the sector just flown's pilot log. */
export const fitMates = (run, log = {}) => {
  const met = foldMet(run.war.met ?? {}, log);
  return (run.war.squadron ?? NONE).filter((m) => !met[m.id]?.downed);
};

/**
 * `cards` (sector `k`'s, drawn for `run` along `route`) with the squadron duels drawn (the squadron duel design, §4):
 * from DUEL.from, unless one of the last two sectors flown was a duel or no named mate is fit, a squadron card that is
 * no planet's is a duel's with odds of DUEL.chance, on its own stream, so no other draw shifts. Its mix carries
 * `duel: { theirs }`, how many of theirs meet your wing; it has no twist and no capital of yours (and no boss: see
 * withBossOdds).
 */
function offerDuels(run, k, route, cards, log) {
  const mates = fitMates(run, log);
  if (!SIDE_IDS.includes(run.side) || !duelDue({ sector: k, lastDuel: run.lastDuel ?? 0, mates })) return cards; // the two navies' alone
  return cards.map((c) => {
    if (!isSquadron(c.mix) || c.planet || !createRng(hashSeed(run.seed, 'squadron duel', k, route, c.index)).chance(DUEL.chance)) return c;
    const { role, wing } = c.mix;
    return { ...c, twist: null, mix: { kind: 'squadron', role, wing, duel: { theirs: theirShips(wing, duelTier(mates.slice(0, wing))) } } };
  });
}

/**
 * `cards` (sector `k`'s, drawn for `run`) with the objective sectors' card rules applied (see objectives.js): a card
 * whose mix is an objective's keeps it only where objectiveCard allows it and no card before it in the draw holds one
 * (at most one a draw, so one can always be avoided), and then has no twist; any other falls back to solo, in the slot
 * the map drew for it (so a defend turned away is never a solo sector in your space). Draws nothing.
 */
function keepObjectives(run, k, cards) {
  let held = false;
  return cards.map(({ [SOLO_AT]: solo, ...card }) => {
    if (!isObjective(card.mix)) return card;
    const keep = !held && objectiveCard(card.mix, { k, planet: card.planet, territory: card.territory, after: run.mix });
    held ||= keep;
    return keep ? { ...card, twist: null } : { ...card, mix: SOLO, territory: solo };
  });
}

/**
 * A rank's extra route card (see routeCards), the `index`-th, in `environment` (the next of the route's shuffled
 * environments, so none repeats): drawn as a card is, your capital in it with `odds`, its planet, boss, twist, mix and territory from its own stream.
 */
function extraCard(run, k, route, index, environment, allowed, bosses, odds) {
  const rng = createRng(hashSeed(run.seed, 'rank card', k, route, index));
  const sectorSeed = seedFor(environment, hashSeed(run.seed, 'card', k, route, index));
  const planet = allowed && rng.chance(PLANET_ODDS);
  const twist = k >= TWIST_FROM && rng.chance(TWIST_ODDS) ? rng.pick(TWIST_IDS) : null;
  const boss = drawBoss(rng, bosses), mixed = drawMix(rng, run.side, k, run.war.line ?? 0);
  const drawnMix = isBattle(mixed) ? SOLO : mixed; // never a fleet battle's: the route's own cards offer those
  const draw = drawSlot(rng, run.side), territory = territoryFor(draw, run.side, k, drawnMix);
  const solo = territoryFor(draw, run.side, k, SOLO);
  return {
    index, sectorSeed, environment, planet, biome: planet ? descentBiome(sectorSeed, k, isObjective(drawnMix) ? solo : territory, run.side) : null, boss, twist, // as a card's (see routeCards)
    mix: withCapital(drawnMix, yourCapital(rng, { side: run.side, mix: drawnMix, planet, odds })), territory, battle: null,
    [SOLO_AT]: solo,
  };
}

/**
 * 2 waves in sector 1, 3 in sectors 2–3, 4 from sector 4; in a planet sector its `spaceWaves` before the descent (its
 * card's flow, see planetFlow; null for an ordinary sector).
 */
export const waveCount = (s, { spaceWaves = null } = {}) => spaceWaves ?? (s === 1 ? 2 : s <= 3 ? 3 : 4);

/** Enemies in wave `w` (0-based) of sector `s`: from CURVE_TOP on, the same as there. */
export const waveSize = (s, w) => Math.round(4 + 1.2 * (Math.min(s, CURVE_TOP) - 1) + 1.5 * w);

/** Enemy hull and bolt-damage multipliers for sector `s`. */
export const difficulty = (s) => ({
  hull: Math.min(HULL_CAP, 1 + HULL_STEP * (Math.min(s, CURVE_TOP) - 1) + HULL_LATE * Math.max(0, s - CURVE_TOP)),
  damage: 1 + DAMAGE_STEP * (Math.min(s, CURVE_TOP) - 1),
});

/**
 * What a boss's own attacks (its hull's and its parts') hit for on top of `difficulty(s).damage`, as a factor: 1 to
 * CURVE_TOP, and past it that scale grows BOSS_DAMAGE_STEP a sector to BOSS_DAMAGE_CAP (see world.js damageScale).
 */
export const bossGrowth = (s) => Math.min(BOSS_DAMAGE_CAP, TOP_DAMAGE + BOSS_DAMAGE_STEP * Math.max(0, s - CURVE_TOP)) / TOP_DAMAGE;
const TOP_DAMAGE = difficulty(CURVE_TOP).damage; // read every step, so worked out once

/**
 * Each group's role odds. Sector 1 has darts and strafers; rammers and minelayers join in sector 2, snipers and
 * missile frigates in sector 3, shield drones and gunboats in sector 4, pulse drones in sector 5, scavengers and
 * buzzsaws from sector 6. A machine's share comes from the heavier raiders, never the darts and strafers, whose room
 * the creatures grow into (see mixShift).
 */
const MIXES = [
  [['dart', 0.6], ['strafer', 0.4]],
  [['dart', 0.45], ['strafer', 0.3], ['rammer', 0.15], ['minelayer', 0.1]],
  [['dart', 0.35], ['strafer', 0.25], ['rammer', 0.12], ['minelayer', 0.1], ['sniper', 0.1], ['frigate', 0.08]],
  [['dart', 0.3], ['strafer', 0.2], ['rammer', 0.1], ['minelayer', 0.08], ['sniper', 0.1], ['frigate', 0.08], ['shielder', 0.07], ['gunboat', 0.07]],
  [['dart', 0.3], ['strafer', 0.2], ['rammer', 0.08], ['minelayer', 0.08], ['sniper', 0.08], ['frigate', 0.08], ['shielder', 0.07], ['gunboat', 0.07], ['pulsedrone', 0.04]],
  [['dart', 0.3], ['strafer', 0.2], ['rammer', 0.06], ['minelayer', 0.04], ['sniper', 0.08], ['frigate', 0.06], ['shielder', 0.07], ['gunboat', 0.07], ['pulsedrone', 0.04], ['scavenger', 0.04], ['buzzsaw', 0.04]],
];
/**
 * The creatures each environment adds (the belt is the mimics' home; nebulas are mostly creatures), each entry
 * [role, share, from]: `from` the first sector it comes in, CREATURES_FROM when it has none.
 */
const CREATURES_FROM = 2;
const CREATURES = {
  belt: [['mimic', 0.1], ['barbshell', 0.08, 3]],
  nebula: [['jelly', 0.25], ['leech', 0.15], ['veilwing', 0.1, 4]],
  wrecks: [['leech', 0.2], ['mimic', 0.1], ['barbshell', 0.12, 3]],
  ringed: [['leech', 0.08], ['needlefin', 0.12]],
  corona: [['jelly', 0.08], ['needlefin', 0.08], ['veilwing', 0.06, 4]],
};

/**
 * The rogues' space (gen/roguespace.js): only what they fly themselves, each from the sector that first has it, and a Reaver
 * with a raid of theirs. Its waves are ROGUE_WEIGHT the size of others'. Gunboats are what makes it hard, a dart or a strafer
 * hits little among the wrecks, but those of two or three at once hurt only a slower pilot: a good one has each down before the next bears.
 */
const ROGUE_MIX = Object.freeze([['dart', 0.3], ['strafer', 0.3], ['gunboat', 0.4]]);
const ROGUE_WEIGHT = 1.25;
/**
 * So in some of its sectors one wave (the one before a raid's) opens on a whole watch of gunboats, one and then two by two, each from
 * behind a wreck with none of them at it still: all of them out in some six seconds. With odds `odds` in the card's first sector, `more` in each after it, up to `most`.
 */
export const ROGUE_WATCH = Object.freeze({ guns: 7, odds: 0.3, more: 0.025, most: 0.45 });
export const watchOdds = (s) => Math.min(ROGUE_WATCH.most, ROGUE_WATCH.odds + ROGUE_WATCH.more * Math.max(0, s - ROGUE_FROM));
/** What each ship of its waves pays, points and bounty, as a share of any other's: they come straight at you and fall fast, where another sector's have to be hunted. */
export const ROGUE_PAY = 0.45;
/** The most of theirs that are up at once over the Breaking Shore, by role. */
export const SHORE_CAP = Object.freeze({ gunboat: 2 });

/** Past CURVE_TOP a sector's mix carries its rise: the creatures' shares grow this much of themselves a sector… */
const CREATURE_STEP = 0.05;
const CREATURE_TOP = 1.5;  // …up to this many times their own, the room coming from the darts and strafers alone;
const SECOND_STEP = 0.15;  // and a wave holding a lone elite may hold a second, with odds this much a sector past
const SECOND_TOP = 0.6;    // CURVE_TOP, up to these
/** The raiders that give the creatures' growth its room (in Bloom space, its skimmers: see bloomMix). */
const GIVES_ROOM = new Set(['dart', 'strafer', 'skimmer']);

/**
 * Sector `s`'s mix shift: `creatures`, what its creatures' shares are multiplied by, and `secondElite`, the odds of a
 * second lone elite in a wave that holds one. 1 and 0 to CURVE_TOP.
 */
export function mixShift(s) {
  const past = Math.max(0, s - CURVE_TOP);
  return { creatures: Math.min(CREATURE_TOP, 1 + CREATURE_STEP * past), secondElite: Math.min(SECOND_TOP, SECOND_STEP * past) };
}

/**
 * The side-unique roles in the waves (see sides.js OWN_SIDE): each joins only the groups its own side flies, from
 * sector `from`, at `share` of the raiders' mix of a wave all its side's, kept an event. The Tether's share is above
 * the Aegis's because it weighs more (WAVE_WEIGHT): drawn with less room left in its wave than its weight it becomes a
 * dart pack, so at the Aegis's share it would come less often. At its own it comes about as often as the Aegis does.
 */
export const OWN_ROLES = Object.freeze({ aegis: Object.freeze({ share: 0.015, from: 8 }), tether: Object.freeze({ share: 0.018, from: 8 }) });

/**
 * The raiders' mix `raiders` of sector `s` for waves whose raider groups fly for `sides` (`{ [side]: share }`, the
 * shares summing to 1; null for none): with each side-unique role (OWN_ROLES) come by then, at its share times its
 * own side's share of the groups, taken out of the heavier raiders' (in proportion), never the darts' and strafers',
 * which give the creatures their room. Unchanged where its side flies none.
 */
function ownRoles(raiders, s, sides) {
  const own = Object.entries(OWN_ROLES)
    .map(([role, { share, from }]) => [role, s >= from ? share * (sides?.[ownSide(role)] ?? 0) : 0])
    .filter(([, p]) => p > 0);
  if (own.length === 0) return raiders;
  const taken = own.reduce((n, [, p]) => n + p, 0);
  const heavy = raiders.reduce((n, [role, p]) => n + (GIVES_ROOM.has(role) ? 0 : p), 0);
  const keep = 1 - taken / heavy;
  return [...raiders.map(([role, p]) => [role, GIVES_ROOM.has(role) ? p : p * keep]), ...own];
}

/**
 * The sides a sector's raider groups fly for, held by `territory` (see planWaves), each with its share of them:
 * `{ [side]: share }`; null with no territory.
 */
export function waveSides(territory) {
  if (!territory) return null;
  const [holder, other = holder] = territory.sides;
  return territory.kind === 'border' && other !== holder ? { [holder]: 1 - BORDER_SHARE, [other]: BORDER_SHARE } : { [holder]: 1 };
}

/**
 * Sector `s`'s role odds in `environment`: the raiders' (with the side-unique roles of `sides`, see ownRoles), shrunk
 * to make room for the field's creatures (each from its sector), whose shares are multiplied by `growth` (mixShift's
 * `creatures`), what they grow by coming out of the darts' and strafers' shares alone. They grow only as far as that
 * room goes: a growth past it gives them all of it.
 */
export function roleMix(s, environment = null, growth = mixShift(s).creatures, sides = null) {
  const mix = MIXES[Math.min(s, MIXES.length) - 1];
  if (environment === 'rogue') {
    const own = ROGUE_MIX.filter(([role]) => mix.some(([r, p]) => r === role && p > 0)), all = own.reduce((n, [, p]) => n + p, 0);
    return own.map(([role, p]) => [role, p / all]);
  }
  return grownMix(ownRoles(mix, s, sides), environment ? arrived(CREATURES[environment], s) : NONE, growth);
}

/** Of a list of creatures ([role, share, from]), those come by sector `s` (each from its `from`, else CREATURES_FROM). */
const arrived = (list, s) => list.filter(([, , from = CREATURES_FROM]) => s >= from);

/**
 * `raiders` ([role, share], summing to 1) shrunk to make room for the creatures `found` ([role, share]), whose shares
 * are multiplied by `growth`, their growth coming out of the shares of the raiders that give room (GIVES_ROOM) alone,
 * and only as far as that room goes: a growth past it gives them all of it.
 */
function grownMix(raiders, found, growth) {
  const base = found.reduce((n, [, p]) => n + p, 0);
  const share = 1 - base;
  const light = share * raiders.reduce((n, [role, p]) => n + (GIVES_ROOM.has(role) ? p : 0), 0);
  const grown = base > 0 ? Math.min(growth, 1 + light / base) : growth; // the creatures' shares fill the room at most
  const keep = 1 - ((grown - 1) * base) / light; // of the darts' and strafers' shares
  return [
    ...raiders.map(([role, p]) => [role, p * share * (GIVES_ROOM.has(role) ? keep : 1)]),
    ...found.map(([role, p]) => [role, p * grown]),
  ];
}

// Bloom space (the creature expansion, §4): an infestation, not a navy. Its waves are the Bloom's own fighters, the
// skimmers, and its fusions (fusion.js), which field the raider roles (see bloomRaiders); and the existing creatures
// together whatever the field (BLOOM_CREATURES, each from its sector as in a field's mix), grown out of the skimmers',
// darts' and strafers' shares by the incursion's `creatures` (INCURSION_WAVES). The fusions' share of the raider part is flat in an incursion
// (INCURSION_WAVES) and fusionShare in a border, where the Bloom's raider groups are skimmer shoals and fusions (see
// planWaves).
/**
 * The fusions' share of the Bloom's raider part in sector `s`, the skimmers' the rest: FUSION_SHARE at BORDER_FROM (the
 * first border), FUSION_STEP more each sector after it and less each before, from 0 to FUSION_MAX. (Measured: a
 * fusion draws less fire off you than the rogue it replaces, so with a flat half the step into the first border was
 * a wall, 21% up from a front line, while late borders needed the fusions to stay above the gunned floor.)
 */
export const FUSION_SHARE = 0.3;
export const FUSION_STEP = 0.01;
export const FUSION_MAX = 0.7;
export const fusionShare = (s) => Math.max(0, Math.min(FUSION_MAX, FUSION_SHARE + FUSION_STEP * (s - BORDER_FROM)));
/**
 * The Bloom's flyers' shares (from FLYERS_FROM), in space and over planets. In space they weigh their work in a wave
 * (WAVE_WEIGHT), and at 0.035 each, 3 apiece, they made its sectors a third harder; a planet sends its fliers one at a
 * time, where no weight applies.
 */
const SPACE_FLYERS = Object.freeze({ striker: 0.02, gunner: 0.02, shutter: 0.015 });
const PLANET_FLYERS = Object.freeze({ striker: 0.035, gunner: 0.035, shutter: 0.035 });
const bloomCreatures = (flyers) => Object.freeze([['leech', 0.1], ['jelly', 0.07], ['mimic', 0.06], ['needlefin', 0.08], ['barbshell', 0.07, 3], ['veilwing', 0.07, 4], ...Object.entries(FLYERS_FROM).map(([role, from]) => [role, flyers[role], from])]);
const BLOOM_CREATURES = bloomCreatures(SPACE_FLYERS);
const PLANET_CREATURES = bloomCreatures(PLANET_FLYERS);
/** The hosts a fusion is drawn from: the other sides, each building its raiders its own way (see gen/sidekits.js). */
export const FUSION_HOSTS = Object.freeze([...SIDE_IDS, 'rogue']);

/** Bloom space's raider part in sector `s`: skimmers, and fusions of the sector's raider roles at fusionShare. */
const bloomRaiders = (s, fusions) => [['skimmer', 1 - fusions], ...MIXES[Math.min(s, MIXES.length) - 1].map(([role, p]) => [role, p * fusions])];

/**
 * Sector `s`'s role odds in Bloom space (see bloomRaiders), the fusions' share of its raider part `fusions`, the
 * creatures' shares multiplied by `creatures` (see INCURSION_WAVES).
 */
export const bloomMix = (s, fusions = fusionShare(s), creatures = INCURSION_WAVES.unaligned.creatures) =>
  grownMix(bloomRaiders(s, fusions), arrived(BLOOM_CREATURES, s), creatures);

/**
 * Bloom space is crowded with smaller, softer things: its waves weigh this many times a human side's (WAVE_WEIGHT)…
 * …and arrive in uneven clumps, not even waves: each wave's share of the sector's weight swings by up to BLOOM_SWING of
 * itself either way (the sector's total kept), its skimmer shoals are of uneven sizes (SKIMMER_SHOAL), and each group
 * after a wave's first comes on the heels of the one before (`clump`, see world.js CLUMP_GAP) with CLUMP_ODDS.
 */
export const BLOOM_BODIES = 1.3;
export const BLOOM_SWING = 0.4;
export const CLUMP_ODDS = 0.5;
/**
 * How a Bloom incursion is planned for the pilot flying (the incursion design, §4; by side id, else `unaligned`):
 * `bodies`, what BLOOM_BODIES is multiplied by; `fusions`, the fusions' share of the raider part; and `creatures`, what
 * the creatures' shares are multiplied by. The last two are the same at every sector: growing with it as the fields' mix
 * shift does (see mixShift), a mix this full of creatures stepped up past the 8% a sector may (9–12% at sectors 8 and
 * 12), so 1.3, the fields' shift at sector 12, holds from the first incursion on. These are where every band holds under the incursion's ceiling
 * (tests/curve.test.js; tune with tests/tools/incursion.mjs, hence not frozen). The Hegemony's kinetic guns cut the
 * Bloom's flesh fast enough to fall under the gunned floor and the upgrades floor, so their incursions are more fusions,
 * fewer creatures and fewer bodies. Theirs sit between two limits: the gunned floor (0.903 of 0.9, on the Ricochet gun)
 * and the ceiling on attrition (1.791 of 1.8, with the penetration missile).
 */
export const INCURSION_WAVES = {
  unaligned: { bodies: 1, fusions: 0.4, creatures: 1.3 },
  compact: { bodies: 1, fusions: 0.4, creatures: 1.3 },
  hegemony: { bodies: 0.85, fusions: 0.68, creatures: 1.05 },
};
export const INCURSION_EARLY = 1.02; // bodies again before BORDER_FROM, or the Hegemony's step from sector 6 to 7 is 9%
/**
 * What an unaligned pilot's border with the Bloom weighs of another border's: at 1 the Hegemony's read a kill time of
 * 2.01× of 2× at sector 12 (they fly it with no side's refit). Its waves' rounding leaves 0.97 and up as 1.
 */
export const UNALIGNED_BLOOM_BORDER = 0.96;

/**
 * Bloom space's `total` wave sizes in sector `s`, from `rng`: BLOOM_BODIES times a human side's sector's weight in all,
 * times `scale` (the pilot's, see INCURSION_WAVES), split over its waves unevenly, each its own wave's share swung by
 * up to BLOOM_SWING either way (at least 1 each).
 */
function bloomSizes(rng, s, total, scale) {
  const even = Array.from({ length: total }, (_, w) => waveSize(s, w));
  const swung = even.map((n) => n * rng.range(1 - BLOOM_SWING, 1 + BLOOM_SWING));
  const all = scale * BLOOM_BODIES * even.reduce((a, b) => a + b, 0), sum = swung.reduce((a, b) => a + b, 0);
  return swung.map((n) => Math.max(1, Math.round((all * n) / sum)));
}

/**
 * Bloom space's fliers on a surface, with no mix shift (see surfaceMix): its skimmers and creatures. Its fusions stay in
 * space for now: a surface's fliers spawn one role at a time with no host to draw (see world.js directSurface).
 */
const BLOOM_SURFACE = (s) => grownMix([['skimmer', 1]], arrived(PLANET_CREATURES, s), 1);

/** Every creature role a mix may hold: the fields', and Bloom space's skimmers and creatures. */
export const CREATURE_ROLES = new Set(['skimmer', ...[...Object.values(CREATURES), BLOOM_CREATURES].flatMap((list) => list.map(([role]) => role))]);
/**
 * Sector `s`'s role odds on a surface of `biome` in `environment`: its field's, with no mix shift (the shift is the
 * space waves': on a surface the creatures it grows may not come, and their room would go to the heavies), and none
 * of its creatures in a city or over a gas giant, which have nothing alive, nor for a pilot flying for the Bloom (`you`), whose creatures
 * they are, and on the Breaking Shore only what the rogues fly (so there they sum to less than 1; over a gas giant, with no hills to break a heavy ship's sight, darts take their room).
 */
export function surfaceMix(s, environment, biome, territory = null, you = null) {
  if (biome === SHORE) return roleMix(s, 'rogue');
  const mix = (bloomHeld(territory) ? BLOOM_SURFACE(s) : roleMix(s, environment, 1))
    .filter(([role]) => (biome !== 'city' && biome !== GAS && you !== 'bloom') || !CREATURE_ROLES.has(role));
  if (biome !== GAS) return mix;
  const left = 1 - mix.reduce((n, [, p]) => n + p, 0);
  return mix.map(([role, p]) => [role, role === 'dart' ? p + left : p]);
}

/** The most of a role one wave holds; a pick past it becomes a dart pack. */
export const WAVE_CAP = { gunboat: 1, shielder: 1, aegis: 1, tether: 1, pulsedrone: 1, scavenger: 1, buzzsaw: 2, sniper: 2, frigate: 2, mimic: 2, jelly: 2, leech: 3, needlefin: 1, veilwing: 1, barbshell: 2, striker: 1, gunner: 1, shutter: 1, destroyerhegemony: 1, destroyercompact: 1 };
/** The escorts: one drawn as a wave's first group goes behind the next, so it spawns with a ship to screen. */
const ESCORTS = new Set(['pulsedrone']);

/**
 * What a role counts for toward a wave's size (1 unless listed). A needlefin group is a whole shoal; a Tether's
 * toughness takes the place of other ships in its wave, so the sector's work stays what it was. So do the Bloom's
 * flyers'. By its work for a first gun over a unit's in Bloom space a striker is 3 to 4, a gunner 4 to 5 and a shutter, its plates
 * shut, 10 to 12; the first two weigh a little more, or an unaligned pilot's kill time goes over its band. A navy's destroyer's
 * is what leaves the wave it comes in (see destroyerwaves.js).
 */
export const WAVE_WEIGHT = Object.freeze({ gunboat: 2, aegis: 2, tether: 4, needlefin: 3, striker: 5, gunner: 6, shutter: 11, destroyerhegemony: 10, destroyercompact: 10 });

export function pickRole(rng, mix) {
  let x = rng.next();
  for (const [role, p] of mix) {
    x -= p;
    if (x < 0) return role;
  }
  return mix[mix.length - 1][0];
}

/** An elite wave is this share of the wave it replaces (see twists.js). */
export const ELITE_SHARE = 0.6;
/** From this sector a space wave may hold one lone elite… */
export const ELITE_FROM = 4;
/** …with these odds: 15% at sector 4, 15% more each sector after, up to 60% from sector 7. */
export const eliteOdds = (s) => (s < ELITE_FROM ? 0 : Math.min(60, 15 * (s - ELITE_FROM + 1)) / 100);

/**
 * `groups` with one of its kit-role groups (not the ace, nor one already led by an elite) given a lone elite, drawn
 * from `rng`: the group's `lead`, the first of it to spawn, is the elite, so a dart pack still arrives together.
 * Unchanged when it has none.
 */
function withLoneElite(rng, groups) {
  const kin = groups.filter((g) => Object.hasOwn(KITS, g.role) && !g.ace && !g.lead);
  if (kin.length === 0) return groups;
  const pick = rng.pick(kin);
  return groups.map((g) => (g === pick ? { ...g, lead: true } : g));
}

/** A border's raider groups fly for its second side this share of the time, its holder's the rest. */
export const BORDER_SHARE = 0.3;

/**
 * The rider (the creature expansion, §2) comes with the Bloom's raiders from RIDER_FROM, a sector after its borders
 * open (BORDER_FROM: the skimmers and fusions are met first): a wave holding a Bloom raider group (see bloomRaider)
 * brings one with RIDER_ODDS, about one a border sector, an event more than a constant (see planWaves).
 */
export const RIDER_FROM = BORDER_FROM + 1;
export const RIDER_ODDS = 0.25;

/** A group the Bloom fields as a raider (see planWaves): a skimmer shoal or a fusion. */
const bloomRaider = (g) => g.side === 'bloom' && (g.role === 'skimmer' || g.host !== undefined);
/** From this sector a sector may hold a rogue raid… */
export const RAID_FROM = 2;
/** …with these odds: this many raiders (by WAVE_WEIGHT) jumping in at the end of its middle wave. */
export const RAID_ODDS = 0.25;
/** …or in open space, the rogues' own haunt, these. */
export const OPEN_RAID_ODDS = 0.6;
export const RAID_SIZE = 4;
/**
 * A Reaver (the rogues' own frigate, see ai.js) is an event of the late sectors: from REAVER_FROM it joins a sector's
 * rogue raid with REAVER_ODDS (REAVER_OPEN_ODDS in open space, the rogues' haunt): a Reaver's raid is the Reaver and
 * its escorts in place of the RAID_SIZE plain rogues, so a raid weighs about the same either way.
 */
export const REAVER_FROM = 8;
export const REAVER_ODDS = 0.25;
export const REAVER_OPEN_ODDS = 0.5;
/**
 * The rogues' cruiser (see roguecruiser.js; its design, §7) comes with a raid too: from SHEATH_FROM three raids in five have it, in open space, where half are a
 * Reaver's, the other half: 33 of 100 runs that get to sector 12 meet it (tests/tools/cruiserruns.mjs). The raid is then SHEATH_RAID ships beside it. It jumps in with them, or is there from the start, dark on the edge (`sheath` on the raid's first group).
 */
export const SHEATH_FROM = 7;
export const SHEATH_ODDS = 3 / 5;
export const SHEATH_OPEN_ODDS = 1 / 2;
export const SHEATH_RAID = 1;

/** A bounty's ace is the first of these the sector's mix holds: the toughest raider about. */
export const ACE_ROLES = Object.freeze(['gunboat', 'frigate', 'sniper', 'strafer']);

/**
 * One wave of `size` from `mix`: a dart pack of up to three, a skimmer shoal of SKIMMER_SHOAL (its size drawn, so
 * uneven), or one of any other role. A role past its cap (WAVE_CAP), or heavier than what is left (by WAVE_WEIGHT), becomes
 * the `filler`'s pack: a dart pack, or in Bloom space a skimmer shoal. An escort (ESCORTS) drawn first goes second.
 */
export function planWave(rng, mix, size, filler = 'dart', shoalRng = rng) {
  const groups = [];
  const flown = {};
  for (let left = size; left > 0;) {
    let role = pickRole(rng, mix);
    const weight = WAVE_WEIGHT[role] ?? 1;
    if ((flown[role] ?? 0) >= (WAVE_CAP[role] ?? Infinity) || weight > left) role = filler;
    const count = role === 'dart' ? Math.min(DART_PACK, left) : role === 'skimmer' ? Math.min(shoalRng.int(...SKIMMER_SHOAL), left) : 1;
    flown[role] = (flown[role] ?? 0) + count;
    groups.push({ role, count });
    left -= count * (WAVE_WEIGHT[role] ?? 1);
  }
  if (groups.length > 1 && ESCORTS.has(groups[0].role)) [groups[0], groups[1]] = [groups[1], groups[0]];
  return groups;
}

/**
 * One more group from `mix` for a wave already holding `groups` (a relay's call): a dart pack of DART_PACK, or one of
 * any other role, a role at its WAVE_CAP in the wave becoming the dart pack.
 */
export function extraGroup(rng, mix, groups) {
  let role = pickRole(rng, mix);
  const flown = groups.reduce((n, g) => n + (g.role === role ? g.count : 0), 0);
  if (flown >= (WAVE_CAP[role] ?? Infinity)) role = 'dart';
  return { role, count: role === 'dart' ? DART_PACK : 1 };
}

/**
 * A Bloom pilot's navies' border's waves are this much larger (about one more ship a wave): at PR 4a's size its
 * gunned floor sat at 0.901× (floor 0.9×), the easiest kind a Bloom pilot meets, so no ability could be worth more
 * than 0.1% there. The creature expansion's PR 4b's ruling, a number left to the builder (see that spec's Built).
 */
export const BLOOM_BORDER_WEIGHT = 1.05;

/**
 * A boss-less ordinary sector's last wave is this many times its size, and led by an elite (see planWaves `finale`):
 * the boss odds design's §2 starts it at 1.3 and steps it down by 0.05 to a floor of 1.15 until every band holds.
 */
export const FINALE_SCALE = 1.25;
/**
 * The wave the Crescent leads is this share of its size (in place of FINALE_SCALE, and of its lead): the ship's winches, its
 * spitters, its thorns and what it wakes are the rest of it, so that a boss-less incursion weighs what the bands allow.
 */
export const CRESCENT_WAVE = 0.65;
/** …less the room of a gunner and a striker, over the skimmers they fly in place of, from the sector its packs end in one or the other (crescentbrood.js). */
export const crescentPays = (s) => (s >= FLYERS_FROM.gunner ? WAVE_WEIGHT.gunner + WAVE_WEIGHT.striker - 2 : 0);
/** …and the wave a navy's cruiser leads (see cruiserwave.js), by its design. */
export const CRUISER_WAVE = Object.freeze({ crescent: CRESCENT_WAVE, vigil: 0.8, bombard: 0.9 });
/**
 * What each kill in a boss-less sector's final wave pays, as a share of its points: a normal wave's worth, so the ships
 * the final wave adds (FINALE_SCALE's extra) earn nothing more, and its lead pays as a plain ship (see world.js
 * pointsOf). The owner's choice of 2026-12-07, "Pay less for extra ships": so a boss sector pays more than a boss-less
 * one from sector 2 (the boss odds design, Built). The wave is planned whole, so every ship in it pays this share.
 */
export const FINALE_PAY = 1 / FINALE_SCALE;

/**
 * Every wave of sector `s` (in `environment`; a planet sector's `spaceWaves` before its descent, see waveCount) as its groups in spawn order: a dart pack
 * of up to three, or one of any other role. A role past its WAVE_CAP, or heavier than what is left of the wave,
 * becomes a dart pack. The sector's `twist` changes it: an elite wave is the last one, ELITE_SHARE of its size with
 * every group `elite`; a bounty's ace (`ace`, one of ACE_ROLES) joins the middle wave. With `eliteRng` (its own
 * fork, so the waves' rosters do not shift), from ELITE_FROM each other wave holds a lone elite with eliteOdds(s): one
 * group's `lead`; past CURVE_TOP a wave that holds one holds a second with the `shift`'s odds, drawn just after it.
 * With `kitRng` (its own fork too) each elite group, a lead and the ace carry a `kit` from the roster (see kits.js),
 * where the role has one, each from a fork of its own by its place (wave and group), so one group's kit never shifts
 * another's: a lone elite drawn or not leaves the twist wave's and the ace's kits as they were. `shift` is the
 * sector's mix shift (see mixShift).
 *
 * With a `territory` (who holds the sector, see territory.js) each group flies for a `side`: a creature the Bloom's,
 * the ace a rogue, a side-unique role its own side's (see sides.js ownSide: the role mix holds it only as far as its
 * side flies the waves, see waveSides), any other the holder's (its first side), or on a border its second side's
 * with BORDER_SHARE, drawn group by group from `sideRng`. A squadron's waves (its `mix`, see sectormix.js waveScale)
 * are larger (more so for each of the `veterans` of your squadron flying in it), and `weight` scales every wave's size
 * again (an escort's attacks, see escort.js). With `raidRng`,
 * from RAID_FROM a sector has a rogue raid with RAID_ODDS (OPEN_RAID_ODDS in open space): RAID_SIZE of plain rogue
 * raiders from the sector's raider mix (no creatures), each group marked `raid`, after the rest of its middle wave;
 * with `reaverRng` too, from REAVER_FROM a raid may be a Reaver's (see REAVER_ODDS). From RIDER_FROM a wave holding a
 * Bloom raider group brings a rider with RIDER_ODDS (from a fork of `sideRng`). No stream shifts the waves' rosters.
 * With `cruiserRng`, from SHEATH_FROM a raid may have the rogues' cruiser with it (see SHEATH_ODDS): fewer ships, the first group marked `sheath`, 'raid' or 'edge'.
 * Flying for the Bloom (`you`, the pilot's side), the field's creatures are yours: the holder's waves bring none, their
 * groups planned and left out, so no draw shifts and their room is not filled; in the navies' border their room is
 * the navies' instead (the mix planned with none, so their raiders fill it). PR 4a's ruling (the creature expansion,
 * §5): as allies the creatures made its sectors about half an unaligned pilot's, their room filled with raiders about
 * 1.5 times it; left out, every kind but the border came to about an unaligned pilot's, and the border, its navies
 * fighting each other, to 0.7 (under the gun tracks' floor) until the navies filled it. PR 4b's: that border's waves
 * are BLOOM_BORDER_WEIGHT larger, so its gunned floor leaves the Bloom's abilities room.
 *
 * A boss-less ordinary sector (`finale`, the boss odds design §2) ends on a bigger final wave: its last wave is
 * FINALE_SCALE times its size (after the squadron's and an escort's weights; in Bloom space, its swung size), and led
 * by an elite from sector 1: one is added (withLoneElite, on a fork of its own: `eliteRng`'s, else the waves' own)
 * where the odds brought none, before the kits are drawn, so it carries one; that lead's group is marked `finale: true`
 * (it pays as a plain ship, see FINALE_PAY). With the elite twist the final wave is the elite wave, ELITE_SHARE of its
 * finale's size, every group elite and no lead. Without `finale` a plan is as ever. With `cruiser`, a design, that cruiser leads that
 * wave (see crescent.js, cruiserwave.js) in place of the elite, and it is CRUISER_WAVE its size. With `destroyers` (`{ from }`, the
 * first wave one may come in), a sector of a navy's may have that navy's destroyer in a wave before its last, or two (see
 * destroyerwaves.js): never your own side's, the Bloom's or in the rogues' space.
 */
export function planWaves(rng, s, environment = null, {
  spaceWaves = null, twist = null, eliteRng = null, kitRng = null, shift = mixShift(s), territory = null, mix = null, sideRng = null, raidRng = null,
  reaverRng = null, cruiserRng = null, weight = 1, veterans = 0, you, finale = false, cruiser = null, destroyers = null,
} = {}) {
  const bloom = bloomHeld(territory);
  const refill = you === 'bloom' && territory?.kind === 'border'; // a Bloom pilot's border: the creatures' room the navies', and fuller (see below)
  const sized = bloom ? INCURSION_WAVES[you ?? 'unaligned'] ?? { bodies: 1, fusions: fusionShare(s), creatures: INCURSION_WAVES.unaligned.creatures } : null; // the fallback a Bloom pilot's: the route sends none there
  const roles = bloom ? bloomMix(s, sized.fusions, sized.creatures) : roleMix(s, refill ? null : environment, shift.creatures, waveSides(territory));
  const total = waveCount(s, { spaceWaves });
  const waves = [];
  const eliteWave = twist === 'elite' ? total - 1 : -1; // the elite twist's wave, all elites
  // null is an unaligned pilot; an objective's attacks are planned for no one (undefined: see escort.js and the like).
  const lone = you === null && territory?.kind === 'border' && bloomIn(territory);
  const scale = weight * waveScale(mix, veterans, territory?.sides?.[0]) * (refill ? BLOOM_BORDER_WEIGHT : 1) * (lone ? UNALIGNED_BLOOM_BORDER : 1);
  // Bloom space's own draws (its sizes, its shoals, its clumps) are each on a fork of their own.
  const grow = (w) => (w < total - 1 ? 1 : cruiser ? CRUISER_WAVE[cruiser] : finale ? FINALE_SCALE : 1); // the final wave's (see `finale`, `cruiser`)
  const sizes = bloom
    ? bloomSizes(rng.fork('bloom sizes'), s, total, sized.bodies * (s < BORDER_FROM ? INCURSION_EARLY : 1)).map((n, w) => (grow(w) === 1 ? n : Math.max(1, Math.round(grow(w) * n) - (cruiser === 'crescent' ? crescentPays(s) : 0))))
    : Array.from({ length: total }, (_, w) => Math.round(grow(w) * scale * (environment === 'rogue' ? ROGUE_WEIGHT : 1) * waveSize(s, w)));
  const shoals = rng.fork('shoals'), clumps = rng.fork('clumps');
  for (let w = 0; w < total; w++) {
    const elite = w === eliteWave;
    const groups = planWave(rng, roles, elite ? Math.round(ELITE_SHARE * sizes[w]) : sizes[w], bloom ? 'skimmer' : 'dart', shoals);
    const clumped = bloom ? groups.map((g, i) => (i > 0 && clumps.chance(CLUMP_ODDS) ? { ...g, clump: true } : g)) : groups;
    waves.push(elite ? clumped.map((g) => ({ ...g, elite: true })) : clumped);
  }
  if (twist === 'bounty' && total > 0) {
    const role = ACE_ROLES.find((r) => roles.some(([m, p]) => m === r && p > 0));
    waves[Math.floor(total / 2)].push({ role, count: 1, ace: true });
  }
  if (eliteRng && s >= ELITE_FROM) {
    for (let w = 0; w < total; w++) {
      if (!eliteRng.chance(eliteOdds(s)) || w === eliteWave) continue;
      waves[w] = withLoneElite(eliteRng, waves[w]);
      if (shift.secondElite > 0 && eliteRng.chance(shift.secondElite)) waves[w] = withLoneElite(eliteRng, waves[w]);
    }
  }
  if (cruiser) waves[total - 1] = waves[total - 1].map(({ lead, ...g }) => g); // it leads
  if (finale && !cruiser && eliteWave < 0 && !waves[total - 1].some((g) => g.lead)) { // the final wave's lead, marked as the finale's (it pays as a plain ship: see FINALE_PAY)
    waves[total - 1] = withLoneElite((eliteRng ?? rng).fork('finale'), waves[total - 1]).map((g) => (g.lead ? { ...g, finale: true } : g));
  }
  if (kitRng) {
    waves.forEach((groups, w) => groups.forEach((g, i) => {
      const kit = g.elite || g.ace || g.lead ? planKit(kitRng.fork(`${w} ${i}`), g.role, g.ace ? aceKitAt(s) : null, gunsAtSector(s)) : null; // a lead's kit is its alone; the new guns and an ace's items by sector
      if (kit) g.kit = kit;
    }));
  }
  if (environment === 'rogue' && total > 1 && rng.fork('watch').chance(watchOdds(s))) { // last, so none of it leads or carries a kit
    waves[Math.floor(total / 2) - 1].unshift(...Array.from({ length: ROGUE_WATCH.guns }, (_, i) => ({ role: 'gunboat', count: 1, watch: true, ...(i > 0 && i % 2 === 0 && { clump: true }) })));
  }
  if (territory) {
    const [holder, other = holder] = territory.sides;
    const fusions = sideRng.fork('fusions'); // which of the Bloom's raider groups are fusions, and their hosts
    for (const g of waves.flat()) {
      const creature = CREATURE_ROLES.has(g.role);
      g.side = creature ? 'bloom' : g.ace ? 'rogue' : ownSide(g.role) ?? (territory.kind === 'border' && sideRng.chance(BORDER_SHARE) ? other : holder);
      if (g.side !== 'bloom' || creature) continue;
      // The Bloom fields a raider role as a fusion. In a border its raider groups are its own, as Bloom space's are (see
      // bloomRaiders): a skimmer shoal (SKIMMER_SHOAL) but at fusionShare; an elite or a lead (its kit its host's) stays.
      if (!bloom && !g.elite && !g.lead && !fusions.chance(fusionShare(s))) Object.assign(g, { role: 'skimmer', count: fusions.int(...SKIMMER_SHOAL) });
      else g.host = fusions.pick(FUSION_HOSTS);
    }
    // From RIDER_FROM a wave the Bloom fields raiders in (a skimmer shoal or a fusion) brings a rider with RIDER_ODDS.
    if (s >= RIDER_FROM) {
      const riders = sideRng.fork('riders');
      for (const groups of waves) if (groups.some(bloomRaider) && riders.chance(RIDER_ODDS)) groups.push({ role: 'rider', count: 1, side: 'bloom' });
    }
  }
  if (you === 'bloom' && !refill) for (const [w, groups] of waves.entries()) waves[w] = groups.filter((g) => !CREATURE_ROLES.has(g.role)); // a Bloom pilot's creatures
  const open = territory?.kind === 'open' || rogueHeld(territory);
  if (raidRng && total > 0 && s >= RAID_FROM && raidRng.chance(open ? OPEN_RAID_ODDS : RAID_ODDS)) {
    const reavers = reaverRng && s >= REAVER_FROM ? (open ? REAVER_OPEN_ODDS : REAVER_ODDS) : 0;
    const reaver = reavers > 0 && reaverRng.chance(reavers);
    const sheath = !reaver && cruiserRng && s >= SHEATH_FROM && cruiserRng.chance((open ? SHEATH_OPEN_ODDS : SHEATH_ODDS) / (1 - reavers)) // (of all raids, so more often of those with no Reaver)
      ? (cruiserRng.chance(0.5) ? 'raid' : 'edge') : null;
    const raid = reaver ? [{ role: 'reaver', count: 1 }] : planWave(raidRng, roleMix(s, environment === 'rogue' ? environment : null), sheath ? SHEATH_RAID : RAID_SIZE);
    waves[Math.floor(total / 2)].push(...raid.map((g, i) => ({ ...g, side: 'rogue', raid: true, ...(sheath && i === 0 && { sheath }) })));
  }
  return destroyers && territory ? withDestroyers(rng.fork('destroyers'), s, waves, { sides: territory.sides.filter((side) => side !== you), weights: WAVE_WEIGHT, ...destroyers }) : waves; // last
}

/**
 * A new run from `seed`: sector 1 in one of the OPENING environments, against a boss drawn from sector 1's pool,
 * carrying `consumables` (`[{ id, count }]`, see progress.js launchCarry) with the first selected (its sim moves that
 * to the first kind with one left, see consumables.js cleanPick), in the ship `ship` (its id), for the side `side`
 * (fixed for the run; null for none), with `loadouts` (`{ [ship]: loadout }`, the saved ones), of which the run takes
 * its own copy: from launch the run's ship and loadouts are its own, changed aboard your capital (see landing.js) and
 * never written back. The war's front line is at `line` (from the side's view, see campaign.js lineFor; null when it
 * is not at war), fixed for the run too: its cards' mixes are drawn from it, and the line moves only when the run banks.
 * `cast` is the rival pilots it may meet (campaign.js castFor; none when not at war), and what it meets of them is
 * kept (`war.met`, see foldMet) for the bank to settle. `squadron` is your side's pilots who fly with it (squadron.js
 * squadronFor; none when not at war), fixed at launch; what becomes of them in its sectors is kept in `war.met` too.
 * `hires` is who else of your side's roster may be hired for a sector from your capital's bay (squadron.js hiresFor).
 * `capital` is your side's capital as it was left (capitalstate.js shipIn): the run holds its state from here (`home`).
 * `heard` is what you have heard on the radio in the runs before (progress.js `heard`): what is said in this one is added as
 * it banks. `past` is what the radio takes of the war's memory (warpast.js pastFor). `sheath` is what the rogues' cruiser remembers (roguecruiserback.js). `foes` is what it knows of the navies' ships it may fight (capitalstate.js foesOf). `voyage` is the story as you have it (voyage.js voyageFor). `base` is your base as saved (base.js), the run's own from launch as `home` is; with none nobody comes for it. What it took is recorded, so the stock is settled only when the run banks (see endRun).
 */
export function createRun(seed, consumables = NONE, ship = 'wayfarer', side = null, loadouts = {}, line = null, cast = NONE, squadron = NONE, heard = '', past = null, brood = null, hires = NONE, capital = AS_BUILT, voyage = null, base = null, foes = null, sheath = FRESH) {
  const rng = createRng(hashSeed(seed, 'opening'));
  const opening = rng.pick(OPENING);
  const run = {
    seed, sector: 1, curveLag: 0, environment: null, score: 0, kills: 0, sectorsCleared: 0, chips: 0, hull: null, slot: 0,
    over: false,
    given: ship === GIVEN_SHIP, // the Starwake has flown in it, so its score is for a best of its own (see endRun)
    brood, // a Bloom pilot's creatures and their places, `{ members, slots }` (see brood.js), or null
    rack: ship === 'grafter' ? NONE : null, // the guns a Grafter has stolen this run, as it wears them (see rack.js), or null while none has flown
    plates: null,  // what the Bastion bolted on the ship flown, as it wears it (see boltarmour.js), or null
    seeds: NONE, // the kinds of the seed pods collected, hatched as the run banks
    squadronsCleared: 0, // squadron sectors cleared (see sectormix.js), each a point of standing more
    incursionStanding: 0, // the standing its cleared Bloom incursions have earned at ×1, which INCURSION_PAY adds to
    objectivesWon: 0, // objective sectors won and cleared (see objectives.js), each a point of standing more
    defeated: {}, // what the player has destroyed in the sectors behind (see encounters.js)
    elites: {},   // of those, the kitted ships, by role
    sideDefeats: {}, // of those, the shared types' by side (see encounters.js)
    planet: false, // this sector centres on a planet
    spaceWaves: null, // a planet sector's space waves before its descent (its card's flow; 0: straight down), else null
    leg: 'space',  // the part of a planet sector being flown: space (to the descent), surface, orbit (the boss)
    carry: null,   // what crosses from one leg to the next (see foldLeg)
    sectorSeed: seedFor(opening, hashSeed(seed, 'sector', 1)), // the seed every leg of this sector is built from
    boss: drawBoss(rng, bossPool(1)), // the boss this sector was planned with (null: none, it ends on a final wave): sector 1 always has one
    bossless: 0,   // the boss-less ordinary sectors flown in a row (see BOSSLESS_MAX)
    route: [],     // the card chosen at each warp so far
    lastPlanet: 0, // the last planet sector flown (0: none)
    twist: null,   // this sector's twist (see twists.js); sector 1 has none
    capital: null, // this sector's capital raid: its capital ship's design (see capitalraid.js), or null
    capitalRaids: 0, // the navies' capital raids flown, which CAPITAL_RAIDS_MOST holds (a Hive-ark's is none of them)
    mix: SOLO,     // this sector's mix (see sectormix.js): sector 1 is solo
    battle: null,  // this sector's fleet battle (see battle.js): `{ rival }`, the side whose capital yours fights, or null
    lastBattle: 0, // the last sector whose route offered a fleet battle (0: none), which the next is due by (see battleroute.js)
    snared: false, // this sector was reached through a jump trap (see snared), which pays as an ambush does
    rogue: false,    // this sector is the rogues' space, over their shore where it goes down to a planet
    rogueOffered: false, // a route has offered it, which none does twice in a run (see offerRogues)
    deadShip: false, // a dead ship is adrift in this sector (see deadShipAt)
    sheath, // what the rogues' cruiser remembers of you (see roguecruiserback.js)
    sheathFrom: 0, // …and the sector from which it may come (see planWaves): once a run, and again two sectors after one it got away in
    afterEvent: false, // the sector before drew a space event, so this one has none (see spaceevents.js)
    lastTrap: 0,   // the last sector with a jump trap (0: none), which the next waits on
    lastDuel: 0,   // the last squadron duel flown (its sector's number; 0: none), which the next waits on (see duel.js duelDue)
    battlesWon: {}, // fleet battles won and cleared, by the rival side beaten (see battlesWon)
    territory: drawTerritory(createRng(hashSeed(seed, 'territory', 1)), side, 1, SOLO), // who holds this sector (see territory.js)
    arena: ARENA_RADIUS, // this sector's arena radius (see planSector): a fleet battle's is larger
    sectorScore: 0, // the score when this sector began, so its twist's reward counts the whole sector
    twistCredits: 0, // credits twists have paid: rewards of cleared sectors, and bounties
    rescueCredits: 0, // credits saved freighters have paid (see distress.js)
    consumables: copyCarry(consumables), // carried now, `[{ id, count }]`, a kind run out at 0
    pick: 0,       // the selected one, an index into `consumables`
    took: Object.fromEntries(consumables.map(({ id, count }) => [id, count])), // what the run took from the stock at launch
    stowed: {},    // consumables collected with no room in the carry, `{ [id]: count }`, for the stock when the run banks
    spent: 0,      // credits paid in the warp shop, taken from what the run earns when it banks (see runCredits)
    base,          // your base as this run has it (see visit.js baseOf), or null for as it is saved
    wrath: null,   // the navy that will come for your base, `{ by, at }`, the first sector it may come at (see baseattack.js), or null…
    due: null,     // …and the sector it does come at, drawn one ahead (see atWarp), or null
    yardMended: null, // what its yard mended as the last sector was cleared, `{ at, thing }`, or null
    warped: false, // this sector is left through its gate, and what it leads to is known (see atWarp)
    attack: null,  // the attack on your base offered at this warp: its card (see baseattack.js attackCard), or null
    both: null,    // …and the record of one fought on its ground and over it, from one crossing to the next (see baseboth.js), or null
    front: null,   // the battle on its planet's ground (its card's `front`), or null
    fronts: NO_FRONTS, // …and how many the run has won and lost
    fight: null,   // the attack on your base this sector is (its card's `fight`), till it is settled
    held: null,    // how the last attack on it ended, `{ by, fell, broken }`, told in this sector, or null
    attacksHeld: 0, // attacks on your base beaten, each a point of mastery and two of standing more than the clear
    portPay: 0,    // what its trade port has paid for the sectors cleared behind
    baseSpent: 0,  // credits paid there, less what was salvaged there: below 0 when that came to more
    ship,          // the ship flown now (a change of ship aboard changes it), which each sector's mastery goes to
    side,          // the side it was launched for, which its standing goes to (see endRun), or null
    loadouts: structuredClone(loadouts), // the run's own loadout of each ship, as saved at launch
    mastery: {},   // `{ [ship]: points }`: what the sectors behind have credited, each to the ship flying as it ended
    home: side ? launchHome(capital) : null, // your side's capital as this run has it (see capitalstate.js homeAfter); the Bloom's fights no battle: only a run that ends beside it breaks it
    foes, // the navies' ships it may fight, as it knows them (capitalstate.js foesOf), or null
    war: { line, ...NO_TALLY, pilots: cast, squadron, hires, met: {}, forced: false, ...(past ? { past } : {}) }, // the front line at launch, what the sectors behind did to it (see campaign.js), the rival pilots it may meet, your squadron, what became of both, and whether its forced rival flight has flown (see seating.js), and what the radio takes of the war's memory (warpast.js pastFor)
    radio: { heard, said: '', turns: {} }, // what you had heard on the radio at launch, what you have heard since, and how often each mate has spoken (see radio.js createRadio)
    voyage: launchVoyage(voyage), // the story as this run has it (see voyage.js), or null
  };
  return entering(beginsAt(voyage) > 1 ? skipTo(run, beginsAt(voyage)) : run);
}

/**
 * `run`, just made, at sector `at` with the ones before it `skipped`: nothing in them flown, cleared or paid. It has come by the
 * cards an ordinary run would have been dealt, each taken by a draw of its own, so what it begins in and what it is dealt after have an ordinary run's odds.
 */
function skipTo(run, at) {
  const ways = createRng(hashSeed(run.seed, 'berth'));
  let on = { ...run, skipped: at - 1 };
  while (on.sector < at) {
    const card = ways.pick(routeCards(on));
    on = { ...on, ...sectorOf(on, card), environment: environmentOf(on.sectorSeed), deadShip: deadShipAt(on, card) };
  }
  return on;
}

/** What `card` makes of `run`'s next sector, and what its route keeps count of. */
const sectorOf = (run, card) => ({
  planet: card.planet,
  spaceWaves: card.spaceWaves ?? null,
  boss: card.boss,
  bossless: bosslessAfter(run, card),
  twist: card.twist,
  mix: card.mix,
  territory: card.territory,
  rogue: rogueHeld(card.territory),
  rogueOffered: Boolean(run.rogueOffered || card.rogueOffered),
  capital: card.capital,
  capitalRaids: run.capitalRaids + (card.capital && card.capital !== RAIDED.bloom ? 1 : 0),
  battle: card.battle ?? null,
  front: card.front ?? null, // the battle on its planet's ground (see fronts.js)
  arena: card.battle ? BATTLE_ARENA_RADIUS : ARENA_RADIUS, // a battle's arena is larger (see gen/scene.js)
  lastBattle: card.battleOffered ? run.sector + 1 : run.lastBattle,
  lastDuel: card.mix?.duel ? run.sector + 1 : run.lastDuel ?? 0,
  route: [...run.route, card.index],
  lastPlanet: routePlanet(run) ? run.sector : run.lastPlanet,
  sector: run.sector + 1,
  curveLag: (run.curveLag ?? 0) + (run.battle ? 1 : 0), // a battle holds the curve (see curveAfter)
  sectorSeed: card.sectorSeed,
});

/**
 * The run's sector's place on the difficulty curve: its sector number less `run.curveLag`, the fleet battles flown
 * before it, since the curve does not advance over a battle (the fleet battles design, "Built: the curve over a
 * battle"). What a sector is built from follows it (its waves, scaling, boss pool and the like: see sectorOptions);
 * what a player counts by follows the route's `run.sector` (the number shown, the route's draws, pay, the war). A run
 * made before the lag was kept has none.
 */
export const curveOf = (run) => run.sector - (run.curveLag ?? 0);

/** The curve place of the sector after the run's: a sector up, or the same after a fleet battle (it flies no waves and no boss). */
export const curveAfter = (run) => curveOf(run) + (run.battle ? 0 : 1);

/** What a run banks across a sector's legs besides its score (that is `sectorScore`): see foldLeg. */
const BANKED = ['kills', 'defeated', 'elites', 'sideDefeats', 'chips', 'stowed', 'twistCredits', 'rescueCredits', 'hull', 'slot', 'consumables', 'pick', 'war', 'brood', 'seeds', 'rack', 'plates', 'voyage'];

/** `run` as it enters its sector, with `entry`: what it had banked then (BANKED), for restartSector. */
const entering = (run) => ({ ...run, entry: Object.fromEntries(BANKED.map((k) => [k, run[k]])) });

/** Whether `run`'s sector is an attack on your base and you are on its ground (one fought in both places: its record is `both`, see baseboth.js), and not in space over it. */
export const onBase = (run) => (run.both ? run.leg === 'surface' : Boolean(run.fight) && !inSpace(run.fight));
/**
 * The run back at the start of its sector, on its space leg, with `changes` (a twist, a seed: debug): what its legs
 * since banked (see foldLeg) is dropped, so a sector flown again counts once. It is rogue space where its territory is.
 */
export const restartSector = (run, changes = {}) => ({ ...run, ...run.entry, score: run.sectorScore, leg: onBase({ ...run, both: null }) ? 'surface' : 'space', both: null, carry: null, rogue: rogueHeld(changes.territory ?? run.territory), snared: false, deadShip: false, ...changes });

/** A jump trap (the jump trap design) comes only from this sector… */
export const TRAP_FROM = 4;
/** …to one jump in two that allows it (drawn on its own stream)… */
export const TRAP_ODDS = 0.5;
/** …and never within this many sectors of the last one. */
export const TRAP_GAP = 4;

/**
 * Whether the jump to `card` (one of routeCards(run)) is pulled out of hyperspace by a Snare (see snare.js): from
 * TRAP_FROM, TRAP_GAP sectors or more after the last, into a solo sector with a space leg that neither the Bloom nor the rogues hold and that
 * is no ambush already, and never just after or into a raid, fleet battle or duel; then TRAP_ODDS by the run's own seed.
 */
export function snared(run, card) {
  const k = run.sector + 1;
  if (k < TRAP_FROM || (run.lastTrap && k - run.lastTrap < TRAP_GAP)) return false;
  if (run.capital || run.battle || run.mix?.duel) return false;
  if (card.mix?.kind !== SOLO.kind || card.capital || card.battle || card.planet || card.twist === 'ambush' || bloomHeld(card.territory) || rogueHeld(card.territory)) return false;
  return createRng(hashSeed(run.seed, 'trap', k)).chance(TRAP_ODDS);
}

/**
 * Whether the sector `card` (one of routeCards(run)) names has a dead ship adrift in it (see deadship.js): from
 * DEAD_SHIP_FROM, an ordinary solo sector with no boss and no planet, that no Bloom holds; then by its odds, on the run's
 * own seed. Snared on the way there, you find it once you are out.
 */
export function deadShipAt(run, card) {
  const k = run.sector + 1;
  if (k < DEAD_SHIP_FROM || !isOrdinary(card) || card.mix?.kind !== SOLO.kind || card.boss || card.planet || bloomHeld(card.territory)) return false;
  const odds = run.side === 'bloom' ? ODDS.bloom : run.side ? ODDS.navy : ODDS.none;
  return createRng(hashSeed(run.seed, 'dead ship', k)).chance(odds * (environmentOf(card.sectorSeed) === 'wrecks' ? FIELD_TIMES : 1));
}

/**
 * What the twist of the run's sector pays as the sector in `sim` ends: the bounties paid (the ace's if it fell, and
 * every rogue's, see sides.js ROGUE_BOUNTY), and if the sector was cleared its reward on the sector's credits (its score ÷ 10, rounded down, and its clear payment).
 */
const twistPaid = (run, sim) => {
  const credits = Math.floor((sim.score - run.sectorScore) / 10) + SECTOR_CREDITS;
  // Snared on the way adds what an ambush does (the jump trap design).
  return sim.bounty + (sim.cleared ? twistReward(run.twist, credits) + (run.snared ? twistReward('ambush', credits) : 0) : 0);
};

/**
 * The run as `sim`'s sector is left through its gate, before the next is chosen (the home-planet design's §4): the fight over your
 * base settled, its port paid and its yard a sector on (see sectorLeft), who comes for it for what was done here, the attack offered now, if one comes for the next sector (`attack`, a card beside routeCards'), and whether one comes a sector on (`due`).
 * The same however often it is asked: once `warped`, nothing you do at your base on a visit changes what comes.
 */
export function atWarp(run, sim) {
  if (run.warped) return run;
  const now = sectorLeft(run, sim), k = run.sector + 1;
  const line = run.war.line ?? 0, comes = run.due === k && worthTaking(now.base), wrath = run.wrath ?? wrathFor(run, sim);
  const next = !comes && comesNext({ seed: run.seed, k: k + 1, wrath, quiet: sectorOn(now).base?.quiet, line });
  return { ...now, warped: true, wrath, due: next ? k + 1 : null, attack: comes ? attackCard({ seed: run.seed, k, curve: curveAfter(run), by: wrath.by, line, last: now.base.last }) : null };
}

/** How the skipped attack ended, to tell as `run` arrives in `sim`, or null: a jump trap on the way has its own words, and it is told out of it. */
export const heldToTell = (run, sim) => (sim.snare ? null : run.held);

/** The attack offered beside `cards`, the route's, for `run` at its warp, or null: choosing it leaves what counts as offered (a battle, rogue space) as they do. */
export const attackBeside = (run, cards) => run.attack && { ...run.attack, battleOffered: cards[0].battleOffered, ...(cards[0].rogueOffered && { rogueOffered: true }) };

/** The run with the fight over your base settled as it stands in `sim`. */
function baseSettled(run, sim) {
  if (!run.fight) return run;
  const { base, ...held } = sim.baseFight.settle();
  return { ...run, fight: null, base: sim.baseFight.over === 'won' ? { ...base, feast: FEAST } : base, held };
}

/**
 * The run with `sim`'s sector behind it, once a sector, in this order: the fight over your base settled, your trade port paid for a sector cleared by what still
 * stands of it, the yard a sector on. What you do to the port after that, on a visit or at the yard, pays from the next.
 */
const sectorLeft = (run, sim) => yardWorked(portPaid(baseSettled(run, sim), sim), sim);

/** The run with what its base's port pays, for a sector that was cleared. */
const portPaid = (run, sim) => (run.base && sim.cleared ? { ...run, portPay: run.portPay + portPays(run.base) } : run);

/** The run with its base's yard and its Garage's bay a sector on, for one that was cleared; `yardMended`: what it mended, to tell in the next. */
function yardWorked(run, sim) {
  const work = run.base && sim.cleared ? yardWork(run.base) : null;
  if (run.base && sim.cleared) run = { ...run, base: bayOn(run.base) };
  return work ? { ...run, base: yardOn(run.base), yardMended: work.left > 1 ? null : { at: work.at, thing: thingAt(run.base, work.at).id } } : { ...run, yardMended: null };
}

/** `base` with `fight` over it flown or skipped: how long none comes, and of what size it was. */
const attacked = (base, { size }) => ({ ...base, quiet: BETWEEN, last: size });

/** The run with the attack offered at its warp skipped: your base has held it off by itself (§5). */
function skipped(run) {
  const { base, ...held } = settleAlone(run.base, run.attack.fight);
  return { ...run, attack: null, base: attacked(base, run.attack.fight), held };
}

/** `run` with its base a sector nearer to the next attack; its tower fallen in this one, the quiet begins with the next. */
const sectorOn = (run) => (run.base && !run.held?.fell ? { ...run, base: quieter(run.base) } : run);

/** Who comes for your base for what was done in `sim`'s sector, `{ by, at }`, or null. */
function wrathFor(run, sim) {
  if (!run.base || !sim.cleared) return null;
  const by = angered({ sector: run.sector, side: run.side, boss: bossSector(run) ? run.boss : null, territory: run.territory, capital: run.capital, beaten: run.battle && battleEnd(sim) === 'won' ? run.battle.rival : null });
  return by ? { by, at: comesFrom(run.sector) } : null;
}

/**
 * The run after warping out of `sim`'s sector by `card` (one of routeCards(run), or the attack offered beside them): the card's sector (a planet sector
 * or not, from its space leg) with its boss and twist, and the score, kills, defeats, hull and consumables carried on
 * (and those stowed, see endRun); what the sector's twist paid is banked, and its mastery credited to the ship flying
 * (see creditMastery). A running overcharge or scan ends at the warp.
 */
export function advanceRun(flown, sim, card) {
  const { hull, hullMax } = sim.player.dmg;
  const run = atWarp(flown, sim), trap = snared(run, card), here = sectorOn(run);
  const { base, held } = card.fight ? { base: attacked(here.base, card.fight), held: null } : here.attack ? skipped(here) : { base: here.base, held: null };
  return entering({
    ...run,
    base,
    held,
    warped: false,
    attack: null,
    fight: card.fight ?? null,
    both: null,
    wrath: run.attack ? null : run.wrath, // spent once it has come; till then no other is owed
    attacksHeld: attacksHeld(run, sim),
    brood: settled(run, sim, true),
    seeds: [...run.seeds, ...(sim.seeds ?? [])],
    rack: sim.rack?.guns ?? run.rack ?? null,
    plates: sim.player.plates,
    mastery: creditMastery(run, sim),
    ...sectorOf(run, card),
    ...halvedBy(run, sim),
    sectorScore: sim.score,
    twistCredits: run.twistCredits + twistPaid(run, sim),
    rescueCredits: run.rescueCredits + sim.rescue,
    leg: trap ? 'trap' : card.leg ?? 'space',
    carry: null,
    snared: trap,
    deadShip: deadShipAt(run, card),
    sheath: afterMeeting(run.sheath, sim),
    sheathFrom: nextFrom(run.sheathFrom, sim, run.sector),
    afterEvent: Boolean(sim.space),
    lastTrap: trap ? run.sector + 1 : run.lastTrap ?? 0,
    environment: sim.plan.environment,
    score: sim.score,
    kills: run.kills + sim.kills,
    defeated: addCounts(run.defeated, sim.defeated),
    elites: addCounts(run.elites, sim.elites),
    sideDefeats: addSideCounts(run.sideDefeats, sim.sideDefeats),
    sectorsCleared: run.sectorsCleared + (sim.cleared ? 1 : 0),
    squadronsCleared: squadronsCleared(run, sim),
    incursionStanding: incursionStanding(run, sim),
    objectivesWon: objectivesWon(run, sim),
    fronts: frontsFought(run, sim),
    battlesWon: battlesWon(run, sim),
    home: homeAfter(run.home, run.battle, sim),
    foes: foesAfter(run, sim),
    war: { ...tallied(run, sim), met: metWith(run, sim), forced: forcedWith(run, sim) },
    radio: { ...run.radio, ...sim.radio?.carried },
    voyage: voyageAfter(run, sim),
    chips: run.chips + sim.chips,
    stowed: addCounts(run.stowed, sim.stowed),
    hull: Math.min(hullMax, hull + sim.ship.warpRepair * hullMax),
    slot: sim.player.secondaries[sim.player.selected]?.slot ?? 0,
    consumables: copyCarry(sim.player.consumables),
    pick: sim.player.pick,
  });
}

/**
 * The boss-less ordinary sectors in a row once the run flies `card` (see BOSSLESS_MAX): one more for a boss-less
 * ordinary sector, none after a boss sector (the story's last too), a capital raid or a fleet battle (each ends on a boss or a capital), and
 * as many as before for an objective sector, a squadron duel, a battle on the ground or an attack on your base. A run made before the count was kept has none.
 */
function bosslessAfter(run, card) {
  if (isOrdinary(card)) return card.boss ? 0 : (run.bossless ?? 0) + 1;
  return (isObjective(card.mix) && !card.mix.gate) || card.mix.duel || card.front || isBaseFight(card.mix) ? (run.bossless ?? 0) : 0;
}

/**
 * The run after a leg of a planet sector, or a jump trap (`sim`), going on to `leg`: the score, the hull (unrepaired), the selected
 * secondary and the consumables carried as across a warp, the leg's kills, defeats, chips and stowed consumables
 * banked, and in `carry` for the next leg's sim the shield, boost, combo and flawless state, the sector's loadout as it
 * was armed and left (each secondary's charges and recharge, each module and the ability running or cooling down, a
 * Nightjar's dark, the nova), the
 * seconds left of a running overcharge and scan, the once-a-sector perks used (Second wind, Spare parts), and the wing out (all but one the Bloom has fused; each wingman's ship, look, callsign, temperament,
 * hull and shield, an elite's kit as planned and as spent, as yours is, whether the beacon brought it, and a called
 * side fighter's job, call, build and guns, and a squadron mate's pilot) with the beacon's timer.
 */
export function foldLeg(run, sim, leg) {
  const { dmg, flight, secondaries, modules, ability, dark, novaArmed, overcharge } = sim.player;
  return {
    ...run,
    leg,
    both: null,
    score: sim.score,
    kills: run.kills + sim.kills,
    defeated: addCounts(run.defeated, sim.defeated),
    elites: addCounts(run.elites, sim.elites),
    sideDefeats: addSideCounts(run.sideDefeats, sim.sideDefeats),
    chips: run.chips + sim.chips,
    stowed: addCounts(run.stowed, sim.stowed),
    twistCredits: run.twistCredits + sim.bounty, // a bounty is kept like chips…
    rescueCredits: run.rescueCredits + sim.rescue, // …and so is a saved freighter's pay
    war: { ...run.war, met: metWith(run, sim), forced: forcedWith(run, sim) }, // …and what it met of the named pilots, and whether its forced flight has flown
    radio: { ...run.radio, ...sim.radio?.carried },
    voyage: voyageAfter(run, sim),
    brood: settled(run, sim, false),
    seeds: [...run.seeds, ...(sim.seeds ?? [])],
    rack: sim.rack?.guns ?? run.rack ?? null,
    plates: sim.player.plates,
    hull: dmg.hull,
    slot: sim.player.secondaries[sim.player.selected]?.slot ?? 0,
    consumables: copyCarry(sim.player.consumables),
    pick: sim.player.pick,
    carry: {
      shield: dmg.shield, boost: flight.boost, combo: sim.combo, comboTimer: sim.comboTimer, flawless: sim.flawless,
      loadout: sim.loadout, novaArmed, overcharge, scan: sim.scan, perkUses: { ...sim.player.perkUses },
      secondaries: secondaries.map(({ slot, charges, rechargeT }) => ({ slot, charges, rechargeT })),
      modules: modules.map(({ slot, active, cooldown }) => ({ slot, active, cooldown })),
      ability: ability ? { id: ability.id, active: ability.active, cooldown: ability.cooldown } : null,
      dark: dark ? darkState(dark) : null,
      wing: sim.wing.filter((w) => w.alive && !w.fusion && !w.brood && !w.spore && !w.ofBase && !w.guard).map((w) => ({ // one the Bloom fused is lost; one taken, its rider left behind, comes freed
        ship: w.shipId, look: w.look, callsign: w.callsign, temper: { ...w.temper }, hull: w.dmg.hull, shield: w.dmg.shield, flesh: w.dmg.flesh, beacon: w.beacon, // flesh: a Bloom pilot's fused wing's
        kit: w.kit?.plan ?? null, // an elite's kit as planned (see planKit)
        kitState: w.kit ? {
          secondaries: w.kit.secondaries.map(({ charges, rechargeT }) => ({ charges, rechargeT })),
          module: w.kit.module && { active: w.kit.module.active, cooldown: w.kit.module.cooldown, throws: w.kit.module.throws },
          novaArmed: w.kit.novaArmed,
        } : null,
        job: w.job, called: w.called, built: w.built, gun: w.gun, // a called side fighter's (see abilities.js CALLS)
        pilot: w.mate ? trusting(w.mate, sim.pilotLog) : null, // a squadron mate's who they are (see squadron.js)
      })),
      ...(crewsMend(run.voyage) && { crews: sim.wreckCrews?.gave() ?? run.carry?.crews }), // the ground has none, and the orbit after it remembers
      ...(sim.rivalSat && { satellite: leftAbove(sim.rivalSat) }), // their satellite over the planet, for the ground under it (satbelow.js)
      ...(sim.snare && { survivors: sim.survivors() }), // a jump trap's fighters left alive, waiting in the sector
      // A spore call whose creatures were all shot down is over.
      beacon: sim.beacon && !(sim.beacon.spore && !sim.wing.some((w) => w.spore && w.alive)) ? { ...sim.beacon } : null,
    },
  };
}

/** The run as you cross between the ground of your base and the space over it, in an attack fought in both (baseboth.js): `sim` goes on in the other, on `leg`. */
export const crossLeg = (run, sim, leg) => ({ ...foldLeg(run, sim, leg), both: sim.baseFight.handBack() });

/**
 * What `createSim` needs to build the run's sector as it stands (its leg, in a planet sector): the sector's seed,
 * the sector with what the run carries into it, and on the surface leg the descent planet's biome and palette (or
 * `biome` in its place, debug: then no battle is fought there). Its `pilots` (see pilotsFor): the cast but those downed this run, the rivals
 * among them not met yet (`due`) and whether its forced flight has flown; null when the run meets none. Its `squadron`: the run's mates but those downed this
 * run (see squadron.js; the world flies them in a squadron sector), its `hires` those who may still be hired (see
 * createRun). Its `radio`: see airOf. Its `voyage`, where the story has something in it: see voyage.js voyageHere;
 * `lit`, with the story's first chapter done: its gates are lit and mend you as you pass (litgate.js); `tame`, with its second: the repair drones stay by you (drawn and spoken of);
 * `mends`, with the wreck drones fitted: they come and mend you (wreckcrews.js); `twoGuns`, with those fitted: they fly beside you (twoguns.js); `lamp`, with that fitted: the old guard may come (guardhelp.js). `said`: what the comms have told of those two this run.
 */
export function sectorOptions(run, { biome = null, walker = null, airfield } = {}) {
  const seed = run.sectorSeed, voyage = voyageHere(run);
  let surface = onBase(run) ? { biome: 'base' } : null;
  if (!run.fight && !run.both && run.planet && run.leg === 'surface') {
    const plan = planSector(seed, run.rogue ? ROGUE_SPACE : null, { descent: true, sector: run.sector, arena: run.arena, alien: alienWorld(run.territory, run.side) });
    const planet = plan.planets[plan.descent];
    surface = biome ? { biome, ground: null } : { biome: planet.type, ground: planet.ground };
    if (walker) surface.walker = walker;
    if (airfield !== undefined) surface.airfield = airfield; // one wherever it fits, or none (debug, and the tests' tools)
  }
  return {
    seed, ...(run.rogue && !biome && { environment: ROGUE_SPACE }),
    sector: {
      number: run.sector, curve: curveOf(run), boss: run.boss, twist: run.twist, mix: run.mix, territory: run.territory, hull: run.hull, score: run.score, slot: run.slot,
      capital: run.capital, battle: run.battle, ...(run.front && run.planet && !biome && { front: { ...run.front, walker: true } }), yours: run.home ? capitalPerks(run.home) : null, foes: run.foes ?? null,
      planet: run.planet, stage: run.leg === 'trap' ? 'trap' : run.planet ? run.leg : null, carry: run.carry, arena: run.arena,
      ...(run.snared && run.leg !== 'trap' && { snared: true }), // its first wave met in the trap
      ...(run.deadShip && run.leg !== 'trap' && { deadShip: true }),
      ...(run.afterEvent && { afterEvent: true }),
      ...(run.sector < run.sheathFrom && { cruiserMet: true }),
      ...(run.sheath.escapes > 0 && { sheath: run.sheath }),
      ...(satelliteOver(run) && { satellite: satelliteOver(run) }), // …and their satellite over it
      ...(run.leg === 'surface' && run.carry?.satellite && { below: run.carry.satellite }), // …as you left it, from the ground (satbelow.js)
      destroyers: true, // the navies' in its waves (see destroyerwaves.js); a fleet battle's and a base attack's have switches of their own
      spaceWaves: run.planet ? run.spaceWaves ?? 1 : null, // a planet run made before its flow was drawn flies one wave
      consumables: run.consumables, pick: run.pick, pilots: pilotsFor(run.war) ?? (run.battle ? { cast: [], due: [], forced: false } : null), // a battle's rival squadron comes even with nobody left to fill it (see enemysquad.js)
      squadron: (run.war.squadron ?? NONE).filter((m) => !run.war.met?.[m.id]?.downed).map((m) => trusting(m, run.war.met)),
      hires: (run.war.hires ?? NONE).filter((m) => !run.war.met?.[m.id]?.hired), // none twice a run
      radio: airOf(run),
      // A capital raid is flown solo: the brood stays out of it, as a squadron does.
      brood: run.brood && !run.capital ? sectorBrood(run.brood.members, run.brood.slots) : null,
      ...(run.fight && { fight: { ...run.fight, base: run.base } }),
      ...(run.both && { fight: { by: run.both.by, base: run.both.base, size: run.both.size, kind: 'both', both: run.both }, boss: null }),
      seeded: run.seeds.length > 0, // a run with a pod in hand finds no more
      rack: run.rack,
      plates: run.plates,
      ...(voyage && { voyage }),
      ...(roadLit(run.voyage) && { lit: true }),
      ...(dronesTame(run.voyage) && { tame: true }),
      ...(peaceKept(run.voyage) && { kept: true }),
      ...(storyWon(run.voyage) && { gateBroken: true }),
      ...(crewsMend(run.voyage) && { mends: true }),
      ...(gunsFly(run.voyage) && { twoGuns: true }),
      ...(guardComes(run.voyage) && { lamp: lampOf(run.voyage) }),
      ...(run.voyage?.said && { said: run.voyage.said }),
    },
    surface,
  };
}

/**
 * The seed pods of the run hatched into `brood` (null: none flown, so the saved or starting one) as it banks: each a
 * hatchling while there is room at your rank, else its seed's price in credits. `{ brood, paid, lines }`, the lines
 * the run-over screen's.
 */
function hatchPods(run, sim, progress, brood) {
  const kinds = [...run.seeds, ...(sim.seeds ?? [])];
  if (!kinds.length) return { brood, paid: 0, lines: [] };
  const room = broodRoom(progress);
  let held = brood ?? broodOf(progress), paid = 0;
  const lines = kinds.map((kind, i) => {
    const next = hatch(held, kind, progress.shipSeed + run.seed + i, room);
    if (!next) {
      paid += SEEDS[kind].price;
      return `Your brood is full: a ${kind} seed sold for ${SEEDS[kind].price}`;
    }
    held = next;
    return `A seed pod hatched: ${next.at(-1).name}, a ${kind}`;
  });
  return { brood: held, paid, lines };
}

/** The run's brood as it banks, each creature picked as the Brood page has it now (it may have changed since the launch). */
function bankBrood(run, sim, progress) {
  if (!run.brood) return progress.brood;
  const banked = mergeBrood(settled(run, sim, sim.cleared).members, progress.shipSeed);
  return banked.map((m) => { // what you chose and bought since the launch is the saved one's
    const now = progress.brood?.find((x) => x.id === m.id);
    return now ? { ...m, picked: now.picked, ...Object.fromEntries(Object.keys(BOUGHT).filter((k) => now[k]).map((k) => [k, now[k]])) } : m;
  }).concat((progress.brood ?? []).filter((m) => !banked.some((b) => b.id === m.id)));
}

/** `run`'s brood after what `sim` did with it, and at a sector's end (`ends`) its feeding and regrowing, a sector `sooner` with the ark's gut improved (capitalstate.js capitalPerks). */
const settled = ({ brood, home }, sim, ends) => (brood ? { ...brood, members: settleBrood(brood.members, sim.brood ?? null, ends, capitalPerks(home ?? AS_BUILT).sooner) } : null);

/**
 * What the run brings a sector's radio (radio.js createRadio) and the facts its lines need (voices/facts.js): what was
 * heard before the run and in it, how often each mate has spoken, the front line at launch, what the run has met of the
 * pilots before this sector, how many sectors it `skipped` (the berth), its squadron's ids, and how many of them and of those hired it has lost.
 */
function airOf({ skipped, radio, war: { line, met = {}, squadron = NONE, hires = NONE, past } }) {
  return { ...radio, ...past, ...(skipped && { skipped }), line, met, squadron: squadron.map((m) => m.id), lost: [...squadron, ...hires].filter((m) => met[m.id]?.downed).length };
}

/**
 * The stock after a run that took `took` (`{ [id]: count }`) at launch and is left carrying `left` (`[{ id, count }]`):
 * what was used is spent, what is left goes back (a kind bought or picked up mid-run included), and so does what was
 * `stowed` (`{ [id]: count }`, collected with no room in the carry); a kind at 0 is dropped.
 */
function bankStock(stock, took, left, stowed) {
  const next = addCounts(stock, stowed);
  for (const [id, count] of Object.entries(took)) next[id] = (next[id] ?? 0) - count;
  for (const { id, count } of left) next[id] = (next[id] ?? 0) + count;
  return Object.fromEntries(Object.entries(next).filter(([, count]) => count > 0));
}

/**
 * What the run has earned if it ended now in `sim`'s sector, by source: score ÷ 10 (rounded down), 100 per sector
 * cleared (the one in `sim` too, once cleared), the credit chips, what twists paid, what saved freighters paid, and your trade port for the sectors left;
 * `spent`, what the warp shop was paid, and `baseSpent`, what your base was (below 0: what it gave); and, begun at the berth's
 * sector, `unpaid`: half of what its first BERTH_HALF sectors earned, or it would earn more in an hour than an ordinary run does.
 */
function earnings(run, sim) {
  const e = {
    fromScore: Math.floor(sim.score / 10),
    fromSectors: SECTOR_CREDITS * (run.sectorsCleared + (sim.cleared ? 1 : 0)),
    fromChips: run.chips + sim.chips,
    fromTwists: run.twistCredits + twistPaid(run, sim),
    fromRescues: run.rescueCredits + sim.rescue,
    fromPort: run.portPay,
    spent: run.spent,
    baseSpent: run.baseSpent ?? 0,
  };
  return run.skipped ? { ...e, unpaid: Math.floor((run.halved ?? gross(e)) / 2) } : e;
}

const gross = (e) => e.fromScore + e.fromSectors + e.fromChips + e.fromTwists + e.fromRescues + e.fromPort;
const net = (e) => gross(e) - e.spent - e.baseSpent - (e.unpaid ?? 0);
/** So many sectors from the berth on are paid half. */
const BERTH_HALF = 3;
/** Of a run begun at the berth's sector, what it had earned (`halved`) as the last of those ended, once it has (or, jumped past by a debug key, the next). */
const halvedBy = (run, sim) => (run.halved === undefined && run.sector - run.skipped >= BERTH_HALF ? { halved: gross(earnings(run, sim)) } : null);

/**
 * The credits the run would bank if it ended now in `sim`'s sector: what it has earned (see earnings) less what it
 * has spent in the warp shop and at your base. Negative when it has spent more than it earned, from the bank (see warpshop.js). The
 * warp shop's wallet and endRun both count through it, so they never disagree.
 */
export const runCredits = (run, sim) => net(earnings(run, sim));

/**
 * The mastery the run earns its ship if it ends now in `sim`'s sector: 1 for each sector cleared and 1 for each boss
 * downed (a cleared boss sector has downed its boss, so it is worth 2, as a battle on the ground won is; a boss-less one, or a boss you die after, 1). A
 * run that used debug keys earns it as any other does: the owner tests ranks and perks with them (2026-12-08).
 */
export function masteryGained(run, sim) {
  const defeated = addCounts(run.defeated, sim.defeated);
  const bosses = [...Object.keys(BOSS_FROM), ROGUE_BOSS, ...Object.values(RAIDED)].reduce((n, id) => n + (Object.hasOwn(defeated, id) ? defeated[id] : 0), 0); // a capital crippled counts as a boss downed
  return run.sectorsCleared + (sim.cleared ? 1 : 0) + bosses + attacksHeld(run, sim) + frontsFought(run, sim).won;
}

/** The attacks on your base the run has beaten if it ends now in `sim`'s sector: each worth a boss downed, and a point of standing more. */
const attacksHeld = (run, sim) => run.attacksHeld + (sim.cleared && isBaseFight(run.mix) ? 1 : 0);

/** How the battle on the ground of `sim`'s sector went: 'won', 'lost', or null where it has none or it is not over. */
const frontEnd = (sim) => (sim.front ? sim.groundFight?.over ?? null : null);
/** The battles on the ground the run has won and lost if it ends now in `sim`'s sector: `{ won, lost }`. */
function frontsFought(run, sim) {
  const end = frontEnd(sim);
  return end ? { ...run.fronts, [end]: run.fronts[end] + 1 } : run.fronts;
}

/** The squadron sectors the run has cleared if it ends now in `sim`'s sector: those behind, and this one once cleared. */
const squadronsCleared = (run, sim) => run.squadronsCleared + (sim.cleared && isSquadron(run.mix) ? 1 : 0);

/**
 * The standing the run's cleared Bloom incursions have earned at ×1 if it ends now in `sim`'s sector: each its clear, and
 * its boss or capital (see masteryGained; an incursion is a solo sector). A run made before it was kept has none.
 */
const incursionStanding = (run, sim) => (run.incursionStanding ?? 0)
  + (sim.cleared && bloomHeld(run.territory) ? 1 + (run.boss || run.capital ? 1 : 0) : 0);

/**
 * Whether `sim`'s sector is an objective sector cleared with its objective won (see objectives.js): its `mission`
 * settled won (null in any other sector).
 */
const objectiveWon = (sim) => sim.cleared && sim.mission?.won === true;

/**
 * The named pilots a run with war state `war` may still meet in a sector (see sectorOptions and seating.js drawFlight),
 * or null: the cast but those downed or let go this run, the rivals among them not met yet (`due`), and whether the run's forced
 * flight has flown (`forced`).
 */
function pilotsFor({ pilots = NONE, met = {}, forced = false }) {
  if (pilots.length === 0) return null;
  const cast = pilots.filter((p) => !met[p.id]?.downed && !met[p.id]?.let).map((p) => (met[p.id]?.paid ? { ...p, debt: false } : p)); // a debt is paid once
  return { cast, due: pilots.filter((p) => p.rival && !met[p.id]).map((p) => p.id), forced };
}

/** Whether the run's forced flight (seating.js) has flown if it ends now in `sim`'s sector: before it, or in it. */
const forcedWith = (run, sim) => (run.war.forced ?? false) || sim.flight?.forced === true;

/** Squadron mate `m` with the trust in you that `met` (a run's, or a sector's log) has for them, if it has any (story.js). */
const trusting = (m, met) => (met?.[m.id]?.trust === undefined ? m : { ...m, trust: met[m.id].trust });

/** What the run has met of the named pilots if it ends now in `sim`'s sector: the sectors and legs behind, and this one. */
const metWith = (run, sim) => foldMet(run.war.met ?? {}, sim.pilotLog ?? {});

/** The rank perks of side `side` in `progress` (see ranks.js): what the bank settles that side's pilots with. */
const perksOf = (progress, side) => (side ? rankPerks(standingRank(standingOf(progress, side))) : NO_PERKS);

/** The objective sectors the run has won if it ends now in `sim`'s sector: those behind, and this one once cleared won. */
const objectivesWon = (run, sim) => run.objectivesWon + (objectiveWon(sim) ? 1 : 0);

/**
 * The fleet battles the run has won, by the rival beaten, if it ends now in `sim`'s sector: those behind, and this one
 * once cleared won (see world.js directBattle).
 */
const battlesWon = (run, sim) => (run.battle && sim.cleared && sim.battleOver === 'won' ? addCounts(run.battlesWon, { [run.battle.rival]: 1 }) : run.battlesWon);

/**
 * The run so far, as the dock's Encounters tab counts it mid-run (banked when the run ends, see endRun): what this run
 * has destroyed and the fleet battles it has won, in `sim`'s sector.
 */
export const runSoFar = (run, sim) => ({
  defeated: addCounts(run.defeated, sim.defeated),
  elites: addCounts(run.elites, sim.elites),
  sideDefeats: addSideCounts(run.sideDefeats, sim.sideDefeats),
  battlesWon: battlesWon(run, sim),
  voyage: voyageAfter(run, sim),
});

/**
 * What a cleared boss sector earns in standing (see masteryGained: its clear and its boss), which a battle won is
 * worth BATTLE_STANDING times.
 */
const SECTOR_STANDING = 2;

/**
 * The standing the run earns its side if it ends now in `sim`'s sector: its masteryGained, plus a point for each
 * squadron sector cleared (the sides design, §1, and the sector mix) and each objective sector won (the objective
 * sectors design), its Bloom incursions' over again at INCURSION_PAY (the incursion design, §3), and for each fleet battle won what makes it BATTLE_STANDING times a cleared sector's (the fleet
 * battles design, §6: its clear and its rival capital are in masteryGained).
 */
const standingGained = (run, sim) => masteryGained(run, sim) + squadronsCleared(run, sim) + objectivesWon(run, sim) + attacksHeld(run, sim)
  + Math.ceil((INCURSION_PAY - 1) * incursionStanding(run, sim)) // over the whole run, so two halves make one point
  + (BATTLE_STANDING - 1) * SECTOR_STANDING * Object.values(battlesWon(run, sim)).reduce((n, k) => n + k, 0);

/**
 * The run's war tally if it ends now in `sim`'s sector: the sectors behind, and this one as it stands (see campaign.js),
 * an objective sector by its outcome, a fleet battle by its end once over (or left while losing it: see battleEnd),
 * a squadron duel by how it ended, a battle on the ground by who won it.
 */
const tallied = (run, sim) => tallySector(run.war, run.territory, sim.cleared, sectorOutcome(run, sim));

/** What `sim`'s sector settled for the war beyond its space (see campaign.js tallySector): its objective, its battle, or null. */
function sectorOutcome(run, sim) {
  if (sim.mission) return { kind: sim.mission.kind, won: sim.mission.won };
  if (run.mix?.duel && sim.duel) return { kind: 'duel', result: sim.duel.over ?? (sim.player.alive === false ? 'lost' : 'left') }; // undecided: you died, or are gone
  const front = frontEnd(sim);
  if (front) return { kind: 'front', won: front === 'won' };
  const end = run.battle ? battleEnd(sim) : null;
  return end ? { kind: 'battle', won: end === 'won' } : null;
}

/**
 * Whether leaving now would lose the run's fleet battle, not yet decided (see battleEnd), or your base's tower, under half its hull
 * with the attack on it not beaten (see basefight.js settle): the pause screen says so.
 */
export const leavingLoses = (run, sim) => (run.battle ? !sim.battleOver && battleEnd(sim) === 'lost' : Boolean(run.fight) && !sim.baseFight.over && sim.baseFight.towerShare() < 0.5);

/**
 * What the run would do to the war if it ended now in `sim`'s sector: the summary's war line (see campaign.js
 * bankWar), or null when it moves nothing. The warp screen's pending shift and endRun both count through it, so they
 * never disagree.
 */
export const warReport = (run, sim, progress) => bankWar(progress.war, run, tallied(run, sim), metWith(run, sim), perksOf(progress, run.side)).line;

/**
 * The run's credited mastery (`run.mastery`) as `sim`'s sector ends: what it has earned and the sectors behind have not
 * credited goes to the ship flying now (`run.ship`), the one that was flying when the sector ended.
 */
function creditMastery(run, sim) {
  const owed = masteryGained(run, sim) - Object.values(run.mastery).reduce((n, p) => n + p, 0);
  const had = Object.hasOwn(run.mastery, run.ship) ? run.mastery[run.ship] : 0;
  return owed > 0 ? { ...run.mastery, [run.ship]: had + owed } : run.mastery;
}

/**
 * `mastery` with `gain` more points on ship `ship` (a known one; unchanged otherwise, or for no gain): its perks kept,
 * and a rank it reaches fitted with its first (see progress.js masteryEntry).
 */
function addMastery(mastery, ship, gain) {
  if (gain <= 0 || !SHIP_IDS.includes(ship)) return mastery;
  const had = Object.hasOwn(mastery, ship) ? mastery[ship] : { points: 0, perks: [] };
  return { ...mastery, [ship]: masteryEntry(had.points + gain, had.perks) };
}

/**
 * `standing` with `gain` more points on side `side` (a playable one; unchanged otherwise, or for no gain).
 */
function addStanding(standing, side, gain) {
  if (gain <= 0 || !PLAYABLE_SIDES.includes(side)) return standing;
  const had = Object.hasOwn(standing, side) ? standing[side].points : 0;
  return { ...standing, [side]: { points: had + gain } };
}

/**
 * The run summary's standing line, once `gained` points have been added to side `side` in `standing`: the side, what
 * it gained, its points and rank now, and whether this run `reached` that rank.
 */
function standingLine(standing, side, gained) {
  const { points } = standing[side], rank = standingRank(points);
  return { side, gained, points, rank, reached: rank > standingRank(points - gained) };
}

/**
 * The run summary's mastery line, once `gained` points have been added to ship `ship` in `mastery`: the ship, what it
 * gained, its points and rank now, and whether this run `reached` that rank.
 */
function masteryLine(mastery, ship, gained) {
  const { points } = mastery[ship], rank = rankOf(points);
  return { ship, gained, points, rank, reached: rank > rankOf(points - gained) };
}

/**
 * End the run in `sim`'s sector and bank it: the bank gains runCredits (or pays, when the run spent more than it
 * earned); the best score rises when it is beaten (a run the Starwake flew in has a best of its own, `bestGiven`); what the run defeated is added to the record; the
 * consumables it is left carrying and those it stowed go to the stock, dying included (see bankStock); the recordings it opened are kept (voyage.js); each sector's
 * mastery goes to the ship that was flying as it ended, this one's to the ship flying now (see creditMastery); and the side it was launched for gains as much standing as all its ships (masteryGained: the
 * sides design, a side earns standing as a ship earns mastery) and a point more for each squadron sector cleared. The
 * war's front line moves (see campaign.js bankWar, and warReport); what was heard on the radio joins what you have
 * heard before (voices/heard.js); and a campaign it ends pays its credits
 * (`fromWar`) and standing, a war won counted for its side; what was sent for from your capital and never left it is paid back; and your capital is kept
 * as the run leaves it, a part mended by its crews (capitalstate.js mended), and your base as it changed it. Null when the run was already banked.
 */
export function endRun(flown, sim, progress) {
  if (flown.over) return null;
  const owed = { ...flown, spent: flown.spent - (sim.ordersOwed?.() ?? 0) }, here = sectorOn(owed.warped ? owed : sectorLeft(owed, sim));
  const run = here.attack ? skipped(here) : here; // an attack offered and not flown is skipped
  const score = sim.score;
  const e = earnings(run, sim);
  const war = bankWar(progress.war, { ...run, foes: foesAfter(run, sim) }, tallied(run, sim), metWith(run, sim), perksOf(progress, run.side), sim.player.alive === false);
  const credits = net(e) + war.pay.credits;
  const ownBest = run.given ? 'bestGiven' : 'best', was = progress[ownBest] ?? 0, newBest = score > was, best = Math.max(score, was);
  const gains = Object.entries(creditMastery(run, sim)).filter(([ship, gain]) => gain > 0 && SHIP_IDS.includes(ship));
  const mastery = gains.reduce((m, [ship, gain]) => addMastery(m, ship, gain), progress.mastery);
  const stood = standingGained(run, sim) + war.pay.standing;
  const standing = addStanding(progress.standing, run.side, stood);
  const fronts = frontsFought(run, sim);
  const pods = hatchPods(run, sim, { ...progress, standing }, bankBrood(run, sim, progress));
  const sectorsCleared = run.sectorsCleared + (sim.cleared ? 1 : 0), broken = run.home ? mended(homeAtEnd(run, sim), sectorsCleared) : NONE;
  return {
    run: { ...run, over: true },
    progress: {
      ...progress, credits: progress.credits + credits + pods.paid, [ownBest]: best, war: war.war,
      // The brood as the run leaves it: only a cleared sector feeds it and counts toward a regrowth.
      brood: pods.brood,
      base: run.base ? { ...run.base, starts: progress.base.starts } : progress.base, // the take-offs flown are the save's alone
      stock: bankStock(progress.stock, run.took, sim.player.consumables, addCounts(run.stowed, sim.stowed)),
      defeated: addCounts(progress.defeated, addCounts(run.defeated, sim.defeated)),
      elites: addCounts(progress.elites, addCounts(run.elites, sim.elites)),
      sideDefeats: addSideCounts(progress.sideDefeats, addSideCounts(run.sideDefeats, sim.sideDefeats)),
      battlesWon: addCounts(progress.battlesWon, battlesWon(run, sim)),
      capitals: run.home ? withBroken(progress.capitals, run.side, broken) : progress.capitals,
      sheath: afterMeeting(run.sheath, sim),
      warsWon: war.line?.resolved?.won ? { ...progress.warsWon, [run.side]: (progress.warsWon[run.side] ?? 0) + 1 } : progress.warsWon,
      heard: bankHeard(progress.heard ?? '', (sim.radio?.carried ?? run.radio)?.said),
      voyage: bankVoyage(progress.voyage, voyageAfter(run, sim)),
      mastery,
      standing,
    },
    summary: {
      score, best, was, newBest, ...(run.given && { given: true }), sector: run.sector, ...(run.skipped && { skipped: run.skipped }), sectorsCleared,
      kills: run.kills + sim.kills, credits, ...e, fromWar: war.pay.credits,
      mastery: gains.map(([ship, gain]) => masteryLine(mastery, ship, gain)),
      standing: standing === progress.standing ? null : standingLine(standing, run.side, stood),
      war: war.line,
      ...(fronts.won + fronts.lost > 0 && { fronts }),
      word: wordOf(run, sim),
      pods: pods.lines,
      capital: broken.length > 0 ? { design: RAIDED[run.side], broken } : null,
      ...((run.held ?? sim.baseFight) && { base: run.held ?? toldOf(sim.baseFight) }),
    },
  };
}

/** The navies' ships as `run` knows them after `sim`'s sector: the rival's with what was broken of it there. */
const foesAfter = (run, sim) => run.foes && { ...run.foes, scars: scarsAfter(run.foes.scars, sim.foeShip) };

/** The run's capital as it ends in `sim`'s sector: what the sector did to it, and a part of it broken by leaving it there uncleared. */
function homeAtEnd(run, sim) {
  const home = homeAfter(run.home, run.battle, sim);
  if (run.battle || sim.cleared || !sim.home) return home;
  return leftBeside(home, run.side, createRng(hashSeed(run.seed, 'left beside your capital', run.sector, run.route.join('.'))));
}

/**
 * The run-over screen's one quoted line (the radio voices design, §6): the rival who shot you down, else the last thing
 * a mate who came home had to say of what was done, else nothing.
 */
function wordOf(run, sim) {
  const kept = sim.radio?.carried ?? run.radio;
  if (kept?.word) return kept.word;
  const met = metWith(run, sim);
  const q = kept?.quotes?.findLast((x) => !met[x.id]?.downed);
  return q ? { callsign: q.callsign, side: run.side, text: q.text } : null;
}

/**
 * A saved summary's mastery lines (see masteryLine), each repaired, those naming no known ship or no gain dropped; a
 * summary saved before a run could change ship has one line, not a list, read as a list of it.
 */
const mergeMasteryLines = (saved) => (Array.isArray(saved) ? saved : [saved]).map(mergeMasteryLine).filter(Boolean);

/** A saved mastery line (see masteryLine), repaired; null when it names no known ship or no gain. */
function mergeMasteryLine(saved) {
  if (!isRecord(saved) || !SHIP_IDS.includes(saved.ship)) return null;
  const gained = cleanAmount(saved.gained), points = cleanAmount(saved.points);
  return gained > 0 ? { ship: saved.ship, gained, points, rank: rankOf(points), reached: saved.reached === true } : null;
}

/** A saved summary's standing line (see standingLine), repaired; null when it names no playable side or no gain. */
function mergeStandingLine(saved) {
  if (!isRecord(saved) || !PLAYABLE_SIDES.includes(saved.side)) return null;
  const gained = cleanAmount(saved.gained), points = cleanAmount(saved.points);
  return gained > 0 ? { side: saved.side, gained, points, rank: standingRank(points), reached: saved.reached === true } : null;
}

/** A whole number from whatever was saved, toward 0, or 0 when it is not a finite number. */
const cleanWhole = (n) => (typeof n === 'number' && Number.isFinite(n) ? Math.trunc(n) : 0);

/** A saved summary's `{ design, broken }`, your side's capital and its broken parts, or null when either is missing or unknown. */
function mergeCapitalLine(saved) {
  const side = saved ? PLAYABLE_SIDES.find((id) => RAIDED[id] === saved.design) : undefined, broken = side ? partsOf(side, saved.broken) : NONE;
  return broken.length > 0 ? { design: saved.design, broken } : null;
}

/** A saved summary's pilot's line `{ callsign, side, text }`, or null when any of it is missing or unknown. */
function mergeWord(saved) {
  const said = (s) => typeof s === 'string' && s.length > 0;
  return isRecord(saved) && said(saved.callsign) && said(saved.text) && SIM_SIDES.includes(saved.side)
    ? { callsign: saved.callsign, side: saved.side, text: saved.text }
    : null;
}

/** What a summary says of an attack on your base, `{ by, fell, broken, wrecks? }`: how it stands, as you leave it. (Debug's, which the run knows nothing of.) */
function toldOf(fight) {
  const { base, ...told } = fight.settle();
  return told;
}
const mergeBaseLine = (b) => (isRecord(b) && SIM_SIDES.includes(b.by) ? { base: { by: b.by, fell: b.fell === true, broken: cleanAmount(b.broken), ...(cleanAmount(b.wrecks) && { wrecks: cleanAmount(b.wrecks) }) } } : null);

/**
 * A run summary read back from storage (endRun makes them): amounts as whole numbers of at least 0, but the net
 * `credits` and `baseSpent` whole numbers of any sign (a run that spent more than it earned banks less than nothing, and one
 * that salvaged more at its base than it paid spent less than nothing there; a summary from
 * before the Allied patrol went may hold a negative `fromTwists`, its cut, which now reads 0); the sector at least 1;
 * flags only when true; a mastery line for each known ship that gained some, its rank as its points reach (see
 * mergeMasteryLines), the standing line for a playable side that gained some (else none), and the war line as
 * campaign.js mergeWarLine repairs it; the best before the run (`was`) only where one was saved, so a summary from
 * before it says none; the pilot's line (see mergeWord) and your capital's (mergeCapitalLine). Null when it is not a record.
 */
export function mergeSummary(saved) {
  if (!isRecord(saved)) return null;
  const n = (k) => cleanAmount(saved[k]);
  return {
    score: n('score'), best: n('best'), newBest: saved.newBest === true, ...(saved.given === true && { given: true }), sector: Math.max(1, n('sector')), ...(n('skipped') > 0 && { skipped: n('skipped') }),
    sectorsCleared: n('sectorsCleared'), kills: n('kills'), credits: cleanWhole(saved.credits),
    fromScore: n('fromScore'), fromSectors: n('fromSectors'), fromChips: n('fromChips'), fromTwists: n('fromTwists'),
    fromRescues: n('fromRescues'), fromPort: n('fromPort'), spent: n('spent'), baseSpent: cleanWhole(saved.baseSpent), fromWar: n('fromWar'), ...(n('unpaid') > 0 && { unpaid: n('unpaid') }),
    mastery: mergeMasteryLines(saved.mastery),
    standing: mergeStandingLine(saved.standing),
    war: mergeWarLine(saved.war),
    ...(isRecord(saved.fronts) && { fronts: { won: cleanAmount(saved.fronts.won), lost: cleanAmount(saved.fronts.lost) } }),
    word: mergeWord(saved.word),
    capital: mergeCapitalLine(saved.capital),
    ...mergeBaseLine(saved.base),
    pods: Array.isArray(saved.pods) ? saved.pods.filter((l) => typeof l === 'string').slice(0, 5) : [],
    ...(typeof saved.was === 'number' ? { was: n('was') } : {}),
  };
}
