// What the player owns between runs, what it costs, and what it arms. Saved progress holds what you own (credits,
// best score, item levels, the consumables in stock, what you have defeated) and the fleet: a record per owned ship
// with its own upgrade tracks and open slots, so buying a ship never hands it another's upgrades. Each ship also earns
// mastery from the runs it flies (see run.js endRun). A loadout per ship says what it equips and which consumables it
// carries. The sim is armed from the flown ship's record and its loadout combined, so a stale or sandbox loadout can
// never arm more than you own. A saved record may come from an older build or be garbage, so mergeProgress and
// mergeLoadouts repair it field by field, as mergeLoadout does.
import { CONSUMABLE_IDS, LEVELLED_IDS, MAX_LEVEL, MIN_LEVEL, MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS } from './arsenal.js';
import { DEFAULT_LOADOUT, mergeLoadout } from './loadout.js';
import { mergeDefeats, mergeElites } from './encounters.js';

export const SHIP_IDS = ['wayfarer', 'interceptor', 'gunship', 'tendership', 'nightjar', 'mattock'];
/**
 * Each ship: its name, role and blurb; its multipliers on flight (speed, turn, boost), hull and shield, and on its
 * primary's fire rate, range and damage; its slots (`[open at purchase, most]` of each); its signature track; its
 * traits, each a passive rule with its numbers, read through shipStats (and traitOf); and the boss (`milestone`) that
 * must be down before it is sold, or null.
 */
export const SHIPS = {
  wayfarer: {
    name: 'Wayfarer', role: 'All-rounder', blurb: 'The all-rounder you started in.',
    speed: 1, turn: 1, boost: 1, hull: 1, shield: 1, fireRate: 1, range: 1, damage: 1,
    slots: { secondary: [1, 3], module: [1, 2] }, signature: 'tractor', milestone: null,
    traits: [{ id: 'patchwork', name: 'Patchwork', rule: 'A warp repairs 30% of the hull, not 20%.', repair: 0.3 }],
  },
  interceptor: {
    name: 'Interceptor', role: 'Long-range striker', blurb: 'Long and light: faster, quicker to turn and boost, but a thinner hull.',
    speed: 1.15, turn: 1.15, boost: 1.2, hull: 0.75, shield: 1, fireRate: 0.9, range: 1.15, damage: 1.15,
    slots: { secondary: [1, 3], module: [1, 2] }, signature: 'afterburner', milestone: null,
    traits: [{ id: 'longreach', name: 'Long reach', rule: 'Its rail driver and Lance reach a third further.', reach: 4 / 3 }],
  },
  gunship: {
    name: 'Gunship', role: 'Brawler', blurb: 'Broad and armoured: half again the hull and a stronger shield, slower to fly.',
    speed: 0.88, turn: 0.85, boost: 1, hull: 1.5, shield: 1.2, fireRate: 1.1, range: 0.9, damage: 1.1,
    slots: { secondary: [1, 3], module: [1, 2] }, signature: 'plating', milestone: null,
    traits: [{ id: 'bulkheads', name: 'Bulkheads', rule: 'No single hit takes more than 20% of its maximum hull.', hitCap: 0.2 }],
  },
  tendership: { // not `tender`: the mine tender satellite has that role
    name: 'Tender', role: 'Support', blurb: 'A tall work hull: three modules that feed each other, and room for more consumables.',
    speed: 0.95, turn: 0.95, boost: 1, hull: 1.1, shield: 1.1, fireRate: 1, range: 1, damage: 0.9,
    slots: { secondary: [1, 2], module: [2, 3] }, signature: 'workshop', milestone: 'carrier',
    traits: [
      { id: 'relay', name: 'Relay', rule: "When a module's run ends, the others' cooldowns drop by 3 s; its modules run 25% longer.", cut: 3, run: 1.25 },
      { id: 'quartermaster', name: 'Quartermaster', rule: 'It carries a fourth consumable kind and one more of each.', kinds: 4, each: 4 },
    ],
  },
  nightjar: {
    name: 'Nightjar', role: 'Stealth', blurb: 'A flat flying wing: small and quick to fire, and deadliest as it leaves its cloak.',
    speed: 1.1, turn: 1.05, boost: 1.1, hull: 0.9, shield: 0.9, fireRate: 1.15, range: 1, damage: 1,
    slots: { secondary: [1, 2], module: [1, 2] }, signature: 'baffles', milestone: 'dreadnought',
    traits: [{ id: 'shade', name: 'Shade', rule: 'The cloak recharges in half the time; +50% damage for 2 s after it ends.', cooldown: 0.5, window: 2, damageMul: 1.5 }],
  },
  mattock: {
    name: 'Mattock', role: 'Heavy missile carrier', blurb: 'Long and blunt, with missile racks down both flanks: four secondaries, slow to turn and boost.',
    speed: 0.82, turn: 0.78, boost: 0.7, hull: 1.6, shield: 1, fireRate: 0.9, range: 1, damage: 1,
    slots: { secondary: [2, 4], module: [1, 1] }, signature: 'loaders', milestone: 'leviathan',
    traits: [{ id: 'deepracks', name: 'Deep racks', rule: 'Every secondary holds one more charge.', charges: 1 }],
  },
};

/** Ship `shipId`'s trait `traitId` (its rule and numbers), or null when it has none such. */
export const traitOf = (shipId, traitId) => SHIPS[shipId].traits.find((t) => t.id === traitId) ?? null;

/**
 * Every upgrade track. Each level past 1 adds `step` to what it raises (a cut where it is below 0): a multiplier, or
 * for Baffles seconds of cloak. The gun tracks (`gun`) raise the primary's numbers and have their own price ladder.
 */
export const TRACKS = {
  hull: { name: 'Hull', blurb: '+15% maximum hull per level.', step: 0.15 },
  engines: { name: 'Engines', blurb: '+5% top speed and turning per level.', step: 0.05 },
  boost: { name: 'Boost', blurb: '+12% boost capacity and refill per level.', step: 0.12 },
  rate: { name: 'Fire rate', blurb: "+4% of the primary's shots per second per level.", step: 0.04, gun: true },
  range: { name: 'Range', blurb: "+5% of the primary's reach per level.", step: 0.05, gun: true },
  damage: { name: 'Damage', blurb: "+4% of the primary's damage per shot per level.", step: 0.04, gun: true },
  tractor: { name: 'Tractor', blurb: 'Drops pull in from 20% further per level.', step: 0.2 },
  afterburner: { name: 'Afterburner', blurb: '+4% boost top speed per level.', step: 0.04 },
  plating: { name: 'Plating', blurb: '+6% shield capacity per level.', step: 0.06 },
  workshop: { name: 'Workshop', blurb: '−5% module cooldowns per level.', step: -0.05 },
  baffles: { name: 'Baffles', blurb: '+0.5 s of cloak per level.', step: 0.5 },
  loaders: { name: 'Loaders', blurb: '−5% secondary recharge time per level.', step: -0.05 },
};
export const GUN_TRACKS = ['rate', 'range', 'damage'];
const COMMON_TRACKS = ['hull', 'engines', 'boost', ...GUN_TRACKS];
/** Ship `id`'s seven tracks: the six every ship has, then its signature track. */
export const trackIds = (id) => [...COMMON_TRACKS, SHIPS[id].signature];

// Index 0 buys level (or slot count) 2.
export const PRICES = {
  track: [150, 300, 550, 900],
  gunTrack: [200, 400, 700, 1100],
  level: [120, 250, 450, 750],
  unlock: {
    scatter: 500, rail: 700,
    swarm: 400, flak: 400, mines: 400, emp: 500, lance: 600,
    rapid: 400, bulwark: 500, nova: 700,
    repair: 400, overdrive: 500, drone: 600, flares: 450,
    penetrator: 550,
  },
  slot: { secondary: [600, 1400, 2200], module: [1000, 1800] }, // by the slots the ship has open: index 0 buys its second
  ship: { interceptor: 1200, gunship: 1200, tendership: 1800, nightjar: 2200, mattock: 2600 },
  consumable: { repairkit: 150, shieldcell: 100, overcharge: 150, beacon: 250, decoy: 120, scanner: 120 }, // one, into the stock
};

/** What a ship carries into a run unless a trait says more: this many consumable kinds, at most this many of each. */
const CARRY = Object.freeze({ kinds: 3, each: 3 });

export const STARTING_ITEMS = Object.freeze({ pulse: 1, seeker: 1, standard: 1, cloak: 1 });

const IDS_BY_KIND = { primary: PRIMARY_IDS, secondary: SECONDARY_IDS, shield: SHIELD_IDS, module: MODULE_IDS };
const SLOT_FIELD = { secondary: 'secondarySlots', module: 'moduleSlots' };

/** Ship `id`'s record as it arrives: every track at level 1, and the slots it opens with. */
function newShip(id) {
  const { secondary, module } = SHIPS[id].slots;
  return { tracks: Object.fromEntries(trackIds(id).map((t) => [t, MIN_LEVEL])), secondarySlots: secondary[0], moduleSlots: module[0] };
}

/** Whether you own ship `id` (it has a record in the fleet). */
export const ownsShip = (progress, id) => SHIP_IDS.includes(id) && Object.hasOwn(progress.fleet, id);

/** Ship `id`'s record in the fleet (`{ tracks, secondarySlots, moduleSlots }`), or the one it would arrive with. */
export const shipRecord = (progress, id = progress.ship) => (ownsShip(progress, id) ? progress.fleet[id] : newShip(id));

export function startingProgress(shipSeed) {
  return {
    credits: 0, best: 0, shipSeed, ship: 'wayfarer', fleet: { wayfarer: newShip('wayfarer') }, mastery: {},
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
/** A slot count within `[open, most]`, else `open`. */
const cleanCount = (n, [open, most]) => (Number.isInteger(n) && n >= open && n <= most ? n : open);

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
 * Ship `id`'s record from whatever was saved: each of its tracks a level (1–5, else 1, so a save from before a track
 * gains it at 1), each slot count within the ship's own range (else what it opens with).
 */
function mergeShip(saved, id) {
  const tracks = {};
  for (const t of trackIds(id)) tracks[t] = isRecord(saved.tracks) && isLevel(saved.tracks[t]) ? cleanLevel(saved.tracks[t]) : MIN_LEVEL;
  const { secondary, module } = SHIPS[id].slots;
  return { tracks, secondarySlots: cleanCount(saved.secondarySlots, secondary), moduleSlots: cleanCount(saved.moduleSlots, module) };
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
      if (Object.hasOwn(src.fleet, id) && isRecord(src.fleet[id])) fleet[id] = mergeShip(src.fleet[id], id);
      else if (id === 'wayfarer') fleet[id] = newShip(id);
    }
    return fleet;
  }
  const ships = Array.isArray(src.ships) ? src.ships : [];
  for (const id of SHIP_IDS) if (id === 'wayfarer' || ships.includes(id)) fleet[id] = mergeShip(src, id);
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
    ship: Object.hasOwn(fleet, src.ship) ? src.ship : 'wayfarer',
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

/** Whether ship `id`'s milestone is met: its boss downed at least once (as `defeated` counts), or it has none. */
export function milestoneMet(progress, id) {
  const boss = SHIPS[id].milestone;
  return boss === null || (Object.hasOwn(progress.defeated, boss) && progress.defeated[boss] > 0);
}

/** The record of the ship a track or slot purchase names (`{ record }`), or why it has none (`{ reason }`). */
function namedShip(progress, ship) {
  if (!SHIP_IDS.includes(ship)) return { reason: 'unknown' };
  return ownsShip(progress, ship) ? { record: progress.fleet[ship] } : { reason: 'locked' };
}

/**
 * What a purchase costs, or why it can't be bought. A track or a slot is bought for the ship it names (`ship`),
 * flown or not, at that ship's own level or slot count, up to its own most; a ship you don't own has neither
 * ('locked'), and a track it lacks is 'unknown'. A ship is sold once its milestone is met ('milestone' before).
 */
function quote(progress, purchase) {
  const { kind, id, group, ship } = isRecord(purchase) ? purchase : {};
  if (kind === 'track') {
    if (!SHIP_IDS.includes(ship) || !trackIds(ship).includes(id)) return { reason: 'unknown' };
    const { record, reason } = namedShip(progress, ship);
    if (reason) return { reason };
    const level = record.tracks[id];
    return level >= MAX_LEVEL ? { reason: 'max' } : { price: (TRACKS[id].gun ? PRICES.gunTrack : PRICES.track)[level - 1] };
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
    const open = record[SLOT_FIELD[group]];
    return open >= SHIPS[ship].slots[group][1] ? { reason: 'max' } : { price: PRICES.slot[group][open - 1] };
  }
  if (kind === 'ship') {
    if (!SHIP_IDS.includes(id)) return { reason: 'unknown' };
    if (ownsShip(progress, id)) return { reason: 'owned' };
    return milestoneMet(progress, id) ? { price: PRICES.ship[id] } : { reason: 'milestone' };
  }
  if (kind === 'consumable') return CONSUMABLE_IDS.includes(id) ? { price: PRICES.consumable[id] } : { reason: 'unknown' };
  return { reason: 'unknown' };
}

/**
 * The price of a purchase, or null when it can't be bought (owned, maxed, locked, waiting on its milestone, or
 * unknown). A consumable is always on sale.
 */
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
    next.fleet = Object.fromEntries(SHIP_IDS.filter((s) => s === id || ownsShip(progress, s)).map((s) => [s, s === id ? newShip(id) : progress.fleet[s]]));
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
 * Ship `id` as it flies (the flown ship's unless named): its multipliers with its own upgrade tracks folded in (stock
 * for a ship not owned) and its traits as numbers, the ship seed its look comes from, and what it carries.
 * - `speed`, `turn`, `boost`, `hull`, `shield`: as ever; `boostSpeed`, boost top speed on top of `speed` (Afterburner).
 * - `fireRate`, `range`, `damage`: the primary's gun numbers; `reach`, the rail's and Lance's range on top (Long reach).
 * - `magnet`: how far drops are pulled from (Tractor).
 * - `modules`: their runs' length (`run`, Relay), cooldowns (`cooldown`, Workshop) and the seconds a run's end cuts
 *   from the others' cooldowns (`relay`, 0 for none).
 * - `cloak`: its cooldown (Shade), seconds added to its run (Baffles), and `shade`, the damage window after it ends
 *   (`{ window, damageMul }`), or null.
 * - `secondaries`: charges added to each (Deep racks) and their recharge time (Loaders).
 * - `hitCap`: the most of its maximum hull one hit takes (Bulkheads; 1 for no cap).
 * - `carry`: how many consumable kinds it carries, and how many of each (Quartermaster).
 */
export function shipStats(progress, id = progress.ship) {
  const s = SHIPS[id];
  const t = shipRecord(progress, id).tracks;
  const own = trackIds(id);
  const gain = (track) => (own.includes(track) ? TRACKS[track].step * (t[track] - MIN_LEVEL) : 0); // another ship's signature adds nothing
  const lift = (track) => 1 + gain(track);
  const trait = (traitId) => traitOf(id, traitId);
  const reach = trait('longreach')?.reach ?? 1;
  const relay = trait('relay'), shade = trait('shade'), quartermaster = trait('quartermaster');
  return {
    id, seed: progress.shipSeed,
    speed: s.speed * lift('engines'), turn: s.turn * lift('engines'), boost: s.boost * lift('boost'), boostSpeed: lift('afterburner'),
    hull: s.hull * lift('hull'), shield: s.shield * lift('plating'),
    fireRate: s.fireRate * lift('rate'), range: s.range * lift('range'), damage: s.damage * lift('damage'),
    reach: { rail: reach, lance: reach },
    magnet: lift('tractor'),
    modules: { run: relay?.run ?? 1, cooldown: lift('workshop'), relay: relay?.cut ?? 0 },
    cloak: { cooldown: shade?.cooldown ?? 1, time: gain('baffles'), shade: shade ? { window: shade.window, damageMul: shade.damageMul } : null },
    secondaries: { charges: trait('deepracks')?.charges ?? 0, recharge: lift('loaders') },
    hitCap: trait('bulkheads')?.hitCap ?? 1,
    carry: quartermaster ? { kinds: quartermaster.kinds, each: quartermaster.each } : CARRY,
  };
}

/**
 * What a run launched now carries: for each kind slot the ship has, in order, the loadout's kind, as many as you hold
 * up to the ship's cap of each (`[{ id, count }]`), a kind you hold none of at 0 so the HUD shows it out. The stock is
 * not touched: the run banks what it took and what is left when it ends (see run.js endRun).
 */
export function launchCarry(progress, loadout) {
  const { kinds, each } = shipStats(progress).carry;
  return mergeLoadout(loadout).consumables.slice(0, kinds)
    .filter((id) => id !== null)
    .map((id) => ({ id, count: Math.min(each, progress.stock[id] ?? 0) }));
}

/** The ship the sim flies when none is given: a stock Wayfarer. */
export const BASE_SHIP = Object.freeze(shipStats(startingProgress(0)));
