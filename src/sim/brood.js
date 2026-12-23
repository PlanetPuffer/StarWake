// A Bloom pilot's brood (docs/superpowers/specs/2026-12-07-brood-design.md): named creatures that fly as your wing,
// grow as they feed, and regrow when they fall. Pure: the roster and its rules; broodwing.js makes them ships.
import { createRng, hashSeed } from '../core/rng.js';

export const BROOD_KINDS = Object.freeze(['skimmer', 'veilwing', 'needlefin']);
export const BROOD_SIZE = BROOD_KINDS.length;
export const NAMES = Object.freeze(['Thresh', 'Sisk', 'Vael', 'Mott', 'Quill', 'Ombre', 'Skarn', 'Ilsh', 'Nettle', 'Huss', 'Rime', 'Silt']);
/** Each temperament is one of the squadron's habits (see wing.js). */
export const TEMPERAMENTS = Object.freeze({ ravenous: 'hunter', territorial: 'guardian', skittish: 'jinker', relentless: 'stubborn', clinging: 'wingmate', spiteful: 'grudge' });
export const STAGES = Object.freeze(['hatchling', 'grown', 'elder']);
/** The food each stage past the first starts at (the pilots' TIER_XP). */
export const STAGE_FOOD = Object.freeze({ grown: 4, elder: 12 });
/** Sectors a fallen creature takes to regrow (the owner's: a few sectors, not runs). */
export const REGROW_SECTORS = 3;

/** Their guns: every kind deals the same a second, each in its own rhythm. */
export const BROOD_GUNS = Object.freeze({
  skimmer: Object.freeze({ rate: 4, damage: 9, kind: 'acid' }),
  veilwing: Object.freeze({ rate: 2.5, damage: 14.4, kind: 'acid' }),
  needlefin: Object.freeze({ rate: 6, damage: 6, kind: 'acid' }),
});
/** Damage by stage. */
export const STAGE_FIRE = Object.freeze({ hatchling: 0.75, grown: 1, elder: 1.25 });
/** Hull, in a plain wingman's, by kind and by stage. */
export const KIND_HULL = Object.freeze({ skimmer: 0.8, veilwing: 1.2, needlefin: 0.6 });
export const STAGE_HULL = Object.freeze({ hatchling: 0.8, grown: 1, elder: 1.2 });
/** How much larger a sector's waves are with this many creatures flying (measured: see tests/broodbands.test.js). */
export const BROOD_WAVE = Object.freeze([0, 0.096, 0.2, 0.275]);
/** An enemy counts its distance to a creature this many times over (see ai.js pickQuarry), so it takes you, or a ship of your side, long before. */
export const BROOD_SHY = 6;

export const stageOf = (m) => (m.xp >= STAGE_FOOD.elder ? 'elder' : m.xp >= STAGE_FOOD.grown ? 'grown' : 'hatchling');

const idOf = (i) => `brood${i + 1}`;

/** The brood a Bloom pilot starts with: a hatchling of each kind, named and tempered from `seed`, the first two picked. */
export function starterBrood(seed) {
  const rng = createRng(seed).fork('brood');
  const names = [...NAMES], moods = Object.keys(TEMPERAMENTS);
  return BROOD_KINDS.map((kind, i) => ({
    id: idOf(i), kind, name: names.splice(rng.int(0, names.length - 1), 1)[0], temperament: rng.pick(moods),
    look: rng.int(1, 1e9), xp: 0, kills: 0, sectors: 0, fallen: 0, regrow: 0, fell: false, picked: i < 2,
  }));
}

/** The saved or starting brood of `progress`. */
export const broodOf = (progress) => progress.brood ?? starterBrood(progress.shipSeed);

/** Those of `brood` that fly: the picked, up to `slots`, less any still regrowing. */
export const broodFlies = (brood, slots) => brood.filter((m) => m.picked).slice(0, slots).filter((m) => m.regrow === 0 && !m.fell);

/** What a sector is given of them (see run.js sectorOptions). */
export const sectorBrood = (brood, slots) => broodFlies(brood, slots).map((m) => ({ id: m.id, kind: m.kind, name: m.name, temperament: m.temperament, look: m.look, stage: stageOf(m) }));

/** `brood` with `id` picked or dropped; unchanged when there is no place for it in `slots`. */
export function togglePick(brood, id, slots) {
  const m = brood.find((x) => x.id === id);
  if (!m || (!m.picked && brood.filter((x) => x.picked).length >= slots)) return brood;
  return brood.map((x) => (x === m ? { ...x, picked: !x.picked } : x));
}

/**
 * `brood` after what `log` says happened in the sim just flown (`{ flew, fed, fell, kills }`, or null), and, at a
 * sector's end (`ends`), its feeding and regrowing: one that fell in this sector starts its count whole.
 */
export function settleBrood(brood, log, ends) {
  return brood.map((was) => {
    let m = was;
    if (log) {
      const kills = log.kills[m.id] ?? 0;
      if (kills || log.fed.includes(m.id)) m = { ...m, kills: m.kills + kills, ate: true };
      if (log.flew.includes(m.id)) m = { ...m, flew: true };
      if (log.fell.includes(m.id)) m = { ...m, fell: true, fallen: m.fallen + 1, xp: 0, regrow: REGROW_SECTORS };
    }
    if (!ends) return m;
    const { fell, flew, ate, ...kept } = m;
    if (fell) return { ...kept, fell: false };
    if (kept.regrow > 0) return { ...kept, fell: false, regrow: kept.regrow - 1 };
    return flew ? { ...kept, fell: false, sectors: kept.sectors + 1, xp: kept.xp + (ate ? 2 : 1) } : { ...kept, fell: false };
  });
}

const count = (v, max = 1e9) => (Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), max) : 0);

/** A saved brood repaired member by member over the one `seed` starts; null for none saved. */
export function mergeBrood(saved, seed) {
  if (!Array.isArray(saved)) return null;
  return starterBrood(seed).map((start) => {
    const m = saved.find((x) => x?.id === start.id && x.kind === start.kind);
    if (!m) return start;
    return {
      ...start,
      name: NAMES.includes(m.name) ? m.name : start.name,
      temperament: Object.hasOwn(TEMPERAMENTS, m.temperament) ? m.temperament : start.temperament,
      look: count(m.look) || start.look,
      xp: count(m.xp), kills: count(m.kills), sectors: count(m.sectors), fallen: count(m.fallen),
      regrow: count(m.regrow, REGROW_SECTORS), picked: m.picked !== false,
    };
  });
}
