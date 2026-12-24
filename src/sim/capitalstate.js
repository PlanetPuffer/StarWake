// Your capital ship between battles (the capital tab's design): its four parts, whole or broken, what a sector breaks,
// what its crews mend, what a fix costs, and the numbers a broken part changes. A record is the list of its broken
// parts, kept by side in the save (progress.js `capitals`) and by the run while one is flown (run.js `home`); the sim is
// handed the numbers alone (capitalPerks). Pure: every draw is from the stream it is handed.
import { BAY, ENGINE, works } from './capitalraid.js';
import { SIDE_IDS } from './sides.js';

/** The four parts, in the order its crews mend them. */
export const CAPITAL_PARTS = Object.freeze(['bays', 'defences', 'engines', 'decks']);
/** What fixing one part costs, whichever it is. */
export const FIX_PRICE = 800;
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
/**
 * A squadron card holds your side's capital with these odds, by its role: a defence of your own space more often than
 * an attack into the rival's (it holds your line; an attack goes out ahead of it). With the line in the middle about
 * 72% of squadron sectors (the hangar command design, §5: the bay is the one place for orders).
 */
export const YOUR_CAPITAL_ODDS = Object.freeze({ defence: 0.85, attack: 0.6 });
/** …and with its engines broken, these. */
const SLOW_ODDS = Object.freeze({ defence: 0.6, attack: 0.3 });
/** With its bays broken it sends this many orders a sector, in a battle and elsewhere: one fewer than it sells you (bayorders.js). */
const FEWER_ORDERS = Object.freeze({ battle: 2, sector: 1 });
/** With its decks broken repair and rearm aboard cost this many times as much. */
const DECKS_SERVICE = 1.5;

/** The part of the ship that working part `p` of a capital belongs to: the decks have none of their own. */
export const partOf = (p) => (p.role === BAY ? 'bays' : p.role === ENGINE ? 'engines' : 'defences');

/** The parts in any of `lists`, once each, in CAPITAL_PARTS' order. */
export const partsIn = (...lists) => CAPITAL_PARTS.filter((id) => lists.some((l) => l.includes(id)));

/** The parts of `cap` a battle ending now would leave broken: every one with its bar down; what its crews are still on is down. */
export function brokenBy(cap) {
  if (!cap.alive || cap.hullBar.hp <= 0) return [...CAPITAL_PARTS];
  return CAPITAL_PARTS.filter((id) => {
    if (id === 'decks') return cap.hullBar.hp < DECKS_BAR * cap.hullBar.max;
    const own = cap.parts.filter((p) => partOf(p) === id);
    return own.filter((p) => !works(p)).length >= PART_DOWN * own.length;
  });
}

/**
 * A run's capital as it launches with `broken` parts: those, what the run has broken since (`hit`), and whether a battle
 * has cost it for the rest of the run (`lost`: towed home).
 */
export const launchHome = (broken) => ({ broken: [...broken], hit: [], lost: false });

/**
 * The run's capital `home` after `sim`'s sector: with a fleet battle in it (`battle`) decided, what that left; left
 * undecided, the ship fights on without you (ABANDONED, and what is down). The ship in any other sector is not hurt.
 */
export function homeAfter(home, battle, sim) {
  if (!home || !battle) return home;
  const cap = sim.home?.cap ?? null;
  const left = sim.battleLeft ?? partsIn(ABANDONED, cap ? brokenBy(cap) : []);
  return { broken: partsIn(home.broken, left), hit: partsIn(home.hit, left), lost: home.lost || sim.battleOver === 'lost' };
}

/** `home` after a run ends in an uncleared sector beside it: one part still whole breaks, drawn from `rng`. */
export function leftBeside(home, rng) {
  const whole = CAPITAL_PARTS.filter((id) => !home.broken.includes(id));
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
 * The numbers a capital with `broken` parts gives a run and its sectors: the `odds` it joins a squadron sector (see
 * yourCapital), the `orders` it sends (null: all it sells, else the most `battle` and `sector`), what repair and rearm
 * aboard are multiplied by (`service`), and the share of their hull its parts enter a battle with (`hulls`).
 */
export function capitalPerks(broken) {
  const has = (id) => broken.includes(id), hull = (id) => (has(id) ? PART_FLOOR : 1);
  return {
    odds: has('engines') ? SLOW_ODDS : YOUR_CAPITAL_ODDS,
    orders: has('bays') ? FEWER_ORDERS : null,
    service: has('decks') ? DECKS_SERVICE : 1,
    hulls: { bays: hull('bays'), defences: hull('defences'), engines: hull('engines') },
  };
}
/** A whole ship's. */
export const WHOLE_PERKS = Object.freeze(capitalPerks([]));

/** The broken parts of side `side`'s ship in the save `capitals` (none kept: whole). */
export const brokenOf = (capitals, side) => capitals?.[side]?.broken ?? [];

/** The save `capitals` with side `side`'s ship left with `broken` parts; the other side's as it was. */
export const withBroken = (capitals, side, broken) => mergeCapitals({ ...capitals, [side]: { broken } });

/** Each navy's ship from whatever was saved: its known broken parts, in order; one with none is whole and not kept. */
export function mergeCapitals(saved) {
  const out = {};
  for (const side of SIDE_IDS) {
    const own = Object.hasOwn(Object(saved), side) ? saved[side] : null, broken = Array.isArray(own?.broken) ? partsIn(own.broken) : [];
    if (broken.length > 0) out[side] = { broken };
  }
  return out;
}

/**
 * Fix `part` of the ship `progress`'s side flies ('all': everything broken) for its price at once: `{ ok, progress }`,
 * or `{ ok: false }` when it is not broken or you are short.
 */
export function fixCapital(progress, part) {
  const broken = brokenOf(progress.capitals, progress.side);
  const parts = part === 'all' ? broken : broken.filter((id) => id === part), price = parts.length * FIX_PRICE;
  if (parts.length === 0 || progress.credits < price) return { ok: false };
  const left = broken.filter((id) => !parts.includes(id));
  return { ok: true, progress: { ...progress, credits: progress.credits - price, capitals: withBroken(progress.capitals, progress.side, left) } };
}
