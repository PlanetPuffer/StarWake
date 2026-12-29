// The parts of a warship that the sim aims, fires and hits (docs/superpowers/specs/2026-12-24-warship-bosses-design.md):
// each a plan in the world's units about its own middle, as shipplan.js finishes it. None is drawn from these: a warship
// is drawn whole (render/warship.js), and its fitting stands where the part does. So a gun's muzzles, and what they turn
// about, are its drawing's own (dreadnought.js greatGun, fittings.js twinGun).
import { rayPart } from './devilfish.js';
import { part } from '../parts.js';
import { CLAMP } from './maelstrom.js';
import { GUN as MAEL_GUN, GUN_UNIT, HOUSE, PITCH } from './maelstromgun.js';
import { bankPlan, catchPlan, drumPlan } from './bargelayout.js';
import { organBay, organGun, organSat } from './organ.js';
import { GLAND_R, PLATE_R } from './ovarch.js';
import { MIRROR_R, mirrorSolids } from './prism.js';

const DEG = Math.PI / 180;
const SEATED = 0.35; // a gun's middle is this many of its radii out from its mount (sim/boss.js SEAT)
const plan = (design, radius, parts, more = {}) => ({ design, reach: radius, parts, engines: [], guns: [], ...more });

/** A great gun's place on the ship, in the world's units: how far its middle is over its ring, where its barrels hinge (over the ring's middle, and ahead of it), how long and how far apart they are, and the cosine of the widest angle off straight out it fires at. */
export const GUN = Object.freeze({ radius: 16, rise: 6, high: 6.6, trunnion: 13, long: 45.6, abreast: 6.2, cone: Math.cos(75 * DEG) });
/** A small twin turret's: `unit` is what fittings.js twinGun draws it at. */
export const TWIN = Object.freeze({ radius: 11, unit: 8.6 });
/** The Carrier's deck guns (carrier.js): `unit` what they are drawn at, how far ahead of their yaw their barrels hinge, how far down they reach, and how fast they turn (radians a second). */
export const DECK_GUN = Object.freeze({ radius: 12, unit: 10.5, trunnion: 4.2, low: 10 * DEG, turn: 40 * DEG });
/** What a shot hits of the Carrier's bridge, bare once its third stage drops the shutters: this far round a point at its glass. */
export const BRIDGE_ROUND = 12;
/** The mouth of one of the Carrier's bays: half as wide (along the ship), tall and deep. */
export const BAY = Object.freeze({ radius: 20, half: Object.freeze([24, 12, 5]) });

/** A great gun: three barrels in a house on a ring in the gun deck, looking straight out of the ship's side. */
const greatGun = () => {
  const back = GUN.radius * SEATED, y = GUN.high - GUN.rise;
  return plan('greatgun', GUN.radius, [part('turret', 'chamfer', [30, 16, 35], [0, 0, back]), part('barrel', 'box', [14, 4, 30], [0, y, back - 30])], {
    guns: [-1, 0, 1].map((x) => [x * GUN.abreast, y, back - GUN.long]),
    pivots: [{ at: [0, y, back], trunnion: GUN.trunnion, guns: [0, 1, 2], yaw: [-75 * DEG, 75 * DEG], pitch: [-45 * DEG, 75 * DEG], rate: [1.1, 0.9], kick: 5 }],
  });
};

/** A small twin turret, its top out along its mount's normal. */
const twinTurret = () => {
  const u = TWIN.unit, y = 0.1 * u - TWIN.radius * SEATED;
  return plan('twin', TWIN.radius, [part('turret', 'chamfer', [2 * u, u, 2 * u], [0, y + 0.4 * u, 0]), part('barrel', 'box', [0.9 * u, 0.3 * u, 2 * u], [0, y, -1.9 * u])], {
    guns: [-1, 1].map((x) => [x * 0.36 * u, y, -2.87 * u]),
    pivots: [{ at: [0, y, 0], trunnion: 0.7 * u, guns: [0, 1], yaw: null, pitch: [-5 * DEG, 90 * DEG], rate: [1.5, 1], kick: 0.35 * u }],
  });
};

/** A deck gun: two barrels in a sloped house on a ring in the flight deck, which reach no lower than DECK_GUN.low over it. */
const deckGun = () => {
  const u = DECK_GUN.unit, back = DECK_GUN.radius * SEATED, y = 0.55 * u - back;
  return plan('deckgun', DECK_GUN.radius, [part('turret', 'chamfer', [2 * u, u, 2.2 * u], [0, y, 0]), part('barrel', 'box', [u, 0.3 * u, 1.8 * u], [0, y, -1.9 * u])], {
    guns: [-1, 1].map((x) => [x * 0.36 * u, y, -2.7 * u]),
    pivots: [{ at: [0, y, 0], trunnion: DECK_GUN.trunnion, guns: [0, 1], yaw: null, pitch: [DECK_GUN.low, 90 * DEG], rate: [DECK_GUN.turn, DECK_GUN.turn], kick: 0.35 * u, stow: DECK_GUN.low }],
  });
};

const LAUNCHER = [14.4, 6, 17.6]; // half of a frame of launch doors: up the flank, through it, and along the ship
const HATCH = [8.4, 4, 16];       // half of a torpedo hatch, across the deck, through it and along it
const TUBES = [5, 4, 13.2];       // half of a box of rocket tubes
/** A part whose top (+Y) is out along its mount's normal, a box about its mount, or `up` from there: half as wide, tall and long as `half`. */
const cased = (design, radius, half, up = 0) => () => plan(design, radius, [part('case', 'box', half.map((v) => 2 * v), [0, up, 0])], { boxes: [[0, up, 0, ...half]] });

/** A great storm coil of the Storm Fort's: how far its middle and its head are up from its foot (kit units, at the size stormfort.js draws it), and what is hit of it: half as wide, tall and deep, and so far down from its middle (world units), its foot well in the deck, so whoever flies into the corner there slides off it. */
export const COIL = Object.freeze({ radius: 38, middle: 2.8, head: 4.9, half: Object.freeze([15, 43, 15]), down: 10 });
/** Its spear gun: what a shot hits of it, how far its pivot is off its foot (kit units), and how far its dart's point is from there (world units). */
export const SPEAR = Object.freeze({ radius: 16, up: 1.25, long: 40 });
/** A spear gun: one dart between two rails, that swings and tips about the one point. */
const spearGun = () => plan('speargun', SPEAR.radius, [part('barrel', 'box', [11, 7, 34], [0, 0, -18])], {
  guns: [[0, 0, -SPEAR.long]], pivots: [{ at: [0, 0, 0], guns: [0], yaw: null, pitch: [-10 * DEG, 90 * DEG], rate: [1.8, 1.4], kick: 5, stow: 60 * DEG }],
});

const ROD = [6, 52, 6]; // half of a storm wall's rod, opened
const SLAB = [30, 17, 5.5]; // half of a slab of flank armour: along the ship, up it, and through
/** A twin turret whose barrels go well under its own deck, as the Arsenal's must to leave no way out of every gun's reach. */
export const deepTurret = () => {
  const turret = twinTurret();
  return { ...turret, pivots: turret.pivots.map((v) => ({ ...v, pitch: [-30 * DEG, 90 * DEG] })) };
};

/** One of the Prism's mirrors: a whole face of its Guard's, on its right side (`s` 1) or its left (-1; their frames are each other's mirror images). */
export const mirrorFace = (s) => () => plan('mirror', MIRROR_R, [part('mirror', 'box', [44, 3, 84], [0, 0, 0])], { solids: mirrorSolids(s) });

/** A Maelstrom's gun house (maelstromgun.js): its ball of a hit about its middle, and its two barrels, which turn all the way round and lift from just under its deck to nearly straight up. */
export const gunHouse = () => {
  const hinge = MAEL_GUN.y * GUN_UNIT - HOUSE.high, ahead = -MAEL_GUN.long * GUN_UNIT;
  return plan('gunhouse', HOUSE.radius, [part('turret', 'chamfer', [15, 9, 18], [0, -1.5, 0]), part('barrel', 'box', [8, 3, 18], [0, hinge, -13])], {
    guns: [-1, 1].map((x) => [x * MAEL_GUN.x * GUN_UNIT, hinge, ahead]),
    pivots: [{ at: [0, hinge, 0], guns: [0, 1], yaw: null, pitch: PITCH, rate: [1.5, 1], kick: 0.45 * GUN_UNIT }],
  });
};

/** What each kind of part is planned as, by its role. A slab faces out of the ship's side; a rack's top is up; the Arsenal's launch doors, hatches and rocket boxes lie in its plates (arsenal.js); the Storm Fort's coils and spear guns stand off its ring (stormfort.js), and its walls' rods fly off it (sim/stormwall.js); an Organ's turrets are organ.js's; the Ghost's lie where ghost.js has them, each about as big as the circle it is hit in; the core is the heart of the beam, bare once the prow has fallen away. */
export const WARSHIP_PARTS = Object.freeze({
  // An Ovarch's plate and the gland under it (ovarch.js), each hit in the ball of its radius.
  plate: () => plan('plate', PLATE_R, [part('case', 'box', [16, 5, 16], [0, 0, 0])]),
  reflector: mirrorFace(1),
  gland: () => plan('gland', GLAND_R, [part('case', 'box', [9, 6, 9], [0, 0, 0])]),
  broadside: greatGun,
  turret: twinTurret,
  deckgun: deckGun,
  hangar: cased('hangar', BAY.radius, BAY.half),
  // A Maelstrom's clamp (maelstrom.js): a saddle through its arm, hit a little proud of it on every side.
  clamp: () => plan('clamp', CLAMP.half[0], [part('case', 'box', CLAMP.half.map((v) => 2 * v), [0, 0, 0])], { boxes: [[0, 0, 0, ...CLAMP.half]] }),
  slab: () => plan('slab', 24, [part('plate', 'box', SLAB.map((v) => 2 * v), [0, 0, -1.5])], { boxes: [[0, 0, -1.5, ...SLAB]] }),
  rack: () => plan('rack', 13, [part('hatch', 'box', [15, 9, 26], [0, 0, 0])]),
  frame: cased('frame', 20, LAUNCHER),
  hatch: cased('hatch', 14, HATCH),
  rockets: cased('rockets', 12, TUBES),
  stormcoil: cased('stormcoil', COIL.radius, COIL.half, -COIL.down),
  speargun: spearGun,
  organgun: organGun,
  rocketdrum: drumPlan, catchbeam: catchPlan, scrapbank: bankPlan, // the prison barge's (bargelayout.js)
  organsat: organSat,
  organbay: organBay,
  stormrod: cased('stormrod', 53, ROD),
  rayhorn: rayPart('rayhorn'), raywing: rayPart('raywing'), raytail: rayPart('raytail'),
  nose: cased('nose', 10, [9, 7, 9]), drive: cased('drive', 10, [8.5, 8.5, 6]), veilmast: cased('veilmast', 10, [2.6, 9, 9]), tailgun: cased('tailgun', 10, [8, 6, 9]),
  core: () => plan('core', 14, [part('core', 'box', [24, 24, 24], [0, 0, 0])]),
  bridge: () => plan('bridge', BRIDGE_ROUND, [part('bridge', 'box', [20, 20, 20], [0, 0, 0])]),
});
