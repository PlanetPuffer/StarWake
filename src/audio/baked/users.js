// Which of the game's sounds play a baked recipe (recipes.js), and how: `rate` of its pitch and speed, `sink` the share of that a
// weapon at level 5 loses (a strong gun is a heavier one). How loud each is is in sheet.js `BAKED_SHEET`. What is many shots, or a
// long burst, is a `run` of takes: how many (at level 1 and 5), `gap` seconds apart and, with `hold`, each let go after so long; with
// `fall`, each that much as loud as the one before.
// A sound of several kinds has an entry for each, `name.kind` (see `userOf`).
import { SHOCK } from '../../sim/roguecruiserguns.js';
import { BIG } from '../fight.js';

const LESSER = 1.25; // how much faster, so higher and shorter, a lesser ship's death runs than a great one's
const use = (recipe, rate = 1, sink = 0, run = null) => ({ recipe, rate, sink, run });

/**
 * The heights an enemy's lock rises through: its lower note `f`, a fifth under its second, and the `parts` the two are strong in, which lie together so that
 * the fight gives up one narrow piece, round `at` Hz, for both (mix.js `DUCKS.lock`).
 */
export const LOCKS = Object.freeze([
  { f: 380, parts: [5, 3], at: 1800 }, { f: 520, parts: [3, 2], at: 1560 }, { f: 660, parts: [3, 2], at: 1980 }, { f: 800, parts: [3, 2], at: 2400 },
]);
/** The ticks of a flak ring closing where you are going, by how long the Keep's and the Storm Fort's give you, seconds (sim: `warn`). */
export const FINDS = Object.freeze({ findsKeep: 1.3, findsFort: 1 });
/** Which of them a lock that far on (0 to 1) is nearest to. */
export const lockOf = (progress) => Math.round(Math.max(0, Math.min(1, progress)) * (LOCKS.length - 1));

/** The recipes baked for everyone, in this order; your own guns' and a sector's own (`sectorSounds`) before them, the others when first asked for. */
export const ORDER = Object.freeze(['missileWarn', 'lockWarn0', 'lockWarn1', 'lockWarn2', 'lockWarn3', 'shieldDown', 'lowHull', 'lockTone', 'paint', 'hailCompact', 'hailHegemony', 'objective', 'pulse', 'shield', 'hullLight', 'hullHeavy', 'youHull', 'smallBlast', 'foeBolt', 'foeSlug', 'scatter', 'rail', 'needle', 'launch', 'passing', 'missileHit', 'bigBlast', 'boom', 'siren']);

export const USERS = Object.freeze({
  blaster: use('pulse', 1, 0.08),
  turretShot: use('pulse', 0.72),
  twinShot: use('pulse', 0.84),
  scatter: use('scatter', 1, 0.08),
  rail: use('rail', 1, 0.08),
  needle: use('needle', 1, 0.08),
  spray: use('needle', 0.8, 0.08),
  seeker: use('launch', 1, 0.08),
  penetrator: use('launch', 0.8, 0.08),
  swarm: use('launch', 1.25, 0.08, { n: [6, 12], gap: 0.05, hold: 0.2 }),
  pod: use('launch', 1.1, 0.08),
  massdriver: use('cannon', 1, 0.08),
  ricochetFire: use('cannon', 1.22, 0.08),
  flak: use('cannon', 0.86, 0.08),
  stolenShot: use('cannon', 1.12, 0.2), // its heavy one the lower
  mortar: use('mortar', 1, 0.08),
  mortarstrike: use('mortar', 0.85),
  beam: use('lance', 1, 0.08),
  beamsurge: use('lance', 0.85),
  arc: use('arc', 1, 0.08),
  arcburst: use('arcburst'),
  emp: use('emp', 1, 0.3), // its stronger one longer, and so lower
  acidspit: use('wet', 0.85),
  tendril: use('wet', 1.1),
  'hit.shield': use('shield'),
  'hit.light': use('hullLight'),
  'hit.heavy': use('hullHeavy'),
  'hitYou.shield': use('shield', 0.72), // yours is the lower
  'hitYou.hull': use('youHull'),
  'dropOnYou.shield': use('shield', 0.9), // a drop is lighter than a shot
  'dropOnYou.hull': use('hullHeavy', 1.25),
  plateHit: use('hullLight', 0.8),
  dropOnPlate: use('hullLight', 0.95),
  plateOff: use('hullHeavy', 0.9),
  ricochet: use('hullLight', 1.3),
  breach: use('hullHeavy', 1.12),
  broadsideHit: use('hullHeavy', 0.85, 0, { n: 3, gap: 0.155 }), // a volley's shells, one after another
  closeCall: use('passing'),
  rogueSlugPasses: use('passing', 0.8), // a great gun's slug
  'explosion.missile': use('missileHit'),
  'explosion.small': use('smallBlast'),
  'explosion.large': use('bigBlast'),
  'explosion.great': use('boom'),
  rocket: use('missileHit', 1.15),
  section: use('bigBlast', 0.95),
  frameBlows: use('bigBlast', 1.1),
  missileWarn: use('missileWarn'),
  'lockWarn.0': use('lockWarn0'),
  'lockWarn.1': use('lockWarn1'),
  'lockWarn.2': use('lockWarn2'),
  'lockWarn.3': use('lockWarn3'),
  shieldDown: use('shieldDown'),
  lowHull: use('lowHull'),
  'hail.compact': use('hailCompact'),
  'hail.hegemony': use('hailHegemony'),
  swarmOrders: use('objective'),
  recording: use('recording'),
  siren: use('siren'),
  townSiren: use('townSiren'),
  'horn.ours': use('hornOurs'),
  'horn.theirs': use('hornTheirs'),
  'walkerFinds.keep': use('findsKeep'),
  'walkerFinds.fort': use('findsFort'),
  wardenLamps: use('wardenLamps'),
  lockTone: use('lockTone'),
  paint: use('paint'),
  'foe.energy': use('foeBolt', 1), // others' guns from here: lower, duller and shorter than yours
  rayGun: use('foeBolt', 0.85),
  gateGun: use('foeBolt', 0.8, 0, { n: 4, gap: 0.12 }),
  'foe.kinetic': use('foeSlug', 1),
  droneShot: use('foeSlug', 1.25),
  diverGuns: use('foeSlug', 0.9),
  walkerGuns: use('foeSlug', 0.85),
  walkerWheel: use('foeSlug', 1.1),
  dartFlies: use('foeSlug', 0.8),
  walkerShot: use('shipGun', 0.74),
  walkerCone: use('foeCannon', 0.95, 0, { n: 1, gap: 0, hold: 0.45 }),
  walkerFlak: use('foeCannon', 1.1, 0, { n: 2, gap: 0.07, hold: 0.2 }),
  diverShot: use('foeCannon', 0.88),
  'broadside.navy': use('shipGun', 1, 0, { n: 6, gap: 0.11 }),
  'broadside.bloom': use('bloomGun', 1, 0, { n: 5, gap: 0.14 }),
  rogueShellFires: use('foeCannon', 1, 0, { n: 1, gap: 0, hold: 0.2 }),
  strikeShot: use('foeCannon', 1.15, 0, { n: 1, gap: 0, hold: 0.16 }),
  shutterThrows: use('foeCannon', 0.72, 0, { n: 1, gap: 0, hold: 0.4 }),
  rogueRocketsAway: use('launch', 0.62, 0, { n: [0, 1], gap: 0.16, hold: 0.6 }), // asked with how many; your own launch, lower and let go sooner
  walkerRocket: use('launch', 0.68, 0, { n: 1, gap: 0, hold: 0.45 }),
  walkerSends: use('launch', 0.64, 0, { n: 1, gap: 0, hold: 0.6 }),
  bulwarkMissile: use('launch', 0.7, 0, { n: 1, gap: 0, hold: 0.4 }),
  greatRocket: use('launch', 0.52, 0, { n: 1, gap: 0, hold: 1.4 }),
  diverSends: use('launch', 0.6, 0, { n: 1, gap: 0, hold: 0.7 }),
  'boltStrikes.small': use('zap'), // electric from here: the small a clean zap, the great thunder
  zapped: use('zap', 1.15),
  ballCrackle: use('zap', 1.3),
  chainRuns: use('zap', 0.85, 0, { n: 4, gap: 0.11, fall: 0.85 }), // a zap for each, one on the next's heels
  rogueShock: use('zap', 0.92, 0, { n: 1 + Math.round(SHOCK.time / SHOCK.beat), gap: SHOCK.beat, fall: 0.8 }), // and a bite at each beat
  'boltStrikes.great': use('lightning'),
  rogueBoltStrikes: use('lightning', 1.08),
  arcStrikes: use('lightning', 1.2),
  thunderClaps: use('lightning', 0.9),
  boltStrike: use('lightning', 0.85),
  surgeGoes: use('lightning', 0.78),
  bubbleBursts: use('lightning', 0.74),
  greatStrike: use('lightning', 0.62),
  raySnaps: use('jaws'), // great blades, lances and weight from here
  cageShuts: use('jaws', 0.86),
  jawsShut: use('berth'),
  clampTakes: use('jaws', 1.3, 0, { n: 1, gap: 0, hold: 0.26 }),
  wallCracks: use('jaws', 1.1, 0, { n: 1, gap: 0, hold: 0.2 }),
  bladeClack: use('jaws', 1.45, 0, { n: 1, gap: 0, hold: 0.13 }),
  droneSnap: use('jaws', 1.9, 0, { n: 1, gap: 0, hold: 0.06 }),
  rayLance: use('foeLance'),
  rayTight: use('foeLance', 0.9, 0, { n: 1, gap: 0, hold: 0.8 }),
  'glassShot.thick': use('foeLance', 0.95, 0, { n: 1, gap: 0, hold: 0.8 }),
  'glassShot.thin': use('foeLance', 1.05, 0, { n: 1, gap: 0, hold: 0.36 }),
  cannonThrows: use('foeLance', 0.84, 0, { n: 1, gap: 0, hold: 0.45 }),
  walkerStamps: use('quake'),
  walkerStep: use('quake', 1.15, 0, { n: 1, gap: 0, hold: 0.8 }),
  walkerKnee: use('quake', 0.94, 0, { n: 2, gap: 0.55 }), // it gives, and its weight comes down
  podLands: use('quake', 0.88),
  diggerLands: use('quake', 1.25, 0, { n: 2, gap: 0.3, hold: 0.3, fall: 0.7 }), // and bounces
  rogueGreat: { ...use('greatCharge'), exact: true }, // great guns from here: the rogues' as it is, the Hegemony's the quicker, an organ's the deeper, your satellite's with its own short charge
  rogueGreatFires: use('greatShot'),
  destroyerCrack: use('greatShot', 1.25),
  'soundLeaves.great': use('greatShot', 0.8),
  greatGun: use('satGun'),
  destroyerThump: use('wave', 0.85),
  shockBursts: use('wave', 1.3),
  pulseGoes: use('wave', 1.1),
  'gateFire.deep': use('gateBlow'),
  'gateFire.thin': use('gateBlow', 1.5),
  gateClaps: { ...use('gateBlow', 0.8), after: 0 }, // as its wheels meet, and its rush as it is by you
  'shipDies.steel': { ...use('wreckSteel'), after: 5 }, // a great ship's death: it splits 5 s into the recipe (recipes.js `SPLIT`), and that is when the eye sees it
  'shipDies.living': { ...use('wreckLiving'), after: 5 },
  'shipDies.scrap': { ...use('wreckScrap'), after: 5 },
  'shipDies.steel.lesser': { ...use('wreckSteel', LESSER), after: 5 }, // a cruiser's or a destroyer's: the same, a size smaller
  'shipDies.living.lesser': { ...use('wreckLiving', LESSER), after: 5 },
  'shipDies.scrap.lesser': { ...use('wreckScrap', LESSER), after: 5 },
  gateRush: { ...use('wave', 0.75), after: 0.09 },
});

/** What a hit not shrugged off lands on that has a baked sound: living flesh, a weak hit and a sealed hull keep their own. */
const struck = (surface, effect) => (effect === 'weak' || effect === 'sealed' || surface === 'creature' ? null : surface === 'shield' ? 'hit.shield' : effect === 'strong' ? 'hit.heavy' : 'hit.light');
const KINDS = {
  shipDies: (split, kind) => `shipDies.${kind}`,
  broadside: (side) => (side === 'bloom' ? 'broadside.bloom' : 'broadside.navy'),
  gateFire: (seconds, high) => (high > 0.5 ? 'gateFire.thin' : 'gateFire.deep'),
  soundLeaves: (great) => (great ? 'soundLeaves.great' : null), // its small one is a puff, not a gun
  lockWarn: (progress) => `lockWarn.${lockOf(progress)}`,
  hail: (side) => (side === 'hegemony' ? 'hail.hegemony' : 'hail.compact'),
  horn: (yours) => (yours ? 'horn.ours' : 'horn.theirs'),
  walkerFinds: (seconds) => (seconds < (FINDS.findsKeep + FINDS.findsFort) / 2 ? 'walkerFinds.fort' : 'walkerFinds.keep'),
  hit: struck,
  foe: (kind) => (kind === 'energy' || kind === 'kinetic' ? `foe.${kind}` : null), // others' missiles and the Bloom's acid are not guns of these kinds
  hitYou: (shield) => (shield ? 'hitYou.shield' : 'hitYou.hull'),
  dropOnYou: (shield) => (shield ? 'dropOnYou.shield' : 'dropOnYou.hull'),
  boltStrikes: (small) => (small ? 'boltStrikes.small' : 'boltStrikes.great'),
  glassShot: (thick) => (thick ? 'glassShot.thick' : 'glassShot.thin'),
  explosion: (size, place) => (place?.what ? `explosion.${place.what}` : size > BIG ? 'explosion.large' : 'explosion.small'),
  frameBlows: (full) => (full ? 'frameBlows' : null), // empty, it is one flat bang
  breach: (link) => (link > 0 ? null : 'breach'), // an arc's short pings climb: not a blow
};
/** The entry of `USERS` that sound `name` plays by, asked with its own arguments, or null: always the plain one. */
export const userOf = (name, a, b) => (KINDS[name] ? KINDS[name](a, b) : name);
/** Each fight, by what a sim says of it, that plays what only some sectors bake: its entries of `USERS`, one for a recipe. A new line that plays one is held to this by tests/baked.test.js. */
const SIDES = ['broadside.navy', 'broadside.bloom'];
const BOSSES = { carrier: [...SIDES, 'destroyerCrack', 'destroyerThump'], stormfort: ['pulseGoes', 'zapped', 'boltStrike'], devilfish: ['cageShuts', 'rayLance'], ironmaw: ['cageShuts'], prism: ['rayLance'], barge: ['cageShuts', 'rayLance'], organ: ['soundLeaves.great'], droneswarm: ['shockBursts', ...SIDES, 'cageShuts', 'rayLance'] };
const ROLES = { warden: ['wardenLamps'], striker: ['strikeShot'], shutter: ['strikeShot'] };
const WALKERS = { keep: ['walkerFinds.keep'] };
const FIGHTS = [
  [(sim) => sim.voyage, ['recording']],
  [(sim) => sim.baseFight, ['greatGun', 'destroyerCrack', 'destroyerThump', 'townSiren', 'strikeShot', ...SIDES, 'cageShuts', 'jawsShut', 'walkerStamps']],
  [(sim) => sim.front, ['horn.ours', 'horn.theirs', 'boltStrike']],
  [(sim) => sim.walker, ['walkerShot', 'strikeShot', 'walkerStamps']],
  [(sim) => sim.fort, ['walkerFinds.fort', 'walkerShot', 'strikeShot']],
  [(sim) => sim.diver, ['strikeShot']],
  [(sim) => sim.satBelow || sim.cruiserDue, SIDES],
  [(sim) => sim.mission?.kind === 'standoff' || sim.mission?.kind === 'starwake', [...SIDES, 'destroyerCrack', 'destroyerThump']], // (the last duel's window has a Dreadnought)
  [(sim) => sim.rogueCruiserDue, ['rogueGreat', 'rogueGreatFires', 'strikeShot',  'cageShuts', 'zapped', 'boltStrike']],
  [(sim) => sim.mission?.kind === 'starwake', ['gateFire.deep']],
  [(sim) => sim.hazards?.kind === 'lightning', ['boltStrike']],
];
/** What a side's great ships are of, by how they die (`shipDies`): the navies' are steel. */
const MADE_OF = { bloom: 'living', rogue: 'scrap' };
export const madeOf = (side) => MADE_OF[side] ?? 'steel';
/** Which death of `shipDies` a ship of `side` dies, `lesser` a cruiser's or a destroyer's. */
export const deathOf = (side, lesser = false) => madeOf(side) + (lesser ? '.lesser' : '');
/** The entries of `USERS` for the deaths a sim may yet have, each once. */
export const deathsDue = (sim) => [...new Set((sim.lossesDue ?? []).map(({ side, lesser }) => `shipDies.${deathOf(side, lesser)}`))];
/** The entries of `USERS` that only some sectors can play and these can, sims made or being made: made ahead for them and let go after. Two stand at once in an attack fought in two places. */
export const sectorSounds = (...sims) => [...new Set(sims.flatMap((sim) => [
  ...FIGHTS.flatMap(([has, sounds]) => (has(sim) ? sounds : [])), ...(WALKERS[sim.walker?.id] ?? []), ...(BOSSES[sim.bossDue] ?? []),
  ...[...sim.enemies, ...sim.waves.flat()].flatMap(({ role }) => ROLES[role] ?? []),
  ...deathsDue(sim),
]))];
/** The sound that entry `user` of `USERS` is of. */
export const soundOf = (user) => user.split('.')[0];
