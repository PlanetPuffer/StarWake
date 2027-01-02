// An attack on your base fought in space, over the planet (the home-planet design's §4 "In space"). The attacking navy's dropships cross to
// the way down in twos behind its raiders, and a cruiser of theirs holds off to a side and fires on the base; the base's own ships come up
// to you. Each dropship that gets down and each shot that lands breaks one thing, and a shot takes an eighth of the tower besides. Won when
// the dropships are settled and the cruiser and the raiders destroyed; lost as the tower goes. It answers what basefight.js does, so the
// world, the run and the HUD ask one kind of thing of both. Nothing of the ground is here: the world flies and pays.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { CAIRN_WAY, fromBase, homePlan } from '../gen/homesystem.js';
import { ATMOSPHERE_SHELL } from '../gen/scene.js';
import { CRUISER_OF } from '../gen/cruiserplan.js';
import { SEATS } from '../gen/warships/crescent.js';
import { BURNS } from './crescentbeam.js';
import { BEACON_SHIPS, breakAt, fall, levelLeft, levelStands, onDuty } from './base.js';
import { SIZES, bothDrops, breaks, drawBroken, drops, forceAt, guardOf, lastOfAll, podsFor, podsMore, satBreaks, wavesOf } from './baseattack.js';
import { createLastFliers, lostIfLeft } from './lastfliers.js';
import { ALONE, BY_CLOCK, DROPSHIP_UP, FOLLOWS, baseNow, bothWaves, createGroundAlone, destroyerAgain, destroyerKept, raiderKept, satOf, setOut, settleBoth, shipKept, shotFlies, shotsLeft, vehiclesDown, wavesAt, crossing } from './baseboth.js';
import { FALLING, comeAfter, createTelling } from './basefight.js';
import { CAPITAL_ARRIVAL } from './capital.js';
import { waitOf } from './cruiser.js';
import { errandGun } from './cruiserwave.js';
import { ABOVE, makesUp } from './cruiserabove.js';
import { BIG, createRaiders } from './baseraiders.js';
import { raidersOf } from './baseroster.js';
import { createShipsUp } from './baseshipsup.js';
import { createSatellite, satBegins } from './satellite.js';
import { fitOut, shieldFails } from './lander.js';
import { POD_BREAKS, POD_ON_TOWER, createSpacePods } from './spacepods.js';
import { STAYS, podWavesAt, podsAlone, podsFit, podsOf, seatsLeft, shipLeft, tellsOf } from './podsboth.js';
import { createWaves } from './waves.js';

const OUT = new Vector3(...CAIRN_WAY).negate();                     // the way up from the base, in the space over it
const RADIUS = 2000;                                                // the planet's, as the take-off has it (takeoff.js BELOW)
/** Where things are, the way down being the middle of the sector: `middle`, the planet's own. */
export const OVER = Object.freeze({ middle: Object.freeze(OUT.clone().multiplyScalar(-(RADIUS * ATMOSPHERE_SHELL + 60)).toArray()), radius: RADIUS });
const at = (up) => new Vector3(...OVER.middle).addScaledVector(OUT, RADIUS + up);
/** Cairn below, so high over the planet's surface, and where a dropship is through: in the planet's air. */
export const CAIRN_UP = 4, CAIRN = Object.freeze(at(CAIRN_UP)), THROUGH = Object.freeze(at(120));
/** The base's giant stands out from Cairn that way, level: they come from within `spread` radians of it, so that its light is behind them. */
const GIANT = (() => { const g = new Vector3(...fromBase([-0.16, 0.098, -0.98], OVER.middle)); return g.addScaledVector(OUT, -g.dot(OUT)).normalize(); })();
/** Where your satellite stands over Cairn (the satellite's design §1): `up` its own way up, 300 to the right of the way down as you come out, 60 over the sector's middle, its front to where they come from. */
export const SAT_STANDS = Object.freeze({ place: Object.freeze(OUT.clone().multiplyScalar(60).addScaledVector(new Vector3().crossVectors(GIANT, OUT), 300)), up: OUT, faces: GIANT });
const COMES = Object.freeze({ spread: 0.7, far: 1580, high: 0.24 }); // units out from the way down a dropship sets out, some 1,800 from the planet's air; and how steeply it comes down to it (radians)
/** You come out here: this far back from the way down and over it, Cairn below before you and they beyond it. */
const YOU = Object.freeze({ back: 860, over: 40 });
const AIR = 240;                    // units over the planet that a raider keeps: lower, nobody could get under or over it, and it would never be shot
const ROCKS = 750;                  // units round the way down and the lanes to it with no rocks in them
/** In an attack fought on the ground too you go down by flying so near the planet with your nose so much its way (a cosine): lower than its raiders keep, so that nobody is taken there by a turn in the fight. */
export const DOWN_TO = Object.freeze({ under: 150, steep: 0.6 });
const PAIR = 70;                    // units each of two that cross together keeps to its own side
const BIG_TRIES = 0.5;              // s between two looks for room for their destroyer as you left it
const PACE = 36;                    // u/s: a dropship's own speed
const CLEAR = 460;                  // units: one with nothing left to land circles this far out from the way down
/** s, by size: how long a wave lasts and the breath after it, as a ground attack's (waves.js); between the two of a pair. */
export const SPACE_PACE = Object.freeze({ raid: { lasts: 40, breath: 20, next: 2 }, assault: { lasts: 45, breath: 30, next: 2 }, siege: { lasts: 42, breath: 28, next: 2 } });
const FIRST = 16; // s: the first dropships after you arrive
/**
 * How many times over a shot of the base's ships (BASE_SHIP_FIRE of a wingman's) counts up here, for each time as tough as in sector 1 theirs are at the sector: so that the same base holds as well at any. On a
 * dropship, on the cruiser, and on a raider about all that a wingman's own does: on the ground the flak brings down what they have hurt; here at their own share its shield would grow back faster than they shoot it off.
 */
export const SHIP_ON_DROPSHIP = 9.3;
export const SHIP_ON_CRUISER = 2.1;
export const SHIP_ON_CRESCENT = 2; // (it goes round among them, where a navy's cruiser holds off: at the cruiser's they had its horn tips off by its second turn at your satellite)
export const SHIP_ON_POD = 0.8; // (it has no shield, and is through in half the time)
export const SHIP_ON_RAIDER = 3.9;
/** The cruiser: it comes at `at` s, holds `off` from the way down, `round` radians to a side of their way and `high` over level, having come in from `from` further out at `pace` u/s; its first shot `first` s after it is here; its small guns `rests` times as slow as one's that comes for you, raiders being about it; and how many shots fell the tower. */
export const CRUISER = Object.freeze({ at: 60, off: 900, round: 0.75, high: 0.42, from: 620, pace: 24, first: 30, rests: 3, shots: 8, worth: 2, hull: Object.freeze({ assault: 0.72, siege: 1.13 }) });
const BEACON_AT = 0.5;
const NAVY_NAMES = Object.freeze(['DROPSHIP', 'VEHICLE']), POD_NAMES = Object.freeze(['POD', 'SOLDIER']); // as the HUD counts what the Bloom sends (basepods.js)
const _at = new Vector3(), _q = new Quaternion(), _m = new Matrix4();

/** The plan of a sector `plan` with the space over Cairn in place of its bodies, its rocks well clear of the fight. */
export function overCairn(plan) {
  const home = homePlan(plan, OVER.middle, OVER.radius), mid = new Vector3(...OVER.middle);
  home.planets[0].air = AIR;
  return { ...home, descent: 0, clouds: [], fog: null, wrecks: [], satellites: [], asteroids: plan.asteroids.filter(({ pos, radius }) => _at.fromArray(pos).length() - radius > ROCKS && _at.distanceTo(mid) - radius > OVER.radius * ATMOSPHERE_SHELL + 120) };
}

/** `sim`, its fight over Cairn, with the sun drawn where it stands at `hour`; nothing its steps read is moved. */
export function underHour(sim, hour) {
  const { star } = sim.plan;
  sim.plan = { ...sim.plan, star: { ...star, pos: homePlan(sim.plan, OVER.middle, OVER.radius, hour).star.pos } };
  return sim;
}

/** Which way they come from, for the attack from `seed`: a level way out from Cairn. */
const sideOf = (seed) => GIANT.clone().applyAxisAngle(OUT, createRng(seed).fork('comes from').range(-COMES.spread, COMES.spread));
/** Where you come out over it, facing where they come from, with Cairn below to the side of your ship: `{ pos, quaternion }`. */
export function spaceStart(seed) {
  const way = sideOf(seed), pos = way.clone().multiplyScalar(-YOU.back).addScaledVector(OUT, YOU.over);
  return { pos, quaternion: new Quaternion().setFromRotationMatrix(_m.lookAt(pos, way.clone().multiplyScalar(500).addScaledVector(OUT, -240).addScaledVector(new Vector3().crossVectors(OUT, way), 330), OUT)) };
}

/**
 * The attack of `size` by navy `by` on `base` at `sector`, in space. `world`: `{ sim, emit, dropship(at, facing), fly(role, count, { from, to }), ship(spec, at, to, stands)
 * (one of the base's own), cruiser(design, errand, hull) (one of theirs with an errand of its own: cruiserwave.js), cruiserLeaves() (it jumps out), crescent(from, laden) (the Bloom's great ship, which carries most of its pods: crescent.js) }`.
 * `both`: the attack is fought on the ground as well (baseboth.js), this its record so far, which is changed: what gets by lands there and is the base's to stop, the cruiser keeps the pace and the count of shots it has seen from below,
 * and two of the base's ships are up with you, no more.
 */
export function createBaseSpace(world, { seed, sector, by, base: attacked, size = 'assault', quiet = false, both = null, destroyer = false }) {
  const base = both ? baseNow(both) : attacked;
  const { sim, emit } = world, rng = createRng(seed).fork('base space'), broken = [], landings = [], as = SIZES[size], pace = SPACE_PACE[size];
  const way = sideOf(seed), across = new Vector3().crossVectors(OUT, way), sent = by !== 'bloom' ? null : both ? podsOf(both) : podsFor(sector, size, rng.fork('pods apart'), false, false, lastOfAll(seed, levelStands(attacked.sat)), podsMore(size, levelStands(attacked.sat))), list = sent ? sent.waves : both ? bothWaves(sector, size) : wavesOf(sector, size, pace.next), total = sent ? list.flat().length : both ? bothDrops(sector, size) : drops(sector, size), force = forceAt(sector, size);
  const { mix, lots: together, room, ups, host } = raidersOf(by, sector, sim.ship.side), due = as.light ? 0 : CRUISER.worth, breaking = rng.fork('what breaks'), withShip = Boolean(sent?.ship.length), fells = sent ? POD_ON_TOWER[size] : 1 / CRUISER.shots;
  /** What one of `total` counts for, as many of theirs as a navy's dropships would be, and the shares of all of the force that pays: the cruiser's `due` beside them. */
  const each = sent ? (both ? bothDrops(sector, size) : drops(sector, size)) / total : 1, all = total * each + due;
  const lots = [], satFrom = both ? satOf(both) : levelStands(attacked.sat) > 0 ? satBegins(levelStands(attacked.sat)) : null; // (as it was left, in an attack fought on the ground too)
  const sat = satFrom ? createSatellite({ sim, emit, ...world.satellite }, { level: satFrom.level, every: withShip ? 2 * BURNS.every : both ? ABOVE.every[size] : undefined, from: satFrom, t: both?.t ?? 0, stands: SAT_STANDS, raiders: () => fliers, force: () => lots, cruiser: () => (cruiser?.alive ? cruiser : null) }) : null;
  const ships = createShipsUp(world, { rng: rng.fork('base ships'), base, broken, out: OUT, home: CAIRN, over: at(330), way, duty: both?.duty, from: both?.legs ? both.ships : null, two: both !== null, sat });
  let over = both?.fell ? 'fell' : null, falling = both?.fell ?? 0, hits = 0, cruiser = null, called = both?.called ?? false, clock = both?.t ?? 0, back = both !== null && both.legs > 0, follow = FOLLOWS,
    cairnFrom = sat?.whole ? Infinity : both?.cruiser.gone ?? 0; // how many of the cruiser's shots had gone as it turned to Cairn
  let more = both?.cruiser.more ?? 0; // shots it has more, your satellite broken
  const hitsLeft = () => (both ? both.tower : Math.max(0, 1 - hits * fells));
  const ground = both && createGroundAlone(both, { emit, broken, withYou: () => ships.own.filter((o) => o.w).map((o) => `ship${o.i}`), lost: ships.lost }, sent ? podsAlone(both) : ALONE);
  const telling = createTelling({ emit, base, broken, towerShare: hitsLeft });

  /** Cairn below as the HUD marks it, its tower's hull for its own. */
  const town = { id: -1, alive: true, radius: 40, flight: { position: CAIRN, quaternion: new Quaternion(), velocity: new Vector3() }, dmg: { get hull() { return hitsLeft(); }, hullMax: 1 } };
  /** One thing of the base's breaks: what stands outside the likelier, never the tower, nor a ship. */
  function breakOne() {
    broken.push(...drawBroken(broken.reduce(breakAt, base), 1, breaking, []));
  }

  // ---------- the dropships ----------
  /** A dropship of theirs is made out on its lane, beside the one before it of its pair. */
  function send(lot, w, d = both && setOut(both, w)) {
    const draw = d ? createRng(seed).fork(`both lane ${d.n}`) : rng, pair = (d ? d.i : landings.length) % 2 ? 1 : -1, low = COMES.high * draw.range(0.8, 1.2), bend = draw.range(-0.12, 0.12);
    const from = way.clone().applyAxisAngle(OUT, bend).multiplyScalar(COMES.far * Math.cos(low)).addScaledVector(OUT, COMES.far * Math.sin(low)).addScaledVector(across, pair * PAIR);
    const to = THROUGH.clone().addScaledVector(across, pair * PAIR * 0.4), facing = new Quaternion().setFromRotationMatrix(_m.lookAt(from, to, OUT));
    const long = from.distanceTo(to), gone = d ? d.gone * long : 0, k = { from, to, facing, long, gone, phase: 'crosses', out: false, ship: world.dropship(from.clone().lerp(to, gone / long), facing, DROPSHIP_UP), lost: 0, drop: d };
    fitOut(k.ship, by, null); // (shut all the way: what is aboard is never seen)
    if (d) {
      const { dmg, lander } = k.ship;
      dmg.hull = dmg.hullMax * d.hull;
      dmg.shield = dmg.shieldMax * d.shield;
      lander.pace = d.pace;
    }
    lots.push(k.ship);
    k.ship.landing = true; // held on its lane by `cross`, not its own flight (see the world's anchored)
    landings.push(k);
    emit({ type: 'dropship', id: k.ship.id, pos: from.clone(), ...(lot === null && { again: true }) }); // (it was on its way as you came)
  }
  /** Dropship `k` over `dt`: on down its lane, slower with an engine shot off, held while it is stunned; through, it is gone, and one thing of the base's with it. */
  function cross(k, dt) {
    const e = k.ship, f = e.flight;
    if (shieldFails(e)) emit({ type: 'landerShield', id: e.id, pos: f.position.clone() });
    if (k.phase !== 'crosses') return;
    k.gone += e.stun > 0 ? 0 : dt * PACE * e.lander.pace;
    _at.copy(k.from).lerp(k.to, Math.min(1, k.gone / k.long));
    f.velocity.copy(_at).sub(f.position).divideScalar(dt);
    f.position.copy(_at);
    f.quaternion.copy(k.facing).multiply(e.lander.hangs.slerp(e.lander.hang, 1 - Math.exp(-3 * dt)));
    f.spin.set(0, 0, 0);
    if (k.gone < k.long) return;
    k.phase = 'past';
    k.out = true;
    e.alive = false;
    emit({ type: 'dropshipPast', id: e.id, pos: f.position.clone() });
    emit({ type: 'despawn', id: e.id });
    if (both) Object.assign(k.drop, asIs(e), { at: 'lands', t: 0 });
    else breakOne();
  }

  /** How dropship `e` is, for the record. */
  const asIs = ({ dmg, lander }) => ({ hull: dmg.hull / dmg.hullMax, shield: dmg.shieldMax > 0 ? dmg.shield / dmg.shieldMax : 0, pace: lander.pace });

  /** The `n`th pod is down on Cairn: every second one breaks a thing, and in all but a raid each takes its share of the tower: how many more that stands, or null. */
  function lands(n, k) {
    if (both) return void Object.assign(k.drop, { at: 'lands', t: 0, hull: k.ship.dmg.hull / k.ship.dmg.hullMax });
    if (n % POD_BREAKS === 0) breakOne();
    if (fells === 0) return null;
    hits++;
    const stands = Math.round(hitsLeft() / fells);
    if (stands === 0 && !over) fallen();
    return stands;
  }
  /** The Bloom's pods, in the place of dropships. */
  const pods = sent ? createSpacePods(world, { rng, out: OUT, way, across, through: THROUGH, big: withShip, sent: (ship) => lots.push(ship), lands, both }) : null, comeDown = pods ? pods.landings : landings;

  // ---------- the cruiser ----------
  /** What the cruiser does here (see cruiserwave.js `errand`): it comes in to its place and holds it, its gun on your satellite while that stands, then on Cairn; a shot every so often. */
  const post = way.clone().applyAxisAngle(OUT, CRUISER.round * (rng.chance(0.5) ? 1 : -1)).multiplyScalar(Math.cos(CRUISER.high)).addScaledVector(OUT, Math.sin(CRUISER.high));
  const onCairn = { id: -1, flight: { position: CAIRN } }, onSat = sat && { id: -1, flight: sat.body.flight, sat: true };
  const errand = {
    from: post.clone().multiplyScalar(CRUISER.off + CRUISER.from), first: CRUISER.first, rests: CRUISER.rests, up: OUT, mark: sat ? onSat : onCairn,
    /** Its place, which it makes for. */
    place: post.clone().multiplyScalar(CRUISER.off), pace: CRUISER.pace,
    /** A shot of its has come down on Cairn. */
    landed(c) {
      if (over) return;
      if (c.volley.foe.sat) {
        const armed = both !== null && errandGun(c).alive;
        sat.strike(c.design, armed);
        if (sat.whole) return;
        errand.mark = onCairn;
        cairnFrom = (both?.cruiser.gone ?? 0) + c.shots + c.spoilt;
        if (armed) { // it makes up for them (cruiserabove.js ABOVE.again)
          more = makesUp(size, sat.kept.struck, armed);
          errand.shots += more;
          errand.every -= ABOVE.sooner[size];
          c.wait -= ABOVE.sooner[size];
        }
        if (!broken.includes('sat')) broken.push('sat');
        return;
      }
      if (both) {
        const came = ground.strike(both.cruiser.gone + c.shots + c.spoilt - 1);
        if (came === 'lands') emit({ type: 'baseStruck', from: c.id, design: c.design, pos: CAIRN.clone(), left: Math.round(both.tower * CRUISER.shots) });
        else emit({ type: 'baseSpared', design: c.design, how: came });
        return;
      }
      hits++;
      breakOne();
      emit({ type: 'baseStruck', from: c.id, design: c.design, pos: CAIRN.clone(), left: CRUISER.shots - hits });
      if (hits >= CRUISER.shots) fallen();
    },
    ...(both && { every: ABOVE.every[size] - (more > 0 ? ABOVE.sooner[size] : 0), shots: shotsLeft(both), disarmed: () => emit({ type: 'cruiserAbove', what: 'disarmed', design: CRUISER_OF[by] }),
      out() {
        const armed = errandGun(cruiser).alive;
        world.cruiserLeaves();
        emit({ type: 'cruiserAbove', what: 'leaves', design: CRUISER_OF[by], armed });
      },
    }),
  };
  function fallen() {
    over = 'fell';
    falling = FALLING;
    emit({ type: 'towerDown', by, pos: CAIRN.clone() });
  }
  /** The Bloom's ship has had its beam on your satellite: as a shot of a cruiser's. */
  function burnt(share) {
    if (over || !sat.whole) return;
    sat.strike(cruiser.design, false, true, share);
    if (!sat.whole) broken.push('sat');
  }
  /** It comes, by the clock; in an attack you come back to it is there, as it was, its next shot where it stood. */
  function bringCruiser() {
    if (sent) {
      const its = both?.pods.ship, again = its?.at === 'here' ? { ...its, since: its.place ? both.t - its.seen : both.t - CRUISER.at } : null;
      cruiser = world.crescent(way, { again, up: OUT, prey: { body: () => (sat?.whole ? sat.body : null), strike: burnt }, clear: sat ? [{ pos: sat.body.flight.position, radius: sat.body.radius, harm: sat.body.radius }] : [] });
      if (cruiser) pods.aboard(cruiser);
      if (cruiser && both) its.at = 'here';
      return;
    }
    if (both) {
      const { here, hull, parts } = both.cruiser;
      errand.first = Math.max(0, both.t + both.cruiser.due - clock - shotFlies(both) - (here ? 0 : CAPITAL_ARRIVAL));
      if (here) errand.again = { hull, parts };
    }
    cruiser = world.cruiser(CRUISER_OF[by], errand, CRUISER.hull[size]);
  }
  const comes = due > 0 && (!both || (sent ? shipLeft(both) : shotsLeft(both) > 0)), cruiserDue = () => comes && !cruiser;
  /** The cruiser is still to come, or fights on. */
  const cruiserLeft = () => cruiserDue() || Boolean(cruiser?.alive);
  /** How many of the Bloom's pods are not settled: to come from the dark, in the ship's seats or with it, on their way. */
  const podsLeft = () => (both ? both.pods.fromDark - both.pods.dark + crossing(both) : ofDark - dark) + (withShip && cruiserDue() ? (both ? seatsLeft(both) : SEATS.length) : pods.left) + pods.up;

  // ---------- who comes when ----------
  let dark = 0; // the pods that have set out from the dark
  const ofDark = sent ? list.reduce((n, lots, w) => n + (sent.ship.includes(w) ? 0 : lots.length), 0) : 0;
  /** A pod of wave `w` is due: from the dark, those of the first wave on their way as you come if the ship is to come too; or off the ship. */
  function sendPod(w) {
    if (both) { if (!sent.ship.includes(w) || cruiserLeft()) pods.calls(w, sent.ship.includes(w)); return; }
    if (sent.ship.includes(w)) { if (cruiserLeft()) pods.owes(); return; }
    pods.send(w, withShip && w === 0);
    dark++;
  }
  /** Wave `w` is told of: whether any pod is to come in it. Of its ship's, while that is there or to come, with one that is owed to no wave. */
  function tells(w) {
    const offShip = sent.ship.includes(w), there = !offShip || cruiserLeft();
    return both ? tellsOf(both, w, there ? podsFit(both, list[w], offShip, cruiser ? pods.free : undefined) : 0, offShip).length > 0 : there && (!offShip || cruiserDue() || pods.left > pods.owed);
  }
  const waves = createWaves(list, both ? { ...(sent ? podWavesAt : wavesAt)(size), from: both.waves } : { first: withShip ? 0 : FIRST, lasts: pace.lasts, breath: [pace.breath, pace.breath] }, rng, {
    send: pods ? (_lot, w) => sendPod(w) : send, told(w) { if (!pods || tells(w)) emit({ type: 'waveNext', n: w + 1, from: null, ...(pods && { pods: true }) }); },
  });
  const big = both ? both.destroyer ?? null : destroyer ? { at: 'due' } : null, bigRng = rng.fork('their destroyer');
  let bigShip = null, bigIn = 0;
  /** Whether their destroyer, which you left up here, is still to stand here again: the field was full as you came. */
  const bigLeft = () => bigShip === null && big?.at === 'here';
  /** …and it does as soon as there is room. */
  function bigAgain(dt) {
    if (over || !bigLeft() || (bigIn -= dt) > 0) return;
    bigIn = BIG_TRIES;
    raiders.bringBig();
  }
  /** Their destroyer comes in high over the base, far out their way, or stands as you left it. */
  const bigComes = {
    due: () => bigShip === null && big.at !== 'gone' && clock >= BIG.after[size],
    bring() {
      const at = way.clone().multiplyScalar(bigRng.range(...BIG.far)).addScaledVector(OUT, bigRng.range(...BIG.high)).addScaledVector(across, bigRng.range(-BIG.aside, BIG.aside));
      return world.destroyer(at, big.at === 'here' ? big : null);
    },
    joins(ship) {
      bigShip = ship;
      if (big.at === 'here') destroyerAgain(ship, big);
    },
  };
  const raiders = createRaiders({ sim, rng: rng.fork('raiders'), mix, size, way, across, out: OUT, fly: world.fly, together, room, ups: both ? undefined : ups, dropships: () => landings.filter((k) => k.phase === 'crosses' && k.ship.alive), cruiser: () => (cruiser?.alive ? cruiser : null), ours: ships.up, big: big && bigComes, sat: () => (sat?.whole && sat.seared === 0 ? sat.body : null), borne: withShip ? () => cruiser?.pack.born ?? [] : undefined }), { fliers } = raiders;
  /** Whether any of the force is left or to come: a dropship with its load, or the cruiser. */
  const forceLeft = () => (pods ? podsLeft() > 0 || cruiserLeft() : !waves.spent) || comeDown.some((k) => k.phase === 'crosses' && k.ship.alive) || cruiserLeft() || (both !== null && ground.left() > 0);
  const up = () => (pods ? pods.up : landings.reduce((n, k) => n + k.ship.alive, 0));

  /** Those of theirs that fly, into `out`; of the Crescent's, whoever it has woken, or borne. */
  function flyingInto(out) {
    for (const e of fliers) if (e.alive) out.push(e);
    for (const k of landings) if (k.ship.alive) out.push(k.ship);
    if (!cruiser?.pack) return;
    for (const b of cruiser.pack.born) if (b.ship.alive) out.push(b.ship);
    for (const e of cruiser.raiders) if (e.alive) out.push(e);
  }
  const last = createLastFliers({ sim, emit, ships: flyingInto, waiting: () => (both?.raiders.length ?? 0) + Number(bigLeft()), leave: world.leave, unhand: world.unhand, state: both?.last, ground: both !== null });

  /** What the attack had up here as you came: the dropships on their way, the Beacon's ships. */
  function comeBack() {
    back = false;
    if (over) return;
    if (sent) { if (both.pods.ship.at === 'here') bringCruiser(); } else for (const d of both.drops) if (d.at === 'crosses') send(null, d.w, d);
    if (both.beacons.length > 0) ships.call(both.beacons.length, both.beacons);
    emit({ type: 'bothCrossed', to: 'space', names: pods ? POD_NAMES : NAVY_NAMES, vehicles: vehiclesDown(both), drops: both.drops.filter((d) => d.at === 'lands').length });
  }
  /** The raiders that fought you below come after you, and a dropship that has nothing left to land. */
  function followed(dt) {
    if (both.raiders.length === 0 || (follow -= dt) > 0) return;
    const ships = comeAfter(world, by, both.raiders.splice(0));
    raiders.join(ships.filter((e) => !e.lander));
    for (const ship of ships) if (ship.lander) {
      lots.push(ship);
      landings.push({ phase: 'free', out: true, ship, lost: 1, drop: null });
    }
  }
  /** The cruiser for the record: a shot of its on the way down is still to land. */
  function cruiserAsIs() {
    if (!cruiser) return { due: both.t + both.cruiser.due - clock };
    const shots = ABOVE.shots[size] + more;
    if (!cruiser.alive) return { gone: shots, more };
    const v = cruiser.volley, shell = v?.shells[0], flying = shell?.state === 'away', armed = errandGun(cruiser).alive, all = armed ? both.cruiser.gone + cruiser.shots + cruiser.spoilt : shots, gone = all - (flying ? 1 : 0); // (with no gun left it has no more shots)
    return {
      here: true, gone, more, armed, due: flying ? Math.max(0.05, shell.at + shell.travel - v.t) : cruiser.wait + shotFlies(both), every: waitOf(cruiser, errand.every), hull: cruiser.dmg.hull / cruiser.dmg.hullMax,
      parts: Object.fromEntries(cruiser.parts.map((p) => [p.of, p.alive ? p.dmg.hull / p.dmg.hullMax : 0])), told: both.cruiser.told + Math.max(0, gone - cairnFrom), // (those at your satellite show nobody a marker)
    };
  }
  /** Its ship is broken: when, for what is seen of it from below. */
  function noteBroken() { if (cruiser && !cruiser.alive && both.pods.ship.at === 'here') Object.assign(both.pods.ship, { at: 'broken', went: clock, hull: 0 }); }
  /** The Bloom's ship and its pods for the record (podsboth.js). */
  function podsAsAre() {
    noteBroken();
    const { drops, seats, wait, horn } = pods.kept(), { ship } = both.pods;
    return { drops, pods: { ...both.pods, ship: { ...ship, ...(cruiser?.alive && world.crescentKept(cruiser)), seats, wait, horn, seen: clock } } };
  }
  /** With its last pod gone it stays a while to be fought, and jumps out. */
  function shipStays(dt) {
    const { ship } = both.pods;
    if (!cruiser?.alive || pods.left > 0) return;
    if ((ship.idle += dt) < STAYS || cruiser.beam.phase !== null) return;
    Object.assign(ship, { at: 'gone', went: clock });
    world.crescentLeaves();
    emit({ type: 'crescentLeaves', pos: cruiser.flight.position.clone() });
  }
  /** The attack's record as it stands, to go on from below (baseboth.js). */
  function handBack() {
    ships.count();
    for (const { drop: d, ship, phase, gone, long } of landings) {
      if (d?.at !== 'crosses') continue;
      if (!ship.alive || phase !== 'crosses') d.at = 'gone';
      else Object.assign(d, asIs(ship), { gone: gone / long });
    }
    return structuredClone({
      ...both, legs: both.legs + 1, t: clock, broken: [...both.broken, ...broken], called, fell: over === 'fell' ? falling : null, waves: waves.state, beacons: ships.beacons,
      cruiser: { ...both.cruiser, ...(comes && !sent && cruiserAsIs()) }, ...(sent && podsAsAre()), raiders: [...both.raiders, ...[...fliers, ...landings.filter((k) => k.phase === 'free').map((k) => k.ship), ...(sent && cruiser ? [...cruiser.pack.born.map((b) => b.ship), ...cruiser.raiders] : [])].filter((e) => e.alive && !e.leaves && e !== bigShip).map(raiderKept)], ...(bigShip && { destroyer: bigShip.alive ? destroyerKept(bigShip) : { at: 'gone' } }), ships: ships.own.map((o, n) => (o.at === 'up' && !o.w ? both.ships[n] : shipKept(o))), sat: sat?.kept ?? both.sat, last: last.state,
    });
  }

  /** The Beacon, while it stands, brings its ships as the tower falls under half, once. */
  function beacon() {
    if (called || over || hitsLeft() >= (sat?.whole ? sat.as.beacon : BEACON_AT)) return;
    called = true;
    const n = BEACON_SHIPS[levelLeft(base, 'beacon', broken)];
    if (n > 0) ships.call(n);
  }

  return {
    base, size, landings: comeDown, fliers, ships, broken, by, inSpace: true, names: pods ? POD_NAMES : NAVY_NAMES,
    /** The Bloom's soldiers on the ground, by the pack (basefight.js): none up here, but its pods are drawn as there. */
    packs: pods ? [] : undefined, town, vehicles: [], solid: sat ? [sat.body] : [],
    /** The outposts' marks (see baseposts.js): none is gone for up here. */
    posts: { marks: [], burst() {} },
    brings: [...mix.map(([role]) => ({ role, host: host(role) })), { role: pods ? 'shellpod' : 'lander' }],
    /** Which cruiser is still to come, its design, for it to be made ready ahead; and the one that is here. */
    get cruiserDue() { return cruiserDue() ? (sent ? 'crescent' : CRUISER_OF[by]) : null; },
    get cruiser() { return cruiser; },
    /** In an attack fought in both places: see basefight.js. */
    before: both?.broken.length ?? 0,
    whereabouts: both && (() => ({ above: { drops: pods ? podsLeft() : waves.left + up(), cruiser: cruiserLeft() }, ground: { drops: both.drops.filter((d) => d.at === 'lands').length, vehicles: vehiclesDown(both) } })),
    handBack: both && handBack,
    /** As basefight.js's. */
    get flying() { return over ? 0 : last.up; },
    /** Whether leaving now would lose the tower. */
    get lostIfLeft() { return lostIfLeft(over, last.state.told, hitsLeft()); },
    /** Which way they come from. */
    way,
    dropsLeft: () => (pods ? podsLeft() : waves.left + up()),
    towerShare: hitsLeft,
    get wave() { return waves.wave; },
    get breath() { return waves.breath; },
    /** 'won', 'fell' as the tower goes, or null. */
    get over() { return over; },
    get down() { return over === 'fell' ? 1 - falling / FALLING : 0; },
    holds: (ship) => ship.ofBase,
    /** Your satellite over it (satellite.js), or null; and how it is drawn there, whole or broken: at the level it fights at. */
    sat, satShown: both?.sat ?? satFrom ?? base.sat ?? null,
    mark(ship) {
      ship.spottedAt = sim.time;
      sat?.hit(ship);
    },
    takes(ship, source) {
      if (source === sat?.body.id) return sat.takes(ship);
      sat?.helped(ship);
      return !ships.has(source) ? 1 : sim.difficulty.hull * (ship.role === 'shellpod' ? SHIP_ON_POD : ship.ofLanding ? SHIP_ON_DROPSHIP : ship === cruiser || ship.mount?.host === cruiser ? (sent ? SHIP_ON_CRESCENT : SHIP_ON_CRUISER) : SHIP_ON_RAIDER);
    },
    /** The share of what the attack pays for its force that destroying `ship` pays: a dropship's, or a part of the cruiser's that counts. */
    worth(ship) {
      if (comeDown.some((k) => k.ship === ship && !k.lost)) return each / all;
      return cruiser?.vital.includes(ship) ? due / cruiser.vital.length / all : 0;
    },
    fell(ship) { pods?.fell(ship); },
    /** Dropship `ship`'s deck is shot off it, and all it brought: it has nothing to land, and turns to fight. */
    spill(ship) {
      const k = landings.find((l) => l.ship === ship);
      if (k.phase !== 'crosses') return 0;
      Object.assign(k, { phase: 'free', out: true, lost: 1 });
      ship.landing = false;
      ship.flight.throttle = 1;
      ship.bound = way.clone().multiplyScalar(CLEAR).addScaledVector(OUT, CLEAR * 0.6);
      return 1 / all;
    },
    /** As basefight.js's: with it undecided the tower falls if under half its hull, and what is left of them breaks what it would alone, the cruiser as two dropships. */
    settle() {
      if (both) return settleBoth(handBack(), over, quiet);
      const now = broken.reduce(breakAt, base), duty = onDuty(base);
      if (over === 'fell' || lostIfLeft(over, last.state.told, hitsLeft())) return { by, fell: true, broken: broken.length, base: fall(now, by, duty) };
      if (over === 'won' || quiet) return { by, fell: false, broken: broken.length, base: now };
      const left = pods ? podsLeft() / total : (waves.left + comeDown.filter((k) => k.phase === 'crosses' && k.ship.alive).length + (cruiserLeft() ? due : 0)) / all; // (the Bloom's ship has no gun for Cairn: its pods are all the harm it does)
      const alone = Math.min(breaks(force * left, guardOf(now, duty)), breaks(force, guardOf(base)));
      const drawn = drawBroken(now, alone, createRng(seed).fork('base left'), duty, null), more = sat?.whole && cruiserLeft() ? satBreaks(now, drawn, { kind: 'space', size, seed }) : drawn;
      return { by, fell: false, broken: broken.length + more.length, base: more.reduce(breakAt, now) };
    },
    step(dt) {
      clock += dt;
      if (back) comeBack();
      bigAgain(dt);
      if (falling > 0 && (falling = Math.max(0, falling - dt)) === 0) emit({ type: 'baseFell', by });
      sat?.step(dt, over !== null, over === 'won');
      ships.step(dt, over !== null, !quiet && !forceLeft());
      telling(over !== null);
      if (quiet) return;
      beacon();
      raiders.step(dt);
      pods?.step(dt);
      for (const k of landings) if (k.ship.alive) cross(k, dt);
      if (over) return;
      if (cruiserDue() && clock >= CRUISER.at) {
        bringCruiser();
        if (both && !sent && !cruiser) both.cruiser.due += dt; // (kept away, it fires none of its shots meanwhile: they are all still to come once it is here)
      }
      if (both) {
        if (both.tower <= 1e-9) return void fallen(); // (before a rig mends what its last shot took)
        followed(dt);
        ground.step(dt);
        if (both.tower <= 1e-9) return void fallen(); // (or the last squad of the attack, that took the last of it, would leave it won)
      }
      if (both && sent) {
        noteBroken();
        shipStays(dt);
      }
      waves.step(dt, both ? BY_CLOCK : pods ? up() + pods.owed : up(), () => true);
      const more = forceLeft();
      if (!more) { // (nobody new comes: who is left is the last, and of a raid you left below no raid is left: they come after you)
        if (both?.raid.length) {
          both.raiders.push(...both.raid.splice(0));
          follow = FOLLOWS;
        }
        if (last.step(dt)) over = 'won';
        return;
      }
      // (over Cairn alone the Bloom's come with its pods: with the last of those settled none come after, and who has a gun and nothing else is not kept from its ship for good)
      if ((!pods || both || podsLeft() > 0) && !both?.raiders.length && (!both || up() > 0 || cruiser?.alive)) raiders.next(dt); // (nor, in one fought below too, while there is nothing up here for them to fly with)
    },
  };
}
