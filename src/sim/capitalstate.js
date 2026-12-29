// Your capital ship between battles (the capital tab's design): its parts (a navy's four, the Hive-ark's three), whole or broken, what a sector breaks,
// what its crews mend, what a fix costs, how far each part is improved and for what, and the numbers both change. A
// record is the list of its broken parts and the levels bought, kept by side in the save (progress.js `capitals`) and by
// the run while one is flown (run.js `home`); the sim is handed the numbers alone (capitalPerks). Pure: every draw is
// from the stream it is handed.
import { BAY, ENGINE, works } from './capitalraid.js';
import { PLAYABLE_SIDES, RANK_TITLES, SIDE_IDS, standingRank } from './sides.js';

/** A navy's ship's four parts, in the order its crews mend them. */
export const CAPITAL_PARTS = Object.freeze(['bays', 'defences', 'engines', 'decks']);
/** The Hive-ark's three, in the order it heals them. It is in no fleet battle: only a run that ends beside it breaks one. */
export const ARK_PARTS = Object.freeze(['sacs', 'bladders', 'gut']);
/** The parts of each side's ship. */
export const SHIP_PARTS = Object.freeze({ compact: CAPITAL_PARTS, hegemony: CAPITAL_PARTS, bloom: ARK_PARTS });
const EVERY_PART = Object.freeze([...CAPITAL_PARTS, ...ARK_PARTS]);
/** What fixing one part costs, whichever it is. */
export const FIX_PRICE = 800;
/** What a part's first improvement costs, its second and its third, whichever part it is. */
export const IMPROVE_PRICES = Object.freeze([5000, 10000, 10000]);
/** The improvements each part is sold, one after the other, for good. */
export const LEVELS_MOST = Object.freeze({ bays: 3, defences: 3, engines: 3, decks: 3, sacs: 2, bladders: 1, gut: 2 });
/** The ark grows a part a second time for a pilot of this rank with the Bloom, a Captain: it wins no wars. */
export const ARK_RANK = RANK_TITLES.indexOf('Captain');
/** The upgrades each side's ship alone is sold (capitalown.js), of no part of it, in the tab's order; a side with none has no entry. */
export const OWN_UPGRADES = Object.freeze({
  compact: Object.freeze(['shelter', 'pullback']),
  hegemony: Object.freeze(['foundry', 'armour']),
  bloom: Object.freeze(['veil', 'oldcodes']),
});
const OWN_IDS = Object.values(OWN_UPGRADES).flat();
/** What one costs, whichever it is, for good. */
export const OWN_PRICE = 10000;
/** A run must have cleared this many sectors for the crews to have had the time to mend a part. */
export const MEND_SECTORS = 2;
/** A battle breaks a part with this share or more of what it stands on down at its end… */
const PART_DOWN = 0.5;
/** …and the decks when the hull bar ends under this. */
const DECKS_BAR = 0.25;
/** What a battle nobody saw to its end leaves broken, with whatever else is down: what one with nobody flying does. */
const ABANDONED = Object.freeze(['defences', 'decks']);
/** The floor: however badly it was hurt, a broken part's own guns, bays or engines enter a battle at this share of their hull. */
export const PART_FLOOR = 0.75;
/** The share of hit points the first improvement of its engines adds to each of its working parts; not to its hull bar, which decides a battle (a tenth there won an average pilot 24 more in a hundred). */
export const TOUGHER = 0.05;
/**
 * A squadron card holds your side's capital with these odds, by its role: a defence of your own space more often than
 * an attack into the rival's (it holds your line; an attack goes out ahead of it). With the line in the middle about
 * 72% of squadron sectors (the hangar command design, §5: the bay is the one place for orders).
 */
export const YOUR_CAPITAL_ODDS = Object.freeze({ defence: 0.85, attack: 0.6 });
/** …with its engines, or the ark's bladders, broken, these… */
const SLOW_ODDS = Object.freeze({ defence: 0.6, attack: 0.3 });
/** …and with the ark's bladders improved, every defence (it is in no attack). */
const EVERY_DEFENCE = Object.freeze({ ...YOUR_CAPITAL_ODDS, defence: 1 });
/** The most orders you may place from its bay (bayorders.js) in a fleet `battle` or any other `sector`: with its bays broken, as built, and with them improved twice; `none` from the Hive-ark with its sacs broken. */
export const ORDERS = Object.freeze({
  broken: Object.freeze({ battle: 1, sector: 1 }),
  built: Object.freeze({ battle: 2, sector: 3 }),
  improved: Object.freeze({ battle: 3, sector: 3 }),
  none: Object.freeze({ battle: 0, sector: 0 }),
});
/** With its decks, or the ark's gut, broken repair and rearm aboard cost this many times as much. */
const DECKS_SERVICE = 1.5;
/** …and with them improved twice, this many. */
const HALF_SERVICE = 0.5;

/**
 * How the fleet battle in `sim` stands as it is settled, 'won' or 'lost', else null. Undecided, you are leaving it: that
 * loses it where your capital's hull bar is further down than the rival's, each as a share of its own. Even or ahead, it
 * is left undecided, as one is whose capitals are not yet standing. Dying is not leaving, however the bars stand.
 */
export function battleEnd(sim) {
  if (sim.battleOver || !sim.player.alive) return sim.battleOver;
  const bars = sim.battleStatus(); // null before the sector's first step stands them
  return bars && bars.ours.hp / bars.ours.max < bars.theirs.hp / bars.theirs.max ? 'lost' : null;
}

/** The part of the ship that working part `p` of a capital belongs to: the decks have none of their own. */
export const partOf = (p) => (p.role === BAY ? 'bays' : p.role === ENGINE ? 'engines' : 'defences');

/** Your capital `cap`, whole, made what `perks` (see capitalPerks) have it enter a battle as: what an earlier one broke of it, and what of it is improved. */
export function readyShip(cap, { tough, hulls, improved }) {
  cap.improved = improved;
  for (const p of cap.parts) {
    p.dmg.hullMax *= tough;
    p.dmg.hull = hulls[partOf(p)] * p.dmg.hullMax;
  }
}

/** The parts in any of `lists`, once each, in the order they are mended. */
export const partsIn = (...lists) => EVERY_PART.filter((id) => lists.some((l) => l.includes(id)));

/** Those of side `side`'s ship's parts in `saved`, whatever that is, in the order they are mended. */
export const partsOf = (side, saved) => (Array.isArray(saved) ? SHIP_PARTS[side].filter((id) => saved.includes(id)) : []);

/** The parts of `cap` a battle ending now would leave broken: every one with its bar down; what its crews are still on is down. One in a raid has no hull bar, so its decks never are. */
export function brokenBy(cap) {
  const bar = cap.hullBar;
  if (!cap.alive || bar?.hp <= 0) return [...CAPITAL_PARTS];
  return CAPITAL_PARTS.filter((id) => {
    if (id === 'decks') return bar !== null && bar.hp < DECKS_BAR * bar.max;
    const own = cap.parts.filter((p) => partOf(p) === id);
    return own.filter((p) => !works(p)).length >= PART_DOWN * own.length;
  });
}

/** A ship as it is built, whole, nothing improved: what one with no record is. `own`: the upgrades only its side's has (capitalown.js), those bought. */
export const AS_BUILT = Object.freeze({ broken: Object.freeze([]), levels: Object.freeze({}), own: Object.freeze([]) });

/**
 * A run's capital as it launches with `broken` parts, improved to `levels` and with its `own` upgrades, which hold for the
 * run: those, what the run has broken since (`hit`), and whether a battle has cost it for the rest of the run (`lost`: towed home).
 */
export const launchHome = ({ broken, levels, own = [] }) => ({ broken: [...broken], hit: [], lost: false, levels: { ...levels }, own: [...own] });

/**
 * The run's capital `home` after `sim`'s sector: with a fleet battle in it (`battle`) lost, or left while losing it (see
 * battleEnd), all of it broken and towed home; won, what the battle left; else it fights on without you (ABANDONED, and
 * what is down). The ship in any other sector is not hurt.
 */
export function homeAfter(home, battle, sim) {
  if (!home || !battle) return home;
  const cap = sim.home?.cap ?? null, lost = battleEnd(sim) === 'lost';
  const left = lost ? CAPITAL_PARTS : sim.battleLeft ?? partsIn(ABANDONED, cap ? brokenBy(cap) : []);
  return { ...home, broken: partsIn(home.broken, left), hit: partsIn(home.hit, left), lost: home.lost || lost };
}

/** `home`, side `side`'s ship, after a run ends in an uncleared sector beside it: one part still whole breaks, drawn from `rng`. */
export function leftBeside(home, side, rng) {
  const whole = SHIP_PARTS[side].filter((id) => !home.broken.includes(id));
  if (whole.length === 0) return home;
  const part = [rng.pick(whole)];
  return { ...home, broken: partsIn(home.broken, part), hit: partsIn(home.hit, part) };
}

/**
 * The broken parts a run leaves its capital `home` with once its crews have mended one, for free: the first in order
 * that was broken as the run began and not hit in it, if the run `cleared` enough sectors (MEND_SECTORS).
 */
export function mended({ broken, hit }, cleared) {
  const next = cleared >= MEND_SECTORS ? broken.find((id) => !hit.includes(id)) : undefined;
  return broken.filter((id) => id !== next);
}

/**
 * The numbers a capital with `broken` parts, improved to `levels`, gives a run and its sectors; an improvement sleeps
 * while its part is broken. The `odds` it joins a squadron sector (see yourCapital); the most `orders` it sends (see
 * ORDERS), and whether a further one costs no more than the first (`flatOrders`);
 * whether ships taken aboard are ready as soon as hurried crews have them (`quick`), and pilots shot down where it flies
 * always live (`ward`); what repair and rearm aboard are multiplied by (`service`); how many times its hit points as built
 * its parts have in a battle (`tough`) and the share of them each part's own enter it with (`hulls`); what it puts out round itself
 * (`guards`: `plates`, `platforms` and `decoys`, see capitalguard.js) and its small craft (`crew`: `flares`, `drones` and `tug`, see
 * capitalcrew.js); whether you leave its bay on launch rails (`rails`, see the world's flingOut); and what it shows of them (`improved`: the `levels`
 * bought, and the parts of them that are `dark`); for the ark, whether Regrow is free (`freeRegrow`) and how many sectors `sooner` a fallen creature is
 * back; and what only its side's has (`own`: whether it has each of OWN_UPGRADES, see
 * capitalown.js), whatever is broken.
 */
export function capitalPerks({ broken, levels, own = [] }) {
  const has = (id) => broken.includes(id), at = (id) => (has(id) ? 0 : levels[id] ?? 0);
  const hull = (id) => (has(id) ? PART_FLOOR : 1);
  return {
    odds: has('engines') || has('bladders') ? SLOW_ODDS : at('bladders') > 0 ? EVERY_DEFENCE : YOUR_CAPITAL_ODDS,
    orders: ORDERS[has('sacs') ? 'none' : has('bays') ? 'broken' : at('bays') > 1 ? 'improved' : 'built'],
    flatOrders: at('bays') > 1,
    quick: at('bays') > 0 || at('sacs') > 0,
    ward: at('decks') > 0,
    service: has('decks') || has('gut') ? DECKS_SERVICE : at('decks') > 1 || at('gut') > 1 ? HALF_SERVICE : 1,
    tough: at('engines') > 0 ? 1 + TOUGHER : 1,
    hulls: { bays: hull('bays'), defences: hull('defences'), engines: hull('engines') },
    guards: { plates: at('defences') > 0, platforms: at('defences') > 1, decoys: at('engines') > 1 },
    crew: { flares: at('defences') > 2, drones: at('engines') > 2, tug: at('decks') > 2 },
    rails: at('bays') > 2,
    freeRegrow: at('sacs') > 1,
    sooner: at('gut') > 0 ? 1 : 0,
    improved: { levels, dark: broken.filter((id) => levels[id] > 0) },
    own: Object.fromEntries(OWN_IDS.map((id) => [id, own.includes(id)])),
  };
}
/** The numbers of a ship as it is built. */
export const WHOLE_PERKS = Object.freeze(capitalPerks(AS_BUILT));

/** Side `side`'s ship in the save `capitals`: `{ broken, levels, own }`, its broken parts, the levels of those improved, and the upgrades of its own. */
export const shipIn = (capitals, side) => ({ ...AS_BUILT, ...capitals[side] });

/** The save `capitals` with side `side`'s ship left with `broken` parts, what was bought for it kept; the other side's as it was. */
export const withBroken = (capitals, side, broken) => mergeCapitals({ ...capitals, [side]: { ...capitals[side], broken } });

/**
 * What a run for `progress`'s side knows of the navies' ships it may fight: `ships`, `{ [side]: { levels, own } }` for each navy it
 * once flew for, what was bought for that ship; and `scars`, what earlier battles of this campaign broke of the rival's (see
 * scarsAfter), or null. For the look and the radio alone: such a ship fights whole and as built (see meetShip).
 */
export function foesOf({ side, standing, capitals, war }) {
  const ships = {};
  for (const id of SIDE_IDS) {
    if (id === side || !(standing[id]?.points > 0 || Object.hasOwn(capitals, id))) continue;
    const { levels, own } = shipIn(capitals, id);
    ships[id] = { levels, own };
  }
  return { ships, scars: war.campaign.scars ?? null };
}

/** The enemy's capital `cap` as `foes` (see foesOf; null: a sim with no run) has it: whether its crew `knows` you, and what it shows. None of it is a number it fights by. */
export function meetShip(cap, foes) {
  const ship = foes?.ships[cap.side], dark = foes?.scars?.side === cap.side ? foes.scars.broken : [];
  cap.knows = Boolean(ship);
  if (ship || dark.length > 0) cap.improved = { levels: ship?.levels ?? {}, own: ship?.own ?? [], laidUp: true, dark, scars: dark };
}

/**
 * The `scars` (`{ side, broken }`, or null) a rival's capital carries after a sector whose enemy capital was `cap` (the sim's `foeShip`,
 * kept there once it is gone). A navy's that went home, or will: the parts broken now and any before, all of them once
 * crippled. Destroyed, or its bar down, none: the next is another ship. No navy's there: as they were.
 */
export function scarsAfter(scars, cap) {
  if (!cap || !SIDE_IDS.includes(cap.side)) return scars;
  if (cap.finishedBy || cap.hullBar?.hp <= 0) return null;
  const broken = partsIn(scars?.side === cap.side ? scars.broken : [], cap.crippled ? CAPITAL_PARTS : brokenBy(cap));
  return broken.length > 0 ? { side: cap.side, broken } : null;
}

/** The scars saved, or null for none: a navy's, with a part or more there is. */
export function mergeScars(saved) {
  const broken = SIDE_IDS.includes(saved?.side) ? partsOf(saved.side, saved.broken) : [];
  return broken.length > 0 ? { side: saved.side, broken } : null;
}

/** The levels of a saved ship's `parts`, each whole and one of those sold (LEVELS_MOST); a part not improved is left out. */
function mergeLevels(parts, saved) {
  const out = {};
  for (const id of parts) {
    const n = Object.hasOwn(Object(saved), id) && Number.isFinite(saved[id]) ? Math.min(LEVELS_MOST[id], Math.floor(saved[id])) : 0;
    if (n > 0) out[id] = n;
  }
  return out;
}

/** Of `ids`, whatever was saved, the upgrades side `side`'s ship alone is sold, once each, in order. */
const ownOf = (side, ids) => (OWN_UPGRADES[side] ?? []).filter((id) => Array.isArray(ids) && ids.includes(id));

/** Each side's ship from whatever was saved: its known broken parts, in order, its improved ones' levels, and the upgrades of its own; one with none of them is as built and not kept. */
export function mergeCapitals(saved) {
  const out = {};
  for (const side of PLAYABLE_SIDES) {
    const own = Object.hasOwn(Object(saved), side) ? saved[side] : null;
    const broken = partsOf(side, own?.broken), levels = mergeLevels(SHIP_PARTS[side], own?.levels), improved = Object.keys(levels).length > 0, bought = ownOf(side, own?.own);
    if (broken.length > 0 || improved || bought.length > 0) out[side] = { broken, ...(improved ? { levels } : {}), ...(bought.length > 0 ? { own: bought } : {}) };
  }
  return out;
}

/**
 * Fix `part` of the ship `progress`'s side flies ('all': everything broken) for its price at once: `{ ok, progress }`,
 * or `{ ok: false }` when it is not broken or you are short.
 */
export function fixCapital(progress, part) {
  const { broken } = shipIn(progress.capitals, progress.side);
  const parts = part === 'all' ? broken : broken.filter((id) => id === part), price = parts.length * FIX_PRICE;
  if (parts.length === 0 || progress.credits < price) return { ok: false };
  const left = broken.filter((id) => !parts.includes(id));
  return { ok: true, progress: { ...progress, credits: progress.credits - price, capitals: withBroken(progress.capitals, progress.side, left) } };
}

/**
 * The next improvement of `part` of the ship `progress`'s side flies: its `level` once bought, its `price`, and whether it
 * is still `locked` (a navy's second and third open with a war won for it, the ark's second to a Captain of the Bloom: ARK_RANK).
 * Null for a broken part, one with no more, or one that is not that ship's.
 */
export function nextLevel(progress, part) {
  const { side } = progress, { broken, levels } = shipIn(progress.capitals, side), level = (levels[part] ?? 0) + 1;
  if (!SHIP_PARTS[side]?.includes(part) || broken.includes(part) || !(level <= LEVELS_MOST[part])) return null;
  return { level, price: IMPROVE_PRICES[level - 1], locked: level > 1 && !opened(progress) };
}

/** Whether what each part is sold after its first improvement is open to `progress`'s pilot. */
const opened = ({ side, standing, warsWon }) => (side === 'bloom' ? standingRank(standing.bloom?.points ?? 0) >= ARK_RANK : warsWon[side] > 0);

/** Improve `part` once more (see nextLevel) for its price, for good: `{ ok, progress }`, or `{ ok: false }` with none open or short of it. */
export function improveCapital(progress, part) {
  const next = nextLevel(progress, part);
  if (!next || next.locked || progress.credits < next.price) return { ok: false };
  const { side, capitals } = progress, { levels } = shipIn(capitals, side);
  return { ok: true, progress: { ...progress, credits: progress.credits - next.price, capitals: { ...capitals, [side]: { broken: [], ...capitals[side], levels: { ...levels, [part]: next.level } } } } };
}

/** Buy upgrade `id`, one only the ship of `progress`'s side has, for its price, for good: `{ ok, progress }`, or `{ ok: false }` when it is not that ship's, already bought or you are short. */
export function buyOwn(progress, id) {
  const { side, credits, capitals } = progress, { own } = shipIn(capitals, side);
  if (!OWN_UPGRADES[side]?.includes(id) || own.includes(id) || credits < OWN_PRICE) return { ok: false };
  return { ok: true, progress: { ...progress, credits: credits - OWN_PRICE, capitals: { ...capitals, [side]: { broken: [], ...capitals[side], own: ownOf(side, [...own, id]) } } } };
}
