// Your base, Cairn: what the save says of it (the home-planet design's §8), and every change to it. Pure, and the money
// is all here: what each thing costs, how many may be had, what a broken one costs to fix or gives when salvaged. An act
// is `{ do, at, id, to }`, `at` a key of the thing: a spot ('i1', 'w3', 'o2', 's1'), a building lot ('l1' to 'l9'), a
// section of wall ('wall1' to 'wall8'), a ship by its place in the line ('ship0'; bought at 'ship'), a defence in the store by
// its place there ('store0'; bought at 'store'), the trade port on the cliff ('port'), an outpost by its side ('postwest', 'postnorth', 'posteast', 'postsouth'), the satellite over it ('sat'), a vehicle of the Garage's by its place in
// their line ('veh0'; bought at 'veh', `make` whose it is) or the tower ('tower': its armour). `do`: 'buy', 'improve', 'bay' (the Garage's repair bay a level up), 'move' (to `to`, a
// place or 'store'), 'line' (a ship or a vehicle to place `to` of its line), 'fix', 'salvage', 'mark' (for the yard to mend next), 'fixAll'.
//
// What you own is not what stands (§12a): any number of defences and ships may be had, the buildings limit how many stand and
// how many ships are on duty, and an attack reaches only those (standingOf).
import { LOTS, OUTPOSTS, SECTIONS, SPOTS } from '../gen/baseplan.js';
import { GARAGE, GARAGE_PLACES } from '../gen/garageplan.js';
import { SIDES } from './sides.js';

/** What the player reads the base as. */
export const BASE_NAME = 'Cairn';
/** Take-offs flown while the comms still say how. */
export const TAUGHT = 3;
/** Sectors to fly, after the tower's fall, before another attack may come; after an attack that was held, or skipped, only so many. */
export const QUIET = 6, BETWEEN = 2;
/** Sectors the city still feasts for an attack flown and won: the gate out of that one takes the first. */
export const FEAST = 4;
/** The sizes of attack (see baseattack.js SIZES), the least first. */
export const ATTACKS = Object.freeze(['raid', 'assault', 'siege']);

/** What each defence costs at first. */
export const DEFENCES = Object.freeze({ flak: 300, fieldgun: 400, popup: 500, pointdef: 500, smokegun: 500, mortar: 600, repairrig: 800, rocketcarrier: 900, battery: 900, flakbattery: 1000, beamtower: 1400, generator: 3000 });
const ANYWHERE = Object.freeze(Object.keys(DEFENCES).filter((id) => id !== 'generator'));
/** Which defences may stand on the spots of each zone: any, but that the wall's heads are narrow and the shield dome's generator stays inside. */
export const ZONES = Object.freeze({
  inside: ANYWHERE.concat('generator'), // (a dome outside the wall would cover what comes)
  wall: ['flak', 'fieldgun', 'pointdef', 'beamtower'],
  outside: ANYWHERE,
  strip: ANYWHERE,
});
/** What each building costs at levels I, II and III. */
export const BUILDINGS = Object.freeze({
  homes: [800, 4000, 12000], hangar: [3000, 12000, 36000], power: [1500, 5000, 13000], workshop: [1200, 4000, 10000], radar: [800, 3000, 8000],
  builders: [1500, 5000, 12000], gunnery: [1500, 5000, 13000], beacon: [2000, 6000, 14000], medical: [1000, 3500, 9000], garage: [2000, 7000, 18000],
});
/** What each vehicle costs at first (that design's §13d), those that take two places, and whose make one may be. */
export const VEHICLES = Object.freeze({ tank: 500, flaktank: 600, siegegun: 700, rack: 900, shield: 1500, arcgun: 1600, greatrockets: 1800 });
/** How many quick repairs the Garage's bay has in a battle, by its level (garagefight.js BAY). */
export const BAY_QUICK = Object.freeze([2, 3, 4]);
export const HEAVY = Object.freeze(['shield', 'arcgun', 'greatrockets']);
export const MAKES = Object.freeze(['compact', 'hegemony']);
/** Its repair bay (§13e) at levels I, II and III: what each costs past the first, which comes with it; in how many sectors cleared all that are hurt are whole, and after them so many wrecks. */
export const BAY_PRICES = Object.freeze([0, 3000, 8000]);
export const BAY_EVERY = Object.freeze([2, 1, 1]), BAY_WRECKS = Object.freeze([1, 1, 2]);
export const WALL_PRICES = Object.freeze([300, 900, 2400]);
/** The trade port (the port's design's §3): what each of its five levels costs, and what it pays by its level (none, I to V) for a sector cleared. */
export const PORT_PRICES = Object.freeze([800, 1800, 4000, 6000, 9000]);
export const PORT_PAYS = Object.freeze([0, 10, 25, 50, 75, 100]);
/** An outpost (the same design's §4): what each of its four levels costs. */
export const POST_PRICES = Object.freeze([5000, 8000, 14000, 24000]);
/** The satellite over it (docs/superpowers/specs/2026-12-28-satellite-design.md §1): what each of its four levels costs. */
export const SAT_PRICES = Object.freeze([5000, 9000, 16000, 28000]);
/** The tower as it stands is level I, free; II and III are its armour. */
export const TOWER_PRICES = Object.freeze([0, 4000, 12000]);
/** What each defending ship costs at first. */
export const SHIP_PRICES = Object.freeze({ wayfarer: 1500, interceptor: 1500, gunship: 2000, tendership: 2000, nightjar: 2500, mattock: 2500, switchblade: 3000, shepherd: 3000, ironclad: 3000, grafter: 3000 });

const LEVELS = [1, 1.5, 3]; // of the first price, what a defence's or a ship's level I, II and III cost
/** By what limits them: the building, and how many it allows by its level (none, I, II, III). */
const LIMITS = Object.freeze({
  defences: ['homes', [4, 10, 18, 26]], ships: ['hangar', [2, 4, 8, 16]], beamtower: ['power', [0, 2, 4, 6]], generator: ['power', [0, 1, 2, 3]], repairrig: ['workshop', [0, 1, 2, 3]],
});
/** How many ships have a place to stand: as many as the best Hangar has on duty. */
const BERTHS = LIMITS.ships[1].at(-1);
const SHARE = Object.freeze({ fix: 1 / 4, fell: 1 / 8, salvage: 1 / 4 });
export const WORKSHOP_OFF = Object.freeze([0, 10, 20, 30]); // % off fixing, by its level
/** By its level (none, I, II, III): in how many sectors cleared the Builders' yard mends one thing, how many times as fast the Gunnery school makes the base's guns fire, and how many ships the Beacon brings. */
export const YARD_EVERY = Object.freeze([0, 3, 2, 1]);
export const SCHOOL = Object.freeze([1, 1.08, 1.16, 1.25]);
export const BEACON_SHIPS = Object.freeze([0, 1, 2, 3]);
/** Seconds till a ship of the base's shot down flies again, once a fight, by the Medical bay's level (none: it does not). */
export const MEDICAL = Object.freeze([0, 60, 45, 30]);
/** The order `Fix all` pays in: these buildings, then the walls, then the rest from the cheapest. */
const FIRST = Object.freeze(['workshop', 'homes', 'power', 'hangar', 'builders']);

export const SPOT_AT = Object.freeze(Object.fromEntries(SPOTS.map((s) => [s.id, s])));
const LOT_IDS = [...LOTS.map(({ id }) => id), GARAGE.id], SECTION_IDS = SECTIONS.map(({ id }) => id), POST_IDS = OUTPOSTS.map(({ id }) => id);
/** The key of the outpost on `side`. */
export const postKey = (side) => `post${side}`;

/** The two flak guns by the strip that everyone is given. */
const given = () => ({ s1: { id: 'flak', level: 1, free: true }, s3: { id: 'flak', level: 1, free: true } });

/** The base every pilot starts with. (Its Garage's `vehicles` are there from the first one bought.) */
export const newBase = () => ({ spots: given(), lots: {}, walls: {}, store: [], ships: [], tower: {}, port: null, posts: {}, sat: null, feast: 0, quiet: 0, last: null, yard: { cleared: 0, next: null }, fell: null, starts: 0 });

// ---------- what is there ----------

/** The kind of place key `at` is: 'spot', 'lot', 'wall', 'ship', 'veh', 'store', 'port', 'post', 'sat', 'tower', or null. */
export function placeOf(at) {
  if (Object.hasOwn(SPOT_AT, at)) return 'spot';
  if (LOT_IDS.includes(at)) return 'lot';
  if (typeof at === 'string' && at.startsWith('wall') && SECTION_IDS.includes(Number(at.slice(4)))) return 'wall';
  if (/^ship(\d+)?$/.test(at)) return 'ship';
  if (/^veh(\d+)?$/.test(at)) return 'veh';
  if (/^store(\d+)?$/.test(at)) return 'store';
  if (typeof at === 'string' && at.startsWith('post') && POST_IDS.includes(at.slice(4))) return 'post';
  return ['tower', 'port', 'sat'].includes(at) ? at : null;
}

/** What the save keeps at `at` itself, or null. */
function keptAt(base, at) {
  switch (placeOf(at)) {
    case 'spot': return base.spots[at] ?? null;
    case 'lot': return base.lots[at] ?? null;
    case 'wall': return base.walls[at.slice(4)] ?? null;
    case 'ship': return base.ships[at.slice(4)] ?? null; // (bare 'ship', 'veh' and 'store' are where one is bought: nothing is there)
    case 'veh': return base.vehicles?.[at.slice(3)] ?? null;
    case 'store': return base.store[at.slice(5)] ?? null;
    case 'tower': return base.tower.level ? base.tower : null;
    case 'port': return base.port ?? null;
    case 'post': return base.posts?.[at.slice(4)] ?? null;
    case 'sat': return base.sat ?? null;
    default: return null;
  }
}

/** What is at `at` ({ id, level, broken, free }), or null. */
export function thingAt(base, at) {
  const t = keptAt(base, at);
  return t && { ...t, id: t.id ?? t.ship ?? placeOf(at) };
}

const shipKeys = (base) => base.ships.map((_, i) => `ship${i}`), vehKeys = (base) => (base.vehicles ?? []).map((_, i) => `veh${i}`), storeKeys = (base) => base.store.map((_, i) => `store${i}`);
/** Every key a building, a wall, a gun on its spot, the port, an outpost or the armour is at. */
const placed = (base) => [...Object.keys(base.spots), ...Object.keys(base.lots), ...Object.keys(base.walls).map((n) => `wall${n}`), ...(base.port ? ['port'] : []), ...Object.keys(base.posts ?? {}).map(postKey), ...(base.tower.level ? ['tower'] : [])];
/** Every key of all that is owned but the store and the Garage's vehicles, which its own bay mends. The satellite is no part of what stands at the base (`placed`): neither a hit on that nor its fall takes it. */
const outOfStore = (base) => [...placed(base), ...(base.sat ? ['sat'] : []), ...shipKeys(base)];
/** Every key of all that is owned: what stands, every ship, every vehicle and the store. */
export const keysOf = (base) => [...outOfStore(base), ...vehKeys(base), ...storeKeys(base)];

/** The prices of the levels of `id`, each what that level alone costs. */
function pricesOf(id) {
  if (Object.hasOwn(DEFENCES, id)) return LEVELS.map((k) => DEFENCES[id] * k);
  if (Object.hasOwn(SHIP_PRICES, id)) return LEVELS.map((k) => SHIP_PRICES[id] * k);
  if (Object.hasOwn(VEHICLES, id)) return LEVELS.map((k) => VEHICLES[id] * k);
  return id === 'wall' ? WALL_PRICES : id === 'tower' ? TOWER_PRICES : id === 'port' ? PORT_PRICES : id === 'post' ? POST_PRICES : id === 'sat' ? SAT_PRICES : BUILDINGS[id];
}

const sum = (prices) => prices.reduce((all, p) => all + p, 0);
/** All a thing costs as it stands: every level of it, and of the Garage's `bay`. */
export const worth = ({ id, level, bay = 1 }) => sum(pricesOf(id).slice(0, level)) + sum(BAY_PRICES.slice(0, bay));

/** What stands in levels of which a hit breaks only the top one: the port, the outposts and the satellite. */
const IN_LEVELS = Object.freeze(['port', 'post', 'sat']);
/** The level such a one (null: none) works at: one less while broken. */
export const levelStands = (t) => (t ? t.level - (t.broken ? 1 : 0) : 0);
/** What `base`'s port pays for a sector cleared, as it stands. */
export const portPays = (base) => PORT_PAYS[levelStands(base.port)];

/** The level of building `id` as it counts: 0 with none, or with it broken. */
export function levelOf(base, id) {
  const b = Object.values(base.lots).find((t) => t.id === id);
  return b && !b.broken ? b.level : 0;
}

/** The same in a fight, with what has `broken` in it (keys) gone. */
export const levelLeft = (base, id, broken) => (broken.some((at) => base.lots[at]?.id === id) ? 0 : levelOf(base, id));
/** The level the outpost on `side` of `base` works at with what has `broken` since, 0 with none: a hit takes its top one. */
export const postLeft = (base, side, broken = []) => levelStands(base.posts?.[side]) - (broken.includes(postKey(side)) ? 1 : 0);

/** What building `id` at `level` allows, `{ [a key of LIMITS]: how many }`. */
export const allowsAt = (id, level) => Object.fromEntries(Object.entries(LIMITS).filter(([, [building]]) => building === id).map(([what, [, by]]) => [what, by[level]]));

/** How many of the ships are on duty at most: a Hangar's places count while it is broken too. */
export const dutyPlaces = (base) => LIMITS.ships[1][Object.values(base.lots).find((t) => t.id === 'hangar')?.level ?? 0];
/** The keys of the ships on duty, in the order they take off: the first whole ones in the line. Whole ones past them are in reserve. */
export const onDuty = (base) => shipKeys(base).filter((at) => !keptAt(base, at).broken).slice(0, dutyPlaces(base));
/** What an attack may reach: all that stands, and the ships of `duty`. Never the store or the reserve: for what is done to a base in the course of an attack, `duty` is who was on duty as it began. */
export const standingOf = (base, duty = onDuty(base)) => [...placed(base), ...duty];
/** Which of the line stand at which berth (gen/baseberths.js), `{ i, berth }`: those on duty in turn, then the broken on what berths are left. */
export function berthsOf(base) {
  const broken = shipKeys(base).filter((at) => keptAt(base, at).broken);
  return [...onDuty(base), ...broken].slice(0, BERTHS).map((at, berth) => ({ i: Number(at.slice(4)), berth }));
}

/** The Garage of `base` as the save has it, or null; how many places it has, those of a broken one too; and how many a vehicle `id` takes. */
export const garageOf = (base) => base.lots[GARAGE.id] ?? null;
export const placesOf = (base) => GARAGE_PLACES[garageOf(base)?.level ?? 0];
export const takesPlaces = (id) => (HEAVY.includes(id) ? 2 : 1);
/** How many of its places are taken. */
export const placesTaken = (base) => readyOf(base).reduce((n, at) => n + takesPlaces(keptAt(base, at).id), 0);
/** The keys of the vehicles that stand ready, in turn: of those that drive, each that the places left have room for. The rest wait in the store. */
export function readyOf(base) {
  let left = placesOf(base);
  return vehKeys(base).filter((at) => {
    const { id, broken } = keptAt(base, at), takes = takesPlaces(id);
    if (broken || takes > left) return false;
    left -= takes;
    return true;
  });
}

/** What `what` (a key of LIMITS) allows as the base stands. */
export const allowed = (base, what) => LIMITS[what][1][levelOf(base, LIMITS[what][0])];

const whole = (t) => !t.broken;
/** How many of `base`'s defences stand, or of those of kind `what`: all, or with `only` those that pass it. */
export const countOf = (base, what, only = () => true) => Object.values(base.spots).filter((t) => (what === 'defences' || t.id === what) && only(t)).length;

/**
 * Why `base` may not become `after`, or null: `{ need, level }`, the building's level that would allow it, `{ broken }` or `{ most }`. No act may take the
 * number that stand, or the number that stand whole, above both what is allowed and what it was: so what stands past a limit stays, and can be
 * changed one for one, but nothing more goes up, and nothing whole in a broken one's place.
 */
function over(base, after) {
  for (const what of Object.keys(LIMITS)) {
    if (what === 'ships') continue; // (any number may be had)
    const [building, by] = LIMITS[what], b = Object.values(base.lots).find((t) => t.id === building);
    for (const only of [undefined, whole]) {
      const n = countOf(after, what, only);
      if (n <= allowed(base, what) || n <= countOf(base, what, only)) continue;
      if (b?.broken) return { broken: building };
      const level = by.findIndex((most) => most >= n);
      return level < 0 ? { most: true } : { need: building, level };
    }
  }
  return null;
}

/** Why no gun may go on spot `at`: `{ wall }` or `{ wallFirst }`, its section's number, not built or broken; null where nothing is in the way. */
function noSection(base, at) {
  if (SPOT_AT[at].zone !== 'wall') return null;
  const n = at.slice(1), section = base.walls[n];
  return !section ? { wall: Number(n) } : section.broken ? { wallFirst: Number(n) } : null;
}

/** Whether `id` may stand at `at`, whatever is there now. */
function takes(at, id) {
  const kind = placeOf(at);
  if (kind === 'spot') return ZONES[SPOT_AT[at].zone].includes(id);
  return kind === 'lot' && Object.hasOwn(BUILDINGS, id) && (id === 'garage') === (at === GARAGE.id);
}

/** What of the broken thing `t` is to mend: all of it, but of the port, an outpost or the satellite its top level alone. */
const harmed = (t) => (IN_LEVELS.includes(t.id) ? pricesOf(t.id)[t.level - 1] : worth(t));
/** What mending the broken thing `t` costs, less the Workshop's share. */
const fixPrice = (base, t) => Math.ceil((harmed(t) * (t.broken === 'fell' ? SHARE.fell : SHARE.fix) * (100 - WORKSHOP_OFF[levelOf(base, 'workshop')])) / 100);
/** What was paid for it: of the two guns given, all but the first level. */
const paidFor = (t) => worth(t) - (t.free ? pricesOf(t.id)[0] : 0);
/** What salvaging it gives. */
const salvageOf = (t) => Math.floor(paidFor(t) * SHARE.salvage);
/** What the defence at `at` in the store sells for, broken or whole; null for one that cannot be sold: a gun given, as it was given. */
export const sellsFor = (base, at) => (paidFor(thingAt(base, at)) > 0 ? salvageOf(thingAt(base, at)) : null);

// ---------- changing it ----------

/** `list` with `thing` at place `i` ('': a new one at its end), or without that place, the ones after it moving up. */
const listed = (list, i, thing) => (i === '' ? [...list, thing] : thing ? list.with(Number(i), thing) : list.toSpliced(Number(i), 1));

/** `base` with `thing` at `at` (null: gone). */
function put(base, at, thing) {
  const without = (map, key) => { const { [key]: _, ...rest } = map; return thing ? { ...map, [key]: thing } : rest; };
  switch (placeOf(at)) {
    case 'spot': return { ...base, spots: without(base.spots, at) };
    case 'lot': return { ...base, lots: without(base.lots, at) };
    case 'wall': return { ...base, walls: without(base.walls, at.slice(4)) };
    case 'ship': return { ...base, ships: listed(base.ships, at.slice(4), thing) };
    case 'veh': return { ...base, vehicles: listed(base.vehicles ?? [], at.slice(3), thing) };
    case 'store': return { ...base, store: listed(base.store, at.slice(5), thing) };
    case 'port': return { ...base, port: thing };
    case 'sat': return { ...base, sat: thing };
    case 'post': return { ...base, posts: without(base.posts ?? {}, at.slice(4)) };
    default: return { ...base, tower: thing ?? {} };
  }
}

/** `t` as the save keeps what stands at `at`. */
function record(at, t, changes) {
  const next = { ...t, ...changes };
  const kind = placeOf(at);
  if (!next.broken) delete next.broken;
  if (['wall', 'tower', 'ship', ...IN_LEVELS].includes(kind)) delete next.id;
  return next;
}

const no = (why) => ({ ok: false, why });
/** An act done: `base` is now `after`. The yard's mark stays on the very thing it was on, wherever that is now, and is gone with one mended or salvaged. */
function done(base, after, cost) {
  const { next } = base.yard, on = next && keptAt(base, next);
  if (!on || keptAt(after, next) === on) return { ok: true, base: after, cost };
  return { ok: true, base: { ...after, yard: { ...after.yard, next: keysOf(after).find((at) => keptAt(after, at) === on) ?? null } }, cost };
}

/** `t` set down on the spot `to` of `lifted` (`base` without it), what stood there gone into the store: an act's result. */
function setDown(base, lifted, to, t, cost) {
  const there = keptAt(base, to), after = put(there ? put(lifted, 'store', there) : lifted, to, t), why = noSection(base, to) ?? over(base, after);
  return why ? no(why) : done(base, after, cost);
}

/** What is at `at` moved to `to`: a place that takes it, or 'store'. */
function moved(base, at, to) {
  const t = keptAt(base, at), from = placeOf(at), there = to !== 'store' && keptAt(base, to);
  if (!t || at === to || !['spot', 'lot', 'store'].includes(from)) return no({ unknown: true });
  const lifted = put(base, at, null);
  if (from === 'spot' && to === 'store') return done(base, put(lifted, 'store', t), 0);
  if (!takes(to, t.id) || (from === 'lot' && there)) return no({ zone: true });
  if (from === 'lot') return done(base, put(lifted, to, t), 0);
  if (t.broken && (from === 'store' || there)) return no({ fixFirst: true }); // (else taking down and putting back is a free mend)
  return setDown(base, lifted, to, t, 0);
}

/** Where the thing at `at` may be set down: the free places, and spots with a gun on them, which then goes into the store. */
export const movesFor = (base, at) => (placeOf(at) === 'lot' ? LOT_IDS : Object.keys(SPOT_AT)).filter((to) => moved(base, at, to).ok);

/** Why the Garage can do nothing: `{ need }`, there is none, or `{ broken }`. */
const noGarage = (base) => (levelOf(base, 'garage') ? null : garageOf(base) ? { broken: 'garage' } : { need: 'garage', level: 1 });

/** Why no broken ship can be mended: the Hangar is broken, and as many are whole as may be had on duty without one. */
const noHangar = (base) => (Object.values(base.lots).some((t) => t.id === 'hangar' && t.broken) && base.ships.filter(whole).length >= allowed(base, 'ships') ? { broken: 'hangar' } : null);

const ACTS = {
  buy(base, { at, id, make }) {
    const kind = placeOf(at);
    if (kind === 'wall' || kind === 'tower' || IN_LEVELS.includes(kind)) {
      if (keptAt(base, at)) return no({ taken: true });
      const level = kind === 'tower' ? 2 : 1;
      return done(base, put(base, at, { level }), pricesOf(kind)[level - 1]);
    }
    if (kind === 'ship') {
      if (at !== 'ship' || !Object.hasOwn(SHIP_PRICES, id)) return no({ unknown: true });
      return done(base, put(base, at, { ship: id, level: 1, look: 1 + Math.max(-1, ...base.ships.map((s) => s.look)) }), SHIP_PRICES[id]);
    }
    if (kind === 'veh') {
      if (at !== 'veh' || !Object.hasOwn(VEHICLES, id) || !MAKES.includes(make)) return no({ unknown: true });
      const why = noGarage(base);
      return why ? no(why) : done(base, put(base, at, { id, make, level: 1 }), VEHICLES[id]);
    }
    if (kind === 'store') return at === 'store' && Object.hasOwn(DEFENCES, id) ? done(base, put(base, at, { id, level: 1 }), DEFENCES[id]) : no({ unknown: true });
    if (!kind || !takes(at, id)) return no({ zone: true });
    if (kind === 'spot') return setDown(base, base, at, { id, level: 1 }, DEFENCES[id]);
    if (keptAt(base, at)) return no({ taken: true });
    return Object.values(base.lots).some((t) => t.id === id) ? no({ built: true }) : done(base, put(base, at, { id, level: 1 }), BUILDINGS[id][0]);
  },
  improve(base, { at }) {
    const t = thingAt(base, at);
    if (!t) return no({ unknown: true });
    if (t.broken) return no({ fixFirst: true });
    const price = pricesOf(t.id)[t.level];
    return price === undefined ? no({ most: true }) : done(base, put(base, at, record(at, t, { level: t.level + 1 })), price);
  },
  /** The Garage's repair bay a level up. */
  bay(base, { at }) {
    const t = placeOf(at) === 'lot' ? thingAt(base, at) : null;
    if (t?.id !== 'garage') return no({ unknown: true });
    if (t.broken) return no({ fixFirst: true });
    const { bay = 1 } = t;
    return bay >= BAY_PRICES.length ? no({ most: true }) : done(base, put(base, at, { ...t, bay: bay + 1 }), BAY_PRICES[bay]);
  },
  move: (base, { at, to }) => moved(base, at, to),
  /** The ship or the vehicle at `at` takes place `to` in its line. */
  line(base, { at, to }) {
    const kind = placeOf(at), list = { ship: 'ships', veh: 'vehicles' }[kind], s = list ? keptAt(base, at) : null;
    if (!s || !Number.isInteger(to) || to < 0 || to >= base[list].length || at === `${kind}${to}`) return no({ unknown: true });
    return done(base, { ...base, [list]: listed(base[list], at.slice(kind.length), null).toSpliced(to, 0, s) }, 0);
  },
  fix(base, { at }) {
    const t = thingAt(base, at), kind = placeOf(at);
    if (!t?.broken) return no({ unknown: true });
    const after = put(base, at, record(at, t, { broken: false }));
    const why = kind === 'spot' ? noSection(base, at) ?? over(base, after) : kind === 'ship' ? noHangar(base) : kind === 'veh' ? noGarage(base) : null;
    return why ? no(why) : done(base, rested(after), fixPrice(base, t));
  },
  /** What is broken given up where it is (never the port, an outpost or the satellite: what is under its top level still stands), or a defence sold out of the store. */
  salvage(base, { at }) {
    const t = thingAt(base, at), stored = placeOf(at) === 'store';
    if (!t || (!t.broken && !stored) || IN_LEVELS.includes(placeOf(at))) return no({ unknown: true });
    if (stored && sellsFor(base, at) === null) return no({ given: true });
    if (placeOf(at) === 'wall' && base.spots[`w${at.slice(4)}`]) return no({ gunOn: true });
    return done(base, rested(put(base, at, null)), -salvageOf(t));
  },
  /** The yard's next, or (marked already) the cheapest again. */
  mark(base, { at }) {
    if (!thingAt(base, at)?.broken || placeOf(at) === 'veh') return no({ unknown: true });
    if (!levelOf(base, 'builders')) return no(Object.values(base.lots).some((t) => t.id === 'builders') ? { broken: 'builders' } : { need: 'builders', level: 1 });
    const r = ACTS.fix(base, { at });
    return r.ok ? { ok: true, base: { ...base, yard: { ...base.yard, next: base.yard.next === at ? null : at } }, cost: 0 } : r;
  },
};

/** The broken things in the order `Fix all` pays for them: those in the store are not among them, its price is not to grow with spares. */
function fixOrder(base) {
  const broken = outOfStore(base).filter((at) => keptAt(base, at).broken);
  const rank = (at) => {
    const t = thingAt(base, at), first = placeOf(at) === 'lot' ? FIRST.indexOf(t.id) : -1;
    return first >= 0 ? first : placeOf(at) === 'wall' ? FIRST.length : FIRST.length + 1;
  };
  return broken.map((at) => ({ at, rank: rank(at), price: fixPrice(base, thingAt(base, at)) })).sort((a, b) => a.rank - b.rank || a.price - b.price).map(({ at }) => at);
}

/** `Fix all` with `wallet` to pay from: each in turn that may be mended, till one cannot be paid. `keys`: those mended. */
export function fixAll(base, wallet = Infinity) {
  let now = base, cost = 0;
  const keys = [];
  for (const at of fixOrder(base)) {
    const r = ACTS.fix(now, { at });
    if (!r.ok) continue;
    if (cost + r.cost > wallet) break;
    now = r.base;
    cost += r.cost;
    keys.push(at);
  }
  return { base: now, cost, keys };
}

/**
 * What `act` would do to `base` with `wallet` to pay from: `{ ok: true, base, cost }`, `cost` what leaves the wallet
 * (below 0: what comes back), or `{ ok: false, why, cost }`, `why` one of `{ short }`, `{ need, level }`,
 * `{ broken }` (the building), `{ most }`, `{ gunOn }`, `{ wall }` and `{ wallFirst }` (the section's number),
 * `{ fixFirst }`, `{ given }` (it cannot be sold), `{ taken }`, `{ built }`, `{ zone }` or `{ unknown }`. `base` is never changed.
 */
export function tryAct(base, act, wallet = Infinity) {
  if (act.do === 'fixAll') {
    const r = fixAll(base, wallet);
    if (r.keys.length) return { ok: true, base: r.base, cost: r.cost };
    const every = fixAll(base);
    return every.keys.length ? { ok: false, why: { short: tryAct(base, { do: 'fix', at: every.keys[0] }).cost - wallet }, cost: every.cost } : no({ unknown: true });
  }
  const r = Object.hasOwn(ACTS, act.do) ? ACTS[act.do](base, act) : no({ unknown: true });
  return r.ok && r.cost > wallet ? { ok: false, why: { short: r.cost - wallet }, cost: r.cost } : r;
}

/** `act` done on the save's own base, paid from its credits: `{ ok: true, progress, cost }`, or why not (see tryAct). */
export function baseAct(progress, act) {
  const r = tryAct(progress.base, act, progress.credits);
  return r.ok ? { ok: true, progress: { ...progress, credits: progress.credits - r.cost, base: r.base }, cost: r.cost } : r;
}

// ---------- breaking ----------

/** `base` with what stands at `at` broken, of the port, an outpost or the satellite its top level; a section of wall takes the gun on it down with it. The tower's armour breaks only as the tower falls. */
export function breakAt(base, at) {
  const t = thingAt(base, at);
  if (!t || t.broken || at === 'tower') return base;
  const next = put(base, at, record(at, t, { broken: true }));
  return placeOf(at) === 'wall' ? breakAt(next, `w${at.slice(4)}`) : next;
}

/** `base` with the vehicle at `at` left with share `hull` of its hull: at 0 a wreck. */
export function hurtAt(base, at, hull) {
  const { hull: _, broken: __, ...t } = keptAt(base, at);
  return put(base, at, hull > 0 ? { ...t, ...(hull < 1 && { hull }) } : { ...t, broken: true });
}

/** The Garage's vehicles of `base` that stand ready for an attack, whole or hurt as they are, for its record (garagefight.js `kept`): null with none, or no Garage that stands. */
export function garageBegins(base) {
  const garage = garageOf(base), cars = garage && !garage.broken ? garageLine(base).flatMap((v, i) => (v.ready && !v.broken ? [{ i, hull: v.hull ?? 1, had: 0, down: null }] : [])) : [];
  return cars.length ? { quick: BAY_QUICK[(garage.bay ?? 1) - 1], cars } : null;
}
/** `base` with those of record `kept` as that has them: at hull 0 a wreck. */
export const garageKept = (base, kept) => (kept ? kept.cars.reduce((b, { i, hull }) => hurtAt(b, `veh${i}`, Math.min(1, hull)), base) : base);
/** How many of `was`'s vehicles are wrecks in `now` that were none in it, `{ wrecks }`, or nothing: told apart from what else broke, which the yard mends. */
export function wreckedIn(was, now) {
  const wrecks = (was.vehicles ?? []).filter((v, i) => !v.broken && now.vehicles[i].broken).length;
  return wrecks ? { wrecks } : {};
}

/** The tower has fallen to `by`: all that still stood, every ship of `duty` (see standingOf) and every vehicle of `ready` (the keys of those that stood ready as the attack began: one lost in it leaves its place to nobody), is broken and marked so, and quiet follows. */
export function fall(base, by, duty, ready = readyOf(base)) {
  const now = standingOf(base, duty).reduce((b, at) => {
    const t = thingAt(b, at);
    return t.broken ? b : put(b, at, record(at, t, { broken: 'fell' }));
  }, ready.reduce((b, at) => (keptAt(b, at).broken ? b : put(b, at, { ...hurtAt(b, at, 0).vehicles[at.slice(3)], broken: 'fell' })), base));
  return { ...now, fell: by, quiet: QUIET, feast: 0 };
}

/** `base` with one more sector flown: one nearer to when an attack may come, what brought its tower down forgotten by then, and its feast a sector older. */
export function quieter(base) {
  const { quiet, feast } = base;
  return quiet || feast ? { ...base, quiet: Math.max(0, quiet - 1), fell: quiet > 1 ? base.fell : null, feast: Math.max(0, feast - 1) } : base;
}

// ---------- the Builders' yard ----------

/** What the yard mends next and in how many sectors cleared, `{ at, left }`: what is marked, else the cheapest of what could be fixed by paying, the store after all else. Null with no yard, a broken one, or nothing for it. */
export function yardWork(base) {
  const every = YARD_EVERY[levelOf(base, 'builders')];
  if (!every) return null;
  const fixable = (keys) => keys.flatMap((at) => { const r = ACTS.fix(base, { at }); return r.ok ? [{ at, cost: r.cost }] : []; });
  const marked = base.yard.next === null ? [] : fixable([base.yard.next]), out = marked.length ? marked : fixable(outOfStore(base)), can = out.length ? out : fixable(storeKeys(base));
  if (!can.length) return null;
  const { at } = can.reduce((a, b) => (b.cost < a.cost ? b : a));
  return { at, left: Math.max(1, every - base.yard.cleared) };
}

/** `base` with one more sector cleared: what the yard is on nearer to whole, or mended for nothing. */
export function yardOn(base) {
  const work = yardWork(base);
  if (!work) return base;
  const now = work.left > 1 ? base : ACTS.fix(base, work).base;
  return { ...now, yard: { ...now.yard, cleared: work.left > 1 ? base.yard.cleared + 1 : 0 } };
}

// ---------- the Garage's bay ----------

/** What the Garage's bay is on and in how many sectors cleared it is whole, `{ at: [keys], left }`: all that are hurt, then its wrecks in the order of the line. Null with none, a broken one, or nothing for it. */
export function bayWork(base) {
  if (!levelOf(base, 'garage')) return null;
  const { bay = 1, cleared = 0 } = garageOf(base), all = vehKeys(base), hurt = all.filter((at) => keptAt(base, at).hull !== undefined);
  const at = hurt.length ? hurt : all.filter((k) => keptAt(base, k).broken).slice(0, BAY_WRECKS[bay - 1]);
  return at.length ? { at, left: Math.max(1, BAY_EVERY[bay - 1] - cleared) } : null;
}

/** `base` with the bay's count begun anew where nothing is left for it: what it was on was paid for, or given up. */
function rested(base) {
  const garage = garageOf(base);
  if (!garage?.cleared || garage.broken || bayWork(base)) return base;
  const { cleared, ...kept } = garage;
  return put(base, GARAGE.id, kept);
}

/** `base` with one more sector cleared: what the bay is on nearer to whole, or whole, for nothing. */
export function bayOn(base) {
  const work = bayWork(base);
  if (!work) return base;
  const { cleared = 0, ...garage } = garageOf(base), now = work.left > 1 ? base : work.at.reduce((b, at) => hurtAt(b, at, 1), base);
  return put(now, GARAGE.id, work.left > 1 ? { ...garage, cleared: cleared + 1 } : garage);
}

/** In how many sectors cleared each of the Garage's vehicles that is hurt or a wreck is whole, by its key, with nothing paid: none with no Garage that stands. */
export function mendTimes(base) {
  const out = {};
  for (let b = base, n = 1, work; (work = bayWork(b)); b = bayOn(b), n++) if (work.left === 1) for (const at of work.at) out[at] = n;
  return out;
}

// ---------- the save ----------

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const count = (v, most = Number.MAX_SAFE_INTEGER) => (Number.isFinite(Number(v)) ? Math.min(most, Math.max(0, Math.floor(Number(v)))) : 0);
const levelIn = (v, least = 1, most = 3) => (Number.isInteger(v) && v >= least && v <= most ? v : null);
const damage = (v) => (v === 'fell' ? 'fell' : v ? true : false);

/**
 * `saved` made whole (an old save gets the free start), and `paidBack`: the credits owed for a building that could stand
 * nowhere, all that was paid for it if whole and its salvage if broken; a defence that could goes into the store. Nothing is taken down for being over a
 * limit: limits bind acts, not saves. A base that play made comes through as it is.
 */
export function mergeBase(saved) {
  const src = isObject(saved) ? saved : {};
  let base = { ...newBase(), starts: count(src.starts, TAUGHT) }, paidBack = 0;
  if (isObject(src.spots)) base.spots = {};
  let free = 0;
  /** A spot's or a lot's thing as saved, or null for one that is none. */
  const thing = (t) => {
    const building = Object.hasOwn(BUILDINGS, t?.id);
    if (!building && !Object.hasOwn(DEFENCES, t?.id)) return null;
    if (!levelIn(t.level)) return null;
    const next = { id: t.id, level: t.level };
    if (damage(t.broken)) next.broken = damage(t.broken);
    if (t.free && t.id === 'flak' && free < 2) { next.free = true; free++; }
    if (t.id === 'garage') {
      if (levelIn(t.bay, 2)) next.bay = t.bay;
      if (count(t.cleared, 1)) next.cleared = 1;
    }
    return next;
  };

  for (const n of SECTION_IDS) {
    const w = src.walls?.[n];
    if (levelIn(w?.level)) base.walls[n] = damage(w.broken) ? { level: w.level, broken: damage(w.broken) } : { level: w.level };
  }
  const homeless = [];
  const mayStand = (at, t) => takes(at, t.id) && !(placeOf(at) === 'lot' && Object.values(base.lots).some((o) => o.id === t.id));
  /** `t` put at `at`, a gun on a broken section broken with it. */
  const stand = (at, t) => { base = put(base, at, !t.broken && placeOf(at) === 'spot' && noSection(base, at) ? { ...t, broken: true } : t); };
  const built = (at) => placeOf(at) === 'lot' || !noSection(base, at)?.wall;
  for (const [at, saved] of [...Object.entries(isObject(src.lots) ? src.lots : {}), ...Object.entries(isObject(src.spots) ? src.spots : {})]) {
    if (placeOf(at) !== 'spot' && placeOf(at) !== 'lot') continue;
    const t = thing(saved);
    if (!t) continue;
    if (mayStand(at, t) && built(at) && !thingAt(base, at)) stand(at, t);
    else homeless.push(t);
  }
  for (const saved of Array.isArray(src.store) ? src.store : []) {
    const t = Object.hasOwn(DEFENCES, saved?.id) && thing(saved);
    if (t) base = put(base, 'store', t);
  }
  for (const t of homeless) {
    const building = Object.hasOwn(BUILDINGS, t.id);
    const to = (building ? LOT_IDS : Object.keys(SPOT_AT)).find((at) => !thingAt(base, at) && mayStand(at, t) && (building || !noSection(base, at)));
    if (to) stand(to, t);
    else if (building) paidBack += t.broken ? salvageOf(t) : paidFor(t);
    else base = put(base, 'store', t);
  }

  for (const s of Array.isArray(src.ships) ? src.ships : []) {
    if (!Object.hasOwn(SHIP_PRICES, s?.ship) || !levelIn(s.level)) continue;
    const look = Number.isSafeInteger(s.look) && s.look >= 0 ? s.look : base.ships.length; // (an old save's: its place in the line, which it was drawn by)
    base.ships.push({ ship: s.ship, level: s.level, ...(damage(s.broken) && { broken: damage(s.broken) }), look });
  }
  const vehicles = (Array.isArray(src.vehicles) ? src.vehicles : []).flatMap((v) => {
    if (!Object.hasOwn(VEHICLES, v?.id) || !MAKES.includes(v.make) || !levelIn(v.level)) return [];
    const t = { id: v.id, make: v.make, level: v.level };
    return [damage(v.broken) ? { ...t, broken: damage(v.broken) } : v.hull > 0 && v.hull < 1 ? { ...t, hull: v.hull } : t];
  });
  if (vehicles.length > 0) base.vehicles = vehicles;
  if (levelIn(src.tower?.level, 2)) base.tower = src.tower.broken ? { level: src.tower.level, broken: 'fell' } : { level: src.tower.level };
  if (levelIn(src.port?.level, 1, PORT_PRICES.length)) base.port = { level: src.port.level, ...(damage(src.port.broken) && { broken: damage(src.port.broken) }) };
  for (const side of POST_IDS) {
    const o = isObject(src.posts) ? src.posts[side] : null;
    if (levelIn(o?.level, 1, POST_PRICES.length)) base.posts[side] = { level: o.level, ...(damage(o.broken) && { broken: damage(o.broken) }) };
  }
  if (levelIn(src.sat?.level, 1, SAT_PRICES.length)) base.sat = { level: src.sat.level, ...(src.sat.broken && { broken: true }) };
  base.feast = count(src.feast, FEAST);
  base.quiet = count(src.quiet, QUIET);
  base.last = ATTACKS.includes(src.last) ? src.last : null;
  base.fell = base.quiet > 0 && Object.hasOwn(SIDES, src.fell) ? src.fell : null;
  const next = src.yard?.next;
  base.yard = { cleared: count(src.yard?.cleared), next: typeof next === 'string' && placeOf(next) && thingAt(base, next)?.broken ? next : null };
  return { base, paidBack };
}

/** `base` with another take-off flown. */
export const tookOff = (base) => ({ ...base, starts: Math.min(TAUGHT, base.starts + 1) });

/** The Garage's vehicles as the scene draws them, in the order of their line, `ready` those that stand so; the others are drawn only where they are hurt. */
export const garageLine = (base) => { const ready = readyOf(base); return (base.vehicles ?? []).map((v, i) => ({ ...v, ready: ready.includes(`veh${i}`) })); };
const vehiclesOf = (base) => (garageOf(base) && base.vehicles?.length ? { vehicles: garageLine(base) } : {});
/** `base` as the scene draws it (render/base.js): of its ships those that have a berth, `i` their place in the line, broken or whole; the tower in its armour, or in scaffolding while quiet follows its fall, and what the yard is on in scaffolding too (`mending`). */
export function sceneOf(base) {
  const { fell } = base, { at } = yardWork(base) ?? {}, on = at ? thingAt(base, at) : null;
  const { spots, lots, walls, store, ships, port, posts, sat } = on && at !== 'tower' ? put(base, at, record(at, on, { mending: true })) : base;
  const tower = fell ? { hurt: true } : { ...(base.tower.level && !base.tower.broken && { level: base.tower.level }), ...(at === 'tower' && { mending: true }) };
  return { spots, lots, walls, store, ships: berthsOf(base).map(({ i, berth }) => ({ ...ships[i], i, berth })), tower, port: port ?? null, posts: posts ?? {}, ...(sat && { sat }), ...vehiclesOf(base), feast: base.feast };
}

/** How many things of `base` are broken, but for the store's: what the build map offers to fix. */
export const brokenIn = (base) => outOfStore(base).filter((at) => thingAt(base, at).broken).length;
