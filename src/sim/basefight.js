// A ground attack on your base (the home-planet design's §4 "On the ground"), as far as it is built: your defences stand
// and fire, the attacker's ships come at its pace, and what it lands goes for the wall: a navy's dropships and their squads
// (basedrops.js), the Bloom's pods and the soldiers out of them (basepods.js). What brings it and what is kept of it: baseattack.js, run.js. Won when nothing landed is left, lost as the tower falls.
// The world stands and flies the ships, and pays (see its clearBase and payForce).
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { LANDINGS, LEVEL } from '../gen/baseplan.js';
import { GARAGE, GARAGE_GATE } from '../gen/garageplan.js';
import { BEACON_SHIPS, breakAt, garageBegins, garageKept, garageLine, fall, levelLeft, levelStands, onDuty, readyOf, thingAt, wreckedIn } from './base.js';
import { LAST, createLastFliers, lostIfLeft } from './lastfliers.js';
import { BY_CLOCK, DROPSHIP_UP, beaconsKept, bothWaves, baseNow, crossing, groundOfWave, FOLLOWS, PACE as BOTH_PACE, RAIDS as BOTH_RAIDS, raiderAgain, raiderKept, satOf, setOut, settleBoth, shipKept, shotsLeft, standsAgain, standsKept, wavesAt } from './baseboth.js';
import { SIZES, breaks, drawBroken, drops, forceAt, groundGuard, podsFor, postLost, wavesOf } from './baseattack.js';
import { MARKER_FIRE, SPOTTED_FIRE, createBaseGuns, createPostGuns } from './baseguns.js';
import { asRaider } from './baseraiders.js';
import { asEscort, createEscorts, createRoster, fliersOf, roomTaken } from './baseroster.js';
import { createBaseShips } from './baseships.js';
import { createBaseStands } from './basestands.js';
import { SOONER, createBasePosts } from './baseposts.js';
import { createBaseDrops } from './basedrops.js';
import { createBasePods } from './basepods.js';
import { podWavesAt, podsOf, seatsLeft, shipLeft, sideOfWave } from './podsboth.js';
import { baseGround } from './basevehicles.js';
import { afterSquads } from './garagealone.js';
import { createGarageFight } from './garagefight.js';
import { fitOut, shedAgain, shieldFails } from './lander.js';
import { BURNS } from './crescentbeam.js';
import { createSatelliteFar, satBegins } from './satellite.js';
import { CRUISER_OF } from '../gen/cruiserplan.js';
import { ABOVE, createCruiserAbove } from './cruiserabove.js';
import { createFlierLots } from './groundfliers.js';
import { inSmoke } from './smoke.js';
import { gunFire, spotted } from './spotted.js';
import { createWaves } from './waves.js';

/** The most fliers over it at once, the dropships in the air beside them. */
export const FLIERS_MOST = 8;
/** You come out of the clouds here: past the drop, the town before you. */
export const FIGHT_START = Object.freeze([0, 460, 900]);
const FIRST = 20, PODS_FIRST = 1, FLIERS_FIRST = 3; // s: the first dropship after you arrive, the first pod, which is on its way as you do; the first fliers
/**
 * With each wave so many raids are sent at the base itself, before the fliers that come for you: how many `groups` at sector
 * `s`, of which kinds, and what each group goes for, in turn. They drop a `load` of shells on it, shared over all of them, from within the `bomb`'s
 * `reach`: a shot brings one down, as a siege gun's. With a trade port that has a level to lose, so many of them (`port`, a share) go for that first; with your Garage's vehicles out so many (`cars`) of those at a building go for them. Then they fight as the others do; one that you hit turns on you a while (see ai.js).
 */
export const RAIDS = Object.freeze({
  groups: (s) => (s < 7 ? 1 : 2), roles: ['dart', 'strafer', 'frigate', 'gunboat'], jobs: ['tower', 'gun', 'building', 'tower'], load: (s) => (s < 7 ? 7 : Math.max(10, Math.round(0.8 * s))), port: 0.25, cars: 0.25,
  bomb: { reach: 300, every: 4, damage: 60, blast: 20, flies: 2.2, lob: 8 },
});
export const FALLING = 3;              // s: the tower breaks up in view, then the run is over
const BLASTS = 0.22;                   // s between the bursts it comes down in
const NONE = Object.freeze([]);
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
/** `raiders` of navy `by` (baseboth.js raiderKept) come after you out of the clouds: from behind you and over you, one by one; `fit(e, r)` makes one of those as it was. */
export function comeAfter(world, by, raiders, fit = null) {
  const { sim } = world, { position: p, quaternion: q } = sim.player.flight, up = new Vector3(0, 1, 0).applyQuaternion(q), out = [];
  raiders.forEach((r, i) => {
    const from = new Vector3((i % 2 ? 1 : -1) * (30 + 24 * i), 0, 420).applyQuaternion(q).addScaledVector(up, 60).add(p), [e] = r.off ? [dropshipAfter(world, by, from, r.off)] : world.fly(r.role, 1, { from, to: p.clone() });
    if (!e) return;
    Object.assign(e, { fromBelow: !r.above, escortMade: r.escort });
    fit?.(e, r);
    raiderAgain(e, r);
    if (e.lander) shieldFails(e);
    out.push(e);
  });
  return out;
}
/** A dropship at `from` that has nothing left to land, without its parts `off`: it circles you, wherever you fly. */
function dropshipAfter(world, by, from, off) {
  const { position } = world.sim.player.flight, e = world.dropship(from, new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(from, position, new Vector3(0, 1, 0))), DROPSHIP_UP);
  fitOut(e, by, null);
  shedAgain(e, off);
  return Object.assign(e, { bound: position });
}
/**
 * The attack of `size` (baseattack.js SIZES) on `base` by navy `by` at `sector`; `from`: the landing grounds its waves' first dropships come down on, in turn; `posts`: the outposts it goes for (baseattack.js drawPosts). `world`: `{ sim, emit, clear, dropship, fly(role, count, far) (a group of theirs, the ships that came; from `far.from` towards `far.to` where given),
 * down(ship) (one destroyed) }` and what createBaseGuns, createBaseStands and createVehicles ask for (`open` is the last's `clear`). `quiet`: nobody
 * comes. `both`: the attack is fought over it as well (baseboth.js), this its record so far, which is changed: their cruiser stands over it and fires down (cruiserabove.js), for two of the dropships, and two of the base's ships keep by you. `step(dt)` each step.
 */
export function createBaseFight(world, { seed, sector, by, base: attacked, size = 'assault', from = null, posts: goes = null, quiet = false, both = null }) {
  const base = both ? baseNow(both) : attacked, satFrom = both ? satOf(both) : levelStands(attacked.sat) > 0 ? satBegins(levelStands(attacked.sat)) : null;
  const { sim, emit } = world, rng = createRng(seed).fork('base fight');
  const broken = [], stands = createBaseStands(world, { base, broken }), tower = () => sim.standing[0], guns = createBaseGuns(world, { base, broken, tower }), postGuns = createPostGuns(world, { base, broken, tower }), ships = createBaseShips(world, { rng: rng.fork('base ships'), base, broken, withYou: both !== null, duty: both?.duty, from: both?.ships, posted: both?.posted, sat: () => sat });
  const { mix, raids: its, escorts: beside, lots: together, every } = fliersOf(by, sector, both !== null), raidAs = { ...RAIDS, ...its }, pods = by !== 'bloom' ? null : both ? podsOf(both) : podsFor(sector, size, rng.fork('pods apart'), true), as = SIZES[size], list = pods?.waves ?? (both ? bothWaves(sector, size) : wavesOf(sector, size)), total = list.flat().length;
  const sat = satFrom ? createSatelliteFar({ sim, emit }, { level: satFrom.level, vehicles: () => vehicles, cruisers: both !== null, every: pods ? 2 * BURNS.every : ABOVE.every[size], from: satFrom, t: both?.t ?? 0 }) : null; // your satellite, a light in the sky: its alert, their cruiser's shots, its great gun
  const above = both && !pods && shotsLeft(both) > 0 ? createCruiserAbove(world, { from: { ...both.cruiser, t: both.t }, rng: createRng(seed).fork('cruiser above'), by, size, base, broken, guns, sat, side: () => landings[0]?.on ?? LANDINGS[0] }) : null;
  const raids = both ? BOTH_RAIDS : raidAs.groups(sector); // groups that go for the base with each wave
  const force = forceAt(sector, size);
  let over = both?.fell ? 'fell' : null, falling = both?.fell ?? 0, called = both?.called ?? false; // (the tower that fell as you left goes on falling, and is told of no more)
  let laid = false, felled = false;
  const atPort = rng.fork('raids at the port'); // its own stream: the fight is the same without a port
  /** What of theirs comes down on the ground, and fights on it. */
  const stood = (at) => { const it = sim.standing.find((s) => s.stand.at === at); return () => Boolean(it?.alive); }; // (whether that of the base's stands: the list is empty once the attack is won)
  /** The Garage's vehicles, or null; and the landing ground they stand before: the first of the wave that is on, or, once that is told, of the next. */
  const sideOn = (w) => (pods ? sideOfWave : groundOfWave)(both, Math.max(0, w));
  let facing = both && both.legs > 0 ? sideOn(both.waves?.wave ?? 0) : null;
  const garage = createGarageFight(world, { base, line: garageLine(both ? both.base : base), side: () => facing, whole: stood(GARAGE.id), gated: stood(`wall${GARAGE_GATE.section}`), from: both && both.legs > 0 ? both.garage ?? garageBegins(both.base) : null, rng: rng.fork('garage') });
  const drives = baseGround(sim, guns, GARAGE.id in base.lots, garage ? () => garage.gaping : undefined);
  if (garage) for (const { ship } of garage.cars) if (ship.alive) drives.marks.push({ e: ship, kind: 'car' });
  const gunOf = (id) => guns.guns.find((g) => g.ship.id === id)?.ship.role; // (what gun of the base's is ship `id`)
  const landed = pods ? createBasePods({ ...world, burnt: (share) => sat?.strike('crescent', false, true, share), gunOf }, { ...pods, list, drives, rng, both }) : createBaseDrops({ ...world, gunOf }, { seed, sector, by, size, from, both, list, drives, guns, stands, cars: garage, clearOf: (at) => posts.clearOf(at), rng }), { landings, vehicles } = landed;
  const posts = createBasePosts(world, { base, broken, posts: both ? both.posts : goes, taken: both?.taken, stands, landings, rng: rng.fork('outposts') });
  let back = both !== null, follow = FOLLOWS, clock = both?.t ?? 0;
  const waves = createWaves(list, both ? { ...(pods ? podWavesAt : wavesAt)(size), from: both.waves } : { first: pods?.ship.length ? 0 : pods ? PODS_FIRST : FIRST, lasts: as.lasts, breath: [as.breath, as.breath] }, rng, {
    send(_lot, w) {
      if (both && !pods) return void setOut(both, w);
      landed.send(w);
    },
    /** The comms tell of the next wave as the breath before it begins, and your Radar station, at level II, of where it will land. */
    told(w) {
      const grounds = landed.told(w);
      facing = grounds[0] ?? facing;
      lots.owe(raids);
      if (pods && grounds.length === 0) return; // (its ship is broken, or has none left)
      emit({ type: 'waveNext', n: w + 1, from: levelLeft(base, 'radar', broken) >= 2 ? grounds : null, ...(pods && { pods: true }) });
    },
  });
  /** Whether something of `job` is there for a raid. */
  const standsFor = (job) => (job === 'gun' ? guns.guns.some((g) => g.ship.alive) : sim.standing.some((s) => s.alive && (s.stand.kind === job || (job === 'building' && s.stand.kind === 'port'))));
  /** Whether the raid that comes after `job` others goes for the Garage's vehicles, while one is out: so many (`cars`, a share) of those that would go for a building, so that the town is raided all the same. None at the tower is ever drawn off it. */
  const forCars = (job) => garage !== null && raidAs.jobs[job % raidAs.jobs.length] === 'building' && createRng(seed).fork(`raid ${job} at the vehicles`).chance(raidAs.cars);
  /** What the raid that comes after `job` others will be told to go for, as aimRaid has it. */
  const nextRaidAt = (job, port) => (forCars(job) && garage.prey(stands.tower.flight.position) ? 'vehicles' : port && standsFor('port') ? 'port' : raidAs.jobs.map((_, i) => raidAs.jobs[(job + i) % raidAs.jobs.length]).find(standsFor) ?? 'tower');
  /** What raider `e` goes for: the outpost its group was sent at; the port if its group was sent at that and its top level stands; else the nearest thing of its job that stands, or of the next, the port among the buildings. */
  function aimRaid(e) {
    if (e.raid.far) return posts.aim();
    const car = forCars(e.raid.job) ? garage.prey(e.flight.position, null, fliers.flatMap((o) => (o !== e && o.raids?.ofGarage ? [o.raids] : NONE))) : null;
    if (car) return car;
    const port = e.raid.port && sim.standing.find((s) => s.alive && s.stand.kind === 'port');
    if (port) return port;
    for (let i = 0; i < raidAs.jobs.length; i++) {
      const job = raidAs.jobs[(e.raid.job + i) % raidAs.jobs.length], all = job === 'gun' ? [...guns.guns, ...(garage?.cars ?? NONE).filter((c) => garage.fights(c.ship))].map((g) => g.ship) : sim.standing.filter((s) => s.stand.kind === job || (job === 'building' && s.stand.kind === 'port'));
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
  const roster = createRoster({ rng: rng.fork('roster'), mix, raids: raidAs.roles, few: raids < 2, lots: together, from: both?.roster });
  const lots = createFlierLots({
    roster, from: both?.owed, sim, rng, mix, most: FLIERS_MOST, first: both?.legs ? as.fliers[0] : FLIERS_FIRST, every: every ?? as.fliers, ...(pods && { room: roomTaken }), fly: world.fly, lob: world.arms.lob,
    came(ships, raid, far) {
      if (far) posts.came(ships);
      if (raid && both?.raid.length) both.raid = both.raid.filter((r) => r.job !== both.raid[0].job); // (the one you left here, again)
    },
    far: () => (list.length > 1 ? waves.wave > 0 && !waves.breath : landings.length > 1) && !(pods && roster.allUp(fliers)) ? posts.raid() : null, // with the attack's second wave, or a raid's second dropship; of the Bloom's, once one of those that go is not here already
    tell: SOONER.raid,
    soon: (job, port) => { if (posts.looksOut) emit({ type: 'raidSoon', at: nextRaidAt(job, port) }); },
    raid: { ...(pods && { waits: () => roster.allUp(fliers) }), roles: raidAs.roles, load: raidAs.load(sector) / raidAs.groups(sector), bomb: raidAs.bomb, aim: aimRaid, ...(garage && { gone: (to) => Boolean(to.ofGarage) && !garage.fights(to) }), port: () => atPort.chance(raidAs.port), hidden: (to) => to.stand?.kind !== 'tower' && inSmoke(sim.smoke, to.flight.position) },
  }), { fliers } = lots;
  if (!both?.owed) lots.owe(raids);
  // …and one lot a wave beside a dropship: its first, or, where the raids come with that, its second if it has one.
  const escorts = !beside ? null : createEscorts({ roster, lots, fly: world.fly, most: FLIERS_MOST, which: (w) => (both || w === 0 ? 0 : Math.min(1, list[w].length - 1)), power: () => sim.difficulty.damage, from: both?.escorted, told: (roles) => emit({ type: 'dropEscort', roles }) });
  const last = createLastFliers({ sim, emit, ships(out) { for (const e of fliers) if (e.alive) out.push(e); }, waiting: () => both?.raiders.length ?? 0, overPlanet: () => (both?.destroyer?.at === 'here' ? 1 : 0), leave: world.leave, unhand: world.unhand, state: both?.last, ground: true });
  const towerShare = () => Math.max(0, stands.tower.dmg.hull / stands.tower.dmg.hullMax);
  if (both) stands.tower.dmg.hull = stands.tower.dmg.hullMax * both.tower;
  const telling = createTelling({ emit, base, broken, towerShare });
  /** How many dropships are up, down or still to come. */
  const dropsLeft = () => toCome() + (both ? crossing(both) : 0) + landed.up();
  const toCome = () => (both && pods ? both.pods.fromDark - both.pods.dark + landed.seats() : waves.left); // (its ship lets pods go before they are due, once it is hurt)
  /** What has just broken, your guns' first turning to what you hit, whoever is left alone at the tower, and its hull past a mark, said. */
  function report() {
    if (!laid && guns.guns.some(({ ship: { ai } }) => ai.quarry && spotted(ai.quarry, sim.time))) {
      laid = true;
      emit({ type: 'gunsLay' });
    }
    if (!over) landed.each((ships, what, told) => { // (`told`: whose it is kept on, that it is said once)
      const left = ships.find((ship) => leftAtTower(ship, sim.time)) ?? null;
      if (left && !told.toldLeft) emit({ type: 'towerLeft', id: left.id, what });
      told.toldLeft = left !== null;
    });
    telling(over !== null);
  }
  /** What the attack had here as you left it: the tower's hull, the dropships that are down and their squads, the Beacon's ships. */
  function comeBack() {
    back = false;
    if (both.legs === 0) return;
    if (over) return void posts.fell();
    standsAgain(both, { guns: guns.guns, standing: sim.standing, domes: sim.domes });
    landed.again();
    if (both.beacons.length > 0) ships.call(both.beacons.length, both.beacons);
    emit({ type: 'bothCrossed', to: 'ground', ...(pods ? { design: 'crescent', ship: both.pods.ship.at, pods: seatsLeft(both) } : { design: CRUISER_OF[by], shots: shotsLeft(both), here: both.cruiser.here }) });
  }
  /** The raiders that fought you above come after you. */
  function followed(dt) {
    if (both.raiders.length === 0 || (follow -= dt) > 0) return;
    lots.join(comeAfter(world, by, both.raiders.splice(0), (e, { above, escort }) => { if (above) asRaider(e); else if (escort) asEscort(e, sim.difficulty.damage); }));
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
    return structuredClone({
      ...both, ...landed.kept(), legs: both.legs + 1, t: clock, broken: [...both.broken, ...broken, ...(lost ? [lost] : [])], tower: towerShare(), called, fell: over === 'fell' ? falling : null, waves: waves.state, posts: posts.waits ? both.posts : null,
      ...standsKept(clock, { guns: guns.guns, standing: sim.standing, domes: sim.domes }), taken: posts.taken,
      beacons: beaconsKept(ships.ships), cruiser: { ...both.cruiser, ...above?.state }, sat: sat?.kept ?? both.sat,
      raiders: [...both.raiders, ...fliers.filter((e) => e.alive && !e.leaves && !lots.raiding(e)).map(raiderKept)], raid: [...fliers.filter((e) => lots.raiding(e) && !e.leaves).map((e) => ({ ...raiderKept(e), job: e.raid.job })), ...both.raid], owed: lots.owed, ...(garage && { garage: garage.kept }), roster: roster?.kept, last: last.state, escorted: escorts?.wave, ships: ships.own.map((o, n) => (o.at === 'up' && !o.w ? both.ships[n] : shipKept(o))), posted: ships.posted,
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
    /** The Garage's vehicles in it (see garagefight.js), or null. */
    garage,
    /** The base's own ships (see baseships.js). */
    ships,
    /** All that comes, `{ role }` or `{ vehicle }`, for it to be drawn ahead. */
    brings: [...mix.map(([role]) => ({ role })), ...landed.brings, ...(garage?.cars ?? NONE).map(({ id, make }) => ({ vehicle: id, side: make }))],
    /** What has broken in it, by its key in the save (see base.js), in turn. */
    broken,
    /** The Bloom's soldiers on the ground, by the pack (packs.js), or undefined of a navy's attack. */
    packs: landed.packs,
    /** What the Bloom's diggers have drilled (digger.js), or undefined of a navy's attack. */
    drilled: landed.drilled,
    /** What the HUD counts what is landed as. */
    names: landed.names,
    /** The vehicles that still drive. */
    vehicles, driven: landed.driven, by, size, dropsLeft, towerShare,
    /** Their cruiser over it (see cruiserabove.js), or null. */
    above,
    /** The Bloom's great ship in the sky over it (crescentabove.js), or null. */
    overhead: landed.overhead ?? null,
    /** Your satellite as the ground has it (satellite.js), or null; and how it is drawn, whole or broken: at the level it fights at. */
    sat, satShown: both?.sat ?? satFrom ?? base.sat ?? null,
    /** In an attack fought in both places: how many had broken in it as you came here, what is where, for the HUD, and its record to go on from above. */
    before: both?.broken.length ?? 0,
    whereabouts: both && (() => ({ above: { drops: toCome() + crossing(both), cruiser: pods ? shipLeft(both) : Boolean(above && !above.settled) }, ground: { drops: landed.up(), vehicles: vehicles.length } })),
    handBack: both && handBack,
    /** How many of theirs still fly with nothing else of the attack left (lastfliers.js); 0 until then. */
    get flying() { return over ? 0 : last.up; },
    /** How many, if every one of them is over the planet; else 0. */
    get overPlanet() { return over ? 0 : last.overPlanet; },
    /** Whether leaving now would lose the tower. */
    get lostIfLeft() { return lostIfLeft(over, last.state.told, towerShare()); },
    /** Which of its waves is on, or comes after the breath, from 0. */
    get wave() { return waves.wave; },
    /** Whether it is the breath between two of them. */
    get breath() { return waves.breath; },
    /** 'won' with every dropship and vehicle of theirs destroyed, their cruiser, if there is one, out of shots, and nobody of theirs in the air, 'fell' as the tower goes down, or null. */
    get over() { return over; },
    /** How far the tower has come down, 0 to 1. */
    get down() { return over === 'fell' ? 1 - falling / FALLING : 0; },
    /** Whether `ship` is of what it is fought over: what stands there, the guns and the base's own ships. */
    holds: (ship) => (ship.friendly && ship.class === 'structure') || ship.ofBase || ship.ofGarage,
    /** What of it ships and shots meet. */
    solid: stands.solid,
    /** A hit of yours on `ship`: your guns lay on it (spotted.js), and a tank or a dropship at the tower is no longer left alone (see towerFire). */
    mark(ship) {
      ship.spottedAt = sim.time;
      landed.mark?.(ship, sim.time);
      sat?.hit(ship);
    },
    /**
     * What a hit on `ship` by gun or ship `source` of the base's is worth: more of a gun's on a dropship or a vehicle that you have marked, and of an outpost's gun nothing on one you have not (so
     * that outposts win no fight at the tower); of any of the base's a little on a marker of the cruiser over it, and as much more once you have hit that; a flier takes it whole.
     */
    takes(ship, source) {
      if (ship.role === 'marker') return gunFire(ship, sim.time, SPOTTED_FIRE, MARKER_FIRE * sim.difficulty.hull);
      if (!ship.ofLanding) return garage?.has(source) ? garage.air(source) : 1;
      const { gun, spotted: on, ship: fromShip } = landed.armour(ship, source), worth = ships.has(source) ? fromShip : gunFire(ship, sim.time, on, postGuns.has(source) ? 0 : gun * sim.difficulty.hull);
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
    worth: landed.worth,
    /** `ship` of theirs is destroyed: what was still in it may get out. */
    fell: landed.fell,
    /** What rode on dropship `ship` is shot off it (see basedrops.js). Returns the share of the pay for the force that was. */
    spill: landed.spill,
    /**
     * The base as the fight leaves it were you gone from it now, `{ by, fell, broken (how many things), wrecks (vehicles, if any), base }`: with it undecided the tower falls if
     * under half its hull, and otherwise what is left of them breaks what it would alone (see baseattack.js), never more than the whole attack would have.
     */
    settle() {
      if (both) return settleBoth(handBack(), over, quiet);
      const gone = broken.reduce(breakAt, base), now = garage ? garage.keep(gone) : gone, duty = onDuty(base); // (the reserve steps up for the next attack, not in this one)
      if (over === 'fell' || lostIfLeft(over, last.state.told, towerShare())) return { by, fell: true, broken: broken.length, base: fall(now, by, duty, readyOf(base)) };
      if (over === 'won' || quiet) return { by, fell: false, broken: broken.length, ...wreckedIn(base, now), base: now };
      const alone = Math.min(breaks((force * landed.left(waves.left)) / total, groundGuard(now, duty, garage?.kept ?? null)), breaks(force, groundGuard(base)));
      const more = drawBroken(now, alone, createRng(seed).fork('base left'), duty, postLost(base, posts.undecided, seed));
      // (all its pods together are to the vehicles what a navy's dropships would be, as for one skipped)
      const after = garageKept(more.reduce(breakAt, now), afterSquads(garage?.kept ?? null, garageLine(base), createRng(seed).fork('garage left'), landed.left(waves.left) * (pods ? drops(sector, size) / total : 1), !now.lots[GARAGE.id]?.broken));
      return { by, fell: false, broken: broken.length + more.length, ...wreckedIn(base, after), base: after };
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
      landed.drive(dt);
      if (garage) {
        facing ??= both ? sideOn(waves.wave) : landed.nextOn() ?? landings[0]?.on.id ?? null;
        garage.step(dt, over !== null);
        stands.gate(garage.open);
      }
      ships.step(dt, over !== null, landings[0]?.on.id ?? null);
      beacon();
      report();
      if (over === null) posts.step(dt);
      if (quiet) return;
      lots.step(dt);
      if (both && !over) followed(dt);
      landed.step(dt, over !== null);
      escorts?.step(landings, !over && !both?.raiders.length);
      if (over) return;
      const { standing, room } = landed.tally();
      if (both) {
        landed.cross(dt, room);
        const d = both.drops.find((o) => o.at === 'crosses'); // (they come down in the order they set out)
        if (d && !pods) posts.next(((1 - d.gone) * BOTH_PACE.crosses) / d.pace, landed.nextOn(d), landings.length, room(1));
      } else if (waves.next !== null && landed.nextOn()) posts.next(waves.next, landed.nextOn(), landings.length, room(1));
      waves.step(dt, both ? BY_CLOCK : standing, both ? () => true : room);
      const done = (both && pods ? toCome() === 0 : waves.spent) && landed.spent() && (!both || crossing(both) === 0) && (!above || above.settled);
      if (done) { // (nobody new comes: who is left is the last, their destroyer too if you left it over the planet: it goes unseen when they turn away)
        if (both?.raid.length) { // (a raid you left here, not come again yet, is no raid any more: they come after you)
          both.raiders.push(...both.raid.splice(0));
          follow = FOLLOWS;
        }
        if (both?.destroyer?.at === 'here' && last.state.t >= LAST.leaves) both.destroyer.at = 'gone';
        if (!last.step(dt)) return;
        over = 'won';
        posts.over();
        sim.standing.length = 0; // nothing of it breaks any more (see the world's hurt)
        return;
      }
      if (both?.raiders.length) return; // (nobody new before those that come after you)
      if (waves.breath && !as.always && !lots.pending) lots.hold(waves.next);
      else lots.next(dt);
    },
  };
}
