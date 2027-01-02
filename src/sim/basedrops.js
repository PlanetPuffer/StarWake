// What a navy lands in the attack on your base fought on its ground (basefight.js): dropships that come down on its landing grounds in
// waves, each with a squad that drives for the wall, and that once theirs is gone go for the tower, or first a while for your Garage's vehicles if one of those broke the last of it. The fight asks it what it asks of
// whatever else is landed (the Bloom's pods: basepods.js): who comes, how much of it is left, what a kill of it is worth.
import { Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { LANDINGS, LEVEL } from '../gen/baseplan.js';
import { ROLE_STATS } from './ai.js';
import { ABOVE_WORTH, DROPS_MOST, SIZES, SQUAD, bothDrops, drops, landingOrder, shieldsAmong } from './baseattack.js';
import { crossAlone, groundOfWave, standsAt, vehicleKept } from './baseboth.js';
import { BASE_FIRE, SPOTTED_FIRE } from './baseguns.js';
import { SHIP_ON_FORCE } from './baseships.js';
import { SPIRE_SPAN } from './basestands.js';
import { createDropships, createLanding } from './dropships.js';
import { OPENS, SHUT, fitOut, setAct, shieldFails } from './lander.js';
import { LANDS, STALKERS, SMALLER, gunsOnMany, landedOf, landingOf, shareOf } from './smallforce.js';
import { COUNTS, lies, stalkersAmong } from './stalkers.js';
import { PLACES_OF, VEHICLES, createVehicles, squadOf } from './vehicles.js';

/** The most vehicles that drive at once, four landings of them, a stalker counted as its share of one: a dropship with no room for its own waits. */
export const VEHICLES_MOST = 4 * LANDS;
/** Its dropships' domes hit this much as hard as those that land on a Bloom pilot's ground: those that have landed stay to fight here. */
export const DROPSHIP_FIRE = 0.6;
/** They are armoured for an attack, the more as they are easier to hit: this many times the hull of one of those. */
export const DROPSHIP_HULL = 2.1;
/** And they come down in a shield, this many times one of those's, that never recharges and fails for good as they open (see lander.js shieldFails): most get to land, and are easy to hurt from then on. */
export const DROPSHIP_SHIELD = 12;
const COVER = 380;                     // units: your guns this near a landing ground count as in reach of it, so that a wave's later dropships come where few are
const COMES = Object.freeze(['tank', 'siegegun', 'flaktank', 'shield', 'stalker']); // the vehicles that attack your base (a rocket rack does not yet)
const LIGHT = Object.freeze(['tank', 'tank', 'flaktank']); // a raid's squads: nothing that outreaches your wall
/** What a raid's dropship lands has of hull, its squad and itself with its shield gone: what a dozen of the Bloom's soldiers stand for (basepods.js). */
export const LANDED_HULL = LIGHT.reduce((n, kind) => n + VEHICLES[kind].hull, ROLE_STATS.dropship.hull * DROPSHIP_HULL);
const sheltered = (n) => ['shield', squadOf(n)[2]]; // …and one behind a wall of light: a squad's siege gun or flak tank, the shield vehicle in the room of its tanks (vehicles.js PLACES_OF)
const ARMOUR = Object.freeze({ gun: BASE_FIRE, spotted: SPOTTED_FIRE, ship: SHIP_ON_FORCE });
const onMany = (role) => Object.freeze({ ...ARMOUR, gun: BASE_FIRE * gunsOnMany(role), ship: SHIP_ON_FORCE * gunsOnMany(null) }), ON_MANY = onMany(null), SHELL_ON_MANY = onMany('mortar');
const PRESS = Object.freeze([0, LEVEL + 130, 0]); // where a dropship circles once its squad is gone: over the town, for the tower
/** …and first over one of your Garage's vehicles that is out, for so long (s), so high over it (units). */
const HARRIES = 45;
const OVER_CAR = 130;

/**
 * The dropships of navy `by`'s attack of `size` at `sector` on a base whose ground is `drives` (basevehicles.js baseGround), in the waves of `list`; `from`: the landing grounds its waves' first come down on, in turn; `both`: its record, where it is fought over
 * the base as well (baseboth.js). `guns`, `stands`: the fight's; `cars`: your Garage's vehicles (garagefight.js), or null; `clearOf(at)`: whether the air at `at` is clear of its outposts; `rng`: the fight's own stream, which this draws from in its turn.
 */
export function createBaseDrops(world, { seed, sector, by, size, from, both, list, drives, guns, stands, cars = null, clearOf, rng }) {
  const { sim, emit, clear, dropship } = world, ground = (x, z) => sim.terrain.surfaceAt(x, z), landings = [], as = SIZES[size];
  const total = both ? bothDrops(sector, size) : drops(sector, size), all = (total + (both ? ABOVE_WORTH : 0)) * (1 + SQUAD), order = both?.order ?? from ?? landingOrder(rng.fork('landings'));
  const stalkers = as.light ? new Set() : stalkersAmong(createRng(seed).fork('stalkers'), sector, total);
  const shields = shieldsAmong(createRng(seed).fork('shields'), size, stalkers, list), few = (n) => (as.light ? LIGHT : shields.has(n) ? sheltered(n) : squadOf(n));
  /** What a `kind` of landing `n` has and counts for: its share of those of full size it stands for. */
  function sharing(n, kind) {
    const walks = kind === 'stalker', share = walks ? 1 / STALKERS : shareOf(few(n), kind);
    return { share, st: landedOf(VEHICLES[kind], share), counts: share * (walks ? COUNTS : PLACES_OF[kind] ?? 1) };
  }
  const driven = createVehicles({ sim, emit, spent: world.spent, drawn: world.drawn, vehicle: world.vehicle, arms: world.arms, clear: world.open }, { ground: { ...drives, size: SMALLER, sharing, walk: STALKERS }, rng, stalkers, squad: (n) => landingOf(few(n)) }), vehicles = driven.list;

  /** A dropship stands with its nose along the way its squad takes, `k.way`, so that they drive straight out onto it; open till the last is out. */
  function faces(k, out) {
    k.way = driven.wayFrom(k.on.id);
    const [[ax, az], [bx, bz]] = drives.ways[k.way].points;
    return out.set(bx - ax, 0, bz - az);
  }
  const stand = { opens: OPENS, shut: SHUT, pose: setAct, inside: (k) => k.squad.some(driven.aboard), faces };
  const carriers = createDropships({ emit, ground, clear: (at) => clearOf(at) && clear(at), rng, setDown, stand, dropship(at, facing) { const ship = dropship(at, facing); fitOut(ship, by, driven.load()); return ship; } });
  function setDown(k) {
    k.squad = driven.setDown(k.on.id, k.spot, k.ship.lander.cargo, k.ship, k.way);
    k.ship.lander.cargo = null;
  }
  /** Whether none of `k`'s squad is left. */
  const alone = (k) => k.squad.every((v) => !v.ship.alive);
  /** The ship of landing `k` is shot down loaded, or the deck its load rides on off it: its stalkers get out (see vehicles.js bailOut). How many vehicles' worth went with it. */
  function unload(k) {
    const { lander } = k.ship, got = driven.bailOut(k.ship, lander.cargo);
    Object.assign(lander, { cargo: null, freed: new Set(got.map((v) => v.i)) }); // (`freed`: for the view, which of its load do not fall with it)
    Object.assign(k, { out: true, squad: got });
    return got.reduce((n, v) => n - v.counts, SQUAD);
  }
  /** Whether landing `k` has nothing left standing or to come. */
  const spent = (k) => k.phase === 'down' || (k.phase === 'landed' && !k.ship.alive && alone(k));
  /**
   * A dropship with none of its squad left comes in over the town and fires on the tower (see ai.js pickQuarry): what is left of them never just waits. But if one of your Garage's vehicles broke the last of that squad, it goes for those that are
   * out first, for HARRIES s, over one: they do not have the tower fall the sooner for what they do.
   */
  function press(k) {
    const { ship } = k;
    if (k.phase !== 'landed' || !ship.alive || ship.presses === stands.tower || !alone(k)) return;
    const car = !k.byCar || sim.time >= k.harries ? null : cars.prey(ship.flight.position, ship.presses);
    if (car) {
      k.harries ??= sim.time + HARRIES; // (till when)
      const { x, y, z } = car.flight.position;
      ship.presses = car;
      ship.bound.set(x, y + OVER_CAR, z);
      return;
    }
    ship.presses = stands.tower;
    ship.spire = SPIRE_SPAN;
    ship.atTower ??= sim.time;
    ship.bound = new Vector3(...PRESS);
  }

  /** How many of your guns that stand reach a landing ground. */
  const guarded = ({ x, z }) => guns.guns.filter(({ ship: { alive, flight: { position: p } } }) => alive && Math.hypot(p.x - x, p.z - z) < COVER).length;
  /**
   * The landing grounds of wave `w`: its first dropship's the next in turn, and the others' the quietest that are left, those with the fewest of your guns that stand in
   * reach, so that while your guns have work at one, there is more behind it; but never where the next wave begins, which comes from another side. A raid's are the first two, in turn.
   */
  function groundsOf(w) {
    if (as.light) { const before = list.slice(0, w).reduce((n, lots) => n + lots.length, 0); return list[w].map((_, i) => order[(before + i) % 2]); }
    const on = [order[w % order.length]], next = order[(w + 1) % order.length];
    while (on.length < list[w].length) {
      const left = LANDINGS.filter(({ id }) => id !== next && !on.includes(id)), least = Math.min(...left.map(guarded));
      on.push(rng.pick(left.filter((l) => guarded(l) === least)).id);
    }
    return on;
  }
  /** Where dropship `d` of the record comes down: the first of its wave as groundsOf has it, any other where the fewest guns are as it is first asked. */
  function groundFor(d) {
    if (d.on) return d.on;
    if (d.i === 0) return (d.on = groundOfWave(both, d.w));
    const used = both.drops.filter((o) => o.w === d.w && o.on).map((o) => o.on), left = LANDINGS.filter(({ id }) => id !== groundOfWave(both, d.w + 1) && !used.includes(id)), least = Math.min(...left.map(guarded));
    return (d.on = createRng(seed).fork(`both ground ${d.n}`).pick(left.filter((l) => guarded(l) === least)).id);
  }
  /** Dropship `d` of the record is through from above: it comes down, `since` s on its way already. */
  function comeThrough(d, since = 0) {
    const on = LANDINGS.find(({ id }) => id === groundFor(d)), k = { ...createLanding({ x: on.x, z: on.z }), on, squad: null, drop: d, wave: d.w, i: d.i };
    d.at = 'lands';
    landings.push(k);
    driven.loadsFrom(d.n);
    carriers.send(k, since > 0);
    carriers.along(k, since);
    asLeft(k.ship, d);
  }
  function asLeft({ dmg, lander }, d) {
    dmg.hull = dmg.hullMax * d.hull;
    dmg.shield = dmg.shieldMax * d.shield;
    lander.pace = d.pace;
  }
  /** Dropship `d` was down before you came: what is left of its squad is on its way, and it over it. */
  function stillThere(d) {
    const on = LANDINGS.find(({ id }) => id === groundFor(d)), k = { ...createLanding({ x: on.x, z: on.z }), on, drop: d, out: true, phase: 'landed', ship: { alive: false, id: -1 } };
    if (d.hull > 0) {
      carriers.landed(k, carriers.over(k.spot));
      asLeft(k.ship, d);
      Object.assign(k.ship.lander, { cargo: null, shielded: false });
      if (d.stands !== null) k.ship.atTower = sim.time - d.stands - d.went;
      k.byCar = d.byCar;
      if (d.stands !== null || d.harries !== undefined) k.harries = sim.time + (d.stands !== null ? 0 : d.harries - d.went);
    }
    k.squad = driven.again(d.n, d.squad, d.went, on.id);
    if (cars) k.squad.forEach((v, i) => { if (d.squad?.[i].legs?.byCar) v.walker.source = cars.cars[0].ship.id; }); // (one of them: which is not kept)
    landings.push(k);
  }
  let grounds = both ? [] : groundsOf(0);
  /** How many drive, a dropship's stalkers as many as they come for. */
  const out = () => vehicles.reduce((n, v) => n + (v.kind === 'stalker' ? LANDS / STALKERS : 1), 0);
  /** What still drives, as so many of full size: stalkers are a whole squad's worth. */
  const load = () => vehicles.reduce((n, v) => n + v.counts, 0);

  return {
    /** Every dropship that has set out, in turn: its ship, its phase (dropships.js createLanding), the landing ground it is `on`, its `wave` and its place `i` in it. */
    landings,
    /** The vehicles that still drive, and who drives them (vehicles.js). */
    vehicles, driven,
    /** All that comes, for it to be drawn ahead. */
    brings: [{ role: 'lander' }, ...COMES.filter((kind) => (kind === 'stalker' ? stalkers.size > 0 : kind === 'shield' ? shields.size > 0 : !as.light || LIGHT.includes(kind))).map((vehicle) => ({ vehicle }))],
    /** What the HUD counts it as: what comes down, and what is on the ground. */
    names: Object.freeze(['DROPSHIP', 'VEHICLE']),
    /** The next of wave `w` sets out. */
    send(w) {
      const on = LANDINGS.find(({ id }) => id === grounds[0]), k = { ...createLanding({ x: on.x, z: on.z }), on, squad: null, wave: w, i: landings.filter((o) => o.wave === w).length };
      grounds = grounds.slice(1);
      landings.push(k);
      carriers.send(k);
    },
    /** The breath before wave `w` begins: the landing grounds it will come down on, as far as they are known. */
    told: (w) => (grounds = both ? [groundOfWave(both, w)] : groundsOf(w)),
    /** The landing ground the next comes down on; `d`: the one of the record that does. */
    nextOn: (d) => (d ? groundFor(d) : grounds[0]),
    /** Who of it may be left alone at the tower, each said: `say(ships, what, told)`, `told` what it is kept on that it is said once. */
    each(say) {
      for (const { ship } of vehicles) say([ship], ship.ai.walker ? 'stalker' : 'tank', ship);
      for (const { ship } of landings) say([ship], 'dropship', ship);
    },
    /** How many dropships are up or down. */
    up() {
      let n = 0;
      for (const k of landings) if (k.ship.alive) n++;
      return n;
    },
    /** How much of the attack is undecided, in dropships and their squads, with `waiting` still to come. */
    left(waiting) {
      for (const k of landings) if (k.ship.alive && !k.out) waiting++;
      return waiting + load() / SQUAD;
    },
    /** Whether all of it that has come is settled. */
    spent: () => landings.every(spent),
    /** How it stands as a step begins to send more: how many `standing`, and `room(n)`, whether so many more may come. */
    tally() {
      let standing = 0, up = 0, aboard = 0;
      for (const k of landings) {
        if (!spent(k)) standing++;
        if (k.ship.alive) up++;
        if (k.ship.alive && !k.out) aboard += LANDS;
      }
      return { standing, room: (n) => up + n <= DROPS_MOST && out() + aboard + n * LANDS <= VEHICLES_MOST };
    },
    /** The share of what the attack pays for its force that destroying `ship` pays: a dropship shot down loaded, its squad's with it. */
    worth(ship) {
      const k = landings.find((l) => l.ship === ship);
      if (k) return (1 + (k.out ? k.lost ?? 0 : SQUAD)) / all;
      return (vehicles.find((v) => v.ship === ship) ?? landings.flatMap((l) => l.squad ?? []).find((v) => v.ship === ship))?.counts / all || 0;
    },
    /** `ship` of theirs is destroyed: a stalker still aboard it may get out; of a squad's, whether one of your Garage's vehicles did it is kept, for its dropship (press); one that lay and burnt out, hit by nobody, was had by whoever took its last leg. */
    fell(ship) {
      const k = landings.find((l) => l.ship === ship), of = cars && !k ? landings.find((l) => l.squad?.some((v) => v.ship === ship)) : null;
      if (k && !k.out) k.lost = unload(k);
      if (of) of.byCar = cars.has(ship.ai.hitBy < 0 && ship.ai.walker && lies(ship) ? ship.ai.walker.source : ship.ai.hitBy);
    },
    /** Dropship `ship`'s deck is shot off it by ship `source`: what still rode on it goes with it, but for a stalker. Returns the share of the pay for the force that was. */
    spill(ship, _by, source) {
      const k = landings.find((l) => l.ship === ship);
      if (k.out) return 0;
      const lost = unload(k);
      if (cars) k.byCar = cars.has(source);
      carriers.leave(k);
      return lost / all;
    },
    /** What the record had here as you left it: the dropships on their way down, those that are down, and their squads. */
    again() {
      for (const d of both.drops) {
        if (d.at === 'lands') comeThrough(d, d.t);
        else if (d.at === 'down') stillThere(d);
      }
    },
    /** Those of the record that cross alone while you are below, and are through, begin to come down. */
    cross(dt, room) { for (const d of crossAlone(both, dt, room)) comeThrough(d); },
    /** The record's dropships as they stand, written into it. */
    kept() {
      for (const k of landings) {
        const d = k.drop, { ship } = k, squad = k.out ? (k.squad ?? []).filter((v) => v.ship.alive) : null, up = ship.alive;
        if (d.at === 'gone') continue;
        if (spent(k) || (!up && !k.out)) { d.at = 'gone'; continue; }
        Object.assign(d, { at: k.out ? 'down' : 'lands', t: k.out ? 0 : carriers.since(k), went: 0, hull: up ? ship.dmg.hull / ship.dmg.hullMax : 0, shield: up && ship.dmg.shieldMax > 0 ? ship.dmg.shield / ship.dmg.shieldMax : 0, pace: up ? ship.lander.pace : 1, squad: squad?.map((v) => vehicleKept(v, sim.time, cars)) ?? null, stands: up ? standsAt(ship, sim.time) : null, ...(cars && { byCar: Boolean(k.byCar) }), ...(k.harries !== undefined && { harries: k.harries - sim.time }) });
      }
    },
    /** What a hit by the base takes of `ship`: by a gun, by one on whom you have hit, by a ship of its own; `source`: the id of who fired. */
    armour: (ship, source) => (!ship.landedShare ? ARMOUR : world.gunOf(source) === 'mortar' ? SHELL_ON_MANY : ON_MANY),
    /** What is on the ground: it drives and fires. */
    drive(dt) { driven.step(dt); },
    /** What comes down, and what of it is over the ground. */
    step(dt) {
      for (const k of landings) {
        carriers.step(k, dt);
        if (k.ship.alive && shieldFails(k.ship)) emit({ type: 'landerShield', id: k.ship.id, pos: k.ship.flight.position.clone() });
        press(k);
      }
    },
  };
}
