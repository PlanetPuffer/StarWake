// Named pilots (the war design, §2). Each side at war holds a roster of ROSTER_SIZE: a name and a callsign from that
// side's own pools, a role (one that can carry a kit: it now chooses only their habit, the rival flights design, §9),
// four traits that change how they fly and one signature habit, their experience (which gives their tier and grows
// their traits) and their record. A rival's kit and tier are never saved: both follow from the pilot's own seed and
// experience, so a pilot who rises a tier is re-kitted from the same seed. Pure data; the campaign (campaign.js) holds
// the rosters and settles them when a run is banked, the world (world.js) flies a rival by `rivalFlying` and a squadron
// mate by `pilotFlying`.
import { createRng, hashSeed } from '../core/rng.js';
import { KITS, gunsAtTier, planKit } from './kits.js';
import { MAX_LEVEL, MIN_LEVEL } from './arsenal.js';
import { mergeDeeds } from './memory.js';
import { lastStand, mergeNemesis, mergeTrust, setTrust, QUARTER } from './story.js';

export const ROSTER_SIZE = 8;

/** A pilot's tier from experience: a rookie (below an elite), a regular (an elite), a veteran (a bounty's ace). */
export const TIERS = Object.freeze(['rookie', 'regular', 'veteran']);
/** The experience each tier is reached at. Nothing past the veteran: growth there shows in the traits alone. */
export const TIER_XP = Object.freeze({ regular: 4, veteran: 12 });
export const tierOf = (xp) => (xp >= TIER_XP.veteran ? 'veteran' : xp >= TIER_XP.regular ? 'regular' : 'rookie');
/**
 * The level a named pilot's kit and upgrades fly at by tier, on either side: a squadron mate's (squadron.js
 * MATE_LEVEL) and a rival's (see rivalKit, squadron.js rivalToughness).
 */
export const TIER_LEVEL = Object.freeze({ rookie: 1, regular: 3, veteran: 5 });

/** The traits: aim, how close and how long they press, when they break off hurt, how fast they answer a threat. */
export const TRAIT_IDS = Object.freeze(['accuracy', 'aggression', 'nerve', 'reflexes']);
/** A fresh pilot's traits are drawn evenly in this range… */
export const TRAIT_BASE = Object.freeze([0.15, 0.7]);
/** …and each point of experience adds this to every one of them, up to 1. */
export const TRAIT_GROWTH = 0.025;

/** A pilot's traits now: their own, grown by their experience (see TRAIT_GROWTH). */
export function traitsOf(p) {
  const grow = TRAIT_GROWTH * p.xp;
  return Object.fromEntries(TRAIT_IDS.map((t) => [t, Math.min(1, p.traits[t] + grow)]));
}

/**
 * The signature habits, each in words and with the roles that can fly it (see ai.js for what each does as a rival,
 * wing.js on your wing): they come to the aid of a ship of their side under fire (a rival goes for whoever last hurt
 * one of their wingmates, a squadron mate for whoever is shooting at you); the quarry is whoever hurt them last; you
 * are counted nearer than anyone else; they weave while you sit on their tail; they never break off hurt, whatever
 * their nerve; they keep close to a ship of their side. The guardian took the opener's place and roles (squad voices),
 * so a seed draws the same pilots it did; a saved opener is a guardian (see mergePilot).
 */
export const HABITS = Object.freeze({
  guardian: Object.freeze({ words: 'Goes for whoever is hurting a wingmate', roles: Object.freeze(['dart', 'strafer', 'gunboat', 'minelayer', 'rammer', 'shielder']) }),
  grudge: Object.freeze({ words: 'Hunts whoever hurt them last', roles: Object.freeze(['dart', 'strafer', 'rammer', 'gunboat', 'frigate']) }),
  hunter: Object.freeze({ words: 'Comes for you above anyone else', roles: Object.freeze(['dart', 'strafer', 'rammer', 'gunboat', 'frigate']) }),
  jinker: Object.freeze({ words: 'Jinks hard with you on their tail', roles: Object.freeze(Object.keys(KITS)) }),
  stubborn: Object.freeze({ words: 'Never breaks off, however hurt', roles: Object.freeze(Object.keys(KITS)) }),
  wingmate: Object.freeze({ words: 'Sticks close to a wingmate', roles: Object.freeze(Object.keys(KITS)) }),
});
export const HABIT_IDS = Object.freeze(Object.keys(HABITS));
/** The habits a pilot of `role` may fly. */
export const habitsFor = (role) => HABIT_IDS.filter((h) => HABITS[h].roles.includes(role));

/**
 * How often each kit role is drawn for a pilot: as the waves held them when a named pilot was met in a lone elite's
 * seat, kept so a seed draws the same pilots (a role now chooses only the habits open to them).
 */
const ROLE_WEIGHTS = Object.freeze([['dart', 3], ['strafer', 3], ['gunboat', 1.5], ['sniper', 1.5], ['frigate', 1.5], ['minelayer', 1], ['rammer', 1], ['shielder', 0.5]]);

/** A fresh cast: one veteran, five regulars and two rookies, at these experiences (drawn evenly between). */
const CAST = Object.freeze([[12, 16], [4, 9], [4, 9], [4, 9], [4, 9], [4, 9], [0, 2], [0, 2]]);

/**
 * Each side's names, in its flavour, all made up: the Compact's light and courtly (the core worlds' council), its
 * callsigns sky and instrument words; the Hegemony's hard and old-world (the shipyard empire), its callsigns forge and
 * dockyard words. None is a bounty ace's or a wingman's.
 */
export const NAMES = Object.freeze({
  compact: Object.freeze({
    given: Object.freeze([
      'Aleran', 'Bressa', 'Caelin', 'Davren', 'Emberly', 'Feris', 'Gaiane', 'Hollin', 'Iolen', 'Jessamy', 'Kaelan', 'Lisette',
      'Maren', 'Nerissa', 'Orlan', 'Pell', 'Quessa', 'Rovan', 'Sarel', 'Tamsin', 'Ulrin', 'Vessa', 'Wynna', 'Ysolde',
      'Zarel', 'Anselm', 'Brielle', 'Corin', 'Delphine', 'Evander', 'Faye', 'Idrel', 'Junia', 'Lorne', 'Mireille', 'Neve',
      'Oriel', 'Rhosyn', 'Solene', 'Tavish', 'Verity', 'Adair', 'Bastien', 'Calla', 'Dorian', 'Elsin', 'Linnea', 'Sevrin',
    ]),
    family: Object.freeze([
      'Aldermoor', 'Brightvale', 'Castavel', 'Dunmere', 'Evenhall', 'Fairmont', 'Glasswell', 'Halvery', 'Ivescombe', 'Jessaril',
      'Kestwell', 'Lanterne', 'Merrow', 'Novaline', 'Orrisford', 'Pellamar', 'Quillfeather', 'Rosmere', 'Silverdale', 'Talmont',
      'Valcourt', 'Westerly', 'Ystrel', 'Amberlin', 'Belcanto', 'Cirrane', 'Delacorte', 'Estrevan', 'Farlane', 'Gentrell',
      'Hessaly', 'Lucerne', 'Meridel', 'Navarre', 'Ostrand', 'Pemmerly', 'Rainier', 'Solvane', 'Tessaril', 'Varenne',
      'Whitlock', 'Arcadi', 'Bellamy', 'Daventry', 'Esterhal', 'Morrance', 'Seraline', 'Tallowin',
    ]),
    callsigns: Object.freeze([
      'LUMEN', 'SPARROW', 'CIRRUS', 'VESPER', 'AZURE', 'GLINT', 'HERON', 'LARK', 'QUILL', 'SEXTANT', 'COMPASS', 'HALCYON',
      'SOLACE', 'ZEPHYR', 'NIMBUS', 'LODESTAR', 'PLUMB', 'ARGENT', 'TIDEMARK', 'BEACON', 'CANDLE', 'FATHOM', 'GOSSAMER', 'HALO',
      'IVORY', 'JUBILEE', 'KITE', 'LANTERN', 'MIRROR', 'NOCTURNE', 'OPAL', 'PILGRIM', 'QUASAR', 'RIDGE', 'STILT', 'TERCEL',
      'UMBER', 'VALE', 'WILLOW', 'XENON', 'YARROW', 'ZENITH', 'ALBA', 'CHIME', 'DOVE', 'ASTRAL', 'CORONET', 'SEAGLASS',
    ]),
  }),
  hegemony: Object.freeze({
    given: Object.freeze([
      'Aldrek', 'Brannoc', 'Corvek', 'Dagny', 'Edrik', 'Falka', 'Garrod', 'Halvor', 'Ilse', 'Jorund', 'Kasmir', 'Ludmila',
      'Magnar', 'Nadezh', 'Oskel', 'Petra', 'Radomir', 'Sigrun', 'Tavik', 'Ulla', 'Vadim', 'Wenzel', 'Yarik', 'Zdenka',
      'Anselk', 'Borek', 'Dagmar', 'Eskil', 'Frida', 'Grevan', 'Helka', 'Imre', 'Jarek', 'Katrin', 'Leszek', 'Mirek',
      'Nils', 'Orsolya', 'Pavla', 'Roald', 'Stanek', 'Teodor', 'Ursel', 'Valka', 'Wilmar', 'Zoran', 'Branka', 'Kolya',
    ]),
    family: Object.freeze([
      'Ashgrave', 'Brennhardt', 'Coldiron', 'Drakeholm', 'Eisvald', 'Feldmark', 'Grimholt', 'Hammerlund', 'Ironvale', 'Jagerstahl',
      'Kolvane', 'Lindqvar', 'Morrowgast', 'Nordhalm', 'Oberlake', 'Pfennring', 'Quarrick', 'Rotholm', 'Stahlberg', 'Thornvald',
      'Ulmgard', 'Vossberg', 'Ystrom', 'Zarnow', 'Amsel', 'Brodeck', 'Carvak', 'Dornhalt', 'Eskeland', 'Faltrum',
      'Gravenor', 'Hollstein', 'Korvath', 'Malkov', 'Narvek', 'Prazek', 'Radek', 'Tarnak', 'Ulvik', 'Wolkan',
      'Zelen', 'Brask', 'Gorrund', 'Hadrask', 'Kettleborn', 'Molvar', 'Strakhov', 'Vendel',
    ]),
    callsigns: Object.freeze([
      'ANVIL', 'CINDER', 'FORGE', 'HAMMER', 'IRONSIDE', 'KILN', 'MAUL', 'PISTON', 'RIVET', 'SLAG', 'TONGS', 'VISE',
      'BRASS', 'CAST', 'DRAYMAN', 'FLUX', 'GANTRY', 'HAWSER', 'INGOT', 'JACKSTAY', 'KEEL', 'LATHE', 'MANTLE', 'NAIL',
      'OXIDE', 'PYRE', 'QUENCH', 'RAMPART', 'SMELT', 'TEMPER', 'UNDERTOW', 'BELLOWS', 'WRECKER', 'YOKE', 'ZINC', 'BASTION',
      'CRUCIBLE', 'DREDGE', 'FOUNDRY', 'GRAPNEL', 'HALBERD', 'BOLT', 'CLINKER', 'SPANNER', 'TINDER', 'GIRDER', 'SLEDGE', 'CHAINS',
    ]),
  }),
});

/** A pilot's name, given and family: the name that is never reused while it is remembered. */
export const fullName = (p) => `${p.given} ${p.family}`;

/**
 * A rival's kit at `tier` from their `seed` (the rival flights design, §4): a squadron mate's rule (squadron.js mateKit)
 * from the rival pool (kits.js RIVAL_KIT: no lance or penetrator), at the tier's TIER_LEVEL, with the new guns the tier
 * opens (kits.js gunsAtTier); a rookie's has no module, as a rookie mate's has none. On a fork of its own, drawn afresh
 * at each tier, so it rises with them.
 */
export function rivalKit(seed, tier) {
  const kit = planKit(createRng(seed).fork(`rival kit ${tier}`), 'rival', null, gunsAtTier(tier));
  return { ...kit, level: TIER_LEVEL[tier], module: tier === 'rookie' ? null : kit.module };
}
/** A rival's kit now: their tier's (see rivalKit). */
export const kitOf = (p) => rivalKit(p.seed, tierOf(p.xp));

const pickWeighted = (rng, weights) => {
  let x = rng.next() * weights.reduce((n, [, w]) => n + w, 0);
  for (const [id, w] of weights) if ((x -= w) < 0) return id;
  return weights[weights.length - 1][0];
};

/**
 * A record with nothing in it: runs flown, kills, times downed, and with you: kills of you, times you downed them, and
 * the runs they launched on your wing as a squadron mate (`wing`), which they remember once you fly for the other side.
 */
const newRecord = () => ({ runs: 0, kills: 0, downed: 0, you: { kills: 0, downed: 0, wing: 0 } });

/**
 * Whether pilot `p` has a history with you: they downed you, you downed them or let them go, or they flew on your wing. One of the
 * side you fight with a history is a rival of yours (campaign.js castFor). (A pilot lost is notable for a fight with
 * you, not for flying on your wing: see settlePilots.)
 */
export const hasHistory = (p) => p.record.you.kills + p.record.you.downed + p.record.you.wing + (p.record.you.let ?? 0) > 0;

/**
 * A fresh pilot from `seed` for `side`, with `id` and `xp`: a name not in `taken` (names in use or remembered) and a
 * callsign none of `roster` flies, a role (ROLE_WEIGHTS) and a habit no pilot of `roster` already pairs with it, and
 * traits drawn in TRAIT_BASE. Nothing flown.
 */
export function makePilot(seed, side, { id, xp, taken, roster }) {
  const rng = createRng(seed);
  const pools = NAMES[side];
  let given, family;
  do {
    given = rng.pick(pools.given);
    family = rng.pick(pools.family);
  } while (taken.includes(`${given} ${family}`));
  const callsigns = pools.callsigns.filter((c) => !roster.some((p) => p.callsign === c));
  const callsign = rng.pick(callsigns);
  const free = (role) => habitsFor(role).filter((h) => !roster.some((p) => p.role === role && p.habit === h));
  const roles = ROLE_WEIGHTS.filter(([role]) => free(role).length > 0);
  const role = pickWeighted(rng, roles);
  const habit = rng.pick(free(role));
  const traits = Object.fromEntries(TRAIT_IDS.map((t) => [t, rng.range(...TRAIT_BASE)]));
  return { id, seed, side, given, family, callsign, role, habit, traits, xp, out: 0, record: newRecord() };
}

/**
 * What you have put into a pilot of your side (squadron upgrades, see squadron.js MATE_TRACKS), each track's level, 1
 * (none) to its UPGRADE_MAX: their wing kit bought (the least they fly at), their armour, their ejection seat (see
 * SEAT_STEP) and their field medic (see MEDIC_STEP). Kept on the pilot record (`upgrades`), which has none until one is
 * bought, so it goes where the pilot goes: kept while they recover, carried to the next front, lost with them if they
 * are killed. (Training, the other track, is experience: see squadron.js buyMate.)
 */
export const UPGRADE_MAX = Object.freeze({ kit: MAX_LEVEL, armour: MAX_LEVEL, seat: MAX_LEVEL, medic: 3 });
export const NO_UPGRADES = Object.freeze(Object.fromEntries(Object.keys(UPGRADE_MAX).map((k) => [k, MIN_LEVEL])));
/** Pilot `p`'s upgrades (NO_UPGRADES for none; a track not bought at level 1). */
export const upgradesOf = (p) => (p.upgrades ? { ...NO_UPGRADES, ...p.upgrades } : NO_UPGRADES);
/** Each level of a pilot's ejection seat past 1 adds this to their odds of living through being downed (see lives). */
export const SEAT_STEP = 0.08;
/** Each level of a pilot's field medic past 1 takes this many runs off their recovery (never under a run). */
export const MEDIC_STEP = 1;

/** A saved pilot's upgrades, repaired: each a whole level from 1 to its UPGRADE_MAX (else 1); undefined for none bought. */
function mergeUpgrades(saved) {
  if (!isRecord(saved)) return undefined;
  const level = (n, most) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(most, Math.max(MIN_LEVEL, Math.floor(n))) : MIN_LEVEL);
  const u = Object.fromEntries(Object.entries(UPGRADE_MAX).map(([k, most]) => [k, level(saved[k], most)]));
  return Object.values(u).some((n) => n > MIN_LEVEL) ? u : undefined;
}
/** Pilot `p` with nothing bought for them (progress.js resetProgress). */
export const unbought = ({ upgrades, ...p }) => p;

/** A pilot's id from its seed: short, and the same wherever it is drawn. */
const idOf = (seed) => `p${seed.toString(36)}`;

/**
 * A fresh cast of ROSTER_SIZE for `side` from campaign seed `seed` (see CAST): `{ pilots, made }`, `made` the count of
 * pilots the campaign has drawn so far (each new pilot's seed comes from it) after these. No name in `taken`. The
 * veterans `kept` from the last front come first, in place of the cast's first places (its veteran, then regulars).
 */
export function newRoster(seed, side, { made, taken, kept = [] }) {
  const pilots = [...kept];
  CAST.slice(kept.length).forEach(([lo, hi], i) => {
    const s = hashSeed(seed, 'pilot', side, made + i);
    const xp = createRng(s).fork('xp').int(lo, hi);
    pilots.push(makePilot(s, side, { id: idOf(s), xp, taken: [...taken, ...pilots.map(fullName)], roster: pilots }));
  });
  return { pilots, made: made + CAST.length - kept.length };
}

/** A rookie for `side`, the campaign's `made`th pilot from seed `seed`, to fill a place on `roster` (see makePilot). */
export function newRookie(seed, side, made, taken, roster) {
  const s = hashSeed(seed, 'pilot', side, made);
  return makePilot(s, side, { id: idOf(s), xp: 0, taken, roster });
}

/**
 * How a pilot of `traits` flies (see ai.js and the world), each a multiplier on an elite's own number, 1 at a trait
 * of 1: so a pilot flies at most as an elite of their tier does today, and their traits say how far short of it.
 * - `spread`, their shots' spread (accuracy: up to 1.8×), and `lead`, how much of a target's motion they lead (0.6 to 1);
 * - `press`, how far off they hold and how long they wait between passes (aggression: up to 1.6×);
 * - `breakAt`, the share of their hull below which they break off for a while (nerve: up to half; 0 never);
 * - `react`, how long they take to answer a missile with their flares (reflexes: up to 3×), `repick` how long
 *   before they rethink their quarry (up to 2×), `lock` how long their seeker locks (up to 1.4×).
 */
export function pilotFlying({ accuracy, aggression, nerve, reflexes }) {
  return {
    spread: 1 + 0.8 * (1 - accuracy), lead: 0.6 + 0.4 * accuracy,
    press: 1 + 0.6 * (1 - aggression),
    breakAt: 0.5 * (1 - nerve),
    react: 1 + 2 * (1 - reflexes), repick: 1 + (1 - reflexes), lock: 1 + 0.4 * (1 - reflexes),
  };
}

/**
 * How a rival of `traits` flies (the rival flights design, §4), on pilotFlying's multipliers but on a map of its own: a
 * trait of 0.5 flies as a plain elite does (every multiplier 1, never breaking off), above it better and below it worse,
 * by RIVAL_MAP's slope per trait from 0.5. A rival's `lead` is at most 1 (a plain elite's full lead), less below 0.5;
 * their nerve breaks them off hurt only below 0.5 (`breakAt` up to half of RIVAL_MAP.breakAt at a nerve of 0). Your
 * mates fly pilotFlying, untouched (for a mate a trait of 1 is a perfect shot, a different scale).
 */
export const RIVAL_MAP = Object.freeze({ spread: 1.6, lead: 0.8, press: 0.6, breakAt: 1, react: 1.2, repick: 0.6, lock: 0.4 });
export function rivalFlying({ accuracy, aggression, nerve, reflexes }) {
  const m = RIVAL_MAP, a = accuracy - 0.5, g = aggression - 0.5, r = reflexes - 0.5;
  return {
    spread: 1 - m.spread * a, lead: 1 + m.lead * Math.min(0, a),
    press: 1 - m.press * g,
    breakAt: m.breakAt * Math.max(0, 0.5 - nerve),
    react: 1 - m.react * r, repick: 1 - m.repick * r, lock: 1 - m.lock * r,
  };
}

/**
 * A bounty's ace flies at this in every trait on the rival's map, a veteran's mean where a plain elite flies at 0.5, and
 * comes for you above anyone else (the bounty ace design, §2): the same in every sector (its kit is what rises).
 */
export const ACE_TRAIT = 0.8;
/** How an ace flies (see wing.js createFlying): ACE_TRAIT in all four traits, a hunter. */
export const ACE_FLYING = Object.freeze({ traits: Object.freeze(Object.fromEntries(TRAIT_IDS.map((t) => [t, ACE_TRAIT]))), habit: 'hunter' });
/**
 * An ace's dodge by its sector's place on the difficulty curve, as its kit's is: none before `from`, where few pilots
 * have much upgraded, then its rest between two dodges `rest` times a rival's, easing evenly to a rival's own at `full`.
 */
export const ACE_DODGE = Object.freeze({ from: 4, full: 8, rest: 9 });
/** How many times a rival's an ace in sector `s` rests between dodges (wing.js createDodge's `pace`), or null for one that never dodges. */
export function aceDodgeAt(s) {
  const { from, full, rest } = ACE_DODGE;
  return s < from ? null : 1 + ((rest - 1) * Math.max(0, full - s)) / (full - from);
}

const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isU32 = (n) => Number.isInteger(n) && n >= 0 && n < 2 ** 32;
const whole = (n) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
/** The longest a saved given name, family name or callsign may be. */
export const NAME_MAX = 40;
const named = (s) => typeof s === 'string' && s.length > 0 && s.length <= NAME_MAX;
/** A downed pilot who lives is out this many runs recovering (drawn evenly), then returns in a new ship (see settlePilots)… */
export const RECOVERY = Object.freeze([1, 3]);
/**
 * …but a rival you shot down, this many (the rival flights design, §5: the owner's of 2026-12-08, a rival shot down
 * counts for more in the war, with campaign.js MOVES.rivalDowned). Measured in tests/warpace.test.js.
 */
export const RIVAL_RECOVERY = Object.freeze([5, 7]);
/**
 * One downed in a squadron duel, yours or theirs, this many, so they miss the next run: a duel puts more of both rosters
 * down than a sector does, and they stay manned over a war so (the squadron duel design, §5; tests/warpace.test.js).
 */
export const DUEL_RECOVERY = Object.freeze([1, 1]);
/** The most runs a downed pilot is out recovering (see campaign.js). */
export const RECOVERY_MAX = Math.max(RECOVERY[1], RIVAL_RECOVERY[1]);

/** The run a pilot last launched with you, from whatever was saved: see settlePilots `last`; undefined for none. */
function mergeLast(saved) {
  if (!isRecord(saved) || !['home', 'downed'].includes(saved.fate)) return undefined;
  return { fate: saved.fate, up: saved.up === true, saw: saved.saw === true };
}

/**
 * A saved pilot of `side`, repaired field by field, or null with no id, no name or callsign, or no kit role: its seed
 * (else one from its id), each trait clamped to 0 to 1 (0.4 where it is not a number), its habit one its role flies
 * (else the role's first; a save's opener, the habit the guardian replaced, a guardian), its experience whole, its
 * runs out recovering whole and at most RECOVERY_MAX, its record whole numbers (the runs on your wing 0 for a save
 * from before they were kept; the times you let them go, and the `debt` that left, only where there are any), its upgrades as mergeUpgrades repairs them (none for a save from before them), its last run with you (`last`, none for a save from before it), its deeds (memory.js; none likewise) its title as your nemesis and its trust in you (story.js; none likewise).
 */
export function mergePilot(saved, side) {
  if (!isRecord(saved) || !named(saved.id) || !named(saved.given) || !named(saved.family) || !named(saved.callsign) || !Object.hasOwn(KITS, saved.role)) return null;
  const t = isRecord(saved.traits) ? saved.traits : {};
  const r = isRecord(saved.record) ? saved.record : {};
  const you = isRecord(r.you) ? r.you : {};
  const habit = saved.habit === 'opener' ? 'guardian' : saved.habit;
  const upgrades = mergeUpgrades(saved.upgrades), last = mergeLast(saved.last), deeds = mergeDeeds(saved.deeds), nemesis = mergeNemesis(saved.nemesis), trust = mergeTrust(saved.trust);
  return {
    id: saved.id, seed: isU32(saved.seed) ? saved.seed : hashSeed(saved.id), side,
    given: saved.given, family: saved.family, callsign: saved.callsign, role: saved.role,
    habit: habitsFor(saved.role).includes(habit) ? habit : habitsFor(saved.role)[0],
    traits: Object.fromEntries(TRAIT_IDS.map((k) => [k, typeof t[k] === 'number' && Number.isFinite(t[k]) ? Math.max(0, Math.min(1, t[k])) : 0.4])),
    xp: whole(saved.xp), out: Math.min(RECOVERY_MAX, whole(saved.out)),
    record: {
      runs: whole(r.runs), kills: whole(r.kills), downed: whole(r.downed),
      you: { kills: whole(you.kills), downed: whole(you.downed), wing: whole(you.wing), ...(whole(you.let) ? { let: whole(you.let) } : {}) },
    },
    ...(saved.debt === true ? { debt: true } : {}),
    ...(upgrades ? { upgrades } : {}),
    ...(last ? { last } : {}),
    ...(deeds ? { deeds } : {}),
    ...(nemesis ? { nemesis } : {}),
    ...(trust ? { trust } : {}),
  };
}

/**
 * A saved roster of `side`, repaired: each pilot as mergePilot repairs them, one repeating an id, a name or a callsign
 * before it, or an id in `ids` (the other side's), dropped, at most ROSTER_SIZE kept, and any place left filled by a
 * rookie, the campaign's `made`th pilot on from campaign seed `seed` (as settlePilots draws them, so none repeats a pilot
 * drawn before), none taking a name in `taken`: a roster is always eight. `{ pilots, made }`, `made` the count after
 * these.
 */
export function mergeRoster(saved, side, { seed, made, taken, ids = [] }) {
  const pilots = [];
  for (const s of Array.isArray(saved) ? saved : []) {
    const p = mergePilot(s, side);
    if (!p || pilots.length >= ROSTER_SIZE || ids.includes(p.id)) continue;
    if (pilots.some((q) => q.id === p.id || fullName(q) === fullName(p) || q.callsign === p.callsign)) continue;
    if (pilots.some((q) => q.nemesis)) delete p.nemesis; // one a side
    pilots.push(p);
  }
  let n = made;
  while (pilots.length < ROSTER_SIZE) pilots.push(newRookie(seed, side, n++, [...taken, ...pilots.map(fullName)], pilots));
  return { pilots, made: n };
}

/** Experience: every active pilot each banked run (they fight somewhere on the front)… */
export const RUN_XP = 1;
/** …more for a rival who met you and lived… */
export const MET_XP = 1;
/** …and for each kill, more for a kill of you. */
export const KILL_XP = 1;
export const YOU_XP = 2;
/**
 * A downed pilot lives on these odds by how their ship was lost (one that burns, or one that breaks up at once), and
 * SURVIVE_NERVE more at a nerve of 1. A rival lives RIVAL_EDGE more often than your pilot would, at most RIVAL_MOST
 * (the rival flights design, §5: the owner's, pilots that die are replaced, but they live more often). A survivor is
 * out RECOVERY runs (RIVAL_RECOVERY for a rival you shot down; DUEL_RECOVERY for anyone shot down in a duel).
 */
export const SURVIVE = Object.freeze({ burned: 0.6, brokeUp: 0.25 });
export const SURVIVE_NERVE = 0.35;
export const RIVAL_EDGE = 0.2;
export const RIVAL_MOST = 0.9;
/**
 * Your side's pilots fight elsewhere on the front: each one flying is downed with these odds a banked run. The rival's
 * are downed only by you, so a pilot who downs none loses the war (measured in tests/warpace.test.js, with PILOT_PUSH
 * and campaign.js MOVES.rivalDowned; 0.1 before the rival flights, and again 0.11 with them).
 */
export const RECKONING = 0.11;

/**
 * What a run has met (`{ [id]: { downed, killedYou, kills } }`, see settlePilots) with a sector's or leg's log `log`
 * (world.js `pilotLog`) folded in: kills add up, and a kill of you or a downing, once logged, stands, as do what the
 * log says of them for their deeds (memory.js: `felled`, `flight`) and a mate's trust in you, the latest (story.js).
 */
export function foldMet(met, log) {
  const out = { ...met };
  for (const [id, m] of Object.entries(log)) {
    if (m.reserve) continue; // a duel's unnamed pilot (duel.js): on no roster, so on no books
    const had = out[id];
    out[id] = had ? { ...had, ...m, downed: m.downed ?? had.downed, killedYou: had.killedYou || m.killedYou, kills: had.kills + m.kills } : { ...m };
    if (had?.duelXp) out[id].duelXp = had.duelXp + (m.duelXp ?? 0);
  }
  return out;
}

/** Who flew with `war`'s run (its `squadron`, `hires`: see run.js createRun) by what it `met`: the squadron it launched with, and the pilots hired since. */
export const flewWith = ({ squadron = [], hires = [] }, met) => [...squadron, ...hires.filter((m) => met[m.id]?.hired)];

/**
 * A pilot with traits now `traits` and ejection seat `seat`, a `rival` or one of yours, lives through losing a ship
 * `how`, on `rng` (see SURVIVE, RIVAL_EDGE, SEAT_STEP).
 */
function lives(rng, how, traits, { rival, seat }) {
  const odds = SURVIVE[how] + SURVIVE_NERVE * traits.nerve + SEAT_STEP * (seat - MIN_LEVEL);
  return rng.chance(rival ? Math.min(RIVAL_MOST, odds + RIVAL_EDGE) : Math.min(1, odds));
}

/** `p` with a record and traits of its own, to change. */
const copyPilot = (p) => ({ ...p, traits: { ...p.traits }, record: { ...p.record, you: { ...p.record.you } } });

/**
 * Settle a banked run into `rosters` (`{ [side]: [pilot] }`) for a run flown for `side` against `rival`, with `met`
 * (`{ [id]: { downed: null | { how, by }, killedYou, kills } }`, the rival pilots it met and the mates who flew a
 * sector with you, see world.js), `squadron` the ids of your side's pilots who flew with the run (your squadron, and any hired
 * on the way: see flewWith), drawing from `rng`; new pilots are the campaign's `made`th on from `seed`, none taking a name in
 * `taken`. `perks` are the flown side's rank perks (ranks.js): `recovery` comes off its pilots' recovery (never under a
 * run) and `rookies` is the tier its rookies arrive at. A pilot of the flown side lives more often by their ejection
 * seat and recovers sooner by their field medic (see upgradesOf). In order, for each side:
 * - a pilot recovering counts down a run, and flies none;
 * - each mate of yours who launched with the run (not recovering) counts a run on your wing (`record.you.wing`), and
 *   keeps how it went (`last`: `fate` 'home' or 'downed', `up` a tier reached in it, `saw` whether they were still
 *   flying as you were shot down, the run ending so (`fell`)), which they speak of the next time out (voices/facts.js), unless they were fit and left behind since;
 * - each rival met, and each mate of yours with a sector's log: their kills (a rival's of your wing and you, a mate's
 *   of the enemy) and kills of you, and if downed (by you or not) the survival roll (see lives: a rival's is kinder), a survivor out
 *   RECOVERY runs (see SURVIVE for the others), one brought home by the shuttle or your capital's ward (`downed.fetched`, see rescue.js and world.js downPilot) with
 *   no roll and out one run, the dead replaced at once by a rookie with a fresh name; one who lived gains MET_XP;
 * - a rival you let go (story.js QUARTER: their log's `let`) is out QUARTER.out runs and owes you (`debt`) until the next
 *   time they meet you (`paid`);
 * - a rival shot down in a fleet battle (their log's `downed.battle`) makes no roll and misses no run: the battle counts
 *   once (the fleet war design, §7);
 * - your nemesis (story.js: a rival's `nemesis`) makes no roll: they live, whoever downed them, until your last victory
 *   over them, which ends them (asleep, on your own side, they are a pilot like any other);
 * - your side's reckoning: each active pilot not flying with you downed at RECKONING, burning or breaking up evenly
 *   (a mate's fate is what happened in the sectors);
 * - every pilot who flew and still flies counts a run (RUN_XP); a tier reached is news.
 * Returns `{ rosters, made, dead, news, beaten }`: `beaten` the nemesis this run finished (as they were), or null; `dead` the names lost (`{ name, callsign, side, notable }`, notable a
 * veteran or one who fought you: downed you or was downed by you); `news` what the summary tells (`{ id, side, name, callsign, what, tier?,
 * out?, title? }`, `what` one of downed, killed, spared, joined, promoted, or beaten for a nemesis finished, by their `title`).
 */
export function settlePilots(rosters, { side, rival, met, squadron = [], rng, seed, made, taken, perks, fell = false }) {
  const settled = {}, dead = [], news = [];
  let n = made, beaten = null;
  const say = (p, what, more = {}) => news.push({ id: p.id, side: p.side, name: fullName(p), callsign: p.callsign, what, ...more });
  for (const s of [side, rival]) {
    const roster = rosters[s].map(copyPilot);
    const flew = new Set(), gone = new Set(), launchedAt = new Map(); // launchedAt: your mates' tiers as they launched with you
    for (const p of roster) {
      if (p.out > 0) p.out--;
      else flew.add(p.id);
    }
    /** `p`'s ship is lost `how`; `yours`: to you, `duel`: in one, whose fallen are out as your own are; `fetched`: they were brought home. */
    const lose = (p, how, { yours = false, duel = false, fetched = false } = {}) => {
      p.record.downed++;
      const u = s === side ? upgradesOf(p) : NO_UPGRADES; // what you put into them is theirs with you, never against you
      const nemesis = s === rival ? p.nemesis : undefined, ended = nemesis && yours && lastStand(nemesis);
      if (nemesis && yours) p.nemesis = { ...nemesis, falls: nemesis.falls + 1 };
      if (fetched) {
        p.out = 1;
        say(p, 'downed', { out: p.out });
        return;
      }
      if (nemesis ? !ended : lives(rng, how, traitsOf(p), { rival: s === rival, seat: u.seat })) {
        p.out = Math.max(1, rng.int(...(duel ? DUEL_RECOVERY : s === rival && yours ? RIVAL_RECOVERY : RECOVERY)) - (s === side ? perks.recovery + MEDIC_STEP * (u.medic - MIN_LEVEL) : 0));
        say(p, 'downed', { out: p.out });
        return;
      }
      gone.add(p.id);
      dead.push({ name: fullName(p), callsign: p.callsign, side: s, notable: tierOf(p.xp) === 'veteran' || p.record.you.kills + p.record.you.downed > 0 });
      if (ended) beaten = p;
      say(p, ended ? 'beaten' : 'killed', ended ? { title: nemesis.title } : {});
    };
    for (const p of roster) {
      const mate = s === side && flew.has(p.id) && squadron.includes(p.id); // flew with you: their fate is the sectors'
      const m = s === rival || mate ? met[p.id] : undefined;
      if (mate) {
        p.record.you.wing++;
        p.last = { fate: m?.downed ? 'downed' : 'home', up: false, saw: fell && !m?.downed };
        launchedAt.set(p.id, tierOf(p.xp));
        if (m?.trust !== undefined) setTrust(p, m.trust);
      }
      if (m) {
        flew.add(p.id);
        p.record.kills += m.kills + (m.killedYou ? 1 : 0);
        p.record.you.kills += m.killedYou ? 1 : 0;
        p.xp += KILL_XP * m.kills + (m.killedYou ? YOU_XP : 0) + (m.duelXp ?? 0); // and the duel their side won
        if (m.downed?.by === 'you') p.record.you.downed++;
        if (m.paid) delete p.debt;
        if (m.downed && !m.downed.battle) lose(p, m.downed.how, { yours: m.downed.by === 'you', duel: m.downed.duel, fetched: m.downed.fetched });
        else p.xp += MET_XP;
        if (m.downed?.battle) p.record.downed++; // shot down in a fleet battle: in their history, but no run missed
        if (m.let) {
          p.record.you.let = (p.record.you.let ?? 0) + 1;
          Object.assign(p, { out: QUARTER.out, debt: true });
          say(p, 'spared', { out: p.out });
        }
      } else if (s === side && flew.has(p.id) && !mate) {
        delete p.last;
        if (rng.chance(RECKONING)) lose(p, rng.chance(0.5) ? 'burned' : 'brokeUp');
      }
    }
    for (const p of roster) {
      if (!flew.has(p.id) || gone.has(p.id)) continue;
      p.record.runs++;
      const was = tierOf(p.xp);
      p.xp += RUN_XP;
      if (tierOf(p.xp) !== was) say(p, 'promoted', { tier: tierOf(p.xp) });
      if (launchedAt.has(p.id)) p.last.up = tierOf(p.xp) !== launchedAt.get(p.id);
    }
    settled[s] = [];
    for (const p of roster) {
      if (!gone.has(p.id)) {
        settled[s].push(p);
        continue;
      }
      const names = [...taken, ...dead.map((d) => d.name), ...Object.values(settled).flat().map(fullName), ...roster.map(fullName)];
      const rookie = newRookie(seed, s, n++, names, [...settled[s], ...roster.filter((q) => !gone.has(q.id))]);
      if (s === side && perks.rookies !== 'rookie') rookie.xp = TIER_XP[perks.rookies];
      say(rookie, 'joined', { tier: tierOf(rookie.xp) });
      settled[s].push(rookie);
    }
  }
  return { rosters: settled, made: n, dead, news, beaten };
}
