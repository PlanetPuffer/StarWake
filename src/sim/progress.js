// What the player owns between runs, what it costs, and what it arms. Saved progress holds what you own (credits,
// best score, ships, upgrade tracks, item levels, open slots, the consumables in stock, what you have defeated); the
// loadout says what you equip and which consumables you carry. The sim is armed
// from the two combined, so a stale or sandbox loadout can never arm more than you own. A saved record may come from
// an older build or be garbage, so mergeProgress repairs it field by field, as mergeLoadout does.
import { CONSUMABLE_IDS, LEVELLED_IDS, MAX_LEVEL, MIN_LEVEL, MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS } from './arsenal.js';
import { DEFAULT_LOADOUT, MAX_CONSUMABLE_KINDS, MAX_MODULE_SLOTS, MAX_SECONDARY_SLOTS, mergeLoadout } from './loadout.js';
import { mergeDefeats, mergeElites } from './encounters.js';

export const SHIP_IDS = ['wayfarer', 'interceptor', 'gunship'];
export const SHIPS = {
  wayfarer: { name: 'Wayfarer', blurb: 'The all-rounder you started in.', speed: 1, turn: 1, boost: 1, hull: 1, shield: 1 },
  interceptor: {
    name: 'Interceptor', blurb: 'Long and light: faster, quicker to turn and boost, but a thinner hull.',
    speed: 1.15, turn: 1.15, boost: 1.2, hull: 0.75, shield: 1,
  },
  gunship: {
    name: 'Gunship', blurb: 'Broad and armoured: half again the hull and a stronger shield, slower to fly.',
    speed: 0.88, turn: 0.85, boost: 1, hull: 1.5, shield: 1.2,
  },
};

export const TRACK_IDS = ['hull', 'engines', 'boost'];
export const TRACKS = {
  hull: { name: 'Hull', blurb: '+15% maximum hull per level.', step: 0.15 },
  engines: { name: 'Engines', blurb: '+5% top speed and turning per level.', step: 0.05 },
  boost: { name: 'Boost', blurb: '+12% boost capacity and refill per level.', step: 0.12 },
};

// Index 0 buys level (or slot count) 2.
export const PRICES = {
  track: [150, 300, 550, 900],
  level: [120, 250, 450, 750],
  unlock: {
    scatter: 500, rail: 700,
    swarm: 400, flak: 400, mines: 400, emp: 500, lance: 600,
    rapid: 400, bulwark: 500, nova: 700,
    repair: 400, overdrive: 500, drone: 600, flares: 450,
    penetrator: 550,
  },
  slot: { secondary: [600, 1400], module: [1000] },
  ship: { interceptor: 1200, gunship: 1200 },
  consumable: { repairkit: 150, shieldcell: 100, overcharge: 150, beacon: 250, decoy: 120, scanner: 120 }, // one, into the stock
};

/** What every ship carries into a run: this many consumable kinds, at most this many of each. */
const CARRY = Object.freeze({ kinds: MAX_CONSUMABLE_KINDS, each: 3 });

export const STARTING_ITEMS = Object.freeze({ pulse: 1, seeker: 1, standard: 1, cloak: 1 });

/** The ship the sim flies when none is given: the Wayfarer with no upgrades. */
export const BASE_SHIP = Object.freeze({ id: 'wayfarer', seed: 0, speed: 1, turn: 1, boost: 1, hull: 1, shield: 1, carry: CARRY });

const IDS_BY_KIND = { primary: PRIMARY_IDS, secondary: SECONDARY_IDS, shield: SHIELD_IDS, module: MODULE_IDS };
const SLOT_FIELD = { secondary: 'secondarySlots', module: 'moduleSlots' };

export function startingProgress(shipSeed) {
  return {
    credits: 0, best: 0, shipSeed, ships: ['wayfarer'], ship: 'wayfarer',
    tracks: { hull: MIN_LEVEL, engines: MIN_LEVEL, boost: MIN_LEVEL }, items: { ...STARTING_ITEMS },
    secondarySlots: 1, moduleSlots: 1, stock: {}, defeated: {}, elites: {},
  };
}

/**
 * Progress reset to a fresh start in a new ship (`shipSeed`), keeping the encounters (and elites) you have defeated;
 * the consumables in stock go with the rest of what you bought.
 */
export function resetProgress(progress, shipSeed) {
  return { ...startingProgress(shipSeed), defeated: { ...progress.defeated }, elites: { ...progress.elites } };
}

export const isRecord = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isU32 = (n) => Number.isInteger(n) && n >= 0 && n < 2 ** 32;
export const cleanAmount = (n) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
const cleanLevel = (n) => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.floor(n)));
const isLevel = (n) => typeof n === 'number' && Number.isFinite(n);
const cleanCount = (n, max) => (Number.isInteger(n) && n >= 1 && n <= max ? n : 1);

/** The consumables in stock from whatever was saved: whole counts above 0 of known consumables, with no cap. */
function mergeStock(saved) {
  const stock = {};
  if (!isRecord(saved)) return stock;
  for (const id of CONSUMABLE_IDS) {
    const n = cleanAmount(saved[id]);
    if (n > 0) stock[id] = n;
  }
  return stock;
}

/**
 * A fresh, valid progress record from whatever was saved. Known items with a numeric level stay owned (levels
 * clamped to 1–5); a consumable is never owned at a level, only held in the stock (see mergeStock). The starting
 * items and the Wayfarer are always owned. `shipSeed` is used only when the saved one is not a u32. Of the defeats,
 * only known ids with a whole count above 0 stay.
 */
export function mergeProgress(saved, shipSeed) {
  const src = isRecord(saved) ? saved : {};
  const items = { ...STARTING_ITEMS };
  if (isRecord(src.items)) {
    for (const id of LEVELLED_IDS) if (isLevel(src.items[id])) items[id] = cleanLevel(src.items[id]);
  }
  const tracks = {};
  for (const id of TRACK_IDS) tracks[id] = isRecord(src.tracks) && isLevel(src.tracks[id]) ? cleanLevel(src.tracks[id]) : MIN_LEVEL;
  const savedShips = Array.isArray(src.ships) ? src.ships : [];
  const ships = SHIP_IDS.filter((id) => id === 'wayfarer' || savedShips.includes(id));
  return {
    credits: cleanAmount(src.credits),
    best: cleanAmount(src.best),
    shipSeed: isU32(src.shipSeed) ? src.shipSeed : shipSeed,
    ships,
    ship: ships.includes(src.ship) ? src.ship : 'wayfarer',
    tracks,
    items,
    secondarySlots: cleanCount(src.secondarySlots, MAX_SECONDARY_SLOTS),
    moduleSlots: cleanCount(src.moduleSlots, MAX_MODULE_SLOTS),
    stock: mergeStock(src.stock),
    defeated: mergeDefeats(src.defeated),
    elites: mergeElites(src.elites),
  };
}

/** What a purchase costs, or why it can't be bought. */
function quote(progress, purchase) {
  const { kind, id, group } = isRecord(purchase) ? purchase : {};
  if (kind === 'track') {
    if (!TRACK_IDS.includes(id)) return { reason: 'unknown' };
    const level = progress.tracks[id];
    return level >= MAX_LEVEL ? { reason: 'max' } : { price: PRICES.track[level - 1] };
  }
  if (kind === 'level') {
    if (!LEVELLED_IDS.includes(id)) return { reason: 'unknown' };
    const level = progress.items[id];
    if (level === undefined) return { reason: 'locked' };
    return level >= MAX_LEVEL ? { reason: 'max' } : { price: PRICES.level[level - 1] };
  }
  if (kind === 'unlock') {
    if (!LEVELLED_IDS.includes(id)) return { reason: 'unknown' };
    return progress.items[id] !== undefined ? { reason: 'owned' } : { price: PRICES.unlock[id] };
  }
  if (kind === 'slot') {
    if (!Object.hasOwn(SLOT_FIELD, group)) return { reason: 'unknown' };
    const price = PRICES.slot[group][progress[SLOT_FIELD[group]] - 1];
    return price === undefined ? { reason: 'max' } : { price };
  }
  if (kind === 'ship') {
    if (!SHIP_IDS.includes(id)) return { reason: 'unknown' };
    return progress.ships.includes(id) ? { reason: 'owned' } : { price: PRICES.ship[id] };
  }
  if (kind === 'consumable') return CONSUMABLE_IDS.includes(id) ? { price: PRICES.consumable[id] } : { reason: 'unknown' };
  return { reason: 'unknown' };
}

/** The price of a purchase, or null when it can't be bought (owned, maxed, locked or unknown). A consumable is always on sale. */
export function priceOf(progress, purchase) {
  return quote(progress, purchase).price ?? null;
}

/** Buy something: a new progress record with the credits paid, or why not. The record passed in is never changed. */
export function buy(progress, purchase) {
  const { price, reason } = quote(progress, purchase);
  if (reason) return { ok: false, reason };
  if (progress.credits < price) return { ok: false, reason: 'credits' };
  const next = { ...progress, credits: progress.credits - price, tracks: { ...progress.tracks }, items: { ...progress.items } };
  const { kind, id, group } = purchase;
  if (kind === 'track') next.tracks[id]++;
  else if (kind === 'level') next.items[id]++;
  else if (kind === 'unlock') next.items[id] = MIN_LEVEL;
  else if (kind === 'slot') next[SLOT_FIELD[group]]++;
  else if (kind === 'ship') next.ships = SHIP_IDS.filter((s) => s === id || progress.ships.includes(s));
  else if (kind === 'consumable') next.stock = { ...progress.stock, [id]: (progress.stock[id] ?? 0) + 1 };
  return { ok: true, progress: next };
}

/** Fly an owned ship; anything else leaves the progress as it is. */
export function chooseShip(progress, id) {
  return progress.ships.includes(id) && progress.ship !== id ? { ...progress, ship: id } : progress;
}

/** The owned items of one kind ('primary', 'secondary', 'shield' or 'module'), in catalogue order; none of any other kind. */
export function ownedIds(progress, kind) {
  return (IDS_BY_KIND[kind] ?? []).filter((id) => progress.items[id] !== undefined);
}

/**
 * A valid loadout using only what you own: owned levels and owned slot counts. An unowned item becomes what the
 * starting loadout has in its place (the pulse blasters, the seeker in secondary slot 1, the standard shield, the
 * cloak in module slot 1; empty elsewhere), all of which are always owned. A slot left empty stays empty. The
 * consumable kinds stay as chosen: what you hold of them is counted at launch (see launchCarry).
 */
export function armedLoadout(progress, loadout) {
  const l = mergeLoadout(loadout);
  const own = (entry, start) => (entry && progress.items[entry.id] === undefined ? start : entry);
  const d = DEFAULT_LOADOUT;
  const merged = mergeLoadout({
    primary: own(l.primary, d.primary),
    secondarySlots: progress.secondarySlots,
    secondaries: l.secondaries.map((s, i) => own(s, d.secondaries[i])),
    shield: own(l.shield, d.shield),
    moduleSlots: progress.moduleSlots,
    modules: l.modules.map((m, i) => own(m, d.modules[i])),
    consumables: l.consumables,
  });
  const level = (entry) => (entry ? { id: entry.id, level: progress.items[entry.id] } : null);
  return {
    ...merged,
    primary: level(merged.primary),
    secondaries: merged.secondaries.map(level),
    shield: level(merged.shield),
    modules: merged.modules.map(level),
  };
}

/**
 * The chosen ship's multipliers combined with the upgrade tracks, the ship seed its look comes from, and what it
 * carries of consumables (`carry`: how many kinds, and how many of each).
 */
export function shipStats(progress) {
  const s = SHIPS[progress.ship];
  const t = progress.tracks;
  const step = (id) => 1 + TRACKS[id].step * (t[id] - MIN_LEVEL);
  return {
    id: progress.ship, seed: progress.shipSeed,
    speed: s.speed * step('engines'), turn: s.turn * step('engines'), boost: s.boost * step('boost'),
    hull: s.hull * step('hull'), shield: s.shield, carry: CARRY,
  };
}

/**
 * What a run launched now carries: for each kind slot the ship has, in order, the loadout's kind if you hold one of it,
 * as many as you hold up to the ship's cap of each (`[{ id, count }]`). The stock is not touched: the run banks what
 * it took and what is left when it ends (see run.js endRun).
 */
export function launchCarry(progress, loadout) {
  const { kinds, each } = shipStats(progress).carry;
  return mergeLoadout(loadout).consumables.slice(0, kinds)
    .filter((id) => id !== null && (progress.stock[id] ?? 0) > 0)
    .map((id) => ({ id, count: Math.min(each, progress.stock[id]) }));
}
