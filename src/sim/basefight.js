// A ground attack on your base (the home-planet design's §4 "On the ground"), as far as it is built: your defences stand
// and fire, the attacking navy's ships come at its pace, and its dropships set squads down that drive for the wall. What
// brings it and what is kept of it: baseattack.js, run.js. Won when no dropship or vehicle is left, lost as the tower falls.
// The world stands and flies the ships, and pays (see its clearBase and payForce).
import { Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { LANDINGS, LEVEL } from '../gen/baseplan.js';
import { GARAGE } from '../gen/garageplan.js';
import { BEACON_SHIPS, breakAt, fall, levelLeft, levelStands, onDuty, thingAt } from './base.js';
import { BY_CLOCK, beaconsKept, bothWaves, baseNow, crossAlone, crossing, groundOfWave, FOLLOWS, PACE as BOTH_PACE, RAIDS as BOTH_RAIDS, raiderAgain, raiderKept, satOf, setOut, settleBoth, shipKept, shotsLeft, standsAgain, standsAt, standsKept, vehicleKept, wavesAt } from './baseboth.js';
import { ABOVE_WORTH, DROPS_MOST, SIZES, bothDrops, breaks, drawBroken, drops, forceAt, guardOf, landingOrder, postLost, shieldsAmong, wavesOf } from './baseattack.js';
import { BASE_FIRE, MARKER_FIRE, SPOTTED_FIRE, createBaseGuns, createPostGuns } from './baseguns.js';
import { asRaider } from './baseraiders.js';
import { asEscort, createEscorts, createRoster } from './baseroster.js';
import { SHIP_ON_FORCE, createBaseShips } from './baseships.js';
import { SPIRE_SPAN, createBaseStands } from './basestands.js';
import { SOONER, createBasePosts } from './baseposts.js';
import { baseGround } from './basevehicles.js';
import { createSatelliteFar, satBegins } from './satellite.js';
import { CRUISER_OF } from '../gen/cruiserplan.js';
import { ABOVE, createCruiserAbove } from './cruiserabove.js';
import { createDropships, createLanding } from './dropships.js';
import { OPENS, SHUT, fitOut, setAct, shieldFails } from './lander.js';
import { createFlierLots } from './groundfliers.js';
import { roleMix } from './run.js';
import { inSmoke } from './smoke.js';
import { gunFire, spotted } from './spotted.js';
import { stalkersAmong } from './stalkers.js';
import { VEHICLES, createVehicles, squadOf } from './vehicles.js';
import { createWaves } from './waves.js';

/** The most fliers over it at once, the dropships in the air beside them. */
export const FLIERS_MOST = 8;
/** The most vehicles that drive at once, a stalker counted as the three it comes for: a dropship with no room for its three waits. */
export const VEHICLES_MOST = 12;
const SQUAD = 3;
/** Its dropships' domes hit this much as hard as those that land on a Bloom pilot's ground: those that have landed stay to fight here. */
export const DROPSHIP_FIRE = 0.6;
/** They are armoured for an attack, the more as they are easier to hit: this many times the hull of one of those. */
export const DROPSHIP_HULL = 2.1;
/** And they come down in a shield, this many times one of those's, that never recharges and fails for good as they open (see lander.js shieldFails): most get to land, and are easy to hurt from then on. */
export const DROPSHIP_SHIELD = 12;
/** You come out of the clouds here: past the drop, the town before you. */
export const FIGHT_START = Object.freeze([0, 460, 900]);
const FIRST = 20, FLIERS_FIRST = 3; // s: the first dropship after you arrive; the first fliers
/** What a raid drops from sector 7 on, of a shell a sector and twelve at least: less than all, for it has an escort's ships over the base beside it. */
export const RAID_LOAD = 1;
/**
 * With each wave so many raids are sent at the base itself, before the fliers that come for you: how many `groups` at sector
 * `s`, of which kinds, and what each group goes for, in turn. They drop a `load` of shells on it, shared over all of them, from within the `bomb`'s
 * `reach`: a shot brings one down, as a siege gun's. With a trade port that has a level to lose, so many of them (`port`, a share) go for that first. Then they fight as the others do; one that you hit turns on you a while (see ai.js).
 */
export const RAIDS = Object.freeze({
  groups: (s) => (s < 7 ? 1 : 2), roles: ['dart', 'strafer', 'frigate', 'gunboat'], jobs: ['tower', 'gun', 'building', 'tower'], load: (s) => (s < 7 ? 7 : Math.round(RAID_LOAD * Math.max(12, s))), port: 0.25,
  bomb: { reach: 300, every: 4, damage: 60, blast: 20, flies: 2.2, lob: 8 },
});
const COVER = 380;                     // units: your guns this near a landing ground count as in reach of it, so that a wave's later dropships come where few are
const COMES = Object.freeze(['tank', 'siegegun', 'flaktank', 'shield', 'stalker']); // the vehicles that attack your base (a rocket rack does not yet)
const LIGHT = Object.freeze(['tank', 'tank', 'flaktank']); // a raid's squads: nothing that outreaches your wall
const sheltered = (n) => ['shield', squadOf(n)[2]]; // …and one behind a wall of light: a squad's siege gun or flak tank, the shield vehicle in the room of its tanks (vehicles.js PLACES_OF)
export const FALLING = 3;              // s: the tower breaks up in view, then the run is over
const BLASTS = 0.22;                   // s between the bursts it comes down in
const BEACON_AT = 0.5;                 // the share of its hull under which the Beacon calls its ships in, once
const WARNED = [0.5, 0.25];            // shares of its hull the tower's falling to is said at
/**
 * What a hit on the tower by `ship` is worth at `now`: little (`fought`) while you fight them, however long it takes you, so a light gun can win too;
 * and a lot (`alone`) by a tank at its foot or a dropship over it (`atTower`, since when) that you have not hit for `after` seconds, nor since it
 * came there: the tower nobody comes back for falls fast.
 */
export const ON_TOWER = Object.freeze({ fought: 0.25, unfought: 1.3, after: 25, alone: 6 });
export function towerFire(ship, now) {
  if (now - Math.max(ship?.atTower ?? -Infinity, ship?.spottedAt ?? -Infinity) <= ON_TOWER.after) return ON_TOWER.fought;
  return ship?.atTower === undefined ? ON_TOWER.unfought : ON_TOWER.alone;
}
/** This long before its hits begin to count so, one left alone at the tower is told of, and stands out on the radar till you hit it. */
const TOLD_BEFORE = 15;
/** Whether `ship`, a tank at the tower's foot or a dropship over it, has been left alone there so long that you are told. */
export const leftAtTower = (ship, now) => ship.alive && ship.atTower !== undefined && now - Math.max(ship.atTower, ship.spottedAt ?? -Infinity) > ON_TOWER.after - TOLD_BEFORE;
/** Says what has just broken of `base` (`broken`, its keys, those added since), and the tower's hull past a mark (`towerShare()`), each time it is called; `over`: the tower's no more. */
export function createTelling({ emit, base, broken, towerShare }) {
  let told = 0, warned = WARNED.filter((share) => towerShare() <= share).length;
  return (over = false) => {
    for (; told < broken.length; told++) if (broken[told] !== 'tower' && broken[told] !== 'sat') emit({ type: 'baseBroken', at: broken[told], thing: thingAt(base, broken[told]).id ?? 'wall', level: thingAt(base, broken[told]).level });
    if (over || warned >= WARNED.length || towerShare() > WARNED[warned]) return;
    while (warned < WARNED.length && towerShare() <= WARNED[warned]) warned++;
    emit({ type: 'towerWarn', share: WARNED[warned - 1] });
  };
}
/** `raiders` (baseboth.js raiderKept) come after you out of the clouds: from behind you and over you, one by one; `fit(e, r)` makes one of those as it was. */
export function comeAfter(sim, fly, raiders, fit = null) {
  const { position: p, quaternion: q } = sim.player.flight, up = new Vector3(0, 1, 0).applyQuaternion(q), out = [];
  raiders.forEach((r, i) => {
    const from = new Vector3((i % 2 ? 1 : -1) * (30 + 24 * i), 0, 420).applyQuaternion(q).addScaledVector(up, 60).add(p), [e] = fly(r.role, 1, { from, to: p.clone() });
    if (!e) return;
    Object.assign(e, { fromBelow: !r.above, escortMade: r.escort });
    fit?.(e, r);
    raiderAgain(e, r);
    out.push(e);
  });
  return out;
}
const PRESS = Object.freeze([0, LEVEL + 130, 0]); // where a dropship circles once its squad is gone: over the town, for the tower

/**
 * The attack of `size` (baseattack.js SIZES) on `base` by navy `by` at `sector`; `from`: the landing grounds its waves' first dropships come down on, in turn; `posts`: the outposts it goes for (baseattack.js drawPosts). `world`: `{ sim, emit, clear, dropship, fly(role, count, far) (a group of theirs, the ships that came; from `far.from` towards `far.to` where given),
 * down(ship) (one destroyed) }` and what createBaseGuns, createBaseStands and createVehicles ask for (`open` is the last's `clear`). `quiet`: nobody
 * comes. `both`: the attack is fought over it as well (baseboth.js), this its record so far, which is changed: their cruiser stands over it and fires down (cruiserabove.js), for two of the dropships, and two of the base's ships keep by you. `step(dt)` each step.
 */
export function createBaseFight(world, { seed, sector, by, base: attacked, size = 'assault', from = null, posts: goes = null, quiet = false, both = null }) {
  const base = both ? baseNow(both) : attacked, satFrom = both ? satOf(both) : levelStands(attacked.sat) > 0 ? satBegins(levelStands(attacked.sat)) : null;
  const { sim, emit, clear, dropship } = world, rng = createRng(seed).fork('base fight');
  const ground = (x, z) => sim.terrain.surfaceAt(x, z), broken = [], stands = createBaseStands(world, { base, broken }), tower = () => sim.standing[0], guns = createBaseGuns(world, { base, broken, tower }), postGuns = createPostGuns(world, { base, broken, tower }), ships = createBaseShips(world, { rng: rng.fork('base ships'), base, broken, withYou: both !== null, duty: both?.duty, from: both?.ships, posted: both?.posted, sat: () => sat });
  const mix = roleMix(sector, null, 1, { [by]: 1 }), landings = [], as = SIZES[size], asDrops = both ? ABOVE_WORTH : 0, total = both ? bothDrops(sector, size) : drops(sector, size), list = both ? bothWaves(sector, size) : wavesOf(sector, size);
  const sat = satFrom ? createSatelliteFar({ sim, emit }, { level: satFrom.level, vehicles: () => vehicles, cruisers: both !== null, every: ABOVE.every[size], from: satFrom, t: both?.t ?? 0 }) : null; // your satellite, a light in the sky: its alert, their cruiser's shots, its great gun
  const above = both && shotsLeft(both) > 0 ? createCruiserAbove(world, { from: { ...both.cruiser, t: both.t }, rng: createRng(seed).fork('cruiser above'), by, size, base, broken, guns, sat, side: () => landings[0]?.on ?? LANDINGS[0] }) : null;
  const raids = both ? BOTH_RAIDS : RAIDS.groups(sector); // groups that go for the base with each wave
  const force = forceAt(sector, size), order = both?.order ?? from ?? landingOrder(rng.fork('landings'));
  let over = both?.fell ? 'fell' : null, falling = both?.fell ?? 0, called = both?.called ?? false; // (the tower that fell as you left goes on falling, and is told of no more)
  let laid = false, felled = false;
  const posts = createBasePosts(world, { base, broken, posts: both ? both.posts : goes, taken: both?.taken, stands, landings, rng: rng.fork('outposts') });
  const atPort = rng.fork('raids at the port'); // its own stream: the fight is the same without a port
  const stalkers = as.light ? new Set() : stalkersAmong(createRng(seed).fork('stalkers'), sector, total);
  const shields = shieldsAmong(createRng(seed).fork('shields'), size, stalkers, list), squad = (n) => (as.light ? LIGHT : shields.has(n) ? sheltered(n) : squadOf(n));
  const drives = baseGround(sim, guns, GARAGE.id in base.lots), driven = createVehicles({ sim, emit, spent: world.spent, drawn: world.drawn, vehicle: world.vehicle, arms: world.arms, clear: world.open }, { ground: drives, rng, stalkers, squad }), vehicles = driven.list;

  /** A dropship stands with its nose along the way its squad takes, `k.way`, so that they drive straight out onto it; open till the last is out. */
  function faces(k, out) {
    k.way = driven.wayFrom(k.on.id);
    const [[ax, az], [bx, bz]] = drives.ways[k.way].points;
    return out.set(bx - ax, 0, bz - az);
  }
  const stand = { opens: OPENS, shut: SHUT, pose: setAct, inside: (k) => k.squad.some(driven.aboard), faces };
  const carriers = createDropships({ emit, ground, clear: (at) => posts.clearOf(at) && clear(at), rng, setDown, stand, dropship(at, facing) { const ship = dropship(at, facing); fitOut(ship, by, driven.load()); return ship; } });
  function setDown(k) {
    k.squad = driven.setDown(k.on.id, k.spot, k.ship.lander.cargo, k.ship, k.way);
    k.ship.lander.cargo = null;
  }
  /** Whether none of `k`'s squad is left. */
  const alone = (k) => k.squad.every((v) => !v.ship.alive);
  /** The ship of landing `k` is shot down loaded, or the deck its load rides on off it: a stalker gets out (see vehicles.js bailOut). How many vehicles' worth went with it. */
  function unload(k) {
    const { lander } = k.ship, got = driven.bailOut(k.ship, lander.cargo);
    Object.assign(lander, { cargo: null, freed: got !== null }); // (`freed`: for the view, nothing of its load falls with it)
    Object.assign(k, { out: true, squad: got ? [got] : [] });
    return SQUAD - (got?.counts ?? 0);
  }
  /** Whether landing `k` has nothing left standing or to come. */
  const spent = (k) => k.phase === 'down' || (k.phase === 'landed' && !k.ship.alive && alone(k));
  /** A dropship with none of its squad left comes in over the town and fires on the tower (see ai.js pickQuarry): what is left of them never just waits. */
  function press(k) {
    const { ship } = k;
    if (k.phase !== 'landed' || ship.presses || !ship.alive || !alone(k)) return;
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
    }
    k.squad = driven.again(d.n, d.squad, d.went, on.id);
    landings.push(k);
  }
  let grounds = both ? [] : groundsOf(0), back = both !== null, follow = FOLLOWS, clock = both?.t ?? 0;
  const waves = createWaves(list, both ? { ...wavesAt(size), from: both.waves } : { first: FIRST, lasts: as.lasts, breath: [as.breath, as.breath] }, rng, {
    send(_lot, w) {
      if (both) return void setOut(both, w);
      const on = LANDINGS.find(({ id }) => id === grounds[0]), k = { ...createLanding({ x: on.x, z: on.z }), on, squad: null, wave: w, i: landings.filter((o) => o.wave === w).length };
      grounds = grounds.slice(1);
      landings.push(k);
      carriers.send(k);
    },
    /** The comms tell of the next wave as the breath before it begins, and your Radar station, at level II, of where it will land. */
    told(w) {
      grounds = both ? [groundOfWave(both, w)] : groundsOf(w);
      lots.owe(raids);
      emit({ type: 'waveNext', n: w + 1, from: levelLeft(base, 'radar', broken) >= 2 ? grounds : null });
    },
  });
  /** Whether something of `job` is there for a raid. */
  const standsFor = (job) => (job === 'gun' ? guns.guns.some((g) => g.ship.alive) : sim.standing.some((s) => s.alive && (s.stand.kind === job || (job === 'building' && s.stand.kind === 'port'))));
  /** What the raid that comes after `job` others will be told to go for, as aimRaid has it. */
  const nextRaidAt = (job, port) => (port && standsFor('port') ? 'port' : RAIDS.jobs.map((_, i) => RAIDS.jobs[(job + i) % RAIDS.jobs.length]).find(standsFor) ?? 'tower');
  /** What raider `e` goes for: the outpost its group was sent at; the port if its group was sent at that and its top level stands; else the nearest thing of its job that stands, or of the next, the port among the buildings. */
  function aimRaid(e) {
    if (e.raid.far) return posts.aim();
    const port = e.raid.port && sim.standing.find((s) => s.alive && s.stand.kind === 'port');
    if (port) return port;
    for (let i = 0; i < RAIDS.jobs.length; i++) {
      const job = RAIDS.jobs[(e.raid.job + i) % RAIDS.jobs.length], all = job === 'gun' ? guns.guns.map((g) => g.ship) : sim.standing.filter((s) => s.stand.kind === job || (job === 'building' && s.stand.kind === 'port'));
      let best = null, least = Infinity;
      for (const t of all) {
        const d = t.flight.position.distanceTo(e.flight.position);
        if (t.alive && d < least) [best, least] = [t, d];
      }
      if (best) return best;
    }
    return null;
  }
  // Its ships, by the lot (see groundfliers.js): the raids at the base itself, each its share of the shells, and the rest, who come for you.
  const roster = createRoster({ rng: rng.fork('roster'), mix, raids: RAIDS.roles, few: raids < 2, from: both?.roster });
  const lots = createFlierLots({
    roster, from: both?.owed, sim, rng, mix, most: FLIERS_MOST, first: both?.legs ? as.fliers[0] : FLIERS_FIRST, every: as.fliers, fly: world.fly, lob: world.arms.lob,
    came: (ships, _raid, far) => { if (far) posts.came(ships); },
    far: () => (list.length > 1 ? waves.wave > 0 && !waves.breath : landings.length > 1) ? posts.raid() : null, // with the attack's second wave, or a raid's second dropship
    tell: SOONER.raid,
    soon: (job, port) => { if (posts.looksOut) emit({ type: 'raidSoon', at: nextRaidAt(job, port) }); },
    raid: { roles: RAIDS.roles, load: RAIDS.load(sector) / RAIDS.groups(sector), bomb: RAIDS.bomb, aim: aimRaid, port: () => atPort.chance(RAIDS.port), hidden: (to) => to.stand?.kind !== 'tower' && inSmoke(sim.smoke, to.flight.position) },
  }), { fliers } = lots;
  if (!both?.owed) lots.owe(raids);
  // …and one lot a wave beside a dropship: its first, or, where the raids come with that, its second if it has one.
  const escorts = createEscorts({ roster, lots, fly: world.fly, most: FLIERS_MOST, which: (w) => (both || w === 0 ? 0 : Math.min(1, list[w].length - 1)), power: () => sim.difficulty.damage, from: both?.escorted, told: (roles) => emit({ type: 'dropEscort', roles }) });
  /** What still drives, as so many vehicles: a stalker is a whole squad's worth. */
  const load = () => vehicles.reduce((n, v) => n + v.counts, 0);
  const towerShare = () => Math.max(0, stands.tower.dmg.hull / stands.tower.dmg.hullMax);
  if (both) stands.tower.dmg.hull = stands.tower.dmg.hullMax * both.tower;
  const telling = createTelling({ emit, base, broken, towerShare });
  /** How many dropships are up, down or still to come. */
  function dropsLeft() {
    let n = waves.left + (both ? crossing(both) : 0);
    for (const k of landings) if (k.ship.alive) n++;
    return n;
  }
  /** What has just broken, your guns' first turning to what you hit, whoever is left alone at the tower, and its hull past a mark, said. */
  function report() {
    if (!laid && guns.guns.some(({ ship: { ai } }) => ai.quarry && spotted(ai.quarry, sim.time))) {
      laid = true;
      emit({ type: 'gunsLay' });
    }
    if (!over) for (const list of [vehicles, landings]) for (const { ship } of list) {
      const left = leftAtTower(ship, sim.time);
      if (left && !ship.toldLeft) emit({ type: 'towerLeft', id: ship.id, what: list === landings ? 'dropship' : ship.ai.walker ? 'stalker' : 'tank' });
      ship.toldLeft = left;
    }
    telling(over !== null);
  }
  /** What the attack had here as you left it: the tower's hull, the dropships that are down and their squads, the Beacon's ships. */
  function comeBack() {
    back = false;
    if (both.legs === 0) return;
    if (over) return void posts.fell();
    standsAgain(both, { guns: guns.guns, standing: sim.standing, domes: sim.domes });
    for (const d of both.drops) {
      if (d.at === 'lands') comeThrough(d, d.t);
      else if (d.at === 'down') stillThere(d);
    }
    if (both.beacons.length > 0) ships.call(both.beacons.length, both.beacons);
    emit({ type: 'bothCrossed', to: 'ground', design: CRUISER_OF[by], shots: shotsLeft(both), here: both.cruiser.here });
  }
  /** The raiders that fought you above come after you. */
  function followed(dt) {
    if (both.raiders.length === 0 || (follow -= dt) > 0) return;
    lots.join(comeAfter(sim, world.fly, both.raiders.splice(0), (e, { above, escort }) => { if (above) asRaider(e); else if (escort) asEscort(e, sim.difficulty.damage); }));
  }
  /** What has broken of what stands is let go of, a section of wall with the gun on it; `felled` once the tower is among it. */
  function lettingGo() {
    for (const { at, kind } of stands.step()) {
      const on = kind === 'wall' && guns.guns.find((g) => g.at === `w${at.slice(4)}`);
      if (on) world.down(on.ship);
      if (kind === 'post') postGuns.lose(at.slice(4));
      if (kind === 'tower') felled = true;
    }
  }
  /** The attack's record as it stands, to go on from above (baseboth.js). */
  function handBack() {
    lettingGo(); // (what broke since the last step too)
    guns.count();
    ships.count();
    const { undecided } = posts, lost = undecided && !posts.waits ? postLost(base, undecided, seed) : null;
    for (const k of landings) {
      const d = k.drop, { ship } = k, squad = k.out ? (k.squad ?? []).filter((v) => v.ship.alive) : null, up = ship.alive;
      if (d.at === 'gone') continue;
      if (spent(k) || (!up && !k.out)) { d.at = 'gone'; continue; }
      Object.assign(d, { at: k.out ? 'down' : 'lands', t: k.out ? 0 : carriers.since(k), went: 0, hull: up ? ship.dmg.hull / ship.dmg.hullMax : 0, shield: up && ship.dmg.shieldMax > 0 ? ship.dmg.shield / ship.dmg.shieldMax : 0, pace: up ? ship.lander.pace : 1, squad: squad?.map((v) => vehicleKept(v, sim.time)) ?? null, stands: up ? standsAt(ship, sim.time) : null });
    }
    return structuredClone({
      ...both, legs: both.legs + 1, t: clock, broken: [...both.broken, ...broken, ...(lost ? [lost] : [])], tower: towerShare(), called, fell: over === 'fell' ? falling : null, waves: waves.state, posts: posts.waits ? both.posts : null,
      ...standsKept(clock, { guns: guns.guns, standing: sim.standing, domes: sim.domes }), taken: posts.taken,
      beacons: beaconsKept(ships.ships), cruiser: { ...both.cruiser, ...above?.state }, sat: sat?.kept ?? both.sat,
      raiders: [...both.raiders, ...fliers.filter((e) => e.alive && !lots.raiding(e)).map(raiderKept)], owed: lots.owed, roster: roster.kept, escorted: escorts.wave, ships: ships.own.map((o, n) => (o.at === 'up' && !o.w ? both.ships[n] : shipKept(o))), posted: ships.posted,
    });
  }
  /** The Beacon, while it stands, brings its ships as the tower falls under half, once. */
  function beacon() {
    if (called || over || towerShare() >= (sat?.whole ? sat.as.beacon : BEACON_AT)) return;
    called = true;
    const n = BEACON_SHIPS[levelLeft(base, 'beacon', broken)];
    if (n > 0) ships.call(n);
  }
  /** The tower comes down, burst by burst; then it is over. */
  function comeDown(dt) {
    if (falling <= 0) return;
    const was = falling;
    falling = Math.max(0, falling - dt);
    if (Math.floor(was / BLASTS) !== Math.floor(falling / BLASTS)) emit({ type: 'baseBlast', pos: new Vector3(rng.range(-22, 22), LEVEL + rng.range(20, 60 + 90 * (falling / FALLING)), rng.range(-22, 22)), size: rng.range(2, 4.5) });
    if (falling === 0) emit({ type: 'baseFell', by });
  }

  return {
    base, guns, postGuns, stands, fliers, landings, posts,
    /** The base's own ships (see baseships.js). */
    ships,
    /** All that comes, `{ role }` or `{ vehicle }`, for it to be drawn ahead. */
    brings: [...mix.map(([role]) => ({ role })), { role: 'lander' }, ...COMES.filter((kind) => (kind === 'stalker' ? stalkers.size > 0 : kind === 'shield' ? shields.size > 0 : !as.light || LIGHT.includes(kind))).map((vehicle) => ({ vehicle }))],
    /** What has broken in it, by its key in the save (see base.js), in turn. */
    broken,
    /** The vehicles that still drive. */
    vehicles, driven, by, dropsLeft, towerShare,
    /** Their cruiser over it (see cruiserabove.js), or null. */
    above,
    /** Your satellite as the ground has it (satellite.js), or null; and how it is drawn, whole or broken: at the level it fights at. */
    sat, satShown: both?.sat ?? satFrom ?? base.sat ?? null,
    /** In an attack fought in both places: how many had broken in it as you came here, what is where, for the HUD, and its record to go on from above. */
    before: both?.broken.length ?? 0,
    whereabouts: both && (() => ({ above: { drops: waves.left + crossing(both), cruiser: Boolean(above && !above.settled) }, ground: { drops: landings.filter((k) => k.ship.alive).length, vehicles: vehicles.length } })),
    handBack: both && handBack,
    /** Which of its waves is on, or comes after the breath, from 0. */
    get wave() { return waves.wave; },
    /** Whether it is the breath between two of them. */
    get breath() { return waves.breath; },
    /** 'won' with every dropship and vehicle of theirs destroyed and their cruiser, if there is one, out of shots, 'fell' as the tower goes down, or null. */
    get over() { return over; },
    /** How far the tower has come down, 0 to 1. */
    get down() { return over === 'fell' ? 1 - falling / FALLING : 0; },
    /** Whether `ship` is of what it is fought over: what stands there, the guns and the base's own ships. */
    holds: (ship) => (ship.friendly && ship.class === 'structure') || ship.ofBase,
    /** What of it ships and shots meet. */
    solid: stands.solid,
    /** A hit of yours on `ship`: your guns lay on it (spotted.js), and a tank or a dropship at the tower is no longer left alone (see towerFire). */
    mark(ship) {
      ship.spottedAt = sim.time;
      sat?.hit(ship);
    },
    /**
     * What a hit on `ship` by gun or ship `source` of the base's is worth: more of a gun's on a dropship or a vehicle that you have marked, and of an outpost's gun nothing on one you have not (so
     * that outposts win no fight at the tower); of any of the base's a little on a marker of the cruiser over it, and as much more once you have hit that; a flier takes it whole.
     */
    takes(ship, source) {
      if (ship.role === 'marker') return gunFire(ship, sim.time, SPOTTED_FIRE, MARKER_FIRE * sim.difficulty.hull);
      if (!ship.ofLanding) return 1;
      const worth = ships.has(source) ? SHIP_ON_FORCE : gunFire(ship, sim.time, SPOTTED_FIRE, postGuns.has(source) ? 0 : BASE_FIRE * sim.difficulty.hull);
      if (worth > 0) sat?.helped(ship);
      return worth;
    },
    /** What a hit on the wall of light of shield vehicle `id` is worth to it: as one on that vehicle is, whoever fires; yours marks the vehicle, too. */
    strains(id, owner, source) {
      const { ship } = vehicles.find((v) => v.ship.id === id);
      if (owner === 'player') this.mark(ship);
      return owner === 'enemy' || ships.has(source) ? this.takes(ship, source) : 1;
    },
    /** The share of what the attack pays for its force that destroying `ship` pays: a dropship shot down loaded, its squad's with it. */
    worth(ship) {
      const all = (total + asDrops) * (1 + SQUAD), k = landings.find((l) => l.ship === ship);
      if (k) return (1 + (k.out ? k.lost ?? 0 : SQUAD)) / all;
      return (vehicles.find((v) => v.ship === ship) ?? landings.flatMap((l) => l.squad ?? []).find((v) => v.ship === ship))?.counts / all || 0;
    },
    /** `ship` of theirs is destroyed: a stalker still aboard it may get out. */
    fell(ship) {
      const k = landings.find((l) => l.ship === ship);
      if (k && !k.out) k.lost = unload(k);
    },
    /** Dropship `ship`'s deck is shot off it: what still rode on it goes with it, but for a stalker. Returns the share of the pay for the force that was. */
    spill(ship) {
      const k = landings.find((l) => l.ship === ship);
      if (k.out) return 0;
      const lost = unload(k);
      carriers.leave(k);
      return lost / ((total + asDrops) * (1 + SQUAD));
    },
    /**
     * The base as the fight leaves it were you gone from it now, `{ by, fell, broken (how many things), base }`: with it undecided the tower falls if
     * under half its hull, and otherwise what is left of them breaks what it would alone (see baseattack.js), never more than the whole attack would have.
     */
    settle() {
      if (both) return settleBoth(handBack(), over, quiet);
      const now = broken.reduce(breakAt, base), duty = onDuty(base); // (the reserve steps up for the next attack, not in this one)
      if (over === 'fell' || (over === null && towerShare() < 0.5)) return { by, fell: true, broken: broken.length, base: fall(now, by, duty) };
      if (over === 'won' || quiet) return { by, fell: false, broken: broken.length, base: now };
      let left = waves.left;
      for (const k of landings) if (k.ship.alive && !k.out) left++;
      const alone = Math.min(breaks((force * (left + load() / SQUAD)) / total, guardOf(now, duty)), breaks(force, guardOf(base)));
      const more = drawBroken(now, alone, createRng(seed).fork('base left'), duty, postLost(base, posts.undecided, seed));
      return { by, fell: false, broken: broken.length + more.length, base: more.reduce(breakAt, now) };
    },
    step(dt) {
      clock += dt;
      if (back) comeBack();
      if (!quiet) above?.step(dt, over !== null); // (before what has fallen is told: its last shot may take the tower)
      if (sat) {
        if (!sat.whole && !broken.includes('sat')) broken.push('sat');
        sat.step(dt, over !== null, over === 'won');
      }
      lettingGo();
      if (felled && !over) {
        over = 'fell';
        posts.fell();
        falling = FALLING;
        emit({ type: 'towerDown', by, pos: new Vector3(0, LEVEL + 60, 0) });
      }
      comeDown(dt);
      guns.step(dt);
      postGuns.step(dt);
      driven.step(dt);
      ships.step(dt, over !== null, landings[0]?.on.id ?? null);
      beacon();
      report();
      if (over === null) posts.step(dt);
      if (quiet) return;
      lots.step(dt);
      if (both && !over) followed(dt);
      for (const k of landings) {
        carriers.step(k, dt);
        if (k.ship.alive && shieldFails(k.ship)) emit({ type: 'landerShield', id: k.ship.id, pos: k.ship.flight.position.clone() });
        press(k);
      }
      escorts.step(landings, !over && !both?.raiders.length);
      if (over) return;
      let standing = 0, up = 0, aboard = 0;
      for (const k of landings) {
        if (!spent(k)) standing++;
        if (k.ship.alive) up++;
        if (k.ship.alive && !k.out) aboard += SQUAD;
      }
      const room = (n) => up + n <= DROPS_MOST && load() + aboard + n * SQUAD <= VEHICLES_MOST;
      if (both) {
        for (const d of crossAlone(both, dt, room)) comeThrough(d);
        const d = both.drops.find((o) => o.at === 'crosses'); // (they come down in the order they set out)
        if (d) posts.next(((1 - d.gone) * BOTH_PACE.crosses) / d.pace, groundFor(d), landings.length, room(1));
      } else if (waves.next !== null) posts.next(waves.next, grounds[0], landings.length, room(1));
      waves.step(dt, both ? BY_CLOCK : standing, both ? () => true : room);
      const done = waves.spent && landings.every(spent) && (!both || crossing(both) === 0) && (!above || above.settled);
      if (done) {
        over = 'won';
        posts.over();
        sim.standing.length = 0; // nothing of it breaks any more (see the world's hurt), and whoever still flies there leaves it be
        lots.leaveOff();
        return;
      }
      if (both?.raiders.length) return; // (nobody new before those that come after you)
      if (waves.breath && !as.always && !lots.pending) lots.hold(waves.next);
      else lots.next(dt);
    },
  };
}
