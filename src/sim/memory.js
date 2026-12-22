// What the pilots remember (docs/superpowers/specs/2026-12-21-radio-voices-design.md §3.3). A named pilot of either side
// keeps their deeds (`p.deeds`, newest first): `{ what, who, name, by, at, front, sector, kind, n }`, `what` 'got' (they
// shot `who` down), 'fell' (were shot down by `who`) or 'lost' (their friend `who` was killed by `by`); `who` and `by` are
// 'you' or a pilot's id, `name` the callsign of `who`, for when that pilot is gone, `at` the war's clock as that run
// banked, `kind` the damage kind of the last blow, `n` how often (two or more). What does not apply is left out. The war
// keeps its clock (`flown`, the runs banked at war) and the side last flown for (`lastSide`). All of it is absent from a
// save from before it, and reads as nothing. Pure.
import { hasHistory, tierOf, traitsOf } from './pilots.js';
import { nameOf } from './radio.js';

/** A pilot remembers this many deeds… */
export const DEEDS_MAX = 4;
/** …each for this many runs. */
export const DEED_FADE = 20;
/** A squadmate killed is missed for this many runs after. */
export const FALLEN_RUNS = 3;
const WHATS = ['got', 'fell', 'lost'];
/** The damage kinds a deed keeps (matchups.js KINDS): slugs, a beam or bolts, a blast. Acid, heat, a collision: none. */
const DEED_KINDS = ['kinetic', 'energy', 'explosive'];
/** The longest a saved id or callsign, and a front's name, may be (pilots.js NAME_MAX, campaign.js mergeFront). */
const ID_MAX = 40, FRONT_MAX = 60;

/** The runs flown at war: a save from before the clock starts at its campaign's runs and its history's together. */
export const flownOf = (war) => war.flown ?? war.campaign.runs + war.history.reduce((n, h) => n + h.runs, 0);

/** Where a blow landed, as a deed keeps it: the route's `sector` (none in a debug sim) and the damage `kind` (see DEED_KINDS). */
export const blowAt = (sector, kind) => ({ ...(sector ? { sector } : {}), ...(DEED_KINDS.includes(kind) ? { kind } : {}) });

/** The newest deed of `pilot` (a pilot's, or a mate's) that is `what` with `id` ('lost': the one who killed their friend), or undefined. */
export const deedWith = (pilot, what, id) => pilot.deeds?.find((d) => d.what === what && (what === 'lost' ? d.by : d.who) === id);
/** Whether `pilot` has anything to remember of pilot `id`. */
export const remembers = (pilot, id) => WHATS.some((what) => deedWith(pilot, what, id) !== undefined);

/**
 * `list` with `deed` the newest: the same deed again (what, who, by) raises its count and takes the new date and place;
 * past DEEDS_MAX the oldest before it that is not about you goes, else the oldest.
 */
export function addDeed(list, deed) {
  const same = list.find((d) => d.what === deed.what && d.who === deed.who && d.by === deed.by);
  const out = [same ? { ...deed, n: (same.n ?? 1) + 1 } : deed, ...list.filter((d) => d !== same)];
  if (out.length > DEEDS_MAX) {
    const other = out.findLastIndex((d, i) => i > 0 && d.who !== 'you' && d.by !== 'you');
    out.splice(other > 0 ? other : out.length - 1, 1);
  }
  return out;
}

/**
 * The deeds of a banked run, the `at`th on the clock, written onto `rosters` (`{ [side]: [pilot] }`, as it was settled:
 * the dead are gone from it, and their deeds with them), from `was` (the rosters as it launched), `met` (pilots.js
 * foldMet's), the flown `side`, the ids of the `squadron` who launched with it and the `front` it was flown on. A
 * downing with a name behind it (you, or a named pilot) is kept by both, and a friend it killed by every squadmate who
 * launched, or everyone who flew in the rival's flight (`met`'s `flight`). Every pilot's deeds older than DEED_FADE go.
 */
export function recordDeeds(rosters, { met, was, side, squadron, at, front }) {
  const known = new Map(Object.values(was).flat().map((p) => [p.id, p]));
  const living = new Set(Object.values(rosters).flat().map((p) => p.id));
  const fresh = new Map();
  const note = (id, deed) => {
    if (living.has(id)) fresh.set(id, [...(fresh.get(id) ?? []), { ...deed, at, front }]);
  };
  const named = (id) => (id === 'you' ? {} : { name: known.get(id).callsign });
  for (const [id, m] of Object.entries(met)) {
    const p = known.get(id);
    if (!p) continue;
    if (m.felled) note(id, { what: 'got', who: 'you', ...m.felled });
    const { who, sector, kind } = m.downed ?? {};
    if (!who || (who !== 'you' && !known.has(who))) continue;
    const where = blowAt(sector, kind);
    note(id, { what: 'fell', who, ...named(who), ...where });
    note(who, { what: 'got', who: id, name: p.callsign, ...where });
    if (living.has(id)) continue;
    const friends = p.side === side ? squadron : m.flight ?? [];
    for (const f of friends) if (f !== id) note(f, { what: 'lost', who: id, name: p.callsign, by: who, ...blowAt(sector) });
  }
  const after = (p) => {
    const { deeds = [], ...rest } = p;
    const kept = (fresh.get(p.id) ?? []).reduce(addDeed, deeds).filter((d) => at - d.at < DEED_FADE);
    return kept.length > 0 ? { ...rest, deeds: kept } : rest;
  };
  return Object.fromEntries(Object.entries(rosters).map(([s, roster]) => [s, roster.map(after)]));
}

/** Whether a pilot of `roster` flies under `callsign`: a dead pilot's goes back to be drawn again. */
const flies = (roster, callsign) => roster.some((p) => p.callsign === callsign);

/**
 * The deeds of pilot `p` of `roster` that their mate may speak of: not a friend lost whose callsign another now flies
 * under, who would be taken for them.
 */
export const deedsToSay = (p, roster) => (p.deeds ?? []).filter((d) => d.what !== 'lost' || !flies(roster, d.name));

/**
 * What a run for `side` takes of the war's memory of the other side for its radio (voices/onair.js): `foes`, by id, each
 * pilot with something between you (`downed` and `kills` with you, runs on your `wing`, `falls` in all, their `deeds`);
 * `mine`, your side's pilots' ids; `dead`, your dead's callsigns that nobody else now flies under; `ward`, the rivals you
 * know who are recovering, who may call but never fly; `fronts`, the names the war still knows and `at`, its clock.
 * Null with nothing between you and them.
 */
export function rivalPast(war, side) {
  const c = war.campaign;
  if (!c.sides.includes(side)) return null;
  const theirs = c.rosters[c.sides.find((s) => s !== side)], mine = c.rosters[side];
  const known = theirs.filter((p) => hasHistory(p) || p.deeds);
  if (known.length === 0) return null;
  return {
    foes: Object.fromEntries(known.map((p) => [p.id, { ...p.record.you, falls: p.record.downed, deeds: p.deeds ?? [] }])),
    mine: mine.map((p) => p.id),
    dead: c.dead.filter((d) => d.side === side && !flies(mine, d.callsign)).map((d) => d.callsign),
    ward: known.filter((p) => p.out > 0 && hasHistory(p))
      .map((p) => ({ id: p.id, seed: p.seed, side: p.side, callsign: p.callsign, habit: p.habit, tier: tierOf(p.xp), traits: traitsOf(p), out: p.out })),
    fronts: [c.front.name, ...war.history.map((h) => h.name)],
    at: flownOf(war),
  };
}

/**
 * What a run for `side`, with `slots` places in its squadron, takes of the war's memory for the radio (voices/facts.js):
 * `fallen`, the callsign of the last squadmate killed flying with you in the last FALLEN_RUNS runs of this campaign (null:
 * none, every place picked again, or another pilot flies under it now), `knew`, the ids of those who flew with them
 * then, `changedSides`, whether you last flew for the other side, and `rivals`, see rivalPast (left out when null).
 */
export function pastFor(war, side, slots) {
  const c = war.campaign, at = flownOf(war), roster = c.rosters[side] ?? [];
  const room = (c.squadron[side]?.length ?? 0) < slots;
  const fallen = room ? c.dead.findLast((d) => d.side === side && at - d.lost < FALLEN_RUNS && !flies(roster, d.callsign)) : undefined;
  const rivals = rivalPast(war, side);
  return { fallen: fallen?.callsign ?? null, knew: fallen?.with ?? [], changedSides: war.lastSide !== undefined && war.lastSide !== side, ...(rivals ? { rivals } : {}) };
}

const text = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
const count = (v) => Number.isInteger(v) && v >= 0;

/** A saved pilot's deeds, repaired: each with a known `what`, its `who` and `at`, the rest only where it is what it should be; at most DEEDS_MAX. Undefined for none. */
export function mergeDeeds(saved) {
  if (!Array.isArray(saved)) return undefined;
  const out = saved.filter((d) => d !== null && typeof d === 'object' && WHATS.includes(d.what) && text(d.who, ID_MAX) && (d.who === 'you' || text(d.name, ID_MAX)) && count(d.at) && (d.what !== 'lost' || text(d.by, ID_MAX)))
    .slice(0, DEEDS_MAX)
    .map((d) => ({
      what: d.what, who: d.who, ...(d.who === 'you' ? {} : { name: d.name }), ...(d.what === 'lost' ? { by: d.by } : {}), at: d.at,
      ...(text(d.front, FRONT_MAX) ? { front: d.front } : {}), ...blowAt(count(d.sector) ? d.sector : 0, d.kind), ...(count(d.n) && d.n > 1 ? { n: d.n } : {}),
    }));
  return out.length > 0 ? out : undefined;
}

/** How long ago a deed `back` runs before the last was, in words. */
const AGO = ['last time out', 'two runs back', 'three runs back', 'four runs back', 'five runs back'];
export const ago = (back) => AGO[back] ?? 'a long while back';
const TIMES = ['', '', ' twice', ' three times', ' four times', ' five times'];

/**
 * What `pilot` remembers, a line a deed for their dossier, newest first: `war` gives the clock, the fronts it still
 * knows by name (this one and its history's: an older one is only its sector) and who bears a callsign now.
 */
export function remembered(pilot, war) {
  const fronts = [war.campaign.front.name, ...war.history.map((h) => h.name)];
  const pilots = Object.values(war.campaign.rosters).flat();
  /** Who `id` is now, or null for a pilot since gone. */
  const called = (id) => {
    if (id === 'you') return 'you';
    const p = pilots.find((x) => x.id === id);
    return p ? nameOf(p.callsign) : null;
  };
  return (pilot.deeds ?? []).map((d) => {
    const who = d.who === 'you' ? 'you' : nameOf(d.name);
    const by = d.what === 'lost' ? called(d.by) : null;
    const many = d.n ? TIMES[d.n] ?? ` ${d.n} times` : '';
    const did = d.what === 'fell' ? `Shot down${many} by ${who}` : d.what === 'got' ? `Shot ${who} down${many}` : `Lost ${who}${by ? ` to ${by}` : ''}`;
    const front = fronts.includes(d.front) ? `at the ${d.front}` : null;
    const sector = d.sector ? `sector ${d.sector}` : null;
    const place = front ? ` ${[front, sector].filter(Boolean).join(', ')}` : sector ? ` in ${sector}` : '';
    return `${did}${many ? ', last' : ''}${place}, ${ago(Math.max(0, flownOf(war) - d.at))}`;
  });
}
