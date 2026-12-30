// The Swarm (docs/superpowers/specs/2026-12-24-swarm-design.md): a boss of some hundreds of drones flown as one weapon by
// three command drones, and by a fourth once those are down. The drones are not ships: they are a formation, flat arrays of places, speeds, hulls and slots made
// once as it spawns, and one step for all of them. Only the command drones are ships (the boss's `bodies`, see the world's
// embody), so the bracket, the wing and every rule for a hit work on them as on any enemy. The world calls `step` once a
// step and asks `takeBolt`, `takeShot`, `blast`, `beam` and `stun` what your side's fire meets.
// Its shapes (the design's §5): the wall, the guns, the bombing run, the spear, the drill, the cage and Defend, and
// the warship they build round the fourth (droneship.js lays it out). Whom each is for is the
// shared rule's (bossquarry.js), but the cage, which is only ever for you.
import { Quaternion, Vector3 } from 'three';
import { leadTarget } from './ai.js';
import { harmShare, markFor, pickGunMark, pointsAt, spend } from './bossquarry.js';
import { HYPERSPACE_TIME } from './hyperspace.js';
import { GUN, GUN_PLATES, RING, layGun, layShip } from './droneship.js';
import { LAUNCH, createLaunchShip } from './launchship.js';

/** Every number of the fight. Damage is at sector 1's scale, times the boss's (world.js damageScale). */
export const SWARM = Object.freeze({
  drones: [[5, 180], [8, 225], [12, 270]], // how many, by sector, evenly between
  hull: 4, hit: 5.2,                        // a drone's hull (times the sector's) and how near a shot's line takes it
  cover: 34, few: 3,                       // with `few` or fewer drones within `cover` of a command drone, it stands in the open
  speed: 125, bareSpeed: 48,               // a command drone's, and once it stands bare
  share: 0.7,                              // of the boss bar, the command drones' part; the drones are the rest
  carry: 0.8, reach: 24, most: 9, cell: 0.5, // what a kill has left goes on to the next drone within `reach`, this share, at most so many; its cell goes up on that one, for `cell` of a drone's hull
  glance: 0.3,                             // a slug that has yet to glance on tears with this share of the carry: the glancing is its spread
  blastCarry: 0.9, blastMost: 22,          // a blast breaks the nearest of those in it, at most so many, and throws the rest
  jolt: 22, thrown: 1.1,                   // a hit throws the drones this near it off their places, for so long
  lance: 7,                                // the Lance's reach beyond a drone's own: two ranks of them
  stun: 3,                                 // an EMP leaves every drone in it loose so long
  form: [2.2, 2.6, 3.1],                   // seconds to change shape with three, two and one command drones left
  ragged: [1.2, 4, 7, 1.2],                // how far off its place a drone strays, the same; last, with four
  lit: 1,                                  // a command drone stays lit so long after a change
  bare: 0.25,                              // with this share of its drones left or less, it is lit for good
  led: 0.1,                                // your squad goes for its command drones while this share of its late harm is yours; else it clears the drones
  regroup: 3,                              // after a command drone falls, the rest are loose so long
  top: 175, accel: 330, pull: 3.2,         // a drone's flight
  wall: { hold: 6.4, off: 175, gap: 12.5, near: 110, close: 9, slide: 34, every: 2.7, first: 0.3, tell: 1, patch: 62, bolt: { speed: 135, damage: 18, radius: 3.8, life: 2.4 } },
  guns: { hold: 7.5, radius: 120, spin: 0.26, sweep: 2.6, tell: 0.5, reach: 420, bolt: { speed: 230, damage: 6, radius: 0.8, life: 1.8 } },
  // Three loops, one a command drone, `away` off its mark. Each dives in turn (`gap` apart) past it `off` to a side, and
  // from `lead` seconds after it straightens, or `drop` short of passing, lets its missiles go: each from a drone flying the
  // dive's line, `least` or more from the mark, so a missile always has its way to come.
  run: { hold: 11, gap: 1.7, speed: 165, away: 250, off: 42, loop: 34, lead: 0.4, drop: 190, least: 150, missile: { speed: 95, turnRate: 1.2, life: 6, damage: 23 } },
  // Four vanes behind one point, `long` and `wide`: they draw back and light for `tell`, then charge at `speed`, bending after
  // their mark no faster than `turn` (radians a second). It meets a ship when a drone of it, at the charge, reaches within
  // `reach` of its hull. It `needs` so many drones.
  spear: { hold: 4.6, off: 240, tell: 1.3, speed: 235, turn: 0.244, damage: 48, long: 165, wide: 32, top: 300, accel: 520, reach: 6, needs: 40 },
  // A ball round you with one way out (`gap`, the half angle of the opening, radians), closing `from` → `to` while it follows
  // no faster than `follow`, firing in; in its last `all` seconds every gun lights, and shut it strikes you in it, if `shuts`
  // or more drones stand in their places round you. It is flown only with `needs` drones or more.
  cage: { hold: 6.2, from: 135, to: 44, follow: 58, every: 0.22, tell: 0.5, all: 2, gap: 0.6, damage: 45, shuts: 40, needs: 110, bolt: { speed: 170, damage: 3, radius: 0.8, life: 1.6 } },
  // A cone of three threads behind one point, `long` and `wide` at its base, that spins: it winds up and lights from base to point for
  // `tell`, then comes after its mark at `speed` (under a boost, over a cruise), turning no faster than `turn` (radians a second; at `round` of its speed when that is far), and
  // bites whoever is in it each `every`. A rock in its way it chews through, at `chews` of its radius a second, making `chewing` of its way
  // meanwhile; what never breaks it grinds round, in as long as a rock of `most` would take. With `blunt` of the drones of its `point` (that share of its length) gone, it breaks up. It `needs` so many drones.
  drill: { hold: 8, off: 150, tell: 1.4, speed: 92, round: 0.4, turn: 0.85, long: 118, wide: 27, turns: 1.6, spin: 4.4, top: 300, accel: 900, every: 0.4, damage: 9, near: 18, chews: 20, most: 30, chewing: 0.18, point: 0.25, blunt: 0.5, needs: 45 },
  defend: { hold: 5.5, inner: 20, outer: 32, every: 0.75, tell: 0.5, needs: 24, form: 0.9, back: 22, bolt: { speed: 210, damage: 5, radius: 0.8, life: 2 } },
  // A command drone down, `few` of its wing come to ram (the rest go to the others): a burst every `every` s, of `size` drones, lit and turning on their mark for `tell`, then diving at `speed` on the line it took, for `life`; one that meets a ship bursts on
  // it. The first burst `first` after the fall. With one command drone left it throws `own` of its own drones at
  // each change, while it keeps enough to Defend.
  ram: { few: 0.25, size: 8, every: 0.7, first: 0.8, tell: 0.8, speed: 210, life: 3.2, damage: 8, own: 6 },
  // Some of them, `few` by command drones lost, leave a shape that holds you nowhere and clamp on to a ship: the first `first` after
  // the fight begins, then every `every`. Each blinks where it is for `tell`, then comes at `speed` (under a boost), its way bending no
  // faster than `turn`, for `life` at most. On a hull each takes `slows` of its cruising speed, never its boost, its nose or its guns, until
  // it boosts for `boost` seconds or rolls through `roll` radians or they are shot off,
  // or `holds` is up. No spear, drill or cage begins on a ship they are on, and none of them comes at one that flies in those.
  latch: { few: [3, 4, 5, 3], first: 8, every: 22, tell: 1.2, speed: 128, turn: 2.8, life: 6, slows: 0.1, boost: 0.5, roll: 2.6, holds: 3, needs: 45 },
  // By command drones lost, and last for four at once (two shapes, but the first of its stages, not a later one): a guns ring's shots, a bombing
  // stream's missiles, the seconds between a wall's volleys, and the share of its time a shape is held.
  stage: { shots: [12, 8, 17, 6], missiles: [3, 3, 6, 2], wallEvery: [2.7, 2.2, 2, 3.2], hold: [1, 1, 0.6, 1] },
  // The fourth: the third down, every drone goes dark for `calm`; then one more command drone wakes among them, sealed, its
  // order runs out at `news` and lights them again, and the bar climbs over `climbs` to the half that is its own. It was adrift `near` or
  // more from you. `starts` after it wakes it flies them all in rounds, one shape each with something beside it (see ROUNDS), `hold` of a shape's
  // time each; with fewer than `enough` of them left the launch ship is back to bring them up to that. At half its hull the launch
  // ship fills the ranks and they build its ship. It stops where you are looking (`sees`), `off` from you (up to `closes` more, as you fly at it) and `above`, so that all of it is in view, and empties its racks at `pace` of its first; else it is `quick` times as quick as at first.
  wake: { calm: 3.6, news: 120, climbs: 1.5, starts: 1.7, enough: 0.6, hold: 0.7, missiles: 7, near: 190, quick: 1.5, off: 480, closes: 300, above: 95, room: 220, sees: 0.35 },
  // The warship goes up `off` from you under the launch ship, from its stern to its bow over `fills`, the first in its place `first` after the launch ship is there, its stern under the
  // first racks to empty. What is out already holds round you, `round` off, and fires one gun each `every`, till each is called to its place, so as to be there as the hull has come so far. Its command drone stays sealed till `opens` before it is done.
  build: { off: 385, below: 20, pace: 0.65, first: 1.9, fills: 5, tops: 45, done: 0.5, opens: 0.7, round: 105, every: 0.32, gap: 0.75, flies: 165 },
  // The warship they build round it (droneship.js): it sails round its mark `off` from it at `pace`, up to `fast` when left
  // behind, turning no faster than `turn` and rolling no faster than `roll` (radians a second). `every` seconds after its last attack,
  // the first with more than `hurt` of its hull left, it picks the next by where its mark is, never the same three times running:
  // its side (within `reach` and `bears` of its beam), its bow gun (`bow`), a stream off its deck (`stream`) or itself (`drive`).
  // A side's guns light from bow to stern over `tell`, their aim taken for the last `lock` of it, `lean` up or down at most, their rows
  // `toe` apart; it waits up to `waits` till you lie before them and not (`clear`) before where it parts; then they fire the
  // same way over `ripple`. As they light that side parts amidships by `parts`, and stays so for `open`. A hole closes after
  // `mend` from what is least missed, one each `mends`; under `thin` of the drones it was laid for, it is laid again for what
  // is left. A small gun every `guns`, or `inside` on one inside its hull.
  ship: {
    hold: Infinity, off: 215, pace: 44, fast: 105, turn: 0.4, roll: 0.42, every: [2.6, 1.8], hurt: 0.27, first: 1.2, bears: 0.85, reach: 460, tell: 1.9, lock: 0.45, ripple: 0.45, lean: 0.42, toe: 0.045, clear: 34, waits: 3,
    parts: 13, open: 1.2, mend: 2.6, mends: 0.09, thin: 0.72, bolt: { speed: 205, damage: 17, radius: 3.4, life: 2.8 },
    guns: 0.55, inside: 0.14, small: { speed: 220, damage: 5, radius: 0.8, life: 2.2 },
    // Its bow opens, lit from amidships forward for `tell`, and fires `shots` slugs `gap` apart the way it points, or up to `lean` off it, its aim taken for the last `lock`.
    bow: { ahead: 0.8, tell: 1.7, lock: 0.45, lean: 0.5, shots: [2, 3], gap: 0.4, bolt: { speed: 270, damage: 26, radius: 4.5, life: 2.4 } },
    // So `many` of its drones on the side of it that faces its mark light for `tell`, then dive one after another, `gap` apart: no more than `share` of those it has left.
    stream: { tell: 0.9, gap: 0.17, many: [9, 14], share: 0.13 },
    // It comes round at `turn` to where its mark will be (going no faster than `leads`: a boost is past what it reckons with), engines up, for `tell` at the least and `settles` more than the turn takes, the longer the nearer you are (its bow is half a length nearer); then it drives there at `speed`, bending no
    // faster than `bends`, till it is by, or for `runs` at the most: `damage` once to a ship its hull meets, where a drone of it is still within `near`.
    drive: { tell: 1.8, settles: [0.6, 1.3], turn: 1.1, speed: 148, runs: 4.5, bends: 0.12, leads: 50, damage: 34, near: 24 },
    // Its first attack and every `every`th: what stands off its frames draws together in `forms` into a great gun on its deck, side-on to its mark, swings on it in `swings` (`turn` at the
    // most, radians a second), lights from breech to muzzle for `gathers`, and throws `shells` of its drones, `gap` apart, at `speed`, each bending after its mark no faster than `bends` (and reckoning with a mark no faster than `leads`: a boost is past it) for `life`
    // at most. One that comes within `arms` of a ship of yours holds its line, its light quickening for `quick`, or till it is within `touch`; then it bursts: `damage` to all of yours within
    // `radius`. Then it flies home. With `breaks` of the gun's drones shot away it scatters.
    cannon: { every: 3, forms: 1.5, swings: 1.1, gathers: 1.1, turn: 1.7, shells: [4, 5], gap: 0.42, speed: 170, leads: 50, bends: 0.6, life: 3.6, arms: 95, quick: 0.55, touch: 14, radius: 42, damage: 14, breaks: 0.2, reach: 520, top: 300, accel: 1100 },
  },
  // With nobody hidden the command drones last longer under heavy fire, so that no way of its fight is the short one: each of four from the start, and the last of three once it is
  // alone (as long as a fourth does). So many times its hull, and what of it a second lands freely and before it hardens, and where it seals (staying.js); and of four, those left are sealed for `shuts` as one falls.
  braced: { four: { times: 0.85, knee: 0.04, free: 0.03, marks: [0.5], shuts: 4 }, three: { times: 3.3, knee: 0.02, free: 0.02, marks: [0.5, 0.2] } },
  // With three and no more, `share` of its drones again come in to its last one: half as the second falls, half as it is down to half its hull, from both sides of it
  // as you look at it (`side` radians off the way you look) and `off` from it, in two files, each drone `apart` behind the one before. It is sealed for `seals` as they come.
  swell: { share: 1 / 3, off: 400, side: 1.2, apart: 8, seals: 6 },
  pairAfter: 2.5,                          // with two left and two shapes at once, the second begins so long after the first
  wallNeeds: 50,                           // the wall needs so many drones
  bump: { damage: 4, every: 0.125 },       // a drone you fly into dies, and hurts you
  drift: { last: [1.2, 5], news: 120 }, // a leaderless drone's seconds adrift, and how fast the news reaches it
});

/**
 * The ways its fight goes (the owner, 29 December: "so we aren't always 'surprised' by the fourth"), and how often each: three command drones and
 * a fourth that hides till they are down; four from the start, each with its own drones; three and no more. Which bodies it has (see the world's embody), beside its role's.
 */
export const WAYS = Object.freeze({
  surprise: Object.freeze({ odds: 0.5, bodies: {} }),
  four: Object.freeze({ odds: 0.25, bodies: { last: null, at: [[-90, 0, 0], [0, 40, 0], [90, 0, 0], [0, 40, 60]] } }),
  three: Object.freeze({ odds: 0.25, bodies: { last: null } }),
});
/** The way of a fight whose own draw is `x` (0 to 1). */
export function wayOf(x) {
  for (const [way, { odds }] of Object.entries(WAYS)) if ((x -= odds) < 0) return way;
  return 'three';
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/** How many drones it has at sector `s`. */
export function droneCount(s) {
  const d = SWARM.drones;
  if (s <= d[0][0]) return d[0][1];
  for (let i = 1; i < d.length; i++) if (s <= d[i][0]) return Math.round(lerp(d[i - 1][1], d[i][1], (s - d[i - 1][0]) / (d[i][0] - d[i - 1][0])));
  return d[d.length - 1][1];
}

const CELL = 30, BUCKETS = 512, DUE = 64;
const UP = new Vector3(0, 1, 0), ALT = new Vector3(1, 0, 0), BACK = new Vector3(0, 0, -1);
const AXES = [new Vector3(0.25, 1, 0.1), new Vector3(1, 0.25, 0.35), new Vector3(-0.55, 0.35, 1)].map((v) => v.normalize()); // a guns ring's, a command drone's each
const _a = new Vector3(), _b = new Vector3(), _c = new Vector3(), _dir = new Vector3(), _slot = new Vector3(), _lead = new Vector3(), _p = new Vector3(), _v = new Vector3(), _q = new Quaternion();
const _u = new Vector3(), _r = new Vector3(), _s = new Vector3(); // the run's own, used inside place()

/** Rights and ups square to `f` (a unit vector). */
function frameOf(f, right, up) {
  right.crossVectors(Math.abs(f.y) > 0.95 ? ALT : UP, f).normalize();
  up.crossVectors(f, right).normalize();
}

/** Whether a place in the warship is of the stretch of its side that parts. */
const parts = ({ x, y, z, spare }, deep) => spare === 0 && Math.abs(x) > 9 && Math.abs(y) < 0.9 * deep && Math.abs(z) < 45;

const keyOf = (x, y, z) => ((x + 512) & 1023) | (((y + 512) & 1023) << 10) | (((z + 512) & 1023) << 20);
const bucketOf = (key) => Math.imul(key, 0x9e3779b1) >>> 23;
const anywhere = () => true;
const SHAPES = Object.freeze(['wall', 'guns', 'run', 'spear', 'cage', 'drill']), GOLDEN = 2.399963;
/** What comes beside each shape in the fourth's rounds: some of its own to ram, or the few that clamp on. */
const ROUNDS = Object.freeze({ wall: 'rams', guns: 'clamps', run: 'clamps', spear: 'rams', drill: 'rams' });
/** Where its warship turns when its mark would have the same again: no one place about it is safe for long. */
const INSTEAD = Object.freeze({ side: 'drive', bow: 'stream', stream: 'drive', drive: 'stream' });
/** Where on a hull those that clamp on hold, each its own, in shares of its size. */
const GRIPS = [[0, -1, 0.3], [1.1, -0.5, 0.1], [-1.1, -0.5, 0.1], [0.6, -0.95, -0.9], [-0.6, -0.95, -0.9]].map((v) => new Vector3(...v));
const NOTHING = Object.freeze([]), EARLIER = Object.freeze([2 / 3, 1 / 3]), LATER = Object.freeze([1 / 4]), FOURTHS = Object.freeze([3 / 4, 1 / 2, 1 / 4]);

/**
 * The Swarm of boss `boss` (its bodies the three command drones or the four, arrived or arriving), whose fight goes `way` (see WAYS), at sector `sector`, its draws from
 * `rng`, its own stream. `io` is what it needs of the world: `rocks` (the field's), `damageScale(boss)`, `harm(id,
 * amount)` (what your side did to it, for whom it goes for), `hurt(ship, amount, dir)` (it meets a ship), `goesOff(o, at)` (a shot
 * with a blast goes off) and `emit(event)`.
 */
export function createDroneSwarm(sim, boss, { sector, rng, io, way = 'surprise' }) {
  const S = SWARM, flock = droneCount(sector), swell = way === 'three' ? 2 * Math.round((flock * S.swell.share) / 2) : 0, N = flock + swell, K = boss.split.bodies.length, player = sim.player, tough = sim.difficulty.hull;
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N); // where each drone is…
  const ox = new Float32Array(N), oy = new Float32Array(N), oz = new Float32Array(N); // …was a step ago…
  const vx = new Float32Array(N), vy = new Float32Array(N), vz = new Float32Array(N); // …and how it moves
  const hp = new Float32Array(N), wait = new Float32Array(N), thrown = new Float32Array(N); // hull; seconds till it leaves for its place; seconds it is thrown off it
  const jx = new Float32Array(N), jy = new Float32Array(N), jz = new Float32Array(N); // its own stray
  const tell = new Float32Array(N), fuse = new Float32Array(N); // its gun's light, 0 to 1; adrift, its seconds till it breaks up
  const news = new Float32Array(N); // adrift, its seconds till the news reaches it and its lights go out; below 0, how long they have been out
  const told = new Float32Array(N); // how long its gun has been lit without a break: it fires only after the whole tell
  const state = new Uint8Array(N), wing = new Uint8Array(N), rank = new Uint16Array(N); // 0 dead, 1 flying, 2 adrift, 3 in its cell on the launch ship, 4 ramming, 5 coming to clamp on, 6 clamped on, 7 thrown by the warship's cannon; whose; its place in the shape
  const joins = new Uint8Array(N); // on its way to the command drone that has taken it over
  const calls = new Float32Array(N); // as the warship goes up: seconds till it is called to its place
  const placed = new Uint8Array(N); // in the warship: whether it is up with its place
  const dive = new Float32Array(N), rammed = new Int32Array(N); // ramming: its seconds of dive left, 0 till it dives; its mark's id, 0 you
  const lists = [0, 1, 2, 3].map(() => new Uint16Array(N)), counts = [0, 0, 0, 0]; // each wing's drones in the shape
  // The grid your fire asks: each bucket's first drone, each drone's next and its cell.
  const head = new Int32Array(BUCKETS), next = new Int32Array(N), cellOf = new Int32Array(N), found = new Int32Array(N);
  const nearest = new Int32Array(S.blastMost), nearestD = new Float32Array(S.blastMost);
  // Shots to come: a gun lights, and `tell` later it fires, if it still stands in its place.
  const dueI = new Int32Array(DUE), dueAt = new Float32Array(DUE), dueBolt = new Array(DUE).fill(null);
  let due = 0;

  const s = {
    N, px, py, pz, ox, oy, oz, vx, vy, vz, state, wing, rank, tell, thrown, hp, news, dive, placed,
    plan: way, flock, time: 0, alive: flock, killed: 0, shots: 0, done: false, spent: false, bound: new Vector3(), reach: 0,
    commands: [], used: { wall: 0, guns: 0, run: 0, spear: 0, cage: 0, drill: 0 }, boss,
    launch: null, // the ship that brings it (launchship.js), till it has gone
    paths: [], // the bombing run's, a wing's each
    fourth: null, wakes: null, // the last command drone, once the third is down, and the clock from then till it flies them (null past that)
    woke: Infinity, // when it woke
    ship: null, // at half its hull, that warship: droneship.js's plan of it, who stands where in it, and its guns
  };
  /** A shape in flight, of the wings in `wings`: what it is, its clock, its middle and frame, and whom it is for (`attack`, the shared rule's name for it). */
  const formation = (attack) => ({
    attack, wings: [], shape: 'arrive', act: 'form', t: 0, over: LAUNCH.gone, guarded: null, mark: null, called: -Infinity, // when it was last told to change
    at: new Vector3(), way: new Vector3(0, 0, 1), right: new Vector3(1, 0, 0), up: new Vector3(0, 1, 0),
    drift: new Vector3(), markPos: new Vector3(), markVel: new Vector3(), beat: 0, phase: 0, litX: 0, litY: 0,
    gap: new Vector3(0, 0, -1), gapRight: new Vector3(), gapUp: new Vector3(), radius: 0, // the cage's way out and its size
    youMet: false, mateMet: false, // the spear has met each, this charge
    spun: 0, chewed: 0, chews: null, past: null, points: 0, // the drill: how far round it is, the rock in its teeth and for how long, and how many drones its point began with
  });
  // The first shape is the Swarm's own (what is read of `shape`, `at` and the rest); with two command drones left a second
  // flies beside it (`pair`), each of one wing (with four left, of two).
  Object.assign(s, formation('shape'));
  s.wings.push(...boss.split.bodies.keys());
  s.second = formation('shape2');
  const forms = [s, s.second], formOf = [s, s, s, s];
  let bumped = 0, rocksIn = 0, ramIn = 0, queued = 0;
  const rocks = [], kIn = [0, 0, 0, 0], weights = new Float64Array(SHAPES.length);
  const flew = [null, null, null, null]; // what each wing flew last, but a Defend
  s.formOf = formOf; // the shape each wing flies
  const clamps = { drones: [], who: null, mate: undefined, t: 0, spots: [], on: 0, shake: 0, roll: 0, held: 0, was: new Quaternion() }; // the few that clamp on: whom they are for, their clock, and where each holds
  let clampIn = S.latch.first;
  s.clamps = clamps;
  const bursts = []; // lit, not yet diving: `{ t, drones, mate }`
  s.pair = false;
  let changed = false, covered = false; // it has changed shape, and flown a Defend
  s.paths = [0, 1, 2, 3].map(() => ({ head: new Vector3(), dive: new Vector3(), exit: new Vector3(), side: 1, starts: 0, length: 0, dived: false, said: false, dropped: 0 }));

  const command = (ship, w) => {
    const c = { ship, w, lit: 0, bare: false, defended: false, rides: true, pos: ship.flight.position.clone(), vel: new Vector3(), fell: false, sights: null };
    c.sights = (f) => f.position.distanceTo(c.pos) < S.guns.reach; // its drones' guns reach so far
    return c;
  };
  s.commands = boss.split.bodies.map(command);
  /** A command drone's hull `dmg` made as strong as this way of the fight has it, what it has lost of it kept as a share. */
  function brace(dmg) {
    const { times, shuts, ...holds } = S.braced[way];
    dmg.hull *= times;
    dmg.hullMax *= times;
    Object.assign(dmg.staying, { full: dmg.hullMax, ...holds });
  }
  if (way === 'four') for (const b of boss.split.bodies) brace(b.dmg);

  // Side-on to where it looks, its bow to one hand or the other.
  s.launch = createLaunchShip(flock, boss.flight.position, _q.setFromAxisAngle(UP, rng.chance(0.5) ? Math.PI / 2 : -Math.PI / 2).premultiply(boss.flight.quaternion), boss.side);
  const strays = (i) => { // its own stray
    const a = rng.range(0, 6.283), z = rng.range(-1, 1), r = Math.sqrt(1 - z * z);
    jx[i] = r * Math.cos(a); jy[i] = r * Math.sin(a); jz[i] = z;
  };
  let known = flock; // so many have come at all
  for (let i = 0; i < flock; i++) {
    wing[i] = i % K;
    state[i] = 3;
    hp[i] = S.hull * tough;
    s.launch.cell(i, _p);
    px[i] = ox[i] = _p.x;
    py[i] = oy[i] = _p.y;
    pz[i] = oz[i] = _p.z;
    strays(i);
  }
  // What it does that is to be heard (`what`), each where it is (`pos`) and for how long (`lasts`; an order has none): its launch ship
  // jumping in, a rack of it beginning to empty (`rack`, 0 the bow's) and its jumping out; its drones' lights going out in
  // a wave from a command drone that fell (`last`: the end of it); and an order to `change` shape.
  // The rest is its attacks: `mate`, when one is meant for a wingman.
  const say = (what, pos, more) => io.emit({ type: 'swarm', what, pos: pos.clone(), ...more });
  say('jumpIn', s.launch.flight.position, { lasts: HYPERSPACE_TIME });
  for (const c of s.commands) {
    c.ship.brought = s.launch; // drawn sliding in with it
    ride(c);
  }
  s.at.copy(boss.flight.position);
  s.bound.copy(s.at);
  s.reach = 200;

  let living = K;
  const clumsy = () => (s.fourth ? 0 : Math.max(0, 3 - living));
  const stage = () => (living === 4 ? 3 : Math.min(2, clumsy()));
  /** Whether the last command drone is yet to show itself: the third's fall is not the end. */
  const more = () => !s.fourth && Boolean(boss.split.last);
  const countLiving = () => {
    living = 0;
    for (const c of s.commands) if (!c.fell) living++; // (of several down at one blow, each falls in its turn: see commandDown)
    for (const F of forms) {
      let k = 0;
      for (const w of F.wings) if (s.commands[w].ship.alive) kIn[w] = k++;
    }
  };
  /** The living wings `F` flies. */
  const size = (F) => F.wings.reduce((n, w) => n + (s.commands[w].ship.alive ? 1 : 0), 0);
  /** `F` flies the wings `wings`. */
  function take(F, wings) {
    F.wings.length = 0;
    for (const w of wings) {
      F.wings.push(w);
      formOf[w] = F;
    }
    countLiving();
  }

  /** Where you are to it: where you were last seen, while it cannot see you. */
  const youAt = () => (player.unseen ? sim.lastSeen : player.flight.position);

  /** Every drone flying takes its place in the shape to come, its neighbours still beside it; the farther back, the later it leaves. */
  function deal(F, slow) {
    for (const w of F.wings) counts[w] = 0;
    for (let i = 0; i < N; i++) if (state[i] === 1 && formOf[wing[i]] === F) lists[wing[i]][counts[wing[i]]++] = i;
    for (const w of F.wings) for (let j = 0; j < counts[w]; j++) {
      const i = lists[w][j];
      rank[i] = j;
      wait[i] = (j / counts[w]) * 0.75 * slow + rng.range(0, 0.12);
      told[i] = 0;
      joins[i] = 0;
    }
  }

  function face(F, from, to) {
    F.way.copy(to).sub(from);
    if (F.way.lengthSq() < 1e-6) F.way.set(0, 0, 1);
    F.way.normalize();
    frameOf(F.way, F.right, F.up);
  }

  // ---- whom a shape is for: the shared rule for bosses (bossquarry.js)
  const asked = { seen: true, may: anywhere, held: true };
  /** Where the ship `F`'s shape is on is now, into its `markPos` and `markVel`; unseen, where you were last seen. */
  function findMark(F) {
    asked.seen = player.alive && !player.unseen;
    const who = markFor(boss, sim, F.attack, asked);
    F.mark = who;
    if (who) {
      F.markPos.copy(who.flight.position);
      F.markVel.copy(who.flight.velocity);
    } else {
      F.markPos.copy(sim.lastSeen);
      F.markVel.set(0, 0, 0);
    }
  }

  const mateOf = (who) => (who === player ? undefined : who.id);
  /** One blow of your side's at `pos`, before which `was` drones had fallen. */
  const sayHit = (pos, was) => say('hit', pos, { downed: s.killed - was });

  /** How many of `F`'s drones fly under it. */
  const strength = (F) => {
    let n = 0;
    for (let i = 0; i < N; i++) if (state[i] === 1 && formOf[wing[i]] === F) n++;
    return n;
  };

  /**
   * What `F` flies next: never what a wing of it flew last, the one it has used least and that suits what its mark is doing. Never what
   * flies beside it, and the cage, which takes every wing, never beside anything. A wing too thin for a wall or a
   * spear has only the guns and the run: with the other one flown beside it, it flies its own again.
   */
  function choose(F) {
    const pace = F.markVel.length() / sim.playerParams.maxSpeed, far = F.markPos.distanceTo(s.bound) > 420, slow = pace < 0.7;
    const held = clamps.drones.length > 0 && clamps.who === F.mark, flown = (shape) => F.wings.some((w) => flew[w] === shape), has = strength(F), beside = s.pair ? (F === s ? s.second : s).shape : null;
    weights[0] = has >= S.wallNeeds ? 1.1 + (pace > 0.8 ? 0.8 : 0) + (far ? 1 : 0) : 0;
    weights[1] = 1 + (pace < 0.8 ? 0.5 : 0);
    weights[2] = 1 + (far ? 0.6 : 0);
    weights[3] = has >= S.spear.needs && !flown('cage') && !held ? 0.9 + (slow ? 1 : 0) : 0;
    weights[4] = has >= S.cage.needs && (living === 3 || s.fourth) && !flown('spear') && player.alive && !(clamps.drones.length > 0 && clamps.who === player) ? 0.9 + (slow ? 0.8 : 0) : 0;
    weights[5] = has >= S.drill.needs && changed && !held ? 0.9 + (slow ? 0.5 : 0) + (behindRock(F.markPos) ? 1.5 : 0) : 0;
    let sum = 0;
    for (let i = 0; i < SHAPES.length; i++) sum += weights[i] = flown(SHAPES[i]) || SHAPES[i] === beside ? 0 : weights[i] / (1 + 1.5 * s.used[SHAPES[i]]);
    let x = rng.next() * sum;
    for (let i = 0; i < SHAPES.length; i++) if (weights[i] > 0 && (x -= weights[i]) <= 0) return SHAPES[i];
    return beside === 'guns' ? 'run' : 'guns';
  }

  /** Whether a rock stands between the swarm and `pos`, near it. */
  function behindRock(pos) {
    _a.copy(s.bound).sub(pos);
    const far = Math.min(140, _a.length());
    _a.normalize();
    return io.rocks.some((r) => {
      if (!r.alive || r.radius < 6) return false;
      const along = clamp(_b.copy(r.pos).sub(pos).dot(_a), 0, far);
      return _b.addScaledVector(_a, -along).lengthSq() < r.radius * r.radius;
    });
  }

  /** The bombing run's loops: one to each of `F`'s command drones, out where the swarm is, round its mark. */
  function plotRuns(F) {
    const R = S.run;
    _dir.copy(s.bound).sub(F.markPos);
    if (_dir.lengthSq() < 1) _dir.copy(BACK).applyQuaternion(player.flight.quaternion);
    _dir.normalize();
    frameOf(_dir, _a, _b);
    for (const c of s.commands) {
      if (!c.ship.alive || formOf[c.w] !== F) continue;
      const p = s.paths[c.w], k = kIn[c.w], turn = (k / size(F)) * Math.PI * 2 + rng.range(-0.3, 0.3);
      p.head.copy(F.markPos).addScaledVector(_dir, R.away).addScaledVector(_a, Math.cos(turn) * 130).addScaledVector(_b, 45 + Math.sin(turn) * 80);
      p.side = rng.chance(0.5) ? 1 : -1;
      p.starts = k * R.gap;
      p.dived = p.said = false;
      p.dropped = 0;
    }
  }

  /** Path `p`'s dive line, drawn as it begins: past where its mark will be. */
  function aimRun(F, p) {
    const R = S.run, t = p.head.distanceTo(F.markPos) / R.speed;
    _a.copy(F.markPos).addScaledVector(F.markVel, t * 0.85);
    frameOf(_dir.copy(_a).sub(p.head).normalize(), _b, _c);
    _a.addScaledVector(_b, p.side * R.off).addScaledVector(_c, R.off * 0.35);
    p.dive.copy(_a).sub(p.head);
    p.length = p.dive.length();
    p.dive.normalize();
    p.exit.copy(p.dive).multiplyScalar(0.55).addScaledVector(_b, p.side * 0.75).addScaledVector(_c, 0.55).normalize();
    p.dived = true;
  }

  /** The point `u` along path `p`, into `out`: under 0 (or before it dives) round and round where it gathers, nose to tail. */
  function along(F, p, u, out) {
    if (!p.dived || u < 0) {
      const R = S.run.loop, turn = u / R;
      frameOf(_u.copy(F.markPos).sub(p.head).normalize(), _r, _s);
      return out.copy(p.head).addScaledVector(_r, Math.sin(turn) * R).addScaledVector(_s, R - Math.cos(turn) * R);
    }
    if (u <= p.length) return out.copy(p.head).addScaledVector(p.dive, u);
    const past = u - p.length, bend = Math.min(1, past / 130);
    return out.copy(p.head).addScaledVector(p.dive, p.length + past * (1 - 0.5 * bend)).addScaledVector(p.exit, past * bend * 0.8);
  }

  /** The cage's opening: a little off your nose, where you can see it. */
  function openGap(F) {
    _a.copy(BACK).applyQuaternion(player.flight.quaternion);
    frameOf(_a, _b, _c);
    const round = rng.range(0, Math.PI * 2), off = rng.range(0.7, 1.3);
    F.gap.copy(_a).multiplyScalar(Math.cos(off)).addScaledVector(_b, Math.sin(off) * Math.cos(round)).addScaledVector(_c, Math.sin(off) * Math.sin(round));
    frameOf(F.gap, F.gapRight, F.gapUp);
  }

  /** `F` begins `shape` (or, with no shape given, the next): its command drones lit, its drones given their places. */
  function beginForm(F, shape = null, guarded = null) {
    spend(boss, F.attack);
    findMark(F);
    shape ??= choose(F);
    if (shape === 'cage') { // only ever yours, whoever the rule picked
      spend(boss, F.attack);
      F.mark = player;
      F.markPos.copy(youAt());
    }
    if (shape !== 'defend') {
      s.used[shape]++;
      for (const w of F.wings) flew[w] = shape;
    }
    F.shape = shape;
    F.act = 'form';
    F.t = 0;
    F.called = s.time;
    F.guarded = guarded;
    F.over = shape === 'defend' ? S.defend.form + 0.25 * clumsy() : S.form[clumsy()];
    F.beat = 0;
    F.phase = 0;
    unwarn(F);
    deal(F, shape === 'defend' ? 0.35 : 1 + 0.25 * clumsy());
    F.drift.set(0, 0, 0);
    const { at, markPos } = F;
    if (shape === 'wall') { // across its mark's way
      _dir.copy(F.markVel);
      if (_dir.lengthSq() < 100) _dir.copy(BACK).applyQuaternion((F.mark ?? player).flight.quaternion);
      _dir.normalize();
      _a.copy(s.bound).sub(markPos).normalize();
      if (_dir.dot(_a) < 0.2) _dir.lerp(_a, 0.5).normalize(); // it is leaving: round ahead of it, by the near side
      at.copy(markPos).addScaledVector(_dir, S.wall.off + 40);
      face(F, at, markPos);
    } else if (shape === 'spear') {
      _dir.copy(s.bound).sub(markPos);
      if (_dir.lengthSq() < 1) _dir.copy(BACK);
      at.copy(markPos).addScaledVector(_dir.normalize(), S.spear.off + 40);
      face(F, at, markPos);
      F.youMet = F.mateMet = false;
    } else if (shape === 'drill') {
      _dir.copy(s.bound).sub(markPos);
      if (_dir.lengthSq() < 1) _dir.copy(BACK);
      at.copy(markPos).addScaledVector(_dir.normalize(), S.drill.off);
      face(F, at, markPos);
      F.spun = F.chewed = 0;
      F.chews = null;
      F.past = null;
    } else if (shape === 'run') {
      plotRuns(F);
      at.copy(markPos);
    } else if (shape === 'cage') {
      openGap(F);
      F.radius = S.cage.from;
      at.copy(markPos);
    } else if (shape === 'guns') at.copy(markPos);
    else at.copy(guarded.pos);
    const first = shape === 'defend' ? !covered : !changed; // the comms say the first of each (see messages.js)
    if (shape === 'defend') covered = true;
    else changed = true;
    if (!guarded) for (const c of s.commands) if (formOf[c.w] === F) c.lit = F.over + S.lit;
    say('change', at, { shape, first, id: s.commands.find((c) => c.ship.alive && formOf[c.w] === F)?.ship.id, ...(shape === 'drill' ? { mate: mateOf(F.mark ?? player), fresh: s.used.drill === 1 } : null) }); // a command drone calls it
  }

  /** The wings with their command drones, in order. */
  const livingWings = () => s.commands.filter((c) => !c.fell).map((c) => c.w);
  /** Every living wing back under the one shape, and nothing flying beside it. */
  function gatherUp() {
    if (s.pair) {
      s.pair = false;
      spend(boss, s.second.attack);
      unwarn(s.second);
    }
    take(s.second, []);
    for (let w = 0; w < K; w++) formOf[w] = s;
    take(s, livingWings());
  }

  /**
   * The Swarm as one begins `shape` (or the next). With four command drones or two left, and none of its drones still coming to
   * ram, its wings part instead, each to fly its own, the second a little after the first. With one, it throws some of its
   * own at you as it changes, while it keeps enough to Defend.
   */
  function begin(shape = null, guarded = null) {
    gatherUp();
    const wings = livingWings();
    if (!shape && wings.length % 2 === 0 && queued === 0 && bursts.length === 0) {
      s.pair = true;
      s.second.shape = 'loose'; // nothing flies beside the first yet
      take(s, wings.filter((_, k) => k % 2 === 0));
      take(s.second, wings.filter((_, k) => k % 2));
      beginForm(s);
      beginForm(s.second);
      s.second.over += S.pairAfter;
      return;
    }
    if (wings.length === 1 && !guarded && !s.fourth) throwOwn(wings[0]);
    beginForm(s, shape, guarded);
    if (!s.fourth && !(way === 'three' && wings.length === 1 && s.commands[wings[0]].defended)) return; // the last of three, at half its hull, fights on as a fourth would
    if (s.fourth && ROUNDS[s.shape] === 'rams') throwOwn(3);
    clampIn = ROUNDS[s.shape] === 'clamps' ? 0 : Infinity;
  }

  /** How far back from the drill's point its `n`th drone of `M` stands, 0 to 1. */
  const drillAlong = (n, M) => (Math.floor(n / 3) + 0.5) / Math.ceil(M / 3);

  /** Drone `j` of `m` of wing `w` (the `k`th of `living`): its place in the shape now, into `out`. `j` -1: its command drone's own. */
  function place(F, k, j, m, w, out) {
    const { at, way, right, up } = F, wings = Math.max(1, size(F));
    switch (F.shape) {
      case 'wall': {
        const g = S.wall.gap, cells = Math.ceil(m / 2), wide = Math.max(2, Math.round(Math.sqrt(cells / 1.15))), high = Math.ceil(cells / wide);
        const x0 = (k - (wings - 1) / 2) * (wide * g + g * 0.35);
        if (j < 0) return out.copy(at).addScaledVector(right, x0).addScaledVector(up, (k % 2 ? 0.8 : -0.6) * g).addScaledVector(way, -20);
        const c = j >> 1, row = Math.floor(c / wide), col = row % 2 ? wide - 1 - (c % wide) : c % wide, back = j % 2;
        const x = x0 + (col - (wide - 1) / 2 + back * 0.5) * g, y = (row - (high - 1) / 2 + back * 0.5) * g;
        return out.copy(at).addScaledVector(right, x).addScaledVector(up, y).addScaledVector(way, x * x * 0.0016 - back * 9);
      }
      case 'guns': {
        if (s.fourth && j >= 0) { // the fourth flies all three rings
          k = w = j % 3;
          j = Math.floor(j / 3);
          m = Math.ceil(m / 3);
        }
        const r = S.guns.radius + 14 * k, axis = AXES[w % 3], a = ((j < 0 ? m * 0.5 : j) / m) * Math.PI * 2 * 0.96 + s.time * S.guns.spin * (k % 2 ? -1 : 1) + k;
        frameOf(axis, _a, _b);
        const two = j < 0 ? 0 : j % 2 ? 4.5 : -4.5;
        return out.copy(at).addScaledVector(_a, Math.cos(a) * (r + two)).addScaledVector(_b, Math.sin(a) * (r + two)).addScaledVector(axis, j < 0 ? 9 : (j % 4 < 2 ? 5 : -5));
      }
      case 'run': {
        const p = s.paths[w], held = F.act === 'hold' && F.t >= p.starts, back = (j < 0 ? Math.ceil(m / 3) + 1 : Math.floor(j / 3)) * 10.5;
        const u = held && p.dived ? (F.t - p.starts) * S.run.speed - back : -back - ((s.time * 60) % (S.run.loop * Math.PI * 2));
        along(F, p, u, out);
        if (j < 0) return out;
        const o = (j % 3) * 2.094 + back * 0.03;
        frameOf(_u.copy(p.dived ? p.dive : way), _r, _s);
        return out.addScaledVector(_r, Math.cos(o) * 7).addScaledVector(_s, Math.sin(o) * 7);
      }
      case 'spear': {
        const P = S.spear;
        if (j < 0) return out.copy(at).addScaledVector(way, -P.long - 16 - 12 * k).addScaledVector(right, (k - (wings - 1) / 2) * 16);
        const n = j * wings + k, q = n >> 2, u = (q + 0.5) / Math.ceil((m * wings) / 4); // four flat vanes that meet in a point
        const z = Math.sqrt(u) * P.long, r = 2 + P.wide * Math.sqrt(u) * ((q * 0.618) % 1), a = (n % 4) * (Math.PI / 2) + s.time * 0.45;
        return out.copy(at).addScaledVector(way, -z).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
      }
      case 'drill': { // three threads round a cone, each two deep
        const D = S.drill;
        if (j < 0) return out.copy(at).addScaledVector(way, -D.long - 18 - 12 * k).addScaledVector(right, (k - (wings - 1) / 2) * 18);
        const n = j * wings + k, u = drillAlong(n, m * wings), r = 2 + D.wide * u * (n % 6 < 3 ? 1 : 0.78), a = (n % 3) * 2.094 - u * D.turns * Math.PI * 2 + F.spun;
        return out.copy(at).addScaledVector(way, -u * D.long).addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
      }
      case 'cage': { // a ball about its opening, so the way out holds still while the rest turns
        const M = m * wings, n = (j < 0 ? m * 0.5 : j) + k * m, lip = Math.cos(S.cage.gap);
        const z = lip - ((lip + 1) * (n + 0.5)) / M, r = Math.sqrt(1 - z * z), a = n * GOLDEN + s.time * 0.22, R = j < 0 ? F.radius + 13 : F.radius;
        return out.copy(at).addScaledVector(F.gap, z * R).addScaledVector(F.gapRight, Math.cos(a) * r * R).addScaledVector(F.gapUp, Math.sin(a) * r * R);
      }
      case 'defend': {
        const g = F.guarded;
        if (j < 0) {
          if (w === g.w) return out.copy(at);
          _a.copy(g.pos).sub(youAt()).normalize();
          frameOf(_a, _b, _c);
          return out.copy(at).addScaledVector(_a, 52).addScaledVector(_b, k % 2 ? 26 : -26);
        }
        const D = S.defend, M = m * wings, n = j + k * m, inside = n % 3 === 0;
        const shell = inside ? D.inner : D.outer * Math.max(0.75, Math.sqrt(M / 180)), q = inside ? n / 3 : n - n / 3, Q = inside ? M / 3 : (2 * M) / 3;
        const z = clamp(1 - (2 * (q + 0.5)) / Q, -1, 1), r = Math.sqrt(1 - z * z), a = Math.acos(z) * Math.sqrt(Q * Math.PI) + s.time * (inside ? -0.9 : 0.6);
        return out.copy(at).addScaledVector(ALT, Math.cos(a) * r * shell).addScaledVector(UP, z * shell).addScaledVector(BACK, -Math.sin(a) * r * shell);
      }
      case 'ship': {
        const { slots, opens, deep } = s.ship;
        if (j < 0) return out.copy(at).addScaledVector(up, -1);
        if (slots[j].spare < 0) return out.copy(at).addScaledVector(right, slots[j].x).addScaledVector(up, slots[j].y).addScaledVector(way, slots[j].z);
        const { x, y, z } = slots[j], amid = parts(slots[j], deep) ? opens[x > 0 ? 0 : 1] : 0; // that side parts amidships
        const wide = 1 + 1.3 * opens[2] * clamp((z / s.ship.length - 0.2) / 0.25, 0, 1); // its bow opens
        return out.copy(at).addScaledVector(right, x * wide).addScaledVector(up, y * wide).addScaledVector(way, z + Math.sign(z || 1) * amid * S.ship.parts * (1 - Math.abs(z) / 60));
      }
      default: return out.copy(at);
    }
  }

  // ---- its guns
  const fit = (i) => state[i] === 1 && thrown[i] <= 0;
  /** Whether drone `i` is stunned, by an EMP: thrown for longer than any hit throws one. */
  const stunned = (i) => thrown[i] > S.thrown * 1.5;

  /** Drone `i` fires `bolt` along `dir`. */
  function shoot(i, dir, bolt) {
    _p.set(px[i], py[i], pz[i]);
    _v.copy(dir).multiplyScalar(bolt.speed);
    const source = s.commands[wing[i]].ship.id;
    if (!sim.projectiles.spawn({ pos: _p, vel: _v, damage: bolt.damage * io.damageScale(boss), owner: 'enemy', life: bolt.life, radius: bolt.radius, damageKind: 'energy', source })) return false;
    s.shots++;
    tell[i] = 1;
    return true;
  }

  /** Whom drone `i`'s gun is on, or null with nobody it can see. */
  function gunMark(i) {
    const who = formOf[wing[i]].shape === 'cage' ? player : s.commands[wing[i]].ship.ai.quarry ?? player; // the cage is only yours
    return who.alive && !who.unseen ? who : null;
  }
  /** Whether a gun lit now fires, `seconds` on, before the shape breaks up. */
  const held = (F) => S[F.shape].hold * (F.shape === 'run' || F.shape === 'defend' || F.shape === 'drill' ? 1 : s.fourth ? S.wake.hold : S.stage.hold[stage()]);
  const intime = (F, seconds) => F.t + seconds < held(F);
  /** Drone `i`'s gun lights, to fire after `seconds`. */
  function sayLight(i, seconds) {
    const who = gunMark(i);
    if (who) say('light', droneAt(i, _p), { mate: mateOf(who) });
  }

  /** Drone `i` fires `bolt` at its command drone's mark, led. */
  function shootAtMark(i, bolt) {
    const who = gunMark(i);
    if (!who) return;
    _p.set(px[i], py[i], pz[i]);
    const to = leadTarget(_p, who.flight.position, who.flight.velocity, bolt.speed, _lead) ?? who.flight.position;
    if (shoot(i, _dir.copy(to).sub(_p).normalize(), bolt)) say('shot', _p);
  }

  /** Drone `i`, if it stands in its place, lights its gun to fire `bolt` after `seconds`. */
  function warn(i, bolt, seconds) {
    if (!intime(formOf[wing[i]], seconds)) return; // no gun lights that has no time to fire
    if (due >= DUE || !fit(i)) return;
    dueI[due] = i;
    dueAt[due] = s.time + seconds;
    dueBolt[due] = bolt;
    due++;
    sayLight(i, seconds);
  }

  /** `F`'s guns lit and not yet fired are put out. */
  function unwarn(F) {
    for (let k = due - 1; k >= 0; k--) {
      if (formOf[wing[dueI[k]]] !== F) continue;
      due--;
      dueI[k] = dueI[due];
      dueAt[k] = dueAt[due];
      dueBolt[k] = dueBolt[due];
    }
  }

  function fireDue() {
    for (let k = due - 1; k >= 0; k--) {
      const i = dueI[k], ready = fit(i);
      if (ready && s.time < dueAt[k]) {
        tell[i] = Math.max(tell[i], 1 - (dueAt[k] - s.time) / S.defend.tell);
        continue;
      }
      if (ready) shootAtMark(i, dueBolt[k]);
      due--;
      dueI[k] = dueI[due];
      dueAt[k] = dueAt[due];
      dueBolt[k] = dueBolt[due];
    }
  }

  // ---- what each shape does while it holds; true when it has done
  function holdWall(F, dt) {
    const W = S.wall, every = S.stage.wallEvery[stage()], { at, way, right, up, markPos, drift } = F;
    _a.copy(markPos).sub(at);
    const off = _a.dot(way), sx = _a.dot(right), sy = _a.dot(up), slide = Math.hypot(sx, sy);
    drift.copy(way).multiplyScalar(off > W.near ? W.close : 0);
    if (slide > 1) drift.addScaledVector(right, (sx / slide) * Math.min(W.slide, slide)).addScaledVector(up, (sy / slide) * Math.min(W.slide, slide));
    F.beat += dt;
    const cycle = F.beat % every, lighting = cycle > every - W.tell;
    if (off < -10) return true; // its mark is through it
    const lights = lighting && !F.phase;
    if (lights && !intime(F, every - cycle)) return false; // no gun lights that has no time to fire
    if (lights) { // the stretch that lights is the stretch that fires
      F.phase = 1;
      F.litX = sx; F.litY = sy;
    }
    const fire = !lighting && F.phase === 1;
    if (fire) F.phase = 0;
    if (!lighting && !fire) return false;
    const who = F.mark ?? player, blind = !who.alive || who.unseen; // it holds its fire at what it cannot see
    const shots = s.shots;
    _c.copy(at).addScaledVector(right, F.litX).addScaledVector(up, F.litY);
    let lit = 0;
    const glow = 0.25 + 0.75 * ((cycle - (every - W.tell)) / W.tell);
    for (let i = 0; i < N; i++) {
      if (formOf[wing[i]] !== F) continue;
      if (!fit(i) || blind) { told[i] = 0; continue; }
      const x = px[i] - at.x, y = py[i] - at.y, z = pz[i] - at.z;
      const u = x * right.x + y * right.y + z * right.z - F.litX, v = x * up.x + y * up.y + z * up.z - F.litY;
      const inside = u * u + v * v < W.patch * W.patch;
      if (lighting) {
        told[i] = inside ? told[i] + dt : 0;
        if (inside) {
          tell[i] = Math.max(tell[i], glow);
          lit++;
        }
      } else {
        if (inside && told[i] > W.tell - 2 * dt) shoot(i, way, W.bolt);
        told[i] = 0;
      }
    }
    if (lights && lit > 0) say('lights', _c, { mate: mateOf(who) });
    if (s.shots > shots) say('volley', _c, { mate: mateOf(who) });
    return false;
  }

  function holdGuns(F, dt) {
    const G = S.guns;
    F.drift.copy(F.markPos).sub(F.at).multiplyScalar(1.6).clampLength(0, 100);
    F.beat += dt;
    // so many shots a round of the light in all, however few drones are left and however many shapes share it
    const rings = size(F) * (s.pair ? 2 : 1), each = (ring) => Math.max(1, Math.round((ring * rings) / S.stage.shots[stage()])), run = (F.beat % G.sweep) / G.sweep, was = (((F.beat - dt) % G.sweep + G.sweep) % G.sweep) / G.sweep;
    for (const c of s.commands) { // a light runs round each ring; the drones it passes fire
      if (!c.ship.alive || formOf[c.w] !== F) continue;
      const list = lists[c.w], m = counts[c.w], step = each(m);
      for (let n = 0; n < m; n++) {
        const i = list[n];
        if (rank[i] % step) continue;
        if (!fit(i)) { told[i] = 0; continue; }
        const u = n / m, ahead = ((((u - run) % 1) + 1) % 1) * G.sweep;
        if (ahead < G.tell && intime(F, ahead)) { // no gun lights that has no time to fire
          if (told[i] === 0 && ahead > G.tell - 2 * dt) sayLight(i, G.tell);
          tell[i] = Math.max(tell[i], 1 - ahead / G.tell);
          told[i] += dt;
        }
        if (was <= run ? u > was && u <= run : u > was || u <= run) {
          if (told[i] > G.tell - 2 * dt) shootAtMark(i, G.bolt);
          told[i] = 0;
        }
      }
    }
    return false;
  }

  function holdDefend(F, dt) {
    const D = S.defend, g = F.guarded;
    F.drift.copy(g.pos).sub(youAt()).normalize().multiplyScalar(D.back); // it backs away with what it guards
    F.beat += dt;
    if (F.beat > D.every) {
      F.beat = 0;
      warn(Math.floor(rng.next() * known), D.bolt, D.tell);
    }
    return !g.ship.alive;
  }

  function holdRun(F) {
    const R = S.run, who = F.mark ?? player, blind = !who.alive || who.unseen, missiles = s.fourth ? S.wake.missiles : S.stage.missiles[stage()]; // (one long stream, the fourth's)
    let left = false;
    for (const c of s.commands) {
      if (!c.ship.alive || formOf[c.w] !== F) continue;
      const p = s.paths[c.w];
      if (F.t < p.starts) { left = true; continue; }
      if (!p.dived) aimRun(F, p);
      if (!p.said && !blind && p.dropped < missiles) { // or as soon as it sees its mark
        p.said = true;
        say('dive', p.head, { mate: mateOf(who) });
      }
      const run = (F.t - p.starts) * R.speed, list = lists[c.w], m = counts[c.w];
      if (run - (m / 3) * 10.5 < p.length + 120) left = true; // its tail is not yet by
      for (let n = 0; n < m; n++) if (fit(list[n])) tell[list[n]] = Math.max(tell[list[n]], 0.35); // the whole stream that dives shows it
      // So many drones apart, one lets a missile go.
      const first = Math.max(R.lead * R.speed, p.length - R.drop);
      while (p.dropped < missiles && run >= first + p.dropped * (m / 3 / missiles) * 10.5) {
        const i = blind ? -1 : bearer(list, m, Math.floor((p.dropped * m) / missiles), p.dive, who);
        if (i < 0 && !blind && run < p.length) break; // none flies straight and far enough off yet: it waits
        p.dropped++;
        if (i >= 0) launch(i, p.dive, who);
      }
    }
    return !left;
  }

  /** A drone of `list`'s `m`, from the `from`th on, that may let a missile go at `who`: on the dive line `dir`, far enough off; -1 none. */
  function bearer(list, m, from, dir, who) {
    const R = S.run, to = who.flight.position;
    for (let k = 0; k < m; k++) {
      const i = list[(from + k) % m];
      if (!fit(i) || gap2(i, to.x, to.y, to.z) < R.least * R.least) continue;
      const along = vx[i] * dir.x + vy[i] * dir.y + vz[i] * dir.z;
      if (along > 0 && along * along > 0.8 * (vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i])) return i;
    }
    return -1;
  }

  /** Drone `i` lets a homing missile go along `dir` at `who`. */
  function launch(i, dir, who) {
    const M = S.run.missile, pos = droneAt(i, new Vector3()), source = s.commands[wing[i]].ship.id;
    if (!sim.ordnance.spawn({
      kind: 'missile', salvo: true, pos, vel: _v.copy(dir).multiplyScalar(M.speed), damage: M.damage * io.damageScale(boss), life: M.life,
      turnRate: M.turnRate, speed: M.speed, target: who, targetId: who.id, owner: 'enemy', damageKind: 'explosive', source,
    })) return;
    tell[i] = 1;
    io.emit({ type: 'missile', pos, mouths: [pos], count: 1, homing: true, owner: 'enemy', friendly: false });
    say('drop', pos);
  }

  /** Whether a drone of `F`'s, not stunned, is within `near` of ship `e`'s hull. */
  function crewed(e, near, F) {
    const p = e.flight.position, reach = e.radius + near, n = gather(p.x, p.y, p.z, reach);
    for (let k = 0; k < n; k++) if (state[found[k]] === 1 && !stunned(found[k]) && formOf[wing[found[k]]] === F && gap2(found[k], p.x, p.y, p.z) < reach * reach) return true;
    return false;
  }

  /** Whether a drone of the charging spear has reached ship `e`. */
  function speared(F, e) {
    const P = S.spear, p = e.flight.position, reach = e.radius + P.reach, n = gather(p.x, p.y, p.z, reach), least = (P.speed / 2) ** 2;
    for (let k = 0; k < n; k++) {
      const i = found[k];
      if (fit(i) && formOf[wing[i]] === F && gap2(i, p.x, p.y, p.z) < reach * reach && vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i] > least) return true;
    }
    return false;
  }

  /** `F`'s spear runs through `e`. */
  const gore = (F, e) => {
    io.hurt(e, S.spear.damage * io.damageScale(boss), _b.copy(F.way).negate());
    say('gore', e.flight.position, { mate: mateOf(e) });
  };

  function holdSpear(F, dt) {
    const P = S.spear, { at, way, right, up, markPos, markVel, drift } = F;
    if (F.t < P.tell) { // it draws back, and all of it lights
      const u = F.t / P.tell;
      for (let i = 0; i < N; i++) if (state[i] === 1 && formOf[wing[i]] === F) tell[i] = Math.max(tell[i], 0.3 + 0.6 * u);
      face(F, at, _a.copy(markPos).addScaledVector(markVel, 0.9));
      drift.copy(way).multiplyScalar(-26);
      return false;
    }
    _a.copy(markPos).sub(at);
    if (_a.dot(way) > 0) { // it leans after its mark, no more than `turn`
      _a.normalize();
      const angle = way.angleTo(_a);
      if (angle > 1e-4) way.lerp(_a, Math.min(1, (P.turn * dt) / angle)).normalize();
      frameOf(way, right, up);
    }
    drift.copy(way).multiplyScalar(P.speed);
    for (let i = 0; i < N; i++) if (state[i] === 1 && formOf[wing[i]] === F) tell[i] = Math.max(tell[i], 0.55);
    if (!F.youMet && player.alive && speared(F, player)) {
      F.youMet = true;
      gore(F, player);
    }
    if (!F.mateMet && F.mark && F.mark !== player && F.mark.alive && speared(F, F.mark)) {
      F.mateMet = true;
      gore(F, F.mark);
    }
    return false;
  }

  /** Whether ship `e` is in `F`'s drill: against the threads or the point of it, and a drone of it there. */
  function drilled(F, e) {
    const D = S.drill, z = -_a.copy(e.flight.position).sub(F.at).dot(F.way), r = Math.sqrt(Math.max(0, _a.lengthSq() - z * z)), pad = e.radius + 3;
    return z > -pad && z < D.long && r < 2 + D.wide * clamp(z / D.long, 0, 1) + pad && crewed(e, D.near, F);
  }

  /** How many of the drones of `F`'s drill's point stand in it, each lit as `tells` says of how far back it is. */
  function drillPoint(F, tells) {
    const wings = size(F);
    let n = 0;
    for (const w of F.wings) for (let j = 0; j < counts[w]; j++) {
      const i = lists[w][j];
      if (state[i] !== 1 || formOf[wing[i]] !== F) continue;
      const u = drillAlong(j * wings + kIn[w], counts[w] * wings);
      tell[i] = Math.max(tell[i], tells(u));
      if (u < S.drill.point && !stunned(i)) n++;
    }
    return n;
  }

  /** It winds up, then comes after its mark, through any rock in its way, till its time is up or its point is shot away. */
  function holdDrill(F, dt) {
    const D = S.drill, { at, way, right, up, markPos, drift } = F, u = Math.min(1, F.t / D.tell);
    F.spun += D.spin * (0.2 + 0.8 * u) * dt;
    if (F.t < D.tell) {
      face(F, at, markPos);
      drift.copy(way).multiplyScalar(-14);
      F.points = drillPoint(F, (back) => (1 - back < u ? 0.75 : 0)); // up its threads, from the base to the point
      return false;
    }
    const left = drillPoint(F, (back) => (back < D.point ? 0.8 : 0.5 + 0.4 * Math.sin(18 * back - 12 * F.t)));
    if (left <= D.blunt * F.points) { // it flies apart
      say('snaps', at);
      jolt(at.x, at.y, at.z, D.long, 60);
      return true;
    }
    _a.copy(markPos).sub(at).normalize();
    const angle = way.angleTo(_a);
    _b.crossVectors(way, _a);
    if (_b.lengthSq() < 1e-6) _b.copy(up); // dead astern: round by its right
    way.applyAxisAngle(_b.normalize(), Math.min(angle, D.turn * dt)).normalize();
    right.addScaledVector(way, -right.dot(way)).normalize();
    up.crossVectors(way, right);
    chew(F, dt);
    drift.copy(way).multiplyScalar(D.speed * (F.chews ? D.chewing : lerp(1, D.round, clamp(angle / 1.6, 0, 1)))); // slower as it comes round
    F.beat += dt;
    if (F.beat >= D.every) {
      let met = false;
      for (let k = -1; k < sim.wing.length; k++) {
        const e = k < 0 ? player : sim.wing[k];
        if (!e.alive || !drilled(F, e)) continue;
        met = true;
        io.hurt(e, D.damage * io.damageScale(boss), _b.copy(way).negate());
        say('bites', e.flight.position, { mate: mateOf(e) });
      }
      if (met) F.beat = 0;
    }
    return sim.bodies.some((b) => b.pos.distanceTo(at) < b.radius + 10); // no way through a planet
  }

  /** The rock against the point of `F`'s drill, if there is one, chewed at: it breaks up once it is through, or is left behind it if nothing breaks it. */
  function chew(F, dt) {
    const was = F.chews;
    F.chews = null;
    for (const r of io.rocks) {
      if (!r.alive || r === F.past || r.pos.distanceTo(F.at) > r.radius + 5 || (r !== was && _a.copy(r.pos).sub(F.at).dot(F.way) < 0)) continue;
      F.chews = r;
      break;
    }
    if (!F.chews) return;
    const lasts = (io.breaks(F.chews) ? F.chews.radius : Math.min(F.chews.radius, S.drill.most)) / S.drill.chews;
    if (F.chews !== was) {
      F.chewed = 0;
      say('chews', F.at, { lasts });
    }
    const ticks = Math.floor(F.chewed * 6);
    F.chewed += dt;
    if (Math.floor(F.chewed * 6) > ticks) io.emit({ type: 'hit', targetId: null, pos: F.at.clone(), shield: false, effect: null }); // its sparks
    if (F.chewed < lasts) return;
    if (io.breaks(F.chews)) io.crumble(F.chews);
    else F.past = F.chews;
    F.chews = null;
  }

  /** How many of `F`'s drones stand in their places within `r` of its middle. */
  function standing(F, r) {
    let n = 0;
    for (let i = 0; i < N; i++) if (fit(i) && formOf[wing[i]] === F && gap2(i, F.at.x, F.at.y, F.at.z) < r * r) n++;
    return n;
  }

  function holdCage(F, dt) {
    const C = S.cage, { at } = F, hold = held(F);
    F.radius = lerp(C.from, C.to, clamp(F.t / (hold - 0.8), 0, 1));
    _a.copy(youAt()).sub(at);
    if (F.t > 0.4 && _a.length() > F.radius + 22) return true; // you are out
    F.drift.copy(_a).multiplyScalar(2).clampLength(0, C.follow);
    if (F.t > hold - C.all) for (let i = 0; i < N; i++) if (fit(i)) tell[i] = Math.max(tell[i], 0.6);
    F.beat += dt;
    if (F.beat > C.every && F.t < hold - 1) {
      F.beat = 0;
      warn(Math.floor(rng.next() * known), C.bolt, C.tell);
    }
    if (F.t < hold - 0.3) return false;
    if (player.alive && player.flight.position.distanceTo(at) <= F.radius && standing(F, F.radius + 20) >= C.shuts) {
      io.hurt(player, C.damage * io.damageScale(boss), _b.copy(_a).normalize()); // shut
      say('shut', player.flight.position);
    }
    return true;
  }

  // ---- the last command drone, and its warship
  const _want = new Vector3(), _bear = new Vector3(), _from = new Vector3(), _to = new Vector3();

  /** It was here all along: dark, adrift among the rest a little beyond where `fallen`, the third, went up. */
  function hide(fallen) {
    const c = s.fourth = command(boss.split.bodies[3], 3);
    c.rides = false;
    c.ship.hidden = true;
    s.commands.push(c);
    s.wakes = 0;
    _a.copy(fallen.pos).sub(player.flight.position);
    const d = Math.max(1, _a.length());
    c.pos.copy(player.flight.position).addScaledVector(_a, Math.max(d + 50, S.wake.near) / d).addScaledVector(UP, 18);
    for (const b of sim.bodies) pushOut(c, b.pos, b.radius + 40);
    c.vel.copy(fallen.vel).multiplyScalar(0.3).clampLength(0, 8);
  }

  /** The third is down and every light is out. Then the fourth wakes, lights them again and calls the launch ship back; round it they build the warship. */
  function stepWake(dt) {
    const W = S.wake, c = s.fourth, was = s.wakes, t = (s.wakes += dt);
    if (t < W.calm) {
      if (c.ship.dmg.hull < c.ship.dmg.hullMax) s.wakes = W.calm - dt / 2; // you found it in the dark
      return;
    }
    if (was < W.calm) {
      io.seal(c.ship);
      s.woke = s.time;
      take(s, [3]);
      Object.assign(s, { shape: 'wake', act: 'form', t: 0, called: s.time });
      say('wakes', c.pos);
    }
    const reach = t < W.calm + W.starts ? (t - W.calm) * W.news : Infinity; // all of them are lit by the time they are to fly
    for (let i = 0; i < N; i++) {
      if (state[i] !== 2 || gap2(i, c.pos.x, c.pos.y, c.pos.z) > reach * reach) continue;
      state[i] = 1;
      wing[i] = 3;
      thrown[i] = 0;
      s.alive++;
    }
    if (t < W.calm + W.starts) return;
    s.wakes = null;
    if (s.alive < W.enough * N) callBack(Math.round(W.enough * N));
    begin();
  }

  /** The way you look, near enough level, or as near it as there is room for a ship `off` along it, into `out`. */
  function ahead(off, out) {
    out.copy(BACK).applyQuaternion(player.flight.quaternion);
    if (Math.hypot(out.x, out.z) < 0.2) out.copy(s.fourth.pos).sub(player.flight.position);
    const flat = Math.hypot(out.x, out.z) || 1, pitch = clamp(Math.atan2(out.y, flat), -S.wake.sees, S.wake.sees);
    _b.set(flat > 1e-3 ? out.x / flat : 0, 0, flat > 1e-3 ? out.z / flat : -1).multiplyScalar(Math.cos(pitch)).setY(Math.sin(pitch));
    let best = -Infinity;
    for (let k = 0; k < 16; k++) { // to one side and the other of where you look, till there is room
      _c.copy(_b).applyAxisAngle(UP, (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.35);
      _p.copy(player.flight.position).addScaledVector(_c, off);
      const room = Math.min(S.wake.room, io.room(_p)) - 25 * k;
      if (room > best) { best = room; out.copy(_c); }
    }
    return out;
  }

  /** The launch ship is on its way back, side-on before you, all of it in your view, with drones enough to make them `most`; its way, into `_c`, and yours to it, into `_a`. How much farther off it is for your speed. */
  function callBack(most) {
    const leads = Math.min(S.wake.closes, 5 * Math.max(0, player.flight.velocity.dot(_a.copy(BACK).applyQuaternion(player.flight.quaternion)))), off = S.wake.off + leads; // the farther off, the faster you are coming on
    ahead(off, _a);
    const way = new Vector3().crossVectors(UP, _a).normalize().multiplyScalar(rng.chance(0.5) ? 1 : -1);
    const l = s.launch = createLaunchShip(N, _c.copy(player.flight.position).addScaledVector(_a, off).addScaledVector(UP, S.wake.above).addScaledVector(way, -LAUNCH.crawl * 3), _q.setFromUnitVectors(BACK, way), boss.side);
    l.t = -HYPERSPACE_TIME;
    l.back = true;
    say('jumpIn', l.flight.position, { lasts: HYPERSPACE_TIME });
    let spare = most;
    for (let i = 0; i < N; i++) if (state[i] !== 0) spare--;
    for (let i = 0; i < N && spare > 0; i++) {
      if (state[i] !== 0) continue;
      spare--;
      state[i] = 3;
      wing[i] = 3;
      hp[i] = S.hull * tough;
      thrown[i] = tell[i] = 0;
      l.cell(i, _p);
      px[i] = ox[i] = _p.x; py[i] = oy[i] = _p.y; pz[i] = oz[i] = _p.z;
      s.alive++;
    }
    _c.copy(way);
    return leads;
  }

  /** Command drone `c`, the fourth, is down to half: it breaks off, the launch ship is back with all that are missing, and under it, where you can see it, the warship is laid down. */
  function layDown(c) {
    const B = S.build;
    unwarn(s);
    spend(boss, s.attack);
    const leads = callBack(N);
    s.at.copy(player.flight.position).addScaledVector(_a, B.off + leads).addScaledVector(UP, -B.below);
    s.way.copy(_c).negate(); // the first racks to empty, the launch ship's bow's, are over its stern
    s.up.copy(UP);
    s.right.crossVectors(s.way, UP).normalize();
    s.drift.set(0, 0, 0);
    Object.assign(s, { shape: 'ship', act: 'form', t: 0, beat: 0, over: HYPERSPACE_TIME + B.first + B.fills + B.done, called: s.time, guarded: null });
    joins.fill(0);
    findMark(s);
    build();
    shut(c, s.over - B.opens); // while they build, it is the drones to shoot at
    say('change', s.at, { shape: 'ship', first: true, id: c.ship.id });
  }

  /** Where drone `i`, not yet called to its place in the hull, holds meanwhile: round you, or one in three the warship's mark, but never between you and what they build. */
  function harry(i, out) {
    const mid = i % 3 ? youAt() : s.markPos, B = S.build;
    _a.copy(s.at).sub(mid).normalize();
    frameOf(_a, _b, _c);
    const lip = Math.cos(B.gap), z = lip - ((lip + 1) * ((i * 0.618034) % 1)), r = Math.sqrt(1 - z * z), a = i * GOLDEN + s.time * 0.5;
    return out.copy(mid).addScaledVector(_a, z * B.round).addScaledVector(_b, Math.cos(a) * r * B.round).addScaledVector(_c, Math.sin(a) * r * B.round);
  }
  /** Those still loose as the hull goes up fire on, one gun after another. */
  function harass(dt) {
    s.beat += dt;
    if (s.beat < S.build.every) return;
    s.beat = 0;
    const from = Math.floor(rng.next() * N);
    for (let k = 0; k < N; k++) {
      const i = (from + k) % N;
      if (state[i] === 1 && calls[i] > S.defend.tell && gap2(i, player.flight.position.x, player.flight.position.y, player.flight.position.z) < S.guns.reach ** 2) return warn(i, S.guns.bolt, S.defend.tell);
    }
  }

  /** Where (x, y, z) is in the ship's own frame, into `out`. */
  const aboard = (x, y, z, out) => {
    const { at, right, up, way } = s, a = x - at.x, b = y - at.y, c = z - at.z;
    return out.set(a * right.x + b * right.y + c * right.z, a * up.x + b * up.y + c * up.z, a * way.x + b * way.y + c * way.z);
  };

  /**
   * The ship laid for every drone there is, and each its place in it. As it is first built, those in the cells and those out already take its
   * places in turn, from the stern on, the first as their cells empty; laid again, each goes near where it stands.
   */
  function build() {
    const old = s.ship, crew = [], down = new Float32Array(N), round = new Float32Array(N), BAND = 14;
    for (let i = 0; i < N; i++) {
      if (state[i] !== 1 && state[i] !== 3 && state[i] !== 7) continue;
      crew.push(i);
      aboard(px[i], py[i], pz[i], _p);
      down[i] = state[i] === 3 ? s.launch.due(i) : _p.z;
      round[i] = Math.atan2(_p.y, _p.x);
    }
    const full = old?.full ?? crew.length, plan = layShip(crew.length, full), { slots } = plan;
    const late = (j) => slots[j].z + (old || !slots[j].spare || slots[j].burn ? 0 : S.build.tops); // what stands on its deck, a little after the deck
    const places = slots.map((_, j) => j).sort((a, b) => late(a) - late(b)), manned = new Int16Array(slots.length + GUN.most * RING + S.ship.cannon.shells[1]).fill(-1);
    crew.sort((a, b) => down[a] - down[b]);
    if (!old) { // the two kinds evenly through each other
      const cells = crew.filter((i) => state[i] === 3), outs = crew.filter((i) => state[i] !== 3), M = crew.length, out = outs.length;
      crew.length = 0;
      for (let k = 0; k < M; k++) crew.push(Math.floor(((k + 1) * out) / M) > Math.floor((k * out) / M) ? outs.shift() : cells.shift());
    }
    for (let k = 0; k < crew.length; k += BAND) { // those bound for one stretch of it each go to the side they come from
      const some = crew.slice(k, k + BAND).sort((a, b) => round[a] - round[b]), to = places.slice(k, k + BAND).sort((a, b) => Math.atan2(slots[a].y, slots[a].x) - Math.atan2(slots[b].y, slots[b].x));
      some.forEach((i, n) => {
        rank[i] = to[n];
        manned[to[n]] = i;
        told[i] = 0;
        wait[i] = old ? rng.range(0, 0.4) : 0;
        if (old || state[i] === 3) return void (calls[i] = 0);
        const { x, y, z } = slots[to[n]], B = S.build; // in time to be there as the hull has come so far
        _p.copy(s.at).addScaledVector(s.right, x).addScaledVector(s.up, y).addScaledVector(s.way, z);
        calls[i] = Math.max(0.05, HYPERSPACE_TIME + B.first + (B.fills * (k + n)) / crew.length - _p.distanceTo(youAt()) / B.flies);
      });
    }
    const guns = layGun(GUN.most, S.ship.cannon.shells[1]).slots.map((p) => slots.push({ ...p, gun: 0, row: 0, burn: false, spare: -1, down: 0.5 }) - 1); // the drone cannon's, nobody in them till it is drawn together
    plan.plates.push(...GUN_PLATES.map((four) => four.map((j) => guns[j])));
    // `opens`: how far its right side, its left and its bow stand open; `act`: which attack is under way (null: none), `lay` its clock and `meant` whom it is for; `turns` how many it has made.
    // The drone cannon's: `barrel` the way it points, `pivot` what it turns on, `muzzle` how far along it that is, `glow` its light there, `crew` who is in it, `j` there and `home` their own place, the first `rung` of them its rings.
    const works = old ?? { opens: [0, 0, 0], act: null, last: null, times: 0, side: 0, flank: 1, lay: 0, tells: 0, settles: 0, reload: S.ship.first, open: 0, aim: new Vector3(), spot: new Vector3(), tilt: 0, waits: 0, meant: null, turning: 0, spin: new Vector3(), small: 0, fired: 0, met: [], some: [], mends: 0, turns: 0, barrel: new Vector3(), swings: new Vector3(), pivot: new Vector3(), mount: 1, muzzle: 0, glow: 0, crew: NOTHING, lays: NOTHING, rung: 0 };
    // Each sheet, and which of its `opens` it is part of (-1: none).
    const sheets = plan.plates.map((four) => {
      const [a, , c] = four.map((j) => slots[j]), sheet = measure({ four, out: new Vector3(), mid: new Vector3(), reach: 0, side: -1 }, slots);
      if (a.spare >= 0) sheet.side = sheet.mid.z > 0.24 * plan.length ? 2 : a.z * c.z <= 0 && parts(a, plan.deep) && parts(c, plan.deep) ? (a.x > 0 ? 0 : 1) : -1;
      return sheet;
    });
    s.ship = { ...works, ...plan, sheets, whole: new Uint8Array(sheets.length), full, laid: crew.length, manned, torn: new Float32Array(slots.length), guns };
  }

  /** `sheet`'s middle, way out and reach in the ship's own frame, by where its four stand in it. */
  function measure(sheet, slots = s.ship.slots) {
    const [a, b, c, d] = sheet.four, A = slots[a], B = slots[b], C = slots[c], D = slots[d], { mid, out } = sheet;
    out.set(C.x - A.x, C.y - A.y, C.z - A.z).cross(_p.set(D.x - B.x, D.y - B.y, D.z - B.z)).normalize();
    mid.set(A.x + B.x + C.x + D.x, A.y + B.y + C.y + D.y, A.z + B.z + C.z + D.z).divideScalar(4);
    sheet.reach = Math.sqrt(Math.max(apart2(A, mid), apart2(B, mid), apart2(C, mid), apart2(D, mid)));
    return sheet;
  }

  /** Its hull seen to: one that dies leaves a hole, and after a while what is least missed fills it. */
  function mend(dt) {
    const W = s.ship, P = S.ship, { slots, manned, torn } = W;
    let left = 0, hole = -1, spare = -1;
    for (let j = 0; j < slots.length; j++) {
      const i = manned[j];
      if (i >= 0 && ((state[i] !== 1 && state[i] !== 3 && state[i] !== 7) || wing[i] !== 3)) manned[j] = -1;
      if (manned[j] >= 0) {
        torn[j] = 0;
        left++;
        if (state[manned[j]] === 1 && slots[j].spare > (spare < 0 ? 0 : slots[spare].spare)) spare = j;
      } else {
        torn[j] += dt;
        if (slots[j].spare === 0 && torn[j] > P.mend && (hole < 0 || torn[j] > torn[hole])) hole = j;
      }
    }
    const stands = (j) => manned[j] >= 0 && state[manned[j]] === 1 && thrown[manned[j]] <= 0 && placed[manned[j]] === 1;
    for (let p = 0; p < W.sheets.length; p++) {
      const { four, side } = W.sheets[p];
      W.whole[p] = (side < 0 || W.opens[side] < 0.12) && stands(four[0]) && stands(four[1]) && stands(four[2]) && stands(four[3]) ? 1 : 0;
    }
    if (s.act !== 'hold') return;
    if (left < P.thin * W.laid && left > 30 && !W.act) return void build();
    W.mends -= dt;
    if (W.mends > 0 || hole < 0 || spare < 0) return;
    W.mends = P.mends;
    const i = manned[spare];
    manned[spare] = -1;
    manned[hole] = i;
    rank[i] = hole;
    told[i] = 0;
  }

  /** It sails: round its mark, its side to it, after it when it is left behind; never into a planet. */
  function sail(dt) {
    const P = S.ship, W = s.ship, { at, way, right, up, markPos, drift } = s, sails = s.act === 'hold';
    _bear.copy(markPos).sub(at);
    const d = Math.max(1, _bear.length());
    _bear.divideScalar(d);
    _want.copy(way).addScaledVector(_bear, -way.dot(_bear));
    if (_want.lengthSq() < 1e-4) _want.copy(right);
    _want.normalize().addScaledVector(_bear, clamp((d - P.off) / 90, -0.8, 1.8));
    _want.y *= 0.6;
    for (const b of sim.bodies) {
      const gap = b.pos.distanceTo(at) - b.radius;
      if (gap < 260) _want.addScaledVector(_a.copy(at).sub(b.pos).normalize(), 2 * (1 - gap / 260));
    }
    _want.normalize();
    _from.copy(way);
    _to.copy(up);
    const D = P.drive, driven = W.act === 'drive' ? (W.lay < W.tells - 0.8 * W.settles ? D.turn : D.bends) : 0; // its bow on its mark; as it settles it no longer comes round after one who breaks aside
    if (driven) _want.copy(headed(Math.max(0, W.tells - W.lay)));
    else if (W.act === 'bow') _want.copy(way); // it holds its line while its bow is laid
    const angle = way.angleTo(_want), most = 0.25 * dt; // it comes round slowly, and as slowly stops
    if (driven) W.turning = Math.min(driven, W.turning + 2.4 * dt);
    else W.turning += clamp((sails ? Math.min(P.turn, angle * 1.2) : 0) - W.turning, -most, most);
    if (angle > 1e-3) {
      _b.crossVectors(way, _want);
      if (_b.lengthSq() < 1e-6) _b.copy(up);
      way.applyAxisAngle(_b.normalize(), Math.min(angle, W.turning * dt)).normalize();
    }
    // …and rolls to lay its guns on its mark, no farther over than a ship of its size would.
    _a.copy(_bear).addScaledVector(way, -_bear.dot(way)); // its mark, as it is off the ship's line
    if (_a.lengthSq() > 0.05) {
      _b.crossVectors(_a.normalize(), way);
      if (_b.y < 0) _b.negate();
      if (_b.y < 0.85) _b.lerp(UP, 0.85 - _b.y).normalize();
    } else _b.copy(UP);
    const over = up.angleTo(_b);
    if (over > 1e-3) up.lerp(_b, Math.min(1, (P.roll * dt) / over));
    up.addScaledVector(way, -up.dot(way)).normalize();
    right.crossVectors(way, up).normalize();
    W.spin.crossVectors(_from, way).addScaledVector(way, _to.cross(up).dot(way)).divideScalar(dt); // how it turns: its drones turn with it
    let pace = sails ? lerp(P.pace, P.fast, clamp((d - 240) / 160, 0, 1) * clamp(way.dot(_bear), 0, 1)) : 0; // it lies still as it is built
    if (W.act === 'drive') pace = W.lay < W.tells ? 12 : D.speed;
    else if (sails && !W.act && W.reload < 1.5 && d < P.reach && !lies(W.reload + P.tell)) pace *= way.dot(_bear) > 0.1 ? 0.5 : 1.8; // it goes ahead, or hangs back, to bring its guns before its mark
    drift.lerp(_a.copy(way).multiplyScalar(pace), 1 - Math.exp(-(W.act === 'drive' ? 2.4 : 0.8) * dt));
  }

  /** Whether its command drone is nearly done: it comes at you quicker and with more. */
  const pressed = () => (s.fourth.ship.dmg.hull < S.ship.hurt * s.fourth.ship.dmg.hullMax ? 1 : 0);
  /** The attack under way is over: the next is for whoever the rule names then. */
  function over() {
    spend(boss, s.attack);
    s.ship.act = null;
    s.ship.reload = S.ship.every[pressed()];
  }

  /** The side that is laid, a step on: lit from bow to stern, its aim taken, fired the same way, and open amidships from as it lights. */
  function stepSide(dt) {
    const P = S.ship, W = s.ship, { at, right, up, way, drift } = s, who = W.meant, d = who.flight.position.distanceTo(at);
    const was = W.lay, fires = (W.lay += dt) - P.tell;
    if (fires < -P.lock || was === 0) { // straight off its side, and up or down to where its mark will be, as far as a gun lays
      _a.copy(who.flight.position).addScaledVector(who.flight.velocity, d / P.bolt.speed + P.lock).sub(at);
      W.tilt = clamp(Math.atan2(_a.dot(up), Math.max(1, _a.dot(right) * W.side)), -P.lean, P.lean);
    }
    W.aim.copy(right).multiplyScalar(W.side * Math.cos(W.tilt)).addScaledVector(up, Math.sin(W.tilt));
    if (W.lay > 0.35 * P.tell && fires < P.ripple) W.open = P.open;
    for (let j = 0; j < W.slots.length; j++) {
      const { gun, down, row } = W.slots[j], i = W.manned[j];
      if (gun !== W.side || i < 0 || told[i] < 0) continue;
      if (!fit(i)) { told[i] = 0; continue; }
      const lit = clamp((W.lay / P.tell - 0.55 * down) / 0.2, 0, 1);
      if (lit > 0) {
        tell[i] = Math.max(tell[i], lit);
        told[i] += dt;
      }
      if (fires >= P.ripple * down && told[i] > S.defend.tell) {
        shoot(i, _want.copy(W.aim).addScaledVector(way, (row - 1) * P.toe).addScaledVector(drift, 1 / P.bolt.speed).normalize(), P.bolt); // with the ship's own way on it, each row a little apart
        told[i] = -1; // its one shot
      }
    }
    if (was < P.tell && fires >= 0) say('salvo', _p.copy(at).addScaledVector(right, W.side * W.beam), { side: W.side, mate: mateOf(who) });
    if (fires < P.ripple + 0.15) return;
    for (const i of W.manned) if (i >= 0) told[i] = 0;
    W.side = 0;
    over();
  }

  /** Whether its mark, as both go, will lie before its guns `seconds` on: along its side, and not before where it parts. */
  const lies = (seconds) => {
    const z = Math.abs(_a.copy(s.markPos).sub(s.at).dot(s.way) + seconds * _b.copy(s.markVel).sub(s.drift).dot(s.way));
    return z > S.ship.clear && z < 0.42 * s.ship.length;
  };

  /** Its bow gun, a step on: the bow opens as it lights from amidships forward, then it fires the way it points. */
  function stepBow(dt) {
    const W = s.ship, B = S.ship.bow, { at, way } = s, who = W.meant, fires = (W.lay += dt) - B.tell;
    if (fires < -B.lock) {
      _a.copy(way).multiplyScalar(W.length / 2).add(at);
      W.spot.copy(leadTarget(_a, who.flight.position, who.flight.velocity, B.bolt.speed, _lead) ?? who.flight.position); // and no farther than this from here on
    }
    for (let j = 0; j < W.slots.length; j++) {
      const i = W.manned[j], { down } = W.slots[j];
      if (i >= 0 && fit(i) && down < 0.5) tell[i] = Math.max(tell[i], clamp((W.lay / B.tell - (0.5 - down) * 1.5) / 0.2, 0, 1));
    }
    const shots = B.shots[pressed()];
    while (W.fired < shots && fires >= W.fired * B.gap) {
      W.fired++;
      _p.copy(way).multiplyScalar(W.length / 2 + 6).add(at);
      _b.copy(W.spot).sub(_p).normalize();
      const off = way.angleTo(_b);
      W.aim.copy(way).lerp(_b, off > 1e-3 ? Math.min(1, B.lean / off) : 1).normalize();
      if (sim.projectiles.spawn({ pos: _p, vel: _v.copy(W.aim).multiplyScalar(B.bolt.speed), damage: B.bolt.damage * io.damageScale(boss), owner: 'enemy', life: B.bolt.life, radius: B.bolt.radius, kind: 'bowslug', damageKind: 'energy', source: s.fourth.ship.id })) s.shots++;
      say('slug', _p, { mate: mateOf(who), way: W.aim.clone() });
    }
    if (fires > shots * B.gap + 0.3) over();
  }

  /** Those of its deck, or its keel, that face its mark: lit one after another, then diving at it one after another. */
  function stepStream(dt) {
    const W = s.ship, D = S.ship.stream, { who } = W.some, was = W.fired;
    W.lay += dt;
    for (let k = W.fired; k < W.some.drones.length; k++) {
      const i = W.some.drones[k], leaves = D.tell + k * D.gap;
      if (state[i] !== 1) { if (k === W.fired) W.fired++; continue; }
      tell[i] = Math.max(tell[i], clamp(1 - (leaves - W.lay) / D.tell, 0, 1));
      if (k > W.fired || W.lay < leaves) continue;
      W.fired++;
      state[i] = 4;
      s.alive--;
      diveAt(i, who);
      burstFrom[i] = W.some;
    }
    if (was === W.fired && W.fired >= W.some.drones.length) over();
  }
  /** Drone `j`'s place in it, how far it is toward `_c` from its middle line. */
  const toward = (j) => { const { x, y } = s.ship.slots[j]; return x * _c.dot(s.right) + y * _c.dot(s.up); };
  function peelOff(who) {
    const W = s.ship, many = Math.min(S.ship.stream.many[pressed()], Math.ceil(S.ship.stream.share * s.flying(3)));
    _c.copy(who.flight.position).sub(s.at).normalize();
    const drones = W.slots.map((_, j) => j).filter((j) => W.manned[j] >= 0 && fit(W.manned[j]) && !W.slots[j].burn && Math.abs(W.slots[j].z) < 0.42 * W.length).sort((a, b) => toward(b) - toward(a)).slice(0, 3 * many)
      .sort((a, b) => W.slots[b].z - W.slots[a].z).filter((_, k) => k % 3 === 0).map((j) => W.manned[j]); // bow to stern
    W.some = { drones, who, mate: mateOf(who) };
    say('burst', s.at, { mate: mateOf(who) });
  }

  /** The way from the warship to where its mark will be as it gets there, driving at it `wait` seconds from now. */
  const headed = (wait) => _lead.copy(s.markVel).clampLength(0, S.ship.drive.leads).multiplyScalar(wait + s.markPos.distanceTo(s.at) / S.ship.drive.speed).add(s.markPos).sub(s.at).normalize();

  /** It comes round on its mark and drives through where that will be. */
  function stepDrive(dt) {
    const W = s.ship, D = S.ship.drive, was = W.lay, u = (W.lay += dt) / W.tells;
    if (W.meant !== player && s.mark !== W.meant) return over(); // the wingman it was for is gone: never on at another with no sign
    for (let j = 0; j < W.slots.length; j++) {
      const i = W.manned[j], { burn, down } = W.slots[j];
      if (i >= 0 && fit(i) && (burn || Math.abs(((W.lay / 0.9) % 1) - (1 - down)) < 0.09)) tell[i] = Math.max(tell[i], burn ? Math.min(1, u) : 0.8); // a light runs up her, stern to bow
    }
    if (was < W.tells && u >= 1) say('drives', s.at, { mate: mateOf(W.meant) });
    if (u < 1) return;
    for (let k = -1; k < sim.wing.length; k++) {
      const e = k < 0 ? player : sim.wing[k];
      if (!e.alive || W.met.includes(e)) continue;
      const { x, y, z } = e.flight.position, a = aboard(x, y, z, _a), pad = e.radius + 2;
      if (Math.abs(a.x) > W.beam + pad || Math.abs(a.y) > W.deep + pad || Math.abs(a.z) > W.length / 2 + pad || !crewed(e, D.near, s)) continue;
      W.met.push(e);
      io.hurt(e, D.damage * io.damageScale(boss), _b.copy(s.way).negate());
      say('gore', e.flight.position, { mate: mateOf(e) });
    }
    const by = _a.copy(s.markPos).sub(s.at).dot(s.way) < -0.3 * W.length; // its mark is well behind its middle
    if ((by && W.lay > W.tells + 1.2) || W.lay > W.tells + D.runs || sim.bodies.some((b) => b.pos.distanceTo(s.at) < b.radius + 0.7 * W.length)) over();
  }
  // ---- its cannon: what stands on its deck drawn together into one gun that throws drones (state 7)
  /** The way from it to where its mark will be, into `out`. */
  function bearing(out) {
    const { pivot } = s.ship;
    return out.copy(leadTarget(pivot, s.markPos, _v.copy(s.markVel).clampLength(0, S.ship.cannon.leads), S.ship.cannon.speed, _lead) ?? s.markPos).sub(pivot).normalize();
  }
  /** Its places and its sheets, as it points now. */
  function layBarrel() {
    const W = s.ship, { slots, sheets, lays, barrel, pivot } = W, up = W.mount * (0.8 * W.deep + GUN.lift);
    pivot.copy(s.at).addScaledVector(s.up, up);
    _b.set(barrel.dot(s.right), barrel.dot(s.up), barrel.dot(s.way)); // in the ship's own frame
    frameOf(_b, _c, _u);
    for (const { j, x, y, z } of lays) {
      const slot = slots[j];
      slot.x = _c.x * x + _u.x * y + _b.x * z;
      slot.y = _c.y * x + _u.y * y + _b.y * z + up;
      slot.z = _c.z * x + _u.z * y + _b.z * z;
    }
    for (let p = sheets.length - GUN_PLATES.length; p < sheets.length; p++) measure(sheets[p]);
  }
  const apart2 = (p, q) => (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z - q.z) ** 2;

  /** What stands off its frames leaves its places for the gun: as many rings as it makes, and those it is to throw. Too few for one: false. */
  function drawGun() {
    const W = s.ship, C = S.ship.cannon, { slots, manned } = W, many = C.shells[pressed()], from = [];
    for (let j = 0; j < slots.length; j++) if (slots[j].spare > 0 && !slots[j].burn && manned[j] >= 0 && fit(manned[j])) from.push(j);
    const rings = Math.min(GUN.most, Math.floor((from.length - many) / RING));
    if (rings < GUN.least) return false;
    const gun = layGun(rings, many);
    Object.assign(W, { muzzle: gun.long, mount: _a.copy(s.markPos).sub(s.at).dot(s.up) < -0.6 * W.deep ? -1 : 1, glow: 0, rung: rings * RING });
    W.lays = gun.slots.map((at, n) => ({ ...at, j: W.guns[n < W.rung ? n : GUN.most * RING + n - W.rung] }));
    W.pivot.copy(s.at);
    W.barrel.crossVectors(s.up, bearing(_a)).normalize(); // side-on to its mark first: it is seen for what it is
    layBarrel();
    W.crew = W.lays.map(({ j }) => { // the nearest to each place
      const home = from.reduce((a, b) => (apart2(slots[b], slots[j]) < apart2(slots[a], slots[j]) ? b : a)), i = manned[home];
      from.splice(from.indexOf(home), 1);
      manned[home] = -1;
      manned[j] = i;
      rank[i] = j;
      return { i, j, home };
    });
    return true;
  }
  /** Whether `one` of its crew is still in it. */
  const inGun = ({ i, j }) => state[i] === 1 && rank[i] === j;
  /** `one` of its crew has its own place in the ship again. */
  function sendHome(one) {
    const { manned } = s.ship;
    if (manned[one.j] === one.i) manned[one.j] = -1;
    if (!inGun(one)) return;
    rank[one.i] = one.home;
    manned[one.home] = one.i;
  }
  /** It comes apart: `flung` by your side's fire, else each to its own place. */
  function endGun(flung) {
    const W = s.ship;
    for (const one of W.crew) {
      if (flung && inGun(one)) {
        const { i } = one;
        _v.copy(droneAt(i, _p)).sub(W.pivot).setLength(rng.range(30, 80));
        vx[i] += _v.x; vy[i] += _v.y; vz[i] += _v.z;
        thrown[i] = Math.max(thrown[i], S.thrown * 1.4);
      }
      sendHome(one);
    }
    W.crew = NOTHING;
    if (flung) say('scatters', W.pivot);
    over();
  }

  /** Its cannon, a step on: drawn together, swung on its mark, lit from breech to muzzle, then throwing its drones one after another. */
  function stepCannon(dt) {
    const W = s.ship, C = S.ship.cannon, was = W.lay, t = (W.lay += dt), lights = C.forms + C.swings, fires = lights + C.gathers, mate = mateOf(W.meant);
    let left = 0, loose = 0;
    for (let n = 0; n < W.rung; n++) {
      if (!inGun(W.crew[n])) continue;
      left++;
      if (stunned(W.crew[n].i)) loose++;
    }
    if (left <= (1 - C.breaks) * W.rung || loose > W.rung / 3) return endGun(true);
    if (W.meant !== player && s.mark !== W.meant) return endGun(false); // the wingman it was for is gone: never on at another with no sign
    bearing(_a);
    const angle = W.barrel.angleTo(_a), rate = t < C.forms ? 0 : Math.min(C.turn * Math.min(1, (t - C.forms) * 4), 4 * angle);
    _b.crossVectors(W.barrel, _a);
    if (_b.lengthSq() < 1e-8) _b.copy(s.up);
    _b.normalize();
    W.barrel.applyAxisAngle(_b, Math.min(angle, rate * dt)).normalize();
    W.swings.copy(_b).multiplyScalar(rate).sub(W.spin);
    layBarrel();
    const lit = (t - lights) / C.gathers;
    if (lit > 0) {
      W.glow = Math.min(1, lit);
      for (let n = 0; n < W.crew.length; n++) if (inGun(W.crew[n])) tell[W.crew[n].i] = Math.max(tell[W.crew[n].i], clamp((lit * 1.2 - (W.lays[n].z + GUN.back) / (W.muzzle + GUN.back)) / 0.2, 0, 1));
    }
    if (was < lights && t >= lights) say('gathers', W.pivot, { lasts: C.gathers, mate });
    const many = W.crew.length - W.rung;
    while (W.fired < many && t >= fires + W.fired * C.gap) {
      const one = W.crew[W.rung + W.fired++], { i } = one, there = inGun(one);
      sendHome(one);
      if (!there) continue; // it was shot in the barrel
      state[i] = 7;
      thrown[i] = 0;
      _v.copy(W.barrel).multiplyScalar(C.speed).add(s.drift);
      vx[i] = _v.x; vy[i] = _v.y; vz[i] = _v.z;
      shells.push({ i, who: W.meant, t: 0, quickens: -1 });
      say('thrown', s.muzzleAt(_p), { mate, way: W.barrel.clone() });
    }
    if (t > fires + many * C.gap + 0.2) endGun(false);
  }
  /** Where its muzzle is, into `out`. */
  s.muzzleAt = (out) => out.copy(s.ship.pivot).addScaledVector(s.ship.barrel, s.ship.muzzle);

  const shells = s.shells = []; // the drones it has thrown, till they turn for home
  /** Those thrown: each bends after its mark, quickens as it comes near one of you, bursts, and flies home. A hit that does not kill one turns it home too. */
  function stepShells(dt) {
    const C = S.ship.cannon;
    for (let k = shells.length - 1; k >= 0; k--) {
      const one = shells[k], { i, who } = one;
      if (state[i] === 7) {
        one.t += dt;
        droneAt(i, _p);
        let near = Infinity, meets = false, by = false; // the nearest of yours; whether another than its mark is ahead of it and near enough its line to be hurt; whether it is just past one: it bursts as it goes by
        const speed = Math.hypot(vx[i], vy[i], vz[i]) || 1;
        for (let m = -1; m < sim.wing.length; m++) {
          const e = m < 0 ? player : sim.wing[m];
          if (!e.alive) continue;
          const d2 = e.flight.position.distanceToSquared(_p), on = ((e.flight.position.x - _p.x) * vx[i] + (e.flight.position.y - _p.y) * vy[i] + (e.flight.position.z - _p.z) * vz[i]) / speed;
          near = Math.min(near, Math.sqrt(d2) - e.radius);
          if (e === who || d2 - on * on > C.radius * C.radius) continue;
          if (on > 0 && on < C.arms) meets = true;
          else if (on <= 0 && d2 < C.radius * C.radius) by = true;
        }
        const comes = who.alive && !who.unseen;
        if (one.quickens >= 0) one.quickens += dt;
        else if (meets || (comes && who.flight.position.distanceTo(_p) < C.arms)) {
          one.quickens = 0;
          say('quickens', _p, { lasts: C.quick, mate: mateOf(who) });
        } else if (comes) {
          _a.copy(leadTarget(_p, who.flight.position, _v.copy(who.flight.velocity).clampLength(0, C.leads), C.speed, _lead) ?? who.flight.position).sub(_p);
          _v.set(vx[i], vy[i], vz[i]);
          const off = _v.angleTo(_a);
          if (off > 1e-3) {
            const v = _v.length();
            _v.applyAxisAngle(_b.crossVectors(_v, _a).normalize(), Math.min(off, C.bends * dt)).setLength(v);
            vx[i] = _v.x; vy[i] = _v.y; vz[i] = _v.z;
          }
        }
        const q = one.quickens / C.quick;
        tell[i] = q < 0 ? 0.6 : Math.sin(16 * q + 22 * q * q) > -0.2 ? 1 : 0.1;
        const bursts = q >= 1 || near < C.touch || (q >= 0 && by) || stopped(i, io.rocks) || stopped(i, sim.bodies) || stopped(i, io.hulks) || stopped(i, io.wrecks);
        if (bursts && !(thrown[i] > 0)) shock(_p);
        else if (!(thrown[i] > 0) && one.t < C.life) continue;
        state[i] = 1; // home, to its own place
        placed[i] = 0;
        vx[i] *= 0.2; vy[i] *= 0.2; vz[i] *= 0.2;
      }
      shells.splice(k, 1);
    }
  }
  /** One bursts at `at`: harm to all of yours near it. */
  function shock(at) {
    const C = S.ship.cannon, pos = at.clone();
    say('shock', pos, { radius: C.radius });
    for (let k = -1; k < sim.wing.length; k++) {
      const e = k < 0 ? player : sim.wing[k];
      if (e.alive && e.flight.position.distanceTo(pos) < C.radius + e.radius) io.hurt(e, C.damage * io.damageScale(boss), _b.copy(pos).sub(e.flight.position).normalize());
    }
  }
  const ACTS = { side: stepSide, bow: stepBow, stream: stepStream, drive: stepDrive, cannon: stepCannon };

  /** What it does next to `who`, `d` off and `beam` of the way to its right side; null: not yet. */
  function pick(who, d, beam, dt) {
    const P = S.ship, W = s.ship, ahead = _bear.dot(s.way) / d;
    if (W.turns % P.cannon.every === 0 && d < P.cannon.reach && drawGun()) {
      Object.assign(W, { act: 'cannon', last: 'cannon', times: 1, turns: W.turns + 1, lay: 0, waits: 0, fired: 0, meant: who });
      say('draws', W.pivot, { lasts: P.cannon.forms, mate: mateOf(who) });
      return;
    }
    let act = ahead > P.bow.ahead ? 'bow' : d > P.reach || ahead < -0.6 ? 'drive' : Math.abs(beam) > Math.cos(P.bears) ? 'side' : 'stream';
    if (act === W.last && W.times >= 2) act = INSTEAD[act];
    if (act === 'side' && !lies(P.tell + 0.3) && (W.waits += dt) <= P.waits) return;
    W.times = act === W.last ? W.times + 1 : 1;
    W.turns++;
    Object.assign(W, { act, last: act, lay: 0, waits: 0, fired: 0, meant: who });
    W.met.length = 0;
    if (act === 'stream') peelOff(who);
    else if (act === 'side') {
      W.side = W.flank = Math.sign(beam);
      say('lays', _p.copy(s.at).addScaledVector(s.right, W.side * W.beam), { side: W.side, mate: mateOf(who) });
    } else if (act === 'bow') say('charges', s.at, { mate: mateOf(who) });
    else {
      W.settles = lerp(...P.drive.settles, clamp((320 - d) / 100, 0, 1));
      W.tells = Math.max(P.drive.tell, s.way.angleTo(headed(P.drive.tell)) / P.drive.turn + W.settles);
      say('comes', s.at, { lasts: W.tells, mate: mateOf(who) });
    }
  }

  /** The warship: it sails, mends, and fights with whatever of it bears, its small guns meanwhile. */
  function holdShip(F, dt) {
    const P = S.ship, who = F.mark ?? player, seen = who.alive && !who.unseen;
    sail(dt);
    mend(dt);
    const W = s.ship, { at, right, markPos } = F;
    _bear.copy(markPos).sub(at);
    const d = Math.max(1, _bear.length()), beam = _bear.dot(right) / d;
    stepShells(dt);
    W.glow = Math.max(0, W.glow - 3 * dt);
    if (W.act) ACTS[W.act](dt);
    else if (!F.mark && player.alive && !player.unseen) spend(boss, F.attack); // the wingman it was after is gone: yours
    else if ((W.reload -= dt) <= 0 && seen) pick(who, d, beam, dt);
    W.open = Math.max(0, W.open - dt);
    for (let k = 0; k < 2; k++) W.opens[k] += clamp((W.open > 0 && W.flank === (k ? -1 : 1) ? 1 : 0) - W.opens[k], -1.4 * dt, 1.8 * dt);
    W.opens[2] += clamp((W.act === 'bow' ? 1 : 0) - W.opens[2], -1.2 * dt, 1.2 * dt);
    W.small += dt;
    if (W.small > (d < 45 ? P.inside : P.guns)) { // …and all of those round one who has got in
      W.small = 0;
      const j = Math.floor(rng.next() * W.guns[0]); // (its cannon's places come after its own)
      if (W.manned[j] >= 0 && (W.slots[j].gun === 0 || !W.side)) warn(W.manned[j], P.small, S.defend.tell);
    }
    return false;
  }

  // ---- its drones that come to ram (state 4)
  const diving = (i) => state[i] === 4 && dive[i] > 0;
  const burstAsked = { seen: true, may: anywhere };

  /** Drone `i` is to ram: it flies under no shape from here, and no gun of its own. */
  function enlist(i) {
    state[i] = 4;
    dive[i] = 0;
    tell[i] = 0;
    s.alive--;
    queued++;
  }

  /** The next burst lights: up to `ram.size` of those waiting, taken evenly through them so they come from all round, at you or one in four a wingman. */
  function burst() {
    const R = S.ram, waiting = [];
    for (let i = 0; i < N; i++) if (state[i] === 4 && dive[i] === 0 && !lit(i)) waiting.push(i);
    if (waiting.length === 0) { queued = 0; return; }
    const n = Math.min(S.ram.size, waiting.length), drones = [], mid = new Vector3();
    for (let k = 0; k < n; k++) {
      const i = waiting[Math.floor(((k + rng.next() * 0.9) * waiting.length) / n)];
      drones.push(i);
      mid.add(droneAt(i, _v));
    }
    burstAsked.seen = player.alive && !player.unseen;
    const who = markFor(boss, sim, 'ram', burstAsked);
    spend(boss, 'ram');
    if (!who) return; // nobody to be seen: these keep waiting their turn
    if (who !== player) pointsAt(sim, boss, `ram ${who.id}`, who, sim.time + R.tell + R.life); // a warning each: no later burst ends it
    queued = waiting.length - n;
    const mate = who === player ? undefined : who.id;
    bursts.push({ t: R.tell, drones, who, mate });
    say('burst', mid.divideScalar(n), { mate });
  }
  const lit = (i) => bursts.some((b) => b.drones.includes(i));
  const burstFrom = []; // the burst a diving drone is of, till it has been heard

  /** A diving burst is heard once: as the first of it meets a ship (`struck`), or goes by its mark. */
  function heard(i, struck) {
    const one = burstFrom[i];
    if (!one || one.heard) return;
    one.heard = true;
    say('ram', droneAt(i, _lead), { struck, mate: one.mate });
  }

  /** `own` of command drone `w`'s drones are to ram, while it keeps enough to Defend. */
  function throwOwn(w) {
    if (queued === 0) ramIn = 0;
    let spare = Math.min(S.ram.own, s.flying(w) - S.defend.needs);
    for (let i = 0; i < N && spare > 0; i++) {
      if (state[i] !== 1 || wing[i] !== w) continue;
      enlist(i);
      spare--;
    }
  }

  /** Drone `i` dives, on the line that meets `who` as they go now. */
  function diveAt(i, who) {
    const R = S.ram;
    droneAt(i, _p);
    const to = leadTarget(_p, who.flight.position, who.flight.velocity, R.speed, _lead) ?? who.flight.position;
    _v.copy(to).sub(_p).setLength(R.speed);
    vx[i] = _v.x; vy[i] = _v.y; vz[i] = _v.z;
    dive[i] = R.life;
    rammed[i] = who === player ? 0 : who.id;
  }

  function stepBursts(dt) {
    const R = S.ram;
    if (queued > 0) {
      ramIn -= dt;
      if (ramIn <= 0) {
        burst();
        ramIn = R.every;
      }
    }
    for (let b = bursts.length - 1; b >= 0; b--) {
      const one = bursts[b];
      one.t -= dt;
      if (one.t > 0) continue;
      bursts.splice(b, 1);
      const { who } = one;
      for (const i of one.drones) {
        if (state[i] !== 4) continue;
        diveAt(i, who);
        burstFrom[i] = one;
      }
    }
  }

  /** Ramming drone `i` a step on: lit, it turns its nose on its mark; diving, it holds its line, led to where its mark was going. */
  function fly(i, dt) {
    const R = S.ram;
    if (stunned(i)) { adrift(i, rng.range(0.6, 1.4)); return; } // an EMP: loose for good
    if (dive[i] === 0) {
      const b = bursts.find((x) => x.drones.includes(i));
      const d = Math.exp(-2.2 * dt);
      vx[i] *= d; vy[i] *= d; vz[i] *= d;
      if (b) {
        tell[i] = Math.max(tell[i], 1 - b.t / (2 * R.tell));
        _v.copy(b.who.flight.position).sub(droneAt(i, _p)).setLength(90 * dt);
        vx[i] += _v.x; vy[i] += _v.y; vz[i] += _v.z;
      }
      return;
    }
    dive[i] -= dt;
    if (dive[i] <= 0) { gone(i); return; } // it missed, and burns out
    tell[i] = 1;
    const who = rammed[i] === 0 ? player : sim.wing.find((w) => w.id === rammed[i]);
    if (!who?.alive || who.unseen) return;
    _p.copy(who.flight.position).sub(droneAt(i, _v));
    if (_p.dot(_v.set(vx[i], vy[i], vz[i])) <= 0) heard(i, false); // gone by
  }

  // ---- the few that clamp on to a ship (states 5 and 6)
  const clampAsked = { seen: true, may: anywhere };
  const HOLDING = Object.freeze({ wall: true, guns: true, run: true, defend: true }); // what flies while they come: none that takes a boost to get out of
  const clamped = (i) => state[i] === 6;

  /** It is time for some of them: those nearest a ship blink and make ready. */
  function callClamps() {
    clampAsked.seen = player.alive && !player.unseen;
    const L = S.latch, who = markFor(boss, sim, 'latch', clampAsked);
    spend(boss, 'latch');
    if (!who) return;
    const { x, y, z } = who.flight.position, near = [];
    for (let i = 0; i < N; i++) if (fit(i) && s.commands[wing[i]].ship.alive) near.push(i);
    if (near.length < L.needs) return;
    near.sort((a, b) => gap2(a, x, y, z) - gap2(b, x, y, z));
    const few = L.few[stage()], mid = new Vector3();
    clamps.drones.length = 0;
    for (let k = 0; k < few; k++) { // out of the near ones, not all from one place
      const i = near[Math.min(near.length - 1, k * 5)];
      clamps.drones.push(i);
      state[i] = 5;
      clamps.spots[i] = k;
      dive[i] = L.life;
      s.alive--;
      mid.add(droneAt(i, _v));
    }
    Object.assign(clamps, { who, mate: mateOf(who), t: L.tell, on: 0, shake: 0, roll: 0 });
    clamps.was.copy(who.flight.quaternion);
    if (who !== player) pointsAt(sim, boss, 'latch', who, sim.time + L.tell + L.life);
    say('peels', mid.divideScalar(few), { mate: clamps.mate, first: !s.peeled });
    s.peeled = true;
  }

  /** Those still about: each comes, takes hold and holds, till it is thrown off, shot or its time is up. */
  function stepClamps(dt) {
    const L = S.latch, C = clamps;
    if (C.drones.length === 0) {
      clampIn -= dt;
      if (clampIn <= 0 && s.act === 'hold' && HOLDING[s.shape] && (!s.pair || HOLDING[s.second.shape]) && queued === 0 && bursts.length === 0) {
        callClamps();
        clampIn = L.every;
      }
      return;
    }
    const { who } = C, f = who.flight;
    C.t -= dt;
    if (C.on > 0) { // it boosts or rolls them off
      _q.copy(C.was).invert().multiply(f.quaternion);
      C.shake = f.boosting ? C.shake + dt : 0;
      C.roll = Math.max(0, C.roll + 2 * Math.abs(Math.asin(clamp(_q.z, -1, 1))) - 0.8 * dt);
      C.held += dt;
      if (C.shake >= L.boost || C.roll >= L.roll || C.held > L.holds || !who.alive) letGo(true);
    }
    C.was.copy(f.quaternion);
    C.on = 0;
    for (let k = C.drones.length - 1; k >= 0; k--) {
      const i = C.drones[k];
      if (state[i] === 6 && stunned(i)) adrift(i, rng.range(0.6, 1.4)); // an EMP
      if (state[i] === 6) C.on++;
      else if (state[i] !== 5) C.drones.splice(k, 1);
    }
  }

  /** Those on it are off, thrown clear; those still coming (`all`) with them. */
  function letGo(all = false) {
    const f = clamps.who.flight;
    let n = 0;
    for (const i of clamps.drones) {
      if (state[i] !== 6 && !(all && state[i] === 5)) continue;
      if (state[i] === 6) n++;
      droneAt(i, _v).sub(f.position).setLength(46).add(f.velocity);
      adrift(i, rng.range(0.7, 1.3));
      vx[i] = _v.x; vy[i] = _v.y; vz[i] = _v.z;
    }
    if (n > 0) say('shaken', f.position, { mate: clamps.mate });
  }

  /** Drone `i`, coming to clamp on, a step on: it blinks, then flies at its ship, and takes hold where it meets it. */
  function flyClamp(i, dt) {
    const L = S.latch, C = clamps, f = C.who.flight;
    if (stunned(i) || (dive[i] -= C.t > 0 ? 0 : dt) <= 0 || !C.who.alive || (C.who.unseen && C.t <= 0)) { adrift(i, rng.range(0.6, 1.4)); return; }
    _a.copy(f.position).sub(droneAt(i, _p));
    const d = _a.length();
    if (C.t > 0) { // out of its place, its lights blinking
      tell[i] = (C.t * 6) % 1 < 0.5 ? 1 : 0;
      const e = 1 - Math.exp(-2.5 * dt);
      _a.multiplyScalar(18 / Math.max(1, d)).add(formOf[wing[i]].drift);
      vx[i] += (_a.x - vx[i]) * e; vy[i] += (_a.y - vy[i]) * e; vz[i] += (_a.z - vz[i]) * e;
      return;
    }
    tell[i] = (s.time * 6) % 1 < 0.5 ? 1 : 0.3;
    _v.set(vx[i], vy[i], vz[i]);
    if (_v.lengthSq() < 1) _v.copy(_a);
    _v.normalize();
    _a.addScaledVector(f.velocity, Math.min(1, d / L.speed) * 0.7).normalize();
    const angle = _v.angleTo(_a);
    if (angle > 1e-4) _v.lerp(_a, Math.min(1, (L.turn * dt) / angle)).normalize();
    _v.multiplyScalar(L.speed);
    vx[i] = _v.x; vy[i] = _v.y; vz[i] = _v.z;
    if (d > C.who.radius + 4) return;
    state[i] = 6;
    if (C.on === 0) C.held = C.shake = C.roll = 0;
    C.on++;
    say('clamps', _p, { mate: C.mate, first: C.on === 1 });
  }

  /** Drone `i`, clamped on, is where its ship has it: under the hull and beside it, out of the pilot's sight line. */
  function rideHull(i) {
    const f = clamps.who.flight;
    _p.copy(GRIPS[clamps.spots[i]]).multiplyScalar(clamps.who.radius + 2.4).applyQuaternion(f.quaternion).add(f.position);
    px[i] = _p.x; py[i] = _p.y; pz[i] = _p.z;
    vx[i] = f.velocity.x; vy[i] = f.velocity.y; vz[i] = f.velocity.z;
    tell[i] = 0.3;
  }

  /** The share of its cruising speed ship `e` is left with those on it. */
  s.dragOn = (e) => (clamps.on > 0 && clamps.who === e ? 1 - S.latch.slows * clamps.on : 1);
  /** One that is on a ship of your side other than `mine`, or -1. */
  s.clampOff = (mine) => (clamps.on > 0 && clamps.who !== mine ? clamps.drones.find(clamped) ?? -1 : -1);

  /** Whether the way drone `i` flew this step passes within `r` of `p`. */
  function passed(i, p, r) {
    const dx = px[i] - ox[i], dy = py[i] - oy[i], dz = pz[i] - oz[i], len2 = dx * dx + dy * dy + dz * dz;
    const t = len2 > 1e-9 ? clamp(((p.x - ox[i]) * dx + (p.y - oy[i]) * dy + (p.z - oz[i]) * dz) / len2, 0, 1) : 0;
    return (ox[i] + dx * t - p.x) ** 2 + (oy[i] + dy * t - p.y) ** 2 + (oz[i] + dz * t - p.z) ** 2 < r * r;
  }

  /** Whether drone `i`'s last step met one of `solids`: rocks, planets, hulks. */
  function stopped(i, solids) {
    for (const solid of solids) {
      if (solid.alive === false || (solid.reach && !passed(i, solid.pos, solid.reach))) continue;
      if (!solid.spheres) { if (passed(i, solid.pos, solid.radius)) return true; } else for (const r of solid.spheres) if (passed(i, r.pos, r.radius)) return true;
    }
    return false;
  }

  /** What a diving drone meets: a rock or a hulk stops it; a ship of your side it bursts on, once. */
  function collide() {
    for (let i = 0; i < N; i++) {
      if (!diving(i)) continue;
      if (stopped(i, io.rocks) || stopped(i, sim.bodies) || stopped(i, io.hulks) || stopped(i, io.wrecks)) { gone(i); continue; }
      let met = player.alive && passed(i, player.flight.position, player.radius + 3) ? player : null;
      if (!met) for (const w of sim.wing) if (w.alive && passed(i, w.flight.position, w.radius + 3)) { met = w; break; }
      if (!met) continue;
      heard(i, true);
      io.hurt(met, S.ram.damage * io.damageScale(boss), _v.set(-vx[i], -vy[i], -vz[i]).normalize());
      gone(i);
    }
  }

  // ---- the grid, and damage
  const deaf = () => boss.arrival > 0; // nothing hurts it while it is still jumping in
  const _spent = new Vector3();
  /** Whether drone `i` is out in the open, for your side's fire to meet: not dead, and not in its cell. */
  const out = (i) => state[i] !== 0 && state[i] !== 3;
  function index() {
    head.fill(-1);
    for (let i = 0; i < N; i++) {
      if (!out(i)) continue;
      const key = keyOf(Math.floor(px[i] / CELL), Math.floor(py[i] / CELL), Math.floor(pz[i] / CELL)), b = bucketOf(key);
      cellOf[i] = key;
      next[i] = head[b];
      head[b] = i;
    }
  }

  /** The drones whose cells reach within `r` of (x, y, z), into `found`; how many. */
  function gather(x, y, z, r) {
    let n = 0;
    for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) {
      for (let b = Math.floor((y - r) / CELL); b <= Math.floor((y + r) / CELL); b++) {
        for (let c = Math.floor((z - r) / CELL); c <= Math.floor((z + r) / CELL); c++) {
          const key = keyOf(a, b, c);
          for (let i = head[bucketOf(key)]; i >= 0; i = next[i]) if (cellOf[i] === key && state[i] !== 0) found[n++] = i;
        }
      }
    }
    return n;
  }

  const gap2 = (i, x, y, z) => (px[i] - x) ** 2 + (py[i] - y) ** 2 + (pz[i] - z) ** 2;

  /** The nearest drone within `reach` of drone `i`, or -1. */
  function nextTo(i, reach) {
    const n = gather(px[i], py[i], pz[i], reach);
    let who = -1, best = reach * reach;
    for (let k = 0; k < n; k++) {
      const j = found[k], d = gap2(j, px[i], py[i], pz[i]);
      if (j !== i && state[j] !== 0 && d < best) { best = d; who = j; }
    }
    return who;
  }

  function kill(i) {
    if (state[i] === 0) return;
    if (state[i] === 1 || state[i] === 7) s.alive--;
    state[i] = 0;
    s.killed++;
  }

  /** Drone `i` breaks up of itself: no kill of anyone's. */
  function gone(i) {
    kill(i);
    s.killed--;
  }

  /** Drone `i` loses its orders: it drifts, and breaks up `seconds` on. */
  function adrift(i, seconds) {
    if (state[i] === 1 || state[i] === 7) s.alive--;
    state[i] = 2;
    tell[i] = 0;
    news[i] = 0;
    fuse[i] = seconds;
  }

  /** Throw the drones within `reach` of (x, y, z) off their places. */
  function jolt(x, y, z, reach, push) {
    const n = gather(x, y, z, reach);
    for (let k = 0; k < n; k++) {
      const i = found[k];
      if (state[i] !== 1) continue;
      const dx = px[i] - x, dy = py[i] - y, dz = pz[i] - z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d >= reach) continue;
      const f = (push * (1 - (0.6 * d) / reach)) / Math.max(d, 1);
      vx[i] += dx * f; vy[i] += dy * f; vz[i] += dz * f;
      thrown[i] = Math.max(thrown[i], S.thrown * (1 - (0.5 * d) / reach));
    }
  }

  /** `amount` lands on drone `i`, and what it does not need goes on to the next: a big hit tears a hole, a small one takes a drone. */
  function tear(i, amount, carry) {
    let left = amount, k = i, n = 0;
    const x = px[i], y = py[i], z = pz[i];
    while (k >= 0 && left > 0.5 && n < S.most) {
      if (hp[k] <= left) {
        left = (left - hp[k]) * carry + S.cell * S.hull * tough;
        const on = nextTo(k, S.reach);
        kill(k);
        k = on;
        n++;
      } else {
        hp[k] -= left;
        thrown[k] = Math.max(thrown[k], S.thrown * 1.4); // out of its place
        const a = n * 2.4 + k;
        vx[k] += Math.cos(a) * 40; vy[k] += Math.sin(a) * 40;
        left = 0;
      }
    }
    jolt(x, y, z, S.jolt + n * 1.5, 40 + n * 3);
    return n;
  }

  /** `amount` on drone `i` alone: an arc's leap and a slug's glance take one drone each, the leaping being theirs already. */
  function strike(i, amount) {
    if (hp[i] <= amount) kill(i);
    else {
      hp[i] -= amount;
      thrown[i] = Math.max(thrown[i], S.thrown);
    }
  }

  let hitAt = 0;
  /** The first drone the way from `a` to `b` meets within `pad` of its line before `upTo` of it, but those bolt `b` has hit and those on the hull of the ship (`by`) that fires; -1 none. `hitAt`: how far along. */
  function first(a, b, pad, upTo, hits = null, by = -1) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, len2 = dx * dx + dy * dy + dz * dz;
    const r = S.hit + pad, c = s.bound, per = len2 > 1e-9 ? 1 / len2 : 0; // a mine at rest meets what reaches it
    const cx = c.x - a.x, cy = c.y - a.y, cz = c.z - a.z, tc = clamp((cx * dx + cy * dy + cz * dz) * per, 0, 1), far = s.reach + r;
    if ((cx - dx * tc) ** 2 + (cy - dy * tc) ** 2 + (cz - dz * tc) ** 2 > far * far) return -1;
    const len = Math.sqrt(len2), steps = Math.max(1, Math.ceil(len / CELL));
    let best = upTo, who = -1;
    for (let step = 0; step < steps && who < 0; step++) { // a cell's length at a time, so a fast slug finds the first
      const mid = (step + 0.5) / steps;
      const n = gather(a.x + dx * mid, a.y + dy * mid, a.z + dz * mid, len / steps / 2 + r);
      for (let k = 0; k < n; k++) {
        const i = found[k];
        if (clamped(i) && clamps.who.id === by) continue;
        const ex = px[i] - a.x, ey = py[i] - a.y, ez = pz[i] - a.z, t = clamp((ex * dx + ey * dy + ez * dz) * per, 0, 1);
        if (t <= best && (ex - dx * t) ** 2 + (ey - dy * t) ** 2 + (ez - dz * t) ** 2 <= r * r && !(hits && hits.includes(-2 - i))) { best = t; who = i; }
      }
    }
    hitAt = best;
    return s.shape === 'ship' ? sheetMet(a, b, best, who, hits) : who;
  }

  /** The warship's armour: a shot from `a` to `b` that meets a whole sheet before `upTo` strikes the nearest of the four that hold it, else `who`. */
  function sheetMet(a, b, upTo, who, hits) {
    const { sheets, whole, manned } = s.ship;
    aboard(a.x, a.y, a.z, _from);
    aboard(b.x, b.y, b.z, _to);
    let met = -1;
    for (let p = 0; p < sheets.length; p++) {
      if (!whole[p]) continue;
      const { out, mid, reach } = sheets[p], from = out.dot(_from) - out.dot(mid), to = out.dot(_to) - out.dot(mid);
      if (from * to > 0 || from === to) continue;
      const t = from / (from - to);
      if (t > hitAt || t > upTo) continue;
      const x = _from.x + (_to.x - _from.x) * t - mid.x, y = _from.y + (_to.y - _from.y) * t - mid.y, z = _from.z + (_to.z - _from.z) * t - mid.z;
      if (x * x + y * y + z * z > 0.62 * reach * reach) continue;
      hitAt = t;
      met = p;
    }
    if (met < 0) return who;
    _to.sub(_from).multiplyScalar(hitAt).add(_from); // where, in its own frame
    let best = Infinity, struck = who;
    for (const j of sheets[met].four) {
      const i = manned[j], { x, y, z } = s.ship.slots[j], d = (x - _to.x) ** 2 + (y - _to.y) ** 2 + (z - _to.z) ** 2;
      if (d < best && !(hits && hits.includes(-2 - i))) { best = d; struck = i; }
    }
    return struck;
  }

  /** Where drone `i` is, into `out`. */
  const droneAt = (i, out) => out.set(px[i], py[i], pz[i]);

  /** Bolt `b` of your side's leaps on from drone `i`, as an arc does from a ship: each leap a share of the one before. */
  function leap(b, i) {
    let k = i, share = 1;
    for (let n = 0; n < b.leaps; n++) {
      const on = nextTo(k, b.leap);
      if (on < 0) break;
      share *= b.falloff;
      io.emit({ type: 'arc', owner: b.owner, seed: b.serial * 8 + n, from: droneAt(k, new Vector3()), to: droneAt(on, new Vector3()) });
      strike(on, b.damage * share);
      k = on;
    }
    b.leaps = 0;
  }

  /**
   * Your side's bolt `b` this step, up to `upTo` of its way (where something else stops or meets it): what it tears. A
   * slug with a bounce left glances on to another drone. True when its step is over: spent here, or glanced off.
   */
  s.takeBolt = (b, upTo) => {
    if (deaf()) return false;
    const reach = b.burst || b.radius;
    for (let g = 0; g < 12; g++) {
      const i = first(b.prev, b.pos, reach, upTo, b.hits, b.source);
      if (i < 0) return false;
      const t = hitAt, was = s.killed, out = _spent.copy(b.prev).lerp(b.pos, t);
      b.hits.push(-2 - i);
      io.harm(b.source, b.damage);
      if (b.burst > 0) io.emit({ type: 'burst', kind: 'flak', pos: out.clone(), radius: b.burst, by: b.source });
      if (b.bounced) strike(i, b.damage);
      else tear(i, b.damage, b.bounces ? S.glance : S.carry);
      if (b.leaps) leap(b, i);
      sayHit(out, was);
      if (b.bounces) {
        const on = nextTo(i, b.bounce.reach);
        if (on >= 0) {
          sim.projectiles.bounce(b, out);
          droneAt(on, _v).sub(out).normalize().multiplyScalar(b.vel.length());
          b.vel.copy(_v);
          b.pos.copy(out);
          b.prev.copy(out);
          b.damage *= b.bounce.share;
          b.life = b.bounce.life;
          b.bounces--;
          b.pierce = 1;
          io.emit({ type: 'ricochet', owner: b.owner, pos: out.clone(), found: true });
          return true; // its step is over: it flies on from here
        }
      }
      if (--b.pierce <= 0) {
        sim.projectiles.kill(b, out);
        return true;
      }
    }
    return false;
  };

  /** A blast of `radius` at `p`: full in the middle, half at the edge, to the nearest of those in it, and the rest thrown. */
  s.blast = (p, radius, damage, source) => {
    if (deaf()) return;
    io.harm(source, damage);
    const n = gather(p.x, p.y, p.z, radius), was = s.killed;
    let kept = 0;
    for (let k = 0; k < n; k++) {
      const i = found[k], d = Math.sqrt(gap2(i, p.x, p.y, p.z));
      if (d >= radius) continue;
      let j = Math.min(kept, S.blastMost - 1);
      if (kept === S.blastMost && d >= nearestD[j]) continue;
      for (; j > 0 && nearestD[j - 1] > d; j--) { nearest[j] = nearest[j - 1]; nearestD[j] = nearestD[j - 1]; }
      nearest[j] = i; nearestD[j] = d;
      if (kept < S.blastMost) kept++;
    }
    for (let k = 0; k < kept; k++) {
      const i = nearest[k], a = damage * (1 - (0.5 * nearestD[k]) / radius);
      if (hp[i] <= a) kill(i);
      else hp[i] -= a;
    }
    if (kept > 0) sayHit(p, was);
    jolt(p.x, p.y, p.z, radius * 1.6, 90);
  };

  /**
   * Your side's missile, flak shell or mine `o` this step: whether it met a drone, within `pad` of its way. It goes off there if it
   * has a blast to go off with (the world's to say); else it tears the drone and is spent.
   */
  s.takeShot = (o, pad) => {
    if (deaf()) return false;
    const i = first(o.prev, o.pos, pad, 1, null, o.source);
    if (i < 0) return false;
    const at = _spent.copy(o.prev).lerp(o.pos, hitAt);
    if (!io.goesOff(o, at)) {
      io.harm(o.source, o.damage);
      io.emit({ type: 'ordnanceHit', targetId: null, pos: at.clone() });
      const was = s.killed;
      tear(i, o.damage, S.blastCarry);
      sayHit(at, was);
      sim.ordnance.kill(o);
    }
    return true;
  };

  /** A lance from `from` to `to`: a clean tunnel through every drone along it, and those beside it thrown. */
  s.beam = (from, to, damage, source) => {
    if (deaf()) return;
    io.harm(source, damage);
    _b.copy(to).sub(from);
    const len2 = _b.lengthSq();
    if (len2 < 1e-9) return;
    const was = s.killed;
    let met = -1, soonest = 2; // the first it meets
    for (let i = 0; i < N; i++) {
      if (!out(i) || (clamped(i) && clamps.who.id === source)) continue;
      _a.set(px[i], py[i], pz[i]).sub(from);
      const t = clamp(_a.dot(_b) / len2, 0, 1), d = _a.addScaledVector(_b, -t).length();
      if (d < S.hit + S.lance) {
        strike(i, damage);
        if (t < soonest) [met, soonest] = [i, t];
      } else if (d < S.jolt && state[i] === 1) {
        vx[i] += (_a.x / d) * 60; vy[i] += (_a.y / d) * 60; vz[i] += (_a.z / d) * 60;
        thrown[i] = Math.max(thrown[i], S.thrown * (1 - (0.5 * d) / S.jolt));
      }
    }
    if (met >= 0) sayHit(droneAt(met, _v), was);
  };

  const bite = (puff) => puff.damage;
  /** Your spore pods' clouds eat every drone in them, its damage a second. */
  s.spores = (clouds, step, source) => {
    if (deaf()) return;
    let hurt = 0;
    for (let i = 0; i < N; i++) {
      if (!out(i)) continue;
      const puff = clouds.touching(droneAt(i, _v), S.hit, bite);
      if (!puff) continue;
      hurt = puff.damage * step;
      if (hp[i] > hurt) hp[i] -= hurt;
      else {
        kill(i);
        sayHit(_v, s.killed - 1); // eaten away: heard only as it goes
      }
    }
    if (hurt) io.harm(source, hurt);
  };

  /** An EMP at `pos`: every drone within `radius` is loose for `seconds`: no shape, no fire. */
  s.stun = (pos, radius) => {
    for (let i = 0; i < N; i++) if (out(i) && state[i] !== 2 && gap2(i, pos.x, pos.y, pos.z) < radius * radius) thrown[i] = Math.max(thrown[i], S.stun);
  };

  /** The drone flying nearest `from`, or -1 with none. */
  s.nearestDrone = (from) => {
    let who = -1, best = Infinity;
    for (let i = 0; i < N; i++) {
      if (!out(i) || state[i] === 2 || clamped(i)) continue;
      const d = gap2(i, from.x, from.y, from.z);
      if (d < best) { best = d; who = i; }
    }
    return who;
  };

  /** How many drones of command drone `w`'s are still under it, those yet to leave their cells among them. */
  s.flying = (w) => {
    let n = 0;
    for (let i = 0; i < N; i++) if ((state[i] === 1 || state[i] === 3 || state[i] === 7) && wing[i] === w) n++;
    return n;
  };

  /**
   * The boss bar: a like share to each of the command drones it shows from the start, its hull and its part of the drones, whoever flies them now. It only falls,
   * to nothing with the third; then the fourth wakes, and it climbs to the half that is that one's hull.
   */
  let least = K; // the drones' part of it, in command drones' shares: more of them coming does not fill it again
  s.bar = () => {
    if (s.fourth) return 0.5 * clamp((s.time - s.woke) / S.wake.climbs, 0, 1) * (s.fourth.ship.dmg.hull / s.fourth.ship.dmg.hullMax);
    let up = 0, sum = 0;
    for (const c of s.commands) {
      if (!c.ship.alive) continue;
      sum += S.share * (c.ship.dmg.hull / c.ship.dmg.hullMax);
      up++;
    }
    let left = 0;
    for (let w = 0; w < K; w++) left += s.flying(w);
    least = Math.min(least, up, left / (flock / K));
    return (sum + (1 - S.share) * least) / K;
  };
  /** Where a stage ends on that bar. */
  s.marks = () => (K === 4 ? FOURTHS : s.fourth ? LATER : EARLIER);

  /** A show opening with command drones already down: their drones are long gone. */
  s.dismiss = () => {
    for (const c of s.commands) {
      if (c.ship.alive || c.fell || (c.w === 2 && more())) continue; // (the third's fall is the fight's own to see: it brings the fourth)
      c.fell = true;
      for (let i = 0; i < N; i++) if (wing[i] === c.w && state[i] !== 0) { state[i] = 0; s.alive--; }
    }
    countLiving();
    index();
  };

  /**
   * A command drone is down. A few of its drones come to ram, in bursts; the rest go over to the others and all regroup, so that
   * their shapes grow. With the last one down
   * the fight is won, and every drone loses its orders and falls away, breaking up as the news reaches it.
   */
  function commandDown(c) {
    c.fell = true;
    countLiving();
    const waits = living === 0 && more(); // …but one
    const heirs = livingWings();
    let wave = 0, mine = 0;
    for (let i = 0; i < N; i++) {
      const its = wing[i] === c.w;
      if (its && state[i] === 3) { state[i] = 0; s.alive--; } // never launched: it leaves as it came
      if (living ? !its || state[i] !== 1 : (!out(i) || (state[i] === 2 && fuse[i] !== Infinity))) continue; // (Infinity: dark, its lights not yet back)
      vx[i] += rng.range(-12, 12); vy[i] += rng.range(-12, 12); vz[i] += rng.range(-12, 12);
      if (c === s.fourth) { // its ship is blown apart from the heart
        const d = Math.sqrt(gap2(i, c.pos.x, c.pos.y, c.pos.z)) || 1, push = 34 / (1 + d / 60) / d;
        vx[i] += (px[i] - c.pos.x) * push; vy[i] += (py[i] - c.pos.y) * push; vz[i] += (pz[i] - c.pos.z) * push;
      }
      if (living) {
        if (Math.floor((mine + 1) * S.ram.few) > Math.floor(mine * S.ram.few)) enlist(i); // evenly through them
        else {
          wing[i] = heirs[mine % heirs.length];
          joins[i] = 1;
        }
        mine++;
        continue;
      }
      const late = Math.sqrt(gap2(i, c.pos.x, c.pos.y, c.pos.z)) / S.drift.news; // the news reaches it
      wave = Math.max(wave, late);
      adrift(i, waits ? Infinity : late + rng.range(S.drift.last[0], S.drift.last[1])); // they go out slowly, to be watched
      news[i] = late;
    }
    const stands = heirs.some((w) => s.commands[w].ship.alive); // none: they fell at one blow
    if (living) {
      if (stands || more()) say('fell', c.pos, { left: living, rams: queued > 0, of: K });
    } else {
      if (waits) say('fell', c.pos, { left: 0, rams: false });
      say('lightsOut', c.pos, { lasts: wave, last: !s.done });
    }
    if (way === 'four') { // the rest close ranks
      for (const w of heirs) if (s.commands[w].ship.alive) shut(s.commands[w], S.braced.four.shuts);
    } else if (way === 'three' && living === 1 && stands) { // nobody comes after it: it is as hard to kill as a fourth, and more fly in to it
      brace(s.commands[heirs[0]].ship.dmg);
      flyIn(s.commands[heirs[0]]);
    }
    due = 0;
    ramIn = S.ram.first;
    for (const F of forms) {
      spend(boss, F.attack);
      F.guarded = null;
      F.t = 0;
      F.act = 'form';
      F.shape = living ? 'loose' : waits ? 'dark' : 'gone';
      F.over = S.regroup;
    }
    gatherUp();
    if (living) return;
    queued = 0;
    bursts.length = 0;
    clamps.drones.length = clamps.on = 0;
    if (waits) hide(c);
    else s.done = true;
  }

  const HOLDS = { wall: holdWall, guns: holdGuns, run: holdRun, spear: holdSpear, cage: holdCage, defend: holdDefend, drill: holdDrill, ship: holdShip };

  /** `F`'s clock: what it flies, forming or holding. */
  function stepShape(F, dt) {
    if (F.shape === 'dark' || F.shape === 'wake') { F.t += dt; return; } // see stepWake
    if (F.shape === 'loose' || F.shape === 'arrive') {
      F.t += dt;
      if (F.t >= F.over && !s.launch) begin();
      return;
    }
    F.t += dt;
    const { at, markPos, markVel, way, drift } = F;
    if (F.shape === 'cage') { // yours, whoever the rule would name
      F.mark = player;
      markPos.copy(youAt());
      markVel.copy(player.flight.velocity);
    } else findMark(F);
    if (F.act === 'form') {
      if (F.shape === 'guns' || F.shape === 'cage') at.lerp(markPos, 1 - Math.exp(-3 * dt));
      else if (F.shape === 'spear' || F.shape === 'drill') {
        face(F, at, markPos);
        F.spun += 0.2 * S.drill.spin * dt;
      } else if (F.shape === 'run') at.copy(markPos);
      else if (F.shape === 'wall') { // still ahead of its mark as it forms
        _a.copy(markPos).addScaledVector(way, -S.wall.off);
        at.lerp(_a, 1 - Math.exp(-0.9 * dt));
        face(F, at, markPos);
      } else if (F.shape === 'defend') at.copy(F.guarded.pos);
      if (F.shape === 'ship') { // done once the last of it has come
        harass(dt);
        sail(dt);
        mend(dt);
        at.addScaledVector(drift, dt);
        if (s.launch || F.t < F.over) return;
        F.act = 'hold';
        F.t = 0;
        return;
      }
      if (F.t >= F.over) {
        F.act = 'hold';
        F.t = 0;
        F.beat = F.shape === 'wall' ? S.stage.wallEvery[stage()] - S.wall.tell - S.wall.first : 0;
      }
      if (F.shape === 'run') drift.set(0, 0, 0);
      return;
    }
    const done = HOLDS[F.shape](F, dt);
    at.addScaledVector(drift, dt);
    if (!done && F.t < held(F)) return; // a bombing run is over when its streams are by, a Defend by its own clock
    if (s.pair && queued === 0) beginForm(F); // each of the two goes on by itself
    else begin();
  }

  /** Whether its ship is open to you there: a hole of four or more about its heart, or its stern. */
  function bared(c) {
    _a.copy(player.flight.position).sub(c.pos);
    if (_a.dot(s.way) < -0.85 * _a.length()) return true;
    let n = 0;
    for (let j = 0; j < s.ship.slots.length; j++) if (s.ship.torn[j] > 0 && s.ship.slots[j].spare === 0 && Math.abs(s.ship.slots[j].z) < 34) n++;
    return n >= 4;
  }

  /** The command drones: lit or dark, where they fly, and whether one calls the rest to it. */
  function stepCommands(dt) {
    const unled = sim.wing.length > 0 && harmShare(boss, player.id, sim.time) < S.led;
    for (const c of s.commands) {
      const { ship } = c;
      if (!ship.alive) continue;
      ship.unled = unled;
      if (s.launch && !s.fourth) { // on its cradle, then rising off it; dark till it has its first order to give
        if (c.rides && s.launch.t < s.launch.lifts(c.w)) ride(c);
        else rise(c, dt);
        continue;
      }
      const F = formOf[c.w], m = counts[c.w], left = s.flying(c.w);
      c.bare = s.wakes === null && left <= S.bare * (c === s.fourth ? N : flock / K);
      const n = gather(c.pos.x, c.pos.y, c.pos.z, S.cover);
      let round = 0;
      for (let q = 0; q < n; q++) if (state[found[q]] === 1 && gap2(found[q], c.pos.x, c.pos.y, c.pos.z) < S.cover * S.cover) round++;
      c.lit = c.bare ? 1 : Math.max(round <= S.few || F.guarded === c ? 0.3 : 0, c.lit - dt);
      if (F.shape === 'ship' && c.lit < 0.3 && (F.act === 'form' || s.ship.open > 0 || bared(c))) c.lit = 0.3;
      if (F.shape === 'wake') c.lit = 1;
      if (F.shape === 'dark') c.lit = 0;
      ship.hidden = c.lit <= 0; // dark, it is not marked; a shot that meets it still hurts it
      const guarding = F.shape === 'defend' && F.guarded === c;
      if (ship.stun > 0 || F.shape === 'loose' || F.shape === 'arrive' || F.shape === 'dark' || F.shape === 'wake') c.vel.multiplyScalar(Math.exp(-0.8 * dt));
      else if (F.act === 'form' && F.t < 0.8 && !guarding) c.vel.multiplyScalar(Math.exp(-3 * dt)); // it sends its drones off before it moves itself
      else if (guarding) c.vel.lerp(F.drift, 1 - Math.exp(-2 * dt));
      else {
        place(F, kIn[c.w], -1, Math.max(1, m), c.w, _slot);
        _a.copy(_slot).sub(c.pos).multiplyScalar(2.4).add(F.drift).clampLength(0, F.shape === 'ship' ? S.ship.drive.speed + 20 : c.bare ? S.bareSpeed : F.shape === 'spear' ? S.spear.speed + 10 : S.speed);
        c.vel.add(_a.sub(c.vel).clampLength(0, 260 * dt));
      }
      c.pos.addScaledVector(c.vel, dt);
      if (guarding && F.act === 'hold') F.at.copy(c.pos);
      ship.flight.position.copy(c.pos);
      ship.flight.velocity.copy(c.vel);
      _a.copy(c.vel.lengthSq() > 3600 ? c.vel : _b.copy(player.flight.position).sub(c.pos)).normalize();
      ship.flight.quaternion.rotateTowards(_q.setFromUnitVectors(BACK, _a), 2.5 * dt);
      pickGunMark(ship, boss, sim, dt, c.sights);
      if (c === s.fourth && ship.phase >= 2 && !s.ship && !s.launch && s.wakes === null) layDown(c);
      const settled = F.shape !== 'loose' && F.shape !== 'arrive';
      if (living === 1 && known < N && ship.phase >= 2 && settled) flyIn(c); // the other half of those the three keep back
      // Hurt to half its hull (it seals there), it calls the rest back to it, once.
      if (!c.defended && c !== s.fourth && ship.phase >= 2 && settled) {
        c.defended = true;
        if (s.alive >= S.defend.needs) begin('defend', c);
        c.lit = 1.2;
      }
    }
  }

  /** Command drone `c` is sealed for `seconds` at least, and it is seen and heard to be. */
  function shut(c, seconds) {
    const { staying } = c.ship.dmg, was = staying.seal;
    if (was <= 0) io.seal(c.ship);
    c.lit = Math.max(c.lit, S.lit);
    staying.seal = Math.max(was, seconds);
  }

  /** Half of those the Swarm of three keeps back fly in to command drone `c`, its last, from both sides. */
  function flyIn(c) {
    const W = S.swell;
    _a.copy(c.pos).sub(player.flight.position).setY(0);
    if (_a.lengthSq() < 1) _a.copy(BACK);
    _a.normalize();
    for (let n = 0; n < swell / 2; n++) {
      const i = known++, side = n % 2 ? -1 : 1;
      strays(i);
      _b.copy(_a).applyAxisAngle(UP, side * W.side);
      _p.copy(c.pos).addScaledVector(_b, W.off + W.apart * (n >> 1));
      _p.x += 9 * jx[i]; _p.y += 9 * jy[i]; _p.z += 9 * jz[i];
      px[i] = ox[i] = _p.x; py[i] = oy[i] = _p.y; pz[i] = oz[i] = _p.z;
      _v.copy(c.pos).sub(_p).setLength(S.top);
      vx[i] = _v.x; vy[i] = _v.y; vz[i] = _v.z;
      wing[i] = c.w;
      state[i] = joins[i] = 1;
      hp[i] = S.hull * tough;
      s.alive++;
    }
    shut(c, W.seals);
    say('more', c.pos);
  }

  /** Command drone `c` on its cradle. */
  function ride(c) {
    const { flight } = c.ship;
    s.launch.cradle(c.w, c.pos);
    c.vel.copy(s.launch.flight.velocity);
    c.ship.hidden = true;
    flight.position.copy(c.pos);
    flight.velocity.copy(c.vel);
    flight.quaternion.copy(s.launch.flight.quaternion);
  }

  /** …and up off it, coming round to face you. */
  function rise(c, dt) {
    const { flight } = c.ship;
    c.rides = false;
    s.launch.aloft(c.w, _slot).sub(c.pos).multiplyScalar(2.2 / LAUNCH.lifts).clampLength(0, S.speed).add(s.launch.flight.velocity);
    c.vel.add(_slot.sub(c.vel).clampLength(0, 150 * dt));
    c.pos.addScaledVector(c.vel, dt);
    flight.position.copy(c.pos);
    flight.velocity.copy(c.vel);
    flight.quaternion.rotateTowards(_q.setFromUnitVectors(BACK, _a.copy(player.flight.position).sub(c.pos).normalize()), 1.5 * dt);
  }

  /** The launch ship's clock: its drones leave their cells as their time comes, and it goes. */
  function stepLaunch(dt) {
    const l = s.launch, was = l.t;
    const pace = !l.back || was < 0 ? 1 : s.shape === 'ship' && was < LAUNCH.last ? S.build.pace : S.wake.quick; // back in the middle of a fight, it is quick about it, but where the warship goes up from its racks
    l.step(dt * pace);
    for (let w = 0; w < l.racks.length; w++) { // a rack is a command drone's own as it first comes: with it down, there is nothing left in it (four share the three)
      const { from, lasts } = l.racks[w];
      if ((l.back || K === 4 || !s.commands[w].fell) && was < from && l.t >= from) say('rack', l.rack(w, _p), { lasts: lasts / pace, rack: w });
    }
    if (was < LAUNCH.leaves && l.t >= LAUNCH.leaves) say('jumpOut', l.flight.position, { lasts: (LAUNCH.gone - LAUNCH.leaves) / pace });
    for (let i = 0; i < N; i++) {
      if (state[i] !== 3) continue;
      if (l.t < l.due(i)) {
        l.cell(i, _p);
        ox[i] = px[i]; oy[i] = py[i]; oz[i] = pz[i];
        px[i] = _p.x; py[i] = _p.y; pz[i] = _p.z;
        continue;
      }
      l.cell(i, _p, _v);
      state[i] = 1;
      wait[i] = LAUNCH.clear;
      joins[i] = l.back && s.shape !== 'ship' ? 1 : 0;
      _v.multiplyScalar(LAUNCH.out).add(l.flight.velocity);
      vx[i] = _v.x; vy[i] = _v.y; vz[i] = _v.z;
    }
    if (l.gone) s.launch = null;
  }

  function stepDrones(dt) {
    const ragged = s.shape === 'ship' ? 0.7 : S.ragged[stage()];
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let i = 0; i < N; i++) {
      if (state[i] === 0) continue;
      if (state[i] === 3) { sx += px[i]; sy += py[i]; sz += pz[i]; n++; continue; } // the launch ship has it
      ox[i] = px[i]; oy[i] = py[i]; oz[i] = pz[i];
      tell[i] = Math.max(0, tell[i] - dt * 3.5);
      if (state[i] === 2) { // adrift: no engine, no orders
        fuse[i] -= dt;
        news[i] -= dt;
        if (fuse[i] <= 0) { kill(i); continue; }
      } else if (state[i] === 4) {
        thrown[i] = Math.max(0, thrown[i] - dt);
        fly(i, dt);
        if (state[i] === 0) continue;
      } else if (state[i] === 5) {
        thrown[i] = Math.max(0, thrown[i] - dt);
        flyClamp(i, dt);
      } else if (state[i] === 7) thrown[i] = Math.max(0, thrown[i] - dt); // thrown by the cannon: see stepShells
      else if (state[i] === 6) {
        thrown[i] = Math.max(0, thrown[i] - dt);
        rideHull(i);
        sx += px[i]; sy += py[i]; sz += pz[i]; n++;
        continue;
      } else {
        const w = wing[i], F = formOf[w];
        if (thrown[i] > 0) { // off its place: it drifts and rights itself
          thrown[i] -= dt;
          const d = Math.exp(-1.6 * dt);
          vx[i] *= d; vy[i] *= d; vz[i] *= d;
        } else if (s.launch && F.shape === 'arrive') { // straight out of its cell, then to its place in the ranks beside the ship
          if (wait[i] > 0) wait[i] -= dt;
          else {
            s.launch.rank(i, _slot);
            const e = 1 - Math.exp(-3.5 * dt), v = s.launch.flight.velocity;
            vx[i] += ((_slot.x - px[i]) * 1.6 + v.x - vx[i]) * e; vy[i] += ((_slot.y - py[i]) * 1.6 + v.y - vy[i]) * e; vz[i] += ((_slot.z - pz[i]) * 1.6 + v.z - vz[i]) * e;
          }
        } else if (joins[i] && F.shape !== 'dark') { // over to the one that has it now, its lights up
          const to = s.commands[w].pos;
          _slot.set(to.x + jx[i] * 46 - px[i], to.y + jy[i] * 46 - py[i], to.z + jz[i] * 46 - pz[i]).multiplyScalar(1.5).clampLength(0, S.top);
          const e = 1 - Math.exp(-2.6 * dt);
          vx[i] += (_slot.x - vx[i]) * e; vy[i] += (_slot.y - vy[i]) * e; vz[i] += (_slot.z - vz[i]) * e;
          tell[i] = Math.max(tell[i], 0.45);
        } else if (F.shape === 'loose' || F.shape === 'arrive' || F.shape === 'wake') {
          const d = Math.exp(-0.7 * dt), a = s.time * 1.3 + i;
          vx[i] = vx[i] * d + jx[i] * 14 * dt + Math.cos(a) * 9 * dt; vy[i] = vy[i] * d + jy[i] * 14 * dt; vz[i] = vz[i] * d + jz[i] * 14 * dt + Math.sin(a) * 9 * dt;
        } else if (wait[i] > 0) {
          wait[i] -= dt;
          const d = Math.exp(-2.2 * dt);
          vx[i] *= d; vy[i] *= d; vz[i] *= d;
        } else {
          const waits = F.shape === 'ship' && calls[i] > 0, aims = F.shape === 'ship' && !waits && s.ship.slots[rank[i]].spare < 0;
          if (waits) {
            calls[i] -= dt;
            harry(i, _slot);
            placed[i] = 0;
          } else {
            place(F, kIn[w], rank[i], Math.max(1, counts[w]), w, _slot);
            if (F.shape === 'ship') placed[i] = gap2(i, _slot.x, _slot.y, _slot.z) < 81 ? 1 : 0;
          }
          const charging = F.act === 'hold' && (F.shape === 'spear' || F.shape === 'drill'), top = charging ? S[F.shape].top : aims ? S.ship.cannon.top : S.top, accel = charging ? S[F.shape].accel : aims ? S.ship.cannon.accel : S.accel;
          const drift = waits ? _p.copy(F.markVel) : F.shape === 'ship' ? _p.copy(_slot).sub(F.at).cross(s.ship.spin).negate().add(F.drift) : charging && F.shape === 'drill' ? _p.copy(_slot).sub(F.at).cross(F.way).multiplyScalar(-S.drill.spin * Math.min(1, F.t / S.drill.tell)).add(F.drift) : F.drift;
          if (aims) drift.add(_v.copy(s.ship.swings).cross(_a.copy(_slot).sub(s.ship.pivot))); // it swings with its gun
          const wob = s.time * 0.9 + i, stray = ragged * (0.7 + 0.3 * Math.sin(wob));
          let ax = (_slot.x + jx[i] * stray - px[i]) * S.pull + drift.x, ay = (_slot.y + jy[i] * stray - py[i]) * S.pull + drift.y, az = (_slot.z + jz[i] * ragged - pz[i]) * S.pull + drift.z;
          const v = Math.sqrt(ax * ax + ay * ay + az * az);
          if (v > top) { ax *= top / v; ay *= top / v; az *= top / v; }
          ax -= vx[i]; ay -= vy[i]; az -= vz[i];
          const q = Math.sqrt(ax * ax + ay * ay + az * az), g = accel * dt, u = q > g ? g / q : 1;
          vx[i] += ax * u; vy[i] += ay * u; vz[i] += az * u;
        }
      }
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; pz[i] += vz[i] * dt;
      sx += px[i]; sy += py[i]; sz += pz[i]; n++;
    }
    part(dt);
    if (n) {
      s.bound.set(sx / n, sy / n, sz / n);
      let far = 0;
      for (let i = 0; i < N; i++) if (state[i]) far = Math.max(far, gap2(i, s.bound.x, s.bound.y, s.bound.z));
      s.reach = Math.sqrt(far);
    } else {
      s.reach = 0;
      s.spent = s.done && !s.launch;
    }
  }

  /** Rocks and planets part them: a drone never dies on one, nor flies inside it, but one diving to ram, which it stops (see collide). */
  function part(dt) {
    rocksIn -= dt;
    if (rocksIn <= 0) {
      rocksIn = 0.25;
      rocks.length = 0;
      for (const r of io.rocks) if (r.alive) near(r);
      for (const b of sim.bodies) near(b);
    }
    for (const r of rocks) {
      const { x, y, z } = r.pos, R = r.radius + 4, chewed = io.breaks(r);
      for (let i = 0; i < N; i++) {
        const dx = px[i] - x, dy = py[i] - y, dz = pz[i] - z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= R * R || d2 < 1e-6) continue; // (first: nearly all of them are)
        if (!out(i) || diving(i) || clamped(i) || state[i] === 7 || (chewed && state[i] === 1 && formOf[wing[i]].shape === 'drill')) continue;
        const f = R / Math.sqrt(d2);
        px[i] = x + dx * f; py[i] = y + dy * f; pz[i] = z + dz * f;
      }
      for (const c of s.commands) if (c.ship.alive) pushOut(c, r.pos, r.radius);
    }
  }

  function near(r) {
    const d = s.reach + r.radius + 60;
    if (r.pos.distanceToSquared(s.bound) < d * d) rocks.push(r);
  }

  /** Command drone `c` out of the ball of `radius` at `pos`. */
  function pushOut(c, pos, radius) {
    const { ship } = c, R = radius + ship.radius;
    _a.copy(c.pos).sub(pos);
    const d2 = _a.lengthSq();
    if (d2 >= R * R || d2 < 1e-6) return;
    c.pos.copy(pos).addScaledVector(_a, R / Math.sqrt(d2));
    ship.flight.position.copy(c.pos);
  }

  /** A missile of your side's loosed with no lock turns for the drones ahead of it. */
  function seek(o) {
    if (o.kind !== 'missile' || o.target || o.owner === 'enemy') return;
    _p.copy(o.pos).addScaledVector(o.vel, 0.9);
    const i = first(o.pos, _p, 26, 1);
    if (i < 0) return;
    const speed = o.vel.length();
    o.vel.lerp(droneAt(i, _v).sub(o.pos).setLength(speed), 0.08).setLength(speed);
  }

  /** The one you fly into dies, and hurts you. */
  function bump(dt) {
    bumped -= dt;
    if (!player.alive || s.done || bumped > 0) return;
    const p = player.flight.position, reach = player.radius + 3, n = gather(p.x, p.y, p.z, reach);
    for (let k = 0; k < n; k++) {
      const i = found[k];
      if ((state[i] !== 1 && !(state[i] === 4 && dive[i] === 0)) || gap2(i, p.x, p.y, p.z) >= reach * reach) continue;
      bumped = S.bump.every;
      droneAt(i, _v).sub(p).normalize();
      kill(i);
      io.hurt(player, S.bump.damage * io.damageScale(boss), _v);
      say('bump', p);
      return;
    }
  }

  /** The drone your swarm pod may paint next: the one nearest your nose's line within `cone` degrees and not yet `painted`. */
  const marks = [], made = [], offered = [null];
  const droneTarget = (i) => {
    if (marks[i]) return marks[i];
    const mark = {
      id: -2 - i, drone: i, hidden: false, arrival: 0, radius: S.hit, side: boss.side,
      flight: { position: new Vector3(px[i], py[i], pz[i]), velocity: new Vector3(vx[i], vy[i], vz[i]), quaternion: new Quaternion() },
      get alive() { return out(i) && state[i] !== 2; },
    };
    made.push(mark);
    return (marks[i] = mark);
  };
  s.paintable = (from, aim, cone, painted) => {
    if (deaf()) return NOTHING;
    const least = Math.cos((cone * Math.PI) / 180);
    let who = -1, best = least;
    for (let i = 0; i < N; i++) {
      if (!out(i) || state[i] === 2 || clamped(i) || (marks[i] && painted.includes(marks[i]))) continue;
      const dx = px[i] - from.x, dy = py[i] - from.y, dz = pz[i] - from.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const c = d > 1e-6 ? (dx * aim.x + dy * aim.y + dz * aim.z) / d : 0;
      if (c > best) { best = c; who = i; }
    }
    if (who < 0) return NOTHING;
    offered[0] = droneTarget(who);
    return offered;
  };

  /** Where place `j` of its warship is now, into `out`. */
  s.slotAt = (j, out) => place(s, 0, j, 1, 3, out);

  /** Start `shape` now (for a test's or a tool's sake: the fight chooses its own). */
  s.begin = (shape, guarded = null) => {
    if (s.launch) { // it has been and gone, and left them in their ranks
      for (let i = 0; i < N; i++) {
        if (state[i] !== 3) continue;
        state[i] = 1;
        s.launch.rank(i, _p);
        px[i] = ox[i] = _p.x; py[i] = oy[i] = _p.y; pz[i] = oz[i] = _p.z;
      }
      for (const c of s.commands) if (c.rides) { c.rides = false; s.launch.aloft(c.w, c.pos); c.vel.set(0, 0, 0); }
      s.launch = null;
    }
    countLiving();
    if (shape) begin(shape, guarded);
    else begin();
  };

  s.step = (dt) => {
    s.time += dt;
    countLiving();
    const here = !(boss.arrival > 0);
    if (here) {
      if (s.launch) stepLaunch(dt);
      for (const c of s.commands) if (!c.ship.alive && !c.fell) commandDown(c);
      if (!s.done) {
        if (s.wakes !== null) stepWake(dt);
        stepShape(s, dt);
        if (s.pair) stepShape(s.second, dt);
        stepBursts(dt);
        stepClamps(dt);
      } else due = 0;
      fireDue();
      stepCommands(dt);
      stepDrones(dt);
      collide();
    }
    for (const m of made) {
      const i = m.drone;
      m.flight.position.set(px[i], py[i], pz[i]);
      m.flight.velocity.set(vx[i], vy[i], vz[i]);
    }
    index();
    if (here) {
      sim.ordnance.forEachActive(seek);
      bump(dt);
    }
    if (!s.done) boss.flight.position.copy(s.bound); // its place is the middle of its drones
  };

  index();
  return s;
}

/** A wingman looks for a new drone to shoot this often (seconds). */
const REPICK = 1;

/**
 * What wingman `w` shoots with no ship to go for: the drone nearest it (the middle of the mass is where you stand, inside a
 * ring), as something with a place and a speed. Null while it has other work: a job, a post, leaving, or a turn that is not its.
 */
export function massFoe(w, sim) {
  const s = sim.swarm;
  if (!s || s.done || s.shape === 'arrive' || w.side !== sim.player.side || w.role === 'rival' || w.job || w.leaving || w.rally
    || (w.carrier ?? null) !== null || (w.mind.duty !== null && w.mind.duty !== 'hunt')) return null;
  const m = (w.massFoe ??= { flight: { position: new Vector3(), velocity: new Vector3() }, radius: SWARM.hit, i: -1, until: 0, swarm: null });
  if (m.swarm !== s || m.i < 0 || (s.state[m.i] !== 1 && s.state[m.i] !== 6) || sim.time >= m.until) {
    m.swarm = s;
    const on = s.clampOff(w); // one on another of you comes first
    m.i = on < 0 ? s.nearestDrone(w.flight.position) : on;
    m.until = sim.time + REPICK;
  }
  if (m.i < 0) return null;
  m.flight.position.set(s.px[m.i], s.py[m.i], s.pz[m.i]);
  m.flight.velocity.set(s.vx[m.i], s.vy[m.i], s.vz[m.i]);
  return m;
}
