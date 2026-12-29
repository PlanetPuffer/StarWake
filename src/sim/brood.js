// A Bloom pilot's brood (docs/superpowers/specs/2026-12-07-brood-design.md): named creatures that fly as your wing,
// grow as they feed, and regrow when they fall. Pure: the roster and its rules; broodwing.js makes them ships.
import { createRng, hashSeed } from '../core/rng.js';

export const BROOD_KINDS = Object.freeze(['skimmer', 'veilwing', 'needlefin', 'mimic', 'jelly']);
/** The most that fly: your squadron's slots (ranks.js `squadSlots`). */
export const BROOD_SIZE = 4;
/** How many the brood holds at your `rank` with the Bloom. */
export const broodCapacity = (rank) => (rank >= 9 ? 5 : rank >= 3 ? 4 : 3);
export const NAMES = Object.freeze(['Thresh', 'Sisk', 'Vael', 'Mott', 'Quill', 'Ombre', 'Skarn', 'Ilsh', 'Nettle', 'Huss', 'Rime', 'Silt']);
/** Each temperament is one of the squadron's habits (see wing.js). */
export const TEMPERAMENTS = Object.freeze({ ravenous: 'hunter', territorial: 'guardian', skittish: 'jinker', relentless: 'stubborn', clinging: 'wingmate', spiteful: 'grudge' });
export const STAGES = Object.freeze(['hatchling', 'grown', 'elder']);
/** The food each stage past the first starts at (the pilots' TIER_XP). */
export const STAGE_FOOD = Object.freeze({ grown: 4, elder: 12 });
/** Sectors a fallen creature takes to regrow (the owner's: a few sectors, not runs). */
export const REGROW_SECTORS = 3;

/** A seed of each kind, hatched between runs: your rank with the Bloom it asks, and its price (a seed pod pays it when the brood is full). */
export const SEEDS = Object.freeze({
  skimmer: Object.freeze({ rank: 1, price: 500 }),
  veilwing: Object.freeze({ rank: 2, price: 700 }),
  needlefin: Object.freeze({ rank: 3, price: 900 }),
  mimic: Object.freeze({ rank: 5, price: 1300 }),
  jelly: Object.freeze({ rank: 7, price: 1700 }),
});

/** The odds a kill of a Bloom pilot's leaves a seed pod: about one a run at most. */
export const SEED_DROP = 1 / 400;
/**
 * The seed pods of a sector of `seed` for a Bloom pilot of `rank`: `drop()` at each kill that may leave something is
 * the kind of the pod it leaves, or null; one a sector, of a kind open at that rank, on its own stream.
 */
export function createSeedDrops(seed, rank) {
  const rng = createRng(seed).fork('seed drops'), kinds = BROOD_KINDS.filter((k) => SEEDS[k].rank <= rank);
  let left = kinds.length > 0;
  return {
    drop() {
      if (!left || !rng.chance(SEED_DROP)) return null;
      left = false;
      return rng.pick(kinds);
    },
  };
}

/**
 * Their guns, each kind in its own rhythm: the first three deal the same a second; a mimic holds its fire shut, so it
 * spits harder; a jelly's sting is energy, which eats shields and light ships.
 */
export const BROOD_GUNS = Object.freeze({
  skimmer: Object.freeze({ rate: 4, damage: 9, kind: 'acid' }),
  veilwing: Object.freeze({ rate: 2.5, damage: 14.4, kind: 'acid' }),
  needlefin: Object.freeze({ rate: 6, damage: 6, kind: 'acid' }),
  mimic: Object.freeze({ rate: 3, damage: 13, kind: 'acid' }),
  jelly: Object.freeze({ rate: 2, damage: 15, kind: 'energy' }),
});
/** Damage by stage: the waves grow with what a grown brood or an elder one adds (broodWave). */
export const STAGE_FIRE = Object.freeze({ hatchling: 0.86, grown: 1, elder: 1.22 });
/** Damage by the number flying: three and four spit softer, so a larger brood takes no more of the kills. */
export const BROOD_VOLLEY = Object.freeze([0, 1, 1, 0.94, 0.85]);
/** Hull, in a plain wingman's, by kind and by stage. */
export const KIND_HULL = Object.freeze({ skimmer: 0.3, veilwing: 0.45, needlefin: 0.24, mimic: 0.5, jelly: 0.4 });
export const STAGE_HULL = Object.freeze({ hatchling: 0.8, grown: 1, elder: 1.2 });
/** A jelly is slow: its speeds and its acceleration as a share of your ship's. */
export const JELLY_PACE = 0.75;
/** A mimic lies shut, a rock nothing hunts, until an enemy is this near it. */
export const AMBUSH_REACH = 250;
/** How much larger a sector's waves are with this many creatures flying, all hatchlings (measured: see tests/broodbands.js)… */
export const BROOD_WAVE = Object.freeze([0, 0.12, 0.23, 0.27, 0.27]);
/**
 * …and how much larger again when they are all elders, by their number (as a squadron's veterans weigh: see
 * sectormix.js VETERAN_WAVE); each counts its stage's share of that. As large as the difficulty bands leave room for:
 * with one creature any more ships pass a ceiling (sector 12's attrition), so one brings the same waves at any stage.
 */
export const ELDER_WAVE = Object.freeze([0, 0, 0.02, 0.022, 0.026]);
export const STAGE_SHARE = Object.freeze({ hatchling: 0, grown: 0.5, elder: 1 });
/** How much larger a sector's waves are with a brood of these `stages` flying: what it is worth, by its number and its stages. */
export function broodWave(stages) {
  const n = stages.length;
  return n === 0 ? 0 : BROOD_WAVE[n] + (ELDER_WAVE[n] * stages.reduce((sum, stage) => sum + STAGE_SHARE[stage], 0)) / n;
}
/**
 * How enemies heed them (see ai.js pickQuarry): a creature counts its distance this many times over, and a brood of
 * more than two draws less than one each more: this many creatures' worth by the number flying. So a larger brood is
 * never the worse for drawing fire, nor the ship it flies with.
 */
export const BROOD_SHY = 5;
export const BROOD_HEED = Object.freeze([0, 1, 2, 2.5, 2.5]);
/** How many times over an enemy counts its distance to each of `flying` creatures. */
export const broodShy = (flying) => (BROOD_SHY * flying) / BROOD_HEED[flying];

export const stageOf = (m) => (m.xp >= STAGE_FOOD.elder ? 'elder' : m.xp >= STAGE_FOOD.grown ? 'grown' : 'hatchling');

/** A new hatchling of `kind` under `id`, named (not as one of `names`) and tempered from `rng`. */
function hatchling(id, kind, rng, names, picked) {
  const free = NAMES.filter((n) => !names.includes(n));
  return {
    id, kind, name: rng.pick(free), temperament: rng.pick(Object.keys(TEMPERAMENTS)),
    look: rng.int(1, 1e9), xp: 0, kills: 0, sectors: 0, fallen: 0, regrow: 0, fell: false, picked,
  };
}

/** The brood a Bloom pilot starts with: one skimmer hatchling. */
export const starterBrood = (seed) => [hatchling('brood1', 'skimmer', createRng(seed).fork('brood'), [], true)];

/** `brood` with a seed of `kind` hatched into it, picked while it has one of `slots` free; null when it holds `capacity`. */
export function hatch(brood, kind, seed, { capacity, slots }) {
  if (brood.length >= capacity) return null;
  const n = [1, 2, 3, 4, 5].find((k) => !brood.some((m) => m.id === `brood${k}`));
  const rng = createRng(hashSeed(seed, `hatch ${n} ${kind}`));
  return [...brood, hatchling(`brood${n}`, kind, rng, brood.map((m) => m.name), brood.filter((m) => m.picked).length < slots)];
}

/** The saved or starting brood of `progress`. */
export const broodOf = (progress) => progress.brood ?? starterBrood(progress.shipSeed);

/** Those of `brood` that fly: the picked, up to `slots`, less any still regrowing. */
export const broodFlies = (brood, slots) => brood.filter((m) => m.picked).slice(0, slots).filter((m) => m.regrow === 0 && !m.fell);

/** What a sector is given of them (see run.js sectorOptions). */
export const sectorBrood = (brood, slots) => broodFlies(brood, slots).map((m) => ({ id: m.id, kind: m.kind, name: m.name, temperament: m.temperament, look: m.look, stage: stageOf(m), hide: m.hide ?? 1 }));

/** `brood` with `id` picked or dropped; unchanged when there is no place for it in `slots`. */
export function togglePick(brood, id, slots) {
  const m = brood.find((x) => x.id === id);
  if (!m || (!m.picked && brood.filter((x) => x.picked).length >= slots)) return brood;
  return brood.map((x) => (x === m ? { ...x, picked: !x.picked } : x));
}

/** The sectors `m` sits out to regrow: one less for each level of regrowth bought past the first, never under one; and `sooner` with its ark's gut improved, down to none: it flies in the next. */
export const regrowOf = (m, sooner = 0) => Math.max(1, REGROW_SECTORS - ((m.regrowth ?? 1) - 1)) - sooner;

/**
 * `brood` after what `log` says happened in the sim just flown (`{ flew, fed, fell, regrown, kills }`, or null), and, at a
 * sector's end (`ends`), its feeding and regrowing: one that fell in this sector starts its count whole. One regrown in
 * the Hive-ark's maw (`regrown`, see bayorders.js) lost its food to that fall and sits nothing out, unless it fell again.
 * One that falls regrows as many sectors `sooner` (capitalstate.js capitalPerks).
 */
export function settleBrood(brood, log, ends, sooner = 0) {
  return brood.map((was) => {
    let m = was;
    if (log) {
      const kills = log.kills[m.id] ?? 0;
      if (kills || log.fed.includes(m.id)) m = { ...m, kills: m.kills + kills, ate: true };
      if (log.flew.includes(m.id)) m = { ...m, flew: true };
      const falls = log.fell.filter((id) => id === m.id).length, back = log.regrown.includes(m.id) ? 1 : 0;
      if (falls > 0) m = { ...m, fell: true, fallen: m.fallen + falls, xp: 0, regrow: falls > back ? regrowOf(m, sooner) : 0 };
    }
    if (!ends) return m;
    const { fell, flew, ate, ...kept } = m;
    if (fell) return { ...kept, fell: false };
    if (kept.regrow > 0) return { ...kept, fell: false, regrow: kept.regrow - 1 };
    return flew ? { ...kept, fell: false, sectors: kept.sectors + 1, xp: kept.xp + (ate ? 2 : 1) } : { ...kept, fell: false };
  });
}

const count = (v, max = 1e9) => (Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), max) : 0);

/** What a creature keeps of what you bought, each a level from 1 (none) to its most (see broodshop.js). */
export const BOUGHT = Object.freeze({ hide: 5, regrowth: 3 });

/** `brood` with nothing bought for any of it (see progress.js resetProgress): its food stays, as a pilot's experience. */
export const unboughtBrood = (brood) => brood.map(({ hide, regrowth, ...m }) => m);

/** A saved brood repaired creature by creature; null for none saved, the starting one (`seed`'s) for none that reads. */
export function mergeBrood(saved, seed) {
  if (!Array.isArray(saved)) return null;
  const out = [];
  for (const m of saved) {
    if (out.length === broodCapacity(9) || !/^brood[1-5]$/.test(m?.id) || !BROOD_KINDS.includes(m.kind) || out.some((o) => o.id === m.id)) continue;
    const spare = hatchling(m.id, m.kind, createRng(hashSeed(seed, `merge ${m.id}`)), out.map((o) => o.name), false);
    const bought = Object.entries(BOUGHT).flatMap(([k, max]) => (count(m[k], max) > 1 ? [[k, count(m[k], max)]] : []));
    out.push({
      ...spare,
      name: NAMES.includes(m.name) ? m.name : spare.name,
      temperament: Object.hasOwn(TEMPERAMENTS, m.temperament) ? m.temperament : spare.temperament,
      look: count(m.look) || spare.look,
      xp: count(m.xp), kills: count(m.kills), sectors: count(m.sectors), fallen: count(m.fallen),
      regrow: count(m.regrow, REGROW_SECTORS), picked: m.picked !== false,
      ...Object.fromEntries(bought),
    });
  }
  return out.length ? out : starterBrood(seed);
}
