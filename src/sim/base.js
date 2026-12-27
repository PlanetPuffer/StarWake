// Your base, Cairn: what the save says of it (the home-planet design's §8), and every change to it. Pure, and the money
// is all here: what each thing costs, how many may be had, what a broken one costs to fix or gives when salvaged. An act
// is `{ do, at, id, to }`, `at` a key of the thing: a spot ('i1', 'w3', 'o2', 's1'), a building lot ('l1' to 'l9'), a
// section of wall ('wall1' to 'wall8'), a ship by its place in the list ('ship0'; bought at 'ship') or the tower ('tower':
// its armour). `do`: 'buy', 'improve', 'move' (to `to`), 'fix', 'salvage', 'mark' (for the yard to mend next), 'fixAll'.
import { LOTS, SECTIONS, SPOTS } from '../gen/baseplan.js';
import { SIDES } from './sides.js';

/** What the player reads the base as. */
export const BASE_NAME = 'Cairn';
/** Take-offs flown while the comms still say how. */
export const TAUGHT = 3;
/** Sectors to fly, after an attack or the tower's fall, before another may come. */
export const QUIET = 6;

/** What each defence costs at first. */
export const DEFENCES = Object.freeze({ flak: 300, fieldgun: 400, popup: 500, pointdef: 500, smokegun: 500, mortar: 600, repairrig: 800, rocketcarrier: 900, battery: 900, flakbattery: 1000, beamtower: 1400, generator: 3000 });
/** Which defences may stand on the spots of each zone. */
export const ZONES = Object.freeze({
  inside: ['flak', 'popup', 'smokegun', 'mortar', 'repairrig', 'battery', 'flakbattery', 'generator'],
  wall: ['flak', 'fieldgun', 'pointdef', 'beamtower'],
  outside: ['fieldgun', 'popup', 'mortar', 'repairrig', 'rocketcarrier'],
  strip: ['flak', 'popup', 'pointdef', 'smokegun'],
});
/** What each of the nine buildings costs at levels I, II and III. */
export const BUILDINGS = Object.freeze({
  homes: [800, 4000, 12000], hangar: [3000, 12000, 36000], power: [1500, 5000, 13000], workshop: [1200, 4000, 10000], radar: [800, 3000, 8000],
  builders: [1500, 5000, 12000], gunnery: [1500, 5000, 13000], beacon: [2000, 6000, 14000], medical: [1000, 3500, 9000],
});
export const WALL_PRICES = Object.freeze([300, 900, 2400]);
/** The tower as it stands is level I, free; II and III are its armour. */
export const TOWER_PRICES = Object.freeze([0, 4000, 12000]);
/** What each defending ship costs at first. */
export const SHIP_PRICES = Object.freeze({ wayfarer: 1500, interceptor: 1500, gunship: 2000, tendership: 2000, nightjar: 2500, mattock: 2500, switchblade: 3000, shepherd: 3000, ironclad: 3000, grafter: 3000 });
/** What is sold so far: every defence, the wall ('wall'), the tower's armour ('tower') and the buildings that do something yet. */
export const ON_SALE = Object.freeze(['homes', 'power', 'workshop', 'radar', 'builders', 'gunnery', 'beacon', 'wall', 'tower', ...Object.keys(DEFENCES)]);

const LEVELS = [1, 1.5, 3]; // of the first price, what a defence's or a ship's level I, II and III cost
/** By what limits them: the building, and how many it allows by its level (none, I, II, III). */
const LIMITS = Object.freeze({
  defences: ['homes', [4, 10, 18, 26]], ships: ['hangar', [2, 4, 8, 16]], beamtower: ['power', [0, 2, 4, 6]], generator: ['power', [0, 1, 2, 3]], repairrig: ['workshop', [0, 1, 2, 3]],
});
const SHARE = Object.freeze({ fix: 1 / 4, fell: 1 / 8, salvage: 1 / 4 });
export const WORKSHOP_OFF = Object.freeze([0, 10, 20, 30]); // % off fixing, by its level
/** By its level (none, I, II, III): in how many sectors cleared the Builders' yard mends one thing, how many times as fast the Gunnery school makes the base's guns fire, and how many ships the Beacon brings. */
export const YARD_EVERY = Object.freeze([0, 3, 2, 1]);
export const SCHOOL = Object.freeze([1, 1.08, 1.16, 1.25]);
export const BEACON_SHIPS = Object.freeze([0, 1, 2, 3]);
/** The order `Fix all` pays in: these buildings, then the walls, then the rest from the cheapest. */
const FIRST = Object.freeze(['workshop', 'homes', 'power', 'hangar', 'builders']);

export const SPOT_AT = Object.freeze(Object.fromEntries(SPOTS.map((s) => [s.id, s])));
const LOT_IDS = LOTS.map(({ id }) => id), SECTION_IDS = SECTIONS.map(({ id }) => id);

/** The two flak guns by the strip that everyone is given. */
const given = () => ({ s1: { id: 'flak', level: 1, free: true }, s3: { id: 'flak', level: 1, free: true } });

/** The base every pilot starts with. */
export const newBase = () => ({ spots: given(), lots: {}, walls: {}, ships: [], tower: {}, quiet: 0, yard: { cleared: 0, next: null }, fell: null, starts: 0 });

// ---------- what is there ----------

/** The kind of place key `at` is: 'spot', 'lot', 'wall', 'ship', 'tower', or null. */
export function placeOf(at) {
  if (Object.hasOwn(SPOT_AT, at)) return 'spot';
  if (LOT_IDS.includes(at)) return 'lot';
  if (typeof at === 'string' && at.startsWith('wall') && SECTION_IDS.includes(Number(at.slice(4)))) return 'wall';
  if (/^ship(\d+)?$/.test(at)) return 'ship';
  return at === 'tower' ? 'tower' : null;
}

/** What stands at `at` ({ id, level, broken, free }), or null. */
export function thingAt(base, at) {
  switch (placeOf(at)) {
    case 'spot': return base.spots[at] ?? null;
    case 'lot': return base.lots[at] ?? null;
    case 'wall': { const w = base.walls[at.slice(4)]; return w ? { ...w, id: 'wall' } : null; }
    case 'ship': { const s = at === 'ship' ? null : base.ships[Number(at.slice(4))]; return s ? { ...s, id: s.ship } : null; }
    case 'tower': return base.tower.level ? { ...base.tower, id: 'tower' } : null;
    default: return null;
  }
}

/** Every key something stands at. */
export const keysOf = (base) => [
  ...Object.keys(base.spots), ...Object.keys(base.lots), ...Object.keys(base.walls).map((n) => `wall${n}`), ...base.ships.map((_, i) => `ship${i}`), ...(base.tower.level ? ['tower'] : []),
];

/** The prices of the levels of `id`, each what that level alone costs. */
function pricesOf(id) {
  if (Object.hasOwn(DEFENCES, id)) return LEVELS.map((k) => DEFENCES[id] * k);
  if (Object.hasOwn(SHIP_PRICES, id)) return LEVELS.map((k) => SHIP_PRICES[id] * k);
  return id === 'wall' ? WALL_PRICES : id === 'tower' ? TOWER_PRICES : BUILDINGS[id];
}

/** All a thing costs as it stands: every level of it. */
export const worth = ({ id, level }) => pricesOf(id).slice(0, level).reduce((sum, p) => sum + p, 0);

/** The level of building `id` as it counts: 0 with none, or with it broken. */
export function levelOf(base, id) {
  const b = Object.values(base.lots).find((t) => t.id === id);
  return b && !b.broken ? b.level : 0;
}

/** The same in a fight, with what has `broken` in it (keys) gone. */
export const levelLeft = (base, id, broken) => (broken.some((at) => base.lots[at]?.id === id) ? 0 : levelOf(base, id));

/** What building `id` at `level` allows, `{ [a key of LIMITS]: how many }`. */
export const allowsAt = (id, level) => Object.fromEntries(Object.entries(LIMITS).filter(([, [building]]) => building === id).map(([what, [, by]]) => [what, by[level]]));

/** What `what` (a key of LIMITS) allows as the base stands. */
export const allowed = (base, what) => LIMITS[what][1][levelOf(base, LIMITS[what][0])];

const whole = (t) => !t.broken;
/** How many of `base`'s defences (or those of kind `id`, or its ships) there are: all, or with `only` those that pass it. */
export function countOf(base, what, only = () => true) {
  const list = what === 'ships' ? base.ships : Object.values(base.spots).filter((t) => what === 'defences' || t.id === what);
  return list.filter(only).length;
}

/** Why one more of `id` may not be had, counting those that pass `only`, or null: `{ need, level }`, the building's level that would allow it, or `{ broken }`. */
function over(base, id, only) {
  for (const what of id in SHIP_PRICES ? ['ships'] : ['defences', ...(id in LIMITS ? [id] : [])]) {
    const count = countOf(base, what, only);
    if (count < allowed(base, what)) continue;
    const [building, by] = LIMITS[what], b = Object.values(base.lots).find((t) => t.id === building);
    if (b?.broken) return { broken: building };
    const level = by.findIndex((n) => n > count);
    return level < 0 ? { most: true } : { need: building, level };
  }
  return null;
}

/** Whether a gun may be on the wall spot `at`: its section built and whole. Every other spot always. */
const sectionUp = (base, at) => SPOT_AT[at]?.zone !== 'wall' || Boolean(base.walls[at.slice(1)] && !base.walls[at.slice(1)].broken);

/** Whether `id` may stand at `at`, whatever is there now. */
function takes(at, id) {
  const kind = placeOf(at);
  if (kind === 'spot') return ZONES[SPOT_AT[at].zone].includes(id);
  return kind === 'lot' && Object.hasOwn(BUILDINGS, id);
}

/** The empty spots or lots the thing at `at` may be moved to. */
export function movesFor(base, at) {
  const t = thingAt(base, at), kind = placeOf(at);
  if (!t || (kind !== 'spot' && kind !== 'lot')) return [];
  return (kind === 'spot' ? Object.keys(SPOT_AT) : LOT_IDS).filter((to) => !thingAt(base, to) && takes(to, t.id) && (kind !== 'spot' || sectionUp(base, to)));
}

/** What mending the broken thing `t` costs, less the Workshop's share. */
const fixPrice = (base, t) => Math.ceil((worth(t) * (t.broken === 'fell' ? SHARE.fell : SHARE.fix) * (100 - WORKSHOP_OFF[levelOf(base, 'workshop')])) / 100);
/** What was paid for it: of the two guns given, all but the first level. */
const paidFor = (t) => worth(t) - (t.free ? pricesOf(t.id)[0] : 0);
/** What salvaging it gives. */
const salvageOf = (t) => Math.floor(paidFor(t) * SHARE.salvage);

// ---------- changing it ----------

/** `base` with `thing` at `at` (null: gone). A ship salvaged leaves the list, the ones after it moving up. */
function put(base, at, thing) {
  const without = (map, key) => { const { [key]: _, ...rest } = map; return thing ? { ...map, [key]: thing } : rest; };
  switch (placeOf(at)) {
    case 'spot': return { ...base, spots: without(base.spots, at) };
    case 'lot': return { ...base, lots: without(base.lots, at) };
    case 'wall': return { ...base, walls: without(base.walls, at.slice(4)) };
    case 'ship': {
      const i = at === 'ship' ? base.ships.length : Number(at.slice(4)), ships = [...base.ships];
      if (thing) ships[i] = thing;
      else ships.splice(i, 1);
      return { ...base, ships };
    }
    default: return { ...base, tower: thing ?? {} };
  }
}

/** `t` as the save keeps what stands at `at`. */
function record(at, t, changes) {
  const next = { ...t, ...changes };
  const kind = placeOf(at);
  if (!next.broken) delete next.broken;
  if (kind === 'wall' || kind === 'tower' || kind === 'ship') delete next.id;
  return next;
}

/** The yard's mark, kept on what it was on: gone with what is mended (`to` null) or salvaged (`gone` too), and following what moves. */
function marked(base, from, to, gone = false) {
  let next = base.yard.next;
  if (next === null) return base;
  if (next === from) next = to;
  else if (gone && placeOf(from) === 'ship' && placeOf(next) === 'ship' && Number(next.slice(4)) > Number(from.slice(4))) next = `ship${Number(next.slice(4)) - 1}`;
  return next === base.yard.next ? base : { ...base, yard: { ...base.yard, next } };
}

const no = (why) => ({ ok: false, why });
const done = (base, cost) => ({ ok: true, base, cost });

const ACTS = {
  buy(base, { at, id }) {
    const kind = placeOf(at);
    if (kind === 'wall' || kind === 'tower') {
      if (thingAt(base, at)) return no({ taken: true });
      const level = kind === 'wall' ? 1 : 2;
      return done(put(base, at, { level }), pricesOf(kind)[level - 1]);
    }
    if (kind === 'ship') {
      if (at !== 'ship' || !Object.hasOwn(SHIP_PRICES, id)) return no({ unknown: true });
      const full = over(base, id);
      return full ? no(full) : done(put(base, at, { ship: id, level: 1 }), SHIP_PRICES[id]);
    }
    if (!kind || !takes(at, id)) return no({ zone: true });
    if (thingAt(base, at)) return no({ taken: true });
    if (kind === 'lot') return Object.values(base.lots).some((t) => t.id === id) ? no({ built: true }) : done(put(base, at, { id, level: 1 }), BUILDINGS[id][0]);
    if (!sectionUp(base, at)) return no(base.walls[at.slice(1)] ? { wallFirst: Number(at.slice(1)) } : { wall: Number(at.slice(1)) });
    const full = over(base, id);
    return full ? no(full) : done(put(base, at, { id, level: 1 }), DEFENCES[id]);
  },
  improve(base, { at }) {
    const t = thingAt(base, at);
    if (!t) return no({ unknown: true });
    if (t.broken) return no({ fixFirst: true });
    const price = pricesOf(t.id)[t.level];
    return price === undefined ? no({ most: true }) : done(put(base, at, record(at, t, { level: t.level + 1 })), price);
  },
  move(base, { at, to }) {
    if (!movesFor(base, at).includes(to)) return no({ zone: true });
    const t = thingAt(base, at);
    return done(marked(put(put(base, at, null), to, t), at, to), 0);
  },
  fix(base, { at }) {
    const t = thingAt(base, at);
    if (!t?.broken) return no({ unknown: true });
    const kind = placeOf(at);
    if (kind === 'spot' && !sectionUp(base, at)) return no({ wallFirst: Number(at.slice(1)) });
    const full = (kind === 'spot' || kind === 'ship') && over(base, t.id, whole);
    if (full) return no(full);
    return done(marked(put(base, at, record(at, t, { broken: false })), at, null), fixPrice(base, t));
  },
  salvage(base, { at }) {
    const t = thingAt(base, at);
    if (!t?.broken) return no({ unknown: true });
    if (placeOf(at) === 'wall' && base.spots[`w${at.slice(4)}`]) return no({ gunOn: true });
    return done(marked(put(base, at, null), at, null, true), -salvageOf(t));
  },
  /** The yard's next, or (marked already) the cheapest again. */
  mark(base, { at }) {
    if (!thingAt(base, at)?.broken) return no({ unknown: true });
    if (!levelOf(base, 'builders')) return no(Object.values(base.lots).some((t) => t.id === 'builders') ? { broken: 'builders' } : { need: 'builders', level: 1 });
    const r = ACTS.fix(base, { at });
    return r.ok ? done({ ...base, yard: { ...base.yard, next: base.yard.next === at ? null : at } }, 0) : r;
  },
};

/** The broken things in the order `Fix all` pays for them. */
function fixOrder(base) {
  const broken = keysOf(base).filter((at) => thingAt(base, at).broken);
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
 * `{ fixFirst }`, `{ taken }`, `{ built }`, `{ zone }` or `{ unknown }`. `base` is never changed.
 */
export function tryAct(base, act, wallet = Infinity) {
  if (act.do === 'fixAll') {
    const r = fixAll(base, wallet);
    if (r.keys.length) return done(r.base, r.cost);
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

/** `base` with what stands at `at` broken; a section of wall takes the gun on it down with it. The tower's armour breaks only as the tower falls. */
export function breakAt(base, at) {
  const t = thingAt(base, at);
  if (!t || t.broken || at === 'tower') return base;
  const next = put(base, at, record(at, t, { broken: true }));
  return placeOf(at) === 'wall' ? breakAt(next, `w${at.slice(4)}`) : next;
}

/** The tower has fallen to `by`: all that still stood is broken and marked so, and quiet follows. */
export function fall(base, by) {
  const now = keysOf(base).reduce((b, at) => {
    const t = thingAt(b, at);
    return t.broken ? b : put(b, at, record(at, t, { broken: 'fell' }));
  }, base);
  return { ...now, fell: by, quiet: QUIET };
}

/** `base` with one more sector flown: one nearer to when an attack may come, and what brought its tower down forgotten by then. */
export const quieter = (base) => (base.quiet > 0 ? { ...base, quiet: base.quiet - 1, fell: base.quiet > 1 ? base.fell : null } : base);

// ---------- the Builders' yard ----------

/** What the yard mends next and in how many sectors cleared, `{ at, left }`: what is marked, else the cheapest of what could be fixed by paying. Null with no yard, a broken one, or nothing for it. */
export function yardWork(base) {
  const every = YARD_EVERY[levelOf(base, 'builders')];
  if (!every) return null;
  const can = keysOf(base).flatMap((at) => { const r = ACTS.fix(base, { at }); return r.ok ? [{ at, cost: r.cost }] : []; });
  if (!can.length) return null;
  const { at } = can.find((c) => c.at === base.yard.next) ?? can.reduce((a, b) => (b.cost < a.cost ? b : a));
  return { at, left: Math.max(1, every - base.yard.cleared) };
}

/** `base` with one more sector cleared: what the yard is on nearer to whole, or mended for nothing. */
export function yardOn(base) {
  const work = yardWork(base);
  if (!work) return base;
  const now = work.left > 1 ? base : ACTS.fix(base, work).base;
  return { ...now, yard: { ...now.yard, cleared: work.left > 1 ? base.yard.cleared + 1 : 0 } };
}

// ---------- the save ----------

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const count = (v, most = Number.MAX_SAFE_INTEGER) => (Number.isFinite(Number(v)) ? Math.min(most, Math.max(0, Math.floor(Number(v)))) : 0);
const levelIn = (v, least = 1) => (Number.isInteger(v) && v >= least && v <= 3 ? v : null);
const damage = (v) => (v === 'fell' ? 'fell' : v ? true : false);

/**
 * `saved` made whole (an old save gets the free start), and `paidBack`: the credits owed for what could stand nowhere,
 * all that was paid for it if whole and its salvage if broken. A base that play made comes through as it is.
 */
export function mergeBase(saved) {
  const src = isObject(saved) ? saved : {};
  let base = { ...newBase(), starts: count(src.starts, TAUGHT) }, paidBack = 0;
  if (isObject(src.spots)) base.spots = {};
  const back = (t) => { paidBack += t.broken ? salvageOf(t) : paidFor(t); };
  let free = 0;
  /** A spot's or a lot's thing as saved, or null for one that is none. */
  const thing = (t) => {
    const building = Object.hasOwn(BUILDINGS, t?.id);
    if (!building && !Object.hasOwn(DEFENCES, t?.id)) return null;
    if (!levelIn(t.level)) return null;
    const next = { id: t.id, level: t.level };
    if (damage(t.broken)) next.broken = damage(t.broken);
    if (t.free && t.id === 'flak' && free < 2) { next.free = true; free++; }
    return next;
  };

  for (const n of SECTION_IDS) {
    const w = src.walls?.[n];
    if (levelIn(w?.level)) base.walls[n] = damage(w.broken) ? { level: w.level, broken: damage(w.broken) } : { level: w.level };
  }
  const homeless = [];
  const mayStand = (at, t) => takes(at, t.id) && !(placeOf(at) === 'lot' && Object.values(base.lots).some((o) => o.id === t.id));
  /** `t` put at `at`, a gun on a broken section broken with it. */
  const stand = (at, t) => { base = put(base, at, !t.broken && !sectionUp(base, at) ? { ...t, broken: true } : t); };
  const built = (at) => SPOT_AT[at]?.zone !== 'wall' || Boolean(base.walls[at.slice(1)]);
  for (const [at, saved] of [...Object.entries(isObject(src.lots) ? src.lots : {}), ...Object.entries(isObject(src.spots) ? src.spots : {})]) {
    if (placeOf(at) !== 'spot' && placeOf(at) !== 'lot') continue;
    const t = thing(saved);
    if (!t) continue;
    if (mayStand(at, t) && built(at) && !thingAt(base, at)) stand(at, t);
    else homeless.push(t);
  }
  for (const t of homeless) {
    const places = Object.hasOwn(BUILDINGS, t.id) ? LOT_IDS : Object.keys(SPOT_AT);
    const to = places.find((at) => !thingAt(base, at) && mayStand(at, t) && sectionUp(base, at));
    if (to) stand(to, t);
    else back(t);
  }

  for (const s of Array.isArray(src.ships) ? src.ships : []) {
    if (!Object.hasOwn(SHIP_PRICES, s?.ship) || !levelIn(s.level)) continue;
    const next = damage(s.broken) ? { ship: s.ship, level: s.level, broken: damage(s.broken) } : { ship: s.ship, level: s.level };
    if (base.ships.length < LIMITS.ships[1].at(-1)) base.ships.push(next);
    else back({ ...next, id: s.ship });
  }
  if (levelIn(src.tower?.level, 2)) base.tower = src.tower.broken ? { level: src.tower.level, broken: 'fell' } : { level: src.tower.level };
  base.quiet = count(src.quiet, QUIET);
  base.fell = base.quiet > 0 && Object.hasOwn(SIDES, src.fell) ? src.fell : null;
  const next = src.yard?.next;
  base.yard = { cleared: count(src.yard?.cleared), next: typeof next === 'string' && placeOf(next) && thingAt(base, next)?.broken ? next : null };
  return { base, paidBack };
}

/** `base` with another take-off flown. */
export const tookOff = (base) => ({ ...base, starts: Math.min(TAUGHT, base.starts + 1) });

/** `base` as the scene draws it (render/base.js): a pad with a ship for each whole one, the tower in its armour, or in scaffolding while quiet follows its fall, and what the yard is on in scaffolding too (`mending`). */
export function sceneOf(base) {
  const { ships, fell } = base, { at } = yardWork(base) ?? {}, on = at ? thingAt(base, at) : null;
  const { spots, lots, walls } = on && at !== 'tower' && placeOf(at) !== 'ship' ? put(base, at, record(at, on, { mending: true })) : base;
  const tower = fell ? { hurt: true } : { ...(base.tower.level && !base.tower.broken && { level: base.tower.level }), ...(at === 'tower' && { mending: true }) };
  return { spots, lots, walls, tower, pads: Math.min(4, ships.filter(whole).length) };
}

/** How many things of `base` are broken: what the build map offers to fix. */
export const brokenIn = (base) => keysOf(base).filter((at) => thingAt(base, at).broken).length;
