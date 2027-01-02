// One attack on your base fought in two places, on its ground and over it (the home-planet design's §14.3): the record that crosses with you, and what
// goes on in the place you are not in. The record is plain data: the clock, the waves, every dropship with its squad, their cruiser, the raiders, the
// base's ships and what is broken. basefight.js and basespace.js are each made from it (`both`) and hand it back (`handBack`). While you are above, a
// squad on the ground is stopped by the base by itself, and may break something first; while you are below, a dropship above crosses by the clock and
// comes down before you. Every draw here is on a fork named by the squad or the shot, never by when you crossed. What settles so is never paid.
import { createRng } from '../core/rng.js';
import { wayNumber } from '../gen/baseplan.js';
import { GARAGE } from '../gen/garageplan.js';
import { breakAt, fall, garageBegins, garageKept, garageLine, levelStands, onDuty, readyOf, wreckedIn } from './base.js';
import { LANDS, STALKERS, landingOf } from './smallforce.js';
import { ABOVE_WORTH, SQUAD, bothDrops, breaks, drawBroken, forceAt, groundGuard, guardOf, landingOrder, postFor, postLost, satBreaks, wavesOf } from './baseattack.js';
import { REPAIR_TIME } from './capitalraid.js';
import { ABOVE, FLIES } from './cruiserabove.js';
import { BASE_REPAIR, REPAIR } from './groundcrew.js';
import { BURNS, LEGS } from './stalkers.js';
import { afterSquads, meetSquad } from './garagealone.js';
import { STOP_DOWN, recover } from './stops.js';
import { sharesOf } from './baseships.js';
import { bringsDestroyer } from './baseraiders.js';
import { piecesAgain, piecesKept } from './pieces.js';
import { satBegins } from './satellite.js';
import { lastBegins, lostIfLeft } from './lastfliers.js';
import { beginPods, podsLeft, shipLeft } from './podsboth.js';
import { CRUISER_OF } from '../gen/cruiserplan.js';

/** In how many waves its dropships come. */
const WAVES = Object.freeze({ assault: 3, siege: 4 });
/** Its dropships by wave: an assault's heaviest last, as in any attack; a siege's lightest. */
export function bothWaves(s, size, n = bothDrops(s, size)) {
  const waves = wavesOf(s, size, PACE.next[size], n, WAVES[size]);
  return size === 'siege' ? waves.reverse() : waves;
}
/**
 * The clock of the waves, in s: a dropship `crosses` from where it sets out above to the way down, the first of them, already `begun` that far, `first` s after you arrive; a wave ends `lasts` after it set out, whatever has become of it
 * (`BY_CLOCK`: so much of it stands, for waves.js), and the next sets out a `breath` later: the attack is as long wherever you fight it. `next`: between two of a wave; a siege's come one by one, as in a siege of the ground alone, for more than a few over the tower at once are what fells it.
 */
export const PACE = Object.freeze({ crosses: 46, first: 2, begun: 0.35, lasts: Object.freeze({ assault: 84, siege: 88 }), breath: 12, next: Object.freeze({ assault: 8, siege: 44 }) });
export const BY_CLOCK = Infinity;
/** …as waves.js takes it. */
export const wavesAt = (size) => ({ first: PACE.first, lasts: PACE.lasts[size], breath: [PACE.breath, PACE.breath] });
/** s that raiders who fought you take to come after you. */
export const FOLLOWS = 6;
/**
 * A squad left to the base: s from its dropship's coming through till it drives, and then till the base has settled it. Till then it takes so much of the tower: `most` of it with nothing in its way, and the less the more stands guard (`past`: where a guard of `unit / past` halves
 * it, `unit` what each dropship is of the attack's force), and one that stood at it as you left, `tower` more. Below, too, one nobody fights drives on to the tower, and its dropship over it, which does most of the harm: one still up takes `over` of a whole squad's share at the least, whatever has become of its squad: the most in a siege, where several are over it at once. No two go alike: each takes so many times its share as is drawn within `luck`.
 */
export const ALONE = Object.freeze({ lands: 27, takes: 40, tower: 1 / ABOVE.fells, most: Object.freeze({ assault: 0.255, siege: 0.214 }), over: Object.freeze({ assault: 1 / 3, siege: 0.5 }), past: 0.005, luck: Object.freeze([0.5, 1.5]) });
/** Of the cruiser's shots while you are above, how many a base stops by its guns alone: `most` of them where it stands guard as one with everything built (`guard`), as measured below with nobody firing; and how many a dome that stands takes of the rest. */
export const SHOTS_STOPPED = Object.freeze({ most: 0.35, guard: 81, dome: 0.35 });
/** The base's rigs mend the tower while you are above as they do below (groundcrew.js BASE_REPAIR): once it is `under` that a charge gives it `tower` of its hull, one each `every` s, the drive and the setting up with it. It `costs` so many, for below about half of them go to the guns and the wall. */
export const MENDS = Object.freeze({ under: BASE_REPAIR.towerUnder, tower: BASE_REPAIR.tower, every: BASE_REPAIR.most + 3, costs: 2 });
/** Groups of raiders that go for the base itself with each wave, below: the rest of them are for whoever is above. */
export const RAIDS = 1;
const LOOKS = 1;       // s between two looks for a rig with a charge left, once none was found
const STOPPED = 0.1;   // a squad that took less of the tower than this, and broke nothing, was stopped

/** The attack `fight` (`{ by, size, base, from, posts }`) as it begins, for the fight from `seed` at `sector`. */
export function beginBoth({ by, size, base, from = null, posts = null, destroyers }, { seed, sector }) {
  return {
    lands: LANDS, seed, sector, by, size, base, posts, order: from ?? landingOrder(createRng(seed).fork('landings')), duty: onDuty(base),
    legs: 0, t: 0, last: lastBegins(), broken: [], tower: 1, called: 0, beacons: [],
    rigs: Object.fromEntries(Object.entries(base.spots).filter(([, { id, broken }]) => id === 'repairrig' && !broken).map(([at]) => [at, REPAIR.charges])), stood: { t: 0, hulls: {}, domes: {} }, taken: [], mends: 0,
    waves: null, sent: 0, drops: [],
    cruiser: { here: false, gone: 0, due: ABOVE.first, every: ABOVE.every[size], more: 0, armed: true, hull: 1, parts: {}, told: 0 },
    raiders: [], raid: [], owed: null, roster: null, escorted: -1, ships: null, posted: null, fell: null, sat: levelStands(base.sat) > 0 ? satBegins(levelStands(base.sat)) : null,
    ...(bringsDestroyer({ by, destroyers }, sector) && { destroyer: { at: 'due' } }), // (then 'here', as you left it over the planet, destroyerKept, or 'gone')
    ...(by === 'bloom' && { pods: beginPods({ seed, sector, size, base }) }), // (what lands is pods, and their cruiser the Crescent: podsboth.js)
  };
}

/** A squad of three of full size that a vehicle kept so can have come in: a shield vehicle and who sheltered by it, second, or two tanks and one other (which, tells nothing of the rest). */
const cameIn = ({ kind, i }) => (kind === 'stalker' ? [kind] : kind === 'tank' ? [kind, kind, 'siegegun'] : kind === 'shield' ? [kind, 'siegegun'] : i === 1 ? ['shield', kind] : ['tank', 'tank', kind]);
/** What is left of a squad of three of full size, `squad`, as the landing that stands for it now (smallforce.js): together as strong and counted as it was, as far on its way, each in a place of its own. */
function asLanding(squad) {
  return [...new Set(squad.map((v) => v.kind))].flatMap((kind) => {
    const old = squad.filter((v) => v.kind === kind), few = cameIn(old[0]), all = kind === 'stalker' ? Array(STALKERS).fill(kind) : landingOf(few);
    const places = all.flatMap((k, i) => (k === kind ? [i] : [])), each = places.length / few.filter((k) => k === kind).length, n = Math.ceil(old.length * each), sum = (of) => old.reduce((t, v) => t + v[of], 0);
    return places.slice(0, n).map((i, k) => {
      const v = old[k % old.length];
      return { ...v, i, hull: (sum('hull') * each) / n, counts: sum('counts') / n, legs: v.legs && { ...v.legs, off: [...v.legs.off], took: v.legs.took.map((d) => d / STALKERS) } };
    });
  }).sort((a, b) => a.i - b.i);
}
/** The record `kept` as this version fights it: one saved before seven drove from a dropship (it has no `lands`) had threes of full size on the ground. Its own copy. */
export function broughtUp(kept) {
  const both = structuredClone(kept);
  if (both.lands) return both;
  const drops = both.pods ? both.drops : both.drops.map((d) => ({ ...d, squad: d.squad && asLanding(d.squad) }));
  return { ...both, lands: LANDS, last: both.last ?? lastBegins(), raid: both.raid ?? [], drops };
}

/** What the attack `both` stands up to now: `base` with all that has broken in it. */
export const baseNow = (both) => garageKept(both.broken.reduce(breakAt, both.base), both.garage);
/** …as it is drawn: each ship at the berth it had as the attack began. */
export const standsNow = (both) => ({ ...baseNow(both), ships: both.base.ships });
/** What `both` counts as, in dropships: those of the force and the cruiser. */
export const unitsOf = ({ sector, size, pods }) => pods?.total ?? bothDrops(sector, size) + ABOVE_WORTH;
/** How many squads one of its loads is to the Garage's vehicles: a dropship's is one, and all its pods together are as many as a navy's dropships would be. */
const squadsIn = ({ sector, size, pods }) => (pods ? bothDrops(sector, size) / pods.total : 1);
export const shotsLeft = ({ size, cruiser }) => ABOVE.shots[size] + cruiser.more - cruiser.gone;
/** How much of dropship `d`'s load is left, of a whole squad. */
const loadLeft = (d) => (d.at === 'gone' ? 0 : d.squad ? d.squad.reduce((n, v) => n + v.counts, 0) / SQUAD : 1);
const lying = ({ legs }) => (legs?.off.length ?? 0) >= LEGS.lies;
/** Whether any of it stood at the tower as you left it. */
const atTower = ({ stands, squad }) => stands !== null || Boolean(squad?.some((v) => v.stands !== null));
/** …and so many vehicles are on the ground. */
export const vehiclesDown = (both) => both.drops.reduce((n, d) => n + (d.at === 'down' ? (d.squad ? d.squad.length : both.pods?.each ?? LANDS) : 0), 0);
/** The landing ground the `n`th dropship's wave comes down on first. */
export const groundOfWave = ({ order }, w) => order[w % order.length];

/** What breaks of `base` by so many `units` of the attack's force, drawn on `draw`: its share of what the whole of it breaks alone, `guard` (keys) the ships that hold the ground. */
function brokenBy(both, base, units, draw, guard) {
  const force = forceAt(both.sector, both.size), all = breaks(force, groundGuard(base, guard, both.garage));
  return units > 0 ? drawBroken(base, (all * units) / unitsOf(both), draw, guard) : [];
}

/**
 * The ground while you are above, for the attack `both`, whose record it changes. `broken`: what has broken since you came up; `withYou()`: the keys of the ships that are up with you; `lost(keys)`: told of what a squad breaks, ships among it; `emit`: the sim's.
 * `as`: what a squad left alone does, ALONE's, or a pack, podsboth.js PODS_ALONE's, which takes its share bit by bit. `step(dt)`, `left()`: how many squads are down there or on their way down; `strike(n)`: shot `n` of the cruiser's comes down: 'stopped', 'dome', or 'lands', with one thing broken and its part of the tower gone.
 */
export function createGroundAlone(both, { emit, broken, withYou, lost }, as = ALONE) {
  let passed = 0;
  const line = garageLine(both.base), garage = both.garage ?? garageBegins(both.base);
  if (garage) both.garage = garage;
  const rng = (what) => createRng(both.seed).fork(`both ${what}`), now = () => broken.reduce(breakAt, baseNow(both)), guard = () => { const up = withYou(); return both.duty.filter((at) => !up.includes(at)); };
  /** What a whole squad takes of the tower in all, by its `luck`, the guard `on` that holds `base` in its way. */
  function takesOf(luck, base, on) {
    const unit = forceAt(both.sector, both.size) / unitsOf(both);
    return as.most[both.size] * (unit / (unit + as.past * groundGuard(base, on, garage))) * luck;
  }
  /** What squad `d` breaks as it gets in, and its share of the tower, were it whole. It meets the Garage's vehicles then, once: a pack goes on at the tower after that. */
  function getsIn(d) {
    const base = now(), on = guard(), draw = rng(`squad ${d.n}`), luck = draw.range(...as.luck), keys = brokenBy(both, base, loadLeft(d), draw, on), takes = takesOf(luck, base, on);
    broken.push(...keys);
    lost(keys);
    if (garage) meetSquad(garage, line, rng(`garage ${d.n}`), loadLeft(d) * squadsIn(both), !now().lots[GARAGE.id].broken);
    return { keys, takes };
  }
  /** The base has done with `d`, `stopped` or not. */
  function gone(d, stopped) {
    d.at = 'gone';
    emit({ type: 'squadAlone', stopped, tower: Math.round(100 * both.tower), ...(both.pods && { pack: true }) });
  }
  function settle(d) {
    const { keys, takes } = getsIn(d), took = takes * Math.max(loadLeft(d), d.hull > 0 ? as.over[both.size] : 0) + (atTower(d) ? as.tower : 0);
    both.tower = Math.max(0, both.tower - took);
    gone(d, keys.length === 0 && took < STOPPED);
  }
  /** Pack `d`, which has got in, goes on for a second more, `down` whole ones on the ground: it takes of it, and the base shoots its soldiers one by one, a whole pack in the time it stays. */
  function wears(d, down) {
    const { each } = both.pods, stays = as.takes - as.marches, shot = (s) => Math.floor(((s - as.marches) * each) / stays);
    if (!d.there) {
      d.there = true;
      emit({ type: 'squadAlone', pack: true, stopped: false });
      d.share = getsIn(d).takes;
    }
    both.tower = Math.max(0, both.tower - (d.share * loadLeft(d) * Math.min(1, down / as.together)) / stays);
    d.squad ??= as.squad(d);
    as.shot(d, shot(Math.floor(d.alone)) - shot(Math.floor(d.alone) - 1));
    if (d.squad.length === 0) gone(d, true);
  }
  /** A stalker of `d`'s that lies burns on, and is gone (stalkers.js). */
  function burn(d, dt) {
    if (!d.squad?.some(lying)) return;
    for (const v of d.squad) if (lying(v)) v.hull -= dt / BURNS;
    const out = d.squad.filter((v) => v.hull <= 0);
    if (out.length === 0) return;
    d.squad = d.squad.filter((v) => v.hull > 0);
    if (both.garage) d.byCar = out.at(-1).legs.byCar === true; // (see basedrops.js fell)
  }
  /** Generator `at`'s dome is up: one that was down as you left has had its time since. */
  function domeUp(at) {
    const kept = both.stood.domes[at];
    return !kept || kept.up || both.stood.t + kept.down <= both.t + passed;
  }
  /** The rigs that stand mend the tower, a charge of the one that has the most at a time. */
  function mend(dt) {
    both.mends = Math.max(0, both.mends - dt);
    if (both.mends > 0 || both.tower >= MENDS.under) return;
    const { spots } = now(), [at, left] = Object.entries(both.rigs).filter(([at]) => !spots[at].broken).sort((a, b) => b[1] - a[1])[0] ?? [];
    if (!left) return void (both.mends = LOOKS);
    both.rigs[at] = Math.max(0, left - MENDS.costs);
    both.mends = MENDS.every;
    both.tower = Math.min(1, both.tower + MENDS.tower);
  }
  return {
    left: () => both.drops.filter((d) => d.at === 'lands' || d.at === 'down').length,
    step(dt) {
      passed += dt;
      mend(dt);
      const down = both.drops.reduce((n, d) => n + (d.at === 'down' ? loadLeft(d) : 0), 0);
      for (const d of both.drops) {
        if (d.at === 'lands' && (d.t += dt) >= as.lands) { Object.assign(d, { at: 'down', shield: 0 }); as.opened?.(d); }
        else if (d.at === 'down') {
          d.went += dt;
          burn(d, dt);
          const was = d.alone;
          d.alone = (as.marches && atTower(d) ? Math.max(d.alone, as.marches) : d.alone) + dt; // (a pack that is there as you leave has no way to go)
          if (!as.marches) { if (d.alone >= as.takes) settle(d); } else if (d.alone >= as.marches + 1 && Math.floor(d.alone) > Math.floor(was)) wears(d, down);
        }
      }
    },
    strike(n) {
      const base = now(), draw = rng(`shot ${n}`), stops = draw.chance(SHOTS_STOPPED.most * Math.min(1, guardOf(base, guard()) / SHOTS_STOPPED.guard)), covered = draw.chance(SHOTS_STOPPED.dome), dome = covered && Object.keys(base.spots).find((at) => base.spots[at].id === 'generator' && !base.spots[at].broken && domeUp(at));
      if (stops) return 'stopped';
      if (dome) { // it is down for it, as below
        both.stood.domes[dome] = { up: false, strain: 0, down: both.t + passed - both.stood.t + STOP_DOWN };
        return 'dome';
      }
      broken.push(...drawBroken(base, 1, draw, []));
      both.tower = Math.max(0, both.tower - 1 / ABOVE.fells);
      return 'lands';
    },
  };
}

/** The dropships that cross while you are on the ground, by the clock: those of `both` that are through after `dt` more, in turn; they wait for `room()`. */
export function crossAlone(both, dt, room) {
  const through = [];
  for (const d of both.drops) {
    if (d.at !== 'crosses') continue;
    d.gone = Math.min(1, d.gone + (dt * d.pace) / PACE.crosses);
    if (d.gone >= 1 && room(1 + through.length)) through.push(d);
  }
  return through;
}
/** How many of its dropships are between the two. */
export const crossing = (both) => both.drops.reduce((n, d) => n + (d.at === 'crosses' || d.at === 'waits'), 0);

/** The next dropship of `both` sets out, of wave `w`. */
export function setOut(both, w) {
  const n = both.sent++, d = { n, w, i: both.drops.filter((o) => o.w === w).length, at: 'crosses', gone: n === 0 ? PACE.begun : 0, t: 0, alone: 0, went: 0, hull: 1, shield: 1, pace: 1, on: null, squad: null, stands: null };
  both.drops.push(d);
  return d;
}

/** The hulls and domes of what stands on the ground for the record, at `t` of its clock: `guns` and `standing` the fight's, `domes` the sim's; only what is hurt is named. `rigs`: their charges. */
export function standsKept(t, { guns, standing, domes }) {
  const things = [...guns, ...standing.filter((ship) => ship.stand.kind !== 'tower').map((ship) => ({ at: ship.stand.at, ship }))].filter(({ ship }) => ship.alive), hulls = {}, kept = {};
  for (const { at, ship: { id, dmg } } of things) {
    if (dmg.hull < dmg.hullMax) hulls[at] = dmg.hull / dmg.hullMax;
    const dome = domes.find((d) => d.yours && d.sources[0].id === id);
    if (dome && (!dome.up || dome.strain > 0)) kept[at] = { up: dome.up, strain: dome.strain, down: dome.down };
  }
  return { stood: { t, hulls, domes: kept }, rigs: Object.fromEntries(guns.filter(({ ship }) => ship.alive && ship.role === 'repairrig').map(({ at, ship }) => [at, ship.ai.left])) };
}
/** …and what stands, made anew, as `both` has it: a dome's strain and its wait have run on. */
export function standsAgain({ t, stood, rigs }, { guns, standing, domes }) {
  for (const { at, ship } of [...guns, ...standing.map((ship) => ({ at: ship.stand.at, ship }))]) {
    if (at in stood.hulls) ship.dmg.hull = ship.dmg.hullMax * stood.hulls[at];
    if (at in rigs) Object.assign(ship.ai, { left: rigs[at], ...(rigs[at] === 0 && { mode: 'spent', spent: 1 }) }); // (one with none left has fallen still: made anew, it would find one more)
    if (at in stood.domes) recover(Object.assign(domes.find((d) => d.sources[0].id === ship.id), stood.domes[at]), t - stood.t, false);
  }
}

/** s that `ship` has been at the tower left alone (basefight.js towerFire), or null where it is not at it. */
export const standsAt = ({ atTower, spottedAt = -Infinity }, now) => (atTower === undefined ? null : now - Math.max(atTower, spottedAt));
/** A vehicle of `list`'s for the record: `{ kind, i (its place in its squad), way, left (units to its lane's end), hull, counts, stands (s at the tower's foot with none of you at it, or null), legs (a stalker's: those `off` it, what each `took`, `by` whom the last came off, and `byCar` if that was one of your Garage's vehicles, or null) }`; `now`: the sim's time; `cars`: those (garagefight.js), or null. */
export const vehicleKept = (v, now, cars = null) => ({ stands: standsAt(v.ship, now), kind: v.kind, i: v.i, way: wayNumber(v.lane.way), left: v.lane.left[Math.min(v.next, v.lane.left.length - 1)], hull: v.ship.dmg.hull / v.ship.dmg.hullMax, counts: v.counts, legs: v.walker ? { off: [...v.walker.off], took: [...v.walker.took], by: v.walker.by, ...(cars?.has(v.walker.source) && { byCar: true }) } : null });

/** A raider for the record (`above`: it came there, as they are over the planet, baseraiders.js asRaider; `fromBelow`: it only followed you there; `escort`: it flew beside a dropship below, baseroster.js asEscort; `off`: the parts shot off a dropship that turned to fight, basespace.js spill), and `e` made as it was. */
export const raiderKept = (e) => ({ role: e.role, above: Boolean(e.raider) && !e.fromBelow, escort: Boolean(e.escortMade), ...sharesOf(e), ...(e.lander && { off: [...e.lander.off] }) });
/** How tough a dropship met over the planet is, of one over the ground: you have their raiders to deal with all the while. */
export const DROPSHIP_UP = 0.55;
export function raiderAgain(e, { hull, shield }) {
  e.dmg.hull = e.dmg.hullMax * hull;
  e.dmg.shield = e.dmg.shieldMax * shield;
}

/** Their destroyer for the record, its place and what has come off it with it: it stays over the planet while you are down; and `e` made as it was. */
export const destroyerKept = (e) => ({
  at: 'here', place: e.flight.position.toArray(), turn: e.flight.quaternion.toArray(), ...sharesOf(e), pieces: piecesKept(e), plates: e.plates?.map(({ left, off }) => ({ left, off })) ?? null,
});
export function destroyerAgain(e, kept) {
  raiderAgain(e, kept);
  piecesAgain(e, kept.pieces);
  kept.plates?.forEach((p, i) => Object.assign(e.plates[i], p));
}

/** Whether your satellite works in `both`: it has one, whole. */
export const satOf = ({ sat }) => (sat && !sat.broken ? sat : null);

/** The base's own ships, for the record, from a roster's: one on its way is up, one that lands or dives is mended from now on, and one in a berth of your satellite's, its `berth`, or drawn into it lies there `left` s more, wherever you are. */
export const shipKept = ({ i, at, left, again, w, kept, berth = null, slot = berth?.slot ?? null, takes = 0, t = 0 }) => {
  if (['docks', 'lies', 'berth'].includes(at)) return { i, at: 'berth', left: left + (at === 'docks' ? takes - t : 0), again, ...(w ? sharesOf(w) : kept), withYou: null, slot };
  const up = w?.alive && ['sent', 'rises', 'up', 'home', 'berths', 'leaves'].includes(at), mends = at === 'in' || at === 'dives';
  if (at === 'holds') return { i, at: 'up', left, again, hull: kept.hull, shield: kept.shield, withYou: null };
  return { i, at: up ? 'up' : mends ? 'mends' : at === 'waits' || w ? 'stands' : at, left: mends ? REPAIR_TIME : left, again, hull: up ? w.dmg.hull / w.dmg.hullMax : 1, shield: up && w.dmg.shieldMax > 0 ? w.dmg.shield / w.dmg.shieldMax : 1, withYou: up && at !== 'berths' ? w.withYou ?? null : null };
};

/** The Beacon's ships of a roster's `ships`, for the record. */
export const beaconsKept = (ships) => ships.filter((w) => w.alive && w.beat >= 16 && w.beat < 40).map(sharesOf);

/** s the cruiser's shot takes from its gun to the ground. */
export const shotFlies = (both) => FLIES[CRUISER_OF[both.by]];

/**
 * The base as the attack `both`, its record as it stands, leaves it were you gone from it now (see basefight.js settle): `over`, how it has ended, if it has.
 */
export function settleBoth(both, over, quiet = false) {
  const { base, by, duty, seed, sector, size } = both, now = baseNow(both);
  if (over === 'fell' || lostIfLeft(over, Boolean(both.last?.told), both.tower)) return { by, fell: true, broken: both.broken.length, base: fall(now, by, duty, readyOf(base)) };
  if (over === 'won' || quiet) return { by, fell: false, broken: both.broken.length, ...wreckedIn(base, now), base: now };
  const left = (of) => (both.pods ? podsLeft(both, of) : bothDrops(sector, size) - both.sent + both.drops.reduce((n, d) => n + of(d), 0)), unmet = left((d) => (d.there ? 0 : loadLeft(d))) * squadsIn(both); // (a pack that has got in has met the vehicles)
  const cruiser = both.pods ? shipLeft(both) : shotsLeft(both) > 0, units = left(loadLeft) + (cruiser && !both.pods ? ABOVE_WORTH : 0), force = forceAt(sector, size);
  const alone = Math.min(breaks((force * units) / unitsOf(both), groundGuard(now, duty, both.garage)), breaks(force, groundGuard(base)));
  const drawn = drawBroken(now, alone, createRng(seed).fork('base left'), duty, postLost(base, postFor(base, both.posts), seed)), more = satOf(both) && cruiser ? satBreaks(now, drawn, { kind: 'both', size, seed }) : drawn;
  const after = garageKept(more.reduce(breakAt, now), afterSquads(both.garage ?? garageBegins(base), garageLine(base), createRng(seed).fork('garage left'), unmet, !now.lots[GARAGE.id]?.broken));
  return { by, fell: false, broken: both.broken.length + more.length, ...wreckedIn(base, after), base: after };
}
