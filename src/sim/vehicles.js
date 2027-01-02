// The attackers' vehicles on the ground (the home-planet design's §4, "Vehicle"): tanks that break in and make for the
// tower, siege guns that lob over the wall from where they stand, and flak tanks that keep you busy. Each drives a lane of the
// ground it is on: side by side where there is room, one behind another where there is not. One behind another waits only for
// who is ahead of it. The lanes, and what there is to shoot at, are handed in (your base's: basevehicles.js).
import { Quaternion, Vector3 } from 'three';
import { DROPSHIPS, placesIn } from '../gen/shipkit/dropships.js';
import { LEAP } from '../gen/shipkit/stalkerleap.js';
import { RAILS } from '../gen/shipkit/rails.js';
import { ATTACKERS } from '../gen/shipkit/vehicles.js';
import { awayFrom, shipGap } from './boss.js';
import { markFor, restAfter, spend } from './bossquarry.js';
import { atCoils } from './arcgun.js';
import { meetsPair, pairAt } from './greatrockets.js';
import { apart, layGun } from './hullboxes.js';
import { hypot2 } from './hypot.js';
import { gunPoint, pivotPoint, easePivot, reaches, turnPivot } from './pivots.js';
import { RAMP } from './lander.js';
import { BAIL, COUNTS, createStalkers, lies, paceOn } from './stalkers.js';
import { rocketOf, salvoState, stepSalvo, breakSalvo } from './rocketsalvo.js';
import { inSmoke } from './smoke.js';
import { STOP_DOWN, recover } from './stops.js';
import { placeSheet } from './walls.js';

/** What the light hull each navy has (shipkit/breakers.js, lances.js) is by itself: how much it takes, and its speed (units a second). */
const LIGHT = Object.freeze({ hull: 110, speed: 9 });
/** …and the heavy one, which has a light gun of its own and takes 3 s to come round (`turns`, radians a second). `heavy`: it wants more room. */
const HEAVY = Object.freeze({ hull: 330, speed: 6, turns: Math.PI / 3, heavy: true });
/**
 * Each kind: its `hull`, its `speed`, and its weapon: how far it `reach`es, how often it fires (`every`), what a shot does.
 * A tank's shell flies straight; its `light` gun is for ships. A siege gun's barrel is lit for `lit` before its shell leaves, which takes
 * `flies` at least and rises `lob` a second of it. A flak tank fires `burst` shells, `apart`, then rests. A rocket rack stands its slab up as steep as `loft` (radians) and sends its rockets as `salvo` says (rocketsalvo.js), one after another over `wide` units of
 * ground, `aside` at most to either side, then has nothing for `rest`; at a ship that has hit it and is within `air` of it, straight, in three lanes. A stalker fights as a tank does, and goes over the wall (stalkers.js).
 * All but that one are a mount on a hull: a tank's is plated thicker, a siege gun slows it. A shield, on the heavy one, holds a wall of light up before it (walls.js) with any foe on the ground within `wards` of it, or whoever of you has hit it within `turnsTo`, and
 * turns it to them; with nobody there for `folds` seconds it folds its arms. (One that `watches`, a crawler's, has it up toward whoever flies nearest within that, unhit, and its wall `holds` so many times as much.) Great rockets are a salvo of two, as steep as `loft`, at whatever stands closest together from `least` to `reach` off; one its army `wants` as far as `wanted`; the second for whoever of you has done them `owes` of damage within `air`, flying `shot` fast and turning `turn` (radians a second); each does `damage` to all on the ground within `blast` and `flier` to
 * whoever flies, and is brought down by `skin`; on the rails the pair takes `rails.skin`, then takes all within `rails.blast` with it. An arc gun fills for `lit`, then strikes one within `reach`, who flies before who drives, and `jumps` more within `leap` of that for `share` of it; what strikes its back does `coils` times as much.
 */
export const VEHICLES = Object.freeze({
  tank: { ...LIGHT, hull: 150, reach: 200, every: 2.5, damage: 12, shot: 220, light: { reach: 250, every: 0.8, damage: 2, shot: 260, spread: 1.6 } },
  siegegun: { ...LIGHT, speed: 7, reach: 420, every: 5, damage: 30, blast: 20, lit: 2, shot: 95, flies: 2.6, lob: 26 },
  flaktank: { ...LIGHT, reach: 450, burst: 6, apart: 0.3, rest: [2.6, 4], damage: 3.6, blast: 16, fuse: 14, shot: 260, spread: 2.2 },
  rack: { ...LIGHT, reach: 340, air: 350, shot: 190, damage: 14, blast: 12, loft: 0.62, wide: 60, aside: 7, rest: 10.6, salvo: Object.freeze({ set: 1, every: 0.2, stow: 1 }) },
  shield: { ...HEAVY, wards: 330, turnsTo: 420, folds: 4, light: { reach: 250, every: 0.8, damage: 2, shot: 260, spread: 1.6 } },
  greatrockets: { ...HEAVY, reach: 420, least: 130, wanted: 1500, air: 600, shot: 130, turn: 0.6, damage: 160, flier: 60, blast: 35, loft: RAILS.lift, owes: 60, skin: 30, rails: Object.freeze({ skin: 60, blast: 45 }), rest: 40, salvo: Object.freeze({ set: 4, every: 1.6, stow: 3 }), light: { reach: 250, every: 0.8, damage: 2, shot: 260, spread: 1.6 } },
  arcgun: { ...HEAVY, reach: 160, every: 6, lit: 1.5, damage: 45, jumps: 2, leap: 60, share: 0.5, coils: 2, light: { reach: 250, every: 0.8, damage: 2, shot: 260, spread: 1.6 } },
  stalker: { hull: 1000, speed: 10, reach: 200, every: 1.6, damage: 16, shot: 220, light: { reach: 250, every: 0.8, damage: 2, shot: 260, spread: 1.6 } },
});
/** What comes from which sector, in the order they come: no two heavy ones one after the other. */
const FROM = Object.freeze({ siegegun: 0, shield: 5, flaktank: 0, greatrockets: 7, rack: 6, arcgun: 8 });
/** What takes two of a squad's three places: it comes with one tank, not two. */
export const PLACES_OF = Object.freeze({ shield: 2, greatrockets: 2, arcgun: 2 });
/** What a squad's third may be in a battle at `sector`, in turn. */
export const thirdsAt = (sector) => Object.keys(FROM).filter((kind) => sector >= FROM[kind]);
const THIRDS = thirdsAt(0);
/** Squad `n`'s three: two tanks, and one of `thirds` in turn; a heavy one, which goes ahead, and one tank. */
export const squadOf = (n, thirds = THIRDS) => { const third = thirds[n % thirds.length]; return PLACES_OF[third] ? [third, 'tank'] : ['tank', 'tank', third]; };
/** How far before its middle and behind it one of `design`, drawn `size` times Cairn's, keeps clear of others: half of AHEAD, or its own half length and a little. */
export const roomOf = (design, size) => { const { long } = ATTACKERS[design]; return size * (long ? long + ROOM : AHEAD / 2); };
/** Half the length and the width of the hull of one of `design`, drawn `size` times Cairn's, and how far behind its own middle (`on`) that of its hull lies. */
const liesOf = (design, size) => { const { long = LIGHT_HULL.long, wide = LIGHT_HULL.wide, boxes } = ATTACKERS[design]; return { long: long * size, wide: wide * size, on: long && boxes ? boxes[0][2] * size : 0 }; };
const ARMED = new Set(['gun', 'car']); // the kinds of mark that may hit back
/** One hit by a gun of yours it can reach turns on it for this long (s; fleetjobs.js TURN_TIME). */
export const TURN_ON = 8;
const LOOK = 0.5;          // s: how often one looks for something to shoot
const PARTS = 0.985, STOOD = 1; // (see `parts`: who goes by one that has stood so long (s) must stay so much of the way to it off)
const AHEAD = 20, BEHIND = 8, BESIDE = 13, ASKEW = 4; // units: where another that goes before it stands in its way: this far along its own heading, and to either side, more where that still drives, and may turn (as far as its hull says: `swings`), and where it stands across
const NEAREST = 24;        // no tank drives nearer than this along its way to a section that stands, though it has not seen it yet (it stops as soon as it does, `halt` off)
const OPENS = 2 * AHEAD;   // …and it fires at it from so much further off, as it drives up or waits behind who stands before it
const SLOW = 0.5;          // of its speed, while a tank past the wall has what it came for in its sights
const GOES_IN = [5, 15];   // …and where one that turns to another way joins its lane: so many places before the wall, whichever is nearest: on it past whoever has stopped beside it
const TOGETHER = 4;        // places ahead at which two lanes that run into one are seen to (see `runsIn`)
const TURNS = Object.freeze({ on: 40, by: 15 }); // a tank turns to another way in only with nobody within `by` of the first `on` units of it: else it swings into the one beside it
/** The siege gun or flak tank that comes with a shield vehicle over ground that has no squads of its own mind (your base) keeps so far behind it (units), and fires from there: with what it drives to one side (basevehicles.js `LEE`), no further off than half the wall is wide, so that whichever way that turns it is not bare. */
const FOLLOWS = 27, IN_LEE = 12, NEAR_BY = 10; // …once it is no further than this to either side of straight behind it, and so much further back at the most
const COVERS = 0.6; // radians to either side of where its wall faces from which nothing gets round it at who is behind
const SHORT_OF = 5;       // …and so many places short of a wall that stands one left on its way is found again at most
export const JOINS = 6;    // the place on its lane where one just set down joins it…
const ONWARD = 3;          // …or, driven out of a dropship, so many places past the nearest to where that leaves it
const FOOT = 2;            // of the places one drives out of a dropship by, the ramp's end
const CLEAR = 13;          // units past its ramp's end one's middle is before the dropship may shut behind it
const DROPS = 22, TIPS = 2.5; // how fast one falls to the ground whose ramp is gone from under it (units a second), and how fast it noses down one (radians a second)
const LIGHT_HULL = Object.freeze({ long: 8.4, wide: 6 }), NOSE = 10.5, SWUNG = 1; // units: half a tank's hull, and its ram ahead of its middle; and a long one stops turning where it stands with an end of it this near to another
const ROOM = 1.7;          // units a long vehicle leaves before its own hull and behind it (its `long`), where there are such: AHEAD goes by the length of both
const NEARLY = 0.3;        // radians off its way at which one drives on all the same
const TURN = 1.4, STRIDES_ROUND = 1.1; // radians a second; a stalker, on its legs
const WIDE = { room: 3, ahead: 9 }; // units more one leaves beside it and ahead where either is a stalker, whose legs stand out and which takes a stride to stop, or a heavy one
/** …and with nobody heavy so near ahead of, behind or beside its way (units) one goes by them, whichever way they turn: no hull into the other. */
export const HELD = Object.freeze({ ahead: AHEAD + WIDE.ahead, behind: BEHIND, beside: 24 });
/** …and by one no heavier than itself, with this. */
export const PASSED = Object.freeze({ ahead: AHEAD, behind: BEHIND, beside: BESIDE + ASKEW });
const SWINGS = 1.6;        // s a shield vehicle's arms take to swing out, or in
/** A siege gun turns its hull to within this of what it shells (radians), then digs in and lifts its barrel, and folds up again before it drives (s). The first of it is out of the 2 s its coils light in. */
const TRUE = 0.1, DIGS = 1.2, FOLDS = 0.8;
const READY = 1.5;         // s: a tank's missiles are up this long after it is set down
export const TUCKS = 0.9;  // s: the shoulders of one that hovers slide in or out over this…
const GAP = 22;            // …and are in this near to where its lane goes through a wall (units)
const LEANS = 0.2, LEAN_BY = 7, LEAN_IN = 5; // s between two looks at the slope it stands on, how far to each side of it (units), and how fast it leans (a second)
/** A gun fires with its barrel within this of its aim (radians): a flak gun's wider, for one that passes close over it. */
const ON = 0.12, ON_FLAK = 0.2, ON_ARC = 0.3; // (…and a stroke leaps)
const LOADS = 2.4;         // s: the second great rocket stands on its rail again so long before it may fire
const FULL = 0.5;          // s: a rack's last rocket is back in it so long before it may fire
const DIES = 2.2;         // s: an arc gun whose mark has got away has let its horns die, and may fill them again
const GATHERS = 1.1;       // s: a tank's coils light over the last of its reload

// ---------- lanes ----------

const BREACH_UP = 4;       // units up a wall a tank shoots it where its way goes through…
const ALONG = [0, 12, -12, 24, -24]; // …or, with that hidden from where it stands, the first of these places that is not, so far to one side of it or the other
/** How much further to the side a hull that stands `by` radians across reaches with its corner than one that stands along: ASKEW at the most, as the lanes leave it (PASSED). */
const askew = (by) => Math.min(ASKEW, NOSE * Math.abs(Math.sin(by)) - LIGHT_HULL.wide * (1 - Math.abs(Math.cos(by))));
/** What is still to drive from each of a lane's `points`. */
export function leftOf(points) {
  const left = new Array(points.length).fill(0);
  for (let i = points.length - 2; i >= 0; i--) left[i] = left[i + 1] + hypot2(points[i + 1].x - points[i].x, points[i + 1].z - points[i].z);
  return left;
}
/** `points`, what one drives first, then lane `whole` from its place `i` on, as a lane. */
function joined(first, whole, i) {
  const points = [...first, ...whole.points.slice(i)], left = leftOf(points), n = first.length;
  return { way: whole.way, points, breach: whole.breach + n - i, hold: whole.hold + n - i, left, rank: [...first.map((_, k) => whole.rank[i] + left[k] - left[n]), ...whole.rank.slice(i)] };
}
/** One found again on its way, at place `k` of lane `whole`: its `lane`, and `at`, the place on that where it stands. Past the wall the lane begins at the wall, whose place (`breach`) is asked for long after. */
function onWay(whole, k) {
  const from = Math.min(k, whole.breach);
  return { lane: joined(whole.points.slice(from, k + 1), whole, k + 1), at: k - from };
}

// ---------- in the fight ----------

const UP = new Vector3(0, 1, 0), RIGHT = new Vector3(1, 0, 0), _nose = new Quaternion(), _to = new Vector3(), _from = new Vector3(), _dir = new Vector3(), _at = new Vector3(), _ahead = new Vector3(), _mine = { x: 0, z: 0, yaw: 0, long: 0, wide: 0 }, _other = { ..._mine };
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** The points the `i`th of `n` (stalkers, if it `walks`) drives by out of a dropship (`{ side, size }`) that stands at `position`, turned by `quaternion`, from where it stands in it: `up`, how high over the ground each is. */
export function wayOut({ side, size }, { position, quaternion }, i, n, walks = false) {
  const { hold: { way }, foot } = DROPSHIPS[side], [x, y, z] = placesIn(side, n, walks)[i];
  return [[x, y, z], ...way.map(([, v, w]) => [x, v, w])].map(([a, up, c]) => { _at.set(a * size, 0, c * size).applyQuaternion(quaternion).add(position); return { x: _at.x, z: _at.z, up: (up + foot) * size }; });
}

/**
 * The vehicles of one attack: `list`, those alive, and what they do. `world`: `{ sim, drawn(kind) (one's `{ plan, paint }`), vehicle(hull, x, z, yaw, plan, paint) (one made), arms: { shell, light, lob,
 * flak, rocket, great, rails, arc } (a shot of `ship`'s from `from` the way `dir`, or in the time `flies`, by its numbers `st`) and `lead(from, mark, st, out)` (the way to where `mark` will be), clear(from, to, except) (whether nothing that stands
 * or the ground is between) }`, `rng` the fight's stream; `stalkers`: which loads, by their number, are one of those alone; `squad(n)`: the three of any other.
 * `ground`, what they fight on: `ways`, `[{ from (the landing ground's id), points: [[x, z]], breach }]`; `lane(w, kind, i)`, the lane a `kind` drives of way number `w`, `i` of its squad: `{ way, points: [{ x, z }], breach (the
 * place on it where something may close it), hold (…where one that stays outside stops), left (leftOf's), rank (the same along the way's middle: of two on lanes beside each other, who is ahead) }`; `closes(way)`, what stands
 * across the way now, or null; `route(ax, az, bx, bz)`, the corners of the open ground's way from a to b, or null; `tall(x, z)`, whether what stands there is too high for a stalker to fall past; `marks`, `[{ e, kind }]`, all there is to shoot at, `kind` 'gun' or 'car' for what may hit back; `jobOf(kind, n)`, the kinds of mark one of squad `n` makes for, in turn; `atGoal`, the same for one at the end of
 * its lane, the first what stands there, seen through any smoke; `reached(ship)`: one fires from there; `halt(lane, i, n)`, how far short of the wall along `lane` the `i`th of squad `n`, a tank, stops while something closes its way (where the ground does not say NEAREST, the second behind the first: two abreast have no room to go through).
 * A battle's `ground` (groundwar.js) has these besides, all of one army's: `prey`, whom its light and flak guns are for in the air (else you and your wing), and `also`, whom its flak guns fire at with none of those in reach; their light guns, with nobody there, laid with the big one; `pace(v)`, how many times its speed `v` drives at now (0: it stands, its hull `skew` radians aside,
 * below 0: it backs off the way it came, its front where it was); `slow()`, how many times as long its flak tanks and racks rest; `mute(v)`, whether `v` holds its fire; `spares(ship)`, whether its guns leave you to somebody else; `foeBy(id)`, whose the id is that a shield there may turn to, whoever hit it; `wants()`, what its great rockets go for before any crowd, or null; `weapons`, what each kind is and fires in place of VEHICLES (a light gun's `rakes` is how it fires along the ground); `bears(v, e)`, whether it may shoot at `e` from where it stands; `fires(v)` whether it does so now, and `begins(v, takes)` whether a siege gun or a rack may now start what will be over in `takes` seconds; an idle turret looks `glance` radians aside; `aimUp`, how far over a vehicle's middle a shot at it is laid; `leans`, whether they stand as the land slopes; `wide`, how much more a heavy one wants (WIDE); `size`, how many times Cairn's size they are; `beside`, the room one leaves to either side of it, at Cairn's size.
 */
export function createVehicles({ sim, emit, spent, drawn, vehicle, arms, clear }, { ground: { ways, lane: laneFor, closes, route, tall, marks, jobOf, atGoal, reached, halt = (lane, i) => NEAREST * (i + 1), prey = null, also = null, pace = null, weapons = VEHICLES, bears = null, mute = null, spares = null, fires = () => true, begins = () => true, aimUp = 0, leans = false, size = 1, wide: WIDER = WIDE, slow = () => 1, foeBy = null, wants = null, beside = BESIDE, sharing = null, walk = 1 }, rng, stalkers = new Set(), squad: threeOf = squadOf }) {
  const list = [], less = Math.min(1, size); // (`less`: what is left between those drawn smaller is as much smaller)
  let squads = 0;
  const ground = (x, z) => sim.terrain.surfaceAt(x, z);
  const whole = (lane) => closes(lane.way);
  const walkers = createStalkers({ emit, ground, surface: (x, z) => (sim.terrain.air ?? sim.terrain).surfaceAt(x, z), tall, list, spent, wallGone: (v) => !whole(v.lane), onward(v) { const { left, breach } = v.lane; v.next = left.findIndex((d) => d < left[breach] + LEAP.to - 1); } });

  /** Whether the next load is a stalker. */
  const nextStalks = () => stalkers.has(squads);
  /** A way from landing ground `id`: one that nothing closes, if there is, or any; a stalker's, next to come, one that nobody of theirs is on, or it would queue behind them. */
  function wayFrom(id) {
    const own = ways.map((way, w) => ({ way, w })).filter(({ way }) => way.from === id), open = own.filter(({ way }) => !closes(way)), bare = nextStalks() ? own.filter(({ way }) => !list.some((v) => v.ship.alive && v.lane.way === way)) : [];
    return rng.pick(open.length ? open : bare.length ? bare : own).w;
  }

  /** The next squad (or `walk` stalkers), planned to ride down in a dropship: `{ n, all: [{ kind, plan, paint }] }`, `n` which it is. */
  function load(stalker = nextStalks()) {
    const n = squads++, kinds = stalker ? Array(walk).fill('stalker') : threeOf(n);
    return { n, all: kinds.map((kind) => ({ kind, ...drawn(kind), ...sharing?.(n, kind) })) };
  }
  /** Whether the `i`th of `all` drives behind the shield vehicle it lands with: the first two do. */
  const follows = (all, i) => i > 0 && i < 3 && all[0].kind === 'shield';
  /** Those of `squad` that drive behind its shield vehicle, if that is there, keep to it. */
  function shelter(squad) {
    const shield = squad.find((v) => v.wall);
    if (shield) for (const v of squad) if (v !== shield && v.i < 3) { v.lead = shield; shield.covers.push(v); }
  }
  /** One of `load`'s made, at place `at` of its `lane` (what is left of `whole`): the `i`th of squad `n`, to go by the first `exits` places out of dropship `from`. */
  function made({ kind, plan, paint, ship: given = null, st = weapons[kind], counts = kind === 'stalker' ? COUNTS : PLACES_OF[kind] ?? 1, share = null }, lane, { n, i = 0, from = null, exits = 0, whole = lane, at = 0 }) {
    const [a, b] = lane.points.slice(at), yaw = Math.atan2(a.x - b.x, a.z - b.z), ship = given ?? vehicle(st.hull, a.x, a.z, yaw, plan, paint);
    if (share !== null && share !== 1) ship.landedShare = share;
    // `hitBy`: the id of who last hit it; for how it is drawn: `out` (0 packed to 1), `tuck` (1 as narrow as it rides down, to 0), `charge` (0 to 1) and the `shots` its main gun has fired.
    Object.assign(ship.ai, { hitBy: -1, out: 0, tuck: from ? 1 : 0, charge: 0, shots: 0 });
    const v = { ship, kind, st, swings: ATTACKERS[plan.design].swings * less, room: roomOf(plan.design, size), moves: ATTACKERS[plan.design].moves, long: Boolean(ATTACKERS[plan.design].long && ATTACKERS[plan.design].boxes), lies: liesOf(plan.design, size), squad: n, lane, next: at + 1, job: jobOf(kind, n), counts, lead: null, covers: [], queues: false, main: plan.pivots[0].guns.length, yaw, high: ship.flight.position.y - ground(a.x, a.z), look: rng.range(0, LOOK), wait: rng.range(0.5, 2), light: rng.range(0, 1), at: new Vector3(), near: null, rakes: 0, mark: null, late: 0, lights: false, glance: 0, skew: 0, barred: 0, by: null, gap: 0, stood: 0, aim: null, turned: null, until: 0, halt: kind === 'tank' ? halt(whole, i, n) : 0, facing: null, lit: 0, shots: 0, i, waits: false, stands: false, found: { e: null, kind: null }, slope: leans || st.heavy ? { up: new Vector3(0, 1, 0), to: new Vector3(0, 1, 0), wait: 0 } : null, from, exits, up: a.up ?? 0, tip: 0 };
    if (kind === 'rack') Object.assign(v, { salvo: salvoState(v.wait), over: new Vector3(), foe: null, struck: null, since: 0, kept: v.main, rests: 0 }); // `foe`: whom its salvo is for, or null for the ground at `over`; `struck`: who hit it last, till `since`; `kept`: rockets in it as it began to rest, `rests` s
    if (kind === 'shield') Object.assign(v, { wall: arms.wall(ship, size, v.st.holds), faces: null, most: yaw, struck: null, since: 0, idle: Infinity }); // `faces`: the yaw it turns to; `most`: …at your base, with none of you to turn to; `struck`: who of you hit it last, till `since`; `idle`: s with nobody to face
    if (kind === 'greatrockets') { // `over`: where the next is to come down; `crowd`: whom it would fire at now, loaded, for which its squad may open an exchange; `spot`: where the first was sent; `owed`: what whoever of you has done to it since it last answered; `skin`: what its rockets still take on their rails; `down`: who brought it down
      Object.assign(v, { salvo: salvoState(v.wait), over: new Vector3(), spot: new Vector3(), crowd: null, owed: 0, skin: 0, down: { by: null, source: -1 } });
      ship.ai.loaded = v.main;
      ship.struckHull = (...hit) => struckRails(v, ...hit);
    }
    if (kind === 'arcgun') {
      v.foe = null; // whom its horns fill for
      ship.struckHull = (amount, at, vel, from) => (atCoils(ship, vel, from) ? amount * st.coils : amount);
    }
    ship.flight.position.y += v.up;
    if (kind === 'stalker') walkers.fit(v);
    if (v.slope) { lean(v, 0); v.slope.up.copy(v.slope.to); lean(v, 0); } // on the land from its first moment
    if (v.moves) layGun(ship, v.moves);
    return v;
  }
  /** Whether one that needs `room` ahead of it has it at (x, z), on its way to `to`, from those of its squad that are `set` already. */
  const fits = (set, { x, z }, to, room) => set.every((o) => {
    const wx = to.x - x, wz = to.z - z, long = hypot2(wx, wz) || 1, dx = o.x - x, dz = o.z - z;
    return Math.abs(dx * wx + dz * wz) / long >= room + o.room || Math.abs(dx * wz - dz * wx) / long >= beside * size;
  });
  /**
   * What `cargo` (`load`'s) holds, set down on landing ground `id`: where dropship `from`, open on the ground, has it, to drive out by its ramp and join its lane;
   * or, with none, at `spot` (`{ x, z }`), the first three abreast and the rest behind them. `w`: the way they go.
   */
  function setDown(id, spot, cargo = null, from = null, w = wayFrom(id)) {
    const { n, all } = cargo ?? load(), set = []; // (its way is picked first, as the fight does)
    const squad = all.map((one, i) => {
      const whole = laneFor(w, one.kind, i, follows(all, i));
      let lane, exits = 0;
      if (from) {
        const out = wayOut(from.lander, from.flight, i, all.length, one.kind === 'stalker'), end = out.at(-1), far = (k) => hypot2(whole.points[k].x - end.x, whole.points[k].z - end.z);
        let near = JOINS;
        for (let k = JOINS; k < whole.hold - ONWARD; k++) if (far(k) < far(near)) near = k;
        lane = joined(out, whole, pace ? 1 : near + ONWARD); // (a battle's lane begins where its ramp ends)
        exits = out.length;
      } else {
        const [first] = whole.points, to = whole.points[JOINS], [mx, mz] = ways[w].points[0], room = roomOf(one.plan.design, size) + (one.kind === 'stalker' ? (WIDER.ahead * less) / 2 : 0), long = hypot2(to.x - first.x, to.z - first.z);
        const start = { x: spot.x + first.x - mx, z: spot.z + first.z - mz, room };
        for (let back = i < 3 ? 0 : 2 * room; back > 0 || !fits(set, start, to, room); back--) { start.x -= (to.x - first.x) / long; start.z -= (to.z - first.z) / long; }
        set.push(start);
        lane = joined([{ x: start.x, z: start.z }], whole, JOINS);
      }
      return made(one, lane, { n, i, from, exits });
    });
    if (!pace) shelter(squad);
    list.push(...squad);
    return squad;
  }
  /** The next squad where the army already stands as the battle begins: on way `w`, each at the place `at(i)` of its lane. */
  function place(w, at) {
    const { n, all } = load(), squad = all.map((one, i) => { const whole = laneFor(w, one.kind, i), k = at(i); const { lane, at: on } = onWay(whole, k); return made(one, lane, { n, i, at: on }); });
    list.push(...squad);
    return squad;
  }
  /** `ship`, a `kind` of `plan` that is made already and somebody else drives (garagefight.js), is one of these: it fires as one that has come as far as it goes. */
  function enlist(kind, ship, plan) {
    const { x, z } = ship.flight.position, at = { x, z }, lane = { way: null, points: [at, at], breach: 1, hold: -1, left: [0, 0], rank: [0, 0] }, v = made({ kind, plan, ship }, lane, { n: 0 });
    v.next = lane.points.length;
    list.push(v);
    return v;
  }
  /** The next load is the `n`th there is. */
  function loadsFrom(n) { squads = n; }
  /** Squad `n` as it was left on its way (baseboth.js vehicleKept): each of `left` as far from its lane's end as it was, `on` s of driving nearer, but no nearer to a wall that stands than it would stop; `left` null: whole, set down at landing ground `id` so long ago. */
  function again(n, left, on, id) {
    loadsFrom(n);
    const w = left ? null : wayFrom(id), { all } = load(), set = [], squad = (left ?? all.map(({ kind }, i) => ({ kind, i, way: w, left: null, hull: 1 }))).map(({ kind, i, way, left: far, hull, stands = null, counts = null, legs = null }) => {
      const whole = laneFor(way, kind, i, follows(all, i)), least = !closes(whole.way) ? 0 : kind === 'tank' ? whole.left[whole.breach] + halt(whole, i, n) : whole.left[Math.min(whole.hold, whole.breach - SHORT_OF)], was = far ?? whole.left[JOINS];
      let k = whole.left.findIndex((d) => d <= Math.max(Math.min(was, least), was - on * weapons[kind].speed * paceOn(legs?.off.length ?? 0)));
      k = Math.min(Math.max(JOINS, k < 0 ? whole.points.length : k), whole.points.length - 2);
      const room = roomOf(all[i].plan.design, size);
      while (k > 1 && !fits(set, whole.points[k], whole.points[k + 1], room)) k--;
      set.push({ ...whole.points[k], room });
      const { lane, at } = onWay(whole, k), v = made(all[i], lane, { n, i, whole, at });
      v.ship.dmg.hull = v.ship.dmg.hullMax * hull;
      if (stands !== null) v.ship.atTower = sim.time - stands - on;
      if (counts !== null) v.counts = counts;
      if (legs) Object.assign(v.walker, { off: new Set(legs.off), took: [...legs.took], by: legs.by });
      return v;
    });
    if (!pace) shelter(squad);
    list.push(...squad);
    return squad;
  }
  /**
   * Dropship `ship` is shot down with `cargo` aboard: each stalker gets out of it as it breaks, and comes down by its own jets before a wall that stands or on a way in (see stalkers.js BAIL), the nearest it has a
   * clear fall to, clear of the other of its ship too, and goes on from there. Gives those that do: vehicles are lost, and a stalker too low or too far off to brake.
   */
  function bailOut(ship, { n, all }) {
    if (all[0].kind !== 'stalker') return [];
    const { position: p, velocity } = ship.flight, x = p.x + velocity.x * BAIL.drifts, z = p.z + velocity.z * BAIL.drifts, places = [];
    ways.forEach((_, w) => {
      const lane = laneFor(w, 'stalker', 0), { points, breach, left } = lane, stands = left.findIndex((d) => d < left[breach] + LEAP.from), [a, b] = [points[stands - 1], points[stands]];
      const k = (left[stands - 1] - left[breach] - LEAP.from) / (left[stands - 1] - left[stands]), to = { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k }, d = hypot2(to.x - x, to.z - z);
      if (whole(lane) && d < BAIL.springs) places.push({ lane, i: stands, to, d: d - BAIL.springs, springs: true });
      for (let i = JOINS; left[i] - left[breach] > BAIL.out; i++) places.push({ lane, i: i + 1, to: points[i], d: hypot2(points[i].x - x, points[i].z - z), springs: false });
    });
    places.sort((a, b) => a.d - b.d);
    const { side, size: of } = ship.lander, [[mx, , mz]] = placesIn(side, 1, true);
    const from = placesIn(side, all.length, true).map(([sx, , sz]) => new Vector3((sx - mx) * of, 0, (sz - mz) * of).applyQuaternion(ship.flight.quaternion).add(p));
    const falls = all.map(({ plan }, k) => places.flatMap((place) => { const by = walkers.fallTo(ship, place.to, plan, place.springs, from[k]); return by ? [{ place, by, k }] : []; }));
    const clear = (o, m) => hypot2(o.place.to.x - m.place.to.x, o.place.to.z - m.place.to.z) >= BAIL.apart && walkers.passes(o.by, m.by, all[0].plan);
    /** The nearest places of those from the `k`th on that go with `out`, the ones before them: of as many as can get out. */
    const most = (k, out) => {
      if (k === falls.length) return out;
      let best = null;
      for (const f of falls[k]) {
        if (!out.every((o) => clear(o, f))) continue;
        const got = most(k + 1, [...out, f]);
        if (got.length === out.length + falls.length - k) return got;
        if (!best || got.length > best.length) best = got;
      }
      return best ?? most(k + 1, out);
    };
    return most(0, []).map(({ place, by, k }) => {
      const v = made(all[k], joined([place.to], place.lane, place.i), { n, i: k });
      walkers.bail(v, ship, by, from[k]);
      list.push(v);
      return v;
    });
  }
  /** Whether `v` is still in the dropship that brought it, or so near its ramp that it may not shut. */
  function aboard(v) {
    if (!v.from || !v.ship.alive) return false;
    const [, , tip] = DROPSHIPS[v.from.lander.side].hold.way[1];
    return _at.copy(v.ship.flight.position).sub(v.from.flight.position).dot(_dir.set(0, 0, 1).applyQuaternion(v.from.flight.quaternion)) > tip * v.from.lander.size - CLEAR;
  }

  // ---------- driving ----------

  /** How far `v` still has to its lane's end; with the lane's `rank`, who of two is ahead (the less). */
  function leftFor(v, left = v.lane.left) {
    if (v.walker && walkers.off(v)) return left[v.lane.breach] + LEAP.to;
    const p = v.lane.points[v.next], f = v.walker ? walkers.at(v) : v.ship.flight.position;
    return p ? left[v.next] + hypot2(p.x - f.x, p.z - f.z) : 0;
  }
  /** How far it is along its lane to the wall's line (below 0: past it). */
  const toWall = (v) => leftFor(v) - v.lane.left[v.lane.breach];
  /** Whether `v` still drives out of the dropship that brought it: it fires at nothing yet. */
  const leaving = (v) => v.next < v.exits;
  /** Whether others of its squad are still to come out of their dropship behind `v`: it would bar them by standing. */
  const doorway = (v) => Boolean(v.from) && list.some((o) => o.from === v.from && o.i > v.i && o.ship.alive && leaving(o));
  /** `v`'s shoulders, if it has any that slide, in while it is in its dropship and where its lane goes through a wall, and out again. */
  function draw(v, dt) {
    const { ai } = v.ship, { breach, points } = v.lane, narrow = leaving(v) || (breach < points.length - 1 && Math.abs(toWall(v)) < GAP);
    ai.tuck = Math.min(1, Math.max(0, ai.tuck + (narrow ? dt : -dt) / TUCKS));
  }
  /** Whether it has driven as far as it goes: to its lane's end, or its place outside the wall. */
  const arrived = (v) => v.next > (hunter(v) ? v.lane.points.length - 1 : v.lane.hold) || (v.wall ? v.queues : besideLead(v) && arrived(v.lead)); // (or, of a shield vehicle and who goes with it, as near as it comes for now)
  /** Whether `v` has come up behind the shield vehicle it goes with. */
  const besideLead = (v) => Boolean(v.lead?.ship.alive) && nearLead(v, NEAR_BY);
  const nearLead = (v, short) => v.ship.flight.position.distanceTo(v.lead.ship.flight.position) < (FOLLOWS + short) * less;
  /** Whether `o`, that has stood a while, lies (dx, dz) off, `on` of it ahead and `aside` beside the way, is so near already that going there brings them no nearer: between two armies (`pace`) that is never barred, or who once stood too near could go nowhere. */
  const parts = (o, dx, dz, on, aside) => { const near = hypot2(dx, dz); return o.stood > STOOD && near < (beside + ASKEW) * size && (on <= 0 || aside > near * PARTS); };

  /** Whether `v` has come as near behind the shield vehicle it goes with as it does, or `short` units less, or is further on: it lets that go ahead of it. (As it lies, too: off a ramp, where the one has further to go than the other, what is left of their ways would bring them side by side.) */
  const upWith = (v, short = 0) => nearLead(v, short) || leftFor(v, v.lane.rank) < leftFor(v.lead, v.lead.lane.rank) + (FOLLOWS + short) * less;
  /** Whether within the next few places the lane of `v` runs into that of `o`, or into `o` itself at its journey's end: whoever is behind lets the other in before it while there is still room beside it. */
  function runsIn(v, o) {
    const a = v.lane.points, b = o.lane.points, there = arrived(o);
    for (let k = 1; k <= TOGETHER; k++) {
      const q = there ? o.ship.flight.position : b[o.next + k];
      for (let i = v.next + k - 1; q && i <= v.next + k + 2 && i < a.length; i++) if (hypot2(a[i].x - q.x, a[i].z - q.z) < beside * size) return true;
    }
    return false;
  }

  /** Whether `v` has come as near the end of its run out of a dropship as it may while `o`, out of there before it, is still to go across that end: where each turns off to its lane, one that waited at the end itself would be turned into. */
  function across(v, o) {
    const p = v.ship.flight.position, end = v.lane.points[v.exits - 1], from = leaving(o) ? o.lane.points[o.exits - 1] : o.ship.flight.position, to = o.lane.points[Math.max(o.next, o.exits)];
    if (!leaving(v) || !to || hypot2(end.x - p.x, end.z - p.z) > v.room + o.room) return false;
    const wx = to.x - from.x, wz = to.z - from.z, on = Math.max(0, Math.min(1, ((end.x - from.x) * wx + (end.z - from.z) * wz) / (wx * wx + wz * wz || 1)));
    return hypot2(from.x + wx * on - end.x, from.z + wz * on - end.z) < beside * size;
  }

  /** Who of those with less of their way still to go than `v`, or who leave their dropship before it, is in its way to (x, z), or null: of any two only one ever waits. */
  function held(v, x, z) {
    const p = v.ship.flight.position, mine = leftFor(v, v.lane.rank), wx = x - p.x, wz = z - p.z, long = hypot2(wx, wz) || 1, more = v.walker || v.st.heavy;
    for (let i = 0; i < list.length; i++) { // (asked of each, each step: nothing is made here)
      const o = list[i];
      if (o === v || !o.ship.alive || o.lead === v || (o === v.lead && !leaving(v))) continue; // (who shelters behind it waits for it, never it for them; and once off the ramp at their place behind it, no sooner: see `drive`)
      const q = o.walker ? walkers.at(o) : o.ship.flight.position, wide = o.walker || o.st.heavy || more, dx = q.x - p.x, dz = q.z - p.z, on = (dx * wx + dz * wz) / long;
      const mates = o.from && o.from === v.from && (leaving(o) || leaving(v)); // of three abreast in a hold the middle one lets the others go first
      if (mates && o.i < v.i && across(v, o)) return o;
      if (on > v.room + o.room + (wide ? WIDER.ahead * less : 0) || on < -BEHIND * size) continue; // (most are: asked first)
      const off = Math.abs(dx * wz - dz * wx) / long;
      if (pace && parts(o, dx, dz, on, off)) continue;
      const aside = beside * size + (arrived(o) ? 0 : Math.max(v.swings, o.swings)) + (wide ? WIDER.room * less : 0) + less * (mates ? ASKEW : askew(o.yaw - v.yaw));
      if (off > aside && (mates || off > 2 * beside * size || !runsIn(v, o))) continue;
      const left = mates ? 0 : leftFor(o, o.lane.rank);
      if (mates ? o.i < v.i : left < mine || (left === mine && o.ship.id < v.ship.id)) return o;
    }
    return null;
  }

  /** Whether another stands where `v` would start towards `to`. */
  function taken(v, to) {
    const p = v.ship.flight.position, wx = to.x - p.x, wz = to.z - p.z, long = hypot2(wx, wz) || 1, go = Math.min(long, TURNS.on * less);
    return list.some((o) => {
      if (o === v || !o.ship.alive) return false;
      const q = o.ship.flight.position, dx = q.x - p.x, dz = q.z - p.z, on = Math.max(0, Math.min(go, (dx * wx + dz * wz) / long));
      return hypot2(dx - (wx / long) * on, dz - (wz / long) * on) < TURNS.by * less;
    });
  }
  /** While its own is closed, a way in that is open and nearer than its own is taken instead, by the open ground between. */
  function reroute(v) {
    if (v.kind !== 'tank' || v.gone || !whole(v.lane)) return;
    const p = v.ship.flight.position;
    let best = null, least = toWall(v);
    ways.forEach((way, w) => {
      if (closes(way) || list.some((o) => o.squad !== v.squad && o.ship.alive && o.kind === 'tank' && o.lane.way === way)) return; // (where another squad's go in there is no room for more)
      const [x, z] = way.points[way.breach - 1], d = hypot2(x - p.x, z - p.z);
      if (d < least) [best, least] = [w, d];
    });
    if (best === null) return;
    const lane = laneFor(best, v.kind, v.i), far = (i) => hypot2(lane.points[i].x - p.x, lane.points[i].z - p.z);
    let first = lane.breach - GOES_IN[1];
    for (let i = first + 1; i <= lane.breach - GOES_IN[0]; i++) if (far(i) < far(first)) first = i;
    const to = lane.points[first], by = route(p.x, p.z, to.x, to.z);
    if (!by || taken(v, by[1] ?? to)) return; // (one corner alone: it is on the square it goes to)
    v.lane = joined([{ x: p.x, z: p.z }, ...by.slice(1)], lane, first); // (the way's first corner is the square it stands on, and may lie behind it)
    v.next = 1;
    v.gone = true; // once is enough
  }

  /** Whether `v` breaks in and drives to its lane's end. */
  const hunter = (v) => v.kind === 'tank' || v.kind === 'stalker';
  /** How high over the ground `v` is as it goes `go` of the `left` to `to` (null: it stands): on a dropship's floor, down its ramp, or down on the ground, that gone from under it. */
  function ride(v, to, left, go, dt) {
    if (v.up === 0 && v.tip === 0) return;
    const { from } = v, held = from.alive && !(from.lander.off.has(RAMP[from.lander.side]) && v.next > 1), was = v.up;
    v.up = held && !to ? v.up : held ? v.up + (((to.up ?? 0) - v.up) * go) / Math.max(left, 1e-6) : Math.max(0, v.up - DROPS * dt);
    const tip = held && go > 0 ? Math.atan2(v.up - was, go) : 0;
    v.tip = Math.abs(tip - v.tip) <= TIPS * dt ? tip : v.tip + Math.sign(tip - v.tip) * TIPS * dt;
  }

  /** Whether `v` is behind the shield vehicle it goes with, or needs no more: both are at their places, or that is lost. */
  function inLee(v) {
    const { lead, ship: { flight: { position: p } } } = v;
    if (!lead?.ship.alive || (arrived(lead) && (v.queues || upWith(v)))) return true;
    const q = lead.ship.flight.position;
    return besideLead(v) && Math.abs((p.x - q.x) * Math.cos(lead.yaw) - (p.z - q.z) * Math.sin(lead.yaw)) < IN_LEE * less;
  }
  /** Whether shield vehicle `v` stands on its way for whom it covers: while one fires, or until the first has come up behind it with nobody else in its way (the other comes after that one). */
  const guards = ({ covers }) => covers.some((o) => o.ship.alive && (planted(o) || (!leaving(o) && !o.waits && !covers.some((c) => c.ship.alive && upWith(c, NEAR_BY)))));
  /** Whether siege gun `v` has come as far as it ever will, and stays dug in: to its own place, or up behind a shield vehicle that is at its. */
  const settled = (v) => v.next > v.lane.hold || Boolean(v.lead?.ship.alive && v.lead.next > v.lead.lane.hold && upWith(v));
  /** Whether another siege gun behind the same shield vehicle still loads: they dig in together, or that would stand twice as long for the two as for one. */
  const loads = (v) => Boolean(v.lead) && v.lead.covers.some((o) => o !== v && o.kind === 'siegegun' && o.ship.alive && o.aim && o.wait > 0);
  /** Whether `v` stands to fire, or folds up after. */
  const planted = (v) => v.stands || (v.kind === 'siegegun' && v.ship.ai.out > 0);

  function drive(v, dt) {
    const f = v.ship.flight, p = f.position;
    v.stood = f.velocity.lengthSq() > 0 ? 0 : v.stood + dt;
    f.velocity.set(0, 0, 0);
    v.waits = false;
    if (v.walker && walkers.still(v, dt)) return void (v.leap || v.fall || (ride(v, null, 1, 0, dt), walkers.stand(v)));
    if (v.ship.stun > 0 || planted(v)) return;
    const to = v.lane.points[v.next];
    if (!to) { if (v.walker) v.walker.pace = 0; return; }
    const gap = toWall(v);
    if (v.kind !== 'stalker' && (v.kind === 'tank' ? gap > -1 && gap <= (v.facing ? v.halt : NEAREST) && whole(v.lane) : v.next > v.lane.hold)) return;
    if (v.lead && !leaving(v)) {
      if (!v.lead.ship.alive) v.lead = null; // (it goes on by itself, to where the lane ends for it)
      else if (upWith(v)) return; // (behind it is its place)
    }
    if (guards(v)) return;
    const times = pace ? pace(v, dt) : 1;
    if (times <= 0) return void backOff(v, to, -times * v.st.speed * dt, dt);
    const want = Math.atan2(p.x - to.x, p.z - to.z), off = wrap(want - v.yaw), most = (v.walker ? STRIDES_ROUND : v.st.turns ?? TURN) * dt, by = held(v, to.x, to.z), swing = Math.min(most, Math.max(-most, off)), tight = v.long && strikes(v, swing), turns = tight ? 0 : swing;
    v.waits = by !== null || (tight && Math.abs(off) > NEARLY); // (a long one with no room to swing round is barred as by who is in its way; one that all but faces its way drives on as it stands)
    v.barred = v.waits ? v.barred + dt : 0; // how long it has stood so (s)…
    v.by = by; // …and for whom
    v.queues = !pace && by !== null && !hunter(v) && !hunter(by) && (arrived(by) || by.queues); // behind one at its place, or behind others who are
    if (v.waits && !v.walker) return;
    const room = v.waits ? 0 : gap > 0 && whole(v.lane) ? Math.max(0, gap - LEAP.from) : leftFor(v);
    if (v.walker && gap > 0 && room < 0.05 && !v.waits && whole(v.lane)) return void (v.walker.pace = 0, walkers.over(v));
    const left = hypot2(to.x - p.x, to.z - p.z);
    v.yaw += turns;
    const speed = v.st.speed * times * (v.walker ? walkers.pace(v, room, v.st.speed, dt) : 1) * (hunter(v) && gap < 0 && v.aim && v.aim.kind === v.job[0] && v.next < v.lane.points.length - 1 && v.job[0] !== atGoal[0] ? SLOW : 1) * Math.max(0, Math.cos(off)); // (it drives on as it swings round, slower)
    const go = Math.min(left, speed * dt);
    if (left > 1e-6) {
      p.x += ((to.x - p.x) / left) * go;
      p.z += ((to.z - p.z) / left) * go;
      f.velocity.set(-Math.sin(v.yaw) * speed, 0, -Math.cos(v.yaw) * speed);
    }
    ride(v, to, left, go, dt);
    if (v.slope) lean(v, dt);
    else f.quaternion.setFromAxisAngle(UP, v.yaw);
    if (v.tip) f.quaternion.multiply(_nose.setFromAxisAngle(RIGHT, v.tip));
    p.y = ground(p.x, p.z) + v.high + v.up;
    if (v.walker) walkers.stand(v);
    if (left - go >= 0.5) return;
    v.next++;
    if (v.up > 0) v.up = to.up ?? 0;
  }

  /** `v` goes `by` units backward the way it came, its front toward `to`, where it was going (it turns there first), unless one of its own stands there; 0: it stands, its hull askew. */
  function backOff(v, to, by, dt) {
    const f = v.ship.flight, p = f.position, back = by > 0 ? v.lane.points[v.next - 1] : null, far = back ? hypot2(back.x - p.x, back.z - p.z) : 0;
    if (back && far < 1) { if (v.next > Math.max(1, v.exits)) v.next--; return; } // (never back up the ramp it came down: it would be leaving its dropship again)
    const off = wrap((back ? Math.atan2(back.x - p.x, back.z - p.z) : Math.atan2(p.x - to.x, p.z - to.z) + v.skew) - v.yaw);
    turn(v, !back && v.wall && v.faces !== null ? wrap(v.faces - v.yaw) : off, dt);
    if (!back) return;
    by = Math.min(by * Math.max(0, Math.cos(off)), far);
    const x = (back.x - p.x) / far, z = (back.z - p.z) / far;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o === v || !o.ship.alive) continue;
      const dx = o.ship.flight.position.x - p.x, dz = o.ship.flight.position.z - p.z, on = dx * x + dz * z;
      if (on > 0 && on < v.room + o.room + BEHIND * size && Math.abs(dx * z - dz * x) < beside * size && !(pace && parts(o, dx, dz, on, Math.abs(dx * z - dz * x)))) return;
    }
    if (strikes(v, 0, x * by, z * by)) return; // (one that stands across its way, or is long, reaches further to the side than that)
    p.x += x * by;
    p.z += z * by;
    if (by > 0) v.stood = 0;
    p.y = ground(p.x, p.z) + v.high;
  }
  /** The hull of `v` on the ground, were it turned to `yaw`, into `out`. */
  function hullAt(v, yaw, out) {
    const { x, z } = v.ship.flight.position, { long, wide, on } = v.lies;
    out.x = x + Math.sin(yaw) * on; out.z = z + Math.cos(yaw) * on;
    out.yaw = yaw; out.long = long; out.wide = wide;
    return out;
  }
  /** Whether `v` would swing its hull into another of its army by `by` radians more, or go into it by `mx`, `mz`. */
  function strikes(v, by, mx = 0, mz = 0) {
    const { x, z } = v.ship.flight.position;
    for (let i = 0; i < list.length; i++) {
      const o = list[i], p = o.ship.flight.position;
      if (o === v || !o.ship.alive || hypot2(p.x - x, p.z - z) > v.lies.long + o.lies.long + Math.abs(v.lies.on) + Math.abs(o.lies.on) + SWUNG) continue;
      hullAt(o, o.yaw, _other);
      const now = apart(hullAt(v, v.yaw, _mine), _other);
      hullAt(v, v.yaw + by, _mine).x += mx;
      _mine.z += mz;
      const then = apart(_mine, _other);
      if (then < SWUNG && then < now) return true;
    }
    return false;
  }
  /** `v` turns toward `off` radians round from its front, as far as it can in `dt`, standing as the land does; a long one not into who stands beside it. */
  function turn(v, off, dt) {
    const most = (v.st.turns ?? TURN) * dt, by = Math.min(most, Math.max(-most, off));
    if (v.long && strikes(v, by)) return;
    v.yaw += by;
    if (v.slope) lean(v, dt);
    else v.ship.flight.quaternion.setFromAxisAngle(UP, v.yaw);
  }
  /** `v` stands as the land under it does, looked at a few times a second and eased to between. */
  function lean(v, dt) {
    const { slope, ship: { flight: f } } = v, p = f.position;
    slope.wait -= dt;
    if (slope.wait <= 0) {
      slope.wait += LEANS;
      const by = v.st.leans ?? LEAN_BY * less, x = Math.sin(v.yaw) * by, z = Math.cos(v.yaw) * by;
      slope.to.set((ground(p.x - x, p.z - z) - ground(p.x + x, p.z + z)) * x + (ground(p.x - z, p.z + x) - ground(p.x + z, p.z - x)) * z, 2 * by * by, (ground(p.x - x, p.z - z) - ground(p.x + x, p.z + z)) * z - (ground(p.x - z, p.z + x) - ground(p.x + z, p.z - x)) * x).normalize();
    }
    slope.up.lerp(slope.to, 1 - Math.exp(-LEAN_IN * dt)).normalize();
    f.quaternion.setFromUnitVectors(UP, slope.up).multiply(_nose.setFromAxisAngle(UP, v.yaw));
  }

  // ---------- what it shoots at ----------

  /** Where `v`'s big gun turns: what it sees and reaches is from there. */
  const sight = (v, out) => pivotPoint(v.ship, 0, out);
  /** Where a shot at `e` is laid: a gun's middle, or the nearest of what stands, a little up it. */
  function spotOn(e, from, out) {
    if (!e.stand) { out.copy(e.flight.position); out.y += aimUp; return out; }
    awayFrom(e, from, _dir);
    return out.copy(from).addScaledVector(_dir, -shipGap(e, from, 1) - 0.5);
  }
  /** Whether `v` may shoot at `e`, a mark of `kind`: standing, in its reach, and, but for what is lobbed, with nothing in between. */
  function may(v, e, kind) {
    if (!e.alive || e.hidden || bears?.(v, e) === false || (kind !== atGoal[0] && inSmoke(sim.smoke, e.flight.position))) return false;
    sight(v, _from);
    if (shipGap(e, _from, 1) > v.st.reach) return false;
    return Boolean(v.st.lob || v.st.loft) || clear(_from, spotOn(e, _from, _at), e);
  }
  /** Whether `v` may shoot at `wall` where its way goes through or beside that, its nearest hidden by the section next to it; that place, into `out`. */
  function through(v, wall, out = _at) {
    const { points, breach } = v.lane, { x, z } = points[breach], on = points[breach + 1], long = hypot2(on.x - x, on.z - z);
    sight(v, _from);
    return ALONG.some((by) => {
      out.set(x - ((on.z - z) / long) * by, 0, z + ((on.x - x) / long) * by);
      out.y = ground(out.x, out.z) + BREACH_UP;
      if (by) { awayFrom(wall, out, _dir); out.addScaledVector(_dir, -shipGap(wall, out, 1) - 0.5); }
      return _from.distanceTo(out) <= v.st.reach && clear(_from, out, wall);
    });
  }
  /** Whether tank or stalker `v` stands at the end of its way. */
  const atEnd = (v) => hunter(v) && !v.lane.points[v.next];
  const gaps = []; // how far each of `marks` is, as one looks
  const found = (v, e, kind) => Object.assign(v.found, { e, kind });
  /** The section `v` has before it, if it may shoot at it from here, or null: a tank's, or that of a stalker which lies (one that can still leap leaves it be). */
  function faced(v) {
    const wall = (v.kind === 'tank' ? toWall(v) < v.halt + OPENS : v.walker && lies(v.ship)) && toWall(v) > 0 ? whole(v.lane) : null;
    return wall && (may(v, wall, 'wall') || through(v, wall)) ? wall : null;
  }
  /** What `v` shoots at now: who has just hit it, the wall it stands before, then by its job, nearest first. */
  function pick(v) {
    const { ai } = v.ship, by = hunter(v) && ai.hitBy >= 0 ? marks.find((m) => ARMED.has(m.kind) && m.e.id === ai.hitBy)?.e : null;
    if (by && by !== v.turned && may(v, by, 'gun')) Object.assign(v, { turned: by, until: sim.time + TURN_ON });
    ai.hitBy = -1;
    if (v.turned && (sim.time > v.until || !v.turned.alive)) v.turned = sim.time > v.until + TURN_ON ? null : v.turned;
    if (v.turned?.alive && sim.time <= v.until && may(v, v.turned, 'gun')) return found(v, v.turned, 'gun');
    if (v.facing) return found(v, v.facing, 'wall');
    sight(v, _to);
    for (const kind of atEnd(v) ? atGoal : v.job) {
      for (let i = 0; i < marks.length; i++) gaps[i] = marks[i].kind === kind && marks[i].e.alive ? shipGap(marks[i].e, _to, 1) : Infinity;
      for (;;) { // the nearest, then the next, till there is one it may
        let near = -1;
        for (let i = 0; i < marks.length; i++) if (gaps[i] <= v.st.reach && (near < 0 || gaps[i] < gaps[near])) near = i;
        if (near < 0) break;
        if (may(v, marks[near].e, kind)) return found(v, marks[near].e, kind);
        gaps[near] = Infinity;
      }
    }
    return null;
  }

  /** Turns gun mount `k` of `v` for `dt` toward `way` (null: straight ahead), and gives how far off it its barrel still points. */
  function lay(v, k, way, dt) {
    if (way) return turnPivot(v.ship, k, way, dt);
    easePivot(v.ship, k, (v.glance === 0 ? _ahead.set(0, 0, -1) : _ahead.set(-Math.sin(v.glance), 0, -Math.cos(v.glance))).applyQuaternion(v.ship.flight.quaternion), dt);
    return Infinity;
  }
  /** Gun `g` of `v`'s muzzle (into `_from`), short of `at` where the barrel would reach past it, and that it has fired. */
  function leaves(v, k, g, at) {
    const { ship } = v;
    ship.pivots[k].fired = sim.time;
    if (k === 0) ship.ai.shots++;
    gunPoint(ship, g, _from);
    if (at && pivotPoint(ship, k, _to).distanceTo(at) < _to.distanceTo(_from) + 1) _from.copy(at).addScaledVector(_dir.copy(at).sub(_to).normalize(), -1);
    return _from;
  }

  function fire(v, dt) {
    const { ship, st } = v;
    v.wait = Math.max(0, v.wait - dt);
    if (v.wall) stands(v, dt); // (stunned or not: it is what its shots meet)
    if (v.wall && leaving(v) && v.next > FOOT && ship.stun <= 0) ship.ai.out = Math.min(1, ship.ai.out + dt / SWINGS); // (off its ramp, its arms swing out as it drives on)
    if (ship.stun > 0 || mute?.(v) || v.fall || (leaving(v) && !(v.walker && lies(ship)))) return;
    if (v.guns) { if (!v.blind) for (const g of v.guns) if (g.part.alive) { g.wait = Math.max(0, g.wait - dt); flak(v, dt, g.k, g); } return; } // (a command crawler's: each gun with its own state)
    if (v.kind === 'flaktank') return flak(v, dt);
    if (v.wall) return ward(v, dt);
    if (v.kind === 'greatrockets') return great(v, dt);
    if (v.kind === 'arcgun') return arc(v, dt);
    if (v.kind === 'rack') provoked(v);
    v.look -= dt;
    if (v.look <= 0 && v.lit === 0) {
      v.look += LOOK;
      v.facing = faced(v);
      if (!((v.lead || pace) && v.stands && v.wait === 0 && v.aim && may(v, v.aim.e, v.aim.kind))) v.aim = pick(v); // (behind a shield vehicle, and anywhere in a battle, it lays on one till that shell is away: as it turns, another as far off would be the nearer, and then the first again)
      if (v.aim && !(v.aim.kind === 'wall' && !may(v, v.aim.e, 'wall') && through(v, v.aim.e, v.at))) spotOn(v.aim.e, sight(v, _from), v.at);
      reroute(v);
    }
    if (v.kind === 'siegegun') return siege(v, dt);
    if (v.kind === 'rack') return rack(v, dt);
    const { ai } = ship, at = !v.leap && v.aim?.e.alive ? v.at : null, off = lay(v, 0, at && _dir.copy(at).sub(sight(v, _from)).normalize(), dt);
    light(v, dt);
    ai.out = Math.min(1, ai.out + dt / READY);
    ai.charge = at ? Math.max(0, 1 - v.wait / GATHERS) : 0;
    if (v.wait > 0 || off > ON || !fires(v)) return;
    if (atEnd(v)) reached(ship);
    v.wait = st.every;
    leaves(v, 0, v.walker ? ai.shots % v.main : 0, at);
    arms.shell(ship, _from, _dir.copy(at).sub(_from).normalize(), st);
  }

  /** A siege gun stands to fire: it turns to what it shells, digs in, lights its coils one by one and fires, then folds up to drive on; at the end of its way it stays dug in. */
  function siege(v, dt) {
    const { ship, st } = v, { ai } = ship, p = ship.flight.position, at = v.aim?.e.alive ? v.at : null;
    v.stands = v.lit > 0 || (at !== null && ((v.wait === 0 && (v.stands || !loads(v))) || settled(v)) && (v.stands || (inLee(v) && !doorway(v)))); // (once it stands it stays so till its shell is away, whichever way the wall before it turns)
    const off = at ? wrap(Math.atan2(p.x - at.x, p.z - at.z) - v.yaw) : 0, digs = v.lit > 0 || (v.stands && Math.abs(off) < TRUE);
    if (v.stands && !digs && ai.out === 0) turn(v, off, dt);
    ai.out = Math.min(1, Math.max(0, ai.out + (digs ? dt / DIGS : -dt / FOLDS)));
    if (v.lit === 0) {
      if (digs && v.wait === 0 && begins(v, st.lit + Math.max(st.flies, p.distanceTo(at) / st.shot))) [v.lit, v.wait] = [st.lit, st.every];
      return;
    }
    v.lit = Math.max(0, v.lit - dt);
    ai.charge = v.lit > 0 ? 1 - v.lit / st.lit : 0; // how far its coils are lit
    if (v.lit > 0 || !at) return;
    leaves(v, 0, 0, null);
    arms.lob(ship, _from, at, Math.max(st.flies, _from.distanceTo(at) / st.shot), st);
  }

  /** The nearest on the ground of the other army that a shield vehicle has before it, within `reach`, or null. */
  function nearestMark(v, reach) {
    const p = v.ship.flight.position;
    let best = null, least = reach;
    for (let i = 0; i < marks.length; i++) {
      const { e } = marks[i], d = e.alive && bears?.(v, e) !== false ? e.flight.position.distanceTo(p) : Infinity;
      if (d < least) [best, least] = [e, d];
    }
    return best;
  }
  /** The way (a yaw) from shield vehicle `v` that its wall would keep the most of the other army's guns off whoever is behind it; with none in reach, to where its way goes through your wall; and no further round than who has come up behind it stays behind: never past square across to them. */
  function mostGuns(v) {
    const p = v.ship.flight.position, { x, z } = v.lane.points[v.lane.breach], ways = [];
    for (const { e, kind } of marks) if (ARMED.has(kind) && e.alive && !e.hidden && e.flight.position.distanceTo(p) < v.st.turnsTo) ways.push(Math.atan2(p.x - e.flight.position.x, p.z - e.flight.position.z));
    let best = Math.atan2(p.x - x, p.z - z), most = 0;
    for (const way of ways) {
      const n = ways.filter((o) => Math.abs(wrap(o - way)) < COVERS).length;
      if (n > most) [best, most] = [way, n];
    }
    for (const o of v.covers) if (o.ship.alive && besideLead(o)) {
      const { x: ox, z: oz } = o.ship.flight.position, from = Math.atan2(ox - p.x, oz - p.z); // (the way it would face with `o` straight behind it)
      best = from + Math.min(Math.PI / 2, Math.max(-Math.PI / 2, wrap(best - from)));
    }
    return best;
  }
  /** A shield vehicle turns its wall to whoever of you has hit it, or to the nearest it has before it, or, where it stands before your base, to where most of your guns are; its arms swing out, then the sheet stands between their posts till it bursts, and again after. */
  function ward(v, dt) {
    const { ship, st, wall } = v, { ai } = ship, p = ship.flight.position;
    provoked(v);
    v.look -= dt;
    if (v.look <= 0) {
      v.look += LOOK;
      const foe = sim.time < v.since && sees(v.struck, p, st.turnsTo) ? v.struck : nearestMark(v, st.wards) ?? (st.watches ? overhead(v, 1, st.watches) : null);
      v.faces = foe ? Math.atan2(p.x - foe.flight.position.x, p.z - foe.flight.position.z) : null;
      if (!pace) v.most = mostGuns(v);
      v.stands = foe !== null && !foe.grounded && (!st.watches || arrived(v)) && !doorway(v); // (it stops to turn to you; one of a crawler's guard first drives to its place, or the crawler would run into it)
    }
    if (v.stands) turn(v, wrap(v.faces - v.yaw), dt);
    else if (!pace && (arrived(v) || guards(v))) turn(v, wrap(v.most - v.yaw), dt);
    v.idle = v.faces === null ? v.idle + dt : 0;
    const folds = pace !== null && v.idle > st.folds; // (at your base, whose guns reach out to where they land, never)
    if (folds) wall.up = false;
    ai.out = Math.min(1, Math.max(0, ai.out + (folds ? -dt : dt) / SWINGS));
    light(v, dt);
  }
  /** Its sheet goes where it goes, and comes back once its time is up and its arms are out. */
  function stands({ ship, wall, high, yaw }, dt) {
    const { ai } = ship, p = ship.flight.position;
    placeSheet(wall.sheet, p.x, p.y - high, p.z, yaw);
    if (recover(wall, dt, ai.out < 1)) emit({ type: 'wallUp', id: ship.id, pos: p.clone(), yours: wall.yours });
    ai.charge = wall.up ? 1 : 0.6 * ai.out * Math.max(0, 1 - wall.down / STOP_DOWN);
  }

  /** Who has just hit `v`, a rack or a shield, if it is you or one of your wing. One of your own army answers nobody who flies (a rack's salvos would be for each raider that grazes it). */
  function provoked(v) {
    const by = v.ship.ai.hitBy;
    if (by < 0 || (prey && !foeBy)) return;
    const e = foeBy ? foeBy(by) : sim.player.id === by ? sim.player : sim.wing.find((q) => q.id === by);
    v.ship.ai.hitBy = -1;
    if (e) [v.struck, v.since] = [e, sim.time + (v.st.rest ?? 0) + TURN_ON]; // (till it has loaded, if it is empty)
  }
  /** How many rockets stand in rack `v`: what it has not fired, and while it rests with its slab down the others, back one by one. */
  function racked({ salvo: s, main, st, kept, rests }) {
    if (s.mode === 'set') return main;
    if (s.mode === 'fire') return main - s.sent;
    if (s.mode === 'stow') return kept;
    return kept + Math.floor((main - kept) * Math.max(0, Math.min(1, (rests - st.salvo.stow - s.timer) / (rests - st.salvo.stow - FULL))));
  }
  /** Rack `v`'s salvo is broken off (see breakSalvo), and it rests with what it has not fired. */
  function quit(v) {
    const { salvo: s, main, st } = v;
    if (s.mode === 'set' || s.mode === 'fire') [v.kept, v.rests] = [s.mode === 'fire' ? main - s.sent : main, st.rest];
    breakSalvo(s, st.rest);
  }
  /** A rocket rack stands to fire: its slab goes up for a second, then its rockets leave one after another, over the ground or in three lanes at who has hit it, and it lies down with nothing left. */
  function rack(v, dt) {
    const { ship, st, salvo: s } = v, { ai } = ship, count = v.main, left = (e) => e === sim.player && spares?.(ship);
    s.timer = Math.max(0, s.timer - dt);
    if (s.mode === 'pack') {
      v.foe = sim.time < v.since && !left(v.struck) && sees(v.struck, sight(v, _from), st.air) && reaches(ship, 0, arms.lead(_from, v.struck, st, _dir)) ? v.struck : null; // (from too steep above it cannot: the ground it is, then)
      if (s.timer === 0 && arms.room(count) && (v.foe || (v.wait === 0 && v.aim?.e.alive && fires(v) && begins(v, st.salvo.set + count * st.salvo.every)))) {
        s.mode = 'set';
        v.over.copy(v.at);
        v.late = 0;
        if (v.foe) v.since = 0; // (a hit is answered once: another brings another)
      }
    } else if (v.foe && (left(v.foe) || !sees(v.foe, sight(v, _from), st.air))) quit(v);
    const up = s.mode === 'set' || s.mode === 'fire';
    if (up && v.foe) arms.lead(sight(v, _from), v.foe, st, _dir);
    else if (up) { _dir.copy(v.over).sub(sight(v, _from)).setY(0).normalize().multiplyScalar(Math.cos(st.loft)); _dir.y = Math.sin(st.loft); }
    const off = lay(v, 0, up ? _dir : null, dt);
    if (s.mode === 'fire' && off > ON_FLAK) { // it cannot come round to them
      v.late += dt;
      if (v.late > LOOK) quit(v);
    } else {
      const did = s.mode === 'pack' ? null : stepSalvo(s, st.salvo, count, dt);
      if (did === 'rocket' || did === 'last') launch(v);
      if (did === 'last') [s.timer, v.rests, v.kept] = [st.rest * slow(), st.rest * slow(), 0];
    }
    v.stands = s.mode !== 'pack';
    ai.out = s.up;
    ai.charge = racked(v) / count; // the view stands so many in it (groundlook.js)
  }
  /** The rocket of rack `v`'s salvo that has just gone. */
  function launch(v) {
    const { ship, st, salvo: { sent } } = v;
    ship.pivots[0].fired = sim.time;
    ship.ai.shots++;
    rocketOf(ship, sent, _from, _dir);
    if (v.foe) return void arms.rocket(ship, sent, _from, _dir, null, st);
    const p = ship.flight.position, dx = v.over.x - p.x, dz = v.over.z - p.z, far = hypot2(dx, dz) || 1, on = ((sent - 1) / (v.main - 1) - 0.5) * st.wide, by = st.aside * Math.sin(sent * 2.4); // from the near end of its ground to the far one
    _to.set(v.over.x + (dx * on - dz * by) / far, 0, v.over.z + (dz * on + dx * by) / far);
    _to.y = ground(_to.x, _to.z);
    arms.rocket(ship, sent, _from, _dir, _to, st);
  }

  // Great rockets.

  /** Whether `v`'s rockets stand fuelled: from when the rails begin to rise till the last has gone. */
  const fuelled = ({ salvo: s }) => s.mode === 'set' || s.mode === 'fire';
  /** What a hit of `amount` at `at`, going the way of `vel` (a blast's: from the way `from`), does to the hull of `v`: nothing where its rockets on their rails take it, all it has once they go up. */
  function struckRails(v, amount, at, vel, from, by, source) {
    Object.assign(v.down, { by, source });
    if (by === 'player' || by === 'wing') v.owed += amount;
    if (!fuelled(v) || !meetsPair(v.ship, size, v.salvo.up, at, vel, from)) return amount;
    v.skin -= amount;
    if (v.skin > 0) return 0;
    return 10 * v.ship.dmg.hullMax;
  }
  /** Great rockets that were fuelled as `v` was lost take all round them with them. */
  function goesUp(v) {
    if (!fuelled(v)) return;
    pairAt(v.ship, size, v.salvo.up, _from, _to);
    arms.rails(v.ship, _at.lerpVectors(_from, _to, 0.4), v.ship.ai.loaded, v.st, v.down);
  }
  /** Whom of theirs the most others stand round, within `round`, of those `v` may shoot at from `least` off, but not where the first of a pair went (`not`, or null); null with none. A gun or a bunker counts as two. */
  function crowd(v, round, least = 0, not = null) {
    const p = v.ship.flight.position;
    let best = null, most = -Infinity;
    for (let i = 0; i < marks.length; i++) {
      const { e, kind } = marks[i], q = e.flight.position, d = q.distanceTo(p);
      if (d < least || (not && q.distanceTo(not) < 1.5 * round) || !may(v, e, kind)) continue;
      let n = -d / (10 * v.st.reach);
      for (let k = 0; k < marks.length; k++) if (marks[k].e.alive && marks[k].e.flight.position.distanceTo(q) < round) n += marks[k].kind === 'stand' ? 2 : 1;
      if (n > most) [best, most] = [e, n];
    }
    return best;
  }
  /** Lays great rockets `v` on such a crowd, into `over`, elsewhere than `not`; whom, or null. */
  function layOver(v, not = null) {
    const first = wants?.(), far = first ? first.flight.position.distanceTo(v.ship.flight.position) : 0;
    const e = first && far >= v.st.least && far <= v.st.wanted && !(not && first.flight.position.distanceTo(not) < 1.5 * v.st.blast) ? first : crowd(v, v.st.blast, v.st.least, not);
    if (e) v.over.copy(e.flight.position);
    return e;
  }
  /** Great rockets stand to fire: the hull turns to where the first is to come down, the rails rise, both go up and over, and it lies bare till it has loaded. The second is for whoever of you has done it enough. */
  function great(v, dt) {
    const { ship, st, salvo: s } = v, { ai } = ship, p = ship.flight.position;
    light(v, dt);
    s.timer = Math.max(0, s.timer - dt);
    if (s.mode === 'pack') {
      v.look -= dt;
      if (v.look <= 0) { v.look += LOOK; v.crowd = s.timer === 0 && arms.room(v.main) ? layOver(v) : null; v.stands = v.crowd !== null && fires(v); }
      const off = v.stands ? wrap(Math.atan2(p.x - v.over.x, p.z - v.over.z) - v.yaw) : 0;
      if (v.stands && Math.abs(off) > TRUE) turn(v, off, dt);
      else if (v.stands) {
        if (begins(v, st.salvo.set + st.salvo.every + flightOf(v))) {
          s.mode = 'set';
          v.crowd = null;
          v.skin = st.rails.skin * sim.difficulty.hull;
          emit({ type: 'rails', what: 'rise', id: ship.id, side: ship.side, pos: p.clone(), delay: st.salvo.set });
        } else v.stands = false;
      }
    }
    const did = s.mode === 'pack' ? null : stepSalvo(s, st.salvo, v.main, dt);
    if (did === 'rocket' || did === 'last') sendGreat(v, did === 'last');
    if (did === 'last') s.timer = st.rest;
    v.stands = s.mode !== 'pack' || v.stands;
    if (did === 'packed') v.stands = false;
    ai.out = s.up;
    ai.charge = fuelled(v) ? s.up : 0; // the lamps run up the rails
    ai.loaded = s.mode === 'fire' ? v.main - s.sent : s.timer > st.rest / 2 ? 0 : s.timer > LOADS ? 1 : v.main; // one is back half way, the pair shortly before
  }
  /** How long one of `v`'s takes up and over to where it is laid (s). */
  const flightOf = ({ ship, over, st }) => hypot2(over.x - ship.flight.position.x, over.z - ship.flight.position.z) / (st.shot * Math.cos(st.loft));
  /** You, where `ship` sees you within `reach` and does not leave you (`spares`); else the nearest of your wing it sees; or null. */
  function inAir(ship, reach) {
    const p = ship.flight.position;
    if (!spares?.(ship) && sees(sim.player, p, reach)) return sim.player;
    let best = null, least = reach;
    for (const e of sim.wing) { const d = e.flight.position.distanceTo(p); if (d < least && e.arrival <= 0 && e.side === sim.player.side && sees(e, p, reach)) [best, least] = [e, d]; }
    return best;
  }
  /** One of `v`'s two leaves: once you or yours have done it enough, the `last` at you, or with you out of reach at one of your wing; else at where most stand, for the last elsewhere than the first. */
  function sendGreat(v, last) {
    const { ship, st, salvo: { sent } } = v, foe = last && !prey && v.owed >= st.owes * sim.difficulty.hull ? inAir(ship, st.air) : null;
    ship.pivots[0].fired = sim.time;
    ship.ai.shots++;
    gunPoint(ship, sent - 1, _from);
    _dir.set(0, Math.sin(st.loft), -Math.cos(st.loft)).applyQuaternion(ship.flight.quaternion);
    if (foe) v.owed = 0;
    else layOver(v, last ? v.spot : null); // (with nobody left there it goes where the first was laid)
    v.spot.copy(v.over);
    v.over.y = ground(v.over.x, v.over.z);
    arms.great(ship, _from, _dir, v.over, foe, st);
  }

  // The arc gun.

  /** An arc gun turns to whoever flies within its reach, or on the ground to whom the most others stand round (it waits for no exchange: it has a rest of its own); its horns fill, and it strikes, if they are in reach still. */
  function arc(v, dt) {
    const { ship, st } = v, { ai } = ship;
    v.look -= dt;
    if (v.lit === 0 && v.look <= 0) { v.look += LOOK; v.foe = overhead(v, 0, st.reach) ?? crowd(v, st.leap); }
    const holds = v.foe && sees(v.foe, sight(v, _from), st.reach + (v.foe.grounded ? v.foe.radius : 0)) ? v.foe : null;
    const off = lay(v, 0, holds ? _dir.copy(holds.flight.position).sub(_from).normalize() : null, dt);
    light(v, dt);
    ai.out = Math.min(1, ai.out + dt / READY);
    if (v.lit === 0) {
      ai.charge = 0;
      if (!holds || v.wait > 0 || off > ON_ARC) return;
      v.lit = st.lit;
      emit({ type: 'warArc', what: 'fills', id: ship.id, side: ship.side, pos: ship.flight.position.clone(), delay: st.lit, target: holds.id });
    }
    v.lit = Math.max(0, v.lit - dt);
    ai.charge = 1 - v.lit / st.lit;
    if (v.lit > 0) return;
    const struck = holds && off <= ON_ARC && clear(gunPoint(ship, 0, _from), holds.flight.position, holds);
    v.wait = struck ? st.every : DIES;
    if (struck) arms.arc(ship, leaves(v, 0, 0, null), holds, st);
    else emit({ type: 'warArc', what: 'dies', id: ship.id, side: ship.side, pos: ship.flight.position.clone() });
  }

  /** Does a vehicle at `at` still see ship `e`, within `reach`? */
  const sees = (e, at, reach) => e.alive && !e.unseen && e.flight.position.distanceTo(at) <= reach;

  /** The nearest of `list` (an army's `prey`, or whom it fires at `also`) to `from` within `reach` that shows, or null. */
  function flier(list, from, reach) {
    let best = null, least = Infinity;
    for (const e of list) {
      const far = sees(e, from, reach) ? e.flight.position.distanceTo(from) : Infinity;
      if (far < least && clear(from, e.flight.position, e)) [best, least] = [e, far];
    }
    return best;
  }
  /** Whom of those who fly gun mount `k` of `v` goes for within `reach`: the nearest ship of yours, you before another as near: of them only you can hurt it (your wing's fire is for what flies). */
  function overhead(v, k, reach) {
    pivotPoint(v.ship, k, _from);
    if (prey) return flier(prey, _from, reach);
    const p = sim.player;
    let best = null, least = reach;
    for (const e of [p, ...sim.wing]) {
      if (!sees(e, _from, reach) || e.arrival > 0 || e.side !== p.side || (e === p && spares?.(v.ship))) continue;
      const far = e.flight.position.distanceTo(_from) * (e === p ? 0.6 : 1);
      if (far < least && clear(_from, e.flight.position, e)) [best, least] = [e, far];
    }
    return best;
  }
  /** Whom its light gun goes for: one of those, or with none, whom its big one is laid on, if it rakes. */
  function nearest(v, g) {
    return overhead(v, 1, g.reach) ?? (pace && v.aim?.e.alive && v.aim.e.flight.position.distanceTo(_from) <= g.reach ? v.aim.e : null);
  }
  function light(v, dt) {
    const g = v.st.light, { ship } = v;
    if (v.near && !sees(v.near, pivotPoint(ship, 1, _from), g.reach)) v.near = null;
    const on = v.near;
    v.light -= dt;
    if (v.gap > 0) v.gap -= dt;
    const off = lay(v, 1, on && arms.lead(pivotPoint(ship, 1, _from), on, g, _dir), dt);
    if (v.light > 0 || (on && off > ON && v.light > -g.every)) return;
    const { rakes } = g, along = rakes && on?.grounded;
    if (on && off <= ON && (!along || (fires(v) && v.gap <= 0)) && clear(pivotPoint(ship, 1, _from), on.flight.position, on)) {
      const [a, b] = ship.plan.pivots[1].guns;
      leaves(v, 1, (v.lights = !v.lights) ? a : b, null);
      arms.light(ship, _from, arms.lead(_from, on, g, _dir), along ? rakes : g);
      if (along) {
        if (++v.rakes % rakes.shots) return void (v.light = rakes.apart);
        v.gap = rng.range(...rakes.gap);
      }
    }
    v.light = (on && !along ? g : rakes ?? g).every; // (one slower at whoever flies is no slower along the ground)
    v.near = nearest(v, g);
  }

  /** A flak tank's bursts (or gun `k`'s of a crawler, its state `g`), at you, or one time in four another of your side's ships (see bossquarry.js markFor); its turret follows whoever it fired at last. */
  function flak(v, dt, k = 0, g = v) {
    const { ship } = v, st = g.st, { guns } = ship.plan.pivots[k], at = ship.flight.position, may = (f) => f.position.distanceTo(at) <= st.reach, seen = !prey && sim.player.alive && !sim.player.unseen && !spares?.(ship);
    if (g.wait === 0 && !g.mark) {
      g.mark = prey ? flier(prey, at, st.reach) : markFor(ship, sim, 'shot', { seen, may, held: g.shots > 0, share: 0.25, squad: true }) ?? (also && flier(also, at, st.reach));
      if (g.mark) g.near = g.mark;
      else [g.shots, g.wait] = [0, LOOK];
    }
    if (g.near && !sees(g.near, at, st.reach)) g.near = null;
    const on = g.near ?? (seen && may(sim.player.flight) ? sim.player : null), off = lay(v, k, on && arms.lead(pivotPoint(ship, k, _from), on, st, _dir), dt);
    if (g.wait > 0 || !g.mark) return;
    if (g.mark !== g.near) return void (g.mark = null);
    if (off > ON_FLAK) {
      g.late += dt;
      if (g.late > LOOK) Object.assign(g, { mark: null, shots: 0, wait: LOOK, late: 0 }); // it cannot come round to them: over its head, or past too fast
      return;
    }
    leaves(v, k, guns[(k ? g.shots : ship.ai.shots) % guns.length], null);
    arms.flak(ship, _from, arms.lead(_from, g.mark, st, _dir), st);
    Object.assign(g, { mark: null, late: 0, wait: st.apart });
    if (++g.shots < st.burst) return;
    g.shots = 0;
    g.wait = rng.range(...st.rest) * slow();
    if (also?.includes(g.near)) return; // (a burst at your navy's is none of what it owes you)
    g.wait = restAfter(ship, 'shot', g.wait, sim.time, 0);
    spend(ship, 'shot');
  }

  return {
    list, load, enlist, loadsFrom, again, setDown, place, bailOut, aboard, wayFrom, nextStalks,
    step(dt) {
      for (let i = list.length - 1; i >= 0; i--) if (!list[i].ship.alive) { if (list[i].kind === 'greatrockets') goesUp(list[i]); if (list[i].wall) sim.walls.splice(sim.walls.indexOf(list[i].wall), 1); list.splice(i, 1); }
      for (const v of list) draw(v, dt);
      for (const v of list) { drive(v, dt); if (v.ship.alive) fire(v, dt); if (v.moves) layGun(v.ship, v.moves); } // (one that lies may burn out as it is driven)
    },
  };
}
