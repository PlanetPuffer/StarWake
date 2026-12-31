// The base's own ships over it (the home-planet design's §2): the Beacon's, that come once an attack by themselves, and those
// bought, that stand by the strip and in the Hangar's halls beside it. Eight of these fly at once: they roll down the strip and lift off it one after another as the
// attack begins, the rest go up in turn as others fall or come home, and one badly hurt lands on it to be mended. They fly
// among the ships of your side (`sim.wing`), so whatever meets one of those meets them, but marked `ofBase`, on a roster of
// their own: they take no place of your wing, answer none of your calls, and what they destroy pays nothing, as with the
// base's guns. The outposts' own are on it too: they rise from their pads and keep by their outpost.
// How they fly is a wingman's (wing.js wingControls); whom they go for is baseThink here.
import { Quaternion, Vector3 } from 'three';
import { HOME_LINE, berthOf, glideIn, onWay, runsClear, wayIn, wayOut } from '../gen/baseberths.js';
import { HALLS, LANDINGS, LEVEL, OUTPOSTS, POST_FLOOR, POST_PADS, onPost } from '../gen/baseplan.js';
import { MEDICAL, berthsOf, levelLeft, onDuty, postLeft } from './base.js';
import { REPAIR_TIME, RETREAT_AT } from './capitalraid.js';
import { errandGun } from './cruiserwave.js';
import { SHIPS } from './progress.js';
import { CROWD, WING_GUN, fair, nearestFoe } from './wing.js';
import { hypot2 } from './hypot.js';

/** What a shot of theirs does, of a wingman's: the one number for all the base's ships, a flier takes it whole (in space each kind takes it so many times over: basespace.js). */
export const BASE_SHIP_FIRE = 0.15;
/**
 * What of that a dropship or a vehicle of the attack takes, whether you shoot at it too or not: they are there for what flies, and to a dropship they
 * are what draws its fire (see PRESS_SHY). The base's guns lay on what
 * you have hit (baseguns.js SPOTTED_FIRE); eight ships doing so as well would leave you little of the force.
 */
export const SHIP_ON_FORCE = 0.01;
/** How much hull those bought have, of a wingman's of their kind (the Beacon's have all of it): the attack wears them down, so that they come home to be mended, and those that wait have their turn. */
export const BASE_SHIP_HULL = 0.45;
/**
 * To a dropship that has come for the tower one of those bought counts as this many times as far off as it is: it came for the tower, and eight ships
 * about it would keep its domes off that for good. Those the Beacon brings, as the tower falls, do draw them.
 */
export const PRESS_SHY = 1.33;
/** Every third of them never goes for a foe further than this from the tower. */
export const KEEPS = 500;
/**
 * An outpost's ships: what each of its levels has, `[ship, at what level]`, each on its pad; how many of all four outposts' fly at once; and how far from its outpost
 * one still goes for a foe: the air round its own hill, never that over a landing ground or the town.
 */
export const POST_SHIPS = Object.freeze([[], [], [], [['interceptor', 1]], [['interceptor', 2], ['gunship', 2]]]), POST_UP = 4, POST_KEEPS = 450;
/** One rises off its pad: s its engines run first, then till it is so high over it, then till it is under way, so far out, so much higher and so fast. */
const RISES = Object.freeze({ runs: 1, up: 3, high: 14, away: 5.4, out: 58, over: 32, speed: 46 });
/** With nobody there it circles its outpost so far out and so high over its ground. */
const POST_BEAT = Object.freeze({ out: [110, 230], high: [55, 130] });
/** How many of those bought fly at once. */
export const UP_MOST = 8;
/**
 * With nobody to fight each pair of them has a beat of its own over the base, a new place on it once there: this far out from the tower and high, the
 * second of a pair behind and beside the first.
 */
const BEAT = Object.freeze({ out: [150, 390], high: [LEVEL + 90, LEVEL + 210], there: 70 }), BESIDE = Object.freeze([26, 5, 24]);
/** Where the Beacon's come in: this far out from the tower and high, this far round it from you (radians) and apart. */
const COME = Object.freeze({ out: 300, high: LEVEL + 230, off: 0.5, apart: 38 });
/** What the Beacon brings, in turn. */
const FLOWN = Object.freeze(['interceptor', 'gunship', 'wayfarer', 'nightjar']);
/** By a ship's level (I, II, III): how tough, and how much its fire does; and what it is seen to carry. */
const TOUGH = Object.freeze([1, 1.25, 1.5]), FIRE = Object.freeze([1, 1.15, 1.3]);
const item = (id) => ({ id, level: 1 });
const GEAR = Object.freeze([
  null,
  { primary: item('pulse'), secondarySlots: 1, secondaries: [item('seeker')], shield: item('standard'), moduleSlots: 0, modules: [] },
  { primary: item('scatter'), secondarySlots: 2, secondaries: [item('seeker'), item('swarm')], shield: item('bulwark'), moduleSlots: 1, modules: [item('flares')] },
]);
/** What the base's ship of number `look` (its own for good, see base.js), at `level`, is drawn from, standing or flying: `{ look, loadout }`. */
export const drawnAs = (look, level) => ({ look: 7001 + 13 * look, loadout: GEAR[level - 1] });
const gunOf = (level = 1) => ({ rate: WING_GUN.rate, damage: WING_GUN.damage * BASE_SHIP_FIRE * FIRE[level - 1] });
/** The ships of `base` on `duty`, in the order of its line: `{ i (its place there, its key in the save), n (its place on duty), id, level, look }`. */
export const onLine = (base, duty = onDuty(base)) => duty.map((key, n) => {
  const i = Number(key.slice(4)), { ship: id, level, look } = base.ships[i];
  return { i, n, id, level, look };
});
/** What the world makes one of them from; and the `i`th the Beacon brings. */
export const ownSpec = ({ id, level, look }) => ({ ship: id, ...drawnAs(look, level), callsign: '', temper: TEMPER, gun: gunOf(level), tough: BASE_SHIP_HULL * SHIPS[id].hull * TOUGH[level - 1], ofBase: true });
export const beaconSpec = (i, rng) => ({ ship: FLOWN[i % FLOWN.length], look: rng.int(0, 0xffffffff), callsign: '', temper: TEMPER, gun: gunOf(), ofBase: true });
/** The shares of its hull and shield that a ship has. */
export const sharesOf = ({ dmg }) => ({ hull: dmg.hull / dmg.hullMax, shield: dmg.shieldMax > 0 ? dmg.shield / dmg.shieldMax : 0 });
/** Base ship `w`, made anew, with the shares of its hull and shield it was left with, and flying. */
export function asKept(w, hull, shield) {
  w.dmg.hull = w.dmg.hullMax * hull;
  w.dmg.shield = w.dmg.shieldMax * shield;
  w.flight.velocity.set(0, 0, -w.params.maxSpeed).applyQuaternion(w.flight.quaternion);
  return w;
}
const TEMPER = Object.freeze({ spot: 'above', roam: Infinity, repick: 0, linger: 0 });
const POST_BEATS = 40, PAD_HIGH = 0.7; // the beat of the first of the outposts' ships, a pair's own for each outpost; and how high a pad stands over its outpost's ground
/** The place in `stands` of the ship on pad `n` of the outpost on `side`, past any in the line of those bought; and that ship's own look. */
export const padOf = (side, n) => 100 + 2 * OUTPOSTS.findIndex(({ id }) => id === side) + n, padLook = (i) => 800 + i;
/** Pad `n` of outpost `o` (OUTPOSTS), and the way the nose of the ship on it points, off the hill. */
export function padPlace(o, n) {
  const [x, z] = onPost(o, ...POST_PADS[n].at), { out } = POST_PADS[n];
  return { x, y: o.top + POST_FLOOR + PAD_HIGH, z, yaw: Math.atan2(Math.cos(o.yaw) * out, -Math.sin(o.yaw) * out) };
}
const BETWEEN = 1.2;            // s at least between two that set out
const TURNS_IN = 60, OVER_IT = 34; // how near a ship coming home is to the places of HOME_LINE as it goes on from them
const TURN = 3;                 // rad/s at most, on its way
const SETTLES = 0.8;            // s it is given to come level on its gear at its berth
const LEVELLED = Object.freeze({ bank: 0, nod: 0, sway: 0 });
const LEANS = 0.0045, NODS = 0.08, SPRING = 60, DAMPS = 8; // how far it leans on its gear, radians for each unit/s² across or along, at most so far along; and how that is sprung
const WELDS = 0.6;              // s between two sprays of sparks off one that is mended at its berth
const CLEARS = 4;               // s after one is down on the strip for its run that it is off it
/** What it makes for home by, as an ally does for a capital's bay (wing.js dockControls): a home that stands still. */
export const STRIP_HOST = Object.freeze({ id: -1, flight: Object.freeze({ velocity: Object.freeze(new Vector3()) }) });

/**
 * In space, how many times as far off as it is each of these counts for one that goes for it first (`firstFor`, 'cruiser' or 'dropship'): a part of their cruiser, the gun it fires on the base, a dropship on its way. `bare` counts for every one that guards: a
 * part of the great ship that has let its last pod go while others are still on their way (crescent.js `laden`). It has no gun for the base, and those pods are all that can still fell the tower. Without it 7.5 of the 10.6 up went for the empty ship, out on its ring
 * for the rest of the fight, and the base alone lost every siege (see the cruisers' spec, Build 6).
 */
export const FIRST_FOR = Object.freeze({ cruiser: 0.3, gun: 0.15, dropship: 0.3, bare: 3.5 });
/**
 * Who goes with you and who guards the base: the first two in the line of those that fly (fewer with under four up: withYouOf) are `withYou`, on either side of you, and go for a foe only within `reach` of you; the rest guard: they go for one only within
 * `r` of the place they guard (`guards`: `{ at, r }`), wherever you are. One in three of those (`firstFor` 'dropship') never leaves it; the others ('cruiser') go out to a cruiser that fires on the base too. Any roster of the base's ships may ask for it with
 * createDuties, over the ground too, but for whom to go for first (no `guards`), and there only with a cruiser over it (basefight.js `above`): the rest go for the nearest foe anywhere, one in three of them keeping by the tower (`keeps`).
 */
export const WITH_YOU = Object.freeze({ ships: 2, reach: 480, off: 36, again: 5 });
const STAY = 3; // one in so many of those on guard
const SIDES = Object.freeze(['left', 'right']);
/** How many of `n` ships that fly go with you: never more than stay on guard. */
export const withYouOf = (n) => Math.min(WITH_YOU.ships, Math.floor(n / 2));
/** `w` flies on `side` of you from now on. */
export function goesWith(w, side) {
  Object.assign(w, { withYou: side, guards: null, firstFor: null, post: null });
  Object.assign(w.mind, { spot: side, range: WITH_YOU.off, foe: null, pass: 0 });
}
/**
 * Shares the duties out for one roster: `(ships, guards, dt)`, every `dt` s, over those of its ships that may have one, first in line first. Whoever is with you stays so, and one that is gone from the list is followed by the first that is not.
 * With fewer up than that many may go with (withYouOf), whoever is with you beyond it goes on guard at once, the last in line first; with more up again another comes only once there have been enough for WITH_YOU.again s together, so that
 * one that goes home to be mended as the next comes up sends nobody to and fro. `all`: two go with you whoever else is up: the rest guard elsewhere (baseboth.js).
 */
export function createDuties(all = false) {
  let most = null, enough = 0; // how many go with you now (null: nobody has flown yet, and the first go at once), and for how long there have been enough up for more
  return function shareDuties(ships, guards, dt) {
    const may = all ? Math.min(WITH_YOU.ships, ships.length) : withYouOf(ships.length);
    enough = may > most ? enough + dt : 0;
    if (may < most || enough >= WITH_YOU.again || (most === null && ships.length > 0)) { most = may; enough = 0; }
    let mine = 0;
    for (const w of ships) if (w.withYou && ++mine > most) Object.assign(w, { withYou: null, post: null }).mind.foe = null;
    for (const side of SIDES) {
      if (mine >= most) break;
      if (ships.some((w) => w.withYou === side)) continue;
      const w = ships.find((o) => !o.withYou);
      goesWith(w, side);
      mine++;
    }
    let stay = 0, rest = 0;
    for (const w of ships) {
      if (w.withYou) continue;
      rest++;
      w.guards = guards;
      if (!guards) continue; // (over the ground nobody goes for anything first)
      w.firstFor ??= 'cruiser';
      if (w.firstFor === 'dropship') stay++;
    }
    stay -= Math.ceil(rest / STAY); // (whoever changes first is first in line, so that the others keep to what they are at)
    for (const w of ships) {
      if (stay === 0 || !guards) break;
      if (w.withYou || w.firstFor !== (stay < 0 ? 'cruiser' : 'dropship')) continue;
      w.firstFor = stay < 0 ? 'dropship' : 'cruiser';
      stay -= Math.sign(stay);
    }
  };
}
/** Whether `e` is part of the great ship that came for the base: a navy's cruiser on its errand, or the Crescent with its pods. */
const ofCruiser = (e) => Boolean(e.mount?.host.errand || e.mount?.host.laden);
/** Whether duty keeps base ship `w` from going for `e`. */
function offDuty(w, e, sim) {
  const p = e.flight.position;
  if (w.withYou) return p.distanceTo(sim.player.flight.position) > WITH_YOU.reach;
  return Boolean(w.guards) && p.distanceTo(w.guards.at) > w.guards.r && !(w.firstFor === 'cruiser' && ofCruiser(e));
}
function pull(w, e) {
  if (e.mount?.host.laden?.bare && !w.withYou) return FIRST_FOR.bare;
  if (w.firstFor === 'cruiser' && ofCruiser(e)) return e === errandGun(e.mount.host) ? FIRST_FOR.gun : FIRST_FOR.cruiser;
  return w.firstFor === 'dropship' && e.landing ? FIRST_FOR.dropship : 1;
}
/** How far `e` counts as for base ship `w`: as it is, farther with another of the base's on it; Infinity where `w` may not go for it, or it does not count as within `most`. */
function far(w, e, sim, most = Infinity) {
  if (e.friendly) return Infinity; // (first, though `fair` asks it too: two in three over your base are its own guns)
  const as = e.flight.position.distanceTo(w.flight.position) * pull(w, e); // (weighed before `most` is: that is what another weighed)
  if (as >= most || !fair(e) || e.arrival > 0 || (w.keeps && !w.withYou && hypot2(e.flight.position.x - w.keeps.about.x, e.flight.position.z - w.keeps.about.z) > w.keeps.within) || offDuty(w, e, sim)) return Infinity;
  return sim.wing.some((o) => o !== w && o.ofBase && o.alive && o.mind.foe === e) ? as * CROWD : as;
}

/** The mind of base ship `w`, every step: the nearest enemy that flies, a dropship on the ground too, anywhere in the fight (or, for one that `keeps` by a place, `{ about, within }`, no further than that from it on the map; or whoever its duty lets it, see shareDuties); with none, round the town, its outpost or the place it guards, or beside you. */
export function baseThink(w, sim) {
  const m = w.mind;
  const foe = nearestFoe(m.foe, sim.enemies, w, far, sim);
  if (foe !== m.foe) m.pass = 0;
  m.foe = foe;
  m.doing = foe ? 'hunt' : 'escort';
  w.rally = null;
  if (foe || w.withYou) return; // (with you: on its side of your ship, see wing.js spotPoint)
  const lead = w.beat % 2 ? sim.wing.find((o) => o.ofBase && o.alive && !o.taxi && !o.dock && !o.withYou && o.beat === w.beat - 1) : null;
  w.post ??= new Vector3();
  if (lead) w.rally = w.post.set(BESIDE[0], BESIDE[1], BESIDE[2]).applyQuaternion(lead.flight.quaternion).add(lead.flight.position);
  else {
    if (!w.beats || w.post.distanceTo(w.flight.position) < BEAT.there) {
      const n = w.beats = (w.beats ?? 0) + 1, some = (k) => { const v = Math.sin(w.beat * 12.99 + n * 78.23 + k * 37.7) * 43758.5453; return v - Math.floor(v); };
      if (w.home?.next) w.home.next(w, n, some, w.post);
      else {
        const x = w.home ? w.home.x : 0, z = w.home ? w.home.z : 0, beat = w.home ? w.home.beat : BEAT; // (the town, unless it has a home of its own)
        const p = w.flight.position, a = Math.atan2(p.z - z, p.x - x) + (w.beat % 4 < 2 ? 1 : -1) * (0.7 + 1.5 * some(1)), out = beat.out[0] + (beat.out[1] - beat.out[0]) * some(2);
        w.post.set(x + Math.cos(a) * out, beat.high[0] + (beat.high[1] - beat.high[0]) * some(3), z + Math.sin(a) * out);
      }
    }
    w.rally = w.post;
  }
}

/**
 * The roster of the base's ships in a fight over it: those of `base` on duty, in the order of its line, and the Beacon's. `broken`: what has broken in the fight,
 * by its key in the save; one lost for good is added. `world`: `{ sim, emit, ship(spec, at, to, launched) (one of them made at `at`, its nose to
 * `to`: warping in, or `launched`, standing there) }`. `withYou`: the first two of those that fly keep by you (see createDuties), and the rest hold the ground as ever.
 * `duty`: the keys of those on duty as the attack began, `from` how each was left (baseboth.js shipKept) and `posted` how the outposts' were (`posted` here), for an attack you come back to.
 * `sat()`: your satellite as the ground has it (satellite.js), or null: while it is whole so many are up as you first arrive, and the Medical bay is quicker; one that lay in a berth of its as you came down comes after you once it is mended, or as it is when that breaks.
 */
export function createBaseShips({ sim, emit, ship }, { rng, base, broken, withYou = false, duty = undefined, from = null, posted = null, sat = () => null }) {
  const share = withYou ? createDuties() : null, free = [];
  const ships = [], ids = new Set(), _in = new Vector3(), _at = new Vector3(), _to = new Vector3(), _q = new Quaternion(), _turn = new Quaternion(), AHEAD = new Vector3(0, 0, -1);
  // One of the base's own: `at` 'stands', 'sent' (on its way to the air), 'up', 'home' (making for the strip), 'in' (down on it, to its berth),
  // 'mends', 'berth' (in one of the satellite's, over it), 'bay' (shot down, a new hull coming) or 'gone'; `left` seconds of a mend or a wait; `again`: the Medical bay has sent it up once.
  // `i`: its place in the line, its key in the save; `n`: its place on duty, whose berth it has.
  const own = onLine(base, duty).map((o) => {
    const { n } = o;
    return { ...o, at: 'stands', left: 0, again: false, w: null, way: null, t: 0, set: 0, berth: berthOf(n), out: wayOut(n) };
  });
  const turn = [...own];        // those that stand whole, whoever goes next first
  const stands = base.ships.map(() => false); // what is seen at its berth, by its place in the line: all that have one, at first
  for (const { i } of berthsOf(base)) stands[i] = true;
  if (from) for (const [n, { i, at, left, again, slot = null, hull, shield }] of from.entries()) { // (those up are made with the first step)
    Object.assign(own[n], { at, left, again, slot, kept: at === 'berth' ? { hull, shield } : null });
    stands[i] = at !== 'up' && at !== 'berth' && at !== 'bay' && at !== 'gone';
    if (at !== 'stands') turn.splice(turn.indexOf(own[n]), 1);
  }
  let changed = 0, strip = null, last = null, now = 0, landed = false; // who comes down on the strip, and has it to itself; who set out last; s; whether the strip's last use was a landing
  const seen = (o, yes) => { stands[o.i] = yes; changed++; };
  const bay = () => levelLeft(base, 'medical', broken);

  /** `w` one of the base's from now on, the `n`th there has been. */
  function enrol(w, n) {
    w.keeps = n % 3 === 2 ? { about: new Vector3(), within: KEEPS } : null;
    w.beat = n;
    ids.add(w.id);
    ships.push(w);
    return w;
  }
  /** `o` sets out: from its berth to the strip, down it and off. */
  function send(o) {
    const { berth: { at, yaw } } = o;
    _at.set(...at);
    _to.set(Math.sin(yaw), 0, Math.cos(yaw)).add(_at);
    o.w = enrol(ship(ownSpec(o), _at, _to, true), o.n);
    o.w.pressShy = PRESS_SHY;
    Object.assign(o, { at: 'sent', t: 0, set: now, way: o.out, yaw, flat: 0, ...LEVELLED });
    last = o;
    landed = false;
    o.w.taxi = o;
    seen(o, false);
  }
  /** Down on the strip, `o` goes back to its berth. */
  function land(o) {
    const { position, velocity, quaternion } = o.w.flight, f = _to.copy(AHEAD).applyQuaternion(quaternion);
    const down = glideIn(position, velocity, Math.atan2(f.x, f.z)), rest = wayIn(o.n), from = down[1].t;
    o.way = { keys: [down[0], ...rest.keys.map((k) => ({ ...k, t: k.t + from }))], down: from, clear: from + rest.clear };
    Object.assign(o, { at: 'in', t: 0, yaw: down[0].yaw, flat: Math.hypot(velocity.x, velocity.z), ...LEVELLED });
    o.w.dock = null;
    o.w.taxi = o;
    strip = o;
  }
 /** The outposts' ships, in the order they go up: `n`, the pad; `at` as for the base's own, 'stands', 'sent', 'up' or 'gone'. */
  const theirs = (posted ?? OUTPOSTS.flatMap((o, i) => POST_SHIPS[postLeft(base, o.id)].map(([ship, level], n) => ({ i, n, ship, level, at: 'stands' })))).map((kept) => ({ ...kept, o: OUTPOSTS[kept.i], w: null, way: null, t: 0 }));
  for (const { o, n, at } of theirs) stands[padOf(o.id, n)] = at === 'stands';
  let looked = posted ? -1 : 0; // …how much had broken as their pads were last looked at
  let line = null; // …those that wait for their turn, once the first dropship has set out
  /** The ship of `o`, one of theirs, at `at`, its nose to `to`: from now on it keeps by its hill. */
  function postShip(o, at, to) {
    const { o: { id, x, z, top }, i, n } = o, { look, loadout } = drawnAs(padLook(padOf(id, n)), o.level);
    o.w = enrol(ship({ ship: o.ship, look, loadout, callsign: '', temper: TEMPER, gun: gunOf(o.level), tough: BASE_SHIP_HULL * SHIPS[o.ship].hull * TOUGH[o.level - 1], ofBase: true }, at, to, true), POST_BEATS + 2 * i + n);
    return Object.assign(o.w, { pressShy: PRESS_SHY, keeps: { about: new Vector3(x, 0, z), within: POST_KEEPS }, home: { x, z, beat: { out: POST_BEAT.out, high: POST_BEAT.high.map((h) => top + h) } } });
  }
  /** What sets out from its pad: straight up, then along its outpost's strip and off the hill. */
  function rise(o) {
    const { o: { id }, n } = o, place = padPlace(o.o, n), { yaw: nose } = place, way = new Vector3(Math.sin(nose), 0, Math.cos(nose));
    const at = new Vector3(place.x, place.y, place.z), { runs, up, high, away, out: far, over, speed } = RISES, key = (t, h, along, vy, v) => ({ t, p: way.clone().multiplyScalar(along).add(at).setY(at.y + h), v: way.clone().multiplyScalar(v).setY(vy), yaw: nose });
    postShip(o, at, way.clone().add(at)).taxi = o;
    Object.assign(o, { at: 'sent', t: 0, yaw: nose, flat: 0, ...LEVELLED, way: { keys: [key(0, 0, 0, 0, 0), key(runs, 0, 0, 0, 0), key(up, high, 0, 5, 0), key(away, over, far, 8, speed)], lifts: runs, down: up } });
    stands[padOf(id, n)] = false;
    changed++;
    emit({ type: 'postLift', side: id, pos: at });
  }
  /** The outposts' ships: the first dropship on its way, they rise, one from each, the nearest to where that lands first, then the second ones, till POST_UP fly; as one falls the next goes up. */
  function stepTheirs(ground, over) {
    if (theirs.length === 0) return;
    const hit = broken.length !== looked;
    let up = 0;
    looked = broken.length;
    for (const o of theirs) {
      if (o.w && !o.w.alive) Object.assign(o, { at: 'gone', w: null });
      if (hit && o.at === 'stands' && o.n >= POST_SHIPS[postLeft(base, o.o.id, broken)].length) { // burnt on its pad, with its level
        o.at = 'gone';
        stands[padOf(o.o.id, o.n)] = false;
        changed++;
      }
      if (o.w) up++;
    }
    if (!line && ground) {
      const { x, z } = LANDINGS.find(({ id }) => id === ground), off = ({ o }) => Math.hypot(o.x - x, o.z - z);
      line = theirs.toSorted((a, b) => a.n - b.n || off(a) - off(b));
    }
    if (over || !line) return;
    while (up < POST_UP && line.length > 0) {
      const o = line.shift();
      if (o.at !== 'stands') continue;
      rise(o);
      up++;
    }
  }
  /** `o` stands at its berth again, to be mended. */
  function park(o) {
    const { w } = o;
    Object.assign(o, { at: 'mends', left: REPAIR_TIME, w: null });
    w.alive = false;
    w.taxi = null;
    emit({ type: 'despawn', id: w.id });
    seen(o, true);
  }
  function ready(o) {
    o.at = 'stands';
    turn.push(o);
  }
  /** `o` was shot down: a new hull from the Medical bay in a while, once, else it is broken. */
  function lose(o) {
    if (strip === o) strip = null;
    o.w = null;
    if (!o.again && bay() > 0) Object.assign(o, { at: 'bay', again: true, left: MEDICAL[bay()] * (sat()?.whole ? sat().as.bay : 1) });
    else {
      o.at = 'gone';
      broken.push(`ship${o.i}`);
    }
  }
  /** Those shot down since the last step are told of. */
  function count() { for (const o of own) if (o.w && !o.w.alive) lose(o); }
  let back = from !== null, greeted = false;
  /** `o` is up over the base, one place of eight round it, flying on: its ship. */
  function aloft(o, n) {
    const a = (n * 2 * Math.PI) / UP_MOST;
    _at.set(Math.cos(a) * BEAT.out[1], BEAT.high[1], Math.sin(a) * BEAT.out[1]);
    o.w = enrol(ship(ownSpec(o), _at, _to.set(-Math.sin(a), 0, Math.cos(a)).add(_at), true), o.n);
    o.w.pressShy = PRESS_SHY;
    return o.w;
  }
  /** Your satellite saw them come: as you first arrive so many are up already, those that came down with you among them. */
  function met() {
    greeted = true;
    if (!sat()?.whole || sat().met) return;
    let up = 0, more = 0;
    for (const o of own) if (flies(o)) up++;
    for (; up < sat().as.fly && turn.length > 0; up++, more++) {
      const o = turn.shift();
      aloft(o, o.n);
      o.at = 'up';
      seen(o, false);
    }
    if (more > 0 && sat().first) emit({ type: 'yourSat', what: 'saw', count: more, pos: sat().place.clone() });
  }
  /** `o` lies in its berth up there, `dt` more, as in space (baseshipsup.js lead); mended, or as it is with the satellite broken or seared, it comes down to the fight. */
  function lies(o, dt) {
    const { kept } = o, gone = Math.min(dt, o.left), works = sat()?.whole && !(sat().seared > 0);
    if (works) kept.hull += ((1 - kept.hull) * gone) / o.left;
    if (works && (o.left -= dt) > 1e-6) return;
    asKept(aloft(o, o.n), works ? 1 : kept.hull, works ? 1 : kept.shield);
    Object.assign(o, { at: 'up', kept: null, slot: null });
  }
  /** Those that were up as you left: the two that fly with you at your side, the others round the tower. */
  function comeBack() {
    back = false;
    own.forEach((o, n) => {
      if (o.at !== 'up') return;
      const { hull, shield, withYou: side } = from[n], f = sim.player.flight;
      if (!side) return void asKept(aloft(o, n), hull, shield);
      _at.set((side === 'left' ? -1 : 1) * WITH_YOU.off, 4, 20).applyQuaternion(f.quaternion).add(f.position);
      o.w = asKept(enrol(ship(ownSpec(o), _at, _to.copy(AHEAD).applyQuaternion(f.quaternion).add(_at), true), o.n), hull, shield);
      o.w.pressShy = PRESS_SHY;
      goesWith(o.w, side);
    });
    for (const o of theirs) if (o.at === 'up') {
      const { x, z, top } = o.o, a = o.n * Math.PI;
      _at.set(x + Math.cos(a) * POST_BEAT.out[0], top + POST_BEAT.high[1], z + Math.sin(a) * POST_BEAT.out[0]);
      asKept(postShip(o, _at, _to.set(-Math.sin(a), 0, Math.cos(a)).add(_at)), o.hull, o.shield);
    }
  }
  const flies = (o) => o.at === 'sent' || o.at === 'up' || o.at === 'home' || o.at === 'in' || o.at === 'berth'; // (one in a berth keeps its place among them)

  /** What each of them does next. */
  function stepOwn(dt, over) {
    let up = 0, waits = false; // …whether one that comes home waits for the strip: they and those that set out take turns on it
    now += dt;
    for (const o of own) if (flies(o)) up++;
    const goes = !over && turn.length > 0 && up < UP_MOST, down = last === null ? -Infinity : last.set + last.out.down, busy = now < down + CLEARS; // …and whether one that set out has it, or soon will
    for (const o of own) {
      if (o.w && !o.w.alive) lose(o);
      if (o.at === 'bay' && bay() === 0) lose(o);
      if (o.at === 'berth') lies(o, dt);
      if (o.at === 'mends' && Math.floor(o.left / WELDS) !== Math.floor((o.left - dt) / WELDS)) emit({ type: 'weld', pos: new Vector3(rng.range(-3, 3), rng.range(0.5, 1.8), rng.range(-3, 3)).add(_at.set(...o.berth.at)) });
      if ((o.at === 'mends' || o.at === 'bay') && (o.left -= dt) <= 0) {
        if (o.at === 'bay') seen(o, true);
        ready(o);
      }
      const { w } = o;
      if (o.at === 'up' && !w.taxi && w.dmg.hull <= RETREAT_AT * w.dmg.hullMax && !over) {
        o.at = 'home';
        w.dock = { cap: STRIP_HOST, bay: -1, phase: 'approach', leg: 0, point: new Vector3(...HOME_LINE.round[0]) }; // (round what is ahead all the way: see wing.js dockControls)
        Object.assign(w.mind, { foe: null, doing: 'escort', think: 0 });
      }
      if (o.at !== 'home') continue;
      const d = w.dock, off = d.point.distanceTo(w.flight.position);
      const { round, glide } = HOME_LINE;
      if (d.leg === 1) waits = true;
      if (d.leg > round.length - 1) {
        if (off < OVER_IT) land(o);
      } else if (off < TURNS_IN && (d.leg !== 1 || (strip === null && !busy && !(landed && goes)))) { // (where it waits for the strip)
        if (d.leg === 1) [strip, landed] = [o, true];
        d.leg++;
        d.point.set(...round[d.leg] ?? glide);
      }
    }
    if (over || (waits && !landed) || strip !== null || up >= UP_MOST || turn.length === 0) return;
    const [o] = turn;
    if (last && (now < last.set + BETWEEN || now + o.out.down < last.set + last.out.down + runsClear(last.out, o.out))) return;
    send(turn.shift());
  }

  return {
    /** Those that fly. */
    ships,
    /** Those of the base's own, and what each is at. */
    own, count,
    /** The outposts' ships, plain, for one who comes back to them: `at` 'stands', 'up' (with the shares of its hull and shield it has) or 'gone'. */
    get posted() { return theirs.map(({ i, n, ship: kind, level, at, w, hull, shield }) => ({ i, n, ship: kind, level, at: !w ? at : w.alive ? 'up' : 'gone', ...(w?.alive ? sharesOf(w) : !w && at === 'up' && { hull, shield }) })); },
    /** Whether ship `id` is, or was, one of them. */
    has: (id) => ids.has(id),
    /** What stands at its berth now, by its place in the line, or on its pad (padOf); `changed` counts up whenever that does. */
    stands,
    get changed() { return changed; },
    /** `kept`: as they were left, of those that were called already. */
    call(n, kept = null) {
      const p = sim.player.flight.position, a = Math.atan2(p.z, p.x) + (rng.chance(0.5) ? COME.off : -COME.off), way = new Vector3(-Math.sin(a), 0, Math.cos(a));
      _in.set(0, COME.high, 0);
      for (let i = 0; i < n; i++) {
        const at = new Vector3(Math.cos(a) * COME.out, COME.high, Math.sin(a) * COME.out).addScaledVector(way, (i - (n - 1) / 2) * COME.apart);
        const w = enrol(ship(beaconSpec(i, rng), at, _in), 16 + i);
        if (kept) asKept(w, kept[i].hull, kept[i].shield);
      }
      if (!kept) emit({ type: 'baseShips', count: n });
    },
    /** `w`, one on its way between its berth and the air (`w.taxi`), `dt` further along it. */
    lead(w, dt) {
      const o = w.taxi, { flight: f } = w;
      o.t += dt;
      const yaw = onWay(o.way.keys, o.t, f.position, f.velocity), flat = Math.hypot(f.velocity.x, f.velocity.z), rolls = o.at === 'in' ? o.t > o.way.down : o.t < o.way.lifts;
      const round = Math.atan2(Math.sin(yaw - o.yaw), Math.cos(yaw - o.yaw)) / dt, gathers = (flat - o.flat) / dt;
      o.yaw = yaw;
      o.flat = flat;
      o.bank += (Math.min(0.5, Math.max(-0.5, rolls ? -round * flat * LEANS : round * Math.min(1, flat / 40) * 0.5)) - o.bank) * Math.min(1, dt * 4);
      const nods = rolls ? Math.min(NODS, Math.max(-NODS, gathers * LEANS)) : 0; // on its gear, sprung: down by the nose as it brakes, up as it gathers way, and it settles as it stops
      o.sway += ((nods - o.nod) * SPRING - o.sway * DAMPS) * dt;
      o.nod += o.sway * dt;
      _q.setFromAxisAngle(_to.set(0, 1, 0), yaw + Math.PI).multiply(_turn.setFromAxisAngle(_to.set(1, 0, 0), (flat > 1 ? Math.atan2(f.velocity.y, flat) : 0) + o.nod)).multiply(_turn.setFromAxisAngle(_to.set(0, 0, 1), o.bank));
      f.quaternion.rotateTowards(_q, TURN * dt);
      f.throttle = o.at === 'sent' && o.t > o.way.down ? 1 : 0.3;
      if (o.at === 'in' && strip === o && o.t >= o.way.clear) strip = null;
      w.hidden = o.at === 'in' && f.position.z < HALLS.hidden; // in the rock, between their gate and its hall, nobody sees it
      if (o.t < o.way.keys.at(-1).t + (o.at === 'in' ? SETTLES : 0)) return;
      if (o.at === 'in') park(o);
      else {
        Object.assign(o, { at: 'up', way: null });
        w.taxi = null;
      }
    },
    /** `ground`: where the attack's first dropship comes down, once it has set out. */
    step(dt, over = false, ground = null) {
      if (back) comeBack();
      if (!greeted) met();
      stepOwn(dt, over);
      stepTheirs(ground, over);
      if (share) {
        free.length = 0;
        for (const o of own) if (o.at === 'up' && o.w?.alive) free.push(o.w);
        share(free, null, dt);
      }
      for (let i = ships.length - 1; i >= 0; i--) if (!ships[i].alive) ships.splice(i, 1);
    },
  };
}
