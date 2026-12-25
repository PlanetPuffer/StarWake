// Enemy behaviour. Each role turns a picture of the fight into flight controls:
// Darts swarm and dive, Strafers circle and burst, Rammers charge; Snipers hang back and aim a beam, Minelayers
// sow mines across your path, Missile frigates keep their distance and launch missiles, Shield drones shelter
// their allies, Gunboats sit beside you and fire their turrets. The bosses circle you while their parts fight
// (turrets fire at you from their side of the hull): a carrier's hangar bays launch fighters, and a dreadnought
// sweeps a beam across you; an ovarch hangs off you, its maw to you, birthing its brood; a prism hangs off you, its
// mirrors to you, sweeping a fan of beams, and nearly broken it shatters into shards that circle you, each sweeping
// a lance of its own, until they fuse. The creatures: Leeches fly
// at you to latch on, Spore jellies drift near and pulse, Spores home in, and Mimic rocks sit still until they wake,
// then circle and lunge. On a planet's surface the ground targets stand still: a flak gun fires up at you, a hive
// sends spores, a shield generator only waits to be destroyed.
// Controls may carry `act` (a role's one-off action this step: a sniper's `cue` and `snipe`, a minelayer's `mine`, a
// frigate's `launch`, a hangar bay's `scramble`, a dreadnought's, a prism's or a shard's `charge`, a leviathan's `strike`, `poise`, `lunge` and `spit`, a
// jelly's `pulse`, a hive's `brood`, an ovarch's `birth`, `clutch`, `spray` and `hurl`). A gun on a mount fires along
// its barrel, which its role turns (see pivots.js); any other fires along the nose.
import { Quaternion, Vector3 } from 'three';
import { hypot2 } from './hypot.js';
import { ATMOSPHERE, FLIGHT_DEFAULTS, createFlightState, forwardOf, rightOf, stepAtmosphere, stepFlight, steerTo, upOf } from './flight.js';
import { inStorm } from './hazards.js';
import { FLARE, offCourse, shows } from './spaceevents.js';
import { arriving } from './hyperspace.js';
import { createCharge, stepCharge } from './charge.js';
import { ON_AIM, barrel, gunPoint, pivotOf, pivotPoint, reachLeft, turnPivot } from './pivots.js';
import { BURST } from './ovarch.js';
import { BEAMS, BOSS_PHASES, CARRIER_FIGHTERS, SHARD_LANCE, bodily, emitterOf, isShut, jammed, mawOf, phaseOf, shipGap, shipHit } from './boss.js';
import { chargeBeam, createBeam, stepBeam } from './beam.js';
import { holdMark, markFor, mateOf, pickGunMark, restAfter, showsTill, spend } from './bossquarry.js';
import { pickFling } from './debris.js';
import { hullAvoidance } from './capital.js';
import { open, silenced, works } from './capitalraid.js';
import { ridersOn } from './latch.js';
import { hostile } from './sides.js';
import { erraticControls } from './erratic.js';
import { LUNGE, clearRun, leaveLunge, lunging, stopsAt } from './lunge.js';
import { createCourse, stepCourse } from './course.js';
import { SALVO_FIRST, SHELL_GAP, createBroadsides, dreadnought, greatGun } from './dreadnought.js';
import { arsenal, createArsenal, deckGun } from './arsenalfight.js';
import { createStormfort, stormfort } from './stormfortfight.js';

/**
 * A shockwave's shell (see the world's emitWave): it grows at `speed` to `max`, hitting the player once as it passes
 * within their radius plus `band`, for `damage` (times the damage scale) and shoving them outward at `shove`; with
 * `discharge`, every missile its shell passes goes off there, harmlessly. This is the jelly's, which the ringfort's
 * core pulses too.
 */
export const JELLY_WAVE = Object.freeze({ max: 110, speed: 70, damage: 12, shove: 35, band: 3, discharge: false });
/** An Ironmaw's shock machine's shell: wider and far faster than a jelly's (it catches a ship cruising away from 90 off; boosting away through the tell outruns its reach), and it discharges missiles. */
const PULSER_WAVE = Object.freeze({ max: 140, speed: 200, damage: 4, shove: 45, band: 3, discharge: true });
/** A pulse drone's shell: an escort's screen, smaller and softer than a shock machine's, and it discharges missiles. */
const PULSE_DRONE_WAVE = Object.freeze({ max: 130, speed: 180, damage: 6, shove: 40, band: 3, discharge: true });
/**
 * A saw ring, the part every saw shares (the Ironmaw spec's Reusable parts): it turns at its own `spin` (radians a
 * second) on its mount, never breaks (a hit passes `relay` of it to its host), is never a target, and hurts a player
 * who touches it by its role's `contact`; stunned (jammed), it stops.
 */
const SAW_RING = Object.freeze({ class: 'armoured', hull: 1, shield: 0, fireInterval: Infinity, relay: 0.5, untargeted: true, flight: FLIGHT_DEFAULTS });
/** A buzzsaw's saw's contact: a little at a touch, but a short rest, so a player who stays on it is ground down. */
export const BUZZ_CONTACT = Object.freeze({ damage: 6, shove: 20, rest: 0.3 });

// The flak gun and the hive, and the alien world's creatures that stand in their places with their numbers: a rooted
// spitter where a flak gun would stand, a hatching sac (`eggsac`) where a hive would (see gen/sites.js GROUND_CREATURES).
const FLAK_STATS = { class: 'structure', big: true, hull: 110, shield: 0, fireInterval: 0.5, flight: FLIGHT_DEFAULTS };
const CONVOY_STATS = { class: 'armoured', big: true, hull: 180, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS };
const HIVE_STATS = { class: 'creature', big: true, hull: 220, shield: 0, fireInterval: Infinity, creature: true, sends: 'spore', flight: FLIGHT_DEFAULTS };
export const AIM_TIME = 1.6;   // a sniper aims this long before it fires…
const LOCK_TIME = 0.35;        // …the last of it locked: the aim stops following the player
export const SNIPER_REST = Object.freeze([3, 5]); // it moves this long between shots
export const SNIPE_RANGE = 700;
export const SNIPE_DAMAGE = 30; // its beam (times the sector's damage scale)
const SNIPER_REACH = 600;      // it starts a charge only this close
/**
 * A beam lance, a sniper's or an Aegis's (see lancer): it aims `aim` seconds, its aim following the player but for the
 * last `lock`, then fires a beam `range` long (to the first rock, hulk, prop or body on it) hurting every foe on it
 * `damage` (times the sector's damage scale); it starts a charge only within `reach` of the player, and moves `rest`
 * seconds between shots.
 */
const SNIPER_LANCE = Object.freeze({ aim: AIM_TIME, lock: LOCK_TIME, range: SNIPE_RANGE, reach: SNIPER_REACH, damage: SNIPE_DAMAGE, rest: SNIPER_REST });
const AEGIS_LANCE = Object.freeze({ aim: 2.2, lock: 0.5, range: 800, reach: 650, damage: 30, rest: Object.freeze([6, 8]) });
export const WARD_RADIUS = 70;   // a shield drone wards the other enemies this close…
export const WARD_FACTOR = 0.25; // …and they take this share of the damage
/**
 * A ward (a shield drone's, an Aegis's; see the world's ward): the ships of its side within `radius` take `takes` of
 * the damage while it lives, unstunned, and (with `from`) while a part of that role of its stands.
 */
const AEGIS_WARD = Object.freeze({ radius: 150, takes: 0.1, from: 'aegisring' });
/**
 * A Tether's tractor: it aims for `aim` seconds at a quarry within `reach`, then holds it up to `hold` seconds, reeled
 * in before its nose over `reel` (see abilities.js reelIn), while both its `from` parts stand. A held ship breaks free
 * with `strain` seconds of boost; the Tether rests `rest` seconds after each hold or miss.
 */
const TETHER_TRACTOR = Object.freeze({ aim: 1.2, reach: 350, hold: 5, reel: 1.5, strain: 1, rest: 8, from: 'tetherarm' });
/** The Dreadnought's legs round you (see course.js and dreadnought.js sail): long and slow, turning wide. */
const DREADNOUGHT_COURSE = Object.freeze({ reach: 580, round: (70 * Math.PI) / 180, moved: 560, run: 38, turn: 25, slow: 12, swing: 200, wide: 60, deck: Object.freeze([60, 140, 230]) });
// `class`: what a role is to the player's weapons (see matchups.js). `wave`: the shell of the shockwave it pulses
// (see JELLY_WAVE). `big`: a penetration missile's breach on it
// is timed, not for good (see breach.js). `boltSpeed`, `spread` (degrees) and `boltRadius`: a role whose bolts fly faster,
// truer or bigger than the tuning's enemy bolt. `arrives`: how near and how far off a boss jumps in, and the room round
// that spot (see the world's findBossSpot). `knee`: a boss's, the share of its full hull a second past which heavy fire hardens it
// (see staying.js), and `free`, if it has its own, the share a second that always lands in full; both measured, with
// tests/tools/bossfights.mjs, to keep it up 30 to 60 s (tests/bosstime.test.js).
export const ROLE_STATS = {
  // A named rival (the rival flights design, §4): one of the six player ships, built by the world (see its addRival).
  // Its hull, shield and flight are its ship's, never these (none here); a light ship under its shield as a fighter
  // is; its kit primary fires on this rate's damage (see the world's kitGun and RIVAL_FIRE).
  rival: { class: 'light', hull: 0, shield: 0, fireInterval: 0.25, flight: FLIGHT_DEFAULTS },
  dart: {
    class: 'light', hull: 20, shield: 0, fireInterval: 0.25,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 105, minSpeed: 25, accel: 50, pitchRate: 2.1, yawRate: 1.9, rollRate: 3.2, alignRate: 3.0 },
  },
  strafer: {
    class: 'light', hull: 40, shield: 20, fireInterval: 0.12,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 95, minSpeed: 20, pitchRate: 1.9, yawRate: 1.8, rollRate: 2.4, alignRate: 2.5 },
  },
  rammer: {
    class: 'light', hull: 25, shield: 0, fireInterval: Infinity,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 45, minSpeed: 15, boostSpeed: 125, boostMax: 1000, boostMinStart: 1, pitchRate: 1.6, yawRate: 1.5, alignRate: 3.5 },
  },
  sniper: {
    class: 'light', hull: 25, shield: 10, fireInterval: Infinity, lance: SNIPER_LANCE,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 70, minSpeed: 15, pitchRate: 1.6, yawRate: 1.5, rollRate: 2.0, alignRate: 2.5 },
  },
  minelayer: {
    class: 'light', hull: 45, shield: 15, fireInterval: Infinity,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 90, minSpeed: 20, pitchRate: 1.5, yawRate: 1.4, rollRate: 2.0, alignRate: 2.5 },
  },
  // An intercept's courier (see intercept.js): built to run, not to fight. It carries no guns; it flies for its warp
  // point (its `bound`, set by the world), slowing onto it to hold there as it charges its jump, and drops a mine astern
  // every `mines.gap` while you are within `mines.reach` of it. A light hull for a ship, a good shield.
  courier: {
    class: 'light', hull: 150, shield: 90, fireInterval: Infinity, mines: Object.freeze({ reach: 350, gap: 8 }),
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 55, minSpeed: 0, accel: 30, pitchRate: 1.2, yawRate: 1.1, rollRate: 1.6, alignRate: 2.0 },
  },
  frigate: {
    class: 'light', hull: 60, shield: 30, fireInterval: Infinity,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 75, minSpeed: 15, pitchRate: 1.2, yawRate: 1.1, rollRate: 1.6, alignRate: 2.0 },
  },
  shielder: {
    class: 'light', hull: 30, shield: 0, fireInterval: Infinity, ward: Object.freeze({ radius: WARD_RADIUS, takes: WARD_FACTOR }),
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 100, minSpeed: 10, accel: 50, pitchRate: 2.2, yawRate: 2.0, rollRate: 3.0, alignRate: 3.0 },
  },
  gunboat: {
    class: 'armoured', hull: 140, shield: 60, fireInterval: 0.35,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 50, minSpeed: 10, pitchRate: 0.9, yawRate: 0.8, rollRate: 1.2, alignRate: 1.5 },
  },
  // The Aegis (the Compact's alone, see sides.js OWN_SIDE): a frigate whose ring (`aegisring`, a breakable part) wards
  // the ships of its side within its `ward`'s reach while it stands, and whose beam `lance` fires along its spine.
  aegis: {
    class: 'light', hull: 75, shield: 25, fireInterval: Infinity, ward: AEGIS_WARD, lance: AEGIS_LANCE,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 70, minSpeed: 12, pitchRate: 1.1, yawRate: 1.0, rollRate: 1.5, alignRate: 1.8 },
  },
  aegisring: { class: 'light', hull: 50, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // The Tether (the Hegemony's alone, see sides.js OWN_SIDE): an armoured frigate that takes a quarry, its kinetic guns
  // at its nose, whose `tractor` reels its quarry in before them while both its clamp arms (`tetherarm`, breakable
  // parts) stand.
  tether: {
    class: 'armoured', hull: 110, shield: 30, fireInterval: 0.5, tractor: TETHER_TRACTOR,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 65, minSpeed: 8, pitchRate: 1.0, yawRate: 0.9, rollRate: 1.4, alignRate: 1.6 },
  },
  tetherarm: { class: 'armoured', hull: 50, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  carrier: {
    class: 'armoured', big: true, shield: 150, fireInterval: Infinity, // its hull and knee: boss.js BOSS_FORMS
    course: Object.freeze({ reach: 470, round: (80 * Math.PI) / 180, moved: 450, run: 40, turn: 20 }), // see course.js
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 44, minSpeed: 4, accel: 8, pitchRate: 0.2, yawRate: 0.2, rollRate: 0.3, alignRate: 0.4 },
  },
  dreadnought: {
    class: 'armoured', big: true, shield: 150, fireInterval: Infinity, // its hull and knee: boss.js BOSS_FORMS
    holds: true, // its engines hold it against the bodies' pull, which would stall a hull that follows its nose so late
    arrives: Object.freeze({ near: 750, far: 1000, room: 230 }), // the whole of it in view
    course: DREADNOUGHT_COURSE, // its legs (see course.js)…
    steady: Object.freeze({ ...DREADNOUGHT_COURSE, run: 12, turn: 12, lead: 1 }), // …and those it flies from `lead` before its beam is ready until it is swept
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 40, minSpeed: 4, accel: 7, pitchRate: 0.1, yawRate: 0.1, rollRate: 0.2, alignRate: 0.28 },
  },
  // The Arsenal: a missile ship, its launch doors down both sides (see launchdoors.js): its frames of them guard it, each
  // hit only while it is open; two torpedo hatches, two boxes of rockets, and turrets.
  arsenal: {
    class: 'armoured', big: true, hull: 1680, shield: 150, fireInterval: Infinity, knee: 0.014,
    holds: true, // its engines hold it against the bodies' pull, as the Dreadnought's do
    arrives: Object.freeze({ near: 600, far: 850, room: 160 }),
    course: Object.freeze({ about: true, swing: 200, reach: 320, round: (85 * Math.PI) / 180, moved: 500, run: 35, turn: 18, slow: 12, wide: 40, heel: 0.09 }), // see course.js: it comes about between legs, heeling `heel` radians into a turn
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 38, minSpeed: 4, accel: 7, pitchRate: 0.18, yawRate: 0.17, rollRate: 0.25, alignRate: 1.2 }, // it goes where it points: a turn never slides it sideways
  },
  frame: { class: 'armoured', big: true, hull: 300, shield: 0, fireInterval: Infinity, guard: true, flight: FLIGHT_DEFAULTS },
  hatch: { class: 'armoured', big: true, hull: 90, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  rockets: { class: 'armoured', big: true, hull: 110, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // The Ironmaw: a mining engine that lumbers after you, its front on you (see the Ironmaw's design). Its Thresher's
  // front: an intake (a gravity well, see wells.js) pulling into its maw within a cone off its nose, dragging rocks
  // and hulks in and chewing up what reaches its bite; a shrapnel `spew` from its maw (see the world's spew; its
  // phases give its clock), more for what it has chewed; and its crusher `jaws` (see jawsClock and the world's slam).
  ironmaw: {
    class: 'armoured', big: true, hull: 2000, shield: 200, fireInterval: Infinity, knee: 0.024,
    // It never stands (see ai.js ironmaw): it trudges round you at `trudge`, its front on you, and `haul.every` seconds
    // its engines roar and it hauls in at `haul.speed` for `haul.time`, stopping `haul.short` inside its phase's range.
    holds: true, // its engines hold it against the bodies' pull, which at its rim is nearly all its thrust
    trudge: 8, haul: Object.freeze({ every: 12, time: 4, speed: 25, short: 90 }),
    well: Object.freeze({ strength: 16, core: 60, reach: 350, swirl: 0, bend: 0, at: 'maw', pulse: null, cone: (50 * Math.PI) / 180, drift: 25, bite: 40 }),
    spew: Object.freeze({ reach: 300, cone: Math.PI / 3, count: 12, chew: 2, most: 8, fan: (4 * Math.PI) / 180, speed: 320, damage: 4.5, life: 1.2, tell: 1 }),
    jaws: Object.freeze({ reach: 200, cone: (40 * Math.PI) / 180, tell: 1.2, damage: 40, shove: 80 }),
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 25, minSpeed: 0, accel: 10, pitchRate: 0.13, yawRate: 0.13, rollRate: 0.2, alignRate: 0.5 },
  },
  // A boss's parts never fly (the world pins them to their mounts) unless one detaches. A `guard` armours its boss while
  // it stands; in a fight in stages boss.js BOSS_FORMS says which parts do, and when, and their hulls. An Ironmaw's
  // capacitor bank feeds its railgun (see charge.js); its shock machine rides a socket until it is launched,
  // pulsing its `wave` on its `pulse` clock, and a socket rebuilds one `rebuild` after its own dies.
  capacitor: { class: 'armoured', big: true, hull: 110, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  pulser: {
    class: 'light', hull: 45, shield: 15, fireInterval: Infinity, wave: PULSER_WAVE, pulse: Object.freeze({ every: 4.5, tell: 1 }), rebuild: 15,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 90, minSpeed: 0, accel: 60, pitchRate: 2, yawRate: 2, rollRate: 2.5, alignRate: 2.5 }, // it catches a cruising ship, not a boosting one
  },
  // A pulse drone: a small machine that screens the ship it escorts (its ward), pulsing its `wave` on its `pulse`
  // clock when the player comes within its reach or a missile of the player's side within PULSE_SENSE of it.
  pulsedrone: {
    class: 'light', hull: 35, shield: 15, fireInterval: Infinity, wave: PULSE_DRONE_WAVE, pulse: Object.freeze({ every: 3.5, tell: 0.8 }),
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 90, minSpeed: 10, accel: 55, pitchRate: 2, yawRate: 2, rollRate: 2.5, alignRate: 2.5 }, // it keeps up with a cruising ship, not a boosting one
  },
  // A scavenger: a small machine that hunts drops and small wreckage (see scavenger). Its intake (a small well at its
  // maw, see wells.js and the world's stepIntakes) nudges the player and drags into its maw what lies within its cone:
  // drops into its hoard, at most `hold`, and rocks and hulks no bigger than `most`, chewed up. Its shrapnel `spew`
  // (see the world's spew) comes every SCAVENGER_SPEW, more for what it has chewed, warning `tell` seconds before (see
  // spitTell). Its death spills its hoard.
  scavenger: {
    class: 'armoured', hull: 90, shield: 0, fireInterval: Infinity,
    well: Object.freeze({ strength: 6, core: 20, reach: 220, swirl: 0, bend: 0, at: 'maw', pulse: null, cone: (60 * Math.PI) / 180, drift: 60, bite: 8, most: 6, hold: 6 }),
    spew: Object.freeze({ reach: 260, cone: (45 * Math.PI) / 180, count: 4, chew: 2, most: 8, fan: (6 * Math.PI) / 180, speed: 300, damage: 6, life: 1.2, tell: 0.8 }),
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 75, minSpeed: 0, accel: 40, pitchRate: 1.5, yawRate: 1.4, rollRate: 2, alignRate: 2 }, // a cruising ship outflies it to a drop
  },
  // A saw ring (SAW_RING): the Ironmaw's, hurting 25 a touch at most once a second; in a host's phase with a `blade`
  // clock it throws a returning `blade` (see the world's throwBlade) at a player within the blade's `range`.
  saw: {
    ...SAW_RING, spin: 2.5,
    contact: Object.freeze({ damage: 25, shove: 60, rest: 1 }),
    blade: Object.freeze({ speed: 150, reach: 450, bend: (35 * Math.PI) / 180, turn: 2.5, damage: 9, radius: 3, range: 500 }),
  },
  // A buzzsaw's saw ring (SAW_RING) at a small machine's size: it whirls, and its short rest grinds a player who stays
  // on it about 20 a second (BUZZ_CONTACT).
  buzzblade: { ...SAW_RING, spin: 12, contact: BUZZ_CONTACT },
  // A buzzsaw: a small armoured machine carrying a buzzblade across its nose. It circles in on the player and dashes
  // at full boost, grinding them on contact (see the buzzsaw's behaviour).
  buzzsaw: {
    class: 'armoured', hull: 60, shield: 0, fireInterval: Infinity,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 85, minSpeed: 20, accel: 50, boostSpeed: 140, pitchRate: 1.9, yawRate: 1.8, rollRate: 2.6, alignRate: 2.8 }, // it outflies a cruising ship; a boosting one outruns its dash
  },
  // The Reaver: the rogues' own frigate (the sides design, §2), a stolen Compact frigate refitted with Hegemony armour.
  // It hunts wrecks within its `strip` range and takes one apart over its `time` once within its `reach` of it (past
  // both their hulls), leaving its `left` of it (see the world's stepStrips): each bolts a `plating` plate (a part of
  // role `into`) onto its hull, up to `most`, and while they stand its hull takes `cover` less a plate. Its one stolen
  // turret tracks its quarry wherever it flies (see reaverGuns). It never flees.
  reaver: {
    class: 'armoured', hull: 130, shield: 20, fireInterval: 0.4,
    strip: Object.freeze({ range: 900, reach: 10, time: 3, left: 0.5 }),
    plating: Object.freeze({ into: 'scrap', most: 4, cover: 0.1 }),
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 65, minSpeed: 0, accel: 35, pitchRate: 1.1, yawRate: 1.0, rollRate: 1.4, alignRate: 1.8 }, // it can hang still over a wreck it strips
  },
  // A Reaver's scrap plate, bolted on from a wreck it stripped: it breaks.
  scrap: { class: 'armoured', big: true, hull: 50, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // A jammable gear: it never breaks; a hit that would break it jams what its mount `drives` for `jam` seconds instead
  // (see the world's jamGear and boss.js jammed), and it takes no damage until the jam ends.
  gear: { class: 'armoured', big: true, hull: 80, shield: 0, fireInterval: Infinity, jam: 5, flight: FLIGHT_DEFAULTS },
  turret: { class: 'armoured', big: true, hull: 70, shield: 0, fireInterval: 0.9, flight: FLIGHT_DEFAULTS },
  // A capital ship's parts (see capitalraid.js): a point-defence turret, the aimed gun on each of its small mounts; a
  // hangar bay, which launches and takes back its fighters; an engine, its drive; a shield emitter on a ring, which
  // keeps the turrets, bays and node of its ring's section from harm while it stands; a section's fire-control node,
  // whose loss silences its turrets; and a Bastion's coolant line. None is a guard: its host has no hull to armour
  // outside a fleet battle. How often a capital's guns fire is its plan's `fireEvery`, not set here. A turret's shell
  // bursts within `burst` of you (see the world's collideBolts).
  pdturret: { class: 'armoured', big: true, hull: 50, shield: 0, fireInterval: Infinity, burst: 10, flight: FLIGHT_DEFAULTS },
  // The Bastion's terrace battery, over each pair of its bays (see gen/capitalplan.js): a heavy turret, firing the
  // Hegemony's explosive shells (see sides.js fireKind); destroyed, it jams their doors open (see capitaldoors.js).
  terracegun: { class: 'armoured', big: true, hull: 120, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  firenode: { class: 'structure', big: true, hull: 300, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // A cruiser's (see cruiser.js; its small guns are its capital's turrets): the Vigil's lamp gun, and the Bombard's breech and
  // recoil rams. Its plan says how much hull each has.
  lampgun: { class: 'armoured', big: true, hull: 125, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  breech: { class: 'structure', big: true, hull: 525, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  recoilram: { class: 'structure', big: true, hull: 260, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  coolant: { class: 'structure', big: true, hull: 180, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // A capital's finisher (see finisher.js): a ring's coupling, and the Bastion's forge.
  coupling: { class: 'structure', big: true, hull: 120, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  root: { class: 'creature', big: true, hull: 90, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // a Hive-ark sac's, bared (see hiveark.js)
  forge: { class: 'structure', big: true, hull: 360, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  bay: { class: 'armoured', big: true, hull: 140, shield: 30, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  engine: { class: 'armoured', big: true, hull: 260, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  emitter: { class: 'structure', big: true, hull: 100, shield: 30, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  hangar: { class: 'armoured', big: true, shield: 40, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  vent: { class: 'armoured', big: true, hull: 140, shield: 40, fireInterval: Infinity, guard: true, flight: FLIGHT_DEFAULTS },
  // The Dreadnought's (see dreadnought.js): its great guns, whose fire interval is the gap between one's three shells
  // whatever the phase (`volleys`), its slabs of armour, its missile racks, and the heart of its beam, bared with its
  // prow gone, which has no hull of its own: a hit on it is a hit on the ship, `weak` times as hard.
  broadside: { class: 'armoured', big: true, hull: 170, shield: 0, fireInterval: SHELL_GAP, volleys: true, boltSpeed: 640, boltRadius: 3, spread: 0.4, flight: FLIGHT_DEFAULTS },
  slab: { class: 'armoured', big: true, shield: 40, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  rack: { class: 'armoured', big: true, shield: 40, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  core: { class: 'armoured', big: true, hull: 1, shield: 0, fireInterval: Infinity, relay: 1, weak: 1.5, flight: FLIGHT_DEFAULTS },
  // The leviathan: a head that flies, its body segments laid on its trail (a hit on one passes `relay` of it to the
  // head; they never die, and hurt a player who flies into them by `contact`) and glowing nodes riding them (its guards).
  leviathan: {
    class: 'creature', big: true, hull: 1480, shield: 0, fireInterval: Infinity, knee: 0.0232, creature: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 55, minSpeed: 10, accel: 30, boostSpeed: 120, boostMax: 1000, boostMinStart: 1, pitchRate: 0.9, yawRate: 0.85, rollRate: 1.2, alignRate: 1.5 },
  },
  coil: { class: 'creature', hull: 1, shield: 0, fireInterval: Infinity, relay: 0.5, contact: Object.freeze({ damage: 12, shove: 30, rest: 1 }), flight: FLIGHT_DEFAULTS },
  node: { class: 'creature', big: true, hull: 120, shield: 0, fireInterval: Infinity, guard: true, flight: FLIGHT_DEFAULTS },
  // The ringfort: a station that holds its ground, two rings turning round its core (the world turns them; a hit on a
  // ring stops there, for it never breaks and passes nothing on, `relay` 0, and it is never a target), turrets riding
  // them, and shield pylons (its guards) that keep its core's shield refilling (`shieldFrom`, at `regenRate`).
  ringfort: {
    class: 'structure', big: true, hull: 1500, shield: 200, fireInterval: Infinity, knee: 0.045, regenRate: 10, shieldFrom: 'pylon', wave: JELLY_WAVE,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 12, minSpeed: 0, accel: 6, pitchRate: 0.2, yawRate: 0.2, rollRate: 0.3, alignRate: 0.6 },
  },
  ring: { class: 'structure', hull: 1, shield: 0, fireInterval: Infinity, relay: 0, untargeted: true, flight: FLIGHT_DEFAULTS },
  pylon: { class: 'structure', big: true, hull: 150, shield: 50, fireInterval: Infinity, guard: true, flight: FLIGHT_DEFAULTS },
  // The Storm Fort: a ring round a keep that holds its ground, turning (see stormfortfight.js); its great coils (its
  // guards) and its spear guns stand on the ring.
  stormfort: {
    class: 'structure', big: true, hull: 2000, shield: 0, fireInterval: Infinity, knee: 0.035,
    holds: true, // its engines hold it against the bodies' pull
    arrives: Object.freeze({ near: 800, far: 950, room: 270 }), // the whole of it in view
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 12, minSpeed: 0, accel: 6, pitchRate: 0.2, yawRate: 0.2, rollRate: 0.3, alignRate: 0.6 },
  },
  stormcoil: { class: 'structure', big: true, hull: 120, shield: 0, fireInterval: Infinity, guard: true, flight: FLIGHT_DEFAULTS },
  speargun: { class: 'structure', big: true, hull: 80, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  stormrod: { class: 'structure', moored: true, hull: 45, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // one of its walls', which flies as the wall has it (stormwall.js)
  // The ovarch: a creature that hangs off the player, its maw on them, birthing needlefin shoals from its sac. Its
  // carapace plates each cover a gland (its guards), which is hidden under the plate until the plate breaks.
  ovarch: {
    class: 'creature', big: true, hull: 1500, shield: 0, fireInterval: Infinity, knee: 0.02, creature: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 20, minSpeed: 0, accel: 10, pitchRate: 0.35, yawRate: 0.35, rollRate: 0.5, alignRate: 0.8 },
  },
  plate: { class: 'armoured', big: true, hull: 140, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // The maelstrom: a colossal ship round a captive black hole that holds its ground, turrets riding its hull arcs
  // and containment clamps (its guards) holding its singularity. Its core is a gravity well, swirling and surging
  // (see wells.js; its phases set the surges' period), an event horizon round it burns (see zones.js), and it holds
  // rocks and wreckage in orbit round it, flinging them at the player (see debris.js; its phases set how often).
  maelstrom: {
    class: 'armoured', big: true, hull: 1700, shield: 0, fireInterval: Infinity, knee: 0.028,
    debris: Object.freeze({
      count: 10, size: Object.freeze([4, 9]), orbit: Object.freeze([1.7, 2.4]), share: true, tilt: (20 * Math.PI) / 180, turn: 0.25, hp: 40,
      every: 6, tell: 0.8, speed: 140, reach: 700, damage: 22, life: 5, refill: 4,
    }),
    well: Object.freeze({ strength: 85, core: 150, reach: 900, swirl: 0.5, bend: 4, at: [0, 0, 0], pulse: Object.freeze({ period: 10, rest: 0.3, rise: 1.5, hold: 2.5, fall: 1 }) }),
    zone: Object.freeze({ radius: 1.4, share: true, dps: 12, core: 4, at: [0, 0, 0] }),
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 8, minSpeed: 0, accel: 4, pitchRate: 0.15, yawRate: 0.15, rollRate: 0.2, alignRate: 0.5 },
  },
  clamp: { class: 'armoured', big: true, hull: 150, shield: 0, fireInterval: Infinity, guard: true, flight: FLIGHT_DEFAULTS },
  gland: { class: 'creature', big: true, hull: 120, shield: 0, fireInterval: Infinity, guard: true, flight: FLIGHT_DEFAULTS },
  // The prism: a crystal that hangs off the player, its face to them, mirror plates on its front facets, firing a
  // lance it splits into a fan of beams. After each lance it glides (see ai.js prism): `glide.round` radians round you,
  // at most `glide.speed`, for at most `glide.most` seconds, then rests `glide.settle` before it may charge.
  // A prism shatters, in a phase that `shatters`, into `count` shards of role `into` (see shatter.js for the rule).
  prism: {
    class: 'structure', big: true, hull: 1700, shield: 0, fireInterval: Infinity, knee: 0.0275, free: 0,
    shatter: Object.freeze({ into: 'shard', count: 3, fuse: 24, whole: 12, regain: 0.05, meet: 1.4, spread: 0.45, kick: 30 }),
    glide: Object.freeze({ round: Math.PI / 3, speed: 70, most: 12, settle: 1 }),
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 70, minSpeed: 0, accel: 35, pitchRate: 0.28, yawRate: 0.28, rollRate: 0.3, alignRate: 0.6 },
  },
  // A prism's shard: no hull of its own, as it takes its share of its boss's as it breaks off (see the world's shatterBoss).
  shard: {
    class: 'structure', big: true, shield: 0, fireInterval: Infinity,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 45, minSpeed: 0, accel: 30, boostSpeed: 110, pitchRate: 0.9, yawRate: 0.9, rollRate: 1, alignRate: 1.2 },
  },
  // A mirror plate: it turns your side's unguided shots back as they meet it (`reflect`, see reflect.js), and breaks.
  reflector: { class: 'armoured', big: true, hull: 450, shield: 0, fireInterval: Infinity, reflect: Object.freeze({ takes: 0.25, damage: 0.6, spread: 0.5, life: 1.6 }), flight: FLIGHT_DEFAULTS },
  // The creatures (they wear a creature's palette and float rather than fly on a surface). A jelly's brood bursts
  // from it when it dies; a disguised creature starts hidden (see the world).
  leech: {
    class: 'creature', hull: 18, shield: 0, fireInterval: Infinity, creature: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 115, minSpeed: 10, accel: 70, pitchRate: 2.4, yawRate: 2.2, rollRate: 3.0, alignRate: 3.5 },
  },
  jelly: {
    class: 'creature', hull: 70, shield: 0, fireInterval: Infinity, brood: 'spore', creature: true, wave: JELLY_WAVE,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 22, minSpeed: 0, accel: 10, pitchRate: 0.8, yawRate: 0.8, rollRate: 1.0, alignRate: 1.0 },
  },
  spore: {
    class: 'creature', hull: 6, shield: 0, fireInterval: Infinity, creature: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 45, minSpeed: 5, accel: 30, pitchRate: 1.6, yawRate: 1.6, rollRate: 2.0, alignRate: 2.0 },
  },
  // A needlefin is one fin of a shoal (see the world's spawnGroup): its fins share one `ai.shoal`.
  needlefin: {
    class: 'creature', hull: 8, shield: 0, fireInterval: Infinity, creature: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 90, minSpeed: 20, accel: 90, boostSpeed: 170, boostMax: 1000, boostMinStart: 1, pitchRate: 3.2, yawRate: 3.2, rollRate: 4, alignRate: 4 },
  },
  // A veilwing flies `veiled`: hidden as a dormant mimic is, but flying (see the world).
  veilwing: {
    class: 'creature', hull: 80, shield: 0, fireInterval: Infinity, veiled: true, creature: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 70, minSpeed: 15, accel: 45, boostSpeed: 150, boostMax: 1000, boostMinStart: 1, pitchRate: 1.6, yawRate: 1.5, rollRate: 2.2, alignRate: 2.2 },
  },
  // A barbshell clamps to a hulk or a big rock (see the world); loose, it drifts slowly, turning its mouth.
  barbshell: {
    class: 'creature', hull: 75, shield: 0, fireInterval: Infinity, creature: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 8, minSpeed: 0, accel: 4, boostSpeed: 8, boostMax: 1000, boostMinStart: 1, pitchRate: 0.6, yawRate: 0.6, rollRate: 0.8, alignRate: 1 },
  },
  // A skimmer: the Bloom's own fighter, a manta of flesh that arrives in shoals (see run.js SKIMMER_SHOAL), fast and
  // soft, spitting acid (the Bloom's fire, see sides.js fireKind). It flies as a dart does, from its own numbers.
  skimmer: {
    class: 'creature', hull: 12, shield: 0, fireInterval: 0.9, creature: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 125, minSpeed: 30, accel: 65, pitchRate: 2.4, yawRate: 2.2, rollRate: 3.6, alignRate: 3.2 },
  },
  // A rider: the Bloom's takeover creature (the creature expansion, §2). Soft and gunless, it flies at a ship it may
  // take (see rideable) and latches on as a leech does (see latch.js); what it does to its host is the world's.
  rider: {
    class: 'creature', hull: 30, shield: 0, fireInterval: Infinity, creature: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 110, minSpeed: 10, accel: 75, pitchRate: 2.4, yawRate: 2.2, rollRate: 3.0, alignRate: 3.5 },
  },
  mimic: {
    class: 'creature', hull: 70, shield: 0, fireInterval: Infinity, disguised: true, creature: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 60, minSpeed: 0, accel: 40, boostSpeed: 130, boostMax: 1000, boostMinStart: 1, pitchRate: 1.8, yawRate: 1.7, rollRate: 2.0, alignRate: 2.5 },
  },
  // The landing force's dropship over a Bloom pilot's own ground (see landingforce.js, which flies it down and up again):
  // a freighter's hull and slow flight in armour, two domes firing whichever way it faces.
  dropship: {
    class: 'armoured', hull: 240, shield: 100, fireInterval: 0.55,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 42, minSpeed: 8, accel: 16, pitchRate: 0.5, yawRate: 0.9, rollRate: 0.8, alignRate: 1.4 },
  },
  // Ground targets never fly (the world sets them on the ground).
  generator: { class: 'structure', big: true, hull: 320, shield: 120, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  flak: FLAK_STATS,
  spitter: { ...FLAK_STATS, class: 'creature', creature: true },
  burner: { class: 'structure', big: true, hull: 190, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // its fire is landingforce.js's
  // The ground defenses: each acts through `act` (see the world), so none fires bolts.
  battery: { class: 'structure', big: true, hull: 130, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  beamtower: { class: 'structure', big: true, hull: 150, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  mortar: { class: 'structure', big: true, hull: 120, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  pointdef: { class: 'structure', big: true, hull: 90, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  radar: { class: 'structure', big: true, hull: 100, shield: 0, fireInterval: Infinity, calls: true, flight: FLIGHT_DEFAULTS },
  // A convoy's vehicles (see gen/convoys.js): an armoured truck, a train's rail car, and the alien world's crawling sac.
  // The world drives each along its road (see sim/convoys.js); none fires (a flak gun rides the last).
  truck: CONVOY_STATS,
  railcar: CONVOY_STATS,
  crawler: { ...CONVOY_STATS, class: 'creature', creature: true },
  // A hive `sends` its spores at you while it stands (see the world's brood act).
  hive: HIVE_STATS,
  eggsac: HIVE_STATS,
  // The hostile satellites stand outside the waves, `moored`: held where they stand in space, never counted toward
  // MAX_ENEMIES. A role that `calls` speeds the reinforcements while it stands (the radar dish on a surface too).
  relay: { class: 'structure', big: true, hull: 75, shield: 15, fireInterval: Infinity, calls: true, moored: true, flight: FLIGHT_DEFAULTS },
  tender: { class: 'structure', big: true, hull: 60, shield: 10, fireInterval: Infinity, moored: true, flight: FLIGHT_DEFAULTS },
  // The Bloom's growth creeping over a wreck it claims (the creature expansion, §1; see wake.js and the world's
  // beginClaim): held where the wreck is (`moored`, so outside the field's room), gunless, its toughness set by the
  // wreck's (HUSK_SHARE); its `creep` runs 0 to 1, and at 1 the wreck rises. A `growth`: it pays and drops nothing.
  husk: { class: 'creature', hull: 1, shield: 0, fireInterval: Infinity, creature: true, moored: true, growth: true, flight: FLIGHT_DEFAULTS },
};

const AIM_TRACK = 8;           // per second: an unlocked aim keeps up with the player, so only the lock can be dodged
const SNIPER_AHEAD = 300;      // a sniper's station: this far ahead of the player…
const SNIPER_SIDE = 200;       // …and this far to one side
const LAY_AHEAD = 200;         // a minelayer crosses the player's path this far ahead of them…
const LAY_SIDE = 130;          // …from this far out on one side to as far out on the other
export const LAY_TIME = 4;     // it lays for this long, a mine every MINE_GAP
export const MINE_GAP = 0.9;
export const RUN_UP = 8;       // at most this long flying to the start of a pass
export const FRIGATE_RELOAD = Object.freeze([5, 7]); // seconds between a frigate's launches
const FRIGATE_NEAR = 300, FRIGATE_FAR = 450, FRIGATE_REACH = 600;
const WARD_GAP = 40;           // it sits this far beyond the ally it shelters, away from the player
const DRONE_ALONE = 300;       // with no allies it keeps this far from the player
const AEGIS_GAP = 60;          // an Aegis sits this far beyond the ally it shelters, its ward over them…
const AEGIS_ALONE = 450;       // …and with none keeps this far from the player, inside its lance's reach
const TETHER_STAND = 120;      // a Tether slows inside this of what it flies at…
const TETHER_FIRE = 400;       // …and fires its guns within this of it…
const TETHER_CONE = 0.15;      // …once its nose is this close (radians) to their lead
const TETHER_FIRST = 2;        // a Tether aims its first tractor no sooner than this after it comes (no draw: see the spec's Built notes)
export const ALLY_RANGE = 600;
export const REAVER_SIDE = 260; // a Reaver with no wreck to strip holds this far off its quarry's side…
export const REAVER_RANGE = 450; // …and its turret fires at its quarry this close
export const REAVER_ESCORTS = 2; // the rogue darts that fly with one (see escort)…
const ESCORT_GAP = 30;           // …this far off its flank…
const ESCORT_BACK = 12;          // …and this far behind it…
export const ESCORT_REACH = REAVER_RANGE; // …breaking off for their quarry within this of it: its turret's reach
const GUNBOAT_SIDE = 220;      // a gunboat holds this far off the player's side…
const GUNBOAT_RANGE = 450;     // …and its turrets fire inside this range
const BOSS_CIRCLE = 150;       // a boss aims this far along its circle round the player, so it keeps moving
const WEAVE_PERIOD = 6;        // a leviathan swings from side to side of its circle this often…
export const WEAVE_WIDTH = 90; // …this far
const STRIKE_REACH = 400;      // it charges at a player this close…
const STRIKE_CONE = (30 * Math.PI) / 180; // …boosting while its nose is this near where it will meet them…
const STRIKE_TIME = 6;         // …for at most this long
export const SPIT_REACH = 500; // weaving, it spits at a player this close…
const SPIT_FIRST = 3;          // …first this long after it arrives, then every its phase's `spit`
const NODE_HASTE = 0.1;        // each node lost takes this share off its rests between charges and spits
const TURN_TRACK = 3;          // per second: how fast its read of the player's turn follows it (see readTurn)
export const COIL_TURN = 1.6;  // in a phase that coils, between charges it boosts round the player, turning this fast
                               // (radians a second; its usual flight turns at 0.85)…
const COIL_PULL = 3;         // …closing on that ring at this many times its miss a second…
const COIL_CLOSE = 60;         // …but never faster than this
/**
 * A leviathan's flight in a phase that coils, its charges from the coil included: its own, turning at COIL_TURN, its
 * path following its nose faster, and its boost never running out.
 */
const COIL_FLIGHT = Object.freeze({ ...ROLE_STATS.leviathan.flight, pitchRate: COIL_TURN, yawRate: COIL_TURN, alignRate: 3, boostDrain: 0 });
/** A battle fleet's Aegis flies as fast as this, to keep by the frigate it shelters (75 at most, and it slows to aim its lance): at its own 70 it falls behind. */
const FLEET_AEGIS_FLIGHT = Object.freeze({ ...ROLE_STATS.aegis.flight, maxSpeed: 100 });
/** The flight a ship flies by this step: its role's, a rival's own ship's (its `params`, see the world's addRival), a leviathan's in a phase that coils (see coil), or a battle fleet's Aegis's. */
export const flightOf = (ship) => (ship.role === 'rival' ? ship.params : ship.role === 'leviathan' && phaseOf(ship).coil ? COIL_FLIGHT
  : ship.role === 'aegis' && onDuty(ship) ? FLEET_AEGIS_FLIGHT : ROLE_STATS[ship.role].flight);
const TURRET_RANGE = 500;
const DROPSHIP_CIRCLE = 170, DROPSHIP_LEAD = 0.6; // a dropship circles its beachhead this far off, flying for a point this much further round (radians)…
const DROPSHIP_RANGE = 480;    // …and fires at what is this close
const FLAK_RANGE = 650;        // a flak gun fires at a player this close…
const FLAK_CONE = Math.cos((70 * Math.PI) / 180); // …and within 70° of straight up from it
const BATTERY_RANGE = 600;     // a missile battery fires a salvo at a player this close…
const SALVO_GAP = [5.5, 6.5];  // …this often (its timer runs only while it could fire)
export const SALVO_TELL = 1;   // its rails glow over the last this many seconds before a salvo, and every salvo has them all…
const SALVO_AIM = (6 * Math.PI) / 180; // …and a due one waits, lit, until its rails are this near the player (as near as they can turn)
const MORTAR_REACH = 700;      // a mine mortar lobs at a player this close…
export const MORTAR_GAP = 3;   // …this often…
export const MORTAR_MINES = 6; // …while fewer than this many of its own mines are live
export const MORTAR_FLASH = 0.4; // its mouth flashes this long as a mine leaves it
export const SHOAL_SIZE = 6;     // fins in a needlefin shoal…
export const SHOAL_RANGE = 150;  // …which circles this far out…
export const SHOAL_EVERY = 5;    // …and this often bunches into a ball…
export const SHOAL_TELL = 0.8;   // …for this long, its fins glinting together, then runs through its prey…
export const SHOAL_RUN = 2.5;    // …for this long
const SHOAL_TURN = 0.45;         // radians a second round its prey as it circles
const SHOAL_SPREAD = 14;         // a circling fin keeps this far from its place on the ring, by its slot
const RUN_STAGGER = 0.12;        // on a run each fin leaves the ball this long after the one before, so they stream in a line
const RUN_NEAR = 30;             // a running fin (or raking veilwing) this close to its prey, and past it, flies straight on
export const VEIL_EVERY = 8;     // a veilwing glides this long from the end of one rake to its next tell…
export const VEIL_TELL = 0.7;    // …shows itself fully this long, its markings flaring…
export const RAKE_TIME = 2.5;    // …then rakes across its prey for this long,
export const VEIL_AFTER = 3;     // …staying shown this long after
export const VEIL_EXPOSE = 6;    // unveiled by the EMP, a hit or coming close, it stays shown this long
const VEIL_REAR = 150;           // it glides to its place this far from its prey, behind it…
const VEIL_SIDE = 60;            // …leaning to its side as 60 is to 150 (about 139 back and 56 aside)
export const SHELL_EVERY = 5;    // a barbshell stays shut this long after it shuts…
export const SHELL_TELL = 1;     // …then, with the player in sight (SHELL_RANGE, on its open side), opens this long, glowing…
export const SHELL_OPEN = 2;     // …looses its volley and stays open this long
export const SHELL_RANGE = 500;  // it sees its prey this close before its mouth
const LOOSE_NEAR = 200;          // a loose barbshell drifts at its prey until this close
export const RELAY_FLASH = 0.5;  // a relay's emitters flash this long each time it calls
export const TENDER_EVERY = 6;   // a mine tender lays a mine this often…
export const TENDER_MINES = 8;   // …while fewer than this many of its own are live…
export const TENDER_TELL = 1;    // …its rack light lit over the last this many seconds before each one leaves
export const FORT_TURN = (3 * Math.PI) / 180; // a ringfort holding station turns this fast (radians a second)…
const FORT_FIRST_SOW = 2;        // …and in the phase that sows, its core sows its first shell this long into it…
export const FORT_TELL = 1;      // …glowing over the last this many seconds before each…
export const FORT_MINES = 18;    // …while fewer than this many of its own are live
export const FORT_PULSE = 3;     // with the player inside its radius, its core sends a jelly's shock ring this often (glowing over the last FORT_TELL first)
/**
 * A ringfort core's flak cannon: a shell every `every` seconds (times its phase's `fire`), its muzzle glowing over
 * the last `tell`; the shell (the player's flak cannon's) flies at `speed` to burst at the player's intercept, at most
 * `reach` out, hurting all in its `blast` (`damage` times the damage scale) or bursting beside the player within its
 * `fuse` first.
 */
export const CORE_FLAK = Object.freeze({ every: 3, tell: 0.8, speed: 200, reach: 650, blast: 28, fuse: 10, damage: 11 });
const FLAK_FIRST = 3; // a carrier's hull flak first speaks this long after it arrives
/**
 * A carrier's hull flak: a shell from one of the four guns on its hull (every its phase's `flak`) at a player at most
 * `reach` off its hull, for where they will be `tell` later if they fly on. It bursts there then, its warning ring drawn there
 * till it does: all in its `blast` take up to `damage` (times the damage scale). It has no fuse, so one who turns off
 * the ring is clear of it, and one who flies on, or sits still, is not. It reaches past where its last stand holds.
 */
export const HULL_FLAK = Object.freeze({ tell: 0.8, reach: 650, blast: 22, damage: 10 });
/** This share of its shells go for a wingman, fewer than of any other attack (bossquarry.js SHARE): its fighters are on them already. */
const FLAK_SHARE = 0.1;
/**
 * A carrier's side flares: `count` from the flank a threat is on (every its phase's `flares`; ready, it
 * looks for one every `look` seconds), each burning `life`
 * seconds, at up to `speed` (between a ship's cruise and its boost), for a missile homing on the carrier or its parts
 * or an enemy of its within `leash` of its hull, which it strikes for `damage` (times the damage scale). They can be shot down.
 */
export const SIDE_FLARES = Object.freeze({ count: 4, look: 0.2, life: 3, leash: 250, speed: 120, damage: 15 });
/** A carrier's last stand: its reserve topped up every `every` seconds, and the course it flies, farther off its foe. */
export const LAST_STAND = Object.freeze({ every: 6, course: Object.freeze({ reach: 600, round: (50 * Math.PI) / 180, moved: 450, run: 40, turn: 20 }) });
export const MAELSTROM_TURN = (2 * Math.PI) / 180; // a maelstrom holding station turns this fast about its axis
export const FLING_FIRST = 3; // a host of debris first flings this long after it lands
export const BROOD_FIRST = 5;    // an ovarch births its first shoal this long after it arrives (then its phase's `brood` apart)…
export const SAC_TELL = 2;       // …its sac swelling over the last this many seconds before each…
export const CLUTCH_FIRST = 2;   // …in the phase that lobs eggs, its first clutch comes this long into it…
export const ACID_FIRST = 3;     // …and in the phase that streams, its first stream this long into it…
export const ACID_TELL = 1.2;    // …its maw lit, and it holding still, over the last this many seconds before each
/**
 * An ovarch's acid lob: the first `first` seconds after it arrives, then every its phase's `lob`, its maw lit over the
 * last `tell`, at a player within `reach` of its maw. The lob (an acid glob, as the leviathan's are) flies
 * at `speed` for where they will be along their turn, bursting there (or passing within `fuse` of them first): a
 * splash of `splash` (times the damage scale) over `blast`, and an acid cloud (see the world's splashAcid).
 */
export const ACID_LOB = Object.freeze({ first: 2, tell: 0.5, reach: 650, speed: 180, fuse: 6, blast: 18, splash: 10 });
/**
 * An ovarch's acid stream, in its phase that sprays: for `time` after its tell, from its maw out to `reach` (or the
 * first rock), its line starting `behind` (radians) the player along their motion across its view and sweeping
 * forward through them at `sweep` (radians a second), in a plane fixed as it starts; a player within `width` of the
 * line (past their radius) takes `dps` a second while it is on them, up to `most` a stream (both times the damage
 * scale). (See the world's startStream and traceStream, and ovarch.js streamBite.)
 */
export const ACID_STREAM = Object.freeze({ time: 2.5, reach: 450, behind: (20 * Math.PI) / 180, sweep: (30 * Math.PI) / 180, width: 4, dps: 150, most: 46 });
/**
 * The Ironmaw's railgun (a capacitor-charged weapon: see charge.js), its first charge `first` after it arrives, a
 * charge of `time` with every bank standing and a `lock` before the shot; the shot reaches `reach`, hurting within
 * `width` for `damage` (times the damage scale; see the world's fireRail).
 */
export const RAIL = Object.freeze({ first: 4, time: 6, lock: 0.8, reach: 1500, width: 5, damage: 100 });
export const LAUNCH_FIRST = 6; // it launches its first shock machine this long after it arrives
export const BLADE_FIRST = 4;  // a saw throws its first blade this long after it arrives
const PULSER_STAND = 90;       // a free shock machine stands this far off the player
export const PULSE_SENSE = 300; // a pulse drone wakes to a missile of the player's side this close (its tell meets it in its reach)…
const ESCORT_RANGE = 600;      // …escorts a ward this close…
const SCREEN_AHEAD = 30;       // …holding station this far past its hull toward the player…
const SCREEN_SIDE = 40;        // …and this far aside, off the line the player aims down at its ward…
const DRONE_STAND = 90;        // …and alone stands this far off the player
export const SCAVENGE_RANGE = 600; // a scavenger hunts a drop or a small hulk this close…
export const SCAVENGER_STAND = 250; // …with none, stands this far off the player…
export const SCAVENGER_SPEW = 4;  // …and spits every this many seconds of seeing them in its spit's reach and cone
export const BUZZ_ORBIT = 140; // a buzzsaw circles the player this far out…
export const BUZZ_CLOSE = 20;  // …its circle closing this many a second once it has come onto it…
export const BUZZ_FLOOR = 60;  // …down to this, where it turns in on them;
const BUZZ_ON = 25;            // (on it: within this outside it; it flies for a point BUZZ_LEAD round it ahead)
const BUZZ_LEAD = 0.6;
export const BUZZ_CONE = (15 * Math.PI) / 180; // its course within this of them, it revs…
export const BUZZ_TELL = 0.5;  // …this long, easing off (its saw blazing, its edge arrow warning), then dashes at full boost:
export const BUZZ_DASH = 2.5;  // a dash lasts at most this long, ending BUZZ_PAST past the player, unless its saw meets them
                               // (from its rev on)…
const BUZZ_PAST = 40;
const BUZZ_COMMIT = 10;        // (within this of them it holds its line, so it dashes through, not round them)
export const BUZZ_GRIND = 1.5; // …when it grinds, its nose held on them, for at most this long or until they get
export const BUZZ_HOLD = 12;   // this far off it (boosting, at once; its shoves may throw a cruiser off); then it swings out again
const BUZZ_EASE = 20;          // (grinding, it flies up to this much faster or slower than them…
const BUZZ_EASE_GAIN = 4;      // …this much a unit its saw is off them)
const SHARD_CIRCLE = 300;      // a prism's shards circle the player this far off
const GLIDE_BRAKE = 0.8;       // a gliding prism brakes for its spot on this share of its acceleration, so it does not pass it
const _side = new Vector3(), _eased = new Vector3();
const UP = Object.freeze(new Vector3(0, 1, 0));
export const TOWER_RANGE = 650; // a beam tower starts to aim at a player this close…
export const TOWER_AIM = 1.5;  // …aims this long, its aim following them…
const TOWER_TRACK = 3;         // …at this rate per second (a lag a turn can open), except over the last
const TOWER_LOCK = 0.3;        // this long, locked (it stops following: the moment to cross its line),
export const TOWER_BURN = 0.6; // then fires along its aim, held still, for this long,
const TOWER_REST = [4, 5];     // and rests this long before it may aim again
const HIVE_GAP = 5;            // a hive sends a spore this often…
const HIVE_REACH = 800;        // …at a player this close…
export const HIVE_SPORES = 4;  // …while fewer than this many of its spores are alive
const CLEARANCE = 35;          // on a surface a flier keeps its path this far over the ground (past its radius), or as
export const LOW_CLEARANCE = 6;       // high as a player flying lower is (but never under this)…
const LOOK_AHEAD = 2;          // …for the next this many seconds, checked at points at most this far apart (a sharp
const LOOK_SPACING = 8;        // ridge between two is missed);
const CLIMB = 2;               // it climbs along its heading tipped up by this much of the sky's up (and out from the
                               // slope ahead) at the closest,
const STALL_MARGIN = 1.3;      // and its throttle keeps it above this many times its stall speed.
const ESCAPE_REACT = 0.3;      // Whatever its goal, it must keep a way out: flying its own course this long more, then
const ESCAPE_TIME = 2.5;       // climbing out (see mustEscape) for this long, flown in steps of this in its own flight
const ESCAPE_STEP = 0.1;       // model, it must keep this far over LOW_CLEARANCE above the surface (or come no lower
const ESCAPE_MARGIN = 6;       // than it is now, less this), else it climbs out now:
const ESCAPE_SINK = 0.5;
const ESCAPE_HOLD = ESCAPE_STEP; // A climb out once begun is held one step of its forecast (longer, its fixed way goes stale).
const ESCAPE_CLIMB = (50 * Math.PI) / 180; // along its heading at this climb, or this one (for a wall), or out from
const ESCAPE_STEEP = (80 * Math.PI) / 180; // the slope it would meet, whichever keeps the most over the surface
const SKY_UP = new Vector3(0, 1, 0);
const SCRAMBLE_RETRY = 1;      // a bay with its carrier's fighters all out tries again this soon
export const LEECH_MAX = 3;    // at most this many leeches latch onto one ship at once…
const LEECH_WAIT = 20;         // …the rest wait this far off
const JELLY_STAND = 120;       // a jelly drifts toward a point this far from its prey…
const JELLY_REACH = 220;       // …and pulses only this close,
export const JELLY_PULSE = 4; // every this many seconds
export const SPORE_LIFE = 12; // a spore withers after this long
const MIMIC_SLEEP = 30;       // a dormant mimic wakes after this long at most
export const MIMIC_GAP = 3;    // an awake mimic lunges this often…
export const LUNGE_TIME = 2.5; // …for at most this long: it coils (slows below COIL_SPEED, turning to face them),
const COIL_SPEED = 12;         // …then springs, boosting while its nose stays within LUNGE_CONE of them,
const LUNGE_CONE = (20 * Math.PI) / 180;
const MIMIC_CIRCLE = 80;       // circling this far from its prey between lunges

const STEER_GAIN = 2.5;
const BANK = 0.7;
const DART_FIRE_CONE = (8 * Math.PI) / 180;
const DART_FIRE_RANGE = 250;
const DART_CRUISE = 70;        // a dart's speed against a slow player…
const DART_SPEED_MARGIN = 40;  // …otherwise this much faster than the player, up to its top speed
const DART_BREAK_DIST = 150; // breaking off this far out leaves room to turn across the player's nose
const BREAK_POINT = 400;     // a breaking-off dart flies for a point this far ahead of the player…
const BREAK_SIDE = 40;       // …and this far to one side,
const BREAK_EXTEND = 320;    // until it is this far out ahead of them (past its firing range),
const BREAK_TIME = 8;        // or for at most this long;
export const REARM_TIME = 2; // then it attacks for at least this long before it may break off again
const ORBIT_AHEAD = 250;     // strafers circle a ring this far ahead of the player, across their path…
const ORBIT_SPEED = 35;      // …at this speed around it (on top of keeping pace with the player),
const CATCH_UP = 60;         // closing on the ring's plane at up to this speed when off it
export const STRAFER_ORBIT = Object.freeze([3, 5]); // a strafer circles this long between attack runs
const RUN_TIME = 3.5;        // an attack run lasts at most this long…
const RUN_BREAK = 90;        // …and ends early this close to the player (or when its burst is done)
const STRAFER_CRUISE = 55;   // a strafer's speed against a slow player…
const STRAFER_MARGIN = 30;   // …otherwise this much faster than the player on an attack run
const STRAFER_FIRE_CONE = (10 * Math.PI) / 180;
export const STRAFER_BURST_TIME = 0.48; // four shots at the strafer fire interval
const RAMMER_BOOST_CONE = (20 * Math.PI) / 180;
const LOOKAHEAD = 2;
const AVOID_MARGIN = 14;
const AVOID_STRENGTH = 4;
const HEAT_MARGIN = 60; // a body that hurts beyond its surface (a star's heat) is steered off this much farther out…
const BODY_DEPTH = 60;  // …and a path into a body's harm pushes fully once it would go this deep (see bodyPush)

const clamp1 = (v) => (v < -1 ? -1 : v > 1 ? 1 : v);
const _inv = new Quaternion();
const _local = new Vector3();
const _right = new Vector3();
const _fwd = new Vector3();
const _a = new Vector3();
const _b = new Vector3();
const _c = new Vector3();
const _desired = new Vector3();
const _steer = new Vector3(); // steer()'s own scratch, so callers may pass _desired as the seek direction
const _avoid = new Vector3();
const _aim = new Vector3();
const _rel = new Vector3();
const _turn = new Vector3();
const _dq = new Quaternion();
const _up = new Vector3();
const _ago = new Vector3();
const _barrel = new Vector3();
const _way = new Vector3();
const _course = new Vector3();
const _maw = new Vector3();
const _nose = new Vector3();
const _mawAt = new Vector3();
const _off = new Vector3();
const _near = [];

/** How fast `ship`'s shots fly: its kit primary's (see kits.js), else its role's bolt, else an enemy bolt's. */
const boltSpeed = (ship, sim) => ship.kit?.primary?.shot.speed ?? ROLE_STATS[ship.role].boltSpeed ?? sim.tuning.enemyBoltSpeed;

/** Where to aim so a projectile at `speed` meets the target; null if it can't. `targetVel` is relative to the shooter. */
export function leadTarget(shooterPos, targetPos, targetVel, speed, out) {
  const dx = targetPos.x - shooterPos.x, dy = targetPos.y - shooterPos.y, dz = targetPos.z - shooterPos.z;
  const a = targetVel.lengthSq() - speed * speed;
  const b = 2 * (dx * targetVel.x + dy * targetVel.y + dz * targetVel.z);
  const c = dx * dx + dy * dy + dz * dz;
  let t;
  if (Math.abs(a) < 1e-9) {
    if (Math.abs(b) < 1e-12) return null;
    t = -c / b;
  } else {
    const disc = b * b - 4 * a * c;
    if (disc < 0) return null;
    const sq = Math.sqrt(disc);
    const t1 = (-b - sq) / (2 * a), t2 = (-b + sq) / (2 * a);
    t = t1 > 0 && t2 > 0 ? Math.min(t1, t2) : Math.max(t1, t2);
  }
  if (!(t > 0)) return null;
  return out.copy(targetVel).multiplyScalar(t).add(targetPos);
}

const CURVE_SCAN = 0.25;   // leadCurve looks for the first meeting this often along the target's circle…
const CURVE_HORIZON = 10; // …this far ahead…
const CURVE_HALVES = 16;  // …then halves the step it lies in this many times
const _spin = new Vector3();
const _across = new Vector3();

/**
 * Where to aim so a projectile at `speed` meets a target turning steadily: its velocity turning at the rate and about
 * the axis its acceleration `targetAccel` turns it now (both absolute), so it flies a circle. The first time within
 * CURVE_HORIZON at which the shot could be where the target is (found every CURVE_SCAN, then halved down), and the
 * target's place then. A target that isn't turning gets the straight lead (see leadTarget); null when it can't be met.
 */
export function leadCurve(shooterPos, targetPos, targetVel, targetAccel, speed, out) {
  const w = turnRate(targetVel, targetAccel);
  if (w < 1e-6) return leadTarget(shooterPos, targetPos, targetVel, speed, out);
  let lo = 0, hi = 0;
  for (let t = CURVE_SCAN; t <= CURVE_HORIZON + 1e-9; t += CURVE_SCAN) {
    if (curveShort(shooterPos, targetPos, targetVel, w, speed, t, out) <= 0) { hi = t; break; }
    lo = t;
  }
  if (hi === 0) return null;
  for (let k = 0; k < CURVE_HALVES; k++) {
    const mid = (lo + hi) / 2;
    if (curveShort(shooterPos, targetPos, targetVel, w, speed, mid, out) <= 0) hi = mid;
    else lo = mid;
  }
  return curveAt(targetPos, targetVel, w, hi, out);
}

/**
 * How fast (radians a second) a target's velocity `vel` is turning under its acceleration `accel`, setting
 * `_across` to the way it turns toward, as fast as it flies (0, and `_across` left, when it isn't turning).
 */
function turnRate(vel, accel) {
  const v2 = vel.lengthSq();
  if (v2 <= 1e-6) return 0;
  _spin.crossVectors(vel, accel).divideScalar(v2); // the velocity's turn: its axis, at its rate
  const w = _spin.length();
  if (w >= 1e-6) _across.crossVectors(_spin, vel).divideScalar(w);
  return w;
}

/**
 * Where a target at `pos` flying at `vel` and turning under `accel` (as leadCurve reads it) will be `t` from now,
 * into `out`: along its circle, or straight on when it isn't turning. A rail locks its aim on this (see the Ironmaw).
 */
export function curveAhead(pos, vel, accel, t, out) {
  const w = turnRate(vel, accel);
  return w < 1e-6 ? out.copy(pos).addScaledVector(vel, t) : curveAt(pos, vel, w, t, out);
}

/** Where a target turning at `w` (toward _across) is `t` from now, into `out`. */
const curveAt = (targetPos, targetVel, w, t, out) =>
  out.copy(targetPos).addScaledVector(targetVel, Math.sin(w * t) / w).addScaledVector(_across, (1 - Math.cos(w * t)) / w);

/** How far short of that place a shot at `speed` falls at `t` (`out` is scratch). */
const curveShort = (shooterPos, targetPos, targetVel, w, speed, t, out) =>
  curveAt(targetPos, targetVel, w, t, out).distanceTo(shooterPos) - speed * t;

/** Pitch/yaw toward a world direction in the ship's own frame, banking into the turn. */
export function steerToward(flight, worldDir) {
  _inv.copy(flight.quaternion).invert();
  _local.copy(worldDir).applyQuaternion(_inv);
  const ahead = -_local.z;
  const yaw = clamp1(Math.atan2(_local.x, ahead) * STEER_GAIN);
  const pitch = clamp1(Math.atan2(_local.y, hypot2(_local.x, ahead)) * STEER_GAIN);
  const rightY = rightOf(flight.quaternion, _right).y;
  const roll = clamp1((rightY + Math.sin(yaw * BANK)) * 3);
  return { pitch, yaw, roll };
}

/**
 * Sum of pushes away from rocks, hulks, props and big bodies on the ship's path over the next LOOKAHEAD seconds, and
 * from any obstacles `also` names, each of the same shape (`{ pos, radius }`); and off a capital ship's hull, or a
 * broken one's sections, by their solids (see capital.js hullAvoidance).
 */
export function avoidance(ship, sim, out, also = NO_OBSTACLES) {
  out.set(0, 0, 0);
  const pos = ship.flight.position, vel = ship.flight.velocity;
  const travel = vel.length() * LOOKAHEAD;
  if (travel < 1e-6) return out;
  _a.copy(vel).multiplyScalar(LOOKAHEAD * 0.5).add(pos);
  _near.length = 0;
  sim.obstacleGrid.query(_a, travel * 0.5 + ship.radius + AVOID_MARGIN, _near);
  const lump = sim.space?.rock; // a comet's, among the rocks but under way: weighed wherever it is, for it may be coming at one who hardly moves
  for (const o of _near) if (o !== lump) push(ship, o, out);
  if (lump) push(ship, lump, out);
  for (const o of sim.bodies) bodyPush(ship, o, out);
  if (sim.space?.kind === 'flare' && shows(sim.space)) flarePush(ship, sim, out);
  for (const o of also) push(ship, o, out);
  for (const cap of sim.solidHulls) hullAvoidance(ship, cap, LOOKAHEAD, AVOID_MARGIN, AVOID_STRENGTH, out); // by its solids (a capital's or a section's): a sphere would shut its gaps
  return out;
}

/** The push off obstacle `o` (`{ pos, radius }`, `velocity` for one under way) on `ship`'s path by it, added to `out` (see avoidance). */
function push(ship, o, out) {
  if (o.alive === false) return;
  // In plain numbers, a vector only for a push: every ship weighs every obstacle near it every step, nearly all of
  // them clear of its path.
  const pos = ship.flight.position, vel = ship.flight.velocity, at = o.pos;
  const by = o.velocity, vx = vel.x - (by ? by.x : 0), vy = vel.y - (by ? by.y : 0), vz = vel.z - (by ? by.z : 0);
  const t = Math.max(0, Math.min(1, ((at.x - pos.x) * vx + (at.y - pos.y) * vy + (at.z - pos.z) * vz) / ((vx * vx + vy * vy + vz * vz) * LOOKAHEAD || 1)));
  const ahead = t * LOOKAHEAD;
  const x = vx * ahead + pos.x - at.x, y = vy * ahead + pos.y - at.y, z = vz * ahead + pos.z - at.z; // off it, from the closest point on the path
  const clearance = o.radius + ship.radius + AVOID_MARGIN;
  const d = Math.sqrt(x * x + y * y + z * z);
  if (d >= clearance) return;
  _b.set(x, y, z);
  if (d < 1e-6) upOf(ship.flight.quaternion, _b);
  else _b.divideScalar(d);
  out.addScaledVector(_b, (1.2 - t) * (1 - d / clearance) * AVOID_STRENGTH);
}

/**
 * The push off big body `o` on `ship`'s path, added to `out` (see avoidance): off where it hurts (its `harm`: a
 * planet's surface, a star's heat, the heat HEAT_MARGIN farther out), not its size, so a pilot turns off a star rather
 * than into its heat. Once the path over LOOKAHEAD enters that sphere (grown by the ship's radius and AVOID_MARGIN), it
 * pushes away from the body at the path's nearest point to it, harder the sooner it enters (inside already, hardest)
 * and the deeper the path would go, full at BODY_DEPTH: a body is hundreds across, so a share of its size would barely
 * push at its rim.
 */
function bodyPush(ship, o, out) {
  const pos = ship.flight.position, vel = ship.flight.velocity;
  const clearance = o.harm + (o.harm > o.radius ? HEAT_MARGIN : 0) + ship.radius + AVOID_MARGIN;
  _b.copy(o.pos).sub(pos);
  const speed2 = vel.lengthSq(), along = _b.dot(vel) / speed2; // seconds to the path's nearest point to its centre
  const t = Math.max(0, Math.min(LOOKAHEAD, along));
  _a.copy(vel).multiplyScalar(t).add(pos).sub(o.pos); // from its centre to that point
  const d = _a.length();
  if (d >= clearance) return;
  const outside = _b.lengthSq() - clearance * clearance; // > 0: the ship is still outside the sphere
  const enter = outside > 0 ? along - Math.sqrt(Math.max(0, along * along - outside / speed2)) : 0; // seconds until it enters
  if (enter > LOOKAHEAD) return;
  if (d < 1e-6) upOf(ship.flight.quaternion, _a);
  else _a.divideScalar(d);
  out.addScaledVector(_a, (1.2 - enter / LOOKAHEAD) * Math.min(1, (clearance - d) / BODY_DEPTH) * AVOID_STRENGTH);
}

/**
 * The push off a solar flare (see spaceevents.js), foretold or burning, on `ship`'s way or round it, added to `out`: out
 * from its middle line, the harder the deeper in. None while the ship it is after is in there.
 */
function flarePush(ship, sim, out) {
  const e = sim.space, clearance = FLARE.radius + FLARE.clear + ship.radius, { position, velocity } = ship.flight;
  const now = offCourse(e, position, e.length, _b), soon = offCourse(e, _a.copy(velocity).multiplyScalar(LOOKAHEAD).add(position));
  const off = Math.min(now, soon);
  if (off >= clearance || now === Infinity) return;
  const prey = ship.mind ? ship.mind.foe : ship.freighter ? null : preyShip(ship, sim);
  if (prey?.alive && offCourse(e, prey.flight.position) < FLARE.radius) return;
  if (now < 1e-6) upOf(ship.flight.quaternion, _b);
  else _b.divideScalar(now);
  out.addScaledVector(_b, AVOID_STRENGTH * Math.min(1, 0.3 + (clearance - off) / 60));
}

const NO_OBSTACLES = Object.freeze([]);

function separation(ship, sim, out) {
  for (const other of sim.enemies) {
    if (other === ship || !other.alive || other.role !== ship.role) continue;
    _b.copy(ship.flight.position).sub(other.flight.position);
    const d = _b.length();
    if (d > 1e-6 && d < 25) out.addScaledVector(_b, (25 - d) / (25 * d));
  }
  return out;
}

function randomUnit(rng, out) {
  const z = rng.range(-1, 1), a = rng.range(0, Math.PI * 2), s = Math.sqrt(1 - z * z);
  return out.set(s * Math.cos(a), s * Math.sin(a), z);
}

/**
 * What the enemies fly at: the player while they can see them; where they last saw them while the player is
 * unseen (cloaked, or in a sandstorm); otherwise (the player is dead) the start point, to loiter there.
 */
export function target(sim) {
  const p = sim.player;
  if (!p.alive) return { position: sim.startPoint, velocity: sim.zero };
  return p.unseen ? { position: sim.lastSeen, velocity: sim.zero } : p.flight;
}

/** What `attack` of a boss's (`ship`, or a part of one) is aimed at: the wingman it is for (see bossquarry.js), where they were last if they are gone, else the target as ever. */
export const attackAim = (ship, sim, attack) => mateOf(ship, attack)?.flight ?? target(sim);
/** The turn it reads its mark flying (see readTurn): yours; a wingman's it does not read. */
export const attackTurn = (ship, sim, attack) => (mateOf(ship, attack) ? sim.zero : ship.ai.turn ?? sim.zero);

export const QUARRY_EVERY = 1.5; // an enemy that takes a quarry re-picks it this often (a rival by their reflexes, see wing.js rivalThink)…
export const QUARRY_YOU = 0.6; // …counting your distance as this much of it, so it prefers you…
export const PREY_YOU = 0.06;   // …and a creature that hunts (see PREY_ROLES) as this much: the Bloom wants you most…
/**
 * …but a rider, which never takes your ship (it only rides you: see the world's riderOnYou), as this much: it would
 * rather take a ship near it than ride you, so it goes for you only when you are about as near as what it could take.
 */
export const RIDER_YOU = 1.5;
/**
 * In an escort, while its convoy is out (see escort.js), a wingman counts as this many times its distance: the
 * attackers came for the convoy, not its guard, so a wingman on station beside a freighter never draws them off it.
 */
export const QUARRY_GUARD = 2;
/** A nest or a spitter rooted on a Bloom pilot's own ground counts as this many times its distance: what flies draws the raiders first. */
export const QUARRY_ROOTED = 1.8;
/**
 * A defend's station (see defend.js), what its attackers came for, counts as you do (QUARRY_YOU), its distance to its
 * hull's reach, not its middle: so an attacker goes for whichever of you and it is nearer, and you beside it share
 * the attack with it rather than draw it all.
 */
export const QUARRY_STATION = QUARRY_YOU;
/**
 * The raider roles that take a quarry, the nearest ship of a side hostile to theirs (see pickQuarry), as the creatures
 * that hunt do (PREY_ROLES): the rest stay on you, their mechanics built around your ship.
 */
export const QUARRY_ROLES = Object.freeze(['dart', 'strafer', 'rammer', 'gunboat', 'frigate', 'reaver', 'tether', 'dropship', 'rival']);
/**
 * The creatures that hunt (the creature expansion, §7): each takes a quarry, its prey, as the quarry roles do (see
 * pickQuarry), so it goes for the nearest ship of a side hostile to the Bloom, preferring you while you are one (at
 * PREY_YOU), and never for its own side. Its effect lands on its prey (see the world's stepCreatures and stepRings).
 * A needlefin hunts with its shoal (see createShoal), a latched leech its host (see stepQuarry).
 */
export const PREY_ROLES = Object.freeze(['spore', 'mimic', 'barbshell', 'jelly', 'leech', 'needlefin', 'veilwing', 'skimmer', 'rider']);
/**
 * The stream `ship`'s flight draws on as it fights: its own where it has one (`draws`: what a Bloom ability brought, see
 * the world's bring, so a use shifts no other draw), else the sim's.
 */
export const drawsOf = (ship, sim) => ship.draws ?? sim.rng;
/** `ship` hunts: a creature of PREY_ROLES, not fenced (a boss's brood, a ground hive's spore or an ovarch's shoal stays on you, as before). */
export const hunts = (ship) => PREY_SET.has(ship.role) && !ship.fenced;
const QUARRY_SET = new Set(QUARRY_ROLES), PREY_SET = new Set(PREY_ROLES); // looked up for every ship every step
/** `ship` takes a quarry: a raider role of QUARRY_ROLES (fenced or not: see pickQuarry), or a creature that hunts. */
const takesQuarry = (ship) => QUARRY_SET.has(ship.role) || hunts(ship);

/**
 * What, other than you, `ship` goes for: a live decoy within its reach, for a raider role that takes a quarry and is
 * not on your side (a hunting creature is not drawn by it, nor a ship of yours), whatever else is near (an override, not a rival in the pick: the pick and a
 * raid's hold run on beneath it, so all comes back as it was once the decoy ends or `ship` leaves its reach); else the
 * ship its quarry is (a wingman, the distress call's freighter, a rival), while that lives and shows. Null when it goes
 * for you or has no quarry.
 */
export function sideQuarry(ship, sim) {
  const d = sim.decoy;
  if (d?.alive && QUARRY_SET.has(ship.role) && !ship.friendly && d.flight.position.distanceTo(ship.flight.position) < d.reach) return d; // yours fools only your foes
  const q = hold(ship)?.quarry;
  return q && q !== sim.player && q.alive && !q.hidden ? q : null;
}

/** What holds `ship`'s quarry: its shoal's, for a needlefin (a shoal hunts as one), else its own AI state. */
const hold = (ship) => ship.ai?.shoal ?? ship.ai;

/**
 * The ship `ship` is on: its side quarry (see sideQuarry), else you while alive and it may come for you (see
 * comesForYou); else null. A creature's effect lands on it (see the world's stepCreatures).
 */
export const preyShip = (ship, sim) => sideQuarry(ship, sim) ?? (sim.player.alive && comesForYou(ship, sim) ? sim.player : null);

/**
 * Whether `e` is a bounty's ace the other enemies leave to you: they neither go for it nor hurt it (the bounty ace
 * design, §2). Not while it flies for your side, a Bloom pilot's rider having turned it.
 */
export const leftToYou = (e) => Boolean(e.ace) && !e.friendly;

/**
 * The nearest ship of a side hostile to `ship`'s, or null with none: what an enemy that takes a quarry goes for, and
 * a wingman the Bloom has turned (see wing.js). The player counts (seen and alive) at QUARRY_YOU of their distance (a
 * hunting creature at PREY_YOU, a rider at RIDER_YOU), so it prefers them; then the live wing (in an escort at
 * QUARRY_GUARD of its distance, and in a defend), the freighters (a distress call's, an escort's convoy), a defend's
 * station (at QUARRY_STATION of its distance to its hull's reach), and every other enemy of a
 * hostile side that shows (not hidden), flies free (not a part pinned to its host) and is not fenced off (see the
 * world's makeShip: no boss, add, ground site or hostile satellite), nor a bounty's ace (see leftToYou). A
 * fenced `ship` fights only your side, so takes no other enemy. A ship still jumping in is no one's quarry yet. An
 * escort on watch (see escort) takes only a ship within ESCORT_REACH of its guard, else none. A rider takes only a
 * ship it may (see rideable). With no one else out, the player or null. Draws nothing.
 * `spare`: a ship it is kept off (a flight's two on you: see squad.js). A rival with a score to settle goes for whoever
 * they are sworn to before all that, while they show (see swornFoe).
 */
export function pickQuarry(ship, sim, spare = null) {
  const pos = ship.flight.position, p = sim.player, guard = ship.ai?.guard?.alive ? ship.ai.guard.flight.position : null;
  const watched = (w) => !guard || w.flight.position.distanceTo(guard) <= ESCORT_REACH;
  const oath = swornFoe(ship, sim);
  if (oath && oath !== spare) return oath;
  const habit = ship.flying?.habit, seen = p !== spare && p.alive && !p.unseen && hostile(ship.side, p.side) && watched(p);
  if (habit === 'grudge' || habit === 'guardian') {
    const g = habit === 'grudge' ? grudgeOf(ship, sim) : guardOf(ship, sim);
    if (g && g !== spare && (habit === 'grudge' || watched(g))) return g; // an escort on watch guards a wingmate only within its reach
  }
  if (habit === 'hunter' && seen) return p;
  const rider = ship.role === 'rider';
  let best = null, bestD = Infinity;
  const nearer = (w, weight = 1, pad = 0) => {
    if (!w?.alive || arriving(w) || !hostile(ship.side, w.side) || !watched(w) || (rider && !rideable(w, sim, ship))) return;
    const d = Math.max(0, w.flight.position.distanceTo(pos) - pad) * weight;
    if (d < bestD) [best, bestD] = [w, d];
  };
  if (seen) [best, bestD] = [p, p.flight.position.distanceTo(pos) * (rider ? RIDER_YOU : hunts(ship) ? PREY_YOU : QUARRY_YOU)];
  const guarding = sim.station?.alive || sim.freighters.some((f) => f.alive && f.convoy !== undefined);
  for (const w of sim.wing) if (!w.brood?.shut) nearer(w, w.brood?.shy ?? (guarding ? QUARRY_GUARD : 1)); // a brood is small fry, a shut mimic a rock
  for (const f of sim.freighters) nearer(f);
  if (sim.station) nearer(sim.station, QUARRY_STATION, sim.station.hull.reach);
  // A ship of your side leaves a rival you have terms with (parley.js).
  if (!ship.fenced) for (const e of sim.enemies) if (!e.fenced && !leftToYou(e) && !e.hidden && !(e.mount && !e.mount.free) && !(e.terms && ship.friendly)) nearer(e, e.grounded ? QUARRY_ROOTED : 1);
  return best;
}

/** The ship rival `ship` is sworn to (story.js; `pilot.sworn`, see the world's spawnFlight): you, or the squadmate they want, while they fly and show (see foeOf); else null. */
export function swornFoe(ship, sim) {
  const to = ship.pilot?.sworn?.to;
  if (!to) return null;
  return foeOf(ship, sim, to === 'you' ? sim.player.id : sim.wing.find((w) => w.alive && w.pilot?.id === to)?.id ?? -1);
}

/** Who named pilot `ship` (a grudge-holder) last took a hit from (`flying.hurtBy`, a ship's id: see the world's hurt; see foeOf). */
const grudgeOf = (ship, sim) => foeOf(ship, sim, ship.flying.hurtBy);

/**
 * Whom guardian `ship` (a named rival, see pilots.js HABITS) comes for: the ship that last hurt one of their side
 * other than them within GUARD_TIME (the world's `hurtSide`, see foeOf). Else null.
 */
function guardOf(ship, sim) {
  const h = sim.hurtSide[ship.side];
  return h && h.of !== ship.id && sim.time - h.at <= GUARD_TIME ? foeOf(ship, sim, h.by) : null;
}

/**
 * The ship of id `id` while it lives, shows and flies for a side hostile to `ship`'s: you, a wingman, a freighter or a
 * rival, never a bounty's ace (see leftToYou). Else null (and for no id, -1).
 */
function foeOf(ship, sim, id) {
  if (id < 0) return null;
  const p = sim.player;
  if (p.id === id) return p.alive && !p.unseen && hostile(ship.side, p.side) ? p : null;
  const w = sim.wing.find((x) => x.id === id) ?? sim.freighters.find((x) => x.id === id) ?? sim.enemies.find((x) => x.id === id);
  return w?.alive && !leftToYou(w) && !w.hidden && !arriving(w) && hostile(ship.side, w.side) ? w : null;
}

/**
 * Whether rider `rider` may take `ship` (see the world's stepCreatures): any ship of a side hostile to the Bloom that a
 * quarry may be (see pickQuarry: never a boss, its parts, a capital or its parts, a ground site, a creature or a
 * fusion, which are fenced or the Bloom's), but never a freighter (a distress call's or an escort's convoy: it flies
 * its own course, with no guns to turn) or a defend's station (a structure), nor a ship another rider holds. A named pilot it takes as any ship. You it may ride, never take.
 */
export const rideable = (ship, sim, rider) => !ship.freighter && !ship.station && !sim.enemies.some((e) => e !== rider && e.alive && e.role === 'rider' && e.latch?.host === ship);

/**
 * An enemy that takes a quarry re-picks it every QUARRY_EVERY, and at once when the ship other than you it is on is
 * gone. A distress call's raid is held on its freighter (`quarryT` Infinity) until then. A latched ship's quarry is its
 * host (see latch.js), re-picked as it comes off. A shoal's is stepped once a step, by whichever fin flies first.
 */
function stepQuarry(ship, sim, dt) {
  const ai = hold(ship);
  if (onDuty(ship)) return; // its task says (see fleetjobs.js)
  if (ship.latch) {
    ai.quarry = ship.latch.host;
    ai.quarryT = 0;
    return;
  }
  if (ai.quarryAt === sim.time) return;
  ai.quarryAt = sim.time;
  ai.quarryT -= dt;
  if (ai.quarryT > 0 && (!ai.quarry || ai.quarry === sim.player || ai.quarry.alive)) return;
  ai.quarryT = QUARRY_EVERY;
  ai.quarry = pickQuarry(ship, sim);
}

/**
 * What `ship` flies at: the decoy, a wingman, the freighter or a rival while one is its side quarry (see sideQuarry), else what
 * every enemy flies at (target): so with none out, the roles that take a quarry fly exactly as the rest. One that may
 * not come for you (see comesForYou) rests at the start point instead, as every enemy does once you are dead, but one
 * a Bloom ability brought for you (`called`, see the world's bring), which keeps about you while you live.
 */
export const quarry = (ship, sim) => goesFor(ship, sim) ?? { position: sim.startPoint, velocity: sim.zero };

/** `ship` is about its fleet's business: a battle fleet's (see fleetjobs.js) that no rider has turned. */
export const onDuty = (ship) => Boolean(ship.task) && ship.side === ship.task.home.side;

/** `ship` is on duty with nobody to fight: it waits at its `post`. */
const waits = (ship, sim) => onDuty(ship) && ship.ai.quarry !== sim.player;

/** What `ship` goes for (see quarry), or null when it may go for nothing: one of your side's with no side quarry. */
const goesFor = (ship, sim) => sideQuarry(ship, sim)?.flight ?? (waits(ship, sim) ? ship.post : comesForYou(ship, sim) ? target(sim) : ship.called && sim.player.alive ? sim.player.flight : null);

/**
 * Whether `ship` is coming for you: a rival pilot whose foe you are (see wing.js rivalThink), or any other that flies at you
 * (see goesFor), not at its post, its bay (`dock`) or the point it is bound for.
 */
export const comingForYou = (ship, sim) => !ship.dock && !ship.bound
  && (ship.pilot ? ship.mind.foe === sim.player : sim.player.alive && goesFor(ship, sim) === sim.player.flight);

/**
 * `ship` may come for you with no quarry of its own: never one of your side's (`friendly`, see the world's makeShip: a
 * fleet battle's ships of your capital); a hunting creature only while your side is hostile to its own (flying for
 * the Bloom, never); every other ship (a raider, a boss, a fenced creature) always: a boss fights you, whatever
 * your side, and those who fly with you (see bossquarry.js).
 */
export const comesForYou = (ship, sim) => !ship.friendly && (!hunts(ship) || hostile(ship.side, sim.player.side));

/**
 * `ship` can see what it flies at, and is not in a sandstorm itself (nothing sees into or out of one): its side
 * quarry (the decoy, a wingman, the freighter or a rival), arrived (not still jumping in) and out of any storm, cloaked player
 * or not; else the player, alive and not unseen. Only then does it fire, charge or boost at them (and a rail elite's glint runs on).
 */
export const visible = (sim, ship) => {
  const p = ship.flight.position;
  if (inStorm(sim.hazards, sim.terrain, p.x, p.y, p.z)) return false;
  const w = sideQuarry(ship, sim);
  if (!w) return !waits(ship, sim) && comesForYou(ship, sim) && sim.player.alive && !sim.player.unseen;
  if (arriving(w)) return false;
  const q = w.flight.position;
  return !inStorm(sim.hazards, sim.terrain, q.x, q.y, q.z);
};

function steer(ship, sim, seekDir, avoidWeight, also = NO_OBSTACLES) {
  _steer.copy(seekDir).addScaledVector(avoidance(ship, sim, _avoid, also), avoidWeight);
  if (_steer.lengthSq() < 1e-12) _steer.copy(seekDir); // avoidance cancelled the seek exactly: just seek
  return steerToward(ship.flight, _steer.normalize());
}

/** Where a breaking-off dart heads: well ahead of its quarry `t` and off to one side, so its pass crosses their view. */
function breakWaypoint(t, side, out) {
  if (t.velocity.lengthSq() < 1) return out.copy(t.position);
  _fwd.copy(t.velocity).normalize();
  _right.crossVectors(_fwd, _a.set(0, 1, 0));
  if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
  return out.copy(t.position).addScaledVector(_fwd, BREAK_POINT).addScaledVector(_right.normalize(), BREAK_SIDE * side);
}

/** A throttle input (a rate, like the player's W/S) that brings the ship to `speed`. */
export function throttleFor(f, params, speed) {
  const want = (speed - params.minSpeed) / (params.maxSpeed - params.minSpeed);
  return clamp1((want - f.throttle) * 5);
}

/**
 * A dart escorting a ship (its `guard`: a Reaver's, see the world's spawnGroup) goes for its quarry (picked as any
 * dart's, the nearest hostile ship, you preferred, but among those within ESCORT_REACH of its guard: see pickQuarry)
 * while it has one there (see onWatch), and otherwise flies ESCORT_GAP off its guard's flank (its `flank`, 1 right or -1 left) and ESCORT_BACK behind, at its
 * speed. A hit on its guard breaks it off for good after whoever made it (see the world's breakOff); with its guard
 * down it flies as any dart.
 */
function escort(ship, sim) {
  const g = ship.ai.guard.flight;
  _way.copy(g.position)
    .addScaledVector(rightOf(g.quaternion, _right), ESCORT_GAP * ship.ai.flank)
    .addScaledVector(forwardOf(g.quaternion, _fwd), -ESCORT_BACK);
  return closeOn(ship, sim, _way, g.velocity, ROLE_STATS.dart.flight, 1.5);
}

/**
 * An escort has a quarry it may see (alive and showing; you not while unseen) still within ESCORT_REACH of its guard:
 * it was in reach when picked (see pickQuarry), and may have left it since.
 */
function onWatch(ship, sim) {
  const t = ship.ai.quarry;
  if (!t?.alive || t.hidden || (t === sim.player && t.unseen)) return false;
  return t.flight.position.distanceTo(ship.ai.guard.flight.position) <= ESCORT_REACH;
}

/** A dart's dive, break-off and pass, and a skimmer's (the Bloom's fighter flies as a dart does, on its own numbers). */
function dart(ship, sim, dt) {
  if (ship.ai.guard && !ship.ai.guard.alive) ship.ai.guard = null;
  if (ship.ai.guard && !onWatch(ship, sim)) return escort(ship, sim);
  const ai = ship.ai, f = ship.flight, t = quarry(ship, sim);
  const dist = t.position.distanceTo(f.position);
  // Darts hold a set margin over their quarry's speed (yours, or a wingman's), so they can always get back in front
  // of a ship at full throttle for another pass; a boosting one still leaves them behind.
  const throttle = throttleFor(f, ROLE_STATS[ship.role].flight, Math.max(DART_CRUISE, t.velocity.length() + DART_SPEED_MARGIN));
  if (ai.mode === 'attack') ai.rearm -= dt;
  if (ai.mode === 'attack' && dist < DART_BREAK_DIST && ai.rearm <= 0) {
    ai.mode = 'breakoff';
    ai.timer = BREAK_TIME;
    ai.side = drawsOf(ship, sim).next() < 0.5 ? -1 : 1;
  }
  if (ai.mode === 'breakoff') {
    // No boosting away: the dart swings out in front of its quarry, opens the range past its firing distance,
    // then turns back for a full firing pass.
    const to = breakWaypoint(t, ai.side, _way).sub(f.position);
    ai.timer -= dt;
    const ahead = t.velocity.lengthSq() < 1 || _b.copy(f.position).sub(t.position).dot(t.velocity) > 0;
    if (ai.timer <= 0 || (dist > BREAK_EXTEND && ahead)) { ai.mode = 'attack'; ai.rearm = REARM_TIME; }
    return { ...steer(ship, sim, to.normalize(), 1.5), throttle, boost: false, fire: false };
  }
  _rel.copy(t.velocity).sub(f.velocity);
  if (!leadTarget(f.position, t.position, _rel, boltSpeed(ship, sim), _aim)) _aim.copy(t.position);
  const dir = _aim.sub(f.position).normalize();
  const angle = forwardOf(f.quaternion, _fwd).angleTo(dir);
  _desired.copy(dir);
  separation(ship, sim, _desired);
  const c = steer(ship, sim, _desired.normalize(), 1.5);
  return { ...c, throttle, boost: false, fire: visible(sim, ship) && angle < DART_FIRE_CONE && dist < DART_FIRE_RANGE };
}

function strafer(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, t = quarry(ship, sim);
  _b.copy(t.position).sub(f.position);
  const dist = _b.length();
  const params = ROLE_STATS.strafer.flight;
  const playerSpeed = t.velocity.length();
  if (ai.mode === 'orbit') {
    ai.timer -= dt;
    if (ai.timer <= 0) { ai.mode = 'run'; ai.timer = RUN_TIME; ai.burst = 0; }
    // Circle a ring ahead of its quarry, square to their path, keeping pace with them: the strafer stays in
    // view and its attack runs start from in front and to the side.
    const axis = playerSpeed > 1 ? _fwd.copy(t.velocity).divideScalar(playerSpeed) : _fwd.copy(ai.axis);
    _b.copy(f.position).sub(t.position).addScaledVector(axis, -ORBIT_AHEAD); // from the ring's centre
    const along = _b.dot(axis);
    const radial = _b.addScaledVector(axis, -along);
    const r = radial.length();
    if (r < 1e-6) radial.copy(ai.axis).cross(axis);
    radial.normalize();
    _desired.crossVectors(axis, radial).multiplyScalar(ORBIT_SPEED)
      .addScaledVector(radial, clamp1((ai.orbitR - r) / 40) * ORBIT_SPEED)
      .addScaledVector(axis, -clamp1(along / 40) * CATCH_UP)
      .add(t.velocity);
    const speed = _desired.length();
    return { ...steer(ship, sim, _desired.normalize(), 2), throttle: throttleFor(f, params, Math.max(STRAFER_CRUISE, speed)), boost: false, fire: false };
  }
  ai.timer -= dt;
  _rel.copy(t.velocity).sub(f.velocity);
  if (!leadTarget(f.position, t.position, _rel, boltSpeed(ship, sim), _aim)) _aim.copy(t.position);
  const dir = _aim.sub(f.position).normalize();
  const aligned = forwardOf(f.quaternion, _fwd).angleTo(dir) < STRAFER_FIRE_CONE && dist < 300;
  if (aligned || ai.burst > 0) ai.burst += dt;
  if (ai.burst >= STRAFER_BURST_TIME || ai.timer <= 0 || dist < RUN_BREAK) {
    ai.mode = 'orbit';
    ai.timer = drawsOf(ship, sim).range(...STRAFER_ORBIT);
  }
  const firing = visible(sim, ship) && ai.burst > 0 && ai.burst < STRAFER_BURST_TIME;
  const throttle = throttleFor(f, params, Math.max(STRAFER_CRUISE, playerSpeed + STRAFER_MARGIN));
  return { ...steer(ship, sim, dir, 1.5), throttle, boost: false, fire: firing };
}

function rammer(ship, sim) {
  const f = ship.flight, t = quarry(ship, sim);
  const dist = t.position.distanceTo(f.position);
  const lead = (dist / Math.max(f.velocity.length(), 30)) * 0.5;
  _aim.copy(t.velocity).multiplyScalar(lead).add(t.position);
  const dir = _aim.sub(f.position).normalize();
  const angle = forwardOf(f.quaternion, _fwd).angleTo(dir);
  ship.ai.charge = visible(sim, ship) ? Math.max(0, Math.min(1, 1 - dist / 250)) : 0;
  return { ...steer(ship, sim, dir, 0.8), throttle: 1, boost: visible(sim, ship) && angle < RAMMER_BOOST_CONE && dist < 300, fire: false };
}

/** The player's forward and right, from their velocity (or `fallback` when they sit still), into _fwd and _right. */
function playerFrame(t, fallback) {
  const speed = t.velocity.length();
  if (speed > 1) _fwd.copy(t.velocity).divideScalar(speed);
  else _fwd.copy(fallback);
  _right.crossVectors(_fwd, _a.set(0, 1, 0));
  if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
  return _right.normalize();
}

/** Fly for `point`, at the speed of what `ship` flies at (see quarry) plus a closing speed that grows with the distance to it. */
function flyTo(ship, sim, point, params, avoidWeight = 1.5) {
  return closeOn(ship, sim, point, quarry(ship, sim).velocity, params, avoidWeight);
}

/**
 * Fly for `point`, which moves at `velocity`: at its speed plus a closing speed that grows with the distance to it, so
 * the ship slows as it nears and its turns tighten instead of circling the point.
 */
function closeOn(ship, sim, point, velocity, params, avoidWeight) {
  const f = ship.flight;
  _desired.copy(point).sub(f.position);
  const d = _desired.length();
  if (d < 1e-6) _desired.copy(forwardOf(f.quaternion, _desired));
  const speed = velocity.length() + Math.min(d * 0.8, params.maxSpeed);
  return { ...steer(ship, sim, _desired.normalize(), avoidWeight), throttle: throttleFor(f, params, speed), boost: false, fire: false };
}

/**
 * A lancer (a role with a `lance`: a sniper, an Aegis) aims and fires its lance at the player, else flies its
 * `station`: aiming, its aim swings after the player with a lag, locks for the lance's last `lock`, and the beam fires
 * along it (`act`: `cue` when a charge starts, `snipe` when it fires); then it moves its lance's `rest` before the
 * next. One whose lance is torn off it (`disarmed`, see the world's disarm) only keeps its station. The world traces where the aim line stops (`ai.reach`). It never aims at a pilot of its own side. A battle
 * fleet's (an Aegis) aims at whom its task says, on either side (see fleetjobs.js).
 */
function lancer(ship, sim, dt, station) {
  const ai = ship.ai, f = ship.flight, duty = onDuty(ship), t = duty ? quarry(ship, sim) : target(sim);
  const { lance } = ROLE_STATS[ship.role], params = flightOf(ship);
  _b.copy(t.position).sub(f.position);
  const dist = _b.length();
  if (ai.mode === 'aim') {
    if (!visible(sim, ship)) { ai.mode = 'move'; ai.charge = 0; ai.locked = false; ai.timer = 1; }
    else {
      ai.charge = Math.min(1, ai.charge + dt / lance.aim);
      ai.locked = ai.charge > 1 - lance.lock / lance.aim;
      if (!ai.locked && dist > 1e-6) ai.aim.lerp(_b.divideScalar(dist), 1 - Math.exp(-AIM_TRACK * dt)).normalize();
      const c = { ...steer(ship, sim, ai.aim, 0.5), throttle: throttleFor(f, params, params.minSpeed), boost: false, fire: false };
      if (ai.charge < 1) return c;
      ai.mode = 'move';
      ai.charge = 0;
      ai.locked = false;
      ai.timer = sim.rng.range(...lance.rest);
      return { ...c, act: 'snipe' };
    }
  }
  ai.timer -= dt;
  if (ai.timer <= 0 && !ship.disarmed && (duty || hostile(ship.side, sim.player.side)) && visible(sim, ship) && dist < lance.reach) { // never at a pilot of its own side
    ai.mode = 'aim';
    ai.charge = 0;
    ai.aim.copy(_b).divideScalar(Math.max(dist, 1e-6));
    return { ...steer(ship, sim, ai.aim, 0.5), throttle: throttleFor(f, params, params.minSpeed), boost: false, fire: false, act: 'cue' };
  }
  return station(ship, sim);
}

/** A sniper's station: well ahead of the player and off to one side (see lancer). */
function sniperStation(ship, sim) {
  const t = target(sim);
  playerFrame(t, ship.ai.axis);
  _way.copy(t.position).addScaledVector(_fwd, SNIPER_AHEAD).addScaledVector(_right, SNIPER_SIDE * ship.ai.side);
  return flyTo(ship, sim, _way, ROLE_STATS.sniper.flight);
}

/**
 * A sniper holds a station well ahead of the player and off to one side, and aims its lance from there (see lancer),
 * swapping sides (`ai.side`) each time it fires.
 */
function sniper(ship, sim, dt) {
  const c = lancer(ship, sim, dt, sniperStation);
  if (c.act === 'snipe') ship.ai.side = -ship.ai.side;
  return c;
}

/**
 * An Aegis shelters its side's ships as a shield drone does, among them (see shelter), and aims its lance from there (see
 * lancer). A battle fleet's keeps by its charge, the ship of a bombing run its task names (see fleetjobs.js): AEGIS_GAP
 * off it, away from whom it aims at, fast enough to stay (see FLEET_AEGIS_FLIGHT); with none to shelter, it waits at its post.
 */
const aegis = (ship, sim, dt) => lancer(ship, sim, dt, aegisStation);
function aegisStation(ship, sim) {
  if (!onDuty(ship)) return shelter(ship, sim, AEGIS_GAP, AEGIS_ALONE);
  const { charge } = ship.task, flight = flightOf(ship);
  if (!charge) return closeOn(ship, sim, ship.post.position, ship.post.velocity, flight, 1.5);
  const c = charge.flight, foe = ship.ai.quarry;
  _b.copy(c.position).sub(foe ? foe.flight.position : ship.flight.position).normalize();
  _way.copy(c.position).addScaledVector(_b, foe ? AEGIS_GAP : -AEGIS_GAP);
  return closeOn(ship, sim, _way, c.velocity, flight, 1.5);
}

/** Whether `ship` (a role with a `tractor`: a Tether) has all its clamp arms (its tractor's `from` parts) standing. */
export function armsStand(ship) {
  const { from } = ROLE_STATS[ship.role].tractor;
  const arms = (ship.parts ?? []).filter((p) => p.role === from);
  return arms.length > 0 && arms.every((p) => p.alive);
}

/**
 * The ship a Tether's tractor would take: its side quarry (see sideQuarry), else you; only a ship of a side hostile to
 * its own, and only you, a wingman or another enemy (never a decoy or the freighter). Null with none.
 */
export function tractorMark(ship, sim) {
  const q = sideQuarry(ship, sim) ?? (sim.player.alive ? sim.player : null);
  if (!q || !hostile(ship.side, q.side)) return null;
  return q === sim.player || sim.wing.includes(q) || sim.enemies.includes(q) ? q : null;
}

/**
 * A Tether closes on its quarry with its nose on their lead, slowing inside TETHER_STAND, its guns firing once on
 * aim. With both arms standing and a ship to take (see tractorMark) inside its tractor's reach, it aims the tractor
 * for its `aim` (`act`: `tractorCue` as it starts), losing it if that ship goes out of reach or out of sight, it loses
 * an arm, or its quarry changes; then `act: 'tractor'`, and the world takes the hold (`hold` mode, `ai.held`) or it
 * misses. While it holds, its nose stays on what it holds; the world ends the hold (see stepTethers). It rests its
 * `rest` after each.
 */
function tether(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, { flight: params, tractor } = ROLE_STATS.tether;
  const t = ai.mode === 'hold' ? ai.held.flight : ai.mode === 'aim' ? ai.mark.flight : quarry(ship, sim);
  const dist = t.position.distanceTo(f.position);
  _rel.copy(t.velocity).sub(f.velocity);
  if (!leadTarget(f.position, t.position, _rel, boltSpeed(ship, sim), _aim)) _aim.copy(t.position);
  const dir = _aim.sub(f.position).normalize();
  const angle = forwardOf(f.quaternion, _fwd).angleTo(dir);
  const speed = ai.mode === 'hold' || dist < TETHER_STAND ? params.minSpeed : params.maxSpeed;
  const c = { ...steer(ship, sim, dir, 1.2), throttle: throttleFor(f, params, speed), boost: false, fire: visible(sim, ship) && angle < TETHER_CONE && dist < TETHER_FIRE };
  if (ai.mode === 'hold') return c;
  if (ai.mode === 'aim') {
    if (ai.mark !== tractorMark(ship, sim) || !ai.mark.alive || !visible(sim, ship) || !armsStand(ship) || dist > tractor.reach) {
      loseTractor(ai);
      return c;
    }
    ai.charge = Math.min(1, ai.charge + dt / tractor.aim);
    if (ai.charge < 1) return c;
    ai.mode = 'move';
    ai.charge = 0;
    ai.timer = tractor.rest;
    return { ...c, act: 'tractor' }; // the world takes `ai.mark` (or misses) and lets the mark go
  }
  ai.timer -= dt;
  const mark = tractorMark(ship, sim);
  if (ai.timer > 0 || !mark || !visible(sim, ship) || !armsStand(ship) || mark.flight.position.distanceTo(f.position) > tractor.reach) return c;
  ai.mode = 'aim';
  ai.charge = 0;
  ai.mark = mark;
  return { ...c, act: 'tractorCue' };
}

/** A Tether's aim is lost (see tether): it may aim afresh in a second. */
function loseTractor(ai) {
  ai.mode = 'move';
  ai.charge = 0;
  ai.mark = null;
  ai.timer = 1;
}

/**
 * A minelayer runs up to one side of the player's path (see target) a little ahead of them, then crosses it to the
 * other side, laying a mine every MINE_GAP (`act`: `mine`), and runs up again from there. A raided capital's guard runs
 * the same across the mouth of the bay it haunts (see world.js stepFleets) instead.
 */
function minelayer(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, haunt = ship.haunt; // a raided capital's guard works across a bay's mouth
  const params = ROLE_STATS.minelayer.flight;
  ai.timer -= dt;
  const side = ai.mode === 'lay' ? -ai.side : ai.side; // laying, it heads for the far side
  if (haunt) _way.copy(haunt.at).addScaledVector(haunt.along, LAY_SIDE * side);
  else {
    const t = target(sim);
    playerFrame(t, ai.axis);
    _way.copy(t.position).addScaledVector(_fwd, LAY_AHEAD).addScaledVector(_right, LAY_SIDE * side);
  }
  const c = flyTo(ship, sim, _way, params);
  if (ai.mode === 'run') {
    if (ai.timer <= 0 || f.position.distanceTo(_way) < 40) { ai.mode = 'lay'; ai.timer = LAY_TIME; ai.gap = 0; }
    return c;
  }
  if (ai.timer <= 0) {
    ai.mode = 'run';
    ai.timer = RUN_UP;
    ai.side = -ai.side; // it ends on the far side, so the next run-up starts from there
    return c;
  }
  ai.gap -= dt;
  if (ai.gap > 0) return c;
  ai.gap += MINE_GAP;
  return { ...c, act: 'mine' };
}

/**
 * A courier (an intercept's, see intercept.js) flies for its warp point (its `bound`), slowing as it nears and holding
 * there, charging its jump; with none (the Encounters tab's) it runs from you. While you are within its `mines.reach`
 * it drops a mine astern every `mines.gap` (`act`: `mine`), the first as you come in.
 */
function courier(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, { flight: params, mines } = ROLE_STATS.courier, t = target(sim);
  if (ship.bound) _way.copy(ship.bound);
  else _way.copy(f.position).sub(t.position).normalize().multiplyScalar(200).add(f.position);
  const c = closeOn(ship, sim, _way, sim.zero, params, 1.5);
  ai.gap = Math.max(0, ai.gap - dt);
  if (!sim.player.alive || ai.gap > 0 || f.position.distanceTo(t.position) > mines.reach) return c;
  ai.gap = mines.gap;
  return { ...c, act: 'mine' };
}

/** A frigate keeps between FRIGATE_NEAR and FRIGATE_FAR of its quarry, circling, and launches missiles on a reload (`act`: `launch`). */
function frigate(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, t = quarry(ship, sim);
  const params = ROLE_STATS.frigate.flight;
  _b.copy(f.position).sub(t.position);
  const dist = Math.max(_b.length(), 1e-6);
  _b.divideScalar(dist); // from its quarry toward the frigate
  const inOut = dist > FRIGATE_FAR ? -1 : dist < FRIGATE_NEAR ? 1 : 0;
  _desired.crossVectors(ai.axis, _b);
  if (_desired.lengthSq() < 1e-6) _desired.crossVectors(_a.set(0, 1, 0), _b);
  _desired.normalize().addScaledVector(_b, inOut * 1.5);
  _way.copy(f.position).addScaledVector(_desired.normalize(), 200);
  const c = flyTo(ship, sim, _way, params, 2);
  ai.timer -= dt;
  if (ai.timer > 0 || !visible(sim, ship) || dist > FRIGATE_REACH) return c;
  ai.timer = sim.rng.range(...FRIGATE_RELOAD);
  return { ...c, act: 'launch' };
}

/** Whether warder `ship` may shelter `e`: another live, showing ship of its side, not a warder itself. */
const shelters = (e, ship) => e !== ship && e.alive && !e.hidden && e.side === ship.side && !ROLE_STATS[e.role].ward;

/**
 * The ally warder `ship` shelters, within ALLY_RANGE: the one with the most others within its ward's radius (the
 * nearest, among equals). Null with none.
 */
export function shelterOf(ship, sim) {
  const f = ship.flight, { ward } = ROLE_STATS[ship.role];
  // Who it may shelter, gathered once, and each pair of them measured once: every warder asks this every step.
  let n = 0;
  for (const e of sim.enemies) if (shelters(e, ship)) { _allies[n] = e; _around[n++] = 0; }
  for (let i = 0; i < n; i++) {
    const at = _allies[i].flight.position;
    for (let j = i + 1; j < n; j++) if (_allies[j].flight.position.distanceTo(at) <= ward.radius) { _around[i]++; _around[j]++; }
  }
  let best = null, most = -1, nearest = Infinity;
  for (let i = 0; i < n; i++) {
    const d = _allies[i].flight.position.distanceTo(f.position);
    if (d <= ALLY_RANGE && (_around[i] > most || (_around[i] === most && d < nearest))) { best = _allies[i]; most = _around[i]; nearest = d; }
  }
  _allies.length = 0; // held no longer than the call
  return best;
}
const _allies = [], _around = [];

/**
 * A warder (a shield drone, an Aegis) shelters its ally (see shelterOf), sitting `gap` beyond it on the far side from
 * the player; alone, it keeps `alone` from the player.
 */
function shelter(ship, sim, gap, alone) {
  const f = ship.flight, t = target(sim), { flight } = ROLE_STATS[ship.role];
  const best = shelterOf(ship, sim);
  if (best) {
    _b.copy(best.flight.position).sub(t.position);
    _way.copy(best.flight.position).addScaledVector(_b.normalize(), gap);
  } else {
    _b.copy(f.position).sub(t.position);
    if (_b.lengthSq() < 1e-6) _b.set(0, 0, 1);
    _way.copy(t.position).addScaledVector(_b.normalize(), alone);
  }
  return flyTo(ship, sim, _way, flight);
}

/** A shield drone sits just beyond the ally it shelters (see shelter). */
const shielder = (ship, sim) => shelter(ship, sim, WARD_GAP, DRONE_ALONE);

/** A gunboat holds station off its quarry's side; its domes are its guns pass's (see gunboatGuns). */
function gunboat(ship, sim) {
  const ai = ship.ai, t = quarry(ship, sim);
  playerFrame(t, ai.axis);
  _way.copy(t.position).addScaledVector(_right, GUNBOAT_SIDE * ai.side);
  return flyTo(ship, sim, _way, ROLE_STATS.gunboat.flight, 2);
}

/**
 * A gunboat's domes, two on its deck and one under its belly: while it sees its quarry they turn after its lead,
 * wherever its nose points, and inside its range it fires once a dome's barrel is on it (the next in turn that is).
 */
function gunboatGuns(ship, sim, dt, range = GUNBOAT_RANGE) {
  if (!visible(sim, ship)) return false;
  const t = quarry(ship, sim), left = track(ship, sim, dt, t);
  return t.position.distanceTo(ship.flight.position) <= range && left < ON_AIM;
}

/** A dropship out of its landing circles its beachhead (`bound`), DROPSHIP_CIRCLE off; its domes are its guns pass's. */
function dropship(ship, sim) {
  const at = ship.bound ?? sim.startPoint;
  _b.copy(ship.flight.position).sub(at).setY(0);
  if (_b.lengthSq() < 1) _b.set(1, 0, 0);
  _way.copy(_b.applyAxisAngle(SKY_UP, DROPSHIP_LEAD).setLength(DROPSHIP_CIRCLE)).add(at);
  return closeOn(ship, sim, _way, sim.zero, ROLE_STATS.dropship.flight, 1.5);
}

/** The plates standing on `ship`, a ship whose role bolts them on (see the Reaver's `plating`); 0 for any other. */
export function standingPlates(ship) {
  const into = ROLE_STATS[ship.role].plating?.into;
  return into ? (ship.parts ?? []).filter((p) => p.alive && p.role === into).length : 0;
}

/**
 * Where a wreck `w` is stripped from `pos`: a wreck hulk is its own sphere; a field's derelict hulk (a record of
 * `spheres`, see the world's derelictHulks) its sphere nearest `pos`, standing still. Draws nothing.
 */
export function stripSpot(w, pos) {
  if (!w.spheres) return w;
  let best = w.spheres[0], bestD = Infinity;
  for (const s of w.spheres) {
    const d = s.pos.distanceToSquared(pos);
    if (d < bestD) [best, bestD] = [s, d];
  }
  return best;
}

/** A wreck a Reaver may strip: there, not yet stripped, and not the Bloom's (flesh: nothing to bolt on). */
export const strippable = (h) => h.alive && !h.stripped && h.side !== 'bloom';

/**
 * The wreck a Reaver strips (see its `strip`): with room for a plate, the one it is on while that stands unstripped,
 * else the nearest strippable within its range, a big ship's wreck hulk (`wreckHulks`) or a field's derelict hulk
 * (`derelictHulks`, by its nearest sphere); null with none. Draws nothing.
 */
function wreckOf(ship, sim) {
  const { strip, plating } = ROLE_STATS[ship.role], held = ship.ai.wreck, pos = ship.flight.position;
  if (standingPlates(ship) >= plating.most) return null;
  if (held && strippable(held)) return held;
  let best = null, bestD = strip.range;
  const nearer = (h) => {
    if (!strippable(h)) return;
    const d = stripSpot(h, pos).pos.distanceTo(pos);
    if (d <= bestD) [best, bestD] = [h, d];
  };
  for (const h of sim.wreckHulks) nearer(h);
  for (const h of sim.derelictHulks) nearer(h);
  return best;
}

/**
 * A Reaver flies for the wreck it strips (wreckOf) and hangs off it (its spot, see stripSpot), half its reach past
 * both their hulls, while the world takes it apart (see stepStrips); with none, it holds REAVER_SIDE off its quarry's
 * side, as a gunboat does. Its turret is its guns pass's (see reaverGuns). Whatever its hull, it never breaks off: it
 * fights to the end.
 */
function reaver(ship, sim) {
  const ai = ship.ai, stats = ROLE_STATS.reaver, f = ship.flight;
  const w = (ai.wreck = wreckOf(ship, sim));
  if (w) {
    const at = stripSpot(w, f.position);
    _b.copy(f.position).sub(at.pos);
    if (_b.lengthSq() < 1e-9) _b.set(0, 0, 1);
    _way.copy(at.pos).addScaledVector(_b.normalize(), at.radius + ship.radius + stats.strip.reach / 2);
    return closeOn(ship, sim, _way, at.vel ?? sim.zero, stats.flight, 0.5);
  }
  const t = quarry(ship, sim);
  playerFrame(t, ai.axis);
  _way.copy(t.position).addScaledVector(_right, REAVER_SIDE * ai.side);
  return flyTo(ship, sim, _way, stats.flight, 2);
}

/** A Reaver's stolen turret: while it sees its quarry it turns after its lead, and fires inside REAVER_RANGE once on it. */
function reaverGuns(ship, sim, dt) {
  if (!visible(sim, ship)) return false;
  const t = quarry(ship, sim), left = track(ship, sim, dt, t);
  return t.position.distanceTo(ship.flight.position) <= REAVER_RANGE && left < ON_AIM;
}

/** The roles whose guns turn and fire after their ship has flown its step (see aiGuns): a gunboat's and a dropship's domes, a Reaver's turret. */
const GUNS = { gunboat: gunboatGuns, dropship: (ship, sim, dt) => gunboatGuns(ship, sim, dt, DROPSHIP_RANGE), reaver: reaverGuns };

/**
 * Whether `ship` fires its guns this step, for a role in GUNS, else null (its controls' `fire` stands). The world asks
 * once every ship has flown, just before they fire: so a mount turns on its ship's pose as the shot leaves, and a hull
 * turning under it takes nothing off its aim. A stunned ship, or one still jumping in, turns nothing and holds fire.
 */
export function aiGuns(ship, sim, dt) {
  if (ship.dock) return false; // a fighter making for its bay holds its fire
  const guns = GUNS[ship.role];
  if (!guns) return null;
  return ship.stun <= 0 && !arriving(ship) && guns(ship, sim, dt);
}

/** A pinned part's controls when it does nothing: it never flies, so only `fire` and `act` matter. */
const HOLD = Object.freeze({ pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: false });
const FIRE = Object.freeze({ ...HOLD, fire: true }); // a pinned part firing its mounted guns: each along its own barrel
const SCRAMBLE = Object.freeze({ ...HOLD, act: 'scramble' });

/**
 * A boss keeps `range` (its phase's) from the player, aiming along a circle round them (about its `ai.axis`) so it
 * sweeps past broadside, and `sway` off the circle's plane.
 */
function circle(ship, sim, sway = 0, range = phaseOf(ship).range) {
  const ai = ship.ai, f = ship.flight, t = target(sim);
  _b.copy(f.position).sub(t.position);
  if (_b.lengthSq() < 1e-6) _b.copy(ai.axis);
  _b.normalize();
  _a.crossVectors(_b, ai.axis);
  if (_a.lengthSq() < 1e-6) _a.crossVectors(_b, upOf(f.quaternion, _a));
  _a.normalize();
  _way.copy(t.position).addScaledVector(_b, range).addScaledVector(_a, BOSS_CIRCLE);
  if (sway !== 0) _way.addScaledVector(_c.crossVectors(_b, _a), sway);
  return flyTo(ship, sim, _way, ROLE_STATS[ship.role].flight, 0.5);
}

const CLIMB_GAIN = 0.6; // a ship that comes about takes up its climb this much of what is left a second…
export const CLIMB_MOST = (18 * Math.PI) / 180; // …and is never asked for a steeper one, whatever is above, below or in its way: a great ship gains height on a long shallow climb

/**
 * The helm of a great ship that comes about, toward `dir` and clear of what is in its way: it turns about the upright,
 * nose level with its climb, heeling `heel` radians into the turn. Turned about its own axes instead, a long hull that
 * is climbing rolls onto its side half way round. What is in its way it goes round, or over on the same shallow climb.
 */
function uprightHelm(ship, sim, dir, { pitchRate, yawRate, rollRate }, heel) {
  const way = _steer.copy(dir).addScaledVector(avoidance(ship, sim, _avoid), 0.5);
  if (way.lengthSq() < 1e-12) way.copy(dir);
  way.normalize();
  const { quaternion } = ship.flight, nose = forwardOf(quaternion, _eased);
  const off = Math.atan2(way.z * nose.x - way.x * nose.z, way.x * nose.x + way.z * nose.z); // round the upright: + to its right
  const turn = clamp1(off * STEER_GAIN), spin = -turn * yawRate; // radians a second about the world's up…
  _local.copy(UP).applyQuaternion(_inv.copy(quaternion).invert()); // …which is this way in its own frame
  const climb = (Math.max(-CLIMB_MOST, Math.min(CLIMB_MOST, Math.asin(way.y))) - Math.asin(nose.y)) * CLIMB_GAIN;
  const lean = clamp1((rightOf(quaternion, _right).y + Math.sin(turn * heel)) * 3);
  return {
    pitch: clamp1((spin * _local.x + climb) / pitchRate),
    yaw: clamp1((-spin * _local.y) / yawRate),
    roll: clamp1(lean - (spin * _local.z) / rollRate),
  };
}

/** A great ship flies a course (see course.js): its role's, or `spec`'s. */
function flyCourse(ship, sim, dt, spec = ROLE_STATS[ship.role].course) {
  const { flight } = ROLE_STATS[ship.role], c = ship.ai.course, t = target(sim);
  stepCourse(c, ship, t.position, t.velocity, spec, flight, sim, dt);
  const helm = spec.about ? uprightHelm(ship, sim, c.dir, flight, spec.heel) : steer(ship, sim, c.dir, 0.5);
  return { ...helm, throttle: throttleFor(ship.flight, flight, Math.min(c.speed, flight.maxSpeed)), boost: false, fire: false };
}

/** Whether a carrier makes its last stand: both its hangar bays are down. */
export function lastStand(ship) {
  let bays = 0;
  for (const p of ship.parts) {
    if (p.role !== 'hangar') continue;
    if (p.alive) return false;
    bays++;
  }
  return bays > 0; // one that came without its parts (see addEnemy) has no stand to make
}

/**
 * The carrier parades its broadside past the player (see flyCourse) while its parts fight, and its hull fights too: its
 * flak (hullFlak) and its side flares (due every its phase's `flares`; the world throws them once something is near,
 * see throwSideFlares). In its last stand it stands farther off (LAST_STAND.course), both at its last phase's pace, and
 * its reserve scrambles: at once, then every LAST_STAND.every, on the straight, while fewer than CARRIER_FIGHTERS fly.
 */
function carrier(ship, sim, dt) {
  const ai = ship.ai, stands = lastStand(ship), pace = stands ? BOSS_PHASES.carrier.at(-1) : phaseOf(ship);
  const c = flyCourse(ship, sim, dt, stands ? LAST_STAND.course : undefined);
  ai.flares = Math.max(0, ai.flares - dt);
  if (stands) {
    ai.reserve = Math.max(0, ai.reserve - dt);
    if (ai.reserve === 0 && sim.player.alive && (!ai.stood || (ai.course.run && ship.fighters < CARRIER_FIGHTERS))) {
      ai.stood = true;
      ai.reserve = LAST_STAND.every;
      return { ...c, act: 'reserve' };
    }
  }
  if (hullFlak(ship, sim, pace.flak, dt)) return { ...c, act: 'hullFlak' };
  return ai.flares === 0 ? { ...c, act: 'sideFlares' } : c;
}

/**
 * A carrier's hull flak run a step: whether a shell is due, every `every` seconds. While it has a mark (you, or a
 * wingman: see bossquarry.js) within HULL_FLAK.reach its guns all turn on where they will be HULL_FLAK.tell from now if
 * they fly on; the shell leaves the next in turn that is on that spot (`ai.gun`), for it (`ai.mark`). Its clock runs on
 * while it has nothing to fire at.
 */
function hullFlak(ship, sim, every, dt) {
  const ai = ship.ai, n = ship.pivots.length;
  ai.flak = Math.max(0, ai.flak - dt);
  if (!markFor(ship, sim, 'flak', { seen: visible(sim, ship), may: (f) => shipGap(ship, f.position, 1) <= HULL_FLAK.reach, share: FLAK_SHARE })) return false;
  const t = attackAim(ship, sim, 'flak');
  const at = _b.copy(t.position).addScaledVector(t.velocity, HULL_FLAK.tell);
  let on = -1;
  for (let i = 1; i <= n; i++) {
    const k = (ai.gun + i) % n;
    if (turnPivot(ship, k, _aim.copy(at).sub(pivotPoint(ship, k, _c)).normalize(), dt) < ON_AIM && on < 0) on = k;
  }
  if (ai.flak > 0 || on < 0) return false;
  showsTill(ship, 'flak', sim.time + HULL_FLAK.tell); // its ring
  ai.flak = restAfter(ship, 'flak', every, sim.time, HULL_FLAK.tell);
  spend(ship, 'flak');
  ai.gun = on;
  ai.mark.copy(at);
  return true;
}

/**
 * A leviathan weaves round the player: it circles at its phase's range, swung WEAVE_WIDTH to either side of the
 * circle every WEAVE_PERIOD, so its body snakes. In a phase that coils it doesn't weave: it coils (`mode: 'coil'`;
 * see coil), boosting round the player in a tight circle. When its cooldown is up and a visible player is inside
 * STRIKE_REACH it charges (`act: 'strike'` as it starts; see strike), and near them it lunges (see poise). Weaving or
 * coiling, it spits at a visible player inside SPIT_REACH every its phase's `spit` (`act: 'spit'`; the world fires the
 * globs), its timer running through its charges, but not in a step a charge starts: that spit waits for the next. Each
 * node it has lost shortens both its rests by NODE_HASTE; with the last it is in a frenzy (see stepLunge).
 */
function leviathan(ship, sim, dt) {
  const ai = ship.ai, phase = phaseOf(ship), t = target(sim), lost = nodesLost(ship), haste = 1 - NODE_HASTE * lost;
  const at = ship.flight.position, seen = visible(sim, ship), on = ai.mode === 'charge' || lunging(ai);
  const prey = markFor(ship, sim, 'strike', { seen, may: (f) => on || at.distanceTo(f.position) <= STRIKE_REACH, held: on });
  const near = prey ? at.distanceTo(prey.flight.position) : Infinity;
  ai.frenzied = lost === ship.plan.nodes.length;
  ai.clock += dt;
  ai.spit -= dt;
  readTurn(ai, t, dt);
  if (lunging(ai)) {
    const act = stepLunge(ship, sim, dt, near);
    if (lunging(ai)) return act ? { ...HOLD, act } : HOLD;
    ai.timer = restAfter(ship, 'strike', phase.cooldown * haste, sim.time);
    spend(ship, 'strike');
  } else if (ai.mode === 'charge') {
    ai.timer -= dt;
    if (ai.timer > 0 && near < Infinity) return near <= LUNGE.from && poise(ship, sim) ? { ...HOLD, act: 'poise' } : strike(ship, sim);
    ai.timer = restAfter(ship, 'strike', phase.cooldown * haste, sim.time);
    spend(ship, 'strike');
  }
  ai.mode = phase.coil ? 'coil' : 'weave';
  const c = phase.coil ? coil(ship, sim) : circle(ship, sim, WEAVE_WIDTH * Math.sin((ai.clock * 2 * Math.PI) / WEAVE_PERIOD));
  ai.timer -= dt;
  if (ai.timer <= 0 && near <= STRIKE_REACH) {
    holdMark(ship, 'strike', sim.time);
    ai.mode = 'charge';
    ai.timer = STRIKE_TIME;
    ai.lunges = 0;
    return { ...c, act: 'strike' };
  }
  if (!markFor(ship, sim, 'spit', { seen, may: (f) => at.distanceTo(f.position) <= SPIT_REACH }) || ai.spit > 0) return c;
  ai.spit = restAfter(ship, 'spit', phase.spit * haste, sim.time); // the world spits at its mark, and spends it
  return { ...c, act: 'spit' };
}

/** How many of its nodes a leviathan has lost. */
export const nodesLost = (ship) => ship.parts.reduce((n, p) => n + (p.role === 'node' && !p.alive ? 1 : 0), 0);

/**
 * A leviathan begins its lunge (see lunge.js): its line (`ai.line`), held from here on, runs from where it will stop
 * through where the player will be as it reaches them if they fly on as they are flying. False, and nothing begun, with
 * a body in the way.
 */
function poise(ship, sim) {
  const ai = ship.ai, t = attackAim(ship, sim, 'strike'), turn = attackTurn(ship, sim, 'strike'), from = stopsAt(ship.flight, _b);
  let there = LUNGE.tell; // when it reaches them: its tell, then its flight to where they are by then
  for (let k = 0; k < 4; k++) there = LUNGE.tell + curveAhead(t.position, t.velocity, turn, there, _aim).distanceTo(from) / LUNGE.speed;
  const way = _aim.sub(from), far = way.length();
  if (far < 1e-6) forwardOf(ship.flight.quaternion, way);
  else way.divideScalar(far);
  const run = clearRun(from, way, ship.radius, sim.bodies);
  if (run < far) return false;
  ai.line.copy(way);
  ai.run = run;
  ai.mode = 'poise';
  ai.timer = LUNGE.tell;
  ai.lunges++;
  return true;
}

/**
 * A lunging leviathan a step on: its tell runs out into the strike (`'lunge'`), and the strike ends at its time, at a
 * body, past the player or as it bites (the world runs its clock out); in a frenzy, the first of the two ends in
 * another tell (`'poise'`). Returns what it does this step, or null.
 */
function stepLunge(ship, sim, dt, near) {
  const ai = ship.ai, f = ship.flight;
  ai.timer -= dt;
  if (ai.mode === 'poise') {
    if (ai.timer > 0) return null;
    ai.mode = 'lunge';
    ai.timer = Math.min(LUNGE.time, ai.run / LUNGE.speed);
    return 'lunge';
  }
  if (ai.timer > 0 && _b.copy(f.position).sub(attackAim(ship, sim, 'strike').position).dot(ai.line) < LUNGE.past) return null;
  leaveLunge(f, ai);
  if (ai.frenzied && ai.lunges < 2 && near <= LUNGE.again && poise(ship, sim)) return 'poise';
  ai.mode = 'weave'; // or its coil: see leviathan
  return null;
}

/**
 * A leviathan (or an ovarch, leading its lobs) reads the player's turn (`ai.turn`: the pull bending their path, as
 * leadCurve takes it) from how their ship turns: its rotation since last step, as a spin, crossed with their velocity,
 * read steadily at TURN_TRACK. A shove (a bite, the body) moves them without turning them, so it reads as no turn. A
 * player it can't see, or a dead one, isn't turning, and it forgets their rotation (`ai.seen`), so how they turned
 * unseen isn't read as a step's spin once it sees them again.
 */
function readTurn(ai, t, dt) {
  _turn.set(0, 0, 0);
  if (t.quaternion) {
    ai.seen ??= t.quaternion.clone();
    _dq.copy(t.quaternion).multiply(_inv.copy(ai.seen).invert()); // this step's rotation, in the world's frame
    if (_dq.w < 0) _dq.set(-_dq.x, -_dq.y, -_dq.z, -_dq.w); // the short way round
    const half = Math.acos(Math.min(1, _dq.w)), sin = Math.sin(half);
    if (sin > 1e-9) _turn.set(_dq.x, _dq.y, _dq.z).multiplyScalar((2 * half) / (sin * dt)).cross(t.velocity); // spin × velocity
    ai.seen.copy(t.quaternion);
  } else ai.seen = null;
  ai.turn.lerp(_turn, 1 - Math.exp(-TURN_TRACK * dt));
}

/**
 * A coiling leviathan boosts round the player its phase's range out, the way round them it already goes: its flight
 * is the player's velocity plus, relative to them, a closing speed onto that ring (COIL_PULL times its miss, at most
 * COIL_CLOSE) and as much speed round it as its boost leaves. It flies by COIL_FLIGHT, turning tightly enough to hold
 * the ring round a still player (about 90 out at its range of 75, its path trailing its nose); round one cruising it
 * swings wider on the side going against them.
 */
function coil(ship, sim) {
  const f = ship.flight, t = target(sim), V = COIL_FLIGHT.boostSpeed;
  _b.copy(f.position).sub(t.position); // out from them
  const out = _b.length();
  if (out < 1e-6) upOf(f.quaternion, _b);
  _b.normalize();
  _a.copy(f.velocity).sub(t.velocity); // round them: its motion relative to them, square to _b
  _a.addScaledVector(_b, -_a.dot(_b));
  if (_a.lengthSq() < 1e-6) _a.crossVectors(_b, upOf(f.quaternion, _a));
  _a.normalize();
  _c.copy(t.velocity).addScaledVector(_b, Math.max(-COIL_CLOSE, Math.min(COIL_CLOSE, COIL_PULL * (phaseOf(ship).range - out))));
  const along = _c.dot(_a), round = -along + Math.sqrt(Math.max(0, along * along - _c.lengthSq() + V * V)); // |_c + round·_a| = V
  _desired.copy(_c).addScaledVector(_a, Math.max(0, round)).normalize();
  return { ...steer(ship, sim, onto(f, _desired), 0), throttle: 1, boost: true, fire: false };
}

/**
 * The way to point a ship's nose so its flight turns onto `dir` (a unit vector, overwritten): past `dir` by as much as
 * its flight trails it, since its velocity lags its nose as it turns.
 */
function onto(f, dir) {
  if (f.velocity.lengthSq() > 1) dir.multiplyScalar(2).sub(_fwd.copy(f.velocity).normalize()).normalize();
  return dir;
}

/**
 * A charging leviathan turns its flight (see onto) on where it will meet the player (their lead at its boost speed,
 * following their turn, or where they are when it can't catch them), boosting while its nose is within STRIKE_CONE of
 * that. Near them it lunges (see poise).
 */
function strike(ship, sim) {
  const f = ship.flight, t = attackAim(ship, sim, 'strike');
  if (!leadCurve(f.position, t.position, t.velocity, attackTurn(ship, sim, 'strike'), ROLE_STATS.leviathan.flight.boostSpeed, _aim)) _aim.copy(t.position);
  _desired.copy(_aim).sub(f.position);
  if (_desired.lengthSq() < 1e-12) forwardOf(f.quaternion, _desired);
  _desired.normalize();
  const boost = forwardOf(f.quaternion, _fwd).angleTo(_desired) < STRIKE_CONE;
  return { ...steer(ship, sim, onto(f, _desired), 0), throttle: 1, boost, fire: false };
}

/**
 * A ship's beam (`ai.beam`, see beam.js; its numbers BEAMS[role]), a step on, in `pattern` (a boss's phase): idle, it
 * rests; rested, it charges at its mark (you, seen, or a wingman: see bossquarry.js) inside its range of the emitter,
 * centred on them (a prism's face is to you, so only at a wingman before it); charging and
 * sweeping, its arc's centre tracks where the enemies see that mark. True as a charge starts.
 */
function lance(ship, sim, dt, pattern) {
  const beam = ship.ai.beam, spec = BEAMS[ship.role], from = emitterOf(ship, _aim);
  if (beam.mode === 'idle') {
    beam.timer -= dt;
    if (beam.timer > 0) return false;
    const inRange = (at) => at.position.distanceTo(from) <= spec.range && at.position.distanceTo(from) >= 1e-6;
    const ahead = (at) => ship.role !== 'prism' || _b.copy(at.position).sub(from).normalize().dot(forwardOf(ship.flight.quaternion, _nose)) >= LANCE_AHEAD;
    const mark = markFor(ship, sim, 'lance', { seen: visible(sim, ship), may: inRange, mayMate: (at) => inRange(at) && ahead(at) });
    if (!mark) return false;
    holdMark(ship, 'lance', sim.time);
    _rel.copy(mark.flight.position).sub(from);
    const d = _rel.length();
    chargeBeam(beam, spec, pattern, _rel.divideScalar(d), (out) => randomUnit(sim.rng, out));
    return true;
  }
  _rel.copy(attackAim(ship, sim, 'lance').position).sub(from);
  const d = _rel.length();
  stepBeam(beam, spec, pattern, d < 1e-6 ? null : _rel.divideScalar(d), d, dt, (out) => randomUnit(sim.rng, out));
  if (beam.mode === 'idle') {
    beam.timer = restAfter(ship, 'lance', beam.timer, sim.time);
    spend(ship, 'lance');
  }
  return false;
}

/** A capital's gun: silent once it is crippled, its core lies exposed, or its section's node or its section is down, and while it is under repair. */
function capitalGun(ship, sim, dt) {
  const cap = ship.mount.host;
  return cap.crippled || cap.core || !works(ship) || silenced(ship) ? HOLD : turret(ship, sim, dt);
}

/**
 * A turret turns its mount after the player while they are on its side of the hull (above its mount), or on a
 * ringfort's ring within its mount's cone, and fires once its barrels are on them (see track). A fleet battle's
 * capital's turret (see the world's armParts) takes the nearest ship of a side hostile to its own in its sights as its
 * quarry instead (see turretQuarry), you among them while you are one; your side's never fires on you. A boss's picks
 * between you and your wing (see bossquarry.js). One that aims
 * under its own deck too (its mount's cone below 0) fires only from a barrel whose line of fire the hull leaves clear.
 */
function turret(ship, sim, dt) {
  const { host, up, cone } = ship.mount;
  if (host.battle) turretQuarry(ship, sim, dt);
  else if (host === sim.boss) pickGunMark(ship, host, sim, dt, (f) => inSights(ship, f.position));
  const t = goesFor(ship, sim);
  if (!t) return HOLD; // your side's with no quarry: nothing it may aim at (see visible)
  if (!sights(ship, sim, up, TURRET_RANGE, cone, t) || track(ship, sim, dt, t) >= ON_AIM) return HOLD;
  return cone >= 0 || clearOf(ship, host) ? FIRE : HOLD;
}

export const GRAZE = 0.5; // a line of fire passes its own hull this much clear: the ship moves a little between the look and the shot

/** Whether a gun of `ship`'s, as its barrels lie, fires clear of `host`'s hull: the turn goes to the next one that does. */
function clearOf(ship, host) {
  const n = ship.plan.guns.length;
  for (let i = 0; i < n; i++) {
    const g = (ship.gunIndex + i) % n, from = gunPoint(ship, g, _a);
    if (shipHit(host, from, barrel(ship, pivotOf(ship.plan, g), _b).multiplyScalar(2 * host.radius).add(from), GRAZE, 1) !== null) continue;
    ship.gunIndex += i;
    return true;
  }
  return false;
}

/**
 * A battle turret's quarry, re-picked every QUARRY_EVERY (with none, it looks again only then) and at once when it is
 * gone or out of its sights: the
 * nearest ship of a side hostile to its own within TURRET_RANGE in its mount's cone (the player while seen, the wing,
 * a freighter, a defend's station, any free flier that is not fenced), or none. Draws nothing.
 */
function turretQuarry(ship, sim, dt) {
  const ai = ship.ai;
  ai.quarryT = (ai.quarryT ?? 0) - dt;
  if (ai.quarryT > 0 && (ai.quarry === null || (ai.quarry.alive && inSights(ship, ai.quarry.flight.position)))) return;
  ai.quarryT = QUARRY_EVERY;
  let best = null, bestD = Infinity;
  const nearer = (w) => {
    if (!w?.alive || arriving(w) || w.hidden || !hostile(ship.side, w.side)) return;
    const d = w.flight.position.distanceToSquared(ship.flight.position);
    if (d < bestD && inSights(ship, w.flight.position)) [best, bestD] = [w, d];
  };
  if (!sim.player.unseen) nearer(sim.player);
  for (const w of sim.wing) nearer(w);
  for (const f of sim.freighters) nearer(f);
  nearer(sim.station);
  for (const e of sim.enemies) if (!e.fenced && !e.mount) nearer(e);
  ai.quarry = best;
}

/** Whether `at` is within TURRET_RANGE of turret `ship` and inside its mount's cone. */
function inSights(ship, at) {
  _rel.copy(at).sub(ship.flight.position);
  const d = _rel.length();
  return d <= TURRET_RANGE && _rel.dot(ship.mount.up) > ship.mount.cone * d;
}

/**
 * A ringfort holds station. While the player is beyond its phase's range it drifts after them, its nose on them;
 * otherwise it slows to a stop, turning FORT_TURN a second about its upright axis, so the line its rings' gaps open
 * along comes round. While it sees the player inside its radius (inside its rings, where no turret faces) its core
 * pulses (`act: 'pulse'`, a jelly's shock ring) every FORT_PULSE they stay, the first FORT_PULSE after they come in.
 * Outside its radius and within CORE_FLAK.reach its core's flak cannon fires (`act: 'flak'`, see fortCannon). In a
 * phase that sows (the third) its core sows a shell of mines (`act: 'sow'`) every `sow` seconds, the first
 * FORT_FIRST_SOW into the phase; while FORT_MINES of its own are live its next shell waits FORT_TELL off, so its glow
 * comes only before a shell it will sow. One act a step: a sowing due with a shell goes the step after.
 */
function ringfort(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, params = ROLE_STATS.ringfort.flight, phase = phaseOf(ship), t = target(sim);
  const d = t.position.distanceTo(f.position), seen = visible(sim, ship);
  const c = d > phase.range
    ? flyTo(ship, sim, t.position, params, 0.5)
    : { ...HOLD, yaw: FORT_TURN / params.yawRate, throttle: throttleFor(f, params, 0) };
  if (d > ship.radius || !seen) ai.pulse = FORT_PULSE;
  else if ((ai.pulse -= dt) <= 0) {
    ai.pulse = FORT_PULSE;
    return { ...c, act: 'pulse' };
  }
  const shell = fortCannon(ship, sim, seen, dt);
  const sow = sowDue(ship, sim, phase, dt);
  if (shell) {
    ai.cannon = restAfter(ship, 'flak', CORE_FLAK.every * phase.fire, sim.time, CORE_FLAK.tell);
    spend(ship, 'flak');
    return { ...c, act: 'flak' };
  }
  if (!sow) return c;
  ai.timer = phase.sow;
  return { ...c, act: 'sow' };
}

/**
 * A ringfort core's flak cannon, its clock run a step: whether a shell is due. While it may fire (it has a mark, you
 * `seen` or a wingman (see bossquarry.js), outside its radius and within CORE_FLAK.reach) it turns (aimFortCannon) and
 * its clock runs; a shell is due once the clock has run out with the cannon turned as far onto its aim as its droop lets it (a player below that is shot at
 * its lowest), and waits for that, lit. Otherwise the clock holds a tell's length off, so its muzzle glows only before
 * a shell it will fire.
 */
function fortCannon(ship, sim, seen, dt) {
  const ai = ship.ai, at = ship.flight.position;
  const may = (f) => { const d = f.position.distanceTo(at); return d > ship.radius && d <= CORE_FLAK.reach; };
  if (!markFor(ship, sim, 'flak', { seen, may, held: ai.cannon < CORE_FLAK.tell })) {
    ai.cannon = Math.max(ai.cannon, CORE_FLAK.tell);
    return false;
  }
  const left = aimFortCannon(ship, sim, dt);
  ai.cannon = Math.max(0, ai.cannon - dt);
  return ai.cannon <= 0 && left < ON_AIM;
}

/**
 * Turn a ringfort's cannon for `dt`: the cap on the side of its middle plane where the player's intercept lies, as
 * led from the core's middle (`ai.cap`: 0 the upper, the upper too for one in the plane; by the player's own side with
 * no lead) turns its mount (`pivots[cap]`, see pivots.js) on the player's intercept at CORE_FLAK.speed from its muzzle,
 * or on the player with none to be had, dipping at most its droop below its cap's face (its mount's least pitch; the
 * other cap holds its last). The shell leaves the muzzle, its barrel's length along the aim from the pivot: as if it
 * had left the pivot `head` sooner, at the player as they were then, so the intercept is led from the pivot.
 * `ai.burst` is the shell's life: its flight there, at most CORE_FLAK.reach. Returns the angle the cannon has left to
 * turn toward the nearest aim its limits allow (see reachLeft).
 */
function aimFortCannon(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, t = attackAim(ship, sim, 'flak'), most = CORE_FLAK.reach / CORE_FLAK.speed;
  _rel.copy(t.velocity).sub(f.velocity);
  const near = leadTarget(f.position, t.position, _rel, CORE_FLAK.speed, _aim) ? _aim : t.position;
  ai.cap = _c.copy(near).sub(f.position).dot(upOf(f.quaternion, _up)) >= 0 ? 0 : 1;
  const from = pivotPoint(ship, ai.cap, _c);
  const head = from.distanceTo(gunPoint(ship, ai.cap, _barrel)) / CORE_FLAK.speed;
  const led = leadTarget(from, _ago.copy(t.position).addScaledVector(_rel, -head), _rel, CORE_FLAK.speed, _aim);
  if (!led) _aim.copy(t.position);
  ai.burst = led ? Math.min(most, _aim.distanceTo(from) / CORE_FLAK.speed - head) : most;
  const want = _aim.sub(from).normalize();
  turnPivot(ship, ai.cap, want, dt);
  return reachLeft(ship, ai.cap, want);
}

/** How lit a ringfort's firing cannon's muzzle is: from 0 at CORE_FLAK.tell before its next shell, to 1 as it fires. */
export const cannonGlow = (ship) => Math.min(1, Math.max(0, 1 - ship.ai.cannon / CORE_FLAK.tell));

/**
 * A shockwave emitter's clock (`ai.pulse`; its `pulse` is `{ every, tell }`), run a step: true when it pulses now,
 * its clock then set to `every`. It runs while it `may` pulse; otherwise it holds no lower than `tell`, so its glow
 * comes only before a pulse it will send (the ringfort's sowing rule).
 */
export function pulseClock(ai, pulse, may, dt) {
  if (!may) {
    ai.pulse = Math.max(ai.pulse - dt, pulse.tell);
    return false;
  }
  ai.pulse -= dt;
  if (ai.pulse > 0) return false;
  ai.pulse = pulse.every;
  return true;
}

/**
 * How many bolts a shrapnel spit of `spec` fires (see the world's spew) after its spitter has chewed `chewed` rocks and
 * hulks since its last: its `count`, and its `chew` more for each, up to its `most` more.
 */
export const spewCount = (spec, chewed) => spec.count + Math.min(spec.most, spec.chew * chewed);

/**
 * How far a ship whose spit has a `tell` (a scavenger) is into it: from 0 at its spit clock's `tell` off to 1 as it
 * spits. Its clock runs only while it sees the player in its spit's cone and holds no lower than its tell otherwise
 * (see scavenger), so a tell comes only before a spit it will send. 0 for a spit with no tell, and while it is
 * stunned (it cannot spit).
 */
export function spitTell(ship) {
  const tell = ROLE_STATS[ship.role]?.spew?.tell;
  return tell && !(ship.stun > 0) ? Math.min(1, Math.max(0, 1 - ship.ai.spew / tell)) : 0;
}

/**
 * Crusher jaws' clock (`spec` a role's `jaws`; `ai.slam` the seconds until they are due, `ai.jaws` those left of a
 * tell), run a step, `every` seconds apart (Infinity: never): returns 'jaws' as a tell starts (due, `able` and a
 * player `near`), 'slam' as one ends (wherever the player went), else null. A tell its host stops being `able` to
 * finish (its jaws jammed) is broken off, harmless, and the clock rests `every` again.
 */
export function jawsClock(ai, spec, every, able, near, dt) {
  if (ai.jaws > 0) {
    if (!able) {
      ai.jaws = 0;
      ai.slam = every;
      return null;
    }
    ai.jaws = Math.max(0, ai.jaws - dt);
    if (ai.jaws > 0) return null;
    ai.slam = every;
    return 'slam';
  }
  ai.slam = Math.max(0, ai.slam - dt);
  if (ai.slam > 0 || !able || !near || !Number.isFinite(every)) return null;
  ai.jaws = spec.tell;
  return 'jaws';
}

const LANCE_AHEAD = Math.cos((70 * Math.PI) / 180); // a prism's lance and an ovarch's stream go for a wingman this near dead ahead of them
const JAWS_OPEN = 0.3; // crusher jaws open wide over this much of their tell
/** How open a role's crusher jaws are (0 shut, 1 wide): wide over the first JAWS_OPEN of a tell, held through it. */
export const jawsOpen = (ai, spec) => (ai.jaws > 0 ? Math.min(1, (spec.tell - ai.jaws) / JAWS_OPEN) : 0);

/** How lit an emitter is before its pulse: from 0 at its `tell` off to 1 as it pulses. */
export const pulseGlow = (ai, pulse) => Math.min(1, Math.max(0, 1 - ai.pulse / pulse.tell));
/**
 * How far a ship carrying a `pulse` clock (a shock machine, a pulse drone) is into its tell, by pulseGlow: 0 for any
 * other role, and 0 while it is stunned (its clock stopped, it cannot pulse).
 */
export function emitterTell(ship) {
  const pulse = ROLE_STATS[ship.role]?.pulse;
  return pulse && !(ship.stun > 0) ? pulseGlow(ship.ai, pulse) : 0;
}

/**
 * Whether a ringfort's next shell of mines is due this step, in a phase that sows: its clock runs while fewer than
 * FORT_MINES of its own are live, and holds FORT_TELL off while they are.
 */
function sowDue(ship, sim, phase, dt) {
  const ai = ship.ai;
  if (!Number.isFinite(phase.sow)) return false;
  let mine = 0;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.source === ship.id) mine++; });
  if (mine >= FORT_MINES) {
    ai.timer = Math.max(ai.timer, FORT_TELL);
    return false;
  }
  return (ai.timer -= dt) <= 0;
}

/**
 * A maelstrom holds station: while the player is beyond its phase's range it drifts after them, its nose on them;
 * otherwise it slows to a stop, turning MAELSTROM_TURN a second about its axis, so its arcs come round. Its well and
 * its horizon are the world's (see wells.js, zones.js), its guns its turrets'. It flings its debris (see flingClock).
 */
function maelstrom(ship, sim, dt) {
  const f = ship.flight, params = ROLE_STATS.maelstrom.flight, t = target(sim);
  flingClock(ship, sim, t, dt);
  return t.position.distanceTo(f.position) > phaseOf(ship).range
    ? flyTo(ship, sim, t.position, params, 0.5)
    : { ...HOLD, yaw: MAELSTROM_TURN / params.yawRate, throttle: throttleFor(f, params, 0) };
}

/**
 * A host of debris (`ship.debris`, its hold: see debris.js) reads the player's turn (see readTurn) and counts down to
 * its next fling (`ai.fling`); come due, with a mark (you, or a wingman: see bossquarry.js) within its spec's `reach`, it
 * starts its piece nearest them telling (pickFling), and the next is due its phase's `fling` seconds on (else its spec's `every`). The world flings
 * the piece as its tell ends, at their lead along that turn.
 */
function flingClock(ship, sim, t, dt) {
  const ai = ship.ai, hold = ship.debris;
  readTurn(ai, t, dt);
  if (!hold) return;
  ai.fling = Math.max(0, ai.fling - dt);
  if (ai.fling > 0) return;
  const mark = markFor(ship, sim, 'fling', { seen: visible(sim, ship), may: (f) => f.position.distanceTo(ship.flight.position) <= hold.spec.reach });
  if (!mark || !pickFling(sim.debris, hold, mark.flight.position, mateOf(ship, 'fling'))) return;
  showsTill(ship, 'fling', sim.time + hold.spec.tell);
  ai.fling = restAfter(ship, 'fling', phaseOf(ship).fling ?? hold.spec.every, sim.time);
  spend(ship, 'fling'); // the piece carries its mark (see the world's launchPiece)
}

/**
 * An ovarch hangs off the player: beyond its phase's range it closes, its maw (its nose) on them; inside it, it slows
 * to a stop and turns its maw slowly onto them. Each of its acts runs on its own clock, one act a step (one that comes
 * due with another goes the step after):
 * - `burst`: the ring of acid from its sac (see ovarch.js) every `burst` seconds, the first BURST.first after it
 *   arrives. Over the last BURST.tell before each its sac swells (`act: 'sacTell'` as it starts) and it holds still,
 *   so the gaps its dead glands leave can be read. One tell at a time: its clock waits at the tell while it streams or
 *   its sac swells for a birth; through the burst's tell its birth and a lob not yet lit wait, and its stream until the
 *   wall is gone.
 * - `spray`: in a phase that sprays, an acid stream (see ACID_STREAM) every `spray` seconds, the first ACID_FIRST into
 *   the first such phase (the clock runs on into the next). Over the last ACID_TELL before each its maw is lit and it holds its aim, neither turning nor moving,
 *   and it holds so through the stream (`ai.stream`: the seconds of it left), its maw still lit; the world sets the
 *   stream's line and sweeps it.
 * - `birth`: a needlefin shoal from its sac every `brood` seconds, the first BROOD_FIRST after it arrives. While a
 *   shoal of its own flies, or there is no room for one (`sim.roomForShoal`), its clock runs no lower than SAC_TELL,
 *   so its sac swells only before a shoal it will birth.
 * - `clutch`: in a phase that lobs eggs, a clutch every `clutch` seconds, the first CLUTCH_FIRST into the phase.
 * - `hurl`: an acid lob (see ACID_LOB) every its phase's `lob` seconds, the first ACID_LOB.first after it arrives, led
 *   along the turn it reads the player flying (`ai.turn`, read as a leviathan reads it: see readTurn). Its clock runs
 *   no lower than ACID_LOB.tell unless it sees them within ACID_LOB.reach of its maw and its maw is free (not lit for
 *   a stream, nor streaming), so its maw lights only before a lob it will hurl.
 */
function ovarch(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, params = ROLE_STATS.ovarch.flight, phase = phaseOf(ship), t = target(sim);
  const sprays = Number.isFinite(phase.spray), clutches = Number.isFinite(phase.clutch);
  const own = sim.enemies.some((e) => e.alive && e.role === 'needlefin' && e.parent === ship.id);
  if (sprays) ai.spray -= dt;
  ai.brood = own || !sim.roomForShoal() ? Math.max(ai.brood - dt, SAC_TELL) : ai.brood - dt;
  if (clutches) ai.clutch -= dt;
  readTurn(ai, t, dt);
  ai.stream = Math.max(0, ai.stream - dt);
  if (ai.burst < BURST.tell) ai.brood = Math.max(ai.brood, SAC_TELL); // a tell under way is not cut short
  if (ai.burst < BURST.tell || ai.wave !== null) ai.spray = Math.max(ai.spray, ACID_TELL);
  const spraying = ai.stream > 0 || (sprays && ai.spray < ACID_TELL);
  const seen = visible(sim, ship), maw = gunPoint(ship, 0, _mawAt), before = (at) => _b.copy(at.position).sub(maw).normalize().dot(forwardOf(f.quaternion, _nose)) >= LANCE_AHEAD;
  const within = (at) => at.position.distanceTo(maw) <= ACID_STREAM.reach;
  if (sprays && ai.stream <= 0) markFor(ship, sim, 'spray', { seen, may: within, mayMate: (at) => within(at) && before(at), held: ai.spray < ACID_TELL }); // with nobody in reach it sprays your way
  ai.burst = spraying || ai.brood < SAC_TELL ? Math.max(ai.burst - dt, BURST.tell) : ai.burst - dt;
  const held = ai.burst < BURST.tell && ai.lob >= ACID_LOB.tell; // no lob's tell begins inside the burst's; one lit goes on
  if (spraying) spend(ship, 'lob'); // a lob lit as it starts to spray is dropped
  const lobs = !spraying && !held && markFor(ship, sim, 'lob', { seen, may: (at) => maw.distanceTo(at.position) <= ACID_LOB.reach, held: ai.lob < ACID_LOB.tell });
  ai.lob = lobs ? ai.lob - dt : Math.max(ai.lob - dt, ACID_LOB.tell);
  const c = spraying || ai.burst < BURST.tell ? { ...HOLD, throttle: throttleFor(f, params, 0) } : hangOff(ship, sim, phase.range, params);
  if (ai.burst <= 0) {
    ai.burst = phase.burst;
    ai.swelling = false;
    return { ...c, act: 'sacBurst' };
  }
  if (ai.burst < BURST.tell && !ai.swelling) {
    ai.swelling = true;
    return { ...c, act: 'sacTell' };
  }
  if (sprays && ai.spray <= 0) {
    ai.spray = restAfter(ship, 'spray', phase.spray, sim.time, ACID_TELL); // the world lays its line at its mark, and spends it
    ai.stream = ACID_STREAM.time;
    return { ...c, act: 'spray' };
  }
  if (ai.brood <= 0) {
    ai.brood = phase.brood;
    return { ...c, act: 'birth' };
  }
  if (clutches && ai.clutch <= 0) {
    ai.clutch = phase.clutch;
    return { ...c, act: 'clutch' };
  }
  if (ai.lob > 0) return c;
  ai.lob = restAfter(ship, 'lob', phase.lob, sim.time, ACID_LOB.tell);
  return { ...c, act: 'hurl' };
}

/**
 * The Ironmaw closes to its phase's range, its front (its nose) on the player, and inside it slows and turns its
 * front onto them. Its acts, one a step:
 * - its railgun (see charge.js, by RAIL and its phase's `rail` rest), fed by its capacitor banks: while it sees the
 *   player within RAIL.reach its rest runs; then it charges (`act: 'railCharge'`), its standing banks lighting in
 *   their order, its mount turning after where the player will be RAIL.lock on; with the last lit it locks
 *   (`act: 'railLock'`), its aim (`ai.aim`) fixed on that point along the turn it reads them flying (curveAhead,
 *   readTurn); then it fires along its barrel (`act: 'rail'`). With no bank standing it never charges.
 * - its jaws (`jaws`, then `slam`): in a phase with a `slam` clock, while its jaws' gear isn't jammed (jammed), a tell
 *   (see jawsClock) at a player within its jaws' reach and cone off its maw (inFront), then the slam. A step the rail
 *   acts its jaws' clock waits, so nothing it tells is lost.
 * - `spew`: a shrapnel spit every its phase's `spew` seconds of seeing the player within its spit's reach and cone.
 * - `detach`: every its phase's `launch` seconds, the first LAUNCH_FIRST after it arrives, while fewer than its
 *   `machines` of its own fly free and one rides a socket, it launches the oldest that rides (see the world's
 *   launchPart); a launch due without room waits for it.
 *
 * It never stands: it trudges on a level arc round you, easing out to its range or in to it, and every `haul.every`
 * seconds (and as a phase seals it) it hauls in at you (`act: 'haul'` as its engines roar), stopping `haul.short`
 * inside its range. Its nose stays on you all the while.
 */
function ironmaw(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, params = ROLE_STATS.ironmaw.flight, phase = phaseOf(ship), t = target(sim);
  readTurn(ai, t, dt);
  _a.copy(t.position).sub(f.position);
  const d = _a.length();
  _a.normalize();
  const { haul, trudge } = ROLE_STATS.ironmaw, sealed = ship.dmg.staying?.seal > 0, stop = phase.range - haul.short;
  ai.haul -= dt;
  let roars = false;
  if (ai.hauling <= 0 && d > stop && (ai.haul <= 0 || (sealed && !ai.sealed))) {
    ai.hauling = haul.time;
    ai.haul = haul.every;
    roars = true;
  }
  ai.sealed = sealed;
  if (ai.hauling > 0) {
    ai.hauling -= dt;
    _way.copy(_a).multiplyScalar(Math.min(haul.speed, Math.sqrt(2 * params.accel * Math.max(0, d - stop))));
  } else {
    sideways(_way, _a).multiplyScalar(trudge).addScaledVector(_a, Math.max(-trudge / 2, Math.min(trudge, (d - phase.range) * 0.1)));
    _way.setLength(trudge);
  }
  const c = { ...steer(ship, sim, _a, 0), ...slide(ship, sim, _way, params) };
  let banks = 0, standing = 0, flying = 0, riding = 0;
  for (const p of ship.parts) {
    if (p.role === 'capacitor') {
      banks++;
      if (p.alive) standing++;
    } else if (p.alive && p.mount.detach) {
      if (p.mount.free) flying++;
      else riding++;
    }
  }
  const seen = visible(sim, ship);
  const may = markFor(ship, sim, 'rail', { seen, may: (at) => at.position.distanceTo(f.position) <= RAIL.reach, held: ai.charge.mode !== 'idle' }) !== null;
  const r = attackAim(ship, sim, 'rail'), bend = attackTurn(ship, sim, 'rail');
  const spews = markFor(ship, sim, 'spew', { seen, may: (at) => inFront(ship, at.position, ROLE_STATS.ironmaw.spew), held: ai.spew < ROLE_STATS.ironmaw.spew.tell }) !== null;
  if (!spews) ai.spew = Math.max(ai.spew, ROLE_STATS.ironmaw.spew.tell); // its spit's clock holds, no lower than its tell (see spitTell)
  if (roars) return { ...c, act: 'haul' }; // the roar is heard: its other acts wait a step
  const act = stepCharge(ai.charge, ai.charge.mode === 'idle' && !may ? 0 : standing, banks, RAIL, phase.rail, dt);
  const from = pivotPoint(ship, 0, _c);
  if (act === 'fire') ai.charge.timer = restAfter(ship, 'rail', ai.charge.timer, sim.time); // the world fires it, and spends its mark
  if (act === 'lock') ai.aim.copy(curveAhead(r.position, r.velocity, bend, RAIL.lock, _aim)).sub(from).normalize();
  if (ai.charge.mode === 'lock') turnPivot(ship, 0, ai.aim, dt);
  else turnPivot(ship, 0, (ai.charge.mode === 'charge' ? curveAhead(r.position, r.velocity, bend, RAIL.lock, _aim) : _aim.copy(r.position)).sub(from).normalize(), dt);
  ai.launch = Math.max(0, ai.launch - dt);
  if (act) return { ...c, act: act === 'charge' ? 'railCharge' : act === 'lock' ? 'railLock' : 'rail' };
  const stats = ROLE_STATS.ironmaw;
  const jaws = jawsClock(ai, stats.jaws, phase.slam, !jammed(ship, 'slam'), seen && inFront(ship, t.position, stats.jaws), dt);
  if (jaws) return { ...c, act: jaws };
  const before = ai.spew;
  if (spews) ai.spew -= dt;
  if (spews && before >= stats.spew.tell && ai.spew < stats.spew.tell) return { ...c, act: 'spewGather' }; // its tell starts
  if (spews && ai.spew <= 0) {
    ai.spew = restAfter(ship, 'spew', phase.spew, sim.time, stats.spew.tell);
    return { ...c, act: 'spew' };
  }
  if (ai.launch > 0 || flying >= phase.machines || riding === 0) return c;
  ai.launch = phase.launch;
  return { ...c, act: 'detach' };
}

/** The level way round the player, who lies `to` of a ship (into `out`, of length 1). */
function sideways(out, to) {
  out.set(to.z, 0, -to.x);
  if (out.lengthSq() < 1e-6) out.set(1, 0, 0); // straight over or under them
  return out.normalize();
}

const ARENA_KEEP = 120; // a great ship that slides keeps this far inside the arena's edge
const BODY_KEEP = 40;   // …and its hull this far outside a body's reach (its `harm`)

/**
 * `want`, a velocity for `ship`, with its way in to body `o` held to what it can still stop from at `accel` before its
 * hull comes within BODY_KEEP of the body's reach; inside that, turned outward.
 */
function keepOff(ship, o, want, accel) {
  _b.copy(ship.flight.position).sub(o.pos);
  const d = _b.length(), room = d - o.harm - ship.radius - BODY_KEEP;
  _b.divideScalar(d || 1);
  const inward = -want.dot(_b), allowed = room > 0 ? Math.sqrt(2 * accel * room * GLIDE_BRAKE) : -accel;
  if (inward > allowed) want.addScaledVector(_b, inward - allowed);
}

/**
 * The controls that slide `ship` at `want` (into its `ai.drift`; see flight.js), held off the big bodies
 * and back from the arena's edge, its engines lit as far as that speed is of its `params`' top.
 */
function slide(ship, sim, want, params) {
  const at = ship.flight.position, speed = want.length(), v = ship.ai.drift.copy(want);
  for (const b of sim.bodies) keepOff(ship, b, v, params.accel);
  if (at.length() > sim.plan.arena - ARENA_KEEP - ship.radius) v.addScaledVector(_nose.copy(at).normalize(), -Math.max(speed, 1));
  return { drift: v, throttle: throttleFor(ship.flight, params, v.length()), boost: false, fire: false };
}

/** Whether `pos` is within `spec`'s `reach` of `ship`'s maw (mawOf) and within its `cone` off its nose. */
function inFront(ship, pos, spec) {
  _off.copy(pos).sub(mawOf(ship, _maw));
  const d = _off.length();
  return d <= spec.reach && _off.dot(forwardOf(ship.flight.quaternion, _nose)) >= d * Math.cos(spec.cone);
}

/**
 * A saw ring, riding its host: in its host's phase with a `blade` clock, it throws its role's blade (`act: 'throw'`)
 * every that many seconds of seeing the player within the blade's range (the first BLADE_FIRST in). Otherwise it holds.
 */
function saw(ship, sim, dt) {
  const host = ship.mount?.host, every = host ? phaseOf(host).blade : undefined, blade = ROLE_STATS.saw.blade;
  if (!Number.isFinite(every) || !markFor(ship, sim, 'blade', { seen: visible(sim, ship), may: (at) => ship.flight.position.distanceTo(at.position) <= blade.range })) return HOLD;
  ship.ai.blade -= dt;
  if (ship.ai.blade > 0) return HOLD;
  ship.ai.blade = restAfter(ship, 'blade', every, sim.time); // the world throws it at its mark, and spends it
  return { ...HOLD, act: 'throw' };
}

/**
 * An Ironmaw's shock machine pulses its role's `wave` on its `pulse` clock (see pulseClock) whenever it sees the
 * player within the wave's reach: riding its socket, so its host's hull guards itself, or flown free, standing
 * PULSER_STAND off the player on its own side of them.
 */
function pulser(ship, sim, dt) {
  const stats = ROLE_STATS.pulser, t = target(sim), f = ship.flight;
  _a.copy(f.position).sub(t.position);
  const d = _a.length();
  if (d < 1e-6) _a.set(0, 0, 1);
  const c = ship.mount.free ? flyTo(ship, sim, _b.copy(t.position).addScaledVector(_a.normalize(), PULSER_STAND), stats.flight) : HOLD;
  return pulseClock(ship.ai, stats.pulse, visible(sim, ship) && d <= stats.wave.max, dt) ? { ...c, act: 'pulse' } : c;
}

/**
 * A ship a pulse drone may escort: a free flier of its side, shown, not another pulse drone, and no faster than the
 * drone flies (a dart, a strafer or a shield drone would leave it behind, out of its wave's reach).
 */
const escortable = (e, ship) => e !== ship && e.alive && !e.hidden && !e.mount && !e.grounded && e.role !== 'pulsedrone' && !ROLE_STATS[e.role].moored
  && flightOf(e).maxSpeed <= ROLE_STATS[ship.role].flight.maxSpeed;

/** A missile not of the enemies' side (the player's or a wingman's) within `reach` of `pos`. */
function missileNear(sim, pos, reach) {
  let near = false;
  sim.ordnance.forEachActive((o) => {
    if (!near && o.kind === 'missile' && o.owner !== 'enemy' && o.pos.distanceTo(pos) <= reach) near = true;
  });
  return near;
}

/**
 * A pulse drone keeps a ward (held while it lives, stays escortable and within ESCORT_RANGE; else the nearest
 * escortable ship within it) and holds station SCREEN_AHEAD past its hull toward the player and SCREEN_SIDE aside, on
 * the side it is on; with none, it stands DRONE_STAND off the player. It pulses its role's `wave` on its `pulse` clock
 * (see pulseClock) while it sees the player within the wave's reach, or a missile of theirs within PULSE_SENSE.
 */
function pulsedrone(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, t = target(sim), stats = ROLE_STATS.pulsedrone;
  const keeps = (e) => escortable(e, ship) && e.flight.position.distanceTo(f.position) <= ESCORT_RANGE;
  if (!ai.ward || !keeps(ai.ward)) {
    ai.ward = null;
    let nearest = ESCORT_RANGE;
    for (const e of sim.enemies) {
      if (!keeps(e)) continue;
      const d = e.flight.position.distanceTo(f.position);
      if (d <= nearest) [ai.ward, nearest] = [e, d];
    }
  }
  let c;
  if (ai.ward) {
    const w = ai.ward.flight;
    _a.copy(t.position).sub(w.position);
    if (_a.lengthSq() < 1e-6) _a.set(0, 0, 1);
    _a.normalize();
    _b.copy(f.position).sub(w.position);
    _b.addScaledVector(_a, -_b.dot(_a)); // its side of the line
    if (_b.lengthSq() < 1e-6) _b.crossVectors(_a, Math.abs(_a.y) < 0.9 ? _c.set(0, 1, 0) : _c.set(1, 0, 0));
    _way.copy(w.position).addScaledVector(_a, ai.ward.radius + SCREEN_AHEAD).addScaledVector(_b.normalize(), SCREEN_SIDE);
    c = closeOn(ship, sim, _way, w.velocity, stats.flight, 1.5);
  } else {
    _a.copy(f.position).sub(t.position);
    if (_a.lengthSq() < 1e-6) _a.set(0, 0, 1);
    c = flyTo(ship, sim, _way.copy(t.position).addScaledVector(_a.normalize(), DRONE_STAND), stats.flight);
  }
  const may = (visible(sim, ship) && f.position.distanceTo(t.position) <= stats.wave.max) || missileNear(sim, f.position, PULSE_SENSE);
  return pulseClock(ai, stats.pulse, may, dt) ? { ...c, act: 'pulse' } : c;
}

/** A buzzsaw swings out to circle again: from BUZZ_ORBIT, closing anew. */
function swingOut(ai) {
  ai.mode = 'circle';
  ai.orbit = BUZZ_ORBIT;
  ai.closing = false;
}

/**
 * Where flight `f` points its nose to bring its course (its velocity) onto `dir`: as far past `dir` as its course is
 * short of it, so a ship sliding round on its momentum swings onto its line instead of slipping past (into _course).
 */
function onCourse(f, dir) {
  const speed = f.velocity.length();
  if (speed < 1) return dir;
  return _course.copy(dir).multiplyScalar(2 * speed).sub(f.velocity).normalize();
}

/** Whether a buzzsaw is coming for the player with its saw (revving, dashing or grinding), not stunned: its tell. */
export const sawRevs = (ship) => ship.role === 'buzzsaw' && ship.ai.mode !== 'circle' && !(ship.stun > 0);

/**
 * A buzzsaw circles in (`circle`): round the player BUZZ_ORBIT out, its circle closing BUZZ_CLOSE a second from when it
 * first comes onto it (or inside it), whether it keeps up with them or not, down to BUZZ_FLOOR, where it turns in on
 * them. Seeing them with its course within BUZZ_CONE of where they will be, it revs for BUZZ_TELL (`rev`, `act: 'rev'`
 * as it starts: its tell), easing off, its course held there, then dashes at its full boost (`dash`), holding its line
 * within BUZZ_COMMIT of them so it goes through. It steers its course, not its nose (see onCourse), so it comes out of
 * its circle onto them, not sliding past. Its saw meeting them as it revs or dashes, it bites (`act: 'bite'`: its dash
 * spent, it takes their velocity) and grinds (`grind`): its nose held on them at their speed, for at most BUZZ_GRIND,
 * while they are within BUZZ_HOLD (a boosting ship breaks away; its shoves may throw a cruising one off early). A dash
 * that misses ends BUZZ_PAST past them, or after BUZZ_DASH. Then it swings out to circle again.
 */
function buzzsaw(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, t = target(sim), params = ROLE_STATS.buzzsaw.flight, seen = visible(sim, ship);
  const d = f.position.distanceTo(t.position), nose = forwardOf(f.quaternion, _fwd);
  const ahead = () => _aim.copy(leadTarget(f.position, t.position, t.velocity, params.boostSpeed, _aim) ?? t.position).sub(f.position).normalize();
  // at its full boost, its throttle set for their speed so it is ready to hold on as it bites
  const dash = (dir) => ({ ...steer(ship, sim, onCourse(f, dir), 0.5), throttle: throttleFor(f, params, t.velocity.length()), boost: true, fire: false });
  const grind = () => { // its nose on them, at their speed, easing in or off to keep its saw on them
    const gap = d - ship.parts[0].flight.position.distanceTo(f.position);
    const speed = t.velocity.length() + Math.max(-BUZZ_EASE, Math.min(BUZZ_EASE, gap * BUZZ_EASE_GAIN));
    return { ...steer(ship, sim, _aim.copy(t.position).sub(f.position).normalize(), 0.5), throttle: throttleFor(f, params, speed), boost: false, fire: false };
  };
  if (ai.mode === 'grind') {
    ai.timer -= dt;
    if (seen && ai.timer > 0 && d <= BUZZ_HOLD) return grind();
    swingOut(ai);
  } else if (ai.mode !== 'circle' && ship.parts.some((p) => p.alive && p.touched >= ai.since)) { // revving or dashing, its saw met them: it bites (see the world's ACTS)
    ai.mode = 'grind';
    ai.timer = BUZZ_GRIND;
    return { ...grind(), act: 'bite' };
  } else if (ai.mode === 'dash') {
    ai.timer -= dt;
    const before = _a.copy(t.position).sub(f.position).dot(nose) > 0;
    if (ai.timer > 0 && (before || d < BUZZ_PAST)) return dash(before && seen && d > BUZZ_COMMIT ? ahead() : nose);
    swingOut(ai);
  } else if (ai.mode === 'rev') {
    ai.timer -= dt;
    if (!seen) swingOut(ai);
    else if (ai.timer > 0) return { ...steer(ship, sim, onCourse(f, ahead()), 0.5), throttle: throttleFor(f, params, params.minSpeed), boost: false, fire: false };
    else {
      ai.mode = 'dash';
      ai.timer = BUZZ_DASH;
      return dash(ahead());
    }
  }
  _a.copy(f.position).sub(t.position); // out from them
  if (_a.lengthSq() < 1e-6) _a.set(0, 0, 1);
  _a.normalize();
  if (d < ai.orbit + BUZZ_ON) ai.closing = true; // on its circle (or in it): from now its circle closes, held on or not
  if (ai.closing) ai.orbit = Math.max(BUZZ_FLOOR, ai.orbit - BUZZ_CLOSE * dt);
  if (ai.orbit <= BUZZ_FLOOR && seen) {
    const dir = ahead(), c = { ...steer(ship, sim, onCourse(f, dir), 1.5), throttle: throttleFor(f, params, params.maxSpeed), boost: false, fire: false };
    if (f.velocity.angleTo(dir) >= BUZZ_CONE) return c;
    ai.mode = 'rev';
    ai.timer = BUZZ_TELL;
    ai.since = sim.time; // its saw meeting them from here on is a bite
    return { ...c, act: 'rev' }; // its tell (see the world's ACTS)
  }
  _b.copy(f.velocity).addScaledVector(_a, -f.velocity.dot(_a)); // round the way it is going
  if (_b.lengthSq() < 1e-6) _b.crossVectors(_a, Math.abs(_a.y) < 0.9 ? _c.set(0, 1, 0) : _c.set(1, 0, 0));
  _b.normalize();
  _way.copy(t.position).addScaledVector(_a, ai.orbit * Math.cos(BUZZ_LEAD)).addScaledVector(_b, ai.orbit * Math.sin(BUZZ_LEAD));
  return closeOn(ship, sim, _way, t.velocity, params, 1.5);
}

/**
 * What a scavenger hunts: the nearest live drop (while its hoard has room under its intake's `hold`) or wreck hulk no
 * bigger than its intake's `most`, within SCAVENGE_RANGE of it; null with none. Draws nothing.
 */
function preyOf(ship, sim) {
  const { most, hold } = ROLE_STATS[ship.role].well, pos = ship.flight.position;
  let prey = null, best = SCAVENGE_RANGE;
  const nearer = (o) => {
    const d = o.pos.distanceTo(pos);
    if (d <= best) [prey, best] = [o, d];
  };
  if (ship.ai.hoard.length < hold) for (const p of sim.pickups) if (p.alive) nearer(p);
  for (const h of sim.wreckHulks) if (h.alive && h.radius <= most) nearer(h);
  return prey;
}

/**
 * A scavenger flies for its prey (preyOf) nose first, slowing as it nears, and hangs over it until its intake has it
 * (see the world's stepIntakes); with none, it hangs SCAVENGER_STAND off the player, its nose on them. It spits its
 * role's spew (`act: 'spew'`) every SCAVENGER_SPEW of seeing the player within the spit's reach and cone off its maw;
 * out of them, its clock holds no lower than its spit's `tell`, so a spit always comes a whole tell after it shows.
 */
function scavenger(ship, sim, dt) {
  const ai = ship.ai, stats = ROLE_STATS.scavenger, prey = preyOf(ship, sim);
  const c = prey ? closeOn(ship, sim, prey.pos, prey.vel, stats.flight, 0.5) : hangOff(ship, sim, SCAVENGER_STAND, stats.flight);
  if (!visible(sim, ship) || !inFront(ship, target(sim).position, stats.spew)) {
    ai.spew = Math.max(ai.spew, stats.spew.tell); // its clock holds, no lower than its tell (see spitTell)
    return c;
  }
  ai.spew -= dt;
  if (ai.spew > 0) return c;
  ai.spew = SCAVENGER_SPEW;
  return { ...c, act: 'spew' };
}

/**
 * A boss that hangs off the player `range` away (an ovarch, a scavenger), flying on `params`: beyond it, it closes, its
 * nose on them; inside it, it slows to a stop and turns its nose onto them at its turn rates.
 */
function hangOff(ship, sim, range, params) {
  const f = ship.flight, t = target(sim);
  _a.copy(t.position).sub(f.position);
  const d = _a.length();
  _a.normalize();
  return d > range
    ? flyTo(ship, sim, _b.copy(t.position).addScaledVector(_a, -range), params, 0.5)
    : { ...steer(ship, sim, _a, 0), throttle: throttleFor(f, params, 0), boost: false, fire: false };
}

/**
 * A prism keeps off the player at its phase's range, its face (its nose) to them, and fires its lance (see lance).
 * After each lance, and as a phase seals it, it glides in silence round you (its role's `glide`), one way then the
 * other, to a place marked as it starts, and settles before it charges again (after one at a wingman it stays, its next
 * at once: see bossquarry.js). Else it closes when you are past its
 * range and its lance is far enough off to stop again first; it holds still while its lance charges and sweeps.
 */
function prism(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, phase = phaseOf(ship), t = target(sim), { glide, flight } = ROLE_STATS.prism;
  _a.copy(t.position).sub(f.position);
  const d = _a.length();
  _a.normalize();
  const sweeping = ai.beam.mode === 'sweep' && !mateOf(ship, 'lance'), charged = lance(ship, sim, dt, phase), sealed = ship.dmg.staying?.seal > 0;
  if (ai.beam.mode === 'idle' && (sweeping || (sealed && !ai.sealed))) {
    // Round about the upright through you, squared to the line to it, so it slides as far from over or under you.
    _way.copy(_a).negate();
    _side.copy(UP).addScaledVector(_way, -_way.y);
    if (_side.lengthSq() < 1e-6) _side.set(1, 0, 0).addScaledVector(_way, -_way.x);
    const far = sweeping ? ai.beam.timer / phase.cooldown : 1; // a rest cut short (see bossquarry.js restAfter) is a glide cut short
    ai.spot.copy(_way).applyAxisAngle(_side.normalize(), ai.turn * glide.round * far).multiplyScalar(phase.range).add(t.position);
    ai.turn = -ai.turn;
    ai.glide = glide.most;
  }
  ai.sealed = sealed;
  _way.set(0, 0, 0);
  if (ai.glide > 0) {
    ai.glide -= dt;
    _way.copy(ai.spot).sub(f.position);
    const left = _way.length();
    if (left < 8) ai.glide = 0;
    _way.setLength(Math.min(glide.speed, Math.sqrt(2 * flight.accel * left * GLIDE_BRAKE)));
    ai.beam.timer = Math.max(ai.beam.timer, glide.settle + dt); // it settles before the next charge
  } else if (ai.beam.mode === 'idle' && ai.beam.timer > glide.settle + glide.speed / flight.accel && d > phase.range) _way.copy(_a).multiplyScalar(Math.min(glide.speed, Math.sqrt(2 * flight.accel * (d - phase.range) * GLIDE_BRAKE)));
  const c = { ...steer(ship, sim, _a, 0), ...slide(ship, sim, _way, flight) };
  return charged ? { ...c, act: 'charge' } : c;
}

/**
 * A prism's shard circles the player SHARD_CIRCLE off, round its own axis, and fires its own lance in SHARD_LANCE's
 * pattern (see lance). Its boss's shards fusing (see the world's stepSplit), it flies for their mean (where the world
 * holds its boss), boosting until it is near, and fires nothing.
 */
function shard(ship, sim, dt) {
  const host = ship.mount.host;
  if (host.split?.fusing) {
    const far = ship.flight.position.distanceTo(host.flight.position) > 2 * ship.radius;
    return { ...closeOn(ship, sim, host.flight.position, host.flight.velocity, ROLE_STATS.shard.flight, 0), boost: far };
  }
  const c = circle(ship, sim, 0, SHARD_CIRCLE);
  return lance(ship, sim, dt, SHARD_LANCE) ? { ...c, act: 'charge' } : c;
}

/**
 * A flak gun turns its mount after the player above it, and fires once its barrel is on them; a spitter on your side
 * after the ship landingforce.js has it on, and holds with none.
 */
function flak(ship, sim, dt) {
  const q = sideQuarry(ship, sim);
  if (!q && ship.friendly) return HOLD;
  const t = q?.flight ?? target(sim);
  return sights(ship, sim, ship.up, FLAK_RANGE, FLAK_CONE, t) && track(ship, sim, dt, t) < ON_AIM ? FIRE : HOLD;
}

/**
 * Whether a gun on `ship` sees the player (or `t`, what it flies at) within `range`, their direction from it more
 * than `minDot` along `up` (the cosine of the widest angle from up it fires at).
 */
function sights(ship, sim, up, range, minDot, t = target(sim)) {
  _rel.copy(t.position).sub(ship.flight.position);
  const d = _rel.length();
  return d <= range && _rel.dot(up) > minDot * d && visible(sim, ship); // the sight line first: a capital's turrets have dozens
}

const _left = []; // track's angle left on each mount, this step

/**
 * Turn each of `ship`'s mounts (see pivots.js) for `dt` toward the lead on `t` (the player, by default) from the
 * mount's centre (or on `t` itself, with no lead to be had): from its yaw axis, so a player straight over it holds its
 * yaw, and its guns side by side share one aim. The guns take turns, but a gun whose mount is not on its aim gives its
 * turn up to the next one in turn that is: so a mount that cannot bear (a gunboat's deck domes, at a player under its
 * hull) never holds back one that can. Returns the angle left between the barrel of its next gun's mount and that
 * mount's aim (Infinity if that gun is on none).
 */
function track(ship, sim, dt, t = target(sim)) {
  _rel.copy(t.velocity).sub(ship.flight.velocity);
  for (let k = 0; k < ship.pivots.length; k++) {
    const from = pivotPoint(ship, k, _c);
    if (!leadTarget(from, t.position, _rel, boltSpeed(ship, sim), _aim)) _aim.copy(t.position);
    _left[k] = turnPivot(ship, k, _aim.sub(from).normalize(), dt);
  }
  const n = ship.plan.guns.length, on = (g) => pivotOf(ship.plan, g % n);
  for (let i = 0; i < n; i++) {
    const k = on(ship.gunIndex + i);
    if (k >= 0 && _left[k] < ON_AIM) {
      ship.gunIndex += i;
      return _left[k];
    }
  }
  const k = on(ship.gunIndex);
  return k >= 0 ? _left[k] : Infinity;
}

/**
 * A hangar bay launches fighters every launch gap of its carrier's phase, and as each new phase begins, while fewer than
 * CARRIER_FIGHTERS of them fly: always on the straight, never in its carrier's turn (see course.js).
 */
function hangar(ship, sim, dt) {
  const ai = ship.ai, host = ship.mount.host;
  ai.timer = ai.phase === host.phase ? ai.timer - dt : 0;
  ai.phase = host.phase;
  if (ai.timer > 0 || !host.ai.course.run || !sim.player.alive) return HOLD;
  if (host.fighters >= CARRIER_FIGHTERS) {
    ai.timer = SCRAMBLE_RETRY;
    return HOLD;
  }
  ai.timer = phaseOf(host).launch;
  return SCRAMBLE;
}

/**
 * A hive sends a spore every HIVE_GAP at a player within HIVE_REACH, while fewer than HIVE_SPORES of its own fly; its
 * timer runs only while it could send one, so it is never left about to (the view swells it as the timer ends). A nest
 * on your side hatches by landingforce.js.
 */
function hive(ship, sim, dt) {
  const ai = ship.ai;
  if (ship.friendly) return HOLD;
  if (!visible(sim, ship) || target(sim).position.distanceTo(ship.flight.position) > HIVE_REACH) return HOLD;
  let mine = 0;
  for (const e of sim.enemies) if (e.alive && e.parent === ship.id) mine++;
  if (mine >= HIVE_SPORES) return HOLD;
  ai.timer -= dt;
  if (ai.timer > 0) return HOLD;
  ai.timer = HIVE_GAP;
  return { ...HOLD, act: 'brood' };
}

/** Straight at what it flies at (see quarry: its prey, for a creature that hunts; else the player), flat out. */
function seek(ship, sim, avoidWeight) {
  _desired.copy(quarry(ship, sim).position).sub(ship.flight.position);
  if (_desired.lengthSq() < 1e-12) forwardOf(ship.flight.quaternion, _desired);
  return { ...steer(ship, sim, _desired.normalize(), avoidWeight), throttle: 1, boost: false, fire: false };
}

/**
 * A leech flies straight at its prey (see quarry); the world latches it on contact and pins it while it rides (see
 * latch.js). With LEECH_MAX leeches already latched on its prey it waits LEECH_WAIT off. A rider flies so too (its
 * prey is one it may take, see rideable: so never one another rider holds).
 */
function leech(ship, sim) {
  if (ship.latch) return HOLD;
  const prey = preyShip(ship, sim);
  if (!prey || ship.role !== 'leech' || ridersOn(sim.enemies, prey, 'leech').length < LEECH_MAX) return seek(ship, sim, 0.5);
  const t = quarry(ship, sim);
  _a.copy(ship.flight.position).sub(t.position);
  if (_a.lengthSq() < 1e-12) _a.set(0, 1, 0);
  return flyTo(ship, sim, _b.copy(t.position).addScaledVector(_a.normalize(), LEECH_WAIT), ROLE_STATS.leech.flight);
}

/**
 * A jelly drifts toward a point JELLY_STAND from its prey (see quarry) and, within JELLY_REACH, pulses every JELLY_PULSE.
 * Out of reach its next pulse waits ready (the timer stops at zero).
 */
function jelly(ship, sim, dt) {
  const ai = ship.ai, t = quarry(ship, sim);
  ai.timer = Math.max(0, ai.timer - dt);
  _a.copy(ship.flight.position).sub(t.position);
  const d = _a.length();
  if (d < 1e-6) _a.set(0, 0, 1);
  const move = flyTo(ship, sim, _b.copy(t.position).addScaledVector(_a.normalize(), JELLY_STAND), ROLE_STATS.jelly.flight);
  if (ai.timer > 0 || !visible(sim, ship) || d > JELLY_REACH) return move;
  ai.timer = JELLY_PULSE;
  return { ...move, act: 'pulse' };
}

/**
 * A mimic: dormant, it holds still (the world wakes it). Awake, it circles MIMIC_CIRCLE from its prey (see quarry) and
 * every MIMIC_GAP lunges at it for up to LUNGE_TIME (the world ends a lunge that bites).
 */
function mimic(ship, sim, dt) {
  const ai = ship.ai;
  if (ai.mode === 'dormant') return HOLD;
  ai.timer -= dt;
  if (ai.mode === 'lunge') {
    if (ai.timer > 0 && visible(sim, ship)) return lunge(ship, sim);
    ai.mode = 'circle';
    ai.timer = MIMIC_GAP;
  }
  if (ai.timer <= 0 && visible(sim, ship)) {
    ai.mode = 'lunge';
    ai.timer = LUNGE_TIME;
    return lunge(ship, sim);
  }
  const t = quarry(ship, sim);
  _a.copy(ship.flight.position).sub(t.position);
  if (_a.lengthSq() < 1e-12) _a.set(0, 0, 1);
  _a.normalize();
  _b.crossVectors(ai.axis, _a);
  if (_b.lengthSq() < 1e-6) _b.crossVectors(_c.set(0, 1, 0), _a);
  _a.addScaledVector(_b.normalize(), 0.6).normalize(); // a little way round the circle, so it keeps moving
  return flyTo(ship, sim, _b.copy(t.position).addScaledVector(_a, MIMIC_CIRCLE), ROLE_STATS.mimic.flight);
}

/**
 * A mimic's lunge: it turns to face its prey and coils, slowing below COIL_SPEED so its drift is gone, then
 * springs at them, boosting while its nose stays within LUNGE_CONE of them.
 */
function lunge(ship, sim) {
  const f = ship.flight, go = seek(ship, sim, 0.3);
  const onThem = forwardOf(f.quaternion, _fwd).angleTo(_desired) < LUNGE_CONE;
  go.boost = onThem && (f.boosting || f.velocity.length() < COIL_SPEED);
  if (!go.boost) go.throttle = -1;
  return go;
}

/**
 * A missile battery turns its launcher after a player within BATTERY_RANGE (straight at them: its missiles home) and
 * fires a salvo (`act: 'launch'`, one missile from each of its rails) every SALVO_GAP, a due one waiting, lit, until
 * its rails are within SALVO_AIM of as near the player as they can turn. Its timer runs only while it could fire, and
 * while it cannot it is held back to a full SALVO_TELL, so its rails' glow (see the view) always means a salvo is
 * coming, and every salvo has its whole tell.
 */
function battery(ship, sim, dt) {
  const ai = ship.ai;
  if (!visible(sim, ship) || target(sim).position.distanceTo(ship.flight.position) > BATTERY_RANGE) {
    ai.timer = Math.max(ai.timer, SALVO_TELL);
    return HOLD;
  }
  const want = _aim.copy(target(sim).position).sub(pivotPoint(ship, 0, _c)).normalize();
  turnPivot(ship, 0, want, dt);
  ai.timer = Math.max(0, ai.timer - dt);
  if (ai.timer > 0 || reachLeft(ship, 0, want) >= SALVO_AIM) return HOLD;
  ai.timer = sim.rng.range(...SALVO_GAP);
  return { ...HOLD, act: 'launch' };
}

/**
 * A mine mortar lobs a mine (`act: 'lob'`) every MORTAR_GAP at a player within MORTAR_REACH, while fewer than
 * MORTAR_MINES of its own are live; with that many its next lob waits ready. Its `flash` (set by the world as a mine
 * leaves it) dies away over MORTAR_FLASH. Its tube lays itself round after the player in reach; when it lobs and where
 * the mine comes to rest do not wait on that.
 */
function mortar(ship, sim, dt) {
  const ai = ship.ai;
  ai.flash = Math.max(0, ai.flash - dt);
  if (!visible(sim, ship) || target(sim).position.distanceTo(ship.flight.position) > MORTAR_REACH) return HOLD;
  turnPivot(ship, 0, _aim.copy(target(sim).position).sub(pivotPoint(ship, 0, _c)).normalize(), dt);
  ai.timer = Math.max(0, ai.timer - dt);
  if (ai.timer > 0) return HOLD;
  let mine = 0;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.source === ship.id) mine++; });
  if (mine >= MORTAR_MINES) return HOLD;
  ai.timer = MORTAR_GAP;
  return { ...HOLD, act: 'lob' };
}

/**
 * A new needlefin shoal of `fins` (its ships), circling round `axis`. One born of a `mother` (an ovarch, as an
 * obstacle: `{ pos, radius }`) starts in its first run, its fins leaving together as they burst out (unstaggered)
 * and steering round her body (`around`) until that run ends. Each fin's `ai.shoal` is it, and holds the prey the
 * fins hunt together.
 */
export function createShoal(fins, axis, mother = null) {
  const shoal = {
    fins, axis: axis.clone().normalize(), mode: mother ? 'run' : 'circle', timer: mother ? SHOAL_RUN : SHOAL_EVERY, angle: 0, run: mother ? 1 : 0, at: -1,
    around: mother ? [mother] : NO_OBSTACLES,
    quarry: null, quarryT: 0, // its prey, for a shoal that hunts (see stepQuarry); a fenced one's stays null
  };
  fins.forEach((f, i) => { f.ai.shoal = shoal; f.ai.slot = i; });
  return shoal;
}

/**
 * A shoal's clock, run once a step by whichever fin flies with it first: it circles for SHOAL_EVERY, bunches for
 * SHOAL_TELL, then runs SHOAL_RUN (`run` counts them); all the while its place on the ring turns round its prey.
 * True as a run starts, for the fin that stepped it.
 */
function stepShoal(shoal, sim, dt) {
  if (shoal.at === sim.time) return false;
  shoal.at = sim.time;
  shoal.angle += SHOAL_TURN * dt;
  shoal.timer -= dt;
  if (shoal.timer > 0) return false;
  if (shoal.mode === 'circle') {
    shoal.mode = 'bunch';
    shoal.timer = SHOAL_TELL;
  } else if (shoal.mode === 'bunch') {
    shoal.mode = 'run';
    shoal.timer = SHOAL_RUN;
    shoal.run++;
    return true;
  } else {
    shoal.mode = 'circle';
    shoal.timer = SHOAL_EVERY;
    shoal.around = NO_OBSTACLES;
  }
  return false;
}

/**
 * Into `out`: shoal `s`'s place on its ring, SHOAL_RANGE round its prey (what `fin` flies at: see quarry) and turning
 * round the shoal's axis, with fin `slot` `spread` times SHOAL_SPREAD off it by its slot (0: the ball, every fin on the
 * one point).
 */
function ringPlace(fin, s, sim, slot, spread, out) {
  _a.set(1, 0, 0);
  if (Math.abs(_a.dot(s.axis)) > 0.9) _a.set(0, 1, 0);
  _a.cross(s.axis).normalize();                // u: in the ring's plane
  _b.crossVectors(s.axis, _a);                  // v: the other way in it
  out.copy(_a).multiplyScalar(Math.cos(s.angle) * SHOAL_RANGE).addScaledVector(_b, Math.sin(s.angle) * SHOAL_RANGE);
  out.addScaledVector(s.axis, ((slot % 3) - 1) * SHOAL_SPREAD * spread).addScaledVector(_a, (Math.floor(slot / 3) - 0.5) * SHOAL_SPREAD * spread);
  return out.add(quarry(fin, sim).position);
}

/**
 * A needlefin flies with its shoal (see stepShoal): circling, to its own place on the ring (see ringPlace); bunching,
 * to the shoal's place itself with the others, so the ball draws tight as it turns; running, leaving the ball
 * RUN_STAGGER after the fin before it (all at once in the run it is born in) and boosting at its prey until it is
 * close and past it, then straight on. The fin that starts a run tells of it (`shoalRun`; a shoal born in its run
 * has its birth instead).
 */
function needlefin(ship, sim, dt) {
  const ai = ship.ai, s = ai.shoal, f = ship.flight, params = ROLE_STATS.needlefin.flight;
  const started = stepShoal(s, sim, dt);
  const ball = () => flyTo(ship, sim, ringPlace(ship, s, sim, 0, 0, _c), params, 0.3);
  if (s.mode === 'run') {
    if (ai.run !== s.run) { ai.run = s.run; ai.past = false; }
    const born = s.around !== NO_OBSTACLES;
    const c = !born && SHOAL_RUN - s.timer < ai.slot * RUN_STAGGER ? ball() : runAt(ship, sim, s.around);
    return started ? { ...c, act: 'shoalRun' } : c;
  }
  if (s.mode === 'bunch') return ball();
  return flyTo(ship, sim, ringPlace(ship, s, sim, ai.slot, 1, _c), params, 0.6);
}

/**
 * A run through its prey (see quarry: a needlefin's, a veilwing's rake): boosting at it until within RUN_NEAR and past
 * it (`ai.past`), then straight on. It steers its path, not its nose, onto it: at a run's speed the path lags the
 * nose, so the nose leads the path past it by the drift. It steers round the obstacles `also` names too.
 */
function runAt(ship, sim, also = NO_OBSTACLES) {
  const ai = ship.ai, f = ship.flight;
  _a.copy(quarry(ship, sim).position).sub(f.position);
  if (!ai.past && _a.length() < RUN_NEAR && _a.dot(f.velocity) < 0) ai.past = true;
  const dir = ai.past ? _b.copy(f.velocity).normalize() : _a.normalize().multiplyScalar(2).sub(_b.copy(f.velocity).normalize()).normalize();
  return { ...steer(ship, sim, dir, 0.3, also), throttle: 1, boost: true, fire: false };
}

/**
 * A veilwing glides (veiled, unless something showed it: see the world) to its prey's rear quarter (see quarry) for
 * VEIL_EVERY, shows itself for VEIL_TELL turning on it, then rakes across it (see runAt) for RAKE_TIME and glides
 * again, shown for VEIL_AFTER. With no prey it glides to the start point, where every ship with none rests.
 */
function veilwing(ship, sim, dt) {
  const ai = ship.ai;
  ai.timer -= dt;
  if (ai.timer <= 0) {
    if (ai.mode === 'glide') { ai.mode = 'tell'; ai.timer = VEIL_TELL; }
    else if (ai.mode === 'tell') { ai.mode = 'rake'; ai.timer = RAKE_TIME; ai.past = false; ai.struck = false; }
    else endRake(ai);
  }
  if (ai.mode === 'rake') return runAt(ship, sim);
  if (ai.mode === 'tell') return seek(ship, sim, 0.3);
  // Round its prey to its place, not through it: toward the point VEIL_REAR out halfway between where it is and where
  // its place is (round its side when its place is straight across).
  const prey = preyShip(ship, sim);
  if (!prey) return flyTo(ship, sim, quarry(ship, sim).position, ROLE_STATS.veilwing.flight);
  const q = prey.flight.quaternion, at = quarry(ship, sim).position;
  rightOf(q, _b).multiplyScalar(ai.side);
  _c.copy(forwardOf(q, _a)).multiplyScalar(-VEIL_REAR).addScaledVector(_b, VEIL_SIDE).normalize(); // its place
  _a.copy(ship.flight.position).sub(at);
  _a.normalize().add(_c);
  if (_a.lengthSq() < 0.1) _a.copy(_b);
  return flyTo(ship, sim, _c.copy(at).addScaledVector(_a.normalize(), VEIL_REAR), ROLE_STATS.veilwing.flight);
}

/** A veilwing's rake is over (or stunned off): it glides again, shown for VEIL_AFTER, its next tell VEIL_EVERY off. */
function endRake(ai) {
  ai.mode = 'glide';
  ai.timer = VEIL_EVERY;
  ai.shown = Math.max(ai.shown, VEIL_AFTER);
}

/** A ship guns, locks, paint and missiles may take as their target: alive, not hiding, not still jumping in, and not a boss split into shards (its shards are its bodies). */
export const targetable = (ship) => markable(ship) && !isShut(ship) && (!ship.mount?.host.capital || open(ship)); // a capital's closed part is nothing to lock, nor a boss's shut one
/** A ship there to be seen and pointed at, open or not (see targeting.js). */
export const markable = (ship) => ship.alive && !ship.hidden && !arriving(ship) && bodily(ship) && !ROLE_STATS[ship.role]?.untargeted;

/** A mimic lying dormant: hidden and held still until the world wakes it. */
export const dormant = (ship) => ship.role === 'mimic' && ship.ai.mode === 'dormant';

/** A barbshell held on its perch (see the world): it has one, and it stands. One whose rock broke is loose. */
export const clamped = (ship) => ship.role === 'barbshell' && ship.ai.perch?.alive === true;

/**
 * A barbshell stays shut for SHELL_EVERY; then, once it sees its prey (see quarry) within SHELL_RANGE on its open side
 * (before its mouth), it opens for SHELL_TELL, looses its volley at it (`act: 'volley'`, see the world) and stays open
 * for SHELL_OPEN. Held on its perch, or loose, drifting at its prey until LOOSE_NEAR, turning its mouth onto it.
 */
function barbshell(ship, sim, dt) {
  const ai = ship.ai;
  ai.timer = Math.max(0, ai.timer - dt);
  let act = null;
  if (ai.timer === 0) {
    if (ai.mode === 'tell') { ai.mode = 'open'; ai.timer = SHELL_OPEN; act = 'volley'; }
    else if (ai.mode === 'open') { ai.mode = 'shut'; ai.timer = SHELL_EVERY; }
    else if (sees(ship, sim)) { ai.mode = 'tell'; ai.timer = SHELL_TELL; }
  }
  let c = HOLD;
  if (!clamped(ship)) {
    c = seek(ship, sim, 0.3);
    if (ship.flight.position.distanceTo(quarry(ship, sim).position) < LOOSE_NEAR) c = { ...c, throttle: -1 };
  }
  return act ? { ...c, act } : c;
}

/** A barbshell sees its prey: visible, within SHELL_RANGE, and before its mouth. */
function sees(ship, sim) {
  if (!visible(sim, ship)) return false;
  _a.copy(quarry(ship, sim).position).sub(ship.flight.position);
  return _a.length() < SHELL_RANGE && _a.dot(forwardOf(ship.flight.quaternion, _b)) > 0;
}

/**
 * A mine tender lays a mine (`act: 'tend'`) every TENDER_EVERY wherever the player is, while fewer than TENDER_MINES of
 * its own are live; with that many its next one waits ready. It never moves or fires.
 */
function tender(ship, sim, dt) {
  const ai = ship.ai;
  ai.timer = Math.max(0, ai.timer - dt);
  if (ai.timer > 0) return HOLD;
  let mine = 0;
  sim.ordnance.forEachActive((o) => { if (o.kind === 'mine' && o.source === ship.id) mine++; });
  if (mine >= TENDER_MINES) return HOLD;
  ai.timer = TENDER_EVERY;
  return { ...HOLD, act: 'tend' };
}

/**
 * A beam tower: resting, it waits out its timer; then at a visible player within TOWER_RANGE it aims (`act: 'cue'`
 * as it starts) for TOWER_AIM, its aim following them with a lag until it locks for the last TOWER_LOCK, and fires
 * (`act: 'lance'` as it starts; `mode` 'fire': the world burns along the held aim) for TOWER_BURN. Losing sight of
 * them while it aims, it rests a moment and starts again. What it aims at (`ai.want`) is where its head turns (see
 * lensOn); its aim (`ai.aim`), along which it fires, is where its lens points.
 */
function beamtower(ship, sim, dt) {
  const ai = ship.ai;
  ai.timer -= dt;
  if (ai.mode === 'fire') {
    if (ai.timer > 0) return HOLD;
    ai.mode = 'idle';
    ai.timer = sim.rng.range(...TOWER_REST);
    return HOLD;
  }
  _b.copy(target(sim).position).sub(gunPoint(ship, 0, _c)); // from its emitter, where the beam leaves
  const d = _b.length();
  if (ai.mode === 'aim') {
    if (!visible(sim, ship)) { ai.mode = 'idle'; ai.charge = 0; ai.locked = false; ai.timer = 1; return HOLD; }
    ai.charge = Math.min(1, ai.charge + dt / TOWER_AIM);
    ai.locked = ai.charge > 1 - TOWER_LOCK / TOWER_AIM;
    if (!ai.locked && d > 1e-6) lensOn(ship, ai.want.lerp(_b.divideScalar(d), 1 - Math.exp(-TOWER_TRACK * dt)).normalize(), dt);
    if (ai.charge < 1) return HOLD;
    ai.mode = 'fire';
    ai.charge = 0;
    ai.locked = false;
    ai.burned = false;
    ai.timer = TOWER_BURN;
    return { ...HOLD, act: 'lance' };
  }
  if (ai.timer > 0 || !visible(sim, ship) || d > TOWER_RANGE || d < 1e-6) return HOLD;
  ai.mode = 'aim';
  ai.charge = 0;
  lensOn(ship, ai.want.copy(_b).divideScalar(d), dt);
  return { ...HOLD, act: 'cue' };
}

/** Turn a beam tower's head toward `want` for `dt` at its mount's rates, inside its limits; its aim is where its lens then points. */
function lensOn(ship, want, dt) {
  turnPivot(ship, 0, want, dt);
  barrel(ship, 0, ship.ai.aim);
}

/**
 * Point defense watches for a shot of the player's every step (`act: 'intercept'`): the world turns its mount to the
 * nearest, and brings that down once its timer has run out and its barrel has been on it long enough, then resets the
 * timer.
 */
function pointdef(ship, sim, dt) {
  ship.ai.timer = Math.max(0, ship.ai.timer - dt);
  return { ...HOLD, act: 'intercept' };
}

/** Fresh per-ship AI state for a role. */
export function createAiState(role, rng) {
  const ai = roleState(role, rng);
  if (QUARRY_ROLES.includes(role) || (PREY_ROLES.includes(role) && role !== 'needlefin')) Object.assign(ai, { quarry: null, quarryT: 0 }); // see stepQuarry (a fenced creature's stays null; a fin's is its shoal's)
  if (ROLE_STATS[role].well?.drift) ai.hoard = []; // an intake's carrier: the drops it has taken (see the world's stepIntakes)
  return ai;
}

function roleState(role, rng) {
  if (role === 'husk') return { creep: 0 }; // its growth over its wreck, 0 to 1 (see the world's stepClaims)
  if (role === 'dart' || role === 'skimmer') return { mode: 'attack', timer: 0, rearm: 0, side: 1, guard: null, flank: 0 }; // `guard`: the ship it escorts (see escort)
  if (role === 'reaver') return { side: rng.next() < 0.5 ? -1 : 1, axis: randomUnit(rng, new Vector3()), wreck: null }; // `wreck`: what it strips (see wreckOf)
  if (role === 'strafer') return { mode: 'orbit', timer: rng.range(...STRAFER_ORBIT), burst: 0, orbitR: rng.range(90, 120), axis: randomUnit(rng, new Vector3()) };
  if (role === 'sniper') return { mode: 'move', timer: rng.range(2, 4), charge: 0, locked: false, reach: 0, aim: new Vector3(0, 0, -1), side: rng.next() < 0.5 ? -1 : 1, axis: randomUnit(rng, new Vector3()) };
  if (role === 'aegis') return { mode: 'move', timer: rng.range(2, 4), charge: 0, locked: false, reach: 0, aim: new Vector3(0, 0, -1), warding: false };
  if (role === 'tether') return { mode: 'move', timer: TETHER_FIRST, charge: 0, mark: null, held: null, hold: 0, strain: 0 }; // what it aims at, holds, and for how long; how long it has been boosted against
  if (role === 'minelayer') return { mode: 'run', timer: RUN_UP, gap: 0, side: rng.next() < 0.5 ? -1 : 1, axis: randomUnit(rng, new Vector3()) };
  if (role === 'frigate') return { timer: rng.range(2, 4), axis: randomUnit(rng, new Vector3()) };
  if (role === 'courier') return { gap: 0 }; // until its next mine may drop
  if (role === 'gunboat') return { side: rng.next() < 0.5 ? -1 : 1, axis: randomUnit(rng, new Vector3()) };
  if (role === 'shielder') return { warding: false };
  if (role === 'carrier') return { axis: randomUnit(rng, new Vector3()), course: createCourse(), flak: FLAK_FIRST, gun: 0, mark: new Vector3(), flares: 0, reserve: 0, stood: false };
  if (role === 'dreadnought') {
    return {
      axis: randomUnit(rng, new Vector3()), beam: createBeam(rng.range(3, 5)), salvo: SALVO_FIRST, broadsides: createBroadsides(),
      emitter: new Vector3(), // where its beam's emitter was a step ago
      course: createCourse(), veered: false, // off its leg to lie side-on or to close (see dreadnought.js)
    };
  }
  if (role === 'arsenal') return { axis: randomUnit(rng, new Vector3()), course: createCourse(), ...createArsenal() };
  if (role === 'stormfort') return createStormfort();
  if (role === 'leviathan') {
    return {
      axis: randomUnit(rng, new Vector3()), mode: 'weave', timer: rng.range(4, 6), clock: rng.range(0, WEAVE_PERIOD), spit: SPIT_FIRST,
      seen: null, turn: new Vector3(), // the player's rotation last step; its read of their turn (see readTurn)
      line: new Vector3(0, 0, -1), run: 0, lunges: 0, gather: 0, frenzied: false, // its lunge (see poise and lunge.js)
    };
  }
  if (role === 'ringfort') return { timer: FORT_FIRST_SOW, pulse: FORT_PULSE, cannon: CORE_FLAK.every, cap: 0, burst: 0 };
  if (role === 'ironmaw') {
    return {
      charge: createCharge(RAIL.first), aim: new Vector3(0, 0, -1), launch: LAUNCH_FIRST, seen: null, turn: new Vector3(),
      spew: BOSS_PHASES.ironmaw[0].spew, slam: 0, jaws: 0, chewed: 0, // its spit's and its jaws' clocks, what it has chewed
      drift: new Vector3(), haul: ROLE_STATS.ironmaw.haul.every, hauling: 0, sealed: false, // see ironmaw
    };
  }
  if (role === 'saw') return { blade: BLADE_FIRST };
  if (role === 'pulser') return { pulse: ROLE_STATS.pulser.pulse.every };
  if (role === 'pulsedrone') return { pulse: ROLE_STATS.pulsedrone.pulse.every, ward: null };
  if (role === 'scavenger') return { spew: SCAVENGER_SPEW, chewed: 0 }; // its spit's clock and what it has chewed (its hoard: see createAiState)
  if (role === 'buzzsaw') return { mode: 'circle', orbit: BUZZ_ORBIT, closing: false, timer: 0, since: -Infinity }; // `since`: its rev began
  if (role === 'maelstrom') return { fling: FLING_FIRST, seen: null, turn: new Vector3() };
  if (role === 'ovarch') {
    return {
      brood: BROOD_FIRST, clutch: CLUTCH_FIRST, spray: ACID_FIRST, lob: ACID_LOB.first, seen: null, turn: new Vector3(),
      stream: 0, start: new Vector3(0, 0, -1), sweep: new Vector3(0, 1, 0), line: new Vector3(0, 0, -1), reach: 0, burned: false, dealt: 0, // its stream (see the world's startStream)
      burst: BURST.first, swelling: false, wave: null, // its burst (see ovarch.js)
    };
  }
  // Its glide (see prism): `glide` seconds left of one, `off` the way from you it makes for, `turn` which way round next.
  if (role === 'prism') return { beam: createBeam(rng.range(3, 5)), drift: new Vector3(), spot: new Vector3(), glide: 0, turn: 1, sealed: false };
  if (role === 'shard') return { beam: createBeam(Infinity), axis: randomUnit(rng, new Vector3()) }; // its lance's first rest is set as it breaks off
  if (role === 'turret' || role === 'pdturret' || role === 'terracegun' || role === 'flak' || role === 'spitter' || role === 'broadside') return {};
  if (role === 'hive' || role === 'eggsac') return { timer: rng.range(0.5, 1.5) };
  if (role === 'battery') return { timer: rng.range(2, 4) };
  if (role === 'mortar') return { timer: rng.range(1, 2), flash: 0 };
  if (role === 'relay') return { flash: 0 };
  if (role === 'needlefin') return { shoal: null, slot: 0, nipped: -1, run: -1, past: false }; // the world joins it to its shoal
  if (role === 'tender') return { timer: rng.range(1, 2) };
  if (role === 'beamtower') return { mode: 'idle', timer: rng.range(1, 3), charge: 0, locked: false, burned: false, reach: 0, aim: new Vector3(0, 0, -1), want: new Vector3(0, 0, -1) };
  if (role === 'pointdef') return { timer: 0, track: null, target: null, since: Infinity }; // turning along `track` to `target`, on it since `since`
  if (role === 'hangar') return { timer: rng.range(2, 4), phase: 1 };
  if (role === 'leech') return { cooldown: 0, shake: 0 }; // latched or not: its `latch` (see latch.js)
  if (role === 'rider') return { cooldown: 0, shake: 0, riding: 0 }; // `riding`: how long it has held its host (see the world's ride)
  if (role === 'jelly') return { timer: rng.range(1.5, 3) };
  if (role === 'spore') return { life: SPORE_LIFE };
  if (role === 'mimic') return { mode: 'dormant', timer: MIMIC_SLEEP, axis: randomUnit(rng, new Vector3()) };
  if (role === 'barbshell') return { mode: 'shut', timer: SHELL_EVERY, perch: null, seat: new Vector3() }; // `seat`: where it sits off its perch's centre
  if (role === 'veilwing') return { mode: 'glide', timer: VEIL_EVERY, shown: 0, side: rng.chance(0.5) ? 1 : -1, past: false, struck: false };
  return { charge: 0 };
}

/** What a ship whose fight is in a file of its own flies and aims by, handed to it: that file imports nothing of this one, which imports it. */
const HELM = Object.freeze({ FIRE, HOLD, ROLE_STATS, attackAim, boltSpeed, curveAhead, flyCourse, lance, readTurn, slide, steer, target, track, visible });
const BEHAVIOURS = {
  dart, strafer, rammer, sniper, minelayer, courier, frigate, shielder, gunboat, aegis, aegisring: () => HOLD, reaver, scrap: () => HOLD, tether, tetherarm: () => HOLD, pulsedrone, scavenger, buzzsaw, buzzblade: () => HOLD, carrier, dreadnought: (ship, sim, dt) => dreadnought(ship, sim, dt, HELM), turret: (ship, sim, dt) => (ship.mount?.host.ai.doors ? deckGun(ship, turret(ship, sim, dt)) : turret(ship, sim, dt)), hangar, vent: () => HOLD, broadside: (ship, sim, dt) => greatGun(ship, sim, dt, HELM), slab: () => HOLD, rack: () => HOLD, core: () => HOLD,
  arsenal: (ship, sim, dt) => arsenal(ship, sim, dt, HELM), frame: () => HOLD, hatch: () => HOLD, rockets: () => HOLD,
  pdturret: capitalGun, terracegun: capitalGun, bay: () => HOLD, engine: () => HOLD, emitter: () => HOLD, firenode: () => HOLD, coolant: () => HOLD, coupling: () => HOLD, forge: () => HOLD, root: () => HOLD, lampgun: () => HOLD, breech: () => HOLD, recoilram: () => HOLD,
  leviathan, coil: () => HOLD, node: () => HOLD,
  ringfort, ring: () => HOLD, pylon: () => HOLD,
  stormfort: (ship, sim, dt) => stormfort(ship, sim, dt, HELM), stormcoil: () => HOLD, speargun: () => HOLD, stormrod: () => HOLD,
  ovarch, plate: () => HOLD, gland: () => HOLD,
  ironmaw, capacitor: () => HOLD, pulser, saw, gear: () => HOLD,
  maelstrom, clamp: () => HOLD,
  prism, reflector: () => HOLD, shard,
  leech, rider: leech, needlefin, jelly, spore: (ship, sim) => seek(ship, sim, 0.3), mimic, veilwing, barbshell, skimmer: dart,
  generator: () => HOLD, flak, hive, spitter: flak, eggsac: hive, dropship, burner: () => HOLD,
  battery, beamtower, mortar, pointdef, radar: () => HOLD,
  truck: () => HOLD, railcar: () => HOLD, crawler: () => HOLD, // the world drives them (see sim/convoys.js)
  relay: (ship, sim, dt) => { // it never moves or fires; its `flash` (set by the world as it calls) dies away
    ship.ai.flash = Math.max(0, ship.ai.flash - dt);
    return HOLD;
  },
  tender,
  husk: () => HOLD,
};

/** A lancer's charge is lost (see lancer): it aims afresh. */
const loseCharge = (ai) => { ai.mode = 'move'; ai.charge = 0; ai.locked = false; };

/**
 * What a stun interrupts, per role: a lancer's (a sniper's, an Aegis's) charge is lost, and it aims afresh; a mimic's
 * lunge and a veilwing's tell or rake end; a barbshell opening loses its volley and stays open; a buzzsaw's rev, dash
 * or grind ends, and it swings out to circle again.
 */
const INTERRUPTS = {
  sniper: loseCharge,
  aegis: loseCharge,
  tether(ai) { if (ai.mode === 'aim') loseTractor(ai); }, // a hold it has the world lets go (see stepTethers)
  mimic(ai) { if (ai.mode === 'lunge') { ai.mode = 'circle'; ai.timer = MIMIC_GAP; } },
  veilwing(ai) { if (ai.mode !== 'glide') endRake(ai); },
  barbshell(ai) { if (ai.mode === 'tell') { ai.mode = 'open'; ai.timer = SHELL_OPEN; } }, // its volley spoilt, it gapes
  buzzsaw(ai) { if (ai.mode !== 'circle') swingOut(ai); }, // its rev, dash or grind broken off
  beamtower(ai) { if (ai.mode !== 'idle') { ai.mode = 'idle'; ai.charge = 0; ai.locked = false; ai.timer = 1; } },
};

/** What a stun interrupts in `ship` (see INTERRUPTS), as a fighter breaking off for its bay does (see world.js). */
export const interrupt = (ship) => INTERRUPTS[ship.role]?.(ship.ai, ship);

/**
 * A fighter making for its capital's bay (see capitalraid.js): for its `dock.point` (the world keeps it, out in front of
 * the mouth and then in), closing on it at the capital's speed, holding its fire, feeling the hull on the way out
 * front but not once it turns in, where the slot's walls would turn it off its line.
 */
function docking(ship, sim) {
  const d = ship.dock;
  return closeOn(ship, sim, d.point, d.cap.flight.velocity, flightOf(ship), d.phase === 'approach' ? 1.5 : 0);
}

// ---- Named pilots (the war design, §2; the rival flights design, §4): a rival flies the wing's mind (see wing.js
// rivalThink and mateControls) on these numbers, and is picked a quarry by habit here (see pickQuarry) ----

/** A named pilot hurt past their nerve breaks off for this long, once a sector… */
export const PILOT_BREAK = 4;
/** …and a guardian answers a ship of their side hurt this lately (a rival's wingmate, a squadron mate's lead: see wing.js)… */
export const GUARD_TIME = 4;
/** …and a jinker weaves this hard (of a full turn input) at this rate while a foe sits on their tail, within JINK_RANGE (see wing.js). */
export const JINK = 0.6, JINK_RATE = 3, JINK_RANGE = 350, JINK_CONE = Math.cos((40 * Math.PI) / 180);

/** A stunned ship drifts: no turning, its throttle left where it was, no boost, no fire (a wingman too, see the world). */
export const STUNNED = Object.freeze({ pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: false });

/**
 * Enemy `ship`'s controls this step: its role's behaviour (see BEHAVIOURS), a stunned one's STUNNED. `dodge` (wing.js
 * dodgeControls, the world's to pass for a bounty's ace; null for a ship that does not dodge) runs over them, before a
 * surface's pull-up has the last word.
 */
export function aiControls(ship, sim, dt, dodge = null) {
  if (ship.stun > 0) {
    INTERRUPTS[ship.role]?.(ship.ai, ship);
    return STUNNED;
  }
  if (isShut(ship)) return HOLD;
  if (ship.dock) return docking(ship, sim);
  if (takesQuarry(ship)) stepQuarry(ship, sim, dt);
  // Your Hive-ark's skimmers circle it while there is no one near it to take (see hivehome.js).
  if (ship.keeps) {
    const { position, velocity, about, reach } = ship.keeps, q = sideQuarry(ship, sim);
    if (!q || q.flight.position.distanceTo(about) > reach) return closeOn(ship, sim, position, velocity, flightOf(ship), 1.5);
  }
  // A fusion flies its role's way erratically (see fusion.js): its behaviour's clock at its pace, its headings jittered.
  const e = ship.erratic, clock = e ? dt * e.pace : dt;
  const flown = BEHAVIOURS[ship.role](ship, sim, clock);
  const c = e ? erraticControls(e, flown, dt) : flown;
  if (dodge) dodge(ship, sim, c, dt);
  if (!sim.terrain || ship.mount || ship.grounded || dormant(ship)) return c;
  const stats = ROLE_STATS[ship.role];
  return pullUp(ship, sim, c, { params: stats.flight, goal: goalOf(ship, sim), floats: stats.creature === true });
}

/**
 * The controls `c` of a ship flying free on a surface, with a pull-up: when its path over the next LOOK_AHEAD comes
 * within its radius plus `clear` of the surface, it steers to climb, along its heading tipped up toward the sky and
 * out from the slope by how close (a wall too tall to climb is turned from), levelling its wings to the sky as it
 * goes (a ship rolled over gets no lift); and the throttle of one
 * that can stall (not one that `floats`, a creature) never lets it slow below STALL_MARGIN × its stall speed, from its
 * flight numbers `params`. So that a ship can still reach a `goal` low over the ground (`{ position, reach, floor }`,
 * or null: an enemy's from goalOf, a wingman's its fight or its spot), `clear` is CLEARANCE or the goal's own height
 * over the ground, whichever is lower, though never under the goal's floor, and a path that meets the goal ends there.
 * Whatever its goal, it keeps a way out (see mustEscape): when it would have none, it climbs out now, its boost let go,
 * and holds that climb (its `climbOut`) for ESCAPE_HOLD before it looks again.
 */
export function pullUp(ship, sim, c, { params, goal, floats = false }) {
  const f = ship.flight, terrain = sim.terrain;
  const ahead = goal ? Math.min(LOOK_AHEAD, timeToMeet(ship, goal.position, goal.reach)) : LOOK_AHEAD;
  const gp = goal?.position, under = goal ? gp.y - terrain.surfaceAt(gp.x, gp.z) - ship.radius : Infinity; // its level by the goal
  const clear = goal ? Math.max(goal.floor, Math.min(CLEARANCE, under)) : CLEARANCE;
  const low = pathLow(ship, terrain, ahead, _c);
  const floor = params.maxSpeed * ATMOSPHERE.stall * STALL_MARGIN;
  const throttle = floats ? c.throttle
    : Math.max(c.throttle, f.velocity.length() < floor ? 1 : throttleFor(f, params, floor));
  // A ship farther over the ground, now and on its straight path, than it could fall in its escape's time is not checked.
  const reach = f.velocity.length() * ESCAPE_TIME + LOW_CLEARANCE + ESCAPE_MARGIN;
  const out = ship.climbOut;
  if (sim.time < out.until) return { ...c, ...steerTo(f, out.dir, SKY_UP, STEER_GAIN, ATMOSPHERE.bank), throttle, boost: false };
  if ((low < reach || (ahead < LOOK_AHEAD && pathLow(ship, terrain, LOOK_AHEAD, _escAt) < reach)) && mustEscape(ship, sim, c, params, floats, throttle)) {
    out.until = sim.time + ESCAPE_HOLD; // held a moment, so it never flickers between its course and its climb
    out.dir.copy(_escDir);
    return { ...c, ...steerTo(f, _escDir, SKY_UP, STEER_GAIN, ATMOSPHERE.bank), throttle, boost: false };
  }
  const close = Math.min(1, 1 - low / clear);
  if (close <= 0) return throttle === c.throttle ? c : { ...c, throttle };
  terrain.normalAt(_c.x, _c.z, _c).setY(0).add(SKY_UP); // up, and out from the slope it would hit
  forwardOf(f.quaternion, _b).addScaledVector(_c, CLIMB * close).normalize();
  return { ...c, ...steerTo(f, _b, SKY_UP, STEER_GAIN, ATMOSPHERE.bank), throttle };
}

/**
 * The least gap over the surface on `ship`'s straight path along its velocity for the next `ahead` seconds (from where
 * it is now), checked at points at most LOOK_SPACING apart; the lowest point goes in `out`.
 */
function pathLow(ship, terrain, ahead, out) {
  const f = ship.flight, steps = Math.max(1, Math.ceil((f.velocity.length() * ahead) / LOOK_SPACING));
  let low = Infinity;
  for (let k = 0; k <= steps; k++) {
    _a.copy(f.velocity).multiplyScalar((k / steps) * ahead).add(f.position);
    const gap = _a.y - terrain.surfaceAt(_a.x, _a.z) - ship.radius;
    if (gap < low) {
      low = gap;
      out.copy(_a);
    }
  }
  return low;
}

const _escape = createFlightState();
const _escDir = new Vector3();
const _escWay = new Vector3();
const _escTry = new Vector3();
const _escAt = new Vector3();
const _escC = { pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false };

/**
 * Whether `ship`, flying controls `c` (its `throttle` as the pull-up holds it), must climb out now to keep a way out
 * (see pullUp), leaving the way it should climb in _escDir. Its way out is the path the pull-up's own steering flies
 * (see escapeLow): a climb at ESCAPE_CLIMB along its heading (where its nose sweeps as it pitches up, so a ship diving
 * straight down climbs out toward its back), wings levelled. Flown after ESCAPE_REACT more of `c`, the path the ship's
 * steering is flying, that must keep ESCAPE_MARGIN over LOW_CLEARANCE, or come no lower than the ship flies now (one
 * already that low on its goal's level flies on there). When it does not, the ship climbs now, by the best of that
 * climb, a steeper one (ESCAPE_STEEP, for a wall) and one turned out from the slope it would meet: the one that keeps
 * the most over the surface.
 */
function mustEscape(ship, sim, c, params, floats, throttle) {
  const f = ship.flight, terrain = sim.terrain;
  const now = f.position.y - terrain.surfaceAt(f.position.x, f.position.z) - ship.radius;
  forwardOf(f.quaternion, _escWay);
  upOf(f.quaternion, _escTry);
  _escWay.addScaledVector(_escTry, -_escWay.y).setY(0); // the heading its nose sweeps toward as it pitches up
  if (_escWay.lengthSq() < 1e-4) return false; // a climb on its back whose nose and belly cancel: it is climbing already
  _escWay.normalize();
  const floor = Math.min(LOW_CLEARANCE + ESCAPE_MARGIN, now - ESCAPE_SINK);
  climbAlong(_escWay, ESCAPE_CLIMB, _escDir);
  if (escapeLow(ship, terrain, params, floats, throttle, _escDir, floor, c) >= floor) return false;
  terrain.normalAt(_escAt.x, _escAt.z, _escAt).setY(0); // out from the slope where it would come too low
  let best = -Infinity;
  for (const [way, climb] of [[_escWay, ESCAPE_CLIMB], [_escWay, ESCAPE_STEEP], [_escAt, ESCAPE_CLIMB]]) {
    if (way.lengthSq() < 1e-4) continue; // level ground: no slope to turn out from
    climbAlong(way.normalize(), climb, _escTry);
    const low = escapeLow(ship, terrain, params, floats, throttle, _escTry, -Infinity);
    if (low > best) {
      best = low;
      _escDir.copy(_escTry);
    }
  }
  return true;
}

/** Into `out`, the way climbing at `climb` (radians) along level unit heading `way`. */
const climbAlong = (way, climb, out) => out.copy(way).multiplyScalar(Math.cos(climb)).setY(Math.sin(climb));

/**
 * The least gap over the surface on `ship`'s path, in its own flight model (`stepFlight` for one that `floats`, else
 * `stepAtmosphere`, with its flight numbers `params`), flying controls `hold` for ESCAPE_REACT (none: from now; its boost
 * as they ask), then for `dir` (a fixed world direction, its wings levelled to the sky, no boost) for ESCAPE_TIME,
 * its `throttle` held throughout, in steps of ESCAPE_STEP. It stops at the first point under `floor`, which it leaves in _escAt.
 */
function escapeLow(ship, terrain, params, floats, throttle, dir, floor, hold = null) {
  const f = ship.flight, e = _escape, fly = floats ? stepFlight : stepAtmosphere, wait = hold ? ESCAPE_REACT : 0;
  e.position.copy(f.position);
  e.velocity.copy(f.velocity);
  e.quaternion.copy(f.quaternion);
  e.spin.copy(f.spin);
  Object.assign(e, { throttle: f.throttle, boost: f.boost, boosting: f.boosting, boostLatch: f.boostLatch, refillTimer: f.refillTimer, knock: f.knock, knockMax: f.knockMax });
  let low = Infinity;
  for (let t = ESCAPE_STEP; t <= wait + ESCAPE_TIME + 1e-9; t += ESCAPE_STEP) {
    const steer = t <= wait + 1e-9 ? hold : steerTo(e, dir, SKY_UP, STEER_GAIN, ATMOSPHERE.bank);
    _escC.pitch = steer.pitch;
    _escC.yaw = steer.yaw;
    _escC.roll = steer.roll;
    _escC.throttle = throttle;
    _escC.boost = steer === hold && hold.boost;
    fly(e, _escC, params, ESCAPE_STEP);
    const gap = e.position.y - terrain.surfaceAt(e.position.x, e.position.z) - ship.radius;
    if (gap < low) low = gap;
    if (gap < floor) {
      _escAt.copy(e.position);
      return low;
    }
  }
  return low;
}

/**
 * What a free ship flies to, for its pull-up, with how near its path must pass to count as meeting it and the least
 * clearance kept chasing it: its side quarry (the decoy, a wingman, the freighter or a rival) or the living player (met when
 * the hulls touch; LOW_CLEARANCE); null when the player is dead.
 */
function goalOf(ship, sim) {
  const w = sideQuarry(ship, sim);
  if (w) return { position: w.flight.position, reach: w.radius, floor: LOW_CLEARANCE };
  const p = sim.player;
  return p.alive && comesForYou(ship, sim) ? { position: p.flight.position, reach: p.radius, floor: LOW_CLEARANCE } : null;
}

/** How soon `ship`, held to its course, comes within `reach` (plus its radius) of `at`; Infinity if it misses it. */
function timeToMeet(ship, at, reach) {
  const pos = ship.flight.position, vel = ship.flight.velocity, speed2 = vel.lengthSq();
  if (speed2 < 1e-6) return Infinity;
  const t = _b.copy(at).sub(pos).dot(vel) / speed2;
  if (t < 0) return Infinity;
  const miss = _b.copy(vel).multiplyScalar(t).add(pos).distanceTo(at);
  return miss < ship.radius + reach ? t : Infinity;
}
