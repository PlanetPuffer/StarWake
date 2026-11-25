// What the player owns between runs, what it costs, and what it arms. Saved progress holds what you own (credits,
// best score, item levels, the consumables in stock, what you have defeated) and the fleet: a record per owned ship
// with its own upgrade tracks and open slots, so buying a ship never hands it another's upgrades. Each ship also earns
// mastery from the runs it flies (see run.js endRun). A loadout per ship says what it equips and which consumables it
// carries. The sim is armed from the flown ship's record and its loadout combined, so a stale or sandbox loadout can
// never arm more than you own. A saved record may come from an older build or be garbage, so mergeProgress and
// mergeLoadouts repair it field by field, as mergeLoadout does.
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

/** A ship's record as it arrives: every track at level 1, one secondary slot and one module slot open. */
function newShip() {
  return { tracks: Object.fromEntries(TRACK_IDS.map((id) => [id, MIN_LEVEL])), secondarySlots: 1, moduleSlots: 1 };
}

/** Whether you own ship `id` (it has a record in the fleet). */
export const ownsShip = (progress, id) => SHIP_IDS.includes(id) && Object.hasOwn(progress.fleet, id);

/** Ship `id`'s record in the fleet (`{ tracks, secondarySlots, moduleSlots }`), or the one it would arrive with. */
export const shipRecord = (progress, id = progress.ship) => (ownsShip(progress, id) ? progress.fleet[id] : newShip());

export function startingProgress(shipSeed) {
  return {
    credits: 0, best: 0, shipSeed, ship: 'wayfarer', fleet: { wayfarer: newShip() }, mastery: {},
    items: { ...STARTING_ITEMS }, stock: {}, defeated: {}, elites: {},
  };
}

/**
 * Progress reset to a fresh start in a new ship (`shipSeed`), keeping the encounters (and elites) you have defeated
 * and the mastery your ships earned, none of which was bought; the consumables in stock go with the rest.
 */
export function resetProgress(progress, shipSeed) {
  return {
    ...startingProgress(shipSeed), mastery: structuredClone(progress.mastery),
    defeated: { ...progress.defeated }, elites: { ...progress.elites },
  };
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

/** One ship's record from whatever was saved: each track a level (1–5, else 1), each slot count in range (else 1). */
function mergeShip(saved) {
  const tracks = {};
  for (const id of TRACK_IDS) tracks[id] = isRecord(saved.tracks) && isLevel(saved.tracks[id]) ? cleanLevel(saved.tracks[id]) : MIN_LEVEL;
  return {
    tracks,
    secondarySlots: cleanCount(saved.secondarySlots, MAX_SECONDARY_SLOTS),
    moduleSlots: cleanCount(saved.moduleSlots, MAX_MODULE_SLOTS),
  };
}

/**
 * The fleet from whatever was saved, the Wayfarer always in it. A save with a `fleet` record keeps each known ship
 * with a record. An older save (before the fleet) had one set of tracks and slots shared by the ships in its `ships`
 * list, so each of those ships gets its own copy of them: everything bought stays bought on every ship it was on.
 */
function mergeFleet(src) {
  const fleet = {};
  if (isRecord(src.fleet)) {
    for (const id of SHIP_IDS) {
      if (Object.hasOwn(src.fleet, id) && isRecord(src.fleet[id])) fleet[id] = mergeShip(src.fleet[id]);
      else if (id === 'wayfarer') fleet[id] = newShip();
    }
    return fleet;
  }
  const ships = Array.isArray(src.ships) ? src.ships : [];
  for (const id of SHIP_IDS) if (id === 'wayfarer' || ships.includes(id)) fleet[id] = mergeShip(src);
  return fleet;
}

/** Each known ship's mastery from whatever was saved: whole points above 0 (`{ points }`), else none. */
function mergeMastery(saved) {
  const mastery = {};
  if (!isRecord(saved)) return mastery;
  for (const id of SHIP_IDS) {
    const points = Object.hasOwn(saved, id) && isRecord(saved[id]) ? cleanAmount(saved[id].points) : 0;
    if (points > 0) mastery[id] = { points };
  }
  return mastery;
}

/**
 * A fresh, valid progress record from whatever was saved. Known items with a numeric level stay owned (levels
 * clamped to 1–5); a consumable is never owned at a level, only held in the stock (see mergeStock). The starting
 * items and the Wayfarer are always owned; the fleet is repaired as mergeFleet says, and the ship flown is the saved
 * one if owned, else the Wayfarer. `shipSeed` is used only when the saved one is not a u32. Of the defeats, only
 * known ids with a whole count above 0 stay.
 */
export function mergeProgress(saved, shipSeed) {
  const src = isRecord(saved) ? saved : {};
  const items = { ...STARTING_ITEMS };
  if (isRecord(src.items)) {
    for (const id of LEVELLED_IDS) if (isLevel(src.items[id])) items[id] = cleanLevel(src.items[id]);
  }
  const fleet = mergeFleet(src);
  return {
    credits: cleanAmount(src.credits),
    best: cleanAmount(src.best),
    shipSeed: isU32(src.shipSeed) ? src.shipSeed : shipSeed,
    ship: SHIP_IDS.includes(src.ship) && Object.hasOwn(fleet, src.ship) ? src.ship : 'wayfarer',
    fleet,
    mastery: mergeMastery(src.mastery),
    items,
    stock: mergeStock(src.stock),
    defeated: mergeDefeats(src.defeated),
    elites: mergeElites(src.elites),
  };
}

/**
 * A loadout per owned ship (`{ [shipId]: loadout }`, in catalogue order) from whatever was saved, each through
 * mergeLoadout. A ship with a saved entry keeps it, and one with none (newly bought) starts on the default. A save
 * from before the per-ship loadouts has no `loadouts` record, only its one `legacyLoadout`, which every owned ship
 * then gets, so the ship you flew keeps its fit.
 */
export function mergeLoadouts(savedLoadouts, legacyLoadout, progress) {
  const saved = isRecord(savedLoadouts) ? savedLoadouts : null;
  const loadouts = {};
  for (const id of SHIP_IDS) {
    if (!ownsShip(progress, id)) continue;
    loadouts[id] = mergeLoadout(saved ? (Object.hasOwn(saved, id) ? saved[id] : null) : legacyLoadout);
  }
  return loadouts;
}

/** The record of the ship a track or slot purchase names (`{ record }`), or why it has none (`{ reason }`). */
function namedShip(progress, ship) {
  if (!SHIP_IDS.includes(ship)) return { reason: 'unknown' };
  return ownsShip(progress, ship) ? { record: progress.fleet[ship] } : { reason: 'locked' };
}

/**
 * What a purchase costs, or why it can't be bought. A track or a slot is bought for the ship it names (`ship`),
 * flown or not, at that ship's own level or slot count; a ship you don't own has neither ('locked').
 */
function quote(progress, purchase) {
  const { kind, id, group, ship } = isRecord(purchase) ? purchase : {};
  if (kind === 'track') {
    if (!TRACK_IDS.includes(id)) return { reason: 'unknown' };
    const { record, reason } = namedShip(progress, ship);
    if (reason) return { reason };
    const level = record.tracks[id];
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
    const { record, reason } = namedShip(progress, ship);
    if (reason) return { reason };
    const price = PRICES.slot[group][record[SLOT_FIELD[group]] - 1];
    return price === undefined ? { reason: 'max' } : { price };
  }
  if (kind === 'ship') {
    if (!SHIP_IDS.includes(id)) return { reason: 'unknown' };
    return ownsShip(progress, id) ? { reason: 'owned' } : { price: PRICES.ship[id] };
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
  const next = { ...progress, credits: progress.credits - price, items: { ...progress.items } };
  const { kind, id, group, ship } = purchase;
  /** The fleet with `ship`'s record changed by `change` (given a copy of it). */
  const refit = (change) => {
    const record = { ...progress.fleet[ship], tracks: { ...progress.fleet[ship].tracks } };
    change(record);
    return { ...progress.fleet, [ship]: record };
  };
  if (kind === 'track') next.fleet = refit((r) => { r.tracks[id]++; });
  else if (kind === 'level') next.items[id]++;
  else if (kind === 'unlock') next.items[id] = MIN_LEVEL;
  else if (kind === 'slot') next.fleet = refit((r) => { r[SLOT_FIELD[group]]++; });
  else if (kind === 'ship') {
    next.fleet = Object.fromEntries(SHIP_IDS.filter((s) => s === id || ownsShip(progress, s)).map((s) => [s, s === id ? newShip() : progress.fleet[s]]));
  } else if (kind === 'consumable') next.stock = { ...progress.stock, [id]: (progress.stock[id] ?? 0) + 1 };
  return { ok: true, progress: next };
}

/** Fly an owned ship; anything else leaves the progress as it is. */
export function chooseShip(progress, id) {
  return ownsShip(progress, id) && progress.ship !== id ? { ...progress, ship: id } : progress;
}

/** The owned items of one kind ('primary', 'secondary', 'shield' or 'module'), in catalogue order; none of any other kind. */
export function ownedIds(progress, kind) {
  return (IDS_BY_KIND[kind] ?? []).filter((id) => progress.items[id] !== undefined);
}

/**
 * A valid loadout for `ship` (the flown one unless named) using only what you own: owned levels and that ship's open
 * slot counts. An unowned item becomes what the starting loadout has in its place (the pulse blasters, the seeker in
 * secondary slot 1, the standard shield, the cloak in module slot 1; empty elsewhere), all of which are always owned.
 * A slot left empty stays empty. The consumable kinds stay as chosen: what you hold of them is counted at launch (see
 * launchCarry).
 */
export function armedLoadout(progress, loadout, ship = progress.ship) {
  const l = mergeLoadout(loadout);
  const own = (entry, start) => (entry && progress.items[entry.id] === undefined ? start : entry);
  const d = DEFAULT_LOADOUT;
  const slots = shipRecord(progress, ship);
  const merged = mergeLoadout({
    primary: own(l.primary, d.primary),
    secondarySlots: slots.secondarySlots,
    secondaries: l.secondaries.map((s, i) => own(s, d.secondaries[i])),
    shield: own(l.shield, d.shield),
    moduleSlots: slots.moduleSlots,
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
 * Ship `id`'s multipliers (the flown ship's unless named) combined with its own upgrade tracks (stock for a ship not
 * owned), the ship seed its look comes from, and what it carries of consumables (`carry`: how many kinds, and how
 * many of each).
 */
export function shipStats(progress, id = progress.ship) {
  const s = SHIPS[id];
  const t = shipRecord(progress, id).tracks;
  const step = (track) => 1 + TRACKS[track].step * (t[track] - MIN_LEVEL);
  return {
    id, seed: progress.shipSeed,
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
