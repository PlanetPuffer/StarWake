// Enemy behaviour. Each role turns a picture of the fight into flight controls:
// Darts swarm and dive, Strafers circle and burst, Rammers charge; Snipers hang back and aim a beam, Minelayers
// sow mines across your path, Missile frigates keep their distance and launch missiles, Shield drones shelter
// their allies, Gunboats sit beside you and fire their turrets. The bosses circle you while their parts fight
// (turrets fire at you from their side of the hull): a carrier's hangar bays launch fighters, and a dreadnought
// sweeps a beam across you; an ovarch hangs off you, its maw to you, birthing its brood; a prism hangs off you, its
// mirrors to you, and comes apart into three ships, each at its own work, and back (see prismfight.js). The creatures: Leeches fly
// at you to latch on, Spore jellies drift near and pulse, Spores home in, and Mimic rocks sit still until they wake,
// then circle and lunge. On a planet's surface the ground targets stand still: a flak gun fires up at you, a hive
// sends spores, a shield generator only waits to be destroyed.
// Controls may carry `act` (a role's one-off action this step: a sniper's `cue` and `snipe`, a minelayer's `mine`, a
// frigate's `launch`, a hangar bay's `scramble`, a dreadnought's `charge`, a
// jelly's `pulse`, a hive's `brood`, an ovarch's `birth`, `clutch`, `sacTell` and `sacBurst`). A gun on a mount fires along
// its barrel, which its role turns (see pivots.js); any other fires along the nose.
import { DESTROYERS } from './destroyer.js';
import { flyCompact } from './destroyercompact.js';
import { flyHegemony } from './destroyerhegemony.js';
import { FORT } from '../gen/fortplan.js';
import { REACHES as BARGE_REACHES, UNIT as BARGE_UNIT } from '../gen/warships/bargelayout.js';
import { MathUtils, Quaternion, Vector3 } from 'three';
import { hypot2 } from './hypot.js';
import { ATMOSPHERE, FLIGHT_DEFAULTS, createFlightState, forwardOf, rightOf, stepAtmosphere, stepFlight, steerTo, upOf, STEER_GAIN, throttleFor, uprightTo } from './flight.js';
import { FLARE, offCourse, shows } from './spaceevents.js';
import { arriving } from './hyperspace.js';
import { ON_AIM, barrel, gunPoint, pivotOf, pivotPoint, reachLeft, turnPivot } from './pivots.js';
import { createOvarch, ovarch } from './ovarchfight.js';
import { ORBS, createMaelstrom, maelstrom } from './maelstromfight.js';
import { BEAMS, BOSS_PHASES, CARRIER_FIGHTERS, SQRT3, bodily, emitterOf, isShut, jammed, mawOf, phaseOf, shipGap, shipHit, stageOf } from './boss.js';
import { carryBeam, chargeBeam, createBeam, stepBeam } from './beam.js';
import { harmer, holdMark, markFor, mateOf, pickGunMark, restAfter, showsTill, spend, stung } from './bossquarry.js';
import { hullAvoidance } from './capital.js';
import { open, silenced, works } from './capitalraid.js';
import { ridersOn } from './latch.js';
import { hostile } from './sides.js';
import { erraticControls } from './erratic.js';
import { createDevilfish, devilfish } from './devilfishfight.js';
import { createGate, gate } from './gatefight.js';
import { createCourse, roomAlong, stepCourse } from './course.js';
import { stepAmong } from './wreckcourse.js';
import { SALVO_FIRST, SHELL_GAP, createBroadsides, createRoll, dreadnought, greatGun, sideOn } from './dreadnought.js';
import { arsenal, createArsenal, deckGun } from './arsenalfight.js';
import { createGhost, ghost, ghostFlight } from './ghostfight.js';
import { barge, createBarge } from './bargefight.js';
import { pairMark, straysFrom } from './bargeelites.js';
import { lineControls } from './bargeriot.js';
import { createDrum } from './bargerockets.js';
import { createOrgan, createSat, organ } from './organfight.js';
import { FAR as GUARDS_FAR, RINGS, createGuard } from './organwave.js';
import { AVENGED, postOf, roundOf } from './worksguard.js';
import { createStormfort, stormfort } from './stormfortfight.js';
import { createPrismMind, flyPrism } from './prismfight.js';
import { carrierState, giveUpRepair, packUp, repairrig, rigState, rocketcarrier } from './groundcrew.js';
import { breakOff, createIronmaw, createLauncher, ironmaw, launcher } from './ironmawfight.js';
import { veiled } from './smoke.js';
import { createGrazer, grazer, grazerGuns, grazerWay, spoilBurst } from './grazer.js';
import { createWarden, spoilGuns, warden, wardenGuns } from './warden.js';
import { FLYER_ROLES, createGunner, createShutter, createStriker, gunner, gunnerGuns, SHUTTER, STRIKER, shutter, spoilFire, spoilLine, spoilThrow, striker } from './bloomflyers.js';
import { FIELD_GUN, fieldgun, flakLow, screen, siege } from './baseguns.js';
import { flakBatteryState, flakbattery, giveUp, popup, popupState, smokeGunState, smokegun, spoilSmoke, spoilWall } from './groundguns.js';

/**
 * A shockwave's shell (see the world's emitWave): it grows at `speed` to `max`, hitting the player once as it passes
 * within their radius plus `band`, for `damage` (times the damage scale) and shoving them outward at `shove`; with
 * `discharge`, every missile its shell passes goes off there, harmlessly. This is the jelly's.
 */
export const JELLY_WAVE = Object.freeze({ max: 110, speed: 70, damage: 12, shove: 35, band: 3, discharge: false });
/** An Ironmaw's shock machine's shell: wider and far faster than a jelly's (it catches a ship cruising away from 90 off; boosting away through the tell outruns its reach), and it discharges missiles. */
const PULSER_WAVE = Object.freeze({ max: 140, speed: 200, damage: 4, shove: 45, band: 3, discharge: true });
/** A pulse drone's shell: an escort's screen, smaller and softer than a shock machine's, and it discharges missiles. */
const PULSE_DRONE_WAVE = Object.freeze({ max: 130, speed: 180, damage: 6, shove: 40, band: 3, discharge: true });
/**
 * A saw ring (a buzzsaw's): it turns at its own `spin` (radians a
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
/** How the Prism's Lancer and Splinter fly, once it has come apart; `boostSpeed` as they come together again. */
const PRISM_SHIP_FLIGHT = Object.freeze({ ...FLIGHT_DEFAULTS, maxSpeed: 45, minSpeed: 0, accel: 30, boostSpeed: 110, pitchRate: 0.9, yawRate: 0.9, rollRate: 1, alignRate: 1.2 });
/** The Carrier's legs round you (see course.js): shorter than the Dreadnought's, closer in and turning a little faster. */
const CARRIER_COURSE = Object.freeze({ about: true, reach: 480, round: (65 * Math.PI) / 180, moved: 1000, run: 42, turn: 22, slow: 12, swing: 200, wide: 60, deck: Object.freeze([60, 40, 220]), heel: 0.04 }); // it comes about between legs, level, as the Arsenal does; a long `moved`, so a pilot can fly round it to its far bay
/** How tough the marker is that a cruiser over your base lets down (cruiserabove.js), before the sector's growth: some two seconds of the plainest gun of yours (what a gun of the base's does to it: baseguns.js MARKER_FIRE). */
export const MARKER_HULL = 100;
/** The Dreadnought's legs round you (see course.js and dreadnought.js sail): long and slow, turning wide. */
const DREADNOUGHT_COURSE = Object.freeze({ reach: 580, round: (70 * Math.PI) / 180, moved: 560, run: 38, turn: 25, slow: 12, swing: 200, wide: 60, deck: Object.freeze([60, 140, 230]) });
/**
 * The prison barge's: the longest of all, and the widest, round you and past you (see course.js and bargefight.js). Her legs end well
 * past her own length off you, or her prows would come round through you. What of it is her hull's own size follows bargelayout.js. And how she flies while she turns her bow in on you.
 */
const BARGE_COURSE = Object.freeze({ about: true, heel: 0.04, reach: BARGE_REACHES + 294, round: 0.8, moved: 500, run: 34, turn: 14, slow: 10, swing: 31.4 * BARGE_UNIT, wide: 35.7 * BARGE_UNIT, deck: Object.freeze([35.7, 22.9, 71.4].map((v) => v * BARGE_UNIT)),
  among: Object.freeze({ long: BARGE_REACHES, wide: 37.7 * BARGE_UNIT, over: 45.7 * BARGE_UNIT, under: 27.1 * BARGE_UNIT, berth: 40, comes: 60, haste: Object.freeze({ most: 90, turns: 2, beyond: 1250, over: 250, soon: 3 }) }) }); // (the hanging drum lowest, her masts highest)
const BARGE_TURN_IN = Object.freeze({ speed: 14, heel: 0.05 });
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
  // Met only over a planet, in a pair (see grazer.js): a strafer's speed and burst, quicker on its controls, to follow the
  // ground, and thin: no shield, and a clean burst from above ends it.
  grazer: {
    class: 'light', hull: 30, shield: 0, fireInterval: 0.12,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 95, minSpeed: 20, pitchRate: 2.6, yawRate: 2.2, rollRate: 3.4, alignRate: 4 },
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
  // Met only over a planet, where it keeps one site (see warden.js): a gunboat's fire in bursts from behind a plough that
  // stops what comes from ahead, so less hull; its long guns shoot truer, and land on whoever flies straight. It hovers (`hovers`: it flies the space step over a planet, with no stall).
  warden: {
    class: 'armoured', hull: 100, shield: 20, fireInterval: 0.14, boltDamage: 1.5, boltSpeed: 300, spread: 1, hovers: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 50, minSpeed: 0, accel: 30, pitchRate: 0.35, yawRate: 0.35, rollRate: 0.8, alignRate: 1.5 },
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
  // The Hegemony's destroyer (destroyer.js): its plates and what is shot off it are there and in pieces.js, its flight in destroyerhegemony.js.
  destroyerhegemony: { class: 'armoured', big: true, hull: DESTROYERS.hegemony.hull, shield: DESTROYERS.hegemony.shield, fireInterval: Infinity, hovers: true, holds: true, untaken: true, flight: DESTROYERS.hegemony.flight }, // (holds: a body's pull would stall a hull that follows its nose so late; untaken: the Bloom takes none, nor wakes its wreck)
  destroyercompact: { class: 'armoured', big: true, hull: DESTROYERS.compact.hull, shield: DESTROYERS.compact.shield, fireInterval: Infinity, hovers: true, holds: true, untaken: true, flight: DESTROYERS.compact.flight }, // (its attacks: destroyercompact.js)
  tetherarm: { class: 'armoured', hull: 50, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  carrier: {
    class: 'armoured', big: true, shield: 150, fireInterval: Infinity, // its hull and knee: boss.js BOSS_FORMS
    holds: true, // its engines hold it against the bodies' pull, which would stall a hull that follows its nose so late
    arrives: Object.freeze({ near: 750, far: 1000, room: 230 }), // the whole of it in view
    course: CARRIER_COURSE, // see course.js
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 42, minSpeed: 4, accel: 7, pitchRate: 0.12, yawRate: 0.16, rollRate: 0.2, alignRate: 1.2 }, // it goes where it points: a turn never slides it sideways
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
    course: Object.freeze({ about: true, reach: 320, round: (85 * Math.PI) / 180, moved: 500, run: 35, turn: 18, slow: 12, wide: 40, heel: 0.09 }), // see course.js: it comes about between legs, heeling `heel` radians into a turn
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 38, minSpeed: 4, accel: 7, pitchRate: 0.18, yawRate: 0.17, rollRate: 0.25, alignRate: 1.2 }, // it goes where it points: a turn never slides it sideways
  },
  frame: { class: 'armoured', big: true, hull: 300, shield: 0, fireInterval: Infinity, guard: true, flight: FLIGHT_DEFAULTS },
  hatch: { class: 'armoured', big: true, hull: 90, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  rockets: { class: 'armoured', big: true, hull: 110, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // The Ironmaw: a mining engine that lumbers after you, its front on you (see the Ironmaw's design, and
  // ironmawfight.js). At its bow, which opens for it, an intake (a gravity well, see wells.js) pulls into its maw within a cone off its nose, dragging rocks
  // and hulks in and chewing up what reaches its bite; a shrapnel `spew` from its maw (see the world's spew; its
  // phases give its clock), more for what it has chewed; and its crusher `jaws` (see jawsClock and the world's slam).
  ironmaw: {
    class: 'armoured', big: true, hull: 2000, shield: 200, fireInterval: Infinity, knee: 0.024,
    // It never stands (see ai.js ironmaw): it trudges round you at `trudge`, its front on you, and `haul.every` seconds
    // its engines roar and it hauls in at `haul.speed` for `haul.time`, stopping `haul.short` inside its phase's range.
    holds: true, // its engines hold it against the bodies' pull, which at its rim is nearly all its thrust
    trudge: 8, haul: Object.freeze({ every: 12, time: 4, speed: 25, short: 90 }),
    well: Object.freeze({ strength: 16, core: 60, reach: 350, at: 'maw', cone: (50 * Math.PI) / 180, drift: 25, bite: 40 }),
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
    well: Object.freeze({ strength: 6, core: 20, reach: 220, at: 'maw', cone: (60 * Math.PI) / 180, drift: 60, bite: 8, most: 6, hold: 6 }),
    spew: Object.freeze({ reach: 260, cone: (45 * Math.PI) / 180, count: 4, chew: 2, most: 8, fan: (6 * Math.PI) / 180, speed: 300, damage: 6, life: 1.2, tell: 0.8 }),
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 75, minSpeed: 0, accel: 40, pitchRate: 1.5, yawRate: 1.4, rollRate: 2, alignRate: 2 }, // a cruising ship outflies it to a drop
  },
  // One of the Ironmaw's two blade launchers, a flank each (see ironmawfight.js): armoured, broken like any part, half of
  // what hits it passing to the hull as well (`passes`); the gear beside it jams it.
  launcher: { class: 'armoured', big: true, hull: 220, shield: 0, fireInterval: Infinity, passes: 0.5, flight: FLIGHT_DEFAULTS },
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
  deckgun: { class: 'armoured', big: true, hull: 55, shield: 0, fireInterval: 0.9, twin: true, flight: FLIGHT_DEFAULTS }, // a carrier's, on its flight deck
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
  // A command crawler's flare racks and guns (see warcrawler.js, which says what each takes and does).
  crawlerrack: { class: 'armoured', big: true, hull: 120, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  crawlergun: { class: 'armoured', big: true, hull: 90, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  lampgun: { class: 'armoured', big: true, hull: 125, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  breech: { class: 'structure', big: true, hull: 630, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  keellens: { class: 'structure', big: true, hull: 420, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // (the lens under a Vigil that fires on your base)
  recoilram: { class: 'structure', big: true, hull: 310, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // A navy's satellite over a planet (rivalsat.js; its plan says how much hull each has): all of it, its dish, and what has to be broken.
  rivalsat: { class: 'structure', big: true, untargeted: true, hull: 1, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  satdish: { class: 'structure', big: true, hull: 70, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  satheart: { class: 'structure', big: true, hull: 260, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // The Crescent's (see crescent.js): a winch that throws a line, and the gate at its stern.
  linewinch: { class: 'armoured', big: true, hull: 190, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // …and a navy's as it leads a wave (see cruiserwave.js), as the Crescent below.
  vigil: { class: 'structure', big: true, untargeted: true, hull: 1, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  bombard: { class: 'structure', big: true, untargeted: true, hull: 1, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  crescent: { class: 'structure', big: true, untargeted: true, hull: 1, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // the ship itself, on no list of enemies: what your fire wears down (its plan says how much), and never locks
  hornpeak: { class: 'armoured', big: true, hull: 70, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // the end of a horn, its beam's; and one of its lower engines
  sterndrive: { class: 'armoured', big: true, hull: 100, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // The rogues' cruiser (see roguecruiser.js), and what can be shot off it: each part's hull is its share of the ship's.
  sheath: { class: 'structure', big: true, untargeted: true, hull: 1, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  sheathfin: { class: 'armoured', big: true, hull: 91, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  sheathgun: { class: 'armoured', big: true, hull: 52, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  sheathpoint: { class: 'armoured', big: true, hull: 91, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  sheathpeak: { class: 'armoured', big: true, hull: 32, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  sheathengine: { class: 'armoured', big: true, hull: 117, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  sterngate: { class: 'armoured', big: true, hull: 120, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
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
  // A Carrier's bridge, bare once its third stage drops the shutters: it never breaks, and passes what lands on it on.
  bridge: { class: 'armoured', big: true, hull: 1, shield: 0, fireInterval: Infinity, relay: 1, weak: 1.5, flight: FLIGHT_DEFAULTS },
  // The Devilfish: a great horned ray that wheels round you and never stops (see devilfishfight.js); its horns, its outer wings
  // and its tail can be shot off it, and guard nothing. It flies by a rule of its own (devilfishflight.js), and `flight` says how fast.
  devilfish: {
    class: 'creature', big: true, hull: 1780, shield: 0, fireInterval: Infinity, knee: 0.0142, creature: true,
    holds: true, // it is flown clear of the bodies' pull
    arrives: Object.freeze({ near: 700, far: 900, room: 260 }), // the whole of it in view
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 170, minSpeed: 90, accel: 90, boostSpeed: 280, boostMax: 1000, boostMinStart: 1, pitchRate: 1, yawRate: 1, rollRate: 2.4, alignRate: 4 },
  },
  rayhorn: { class: 'creature', big: true, hull: 240, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  raywing: { class: 'creature', big: true, hull: 130, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  raytail: { class: 'creature', big: true, hull: 100, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // The Gate, the story's last boss: a ring that has swallowed three warships (see gatefight.js). Its bows, great guns, hoods, horns and
  // petals can be shot off it, guard nothing, and pass its hull half of what they take (its hoods three quarters); its eye and its heart are its hull, and softer.
  greatgate: {
    class: 'creature', big: true, hull: 10100, shield: 0, fireInterval: Infinity, knee: 0.012, creature: true,
    holds: true, // its engines hold it against the bodies' pull
    arrives: Object.freeze({ near: 1500, far: 1900, room: 900 }), // the whole of it in view
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 170, minSpeed: 0, accel: 80, boostSpeed: 420, boostMax: 1000, boostMinStart: 1, pitchRate: 0.4, yawRate: 0.4, rollRate: 0.6, alignRate: 1 },
  },
  gatebow: { class: 'armoured', big: true, hull: 420, shield: 0, fireInterval: Infinity, passes: 0.5, flight: FLIGHT_DEFAULTS },
  gategun: { class: 'armoured', big: true, hull: 300, shield: 0, fireInterval: Infinity, passes: 0.5, flight: FLIGHT_DEFAULTS },
  gatehood: { class: 'creature', big: true, hull: 260, shield: 0, fireInterval: Infinity, passes: 0.75, flight: FLIGHT_DEFAULTS },
  gatehorn: { class: 'creature', big: true, hull: 420, shield: 0, fireInterval: Infinity, passes: 0.5, flight: FLIGHT_DEFAULTS },
  gatepetal: { class: 'creature', big: true, hull: 160, shield: 0, fireInterval: Infinity, passes: 0.5, flight: FLIGHT_DEFAULTS },
  gateeye: { class: 'creature', big: true, hull: 1, shield: 0, fireInterval: Infinity, relay: 1, weak: 1.2, flight: FLIGHT_DEFAULTS },
  gateheart: { class: 'creature', big: true, hull: 1, shield: 0, fireInterval: Infinity, relay: 1, weak: 1.5, flight: FLIGHT_DEFAULTS },
  // The Storm Fort: a ring round a keep that holds its ground, turning (see stormfortfight.js); its great coils (its
  // guards) and its spear guns stand on the ring.
  stormfort: {
    class: 'structure', big: true, hull: 1400, shield: 0, fireInterval: Infinity, knee: 0.018, free: 0.004,
    holds: true, // its engines hold it against the bodies' pull
    arrives: Object.freeze({ near: 800, far: 950, room: 270 }), // the whole of it in view
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 12, minSpeed: 0, accel: 6, pitchRate: 0.2, yawRate: 0.2, rollRate: 0.3, alignRate: 0.6 },
  },
  stormcoil: { class: 'structure', big: true, hull: 160, shield: 0, fireInterval: Infinity, guard: true, flight: FLIGHT_DEFAULTS },
  speargun: { class: 'structure', big: true, hull: 80, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  stormrod: { class: 'structure', moored: true, hull: 45, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // one of its walls', which flies as the wall has it (stormwall.js)
  // The Organ: a fort that is a bank of horns, which holds its ground, its face to you, and comes after you when you are
  // far off (organfight.js); its hull and knee are its form's (boss.js BOSS_FORMS). Its turrets, which fire in turns, and the sound
  // satellites, each with a small cannon, guard nothing.
  organ: {
    class: 'structure', big: true, shield: 0, fireInterval: Infinity,
    holds: true, // its engines hold it against the bodies' pull
    arrives: Object.freeze({ near: 800, far: 950, room: 360 }), // the whole of it in view
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 12, minSpeed: 0, accel: 12, pitchRate: 0.1, yawRate: 0.2, rollRate: 0.2, alignRate: 0.5, climbMost: (25 * Math.PI) / 180 },
  },
  organgun: { class: 'structure', big: true, hull: 70, shield: 0, fireInterval: 0.2, boltSpeed: 340, spread: 0.6, flight: FLIGHT_DEFAULTS }, // one bolt on its turn, whatever this says, and well aimed
  organsat: { class: 'structure', big: true, hull: 90, shield: 0, fireInterval: 6, boltDamage: 4, spread: 0.6, flight: FLIGHT_DEFAULTS },
  organbay: { class: 'structure', big: true, hull: 1, shield: 0, fireInterval: Infinity, relay: 1, weak: 1.5, flight: FLIGHT_DEFAULTS }, // the bay in its keel, open: a hit in it is a hit on the fort, and more
  // The prison barge, the rogues' own: a hull as long as a capital that runs past you on slow legs and turns its bow in for its
  // scrap guns (bargefight.js); its hull and knee are its form's (boss.js BOSS_FORMS). Its rocket drums, the emitter of its holding
  // beam and its three banks of scrap guns guard nothing, and each lost is lost for good.
  barge: {
    class: 'armoured', big: true, shield: 0, fireInterval: Infinity,
    holds: true, // its engines hold it against the bodies' pull
    arrives: Object.freeze({ near: 900, far: 1050, room: BARGE_REACHES }), // the whole of it in view
    course: BARGE_COURSE,
    turnsIn: BARGE_TURN_IN,
    girth: 21.4 * BARGE_UNIT, // the room she steers round rocks by: by her length she would shy at every one half a kilometre off, all the time, and never fly the leg she chose
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 40, minSpeed: 4, accel: 9, pitchRate: 0.1, yawRate: 0.14, rollRate: 0.2, alignRate: 0.8 },
  },
  rocketdrum: { class: 'structure', big: true, hull: 130, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  catchbeam: { class: 'structure', big: true, hull: 170, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  scrapbank: { class: 'structure', big: true, hull: 110, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // Its guards (organwave.js): the Fork, light and quick, flies as a strafer, both its guns together; the Anvil, heavy and
  // slow, as a gunboat, its belly turret throwing one great shell at a time, slow enough to turn out of the way of.
  fork: {
    class: 'light', hull: 35, shield: 0, fireInterval: 1.5, boltDamage: 3, twin: true, spread: 0.6,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 100, minSpeed: 20, pitchRate: 1.9, yawRate: 1.8, rollRate: 2.4, alignRate: 2.5 },
  },
  anvil: {
    class: 'armoured', hull: 90, shield: 30, fireInterval: 6, boltDamage: 8, boltRadius: 1.4, boltSpeed: 150, spread: 0.8,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 50, minSpeed: 10, pitchRate: 0.9, yawRate: 0.8, rollRate: 1.2, alignRate: 1.5 },
  },
  // The Ghost: a fighter 54 long that dogfights you and hides (see ghostfight.js); its nose guns, engines, tail gun and
  // veil masts can be shot off it, and guard nothing.
  ghost: {
    class: 'armoured', big: true, hull: 950, shield: 200, fireInterval: Infinity, knee: 0.0068, free: 0.0125,
    holds: true, // it is flown clear of the bodies' pull
    arrives: Object.freeze({ near: 500, far: 700, room: 60 }),
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 68, minSpeed: 12, accel: 42, boostSpeed: 135, pitchRate: 0.85, yawRate: 0.85, rollRate: 1.8, alignRate: 1.6, boostDrain: 30, boostRefill: 16, boostMinStart: 15 },
  },
  nose: { class: 'armoured', big: true, hull: 110, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  drive: { class: 'armoured', big: true, hull: 40, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  tailgun: { class: 'armoured', big: true, hull: 50, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  veilmast: { class: 'armoured', big: true, hull: 90, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  falseghost: { class: 'armoured', big: true, moored: true, hull: 1, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // an image of it, which flies as it does (ghostfalse.js)
  // The ovarch: a creature that hangs off the player, its maw on them, birthing needlefin shoals from its sac. Its
  // carapace plates each cover a gland (its guards), which is hidden under the plate until the plate breaks.
  ovarch: {
    class: 'creature', big: true, hull: 1420, shield: 0, fireInterval: Infinity, knee: 0.02, creature: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 20, minSpeed: 0, accel: 10, pitchRate: 0.35, yawRate: 0.35, rollRate: 0.5, alignRate: 0.8 },
  },
  plate: { class: 'armoured', big: true, hull: 140, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // The maelstrom: an armoured warship whose bow is three arms round a black energy ball, its containment clamps (its
  // guards) on them. It holds its ground with its bow on you and breathes out straight beams (maelstromfight.js), its
  // black orbs circling its prongs (see debris.js).
  maelstrom: {
    class: 'armoured', big: true, hull: 1700, shield: 0, fireInterval: Infinity, knee: 0.022,
    debris: ORBS,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 8, minSpeed: 0, accel: 4, pitchRate: 0.25, yawRate: 0.25, rollRate: 0.2, alignRate: 0.5, climbMost: (45 * Math.PI) / 180 },
  },
  clamp: { class: 'armoured', big: true, hull: 150, shield: 0, fireInterval: Infinity, guard: true, flight: FLIGHT_DEFAULTS },
  gland: { class: 'creature', big: true, hull: 120, shield: 0, fireInterval: Infinity, guard: true, flight: FLIGHT_DEFAULTS },
  // The prism: three warships locked round one great lance (gen/warships/prism.js), that hangs off the player, its bow to
  // them (see prismfight.js). Between its lances it glides: `glide.round` radians round you, at most `glide.speed`, for at
  // most `glide.most` seconds.
  // A prism shatters, in a phase that `shatters`, into a ship of each role of `into` (see shatter.js for the rule).
  prism: {
    class: 'structure', big: true, hull: 1620, shield: 0, fireInterval: Infinity, knee: 0.0425, free: 0,
    shatter: Object.freeze({ into: Object.freeze(['lancer', 'guard', 'splinter']), fuse: 20, whole: 8, meet: 6, line: 0.06, kick: 30 }),
    arrives: Object.freeze({ near: 670, far: 920, room: 210 }), // the whole of it in view
    glide: Object.freeze({ round: Math.PI / 3, speed: 70, most: 12 }),
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 70, minSpeed: 0, accel: 35, pitchRate: 0.28, yawRate: 0.28, rollRate: 0.3, alignRate: 0.6 },
  },
  // The three ships a prism comes apart into: no hull of their own, as each takes its share of its boss's as it breaks off
  // (see the world's shatterBoss), and hardens on it as their boss does.
  lancer: { class: 'structure', big: true, shield: 0, fireInterval: Infinity, flight: PRISM_SHIP_FLIGHT },
  splinter: { class: 'structure', big: true, shield: 0, fireInterval: Infinity, flight: PRISM_SHIP_FLIGHT },
  guard: {
    class: 'structure', big: true, shield: 0, fireInterval: Infinity, // it is where it must be, fast
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 160, minSpeed: 0, accel: 120, boostSpeed: 160, pitchRate: 1.4, yawRate: 1.4, rollRate: 1.4, alignRate: 1.6 },
  },
  // The Swarm (see droneswarm.js): hundreds of drones, which are no ships, flown by three command drones and a fourth that hides till they are down, which are its
  // bodies; it flies and fires them all. `swarm`: a formation is made for it as it spawns (see the world's spawnBoss).
  droneswarm: {
    class: 'structure', big: true, hull: 600, shield: 0, fireInterval: Infinity, knee: 0.033, free: 0.03, swarm: true,
    bodies: Object.freeze({ into: 'commanddrone', last: 'flagdrone', at: Object.freeze([[-90, 0, 0], [0, 40, 0], [90, 0, 0]].map(Object.freeze)) }),
    arrives: Object.freeze({ near: 350, far: 400, room: 230 }), // near, for its launch ship (400 long) to fill the view
    flight: FLIGHT_DEFAULTS,
  },
  // A command drone: it hardens and seals as a boss does (a seal at half), and flies as its formation has it.
  commanddrone: { class: 'armoured', big: true, moored: true, hull: 200, shield: 0, fireInterval: Infinity, knee: 0.07, free: 0.05, marks: Object.freeze([0.5]), flight: FLIGHT_DEFAULTS },
  // The fourth: bigger, armoured, and it flies the warship the drones make round it.
  flagdrone: { class: 'armoured', big: true, moored: true, hull: 385, shield: 0, fireInterval: Infinity, knee: 0.025, free: 0.02, marks: Object.freeze([0.5]), flight: FLIGHT_DEFAULTS },
  // One of the Compact's destroyer's (deckdrones.js, which flies it and fires): any one explosive hit takes it `whole`; shot down it is nobody's kill (`uncounted`: no score, log, drop or food), for it comes back. The Bloom can't have it (`untaken`).
  deckdrone: { class: 'armoured', moored: true, whole: 'explosive', uncounted: true, untaken: true, unleaned: true, hull: 62, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // A mirror plate: it turns your side's unguided shots back as they meet it (`reflect`, see reflect.js), and breaks.
  reflector: { class: 'armoured', big: true, hull: 48, shield: 0, fireInterval: Infinity, reflect: Object.freeze({ takes: 0.25, damage: 0.6, spread: 0.5, life: 1.6 }), flight: FLIGHT_DEFAULTS },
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
  // The Bloom's flyers (see bloomflyers.js): each 1.2 times a gunboat's length, tougher than a frigate and less so than a gunboat. They
  // hover (`hovers`: they slide, and fly the space step over a planet), and turn slowly.
  striker: {
    class: 'creature', hull: 110, shield: 0, fireInterval: Infinity, creature: true, hovers: true, boltSpeed: STRIKER.speed,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 58, minSpeed: 0, accel: 34, pitchRate: 0.75, yawRate: 0.75, rollRate: 1, alignRate: 1.5, climbMost: 1.3 },
  },
  gunner: {
    class: 'creature', hull: 140, shield: 0, fireInterval: 1 / 15, boltDamage: 1.5, boltSpeed: 270, boltLook: 'acidfire', spread: 2.5, creature: true, hovers: true,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 62, minSpeed: 0, accel: 34, pitchRate: 0.55, yawRate: 0.55, rollRate: 0.8, alignRate: 1.5, climbMost: 1.3 },
  },
  shutter: {
    class: 'creature', hull: 100, shield: 0, fireInterval: Infinity, creature: true, hovers: true, boltSpeed: SHUTTER.speed,
    flight: { ...FLIGHT_DEFAULTS, maxSpeed: 48, minSpeed: 0, accel: 45, pitchRate: 0.9, yawRate: 0.9, rollRate: 1.2, alignRate: 1.5, climbMost: 1.3 },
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
  airfield: { class: 'structure', big: true, hull: 320, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // (its fighters and the guns beside it are its attack: see airfield.js)
  generator: { class: 'structure', big: true, hull: 200, shield: 40, regenRate: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // (an enemy's, whose shield never mends; your base's: baseguns.js OWN_SHIELD)
  reactor: { class: 'structure', big: true, hull: 440, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // a yard's, which feeds the guns on a hull's back (its hull there: see yards.js)
  flak: FLAK_STATS,
  spitter: { ...FLAK_STATS, class: 'creature', creature: true },
  burner: { class: 'structure', big: true, hull: 190, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // its fire is landingforce.js's
  walkerknee: { class: 'structure', big: true, hull: 160, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // a great walker's, and its core (see walkerfight.js, which stands them and fires for them)
  walkergun: { class: 'structure', big: true, hull: 60, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  walkercore: { class: 'structure', big: true, hull: 720, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  divergun: { class: 'structure', big: true, hull: 160, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // a diving warship's gun houses, and its core (see diverfight.js, likewise)
  divercore: { class: 'structure', big: true, hull: 720, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  fortfan: { class: 'structure', big: true, hull: FORT.fans[0].hull, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // a sky fortress's fans, guns and core (see fortfight.js, likewise)
  fortgun: { class: 'structure', big: true, hull: 90, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  fortcore: { class: 'structure', big: true, hull: FORT.core.hull, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  // The ground defenses: each acts through `act` (see the world), so none fires bolts.
  fieldgun: { class: 'structure', big: true, hull: 90, shield: 0, fireInterval: FIELD_GUN.every, boltDamage: FIELD_GUN.damage, boltSpeed: FIELD_GUN.speed, boltRadius: 1.1, spread: 0.004, flight: FLIGHT_DEFAULTS }, // your base's alone (see baseguns.js)
  battery: { class: 'structure', big: true, hull: 130, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  beamtower: { class: 'structure', big: true, hull: 150, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  mortar: { class: 'structure', big: true, hull: 120, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  popup: { class: 'structure', big: true, hull: 60, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  flakbattery: { class: 'structure', big: true, hull: 100, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  rocketcarrier: { class: 'structure', big: true, hull: 140, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  repairrig: { class: 'structure', big: true, hull: 130, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  smokegun: { class: 'structure', big: true, hull: 120, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  pointdef: { class: 'structure', big: true, hull: 90, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS },
  radar: { class: 'structure', big: true, hull: 100, shield: 0, fireInterval: Infinity, calls: true, flight: FLIGHT_DEFAULTS },
  // A convoy's vehicles (see gen/convoys.js): an armoured truck, a train's rail car, and the alien world's crawling sac.
  // The world drives each along its road (see sim/convoys.js); none fires (a flak gun rides the last).
  vehicle: CONVOY_STATS, // an attacker's on your base's ground (see vehicles.js)
  truck: CONVOY_STATS,
  railcar: CONVOY_STATS,
  crawler: { ...CONVOY_STATS, class: 'creature', creature: true },
  // A hive `sends` its spores at you while it stands (see the world's brood act).
  hive: HIVE_STATS,
  eggsac: HIVE_STATS,
  shellpod: { class: 'creature', moored: true, hull: 240, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // the Bloom's, that falls on your base and opens there, held as basepods.js has it…
  bell: { class: 'creature', moored: true, hull: 60, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // …and a soldier out of one, which packs.js moves and fires for
  bulwark: { class: 'creature', moored: true, hull: 180, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // …and what goes ahead of a pack of them, in the place of four (bulwark.js)
  digger: { class: 'creature', moored: true, hull: 150, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // …and what goes under the wall, in the place of three (digger.js)
  skyguard: { class: 'creature', moored: true, hull: 310, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // …and what plants itself behind them, its gun for the sky, in the place of three (skyguard.js)
  marker: { class: 'structure', moored: true, blast: 0.5, hull: MARKER_HULL, shield: 0, fireInterval: Infinity, flight: FLIGHT_DEFAULTS }, // what a cruiser over your base lets down over its mark, held as that has it (cruiserabove.js); wide but light, it goes up as one of half its size (`blast`)
  // The hostile satellites stand outside the waves, `moored`: held where they stand in space, never counted toward
  // MAX_ENEMIES. A role that `calls` speeds the reinforcements while it stands (the radar dish on a surface too).
  relay: { class: 'structure', big: true, hull: 75, shield: 15, fireInterval: Infinity, calls: true, moored: true, flight: FLIGHT_DEFAULTS },
  tender: { class: 'structure', big: true, hull: 60, shield: 10, fireInterval: Infinity, moored: true, flight: FLIGHT_DEFAULTS },
  // The Bloom's growth creeping over a wreck it claims (the creature expansion, §1; see wake.js and the world's
  // beginClaim): held where the wreck is (`moored`, so outside the field's room), gunless, its toughness set by the
  // wreck's (HUSK_SHARE); its `creep` runs 0 to 1, and at 1 the wreck rises. A `growth`: it pays and drops nothing.
  husk: { class: 'creature', hull: 1, shield: 0, fireInterval: Infinity, creature: true, moored: true, growth: true, flight: FLIGHT_DEFAULTS },
};
// Each with every field any of them has, undefined where it has none, in one order, so that they are all laid out alike: the step reads a few of these fields of every ship many times
// over, each ship of another role, and an engine reads a field several times faster of things laid out alike.
const NO_STATS = Object.fromEntries(Object.values(ROLE_STATS).flatMap(Object.keys).map((field) => [field, undefined]));
for (const role of Object.keys(ROLE_STATS)) ROLE_STATS[role] = { ...NO_STATS, ...ROLE_STATS[role] };

const AIM_TRACK = 8;           // per second: an unlocked aim keeps up with the player, so only the lock can be dodged
const SNIPER_AHEAD = 300;      // a sniper's station: this far ahead of the player…
const SNIPER_SIDE = 200;       // …and this far to one side
const LAY_AHEAD = 200;         // a minelayer crosses the player's path this far ahead of them…
const LAY_SIDE = 130;          // …from this far out on one side to as far out on the other
export const LAY_TIME = 4;     // it lays for this long, a mine every MINE_GAP
export const MINE_GAP = 0.9;
export const RUN_UP = 8;       // at most this long flying to the start of a pass
export const FRIGATE_RELOAD = Object.freeze([5, 7]); // seconds between a frigate's launches
const FRIGATE_KEEPS = Object.freeze([300, 450]), FRIGATE_REACH = 600;
const FRIGATE_BOMBS = Object.freeze([150, 250]); // one sent at your base keeps this near what it goes for, inside what its shells reach (see basefight.js RAIDS)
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
const TURN_TRACK = 3;          // per second: how fast its read of the player's turn follows it (see readTurn)
/** A battle fleet's Aegis flies as fast as this, to keep by the frigate it shelters (75 at most, and it slows to aim its lance): at its own 70 it falls behind. */
const FLEET_AEGIS_FLIGHT = Object.freeze({ ...ROLE_STATS.aegis.flight, maxSpeed: 100 });
/** The flight a ship flies by this step: its role's, a rival's own ship's (its `params`, see the world's addRival) as a base attack's dropship's (see lander.js limp), a battle fleet's Aegis's, or one's with an engine shot off (pieces.js). */
export const flightOf = (ship) => (ship.role === 'rival' || ship.lander ? ship.params : ship.role === 'ghost' ? ghostFlight(ship, ROLE_STATS.ghost.flight)
  : ship.role === 'aegis' && onDuty(ship) ? FLEET_AEGIS_FLIGHT : ship.role === 'barge' && ship.ai.course.flies ? ship.ai.course.flies : ship.pieces?.flight ?? ROLE_STATS[ship.role].flight); // (pieces: an engine shot off, pieces.js)
const TURRET_RANGE = 500;
const RAID_TURNS = 4; // s: one sent at your base that you hit turns on you for this long
const TOWER_REACH = 130; // how far out the foot of your base's tower is met, for a dropship that has come for it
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
const FLAK_FIRST = 3; // a carrier's hull flak first speaks this long after it arrives
/**
 * A carrier's hull flak: a shell from one of the four guns on its hull (every its phase's `flak`) at a player at most
 * `reach` off its hull, for where they will be `tell` later if they fly on. It bursts there then, its warning ring drawn there
 * till it does: all in its `blast` take up to `damage` (times the damage scale). It has no fuse, so one who turns off
 * the ring is clear of it, and one who flies on, or sits still, is not. It reaches past where its last stand holds.
 */
export const HULL_FLAK = Object.freeze({ tell: 0.95, reach: 650, blast: 22, damage: 10 });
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
export const LAST_STAND = Object.freeze({ every: 6, course: Object.freeze({ ...CARRIER_COURSE, reach: 645, round: (25 * Math.PI) / 180, moved: 1100, run: 40, turn: 16 }) });
/** A carrier's keel mines, its later forms': three out of its belly every `every`, while you are under it, this `wide` and `long` of its middle. */
export const KEEL_MINES = Object.freeze({ every: 14, count: 3, wide: 70, long: 230 });
const LIES_OFF = 200;  // nearer than this a carrier in its second stage holds its leg, not side-on
const BAY_REACH = 150; // a carrier's escorts keep this near a standing bay of its
/**
 * The Ironmaw's railgun (a capacitor-charged weapon: see charge.js), its first charge `first` after it arrives, a
 * charge of `time` with every bank standing and a `lock` before the shot; the shot reaches `reach`, hurting within
 * `width` for `damage` (times the damage scale; see the world's fireRail).
 */
export const RAIL = Object.freeze({ first: 4, time: 6, lock: 0.8, reach: 1500, width: 5, damage: 100 });
export const LAUNCH_FIRST = 6; // it launches its first shock machine this long after it arrives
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
const GLIDE_BRAKE = 0.8;       // a gliding prism brakes for its spot on this share of its acceleration, so it does not pass it
const _side = new Vector3();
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
const CLEAR_FOR = 1.4, ESCAPE_REST = 0.045; // Over the ground by more than it flies in this many seconds, all along its straight path (to its goal, if that is nearer), a way out found is good for this long: the forecast is the dearest thing a ship over ground does.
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
/** How long each role that flies attack runs fires on one, and circles between them: a Fork's guns are slow, so it holds its runs longer. */
const RUNS = Object.freeze({ strafer: Object.freeze({ burst: STRAFER_BURST_TIME, circles: STRAFER_ORBIT }), fork: Object.freeze({ burst: 3.1, circles: Object.freeze([1.5, 3]) }) });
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
const _way = new Vector3();
const _course = new Vector3();
const _maw = new Vector3();
const _nose = new Vector3();
const _mawAt = new Vector3();
const _off = new Vector3();
const _near = [];

/** How fast `ship`'s shots fly: its kit primary's (see kits.js), else its role's bolt, else an enemy bolt's. */
const boltSpeed = (ship, sim) => ship.kit?.primary?.shot.speed ?? ROLE_STATS[ship.role].boltSpeed ?? sim.tuning.enemyBoltSpeed;

/** Where to aim so a projectile at `speed` meets the target; null if it can't. `targetVel` is relative to the shooter; `leap`: how much of its way a jump will save it. */
export function leadTarget(shooterPos, targetPos, targetVel, speed, out, leap = 0) {
  const dx = targetPos.x - shooterPos.x, dy = targetPos.y - shooterPos.y, dz = targetPos.z - shooterPos.z;
  const a = targetVel.lengthSq() - speed * speed;
  const b = 2 * (dx * targetVel.x + dy * targetVel.y + dz * targetVel.z) - 2 * speed * leap;
  const c = dx * dx + dy * dy + dz * dz - leap * leap;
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
const STILL = Object.freeze(new Vector3());
const _spin = new Vector3();
const _across = new Vector3();
const _apart = new Vector3();

/**
 * Where to aim so a projectile at `speed` meets a target turning steadily: its velocity turning at the rate and about
 * the axis its acceleration `targetAccel` turns it now (both absolute), so it flies a circle. The first time within
 * CURVE_HORIZON at which the shot could be where the target is (found every CURVE_SCAN, then halved down), and the
 * target's place then. A target that isn't turning gets the straight lead (see leadTarget); null when it can't be met.
 * `carried`: the shooter's own velocity, for a shot that flies on with it: taken off the aim, straight, as only the target turns.
 */
export function leadCurve(shooterPos, targetPos, targetVel, targetAccel, speed, out, carried = STILL) {
  const w = turnRate(targetVel, targetAccel);
  if (w < 1e-6) return leadTarget(shooterPos, targetPos, _apart.copy(targetVel).sub(carried), speed, out);
  let lo = 0, hi = 0;
  for (let t = CURVE_SCAN; t <= CURVE_HORIZON + 1e-9; t += CURVE_SCAN) {
    if (curveShort(shooterPos, targetPos, targetVel, w, speed, t, out, carried) <= 0) { hi = t; break; }
    lo = t;
  }
  if (hi === 0) return null;
  for (let k = 0; k < CURVE_HALVES; k++) {
    const mid = (lo + hi) / 2;
    if (curveShort(shooterPos, targetPos, targetVel, w, speed, mid, out, carried) <= 0) hi = mid;
    else lo = mid;
  }
  return curveAt(targetPos, targetVel, w, hi, out).addScaledVector(carried, -hi);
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
const curveShort = (shooterPos, targetPos, targetVel, w, speed, t, out, carried) =>
  curveAt(targetPos, targetVel, w, t, out).addScaledVector(carried, -t).distanceTo(shooterPos) - speed * t;

/** Pitch/yaw toward a world direction in the ship's own frame, banking into the turn; into `out`. */
export function steerToward(flight, worldDir, out = {}) {
  _inv.copy(flight.quaternion).invert();
  _local.copy(worldDir).applyQuaternion(_inv);
  const ahead = -_local.z;
  const yaw = clamp1(Math.atan2(_local.x, ahead) * STEER_GAIN);
  const pitch = clamp1(Math.atan2(_local.y, hypot2(_local.x, ahead)) * STEER_GAIN);
  const rightY = rightOf(flight.quaternion, _right).y;
  out.pitch = pitch;
  out.yaw = yaw;
  out.roll = clamp1((rightY + Math.sin(yaw * BANK)) * 3);
  return out;
}

/** Pitch, yaw and roll that turn `flight` to lie just as `q` does, its roll and all. */
function lineUp(flight, q) {
  _inv.copy(flight.quaternion).invert().multiply(q);
  const gain = (_inv.w < 0 ? -2 : 2) * STEER_GAIN; // the short way round
  return { pitch: clamp1(gain * _inv.x), yaw: clamp1(-gain * _inv.y), roll: clamp1(-gain * _inv.z) };
}

/**
 * Sum of pushes away from rocks, hulks, props and big bodies on the ship's path over the next LOOKAHEAD seconds, and
 * from any obstacles `also` names, each of the same shape (`{ pos, radius }`); and off a capital ship's hull, or a
 * broken one's sections, by their solids (see capital.js hullAvoidance). `round`: the room it asks of
 * rocks, hulks and props to every side: not all its length, for one that is far longer than it is wide and ploughs through rocks.
 */
export function avoidance(ship, sim, out, also = NO_OBSTACLES, round = ship.radius) {
  out.set(0, 0, 0);
  const pos = ship.flight.position, vel = ship.flight.velocity;
  const travel = vel.length() * LOOKAHEAD;
  if (travel < 1e-6) return out;
  _a.copy(vel).multiplyScalar(LOOKAHEAD * 0.5).add(pos);
  _near.length = 0;
  sim.obstacleGrid.query(_a, travel * 0.5 + round + AVOID_MARGIN, _near);
  const lump = sim.space?.rock; // a comet's, among the rocks but under way: weighed wherever it is, for it may be coming at one who hardly moves
  for (const o of _near) if (o !== lump) push(ship, o, out, round);
  if (lump) push(ship, lump, out, round);
  for (const o of sim.bodies) bodyPush(ship, o, out);
  if (sim.space?.kind === 'flare' && shows(sim.space)) flarePush(ship, sim, out);
  for (const o of also) push(ship, o, out, round);
  const low = Math.min(pos.y, pos.y + vel.y * LOOKAHEAD) - (ship.radius + AVOID_MARGIN) * SQRT3;
  for (const cap of sim.solidHulls) if (!(low > cap.roof)) hullAvoidance(ship, cap, LOOKAHEAD, AVOID_MARGIN, AVOID_STRENGTH, out); // by its solids (a capital's or a section's): a sphere would shut its gaps
  if (ship.carrier !== undefined && sim.boss?.role === 'barge' && ship.carrier === sim.boss.id) hullAvoidance(ship, sim.boss, LOOKAHEAD, AVOID_MARGIN, AVOID_STRENGTH, out); // one of her own waves, off a hull as long as hers
  const hauler = sim.gangs?.inWay(ship); // the rogues' (see roguegangs.js); while it lies at its work (of no gang yet: see stir) the ways of one that goes from berth to berth are clear of it (wreckcourse.js)
  if (hauler && (hauler.gang || !ROLE_STATS[ship.role]?.course?.among)) hullAvoidance(ship, hauler, LOOKAHEAD, AVOID_MARGIN, AVOID_STRENGTH, out);
  return out;
}

/** The push off obstacle `o` (`{ pos, radius }`, `velocity` for one under way) on `ship`'s path by it, added to `out` (see avoidance). */
function push(ship, o, out, round) {
  if (o.alive === false) return;
  // In plain numbers, a vector only for a push: every ship weighs every obstacle near it every step, nearly all of
  // them clear of its path.
  const pos = ship.flight.position, vel = ship.flight.velocity, at = o.pos;
  const by = o.velocity, vx = vel.x - (by ? by.x : 0), vy = vel.y - (by ? by.y : 0), vz = vel.z - (by ? by.z : 0);
  const t = Math.max(0, Math.min(1, ((at.x - pos.x) * vx + (at.y - pos.y) * vy + (at.z - pos.z) * vz) / ((vx * vx + vy * vy + vz * vz) * LOOKAHEAD || 1)));
  const ahead = t * LOOKAHEAD;
  const x = vx * ahead + pos.x - at.x, y = vy * ahead + pos.y - at.y, z = vz * ahead + pos.z - at.z; // off it, from the closest point on the path
  const clearance = o.radius + round + AVOID_MARGIN;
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
 * push at its rim. Over your base an enemy keeps out of the planet's `air` too (basespace.js), where nobody could follow it down and it would never be shot.
 */
function bodyPush(ship, o, out) {
  const pos = ship.flight.position, vel = ship.flight.velocity;
  const clearance = o.harm + (o.harm > o.radius ? HEAT_MARGIN : 0) + (o.air && !ship.friendly ? o.air : 0) + ship.radius + AVOID_MARGIN;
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
 * unseen (cloaked, or in a sandstorm or smoke); otherwise (the player is dead) the start point, to loiter there.
 */
export function target(sim) {
  const p = sim.player;
  if (!p.alive) return { position: sim.startPoint, velocity: sim.zero };
  return p.unseen ? { position: sim.lastSeen, velocity: sim.zero } : p.flight;
}

/** What `attack` of a boss's (`ship`, or a part of one) is aimed at: the wingman it is for (see bossquarry.js), where they were last if they are gone, else the target as ever. */
export const attackAim = (ship, sim, attack) => mateOf(ship, attack)?.flight ?? groundMark(ship, sim);
/** What a ground gun is on: on your side the foe it is given (see baseguns.js), a yard's the wingman it is given (yards.js), else the target as ever. */
const groundMark = (ship, sim) => (ship.grounded && (ship.friendly || ship.field) ? sideQuarry(ship, sim)?.flight : null) ?? target(sim);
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
export const QUARRY_ROLES = Object.freeze(['dart', 'strafer', 'grazer', 'rammer', 'gunboat', 'warden', 'frigate', 'reaver', 'tether', 'destroyerhegemony', 'destroyercompact', 'dropship', 'rival', 'fork', 'anvil', ...FLYER_ROLES]);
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
 * old guard while he holds the post for you, if it was after you (see turnsOnGuard); else the
 * ship its quarry is (a wingman, the distress call's freighter, a rival), while that lives and shows. Null when it goes
 * for you or has no quarry.
 */
export function sideQuarry(ship, sim) {
  const d = sim.decoy;
  if (d?.alive && QUARRY_SET.has(ship.role) && !ship.friendly && d.flight.position.distanceTo(ship.flight.position) < d.reach) return d; // yours fools only your foes
  const q = hold(ship)?.quarry, g = sim.helper;
  if (g !== null && g.guarding.left > 0 && turnsOnGuard(ship, g, q, sim)) return g;
  return q && q !== sim.player && q.alive && !q.hidden ? q : null;
}

/** Of the roles that take a quarry, those too big for the old guard to draw off you. */
const HEAVY = new Set(['warden', 'frigate', 'reaver']);
/** Whether small enemy `ship`, that was after you (its quarry `q`), turns on the old guard `g` as he holds the post near it (see guardhelp.js): never a boss, nor one you have terms with. */
const turnsOnGuard = (ship, g, q, sim) => (!q || q === sim.player) && takesQuarry(ship) && !HEAVY.has(ship.role) && !ship.friendly && !ship.terms && !ship.latch
  && g.alive && hostile(ship.side, g.side) && ship.flight.position.distanceTo(g.flight.position) < g.guarding.draws;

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
export const leftToYou = (e) => (Boolean(e.ace) || e.mount?.host.unspoken === true) && !e.friendly;

/**
 * The nearest ship of a side hostile to `ship`'s, or null with none: what an enemy that takes a quarry goes for, and
 * a wingman the Bloom has turned (see wing.js). The player counts (seen and alive) at QUARRY_YOU of their distance (a
 * hunting creature at PREY_YOU, a rider at RIDER_YOU), so it prefers them; then the live wing (in an escort at
 * QUARRY_GUARD of its distance, and in a defend), the freighters (a distress call's, an escort's convoy), a defend's
 * station (at QUARRY_STATION of its distance to its hull's reach), and every other enemy of a
 * hostile side that shows (not hidden), flies free (not a part pinned to its host) and is not fenced off (see the
 * world's makeShip: no boss, add, ground site or hostile satellite), nor a gun of an outpost's (baseguns.js), nor a bounty's ace (see leftToYou). A
 * fenced `ship` fights only your side, so takes no other enemy. A ship still jumping in is no one's quarry yet. An
 * escort on watch (see escort) takes only a ship within ESCORT_REACH of its guard, else none. A rider takes only a
 * ship it may (see rideable). With no one else out, the player or null. Draws nothing.
 * One that keeps note of who hurts it (a warden: see the world's hurt) counts them as nearer (bossquarry.js stung).
 * `spare`: a ship it is kept off (a flight's two on you: see squad.js); one whose `raider` says it `leavesYou` leaves you to the others of its force while there is anyone else (baseraiders.js). A rival with a score to settle goes for whoever
 * they are sworn to before all that, while they show (see swornFoe).
 */
export function pickQuarry(ship, sim, spare = null) {
  const pos = ship.flight.position, p = sim.player, guard = ship.ai?.guard?.alive ? ship.ai.guard.flight.position : null;
  const watched = (w) => !guard || w.flight.position.distanceTo(guard) <= ESCORT_REACH;
  const oath = swornFoe(ship, sim);
  if (oath && oath !== spare) return oath;
  if (ship.raids?.alive && !ship.friendly && !(ship.raids === p && p.unseen) && !(sim.time - ship.spottedAt <= RAID_TURNS)) return ship.raids; // sent at your base itself (see basefight.js), or at what a story's sector says (storystrikes.js), till you hit it
  const habit = ship.flying?.habit, seen = p !== spare && !ship.raider?.leavesYou && p.alive && !p.unseen && hostile(ship.side, p.side) && watched(p);
  if (habit === 'grudge' || habit === 'guardian') {
    const g = habit === 'grudge' ? grudgeOf(ship, sim) : guardOf(ship, sim);
    if (g && g !== spare && (habit === 'grudge' || watched(g))) return g; // an escort on watch guards a wingmate only within its reach
  }
  if (habit === 'hunter' && seen) return p;
  const rider = ship.role === 'rider';
  let best = null, bestD = Infinity;
  const nearer = (w, weight = 1, pad = 0) => {
    if (!w?.alive || arriving(w) || !hostile(ship.side, w.side) || !watched(w) || (rider && !rideable(w, sim, ship))) return;
    const d = Math.max(0, w.flight.position.distanceTo(pos) - pad) * weight * stung(ship, w, sim.time);
    if (d < bestD) [best, bestD] = [w, d];
  };
  if (seen) [best, bestD] = [p, p.flight.position.distanceTo(pos) * stung(ship, p, sim.time) * (rider ? RIDER_YOU : hunts(ship) ? PREY_YOU : QUARRY_YOU)];
  const guarding = sim.station?.alive || sim.freighters.some((f) => f.alive && f.convoy !== undefined);
  for (const w of sim.wing) if (!w.brood?.shut && !w.hidden) nearer(w, w.brood?.shy ?? (guarding ? QUARRY_GUARD : ship.presses ? w.pressShy ?? 1 : 1)); // a brood is small fry, a shut mimic a rock; `pressShy`: see baseships.js
  for (const f of sim.freighters) nearer(f);
  if (sim.station) nearer(sim.station, QUARRY_STATION, sim.station.hull.reach);
  if (ship.presses) nearer(ship.presses, 1, TOWER_REACH); // a dropship over your base, its squad gone (see basedrops.js press)
  // A ship of your side leaves a rival you have terms with (parley.js).
  if (!ship.fenced) for (const e of sim.enemies) if (!e.fenced && !e.ofPost && !leftToYou(e) && !e.hidden && !(e.mount && !e.mount.free) && !(e.terms && ship.friendly)) nearer(e, e.grounded ? QUARRY_ROOTED : 1);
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
 * its own course, with no guns to turn) or a defend's station (a structure), nor the old guard, nor one the Bloom can't have (its role's `untaken`), nor a ship another rider holds. A named pilot it takes as any ship. You it may ride, never take.
 */
export const rideable = (ship, sim, rider) => !ship.freighter && !ship.station && !ship.guard && !ship.stats?.untaken && !sim.enemies.some((e) => e !== rider && e.alive && e.role === 'rider' && e.latch?.host === ship);

/**
 * An enemy that takes a quarry re-picks it every QUARRY_EVERY, and at once when the ship other than you it is on is
 * gone. A distress call's raid is held on its freighter (`quarryT` Infinity) until then. A latched ship's quarry is its
 * host (see latch.js), re-picked as it comes off. An Organ's guards go for whoever is near them or hurting their fort, as its guns do, and all for you while you are far off; a gas giant's works' for whoever has just hurt what is on it, or them. A shoal's is stepped once a step, by whichever fin flies first.
 */
const anywhere = () => true;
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
  if (ai.fort?.alive) {
    if (sim.player.alive && !sim.player.unseen && sim.player.flight.position.distanceTo(ai.fort.flight.position) > GUARDS_FAR) ai.quarry = null;
    else pickGunMark(ship, ai.fort, sim, dt, anywhere);
    return;
  }
  ai.quarryT -= dt;
  if (ai.quarryT > 0 && (!ai.quarry || ai.quarry === sim.player || ai.quarry.alive)) return;
  ai.quarryT = QUARRY_EVERY;
  const { hurt } = ai.holds ?? NOBODY;
  ai.quarry = (sim.time - hurt.at < AVENGED && foeOf(ship, sim, hurt.by)) || pickQuarry(ship, sim);
}
const NOBODY = Object.freeze({ hurt: Object.freeze({ by: -1, at: -Infinity }) });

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
 * `ship` can see what it flies at, and is not in a sandstorm or a cloud of smoke itself (nothing sees into or out of one): its side
 * quarry (the decoy, a wingman, the freighter or a rival), arrived (not still jumping in) and out of any such, cloaked player
 * or not; else the player, alive and not unseen. Only then does it fire, charge or boost at them (and a rail elite's glint runs on).
 */
export const visible = (sim, ship) => {
  const p = ship.flight.position;
  if (ship.field?.blind || veiled(sim, p, ship.friendly)) return false; // (blind: a yard's gun, a hull between it and everybody: yards.js)
  const w = sideQuarry(ship, sim);
  if (!w) return !waits(ship, sim) && comesForYou(ship, sim) && sim.player.alive && !sim.player.unseen;
  if (arriving(w)) return false;
  return !veiled(sim, w.flight.position, ship.friendly);
};

const KEEPS_IN = 1.5; // how hard one with a `band`, heights it stays between over a battle (see warair.js), is turned back into it
function steer(ship, sim, seekDir, avoidWeight, also = NO_OBSTACLES) {
  _steer.copy(seekDir).addScaledVector(avoidance(ship, sim, _avoid, also), avoidWeight);
  if (ship.band !== null) _steer.y += Math.max(0, Math.min(KEEPS_IN, (ship.band.from - ship.flight.position.y) / 30)) - Math.max(0, Math.min(KEEPS_IN, (ship.flight.position.y - ship.band.to) / 30));
  if (_steer.lengthSq() < 1e-12) _steer.copy(seekDir); // avoidance cancelled the seek exactly: just seek
  return steerToward(ship.flight, _steer.normalize());
}

/** Where a breaking-off dart heads: well ahead of its quarry `t` and off to one side, so its pass crosses their view; off a place on a great hull (standoff.js), out the way that faces (`t.off`). */
function breakWaypoint(t, side, out) {
  if (t.velocity.lengthSq() < 1 && !t.off) return out.copy(t.position);
  _fwd.copy(t.off ?? t.velocity).normalize();
  _right.crossVectors(_fwd, _a.set(0, 1, 0));
  if (_right.lengthSq() < 1e-6) _right.set(1, 0, 0);
  return out.copy(t.position).addScaledVector(_fwd, BREAK_POINT).addScaledVector(_right.normalize(), BREAK_SIDE * side);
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

/** `ship` flies for the point it is bound for, and fires at nobody. */
const boundFor = (ship, sim) => ({ ...steer(ship, sim, _desired.copy(ship.bound).sub(ship.flight.position).normalize(), 1.5), throttle: 1, boost: false, fire: false });

function strafer(ship, sim, dt) {
  if (ship.bound) return boundFor(ship, sim); // on a bombing run (see warair.js)
  const ai = ship.ai, f = ship.flight, t = quarry(ship, sim), { burst, circles } = RUNS[ship.role];
  _b.copy(t.position).sub(f.position);
  const dist = _b.length();
  const params = ROLE_STATS[ship.role].flight;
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
  if (ai.burst >= burst || ai.timer <= 0 || dist < RUN_BREAK) {
    ai.mode = 'orbit';
    ai.timer = drawsOf(ship, sim).range(...circles);
  }
  const firing = visible(sim, ship) && ai.burst > 0 && ai.burst < burst;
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

/** A frigate keeps FRIGATE_KEEPS off its quarry, circling, and launches missiles on a reload (`act`: `launch`). */
function frigate(ship, sim, dt) {
  const ai = ship.ai, f = ship.flight, t = quarry(ship, sim);
  const params = ROLE_STATS.frigate.flight;
  _b.copy(f.position).sub(t.position);
  const dist = Math.max(_b.length(), 1e-6);
  _b.divideScalar(dist); // from its quarry toward the frigate
  const [near, far] = t === ship.raids?.flight && ship.raids !== sim.player ? FRIGATE_BOMBS : FRIGATE_KEEPS, inOut = dist > far ? -1 : dist < near ? 1 : 0;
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
function gunboatGuns(ship, sim, dt, range = GUNBOAT_RANGE, t = quarry(ship, sim)) {
  if (!visible(sim, ship)) return false;
  const left = track(ship, sim, dt, t);
  return t.position.distanceTo(ship.flight.position) <= range && left < ON_AIM;
}

/** An Organ's guard just off its rail flies straight on, clear of the fort, before it turns to fight. */
function leaves(ship, sim, dt) {
  ship.ai.away -= dt;
  return { ...steer(ship, sim, _desired.copy(ship.ai.way), 1), throttle: 1, boost: false, fire: false };
}
function fork(ship, sim, dt) {
  if (ship.ai.away > 0) return leaves(ship, sim, dt);
  return roundOf(ship, sim, quarry(ship, sim), dt, _way) ? flyTo(ship, sim, _way, ROLE_STATS.fork.flight, 2) : strafer(ship, sim, dt); // on its round of a gas giant's works, or at its foe
}
const ANVIL = Object.freeze({ side: 180, over: 60, range: 420, glint: 0.5 }); // it holds this far off its quarry's side and over them, for its belly turret to bear; it fires within `range`, its turret glinting first
function anvil(ship, sim, dt) {
  const { ai } = ship;
  if (ai.away > 0) return leaves(ship, sim, dt);
  const t = quarry(ship, sim);
  if (postOf(ship, t, _way)) return flyTo(ship, sim, _way, ROLE_STATS.anvil.flight, 2); // by the works it holds
  playerFrame(t, ai.axis);
  _way.copy(t.position).addScaledVector(_right, ANVIL.side * ai.side).addScaledVector(SKY_UP, ANVIL.over);
  return flyTo(ship, sim, _way, ROLE_STATS.anvil.flight, 2);
}
/** Its belly turret follows its quarry as a gunboat's do; as its next shell is due it glints (`ai.glint`, and its fort is told, or the world of one that holds a works), and then it fires as it bears. */
function anvilGuns(ship, sim, dt) {
  const { ai } = ship, on = !(ai.away > 0) && gunboatGuns(ship, sim, dt, ANVIL.range), tell = ANVIL.glint * (ai.rings > 0 ? RINGS.faster : 1);
  if (ship.fireCooldown > tell || (ai.glint !== null && ai.glint < -1)) ai.glint = null; // fired; or they got out of its reach
  else if (ai.glint !== null) ai.glint -= dt;
  else if (on) {
    ai.glint = ANVIL.glint;
    (ai.fort?.ai.did ?? sim.worksGuard?.did)?.push({ what: 'glint', pos: ship.flight.position.clone(), who: ai.quarry ?? sim.player, id: ship.id });
  }
  return on && ai.glint !== null && ai.glint <= 0;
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
  if (ship.attacker || standingPlates(ship) >= plating.most) return null; // one that came for what you guard goes for that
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

const _spire = { position: new Vector3(), velocity: new Vector3() };
/** A dropship's guns. One that has come for the tower of your base flies round it high over its foot, so it fires on the part of the spire level with it: its guns lay down only a little. */
function dropshipGuns(ship, sim, dt) {
  const t = quarry(ship, sim), foot = ship.presses?.flight.position;
  if (!foot || !ship.spire || t.position !== foot) return gunboatGuns(ship, sim, dt, DROPSHIP_RANGE, t);
  _spire.position.copy(foot).setY(foot.y + MathUtils.clamp(ship.flight.position.y - foot.y, ...ship.spire));
  return gunboatGuns(ship, sim, dt, DROPSHIP_RANGE, _spire);
}

/** The roles whose guns turn and fire after their ship has flown its step (see aiGuns): a gunboat's and a dropship's domes, a Reaver's turret, a grazer's cradle, a warden's turret. */
const GUNS = { gunner: (ship, sim, dt) => gunnerGuns(ship, sim, dt, HELM, quarry(ship, sim)), warden: (ship, sim, dt) => wardenGuns(ship, sim, dt, HELM, quarry(ship, sim)), grazer: (ship, sim, dt) => grazerGuns(ship, sim, dt, HELM, quarry(ship, sim)), gunboat: gunboatGuns, anvil: anvilGuns, dropship: dropshipGuns, reaver: reaverGuns };

/**
 * Whether `ship` fires its guns this step, for a role in GUNS, else null (its controls' `fire` stands). The world asks
 * once every ship has flown, just before they fire: so a mount turns on its ship's pose as the shot leaves, and a hull
 * turning under it takes nothing off its aim. A stunned ship, or one still jumping in, turns nothing and holds fire.
 */
export function aiGuns(ship, sim, dt) {
  if (ship.dock || ship.ai?.ride < Infinity) return false; // a fighter making for its bay holds its fire, and a guard on its rail
  const guns = GUNS[ship.role];
  if (!guns) return null;
  return ship.stun <= 0 && !arriving(ship) && guns(ship, sim, dt);
}

/**
 * A pinned part's controls when it does nothing: it never flies, so only `fire` and `act` matter. (`still` is read by nobody. It keeps this off the
 * layout of every other ship's controls: those have fractions where this has whole numbers, which outdates it, and what reads them would be compiled anew all through a fight; see tests/tools/stepcost.mjs --loops.)
 */
const HOLD = Object.freeze({ still: true, pitch: 0, yaw: 0, roll: 0, throttle: 0, boost: false, fire: false });
const FIRE = Object.freeze({ ...HOLD, fire: true }); // a pinned part firing its mounted guns: each along its own barrel
const SCRAMBLE = Object.freeze({ ...HOLD, act: 'scramble' });

/** The next point on `ship`'s circle round `t`, `range` off it and about its `ai.axis` (into `_way`), `sway` off the circle's plane. */
function onCircle(ship, t, range, sway = 0) {
  const { axis } = ship.ai, f = ship.flight;
  _b.copy(f.position).sub(t.position);
  if (_b.lengthSq() < 1e-6) _b.copy(axis);
  _b.normalize();
  _a.crossVectors(_b, axis);
  if (_a.lengthSq() < 1e-6) _a.crossVectors(_b, upOf(f.quaternion, _a));
  _a.normalize();
  _way.copy(t.position).addScaledVector(_b, range).addScaledVector(_a, BOSS_CIRCLE);
  if (sway !== 0) _way.addScaledVector(_c.crossVectors(_b, _a), sway);
  return _way;
}

/**
 * The helm of a great ship that comes about (see flight.js uprightTo), toward `dir`: what is in its way it goes round,
 * or over on the same shallow climb, by its role's `girth` if it has one (see avoidance).
 */
function uprightHelm(ship, sim, dir, params, heel) {
  const way = _steer.copy(dir).addScaledVector(avoidance(ship, sim, _avoid, NO_OBSTACLES, ROLE_STATS[ship.role].girth), 0.5);
  if (way.lengthSq() < 1e-12) way.copy(dir);
  return uprightTo(ship.flight.quaternion, way.normalize(), params, heel);
}

/** A great ship flies a course (see course.js): its role's, or `spec`'s. */
function flyCourse(ship, sim, dt, spec = ROLE_STATS[ship.role].course) {
  const { flight } = ROLE_STATS[ship.role], c = ship.ai.course, t = target(sim);
  if (spec.among && sim.greatPieces?.length > 0) stepAmong(c, ship, t.position, t.velocity, spec, flight, sim, dt);
  else stepCourse(c, ship, t.position, t.velocity, spec, flight, sim, dt);
  const goes = c.flies ?? flight, helm = spec.about ? uprightHelm(ship, sim, c.dir, goes, spec.heel) : steer(ship, sim, c.dir, 0.5);
  return { ...helm, throttle: throttleFor(ship.flight, goes, Math.min(c.speed, goes.maxSpeed)), boost: false, fire: false };
}

/** Whether a carrier makes its last stand: its bridge is bare, its third stage come. */
export const lastStand = (ship) => stageOf(ship) >= 3;

const _keel = new Quaternion();
/** The player is under `ship`, where its keel mines fall on them (see KEEL_MINES). */
function under(ship, sim) {
  if (!sim.player.alive) return false;
  const at = _b.copy(sim.player.flight.position).sub(ship.flight.position).applyQuaternion(_keel.copy(ship.flight.quaternion).invert());
  return at.y < -30 && Math.abs(at.x) < KEEL_MINES.wide && Math.abs(at.z) < KEEL_MINES.long;
}

/**
 * The carrier parades past the player (see flyCourse), and in its second stage lies side-on to them, a standing bay
 * toward them, where it has room (see sideOn). Its hull fights too: its flak (hullFlak, its form's `flak` apart and
 * quicker by stage), in its second stage its side flares (due every its phase's `flares`; the world throws them once
 * something is near, see throwSideFlares), and in the later forms keel mines on whoever is under it and, as its bays
 * open, two escorts. In its last stand it stands farther off (LAST_STAND.course) and its reserve scrambles: at once,
 * then every LAST_STAND.every, on the straight, while fewer than CARRIER_FIGHTERS fly.
 */
function carrier(ship, sim, dt) {
  const ai = ship.ai, stage = stageOf(ship), pace = phaseOf(ship), stands = stage >= 3, form = ship.form;
  let c = flyCourse(ship, sim, dt, stands ? LAST_STAND.course : undefined);
  const { course, flight } = ROLE_STATS.carrier, t = target(sim), far = ship.flight.position.distanceTo(t.position);
  const way = stage === 2 && sim.player.alive && far > LIES_OFF && far < course.reach ? sideOn(ship, t.position) : null;
  const lies = way !== null && roomAlong(ship, way, course.reach, course, flight, sim);
  if (ai.veered && !lies) ai.course.spec = null; // its old leg was laid from where it no longer is
  ai.veered = lies;
  if (lies) c = { ...c, ...uprightHelm(ship, sim, way, flight, course.heel) };
  if (pace.flares) ai.flares = Math.max(0, ai.flares - dt);
  if (stands) {
    ai.reserve = Math.max(0, ai.reserve - dt);
    if (ai.reserve === 0 && sim.player.alive && (!ai.stood || (ai.course.run && ship.fighters < CARRIER_FIGHTERS))) {
      ai.stood = true;
      ai.reserve = LAST_STAND.every;
      return { ...c, act: 'reserve' };
    }
  }
  if (stage === 2 && form?.escort && !ai.escorted && ship.fighters <= CARRIER_FIGHTERS - 2) {
    ai.escorted = true;
    return { ...c, act: 'escorts' };
  }
  if (stage >= 2 && form?.mines) {
    ai.mines = Math.max(0, ai.mines - dt);
    if (ai.mines === 0 && under(ship, sim)) {
      ai.mines = KEEL_MINES.every;
      return { ...c, act: 'keelMines' };
    }
  }
  if (hullFlak(ship, sim, (form?.flak ?? 2) * pace.flak, dt)) return { ...c, act: 'hullFlak' };
  return pace.flares && ai.flares === 0 ? { ...c, act: 'sideFlares' } : c;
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
 * An ovarch (leading its lobs), or any boss that leads what it fires, reads the player's turn (`ai.turn`: the pull bending their path, as
 * leadCurve takes it) from how their ship turns: its rotation since last step, as a spin, crossed with their velocity,
 * read steadily at TURN_TRACK. A shove (a bite, the body) moves them without turning them, so it reads as no turn. A
 * player it can't see, or a dead one, isn't turning, and it forgets their rotation (`ai.seen`), so how they turned
 * unseen isn't read as a step's spin once it sees them again.
 */
export function readTurn(ai, t, dt) {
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
 * A ship's beam (`ai.beam`, see beam.js; its numbers BEAMS[role]), a step on, in `pattern` (a boss's phase): idle, it
 * rests; rested, it charges at its mark (you, seen, or a wingman: see bossquarry.js) inside its range of the emitter,
 * centred on them; charging and sweeping, its arc's centre tracks where the enemies see that mark, from where it lay as its mouth moves (`ai.emitter`,
 * where that was: a long ship's swings far as it turns). True as a charge starts.
 */
function lance(ship, sim, dt, pattern) {
  const beam = ship.ai.beam, spec = BEAMS[ship.role], from = emitterOf(ship, _aim);
  if (beam.mode === 'idle') {
    beam.timer -= dt;
    if (beam.timer > 0) return false;
    const inRange = (at) => at.position.distanceTo(from) <= spec.range && at.position.distanceTo(from) >= 1e-6;
    const mark = markFor(ship, sim, 'lance', { seen: visible(sim, ship), may: inRange });
    if (!mark) return false;
    holdMark(ship, 'lance', sim.time);
    ship.ai.emitter.copy(from);
    _rel.copy(mark.flight.position).sub(from);
    const d = _rel.length();
    chargeBeam(beam, spec, pattern, _rel.divideScalar(d), (out) => randomUnit(sim.rng, out));
    return true;
  }
  const at = attackAim(ship, sim, 'lance').position;
  carryBeam(beam, ship.ai.emitter, from, at);
  ship.ai.emitter.copy(from);
  _rel.copy(at).sub(from);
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
 * A turret turns its mount after the player while they are on its side of the hull (above its mount), and fires once its barrels are on them (see track). A fleet battle's
 * capital's turret (see the world's armParts) takes the nearest ship of a side hostile to its own in its sights as its
 * quarry instead (see turretQuarry), you among them while you are one; your side's never fires on you. A boss's picks
 * between you and your wing (see bossquarry.js). One that aims
 * under its own deck too (its mount's cone below 0) fires only from a barrel whose line of fire the hull leaves clear.
 * `turnOf(who)`: how its mark turns, if it leads them round that (see track).
 */
function turret(ship, sim, dt, turnOf = null) {
  const { host, up, cone } = ship.mount;
  if (host.battle) turretQuarry(ship, sim, dt);
  else if (host === sim.boss) pickGunMark(ship, host, sim, dt, (f) => inSights(ship, f.position));
  else if (host === sim.waveCruiser) pickGunMark(ship, host, sim, dt, (f) => inSights(ship, f.position) && shipHit(host, pivotPoint(ship, 0, _a), f.position, GRAZE, 1) === null); // past its own horns too
  const t = goesFor(ship, sim);
  if (!t) return HOLD; // your side's with no quarry: nothing it may aim at (see visible)
  if (!sights(ship, sim, up, host.gunReach ?? TURRET_RANGE, cone, t) || track(ship, sim, dt, t, turnOf?.(ship.ai.quarry ?? sim.player)) >= ON_AIM) return HOLD;
  if (host.ai?.silent) return HOLD; // a maelstrom's fall silent while its arms are open
  return cone >= 0 || clearOf(ship, host) ? FIRE : HOLD;
}

/** An Organ's turret turns and lifts after whom a turret would, round their turn as the fort reads it (`ai.on`: it is on them), and fires when it is given its turn (organfight.js). */
function organgun(ship, sim, dt) {
  const { ai } = ship, { fires } = ai;
  ai.fires = false;
  ai.on = turret(ship, sim, dt, (who) => ship.mount.host.ai.read.get(who.id)?.turn ?? null) === FIRE;
  return fires && ai.on ? FIRE : HOLD;
}

/** An Organ's satellite's own small cannon: on whom a turret would be, round their turn as the fort reads it, past the fort's own hull. */
function organsat(ship, sim, dt) {
  const { host } = ship.mount;
  return turret(ship, sim, dt, (who) => host.ai.read.get(who.id)?.turn ?? null) === FIRE && clearOf(ship, host) ? FIRE : HOLD;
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
  for (const e of sim.enemies) if (!e.fenced && !e.ofPost && !e.mount) nearer(e);
  ai.quarry = best;
}

/** Whether `at` is within TURRET_RANGE of turret `ship` and inside its mount's cone. */
function inSights(ship, at) {
  _rel.copy(at).sub(ship.flight.position);
  const d = _rel.length();
  return d <= TURRET_RANGE && _rel.dot(ship.mount.up) > ship.mount.cone * d;
}

/**
 * A shockwave emitter's clock (`ai.pulse`; its `pulse` is `{ every, tell }`), run a step: true when it pulses now,
 * its clock then set to `every`. It runs while it `may` pulse; otherwise it holds no lower than `tell`, so its glow
 * comes only before a pulse it will send.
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
 * A flak gun turns its mount after the player above it, and fires once its barrel is on them; a spitter on your side
 * after the ship landingforce.js has it on, and holds with none. One of your base's shells what is on the ground (see baseguns.js flakLow).
 */
function flak(ship, sim, dt) {
  const q = sideQuarry(ship, sim);
  if (!q && (ship.friendly || ship.ai.waits)) return HOLD; // (waits: groundwar.js, a gun that does not take you up of itself)
  if (q?.grounded && ship.role === 'flak') return flakLow(ship, sim, dt, HELM);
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
 * hull) never holds back one that can. With `turn`, how `t` turns (see readTurn), it leads them round that,
 * and lays the barrel whose shot is next on them, from its muzzle. Returns the angle left between the barrel of its next gun's mount and that
 * mount's aim (Infinity if that gun is on none).
 */
function track(ship, sim, dt, t = target(sim), turn = null) {
  _rel.copy(t.velocity).sub(ship.flight.velocity);
  for (let k = 0; k < ship.pivots.length; k++) {
    const from = pivotPoint(ship, k, _c);
    if (turn) {
      const mouth = gunPoint(ship, ship.gunIndex % ship.plan.guns.length, _a), along = barrel(ship, k, _b);
      if (!leadCurve(mouth, t.position, t.velocity, turn, boltSpeed(ship, sim), _aim, ship.flight.velocity)) _aim.copy(t.position);
      const over = mouth.sub(from); // how far that barrel lies off the mount's middle
      _aim.sub(over.addScaledVector(along, -over.dot(along)));
    } else if (!leadTarget(from, t.position, _rel, boltSpeed(ship, sim), _aim)) _aim.copy(t.position);
    _left[k] = turnPivot(ship, k, _aim.sub(from).normalize(), dt);
    if (ship.pivots[k].out) _left[k] = Infinity; // shot off, or something of its own ship stands before it (see lander.js)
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

const BAY_OPENING = 1.5; // s a bay has to roll open before the first launch of a phase
/**
 * A hangar bay launches fighters every launch gap of its carrier's phase, and as each new phase begins, while fewer than
 * CARRIER_FIGHTERS of them fly: always on the straight, never in its carrier's turn (see course.js).
 */
function hangar(ship, sim, dt) {
  const ai = ship.ai, host = ship.mount.host;
  ai.timer = ai.phase === host.phase ? ai.timer - dt : BAY_OPENING;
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
  const ai = ship.ai, t = groundMark(ship, sim);
  if (!visible(sim, ship) || t.position.distanceTo(ship.flight.position) > BATTERY_RANGE) {
    ai.timer = Math.max(ai.timer, SALVO_TELL);
    return HOLD;
  }
  const want = _aim.copy(t.position).sub(pivotPoint(ship, 0, _c)).normalize();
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

/** A ship guns, locks, paint and missiles may take as their target: alive, not hiding, not still jumping in, and not a boss in several bodies (they are). */
export const targetable = (ship) => markable(ship) && !isShut(ship) && (!ship.mount?.host.capital || open(ship)); // a capital's closed part is nothing to lock, nor a boss's shut one
/** A ship there to be seen and pointed at, open or not (see targeting.js), and no part of an army whose battle is over (groundwar.js `beaten`); a mirror on a Guard that flies free is the Guard's. */
export const markable = (ship) => ship.alive && !ship.hidden && !ship.beaten && !arriving(ship) && bodily(ship) && !ROLE_STATS[ship.role]?.untargeted && !ship.mount?.on?.mount?.free;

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
  _b.copy(groundMark(ship, sim).position).sub(gunPoint(ship, 0, _c)); // from its emitter, where the beam leaves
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
  if (role === 'grazer') return createGrazer(rng);
  if (role === 'warden') return createWarden(rng);
  if (role === 'striker') return createStriker(rng);
  if (role === 'gunner') return createGunner(rng);
  if (role === 'shutter') return createShutter(rng);
  if (role === 'sniper') return { mode: 'move', timer: rng.range(2, 4), charge: 0, locked: false, reach: 0, aim: new Vector3(0, 0, -1), side: rng.next() < 0.5 ? -1 : 1, axis: randomUnit(rng, new Vector3()) };
  if (role === 'aegis') return { mode: 'move', timer: rng.range(2, 4), charge: 0, locked: false, reach: 0, aim: new Vector3(0, 0, -1), warding: false };
  if (role === 'tether') return { mode: 'move', timer: TETHER_FIRST, charge: 0, mark: null, held: null, hold: 0, strain: 0 }; // what it aims at, holds, and for how long; how long it has been boosted against
  if (role === 'minelayer') return { mode: 'run', timer: RUN_UP, gap: 0, side: rng.next() < 0.5 ? -1 : 1, axis: randomUnit(rng, new Vector3()) };
  if (role === 'frigate') return { timer: rng.range(2, 4), axis: randomUnit(rng, new Vector3()) };
  if (role === 'courier') return { gap: 0 }; // until its next mine may drop
  if (role === 'gunboat') return { side: rng.next() < 0.5 ? -1 : 1, axis: randomUnit(rng, new Vector3()) };
  if (role === 'shielder') return { warding: false };
  if (role === 'carrier') return { axis: randomUnit(rng, new Vector3()), course: createCourse(), flak: FLAK_FIRST, gun: 0, mark: new Vector3(), flares: 0, reserve: 0, stood: false, veered: false, escorted: false, mines: 0 };
  if (role === 'dreadnought') {
    return {
      axis: randomUnit(rng, new Vector3()), beam: createBeam(rng.range(3, 5)), salvo: SALVO_FIRST, broadsides: createBroadsides(), roll: createRoll(),
      emitter: new Vector3(), // where its beam's emitter was a step ago
      course: createCourse(), veered: false, // off its leg to lie side-on or to close (see dreadnought.js)
    };
  }
  if (role === 'arsenal') return { axis: randomUnit(rng, new Vector3()), course: createCourse(), ...createArsenal() };
  if (role === 'ghost') return createGhost();
  if (role === 'stormfort') return createStormfort();
  if (role === 'organ') return createOrgan();
  if (role === 'barge') return { axis: randomUnit(rng, new Vector3()), ...createBarge() };
  if (role === 'rocketdrum') return createDrum();
  if (role === 'organsat') return createSat();
  if (role === 'fork') return { ...createAiState('strafer', rng), ...createGuard() };
  if (role === 'anvil') return { ...createAiState('gunboat', rng), ...createGuard() };
  if (role === 'devilfish') return createDevilfish();
  if (role === 'greatgate') return createGate();
  if (role === 'ironmaw') return createIronmaw(RAIL.first, LAUNCH_FIRST, BOSS_PHASES.ironmaw[0].spew, ROLE_STATS.ironmaw.haul.every);
  if (role === 'launcher') return createLauncher();
  if (role === 'pulser') return { pulse: ROLE_STATS.pulser.pulse.every };
  if (role === 'pulsedrone') return { pulse: ROLE_STATS.pulsedrone.pulse.every, ward: null };
  if (role === 'scavenger') return { spew: SCAVENGER_SPEW, chewed: 0 }; // its spit's clock and what it has chewed (its hoard: see createAiState)
  if (role === 'buzzsaw') return { mode: 'circle', orbit: BUZZ_ORBIT, closing: false, timer: 0, since: -Infinity }; // `since`: its rev began
  if (role === 'maelstrom') return createMaelstrom();
  if (role === 'ovarch') return createOvarch();
  if (role === 'prism' || role === 'guard') return createPrismMind(role);
  if (role === 'splinter' || role === 'lancer') return createPrismMind(role, randomUnit(rng, new Vector3()));
  if (role === 'turret' || role === 'deckgun' || role === 'pdturret' || role === 'terracegun' || role === 'flak' || role === 'spitter' || role === 'broadside') return {};
  if (role === 'hive' || role === 'eggsac') return { timer: rng.range(0.5, 1.5) };
  if (role === 'battery') return { timer: rng.range(2, 4) };
  if (role === 'fieldgun') return {};
  if (role === 'mortar') return { timer: rng.range(1, 2), flash: 0 };
  if (role === 'relay') return { flash: 0 };
  if (role === 'needlefin') return { shoal: null, slot: 0, nipped: -1, run: -1, past: false }; // the world joins it to its shoal
  if (role === 'tender') return { timer: rng.range(1, 2) };
  if (role === 'beamtower') return { mode: 'idle', timer: rng.range(1, 3), charge: 0, locked: false, burned: false, reach: 0, aim: new Vector3(0, 0, -1), want: new Vector3(0, 0, -1) };
  if (role === 'popup') return popupState(rng);
  if (role === 'flakbattery') return flakBatteryState(rng);
  if (role === 'rocketcarrier') return carrierState(rng);
  if (role === 'repairrig') return rigState();
  if (role === 'smokegun') return smokeGunState(rng);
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
const HELM = Object.freeze({ FIRE, GLIDE_BRAKE, HOLD, RAIL, ROLE_STATS, attackAim, attackTurn, avoidance, boltSpeed, clearOf, curveAhead, draws: drawsOf, flyCourse, jawsClock, lance, hangOff, ON_AIM, leadCurve, leadTarget, lineUp, onCircle, readTurn, sideways, slide, steer, steerToward, target, throttleFor, track, uprightHelm, visible });
const prismShip = (ship, sim, dt) => flyPrism(ship, sim, dt, HELM);
const BEHAVIOURS = {
  dart, strafer, grazer: (ship, sim, dt) => grazer(ship, sim, dt, HELM, quarry(ship, sim)), rammer, sniper, minelayer, courier, frigate, shielder, gunboat, warden: (ship, sim, dt) => warden(ship, sim, dt, HELM, quarry(ship, sim)), aegis, aegisring: () => HOLD, reaver, scrap: () => HOLD, tether, tetherarm: () => HOLD, pulsedrone, scavenger, buzzsaw, buzzblade: () => HOLD, carrier, dreadnought: (ship, sim, dt) => dreadnought(ship, sim, dt, HELM), turret: (ship, sim, dt) => (ship.mount?.host.ai.doors ? deckGun(ship, turret(ship, sim, dt)) : turret(ship, sim, dt)), deckgun: turret, hangar, vent: () => HOLD, broadside: (ship, sim, dt) => greatGun(ship, sim, dt, HELM), slab: () => HOLD, rack: () => HOLD, core: () => HOLD, bridge: () => HOLD,
  arsenal: (ship, sim, dt) => arsenal(ship, sim, dt, HELM), frame: () => HOLD, hatch: () => HOLD, rockets: () => HOLD,
  pdturret: capitalGun, terracegun: capitalGun, bay: () => HOLD, engine: () => HOLD, emitter: () => HOLD, firenode: () => HOLD, coolant: () => HOLD, coupling: () => HOLD, forge: () => HOLD, root: () => HOLD, crawlerrack: () => HOLD, crawlergun: () => HOLD, lampgun: () => HOLD, breech: () => HOLD, recoilram: () => HOLD, keellens: () => HOLD, satdish: () => HOLD, satheart: () => HOLD, linewinch: () => HOLD, sterngate: () => HOLD, hornpeak: () => HOLD, sterndrive: () => HOLD, sheathfin: () => HOLD, sheathgun: () => HOLD, sheathpoint: () => HOLD, sheathpeak: () => HOLD, sheathengine: () => HOLD,
  devilfish: (ship, sim, dt) => devilfish(ship, sim, dt, HELM), rayhorn: () => HOLD, raywing: () => HOLD, raytail: () => HOLD,
  greatgate: (ship, sim, dt) => gate(ship, sim, dt, HELM), gatebow: () => HOLD, gategun: () => HOLD, gatehood: () => HOLD, gatehorn: () => HOLD, gatepetal: () => HOLD, gateeye: () => HOLD, gateheart: () => HOLD,
  ghost: (ship, sim, dt) => ghost(ship, sim, dt, HELM), nose: () => HOLD, drive: () => HOLD, tailgun: () => HOLD, veilmast: () => HOLD, falseghost: () => HOLD,
  stormfort: (ship, sim, dt) => stormfort(ship, sim, dt, HELM), stormcoil: () => HOLD, speargun: () => HOLD, stormrod: () => HOLD,
  organ: (ship, sim, dt) => organ(ship, sim, dt, HELM), organgun, organsat, organbay: () => HOLD, fork, anvil,
  barge: (ship, sim, dt) => barge(ship, sim, dt, HELM), rocketdrum: () => HOLD, catchbeam: () => HOLD, scrapbank: () => HOLD,
  droneswarm: () => HOLD, commanddrone: () => HOLD, flagdrone: () => HOLD, marker: () => HOLD,
  ovarch: (ship, sim, dt) => ovarch(ship, sim, dt, HELM), plate: () => HOLD, gland: () => HOLD,
  ironmaw: (ship, sim, dt) => ironmaw(ship, sim, dt, HELM), launcher: (ship, sim, dt) => launcher(ship, sim, dt, HELM), capacitor: () => HOLD, pulser, gear: () => HOLD,
  maelstrom: (ship, sim, dt) => maelstrom(ship, sim, dt, HELM), clamp: () => HOLD,
  prism: prismShip, lancer: prismShip, guard: prismShip, splinter: prismShip, reflector: () => HOLD, deckdrone: () => HOLD,
  striker: (ship, sim, dt) => striker(ship, sim, dt, HELM, quarry(ship, sim)), gunner: (ship, sim, dt) => gunner(ship, sim, dt, HELM, quarry(ship, sim)), shutter: (ship, sim, dt) => shutter(ship, sim, dt, HELM, quarry(ship, sim)),
  destroyercompact: (ship, sim) => flyCompact(ship, sim, HELM, quarry(ship, sim)),
  destroyerhegemony: (ship, sim, dt) => flyHegemony(ship, sim, HELM, quarry(ship, sim), DESTROYERS.hegemony.hold),
  leech, rider: leech, needlefin, jelly, spore: (ship, sim) => seek(ship, sim, 0.3), mimic, veilwing, barbshell, skimmer: dart,
  generator: () => HOLD, airfield: () => HOLD, reactor: () => HOLD, flak, hive, spitter: flak, eggsac: hive, dropship, burner: () => HOLD, walkerknee: () => HOLD, walkergun: () => HOLD, walkercore: () => HOLD, divergun: () => HOLD, divercore: () => HOLD, fortfan: () => HOLD, fortgun: () => HOLD, fortcore: () => HOLD,
  battery, beamtower, mortar: (ship, sim, dt) => (ship.friendly ? siege(ship, sim, dt, HELM) : mortar(ship, sim, dt)), pointdef, radar: () => HOLD,
  popup: (ship, sim, dt) => popup(ship, sim, dt, HELM), flakbattery: (ship, sim, dt) => flakbattery(ship, sim, dt, HELM),
  rocketcarrier: (ship, sim, dt) => rocketcarrier(ship, sim, dt, HELM), repairrig: (ship, sim, dt) => repairrig(ship, sim, dt, HELM), smokegun: (ship, sim, dt) => (ship.friendly ? screen : smokegun)(ship, sim, dt, HELM), fieldgun: (ship, sim, dt) => fieldgun(ship, sim, dt, HELM),
  shellpod: () => HOLD, bell: () => HOLD, bulwark: () => HOLD, digger: () => HOLD, skyguard: () => HOLD, vehicle: () => HOLD, truck: () => HOLD, railcar: () => HOLD, crawler: () => HOLD, // the world drives them (see sim/convoys.js)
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
  anvil(ai) { ai.glint = null; },
  sniper: loseCharge,
  aegis: loseCharge,
  tether(ai) { if (ai.mode === 'aim') loseTractor(ai); }, // a hold it has the world lets go (see stepTethers)
  mimic(ai) { if (ai.mode === 'lunge') { ai.mode = 'circle'; ai.timer = MIMIC_GAP; } },
  veilwing(ai) { if (ai.mode !== 'glide') endRake(ai); },
  barbshell(ai) { if (ai.mode === 'tell') { ai.mode = 'open'; ai.timer = SHELL_OPEN; } }, // its volley spoilt, it gapes
  buzzsaw(ai) { if (ai.mode !== 'circle') swingOut(ai); }, // its rev, dash or grind broken off
  beamtower(ai) { if (ai.mode !== 'idle') { ai.mode = 'idle'; ai.charge = 0; ai.locked = false; ai.timer = 1; } },
  popup: giveUp,
  flakbattery: spoilWall,
  rocketcarrier: packUp,
  repairrig: giveUpRepair,
  smokegun: spoilSmoke,
  grazer: spoilBurst,
  warden: spoilGuns,
  striker: spoilLine,
  gunner: spoilFire,
  shutter: spoilThrow,
  launcher: breakOff,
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
  if (isShut(ship) || ship.ai?.ride < Infinity) return HOLD; // or on its way down its rail
  if (ship.dock) return docking(ship, sim);
  if (ship.riot) return lineControls(ship); // in a prison barge's riot line
  if (takesQuarry(ship)) stepQuarry(ship, sim, dt);
  if (ship.escort) { // a carrier's: on whoever is hurting it, and back to a standing bay of its when it strays
    ship.ai.quarry = harmer(ship.escort, sim) ?? ship.ai.quarry;
    const bay = ship.escort.parts.find((p) => p.alive && p.role === 'hangar');
    if (!bay) ship.escort = null;
    else if (ship.flight.position.distanceTo(bay.flight.position) > BAY_REACH) return closeOn(ship, sim, bay.flight.position, ship.escort.flight.velocity, flightOf(ship), 1.5);
  }
  if (ship.pair) { // one of a prison barge's elites: on whom they go for together, and beside the first of them
    ship.ai.quarry = pairMark(ship, sim);
    const first = straysFrom(ship, sim);
    if (first) return closeOn(ship, sim, _way.copy(first.flight.position).addScaledVector(rightOf(first.flight.quaternion, _right), ESCORT_GAP), first.flight.velocity, flightOf(ship), 1.5);
  }
  // Your Hive-ark's skimmers circle it while there is no one near it to take (see hivehome.js); one that keeps so by a ship of theirs goes for `whoever` comes near it, you too (baseraiders.js).
  if (ship.keeps) {
    const { position, velocity, about, reach, whoever } = ship.keeps, q = whoever ? preyShip(ship, sim) : sideQuarry(ship, sim);
    if (!q || q.flight.position.distanceTo(about) > reach) {
      if (whoever) interrupt(ship); // (an aim it had begun is let go, not taken up again where it was)
      return closeOn(ship, sim, position, velocity, flightOf(ship), 1.5);
    }
  }
  // A fusion flies its role's way erratically (see fusion.js): its behaviour's clock at its pace, its headings jittered.
  const e = ship.erratic, clock = e ? dt * e.pace : dt;
  const flown = ship.leaves ? boundFor(ship, sim) : BEHAVIOURS[ship.role](ship, sim, clock); // (`leaves`: it has broken off for good, see lastfliers.js)
  const c = e ? erraticControls(e, flown, dt) : flown;
  if (dodge) dodge(ship, sim, c, dt);
  if (!sim.terrain || ship.mount || ship.grounded || dormant(ship)) return c;
  const stats = ROLE_STATS[ship.role];
  if (stats.hovers) return c; // it holds itself off the ground (warden.js)
  if (ship.role === 'grazer') return pullUp(ship, sim, c, { params: stats.flight, goal: { position: ship.flight.position, reach: 0, floor: LOW_CLEARANCE }, way: grazerWay(ship, _way) }); // it keeps its own height over the ground (grazer.js): only its way out is watched here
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
 * Whatever its goal, it keeps a way out (see mustEscape): when it would have none, it climbs out now, its boost let go
 * (along the level `way` it is turning onto, for one that has chosen one: see grazer.js), and holds that climb (its `climbOut`) for ESCAPE_HOLD before it looks again; one found holds for ESCAPE_REST while the air ahead is clear.
 */
export function pullUp(ship, sim, c, { params, goal, floats = false, way = null }) {
  const f = ship.flight, terrain = sim.terrain.air ?? sim.terrain; // over your base, its houses and wall too (see basestands.js)
  const floor = params.maxSpeed * ATMOSPHERE.stall * STALL_MARGIN;
  const throttle = floats ? c.throttle
    : Math.max(c.throttle, f.velocity.length() < floor ? 1 : throttleFor(f, params, floor));
  // A ship farther over the ground, now and on its straight path, than it could fall in its escape's time is not checked.
  const reach = f.velocity.length() * ESCAPE_TIME + LOW_CLEARANCE + ESCAPE_MARGIN;
  const out = ship.climbOut;
  if (sim.time < out.until) return { ...c, ...steerTo(f, out.dir, SKY_UP, STEER_GAIN, ATMOSPHERE.bank), throttle, boost: false };
  const ahead = goal ? Math.min(LOOK_AHEAD, timeToMeet(ship, goal.position, goal.reach)) : LOOK_AHEAD;
  const gp = goal?.position, under = goal ? gp.y - terrain.surfaceAt(gp.x, gp.z) - ship.radius : Infinity; // its level by the goal
  const clear = goal ? Math.max(goal.floor, Math.min(CLEARANCE, under)) : CLEARANCE;
  // Its path's least gap is only asked whether it is under these three. Where what it is surely over says so, with how high it flies now, its path is not looked at.
  const sure = surelyOver(ship, terrain), rests = sim.time < out.found, far = f.velocity.length() * CLEAR_FOR;
  let low = sure;
  if (sure < clear) low = pathLow(ship, terrain, ahead, _c);
  else if (sure < reach) {
    const now = f.position.y - terrain.surfaceAt(f.position.x, f.position.z) - ship.radius;
    if (now >= reach || (rests && sure <= far && now > far)) low = pathLow(ship, terrain, ahead, _c);
    else if (rests && sure <= far) low = now;
  }
  const found = rests && low > far;
  if (!found && (low < reach || (ahead < LOOK_AHEAD && sure < reach && pathLow(ship, terrain, LOOK_AHEAD, _escAt) < reach))) {
    if (mustEscape(ship, sim, c, params, floats, throttle, way)) {
      out.until = sim.time + ESCAPE_HOLD; // held a moment, so it never flickers between its course and its climb
      out.dir.copy(_escDir);
      return { ...c, ...steerTo(f, _escDir, SKY_UP, STEER_GAIN, ATMOSPHERE.bank), throttle, boost: false };
    }
    out.found = sim.time + ESCAPE_REST;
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

/** What `ship`'s gap over the surface on its straight path for LOOK_AHEAD is no less than: its lowest there over the highest thing in the box that path lies in. */
function surelyOver({ flight: { position: p, velocity: v }, radius }, terrain) {
  const x = p.x + v.x * LOOK_AHEAD, z = p.z + v.z * LOOK_AHEAD;
  return Math.min(p.y, p.y + v.y * LOOK_AHEAD) - radius - terrain.highestIn(Math.min(p.x, x) - 0.1, Math.min(p.z, z) - 0.1, Math.max(p.x, x) + 0.1, Math.max(p.z, z) + 0.1) - 0.1; // (0.1: over any rounding)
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
function mustEscape(ship, sim, c, params, floats, throttle, way) {
  const f = ship.flight, terrain = sim.terrain.air ?? sim.terrain;
  const now = f.position.y - terrain.surfaceAt(f.position.x, f.position.z) - ship.radius;
  if (way) _escWay.copy(way);
  else {
    forwardOf(f.quaternion, _escWay);
    upOf(f.quaternion, _escTry);
    _escWay.addScaledVector(_escTry, -_escWay.y).setY(0); // the heading its nose sweeps toward as it pitches up
  }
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
 * its `throttle` held throughout, in steps of ESCAPE_STEP. It stops at the first point under `floor`, which it leaves in _escAt; and, after
 * `hold`, as soon as no point to come can be under it: so high over the highest thing there is, or that it can come to from there, that flown straight down for all the
 * time left, no faster than it flies or its engines or its fall take it, it would keep that gap (the least told is then of the points before).
 */
function escapeLow(ship, terrain, params, floats, throttle, dir, floor, hold = null) {
  const f = ship.flight, e = _escape, fly = floats ? stepFlight : stepAtmosphere, wait = hold ? ESCAPE_REACT : 0;
  e.position.copy(f.position);
  e.velocity.copy(f.velocity);
  e.quaternion.copy(f.quaternion);
  e.spin.copy(f.spin);
  e.throttle = f.throttle; e.boost = f.boost; e.boosting = f.boosting; e.boostLatch = f.boostLatch; e.refillTimer = f.refillTimer; e.knock = f.knock; e.knockMax = f.knockMax;
  const more = ship.radius + floor + 1, top = Math.max(params.minSpeed, params.maxSpeed), falls = Math.max(0, ATMOSPHERE.gravity - params.accel);
  let low = Infinity, over = hold ? terrain.highest + more : Infinity, looked = !hold;
  _escC.throttle = throttle;
  for (let t = ESCAPE_STEP; t <= wait + ESCAPE_TIME + 1e-9; t += ESCAPE_STEP) {
    const held = t <= wait + 1e-9;
    if (held) {
      _escC.pitch = hold.pitch;
      _escC.yaw = hold.yaw;
      _escC.roll = hold.roll;
    } else steerTo(e, dir, SKY_UP, STEER_GAIN, ATMOSPHERE.bank, _escC);
    _escC.boost = held && hold.boost;
    fly(e, _escC, params, ESCAPE_STEP);
    const gap = e.position.y - terrain.surfaceAt(e.position.x, e.position.z) - ship.radius;
    if (gap < low) low = gap;
    if (gap < floor) {
      _escAt.copy(e.position);
      return low;
    }
    if (held) continue;
    const left = wait + ESCAPE_TIME - t, most = (Math.max(top, e.velocity.length()) + falls * left) * left;
    if (!looked) { // …the highest it can come to at all, from here on
      looked = true;
      over = Math.min(over, terrain.highestIn(e.position.x - most, e.position.z - most, e.position.x + most, e.position.z + most) + more);
    }
    if (e.position.y - over > most) return low;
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
