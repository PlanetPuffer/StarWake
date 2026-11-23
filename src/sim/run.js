// A run: a chain of sectors that get harder until you die. Each sector is its own sim, built from a seed derived
// from the run seed, so a run replays from its seed. The run record carries what crosses a warp (score, kills, defeats,
// hull, the selected secondary) and banks the run into saved progress once, when it ends.
import { createRng, hashSeed } from '../core/rng.js';
import { environmentOf, planSector, seedFor } from '../gen/scene.js';
import { cleanAmount, isRecord } from './progress.js';
import { addDefeats } from './encounters.js';

const SEED_SEARCH = 1000; // each seed repeats the last environment with odds of at most 0.3
const MAX_WAVE = 18;
/** Darts fly in packs of this many. */
export const DART_PACK = 3;
export const PLANET_FROM = 3;      // planet sectors start at this sector…
const PLANET_ODDS = 1 / 3;  // …each one with these odds, never two in a row
const HULL_STEP = 0.12;
const HULL_CAP = 2.5;
const DAMAGE_STEP = 0.06;
const DAMAGE_CAP = 2;
const WARP_REPAIR = 0.2; // of the maximum hull
const SECTOR_CREDITS = 100;
const NONE = Object.freeze([]);

/**
 * Sector `k`'s seed. Sector 1 is always a belt; after that the seed picks the environment, stepping on from the
 * derived seed until it differs from the last sector's.
 */
export function sectorSeed(runSeed, k, prevEnvironment) {
  const start = hashSeed(runSeed, 'sector', k);
  if (k === 1) return seedFor('belt', start);
  for (let i = 0; i < SEED_SEARCH; i++) {
    const seed = (start + i) >>> 0;
    if (environmentOf(seed) !== prevEnvironment) return seed;
  }
  throw new Error(`no sector seed within ${SEED_SEARCH} of ${start} that is not ${prevEnvironment}`);
}

/**
 * Whether sector `k` of the run from `runSeed` centres on a planet (its objective on the surface): from
 * PLANET_FROM, with PLANET_ODDS drawn from the run seed, never after one that did (`prevPlanet`). A fixed cadence
 * would always meet the same boss, since the bosses rotate in threes.
 */
export function isPlanetSector(runSeed, k, prevPlanet) {
  if (k < PLANET_FROM || prevPlanet) return false;
  return createRng(hashSeed(runSeed, 'planet', k)).next() < PLANET_ODDS;
}

const ROTATION = ['dreadnought', 'carrier', 'leviathan'];

/** The boss that ends sector `s`: the carrier in sectors 1–2, then the dreadnought, the carrier and the leviathan in turn (the leviathan first in sector 5). */
export const bossOf = (s) => (s < 3 ? 'carrier' : ROTATION[(s - 3) % 3]);

/** 2 waves in sector 1, 3 in sectors 2–3, 4 from sector 4; one before the descent in a planet sector. */
export const waveCount = (s, { planet = false } = {}) => (planet ? 1 : s === 1 ? 2 : s <= 3 ? 3 : 4);

/** Enemies in wave `w` (0-based) of sector `s`. */
export const waveSize = (s, w) => Math.min(MAX_WAVE, Math.round(4 + 1.2 * (s - 1) + 1.5 * w));

/** Enemy hull and bolt-damage multipliers for sector `s`. */
export const difficulty = (s) => ({
  hull: Math.min(HULL_CAP, 1 + HULL_STEP * (s - 1)),
  damage: Math.min(DAMAGE_CAP, 1 + DAMAGE_STEP * (s - 1)),
});

/**
 * Each group's role odds. Sector 1 has darts and strafers; rammers and minelayers join in sector 2, snipers and
 * missile frigates in sector 3, shield drones and gunboats from sector 4.
 */
const MIXES = [
  [['dart', 0.6], ['strafer', 0.4]],
  [['dart', 0.45], ['strafer', 0.3], ['rammer', 0.15], ['minelayer', 0.1]],
  [['dart', 0.35], ['strafer', 0.25], ['rammer', 0.12], ['minelayer', 0.1], ['sniper', 0.1], ['frigate', 0.08]],
  [['dart', 0.3], ['strafer', 0.2], ['rammer', 0.1], ['minelayer', 0.08], ['sniper', 0.1], ['frigate', 0.08], ['shielder', 0.07], ['gunboat', 0.07]],
];
/** The creatures each environment adds from sector 2 (the belt is the mimics' home; nebulas are mostly creatures). */
const CREATURES = {
  belt: [['mimic', 0.1]],
  nebula: [['jelly', 0.25], ['leech', 0.15]],
  wrecks: [['leech', 0.2], ['mimic', 0.1]],
  ringed: [['leech', 0.08]],
  corona: [['jelly', 0.08]],
};

/** Sector `s`'s role odds in `environment`: the raiders', shrunk to make room for the field's creatures from sector 2. */
export function roleMix(s, environment = null) {
  const raiders = MIXES[Math.min(s, MIXES.length) - 1];
  const creatures = s >= 2 && environment ? CREATURES[environment] : NONE;
  const share = 1 - creatures.reduce((n, [, p]) => n + p, 0);
  return [...raiders.map(([role, p]) => [role, p * share]), ...creatures];
}

/** The most of a role one wave holds; a pick past it becomes a dart pack. */
const WAVE_CAP = { gunboat: 1, shielder: 1, sniper: 2, frigate: 2, mimic: 2, jelly: 2, leech: 3 };

/** What a role counts for toward a wave's size (1 unless listed). */
export const WAVE_WEIGHT = Object.freeze({ gunboat: 2 });

export function pickRole(rng, mix) {
  let x = rng.next();
  for (const [role, p] of mix) {
    x -= p;
    if (x < 0) return role;
  }
  return mix[mix.length - 1][0];
}

/**
 * Every wave of sector `s` (in `environment`, a `planet` sector or not) as its groups in spawn order: a dart pack
 * of up to three, or one of any other role. A role past its WAVE_CAP, or heavier than what is left of the wave,
 * becomes a dart pack.
 */
export function planWaves(rng, s, environment = null, { planet = false } = {}) {
  const mix = roleMix(s, environment);
  const waves = [];
  for (let w = 0; w < waveCount(s, { planet }); w++) {
    const groups = [];
    const flown = {};
    for (let left = waveSize(s, w); left > 0;) {
      let role = pickRole(rng, mix);
      const weight = WAVE_WEIGHT[role] ?? 1;
      if ((flown[role] ?? 0) >= (WAVE_CAP[role] ?? Infinity) || weight > left) role = 'dart';
      const count = role === 'dart' ? Math.min(DART_PACK, left) : 1;
      flown[role] = (flown[role] ?? 0) + count;
      groups.push({ role, count });
      left -= count * (WAVE_WEIGHT[role] ?? 1);
    }
    waves.push(groups);
  }
  return waves;
}

export function createRun(seed) {
  return {
    seed, sector: 1, environment: null, score: 0, kills: 0, sectorsCleared: 0, chips: 0, hull: null, slot: 0,
    assisted: false, over: false,
    defeated: {}, // what the player has destroyed in the sectors behind (see encounters.js)
    planet: false, // this sector centres on a planet
    leg: 'space',  // the part of a planet sector being flown: space (to the descent), surface, orbit (the boss)
    carry: null,   // what crosses from one leg to the next (see foldLeg)
    sectorSeed: sectorSeed(seed, 1, null), // the seed every leg of this sector is built from
  };
}

/**
 * The run after warping out of `sim`'s sector: the next sector (a planet sector or not, from its space leg), with
 * the score, kills, defeats and hull carried on.
 */
export function advanceRun(run, sim) {
  const { hull, hullMax } = sim.player.dmg;
  return {
    ...run,
    planet: isPlanetSector(run.seed, run.sector + 1, run.planet),
    leg: 'space',
    carry: null,
    sector: run.sector + 1,
    sectorSeed: sectorSeed(run.seed, run.sector + 1, sim.plan.environment),
    environment: sim.plan.environment,
    score: sim.score,
    kills: run.kills + sim.kills,
    defeated: addDefeats(run.defeated, sim.defeated),
    sectorsCleared: run.sectorsCleared + (sim.cleared ? 1 : 0),
    chips: run.chips + sim.chips,
    hull: Math.min(hullMax, hull + WARP_REPAIR * hullMax),
    slot: sim.player.secondaries[sim.player.selected]?.slot ?? 0,
  };
}

/**
 * The run after a leg of a planet sector (`sim`), going on to `leg`: the score, the hull (unrepaired) and the
 * selected secondary carried as across a warp, the leg's kills, defeats and chips banked, and in `carry` for the next leg's
 * sim the shield, boost, combo and flawless state, and the sector's loadout as it was armed and left (each
 * secondary's charges and recharge, each module running or cooling down, the nova).
 */
export function foldLeg(run, sim, leg) {
  const { dmg, flight, secondaries, modules, novaArmed } = sim.player;
  return {
    ...run,
    leg,
    score: sim.score,
    kills: run.kills + sim.kills,
    defeated: addDefeats(run.defeated, sim.defeated),
    chips: run.chips + sim.chips,
    hull: dmg.hull,
    slot: sim.player.secondaries[sim.player.selected]?.slot ?? 0,
    carry: {
      shield: dmg.shield, boost: flight.boost, combo: sim.combo, comboTimer: sim.comboTimer, flawless: sim.flawless,
      loadout: sim.loadout, novaArmed,
      secondaries: secondaries.map(({ slot, charges, rechargeT }) => ({ slot, charges, rechargeT })),
      modules: modules.map(({ slot, active, cooldown }) => ({ slot, active, cooldown })),
    },
  };
}

/**
 * What `createSim` needs to build the run's sector as it stands (its leg, in a planet sector): the sector's seed,
 * the sector, and on the surface leg the descent planet's biome and palette (or `biome` in its place, debug).
 */
export function sectorOptions(run, { biome = null } = {}) {
  const seed = run.sectorSeed;
  let surface = null;
  if (run.planet && run.leg === 'surface') {
    const plan = planSector(seed, null, { descent: true });
    const planet = plan.planets[plan.descent];
    surface = biome ? { biome, ground: null } : { biome: planet.type, ground: planet.ground };
  }
  return {
    seed,
    sector: {
      number: run.sector, hull: run.hull, score: run.score, slot: run.slot,
      planet: run.planet, stage: run.planet ? run.leg : null, carry: run.carry,
    },
    surface,
  };
}

/**
 * End the run in `sim`'s sector and bank it: credits = score ÷ 10 (rounded down) + 100 per sector cleared + credit
 * chips; the best score rises unless the run was assisted; what the run defeated is added to the record. Null when
 * the run was already banked.
 */
export function endRun(run, sim, progress) {
  if (run.over) return null;
  const score = sim.score;
  const sectorsCleared = run.sectorsCleared + (sim.cleared ? 1 : 0);
  const fromScore = Math.floor(score / 10);
  const fromSectors = SECTOR_CREDITS * sectorsCleared;
  const fromChips = run.chips + sim.chips;
  const credits = fromScore + fromSectors + fromChips;
  const newBest = !run.assisted && score > progress.best;
  const best = newBest ? score : progress.best;
  return {
    run: { ...run, over: true },
    progress: { ...progress, credits: progress.credits + credits, best, defeated: addDefeats(progress.defeated, addDefeats(run.defeated, sim.defeated)) },
    summary: {
      score, best, newBest, sector: run.sector, sectorsCleared, kills: run.kills + sim.kills, credits,
      fromScore, fromSectors, fromChips, assisted: run.assisted,
    },
  };
}

/**
 * A run summary read back from storage (endRun makes them): amounts as whole numbers of at least 0, the sector at
 * least 1, flags only when true. Null when it is not a record.
 */
export function mergeSummary(saved) {
  if (!isRecord(saved)) return null;
  const n = (k) => cleanAmount(saved[k]);
  return {
    score: n('score'), best: n('best'), newBest: saved.newBest === true, sector: Math.max(1, n('sector')),
    sectorsCleared: n('sectorsCleared'), kills: n('kills'), credits: n('credits'),
    fromScore: n('fromScore'), fromSectors: n('fromSectors'), fromChips: n('fromChips'), assisted: saved.assisted === true,
  };
}
