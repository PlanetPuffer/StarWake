// The sim's actors in the scene: its ships with their looks, their damage and their wrecks (see damagelook.js and
// wreckage.js), the effects, ordnance, an Ovarch's acid cloud, drone, flares, breach marks, aim lines and tethers,
// and on a surface its sites and domes, with the handling of every event they draw. The game's view composes them
// with a sector's world (see view.js); the encounters show with a tiny scene of its own (see show.js).
// Every ship comes and goes by the sim's own events: `spawn` draws it, `despawn` takes it away.
import * as THREE from 'three';
import { createSlugTrails } from './slugtrails.js';
import { burnerYaw } from './burners.js';
import { createCarbineBeam } from './carbinebeam.js';
import { createFins } from './needlefins.js';
import { commandDroneMesh, createDroneSwarmView } from './droneswarmview.js';
import { beatOf } from './creature.js';
import { shielded } from '../sim/capitalraid.js';
import { TURRET_ROLE, createTurrets, turretPose } from './turrets.js';
import { capitalSlide } from './capital.js';
import { bankLit, beaconColor, buildShipMesh, cloakOpacity, shellOpen, strobeColor, veilOpacity } from './ships.js';
import { createDroneView } from './drone.js';
import { flightWant } from './playership.js';
import { BOLTED } from '../gen/shipkit/kit.js';
import { GUARD_BORE } from '../gen/shipkit/skyguard.js';
import { openPlates, wholeWings } from '../gen/shipkit/starwake.js';
import { raidersAhead } from './raidersahead.js';
import { grazerLamps, grazerWake } from './grazerwake.js';
import { thornLight } from './thornlight.js';
import { createWalls } from './walls.js';
import { wardenSigns } from './wardenwash.js';
import { landerLook } from './landerlook.js';
import { createLanderShields } from './landershield.js';
import { createRaiderPlates } from './raiderplates.js';
import { createStalkerLook } from './stalkerlook.js';
import { raiderTell } from './raidertells.js';
import { buildSlices, pending, specOf, want, wantBoss, wantPilot, wantPlated, wantRaiders, wantSpore } from './kitbuild.js';
import { createPackView } from './pack.js';
import { wantDiver } from './diverview.js';
import { wantFort } from './fortview.js';
import { fortLines } from './fortlines.js';
import { createTwoGunsView, twoGunShapes } from './twoguns.js';
import { createLash } from './lash.js';
import { buildGate, createGateView } from './gateview.js';
import { createDestroyers } from './destroyerview.js';
import { PLACE, createWarshipViews, isWarship, onWarship, rollLevels, warshipPart } from './warshipview.js';
import { createBargeFire } from './bargeview.js';
import { createStormLight } from './stormlight.js';
import { flankOf } from '../sim/batteries.js';
import { createFlaresView } from './flares.js';
import { createBreachMarks } from './breachmarks.js';
import { createChainArcs } from './chainarc.js';
import { breachFactor } from '../sim/breach.js';
import { RELAY_FLASH, ROLE_STATS, SALVO_TELL, TENDER_TELL, emitterTell, sawRevs, spitTell } from '../sim/ai.js';
import { BOW } from '../sim/ironmawfight.js';
import { mawOf } from '../sim/boss.js';
import { REPAIR } from '../sim/groundcrew.js';
import { hardness } from '../sim/staying.js';
import { inOneGo } from '../core/steps.js';
import { forwardOf } from '../sim/flight.js';
import { HYPERSPACE_TIME } from '../sim/hyperspace.js';
import { WAKE_TIME } from '../sim/wake.js';
import { RIPPLE_RADII, slideOffset } from './arrival.js';
import { outpostAt } from '../gen/baseplan.js';
import { gunsNear } from './base/outpost.js';
import { STRUCTURES } from '../gen/sites.js';
import { createEffects, flashSize, muzzleColor } from './effects.js';
import { createHeavyFire } from './heavyfire.js';
import { armsChange, showStar } from './starwakearms.js';
import { flashes, rippleLands } from './warshots.js';
import { bankLevels } from './organview.js';
import { createThrusters, easeLevels, jetLevels, shipMotion } from './thrusters.js';
import { createDamageLook } from './damagelook.js';
import { createFreighterLook } from './freighterlook.js';
import { createTrafficFalls } from './trafficfalls.js';
import { brokenSatellite, scorchedIn } from './satellites.js';
import { brokenLitter } from './rogueview.js';
import { createWreckage } from './wreckage.js';
import { createHusks } from './husks.js';
import { budShapes, createSpentBuds } from './bud.js';
import { createOrdnanceView } from './ordnance.js';
import { createBurstWalls } from './burstwall.js';
import { SPORE_PUFF, createCloudView } from './cloud.js';
import { createDebrisView } from './debris.js';
import { gantryLines } from './gantrylines.js';
import { filling } from '../sim/abilities.js';
import { walkerMark } from './walkermark.js';
import { abilityLines, createLines, lineShotLines, raiderLines, walkerLines } from './lines.js';
import { createOrganSound } from './organsound.js';
import { createOrganRing } from './organring.js';
import { createDarkBeams } from './darkbeams.js';
import { createRayLight } from './raylight.js';
import { MAX_LINES as MAX_SHOTS } from '../sim/lineshot.js';
import { createSites } from './sites.js';
import { createConvoyView } from './convoy.js';
import { createDomes } from './domes.js';
import { easeFlame, flameLength } from './flames.js';

const ROCK_NEAR = 3; // units off a rock's sphere a hit is still on it: a bolt stops a little short
const CRAWLER_PARTS = new Set(['crawlerrack', 'crawlergun']);
const SAP_BURST = 2 * GUARD_BORE;           // units: how wide the puff of a sky guard's flak is, no wider than the bore it left
const LANDED = new Set(['shellpod', 'bell', 'bulwark', 'digger', 'skyguard']); // the Bloom's on your base's ground: drawn all together (bloomarmy.js)
const STUN_SPARKS = 8; // per second, on a ship an EMP left drifting
const LEAN = 0.2, LEANS = 0.5; // a ship with an engine shot off lists this far to that side (radians), easing there in about this long (s)
const ASTERN = new THREE.Vector3(0, 0, 1);
const SEAL_FLASH = 0.6; // s a boss's seams flare for as its hull seals…
const SEAL_FLARE = 2;   // …this many times over their sealed glow at first
const SEAL_REACH = 0.5; // …under a flash of light sized for a ship this share of its radius
const REPAIR_SPARKS = 10; // per second, on an ace while its repair runs
const MARKED_FLAK = new Set(['carrier', 'broadside']); // whose flak shells burst inside a ring drawn for them (see ordnance.js)
const WALL_SMOKE = 5; // a flak battery's bursts each leave a puff this big, that hangs a moment
const NOVA_TELL = 0.25; // a nova ace's rim flickers while its shield is under this share (its burst comes as it breaks)
const JELLY_TELL = 1;  // a jelly's lights swell over its last second before a pulse
const BUD_BUDS = 0.3; // s for the Bloom's bud to come out of a wreck to its own size, its plates open

const SPIT_FILLS = 0.5, SPIT_WINDS = 0.6; // a spitter's sac fills over this after it spits, and slackens past this with no more
const walks = new WeakMap(); // by the mesh of one that crawls or drives, where it last stood and how far it has gone
/** Steps `mesh`'s legs, or runs its treads, over the ground it has covered. */
function walkOn(mesh) {
  const at = mesh.position, gone = walks.get(mesh) ?? { last: at.clone(), far: 0 };
  gone.far += gone.last.distanceTo(at);
  gone.last.copy(at);
  walks.set(mesh, gone);
  mesh.userData.setWalk(gone.far);
}
const HIVE_TELL = 1;   // a hive's pores swell over the last second before it sends a spore
const DISH_TURN = 0.8; // a radar dish turns this fast (radians a second)
const ACID_SHOWN = 0.2; // s between two splashes of the rogues' cruiser's acid on you
const HOT = 0.8, COOLING = 1.8, WHIRLS = 0.5; // a vehicle's muzzle, and s it takes to cool; a flak tank's barrels go round till this long after a shot
const JELLY_SWELL = 0.4;  // a jelly's bell swells this much wider before it bursts
const LID_OPEN = 0.7;  // a barbshell's upper valve swings this far open (radians)
const SPIT_FLING = 22;  // an Ovarch's acid is flung this far from its maw…
const SPIT_CONE = 0.35; // …within this of its line (radians)
const SPIT_GOUT = 0.4;  // your acid spit's droplets, within about its gout's cone (see abilities.js SPIT_CONE)
const FRAME_BLAST = 3;   // a frame of launch doors has its own blow besides (ribbons.js)
const COMMAND_BLAST = 5; // a command drone's while another lives: small enough to see its drones' lights go out round it
const FITTING_BLAST = 8; // a great ship's fitting blows no bigger than one this big: several go at once, on a hull that stays
const LOAD_PUFF = 2; // the smoke a vehicle trails that falls out of a dropship shot down with it aboard
const YOUR_BLAST = 2; // a missile's on your own hull, a ship's length before the camera: any bigger and it is all you see for half a second
const FIELD_BLAST = 3.5; // the first of an airfield's blasts, over the rest that come (airfieldBurst)
const DARK_BEAT = 0.3; // a moment both its strobes are dark: a Starwake that has stopped
const DIM = 0.22; // how much of its engines' flame is left the Starwake with its boost spent
const LANDER_BLAST = 16; // a dropship over your base: its hull stays to fall and burn, seen, not hidden in a flash as wide as it is
const FALLS_BLAST = 2; // the blast of a ship shot down over a battle, which burns on as it falls: its light is some 20 wide
const FLAK_HEART = Object.freeze({ yours: new THREE.Color(0.5, 0.95, 2.4), theirs: new THREE.Color(2.6, 1.1, 0.3) }); // what a flak burst's middle glows in over a battle
const COOKS = 7, COOK = 0.45; // the blasts of a command crawler's end after the first, and s between two
const FELLED = Object.freeze({ first: 0.35, apart: 0.7 }); // s after a wreck strikes that the first gun it takes is seen to go, and each one after
const WAR_BLAST = 3; // the most of a vehicle's between two armies: four or five go up a minute, and the earth with each (render/groundwar.js)
const FUME_UP = new THREE.Vector3(0, 1, 0); // a ship your spit burns fumes all round (a flung sphere's axis)…
const CLING_EVERY = 0.3;  // a boss's acid on you fumes this often, seconds, while it lasts…
const CLING_DROPS = 6;    // …this many droplets
const FUME_DROPS = 20; // …a few droplets a puff, so a gout through a pack is not thousands
export const RECOIL_IN = 0.04;  // a mount's barrels slide back over this long (s) as a shot leaves…
export const RECOIL_OUT = 0.25; // …and run out again over this long

/**
 * How far back a mount's barrels are slid `age` (s) after its last shot, as a share of its kick: back over RECOIL_IN,
 * out again over RECOIL_OUT, at rest otherwise.
 */
export function recoil(age) {
  if (!(age > 0) || age >= RECOIL_IN + RECOIL_OUT) return 0;
  return age < RECOIL_IN ? age / RECOIL_IN : 1 - (age - RECOIL_IN) / RECOIL_OUT;
}

/**
 * How lit a shockwave emitter is at time `t` (a role with a `pulse` clock: a shock machine, a pulse drone): it gathers
 * and flickers over the tell before each pulse (see emitterTell), dim between and while stunned.
 */
export function emitterGlow(ship, t) {
  const g = emitterTell(ship);
  return g > 0 ? 0.3 + 0.7 * g * (0.75 + 0.25 * Math.sin(t * 34)) : 0.2;
}

const HOARD_SWELL = 0.15; // a scavenger with a full hoard is drawn this much bigger…
const CHEW_HEAT = 0.12;   // …and its maw burns this much hotter for each thing chewed toward its next spit, up to…
const CHEW_TOP = 4;       // …this many
const VIOLET_JETS = new THREE.Color(0.75, 0.35, 1.6); // the jets of your violet self (sim/starwakeagain.js)
const SPIT_FLARE = 0.9;   // in its spit's tell its maw flares up to this much hotter again (see spitTell)

const _maw = new THREE.Vector3();
const SPIT_RING = 45;   // the Ironmaw's maw draws a ring this wide in on itself through its spit's tell…
const JAWS_RING = 70;   // …and one this wide through its jaws', which shows from where its teeth do not

/**
 * The rings closing on an Ironmaw's maw as its spit and its jaws come, each given to `draw` as its `radius` when whole
 * and how far out it stands now (`share`, 1 as the tell starts, 0 as the attack lands). Told at once, both show.
 */
export function mawRings(ship, draw) {
  const spit = spitTell(ship);
  if (spit > 0) draw(SPIT_RING, 1 - spit);
  if (ship.ai.jaws > 0 && !(ship.stun > 0)) draw(JAWS_RING, ship.ai.jaws / ROLE_STATS.ironmaw.jaws.tell);
}

/** How big a scavenger is drawn: it fattens with its hoard, up to HOARD_SWELL more at its intake's `hold`. */
export const hoardSwell = (ship) => 1 + (HOARD_SWELL * ship.ai.hoard.length) / ROLE_STATS[ship.role].well.hold;

/**
 * How hot a scavenger's maw burns at time `t`: a low flicker, hotter for what it has chewed toward its next spit, and
 * flaring through its spit's tell (spitTell), brighter as the spit nears.
 */
export const mawHeat = (ship, t) => 0.35 + CHEW_HEAT * Math.min(CHEW_TOP, ship.ai.chewed) + SPIT_FLARE * spitTell(ship) + 0.06 * Math.sin(t * 7);

/**
 * How lit a buzzsaw's saw is at time `t`: dark while it is stopped (stunned), blazing while its host comes for you with
 * it (revving, dashing or grinding: see sawRevs), else glowing as it spins.
 */
export function sawGlow(ship, t) {
  if (ship.stun > 0) return 0.05;
  return sawRevs(ship.mount.host) ? 0.85 + 0.15 * Math.sin(t * 30) : 0.55 + 0.15 * Math.sin(t * 9);
}

/** A living part heaving: slow swells and slack breaths, never past the size it is hit at. */
function heave(ship, mesh, t) {
  const { design } = ship.plan;
  if (design === 'sac') mesh.scale.setScalar(0.93 + 0.07 * Math.sin(t * 1.3) ** 2);
  else if (design === 'bladder') mesh.scale.setScalar(0.9 + 0.1 * Math.sin(t * 0.9) ** 2);
}

/** How a brood's creature is drawn: at its stage, in your own light (see ships.js buildShipMesh). */
const broodLook = (ship) => (ship.brood ? { stage: ship.brood.stage, own: true } : undefined);

const _foeAt = new THREE.Vector3(), _homeward = new THREE.Quaternion();
const THORN_BLAZE = 9; // how bright the living hull on the old guard burns as its thorns are due
/**
 * How each creature, lit ground target, lit boss part and glowing raider moves and glows, per frame: `t` is the time,
 * offset per ship so they do not beat together.
 */
const LOOKS = {
  rammer(ship, mesh, t) { // it glows as it closes on you (its charge), flickering faster the nearer it comes
    const { charge } = ship.ai;
    mesh.userData.setGlow(charge * (0.6 + 0.4 * Math.sin(t * (8 + charge * 20))));
  },
  grazer: (ship, mesh) => (ship.ai.charge > 0 ? mesh.userData.setGlow(1) : mesh.userData.setGlow(0, 0.25)), // its lamps, low till it pops up (their flare: grazerwake.js)
  warden: (ship, mesh) => (ship.ai.charge > 0 ? mesh.userData.setGlow(1) : mesh.userData.setGlow(0, 0.25)), // and its (wardenwash.js)
  jelly(ship, mesh, t) {
    const tell = Math.max(0, 1 - ship.ai.timer / JELLY_TELL); // its bell swells and lights before it bursts
    mesh.userData.setSwell(JELLY_SWELL * tell);
    mesh.userData.setGlow(tell + 0.05 * (1 + Math.sin(t * 2.6)));
  },
  leech(ship, mesh, t) {
    mesh.userData.setGlow(ship.latch ? 0.5 + 0.5 * Math.sin(t * 14) : 0.05 + 0.05 * Math.sin(t * 4));
  },
  rider(ship, mesh, t) { // a slow, deep throb while it holds a ship, unlike a leech's quick flicker
    mesh.userData.setGlow(ship.latch ? 0.6 + 0.4 * Math.sin(t * 5) : 0.05 + 0.05 * Math.sin(t * 3));
  },
  husk(ship, mesh) { // the Bloom's bud shuts over a wreck as it creeps, its light beating faster, brightest as it nears rising
    const { creep } = ship.ai, { userData } = mesh;
    userData.setShown(!ship.claim.hauled); // the Crescent's hold on one is drawn with its line (crescentview.js)
    mesh.scale.setScalar(Math.min(1, 0.05 + (creep * WAKE_TIME) / BUD_BUDS));
    userData.setGrowth(creep);
    userData.setGlow(0.8 * creep * creep + 0.1 * (1 + Math.sin(WAKE_TIME * creep * (3 + 6 * creep))));
  },
  spore(ship, mesh, t) {
    mesh.userData.setGlow(0.3 + 0.3 * Math.sin(t * 9));
  },
  ironmaw(ship, mesh, t) { // its furnace burns hotter as it is hurt, as its bow opens and through its spit's tell; its rail and brow light through the charge and blaze through the lock
    const { dmg, ai } = ship, open = Math.min(1, ai.open);
    mesh.userData.setHeat(Math.max(open * (0.9 + 0.1 * Math.sin(t * 26)), 0.65 * (1 - dmg.hull / dmg.hullMax) + 0.08 * Math.sin(t * 3)) + SPIT_FLARE * spitTell(ship));
    mesh.userData.setGlow(ai.charge.mode === 'lock' ? 0.8 + 0.2 * Math.sin(t * 30) : ai.charge.mode === 'charge' ? 0.5 * ai.charge.charge : 0);
  },
  capacitor(ship, mesh, t) {
    mesh.userData.setGlow(bankLit(ship) ? 0.9 + 0.1 * Math.sin(t * 18) : 0.06); // lit in its turn as the rail charges
  },
  pulser: (ship, mesh, t) => mesh.userData.setGlow(emitterGlow(ship, t)),
  pulsedrone: (ship, mesh, t) => mesh.userData.setGlow(emitterGlow(ship, t)),
  anvil: (ship, mesh) => mesh.userData.setGlow(ship.ai.glint > 0 ? 1 : 0), // its turret's diamond burns as its shell is due
  scavenger(ship, mesh, t) { // its maw burns hotter for what it has chewed, and it fattens with its hoard
    mesh.scale.setScalar(hoardSwell(ship));
    mesh.userData.setHeat(mawHeat(ship, t));
  },
  rival(ship, mesh, t) { // the living hull on the old guard blazes as its thorns are due (see lastwatch.js)
    if (ship.guarding) mesh.userData.setHeat(ship.guarding.glows * (THORN_BLAZE + 2 * Math.sin(t * 34)));
    if (ship.star) mesh.userData.setCloak(ship.cloaked ? cloakOpacity(t) : 1);
  },
  launcher(ship, mesh) { // its rack of nine as it empties, the blade in its mouth from its spin-up through its burst, its lamps out while jammed
    const { ai } = ship;
    mesh.userData.setGlow(0, ship.stun > 0 ? 0 : 0.6);
    mesh.userData.stock(0, ai.loaded);
    mesh.userData.stock(1, ai.mode === 'reload' ? 0 : 1);
  },
  buzzblade: (ship, mesh, t) => mesh.userData.setGlow(sawGlow(ship, t)),
  buzzsaw: (ship, mesh, t) => mesh.userData.setGlow(sawRevs(ship) ? 0.8 + 0.2 * Math.sin(t * 20) : 0.35), // its eye burns as it comes for you
  gear(ship, mesh, t) { // its hub sparks while it is jammed
    mesh.userData.setGlow(ship.jam > 0 ? 0.5 + 0.5 * Math.sin(t * 40) : 0.15);
  },
  mimic(ship, mesh, t, now, dt) {
    if (!mesh.userData.wake) return; // your own
    const lunges = ship.ai.mode === 'lunge'; // asleep, a rock like any other; awake it stands open, wider and brighter as it lunges
    mesh.userData.wake(ship.hidden ? 0 : lunges ? 1 : 0.8 + 0.05 * Math.sin(t * 3), dt);
    mesh.userData.setGlow(lunges ? 1 : 0);
  },
  veilwing(ship, mesh, t) {
    mesh.userData.setCloak(veilOpacity(ship, t)); // veiled, a shimmer and its rim
    const { mode } = ship.ai;
    mesh.userData.setGlow(mode === 'tell' ? 0.8 + 0.2 * Math.sin(t * 24) : mode === 'rake' ? 0.6 : 0.12); // its markings flare before a rake
  },
  barbshell(ship, mesh, t) {
    const open = shellOpen(ship);
    mesh.userData.setLid(open * LID_OPEN); // its upper valve swings up on its hinge…
    mesh.userData.setGlow(ship.ai.mode === 'tell' ? 0.8 + 0.2 * Math.sin(t * 20) : 0.35 * open); // …glowing within as it opens
  },
  generator(ship, mesh, t) {
    mesh.userData.setGlow(0.15 + 0.15 * Math.sin(t * 2.2)); // the core's slow pulse
  },
  hive(ship, mesh, t) {
    mesh.userData.setGlow(Math.max(0, 1 - ship.ai.timer / HIVE_TELL)); // it swells and lights before a spore (its breathing is its model's own)
  },
  eggsac(ship, mesh, t) { LOOKS.hive(ship, mesh, t); }, // a hatching sac breathes and swells as a hive does
  crawler(ship, mesh) { // its legs step it over the ground it covers
    walkOn(mesh);
  },
  bay: heave, // a Hive-ark's sacs and bladders (a navy's bays and engines are still)
  engine: heave,
  burner(ship, mesh, t) {
    mesh.userData.setGlow(0.7 + 0.3 * Math.sin(t * 17 + ship.id)); // its pilot lights gutter
    mesh.userData.setTurn(burnerYaw(ship)); // what throws its fire turns with the fire
  },
  vehicle(ship, mesh, t, now) {
    const { out, charge, shots } = ship.ai, since = now - ship.pivots[0].fired;
    if (!ship.ai.walker) walkOn(mesh);
    mesh.userData.setAct(out);
    if (!ship.ai.walker) mesh.userData.state.tuck = ship.ai.tuck ?? 0; // its shoulders come out as it leaves its dropship
    mesh.userData.setGlow(charge); // its coils light as its gun charges
    if (ship.ai.loaded !== undefined) mesh.userData.stock(1, ship.ai.loaded); // the rockets on its rails
    mesh.userData.setHeat(HOT * Math.max(0, 1 - since / COOLING)); // its muzzle glows after a shot
    mesh.userData.setFire(shots, recoil(since), since < WHIRLS);
  },
  spitter(ship, mesh, t, now) {
    const since = now - ship.pivots[0].fired; // its jaws gape and its sac fills after each gob, for the next
    mesh.userData.setGlow(since < SPIT_WINDS ? Math.min(1, since / SPIT_FILLS) : 0);
  },
  battery(ship, mesh) {
    mesh.userData.setGlow(0.08 + 0.92 * Math.max(0, 1 - ship.ai.timer / SALVO_TELL)); // its lids open and light before a salvo
  },
  mortar(ship, mesh) {
    mesh.userData.setGlow(0.12 + 0.88 * Math.min(1, ship.ai.flash * 4)); // its mouth flashes as a mine leaves it
  },
  beamtower(ship, mesh) {
    const { mode, charge } = ship.ai;
    mesh.userData.setGlow(mode === 'fire' ? 1 : mode === 'aim' ? 0.25 + 0.75 * charge : 0.1); // its lens gathers as it aims
  },
  popup(ship, mesh) {
    mesh.userData.setAct(ship.ai.up); // its lids, its column and its barrel
    mesh.userData.setGlow(ship.ai.charge);
  },
  flakbattery(ship, mesh) {
    mesh.userData.setAct(ship.ai.cool); // its breeches open and its barrels glow till it is cold
    mesh.userData.setGlow(ship.ai.charge); // its mouths light pair by pair
  },
  rocketcarrier(ship, mesh) {
    walkOn(mesh);
    mesh.userData.setAct(ship.ai.up); // it settles, its spine lifts and its pods fan
    mesh.userData.setGlow(ship.ai.charge);
  },
  repairrig(ship, mesh) {
    const { open, spent, left } = ship.ai;
    walkOn(mesh);
    mesh.userData.setAct((open + spent) / 2); // its shell opens and its arms reach; then they fall
    mesh.userData.setGlow(left / REPAIR.charges);
  },
  smokegun(ship, mesh) {
    mesh.userData.setAct(ship.ai.load); // the next bomb rolls down its chute
    mesh.userData.setGlow(ship.ai.charge);
  },
  pointdef(ship, mesh) {
    const { track, timer } = ship.ai;
    mesh.userData.setGlow(timer > 0 ? 0.9 : track ? 0.45 : 0.15); // its eye wakes as it turns and flares as it fires
  },
  radar(ship, mesh, t) {
    mesh.userData.setTurn(t * DISH_TURN); // the dish turns on its mast; the cabin stands
    mesh.userData.setGlow(0.2 + 0.1 * Math.sin(t * 3));
  },
  relay(ship, mesh, t) {
    mesh.userData.setTurn(t * DISH_TURN); // its head turns; its lamps flash each time it calls
    mesh.userData.setGlow(0.25 + 0.75 * Math.min(1, ship.ai.flash / RELAY_FLASH));
  },
  station(ship, mesh, t, time, dt) { // each light turret turns to what it last fired at
    ship.turrets.forEach(({ pos, up, foe }, i) => {
      if (!foe?.alive) return;
      const to = _foeAt.copy(foe.flight.position).sub(ship.flight.position).applyQuaternion(_homeward.copy(ship.flight.quaternion).invert()).sub(pos);
      mesh.userData.swingGun(i, Math.sign(up.y) * (Math.atan2(-to.x, -to.z) - Math.atan2(-up.x, -up.z)), dt);
    });
  },
  tender(ship, mesh) {
    mesh.userData.setGlow(ship.ai.timer < TENDER_TELL ? 0.95 : 0.15); // its rack light, lit before each mine leaves
  },
};
// setPivotGlow's levels for a flank's muzzles: faintly lit when it is loaded, all but dark when not (0 is a lit mount's idle glow).
const LOADED_GLOW = 0.35, UNLOADED_GLOW = -0.1;
const FEED_REACH = 300;    // as the sim's: a wreck this near a brood's creature that has prey is one it eats (see broodwing.js)
const CRUISE = 70;         // a creature beats at its gait's own pace hanging still, twice as fast at this speed…
const TURN_FULL = 1.4;     // …its tail swung all the way over turning this fast (radians a second)
const BUILD_MS = 3;       // a frame's share for building the kit ships still wanted (see kitbuild.js)
const HURT_FROM = 0.6;    // a grown ship's flesh starts to split at this share of its hull (it smokes from half)
const FIRING = 0.2;       // a gun that fired this lately (s) is still firing
const SHUT_FOR = 0.6;     // a Gunship's shoulder plates stay clamped this long after a hit (s)…
const BAY_FOR = 0.9;      // …a Mattock's bays out this long after a secondary leaves them…
const DECK_FOR = 2.2;     // …and a Shepherd's deck open this long as its pack launches
const TURN_EASE = 6, FLINCH_FADE = 3.5, GULP_TIME = 0.9, OPEN_EASE = 7;
const _turn = new THREE.Quaternion();

/**
 * A creature's movement at sim time `now`: beating faster the faster it flies, its tail following its turn over the
 * sim's last step (`stepDt` long), a flinch when its hull is hurt, a swallow running down it after it feeds. By the
 * sim's clock, so it holds still while the game does, at any frame rate. `seed` sets creatures out of step.
 */
export function liveCreature(entry, now, stepDt, seed, kills = 0) {
  const { ship, mesh, prevQuat } = entry;
  const life = entry.life ??= { at: now, phase: (seed * 2.4) % (Math.PI * 2), turn: 0, flinch: 0, gulp: -1, hull: ship.dmg.hull, kills };
  const dt = Math.max(0, now - life.at);
  life.at = now;
  const pace = Math.min(2, ship.flight.velocity.length() / CRUISE);
  life.phase = (life.phase + dt * beatOf(ship.plan.role) * (1 + pace)) % (Math.PI * 2);
  if (dt > 0 && stepDt > 0) {
    _turn.copy(prevQuat).invert().multiply(ship.flight.quaternion);
    const yaw = (2 * _turn.y * Math.sign(_turn.w || 1)) / stepDt;
    life.turn += (Math.max(-1, Math.min(1, yaw / TURN_FULL)) - life.turn) * Math.min(1, TURN_EASE * dt);
  }
  life.flinch = ship.dmg.hull < life.hull ? 1 : Math.max(0, life.flinch - FLINCH_FADE * dt);
  life.hull = ship.dmg.hull;
  if (kills > life.kills) life.gulp = 0; // a kill of its own
  life.kills = kills;
  if (life.gulp >= 0) life.gulp = life.gulp >= 1 ? -1 : Math.min(1, life.gulp + dt / GULP_TIME);
  const open = ship.brood?.shut ? 0 : 1; // a mimic lying still
  life.open = life.open === undefined ? open : life.open + (open - life.open) * Math.min(1, OPEN_EASE * dt);
  mesh.userData.setLife(life.phase, 1 + 0.35 * pace, life.turn, life.flinch, life.gulp, life.open);
}

const JOIN = 12;       // a kit ship's bolt joins the sim's line this far from where it left
const SHOCK_REACH = 3; // a blown-up ship's shockwave ring, in ship radii
const WALKER_FLASH = Object.freeze({ gun: 26, shell: 26, cone: 18, flak: 8, salvo: 7, beam: 18, sweep: 18, rockets: 7 }); // how big a great walker's guns go off, by the event's `gun` (its turrets as any turret does)
const DIVER_FLASH = Object.freeze({ shells: 17 }); // …and a diving warship's
const FORT_FLASH = Object.freeze({ flak: 12, rockets: 7, missiles: 7 }); // …and a sky fortress's
const MAX_LINES = 80;  // aim lines and tethers (more than eight enemies can draw), and your ability's rings: a barrier's, or a bubble on you and four wingmen

const _local = new THREE.Vector3();
const _ahead = new THREE.Vector3();
const _inverse = new THREE.Quaternion();
const _omega = new THREE.Vector3();
const _push = new THREE.Vector3();

/** World point `p` in the frame of a ship's flight state (where the sim had it when the event happened). */
function toLocal(flight, p) {
  return _local.copy(p).sub(flight.position).applyQuaternion(_inverse.copy(flight.quaternion).invert());
}

/**
 * The actors of `sim` under `root`, in a group of their own, made in steps. Each frame, after the sim's steps: `sync(dt, alpha,
 * time, quality)` drains the sim's events and draws them, poses every ship between its last two steps (`alpha` of the way)
 * and returns the events, for whoever composes the actors to handle the rest; once the camera is placed, `draw(dt,
 * camera, heightPx)` turns what faces the camera to it (`heightPx` is the canvas's height in device pixels). Call
 * `beforeStep()` before every sim step. `poseOf(ship)` is where a ship is drawn, `meshOf(ship)` its mesh (or null),
 * `shade`, a planet's shadows, for what lies on its ground to wear (groundshade.js). `soloPlayer()` hides all but the player's ship, and `dispose()` takes everything away and frees it.
 */
export function* buildActors(sim, root, shade = null, bake = null, destroyers = null) {
  const group = new THREE.Group();
  group.name = 'actors';
  root.add(group);
  const sites = sim.terrain ? createSites(sim, group, shade) : null;
  const convoy = sim.terrain ? createConvoyView(sim, group, shade) : null;
  const domes = sim.domes.length ? createDomes(sim, group, (ship) => ships.get(ship.id)?.mesh ?? null) : null;
  const effects = createEffects(group);
  const heavyFire = sim.groundFight?.places || sim.baseFight?.garage ? createHeavyFire(group, sim, effects) : null; // two armies', or your Garage's: great rockets and arc guns
  const walls = sim.baseFight ? createWalls(sim, group, (id) => sim.baseFight.garage?.makeOf(id) ?? sim.baseFight.by) : null; // the attackers' and your Garage's (two armies': groundwar.js)
  const thrusters = createThrusters(group);
  let stepFrom = sim.time; // the sim's time as its last step began, so the jets know how long that step was
  const damage = createDamageLook(effects);
  const trafficFalls = sim.traffic ? createTrafficFalls(sim, effects) : null; // over a city
  yield;
  const warships = createWarshipViews(group); // the bosses drawn whole, and what falls off them
  const gate = createGateView(group, effects);
  if (sim.gateWreck) gate.want('greatgate'); // (the last duel, laid in what is left of one)
  if (sim.starwake?.waits) want(specOf(sim.starwake.foe.plan), false); // (it comes out of the Gate you fight)
  let late = 0; // how far behind the sim this frame is drawn (s)
  const bargeFire = createBargeFire(group); // a prison barge's beam and scrap
  const stormlight = createStormLight(group); // what a Storm Fort throws
  const floor = sim.terrain ? (sim.terrain.cloud === null ? sim.terrain.surfaceAt : () => -Infinity) : null; // into a gas giant's cloud they sink out of sight
  const cooks = []; // blasts still to come, { pos, wait }
  const held = new Map(); // by id: a gun a satellite's wreck took, drawn standing till its turn, { wait, events }
  const wreckage = createWreckage(group, effects, new THREE.Vector3().fromArray(sim.plan.star.pos), warships);
  const husks = createHusks(group, effects), spentBuds = createSpentBuds(group);
  if (sim.territory?.sides.includes('bloom')) budShapes(); // (some 40 ms: not at the first wreck claimed)
  const freighters = createFreighterLook(effects, wreckage);
  yield;
  const ordnance = createOrdnanceView(group, effects, sim.ordnance.max);
  let fumes = 0; // until the acid on you next fumes
  yield;
  const cloud = createCloudView(group, sim.cloud.max);
  const spores = createCloudView(group, sim.spores.max, SPORE_PUFF, 'sporeCloud'); // your spore pods' clouds
  const debris = createDebrisView(group, sim.debris.pieces.length);
  yield;
  const drone = createDroneView(group);
  const pack = createPackView(group, sim.pack.drones.length);
  if (sim.twoGuns) yield* twoGunShapes();
  const twoGuns = sim.twoGuns ? createTwoGunsView(sim, group, effects, (ship) => poseOf(ship)) : null;
  yield;
  const lash = createLash(sim, group, (ship) => poseOf(ship)); // a Grafter's tendril and stolen guns
  const flares = createFlaresView(group, effects, sim.flares.max);
  const marks = createBreachMarks(group);
  yield;
  const bursts = createBurstWalls(group);
  const chains = createChainArcs(group);
  // Where an arc's end is now (null once its ship is gone), and the flash as it lands: made once, not a frame.
  const endOf = (id) => ships.get(id)?.mesh.position ?? null;
  const landChain = (at) => effects.breachLink(at);
  // The breached targets this frame, for the marks (drawn facing the camera once it is placed): entries kept and
  // reused so a frame allocates nothing.
  const marked = [];
  let markTime = 0;
  const markOf = (i) => marked[i] ?? (marked[i] = { pos: new THREE.Vector3(), radius: 0, breach: null });

  /**
   * A kitted elite's, ace's or wingman's tell (strobes, the pulsing rim; a flicker as a nova shield nears breaking),
   * its EMP winding up (a ring on it, filling the pulse's reach as the wind runs; see the empWind event), and its
   * module at work: its guns glowing hot under overdrive (back as built once it ends), and an elite wingman's
   * overdrive fins with them; green sparks under repair.
   */
  function eliteLook(entry, t, dt) {
    const { ship, mesh } = entry, kit = ship.kit, mod = kit.module, d = ship.dmg;
    mesh.userData.setElite(t, kit.novaArmed && d.shield > 0 && d.shield < NOVA_TELL * d.shieldMax);
    if (entry.wind && kit.empWind > 0) ordnance.windRing(mesh.position, entry.wind.radius, 1 - kit.empWind / entry.wind.time);
    else entry.wind = null; // pulsed, or called off
    const hot = mod?.id === 'overdrive' && mod.active > 0;
    if (hot) mesh.userData.setGlow(1 + 0.4 * Math.sin(t * 12));
    else if (entry.hot) mesh.userData.setGlow(0);
    if (hot !== Boolean(entry.hot)) mesh.userData.setHeat(hot ? 1 : 0); // the fins its kit's hardware carries, if any
    entry.hot = hot;
    if (mod?.id === 'repair' && mod.active > 0 && Math.random() < REPAIR_SPARKS * dt) effects.repairSparks(mesh.position);
  }

  const ringOnMaw = (radius, share) => ordnance.windRing(_maw, radius, share);

  /** How hot a hull glows by what keeps it up (`s`, a staying.js record). */
  const glowOf = (s) => hardness(s) ** 2;
  /** How hot a hit on a part glows (sim/parthold.js): its host is drawn whole, with no seams of the part's own to light. */
  const heatOf = (s) => (s?.part ? glowOf(s) : 0);

  /**
   * Boss `entry`'s hull bracing (see sim/staying.js): its seams heating as heavy fire hardens it and cooling as it
   * eases, white-hot while it is sealed, flaring as it seals.
   */
  function braceLook(entry, dt) {
    const s = entry.ship.dmg.staying;
    entry.sealFlash = Math.max(0, (entry.sealFlash ?? 0) - dt);
    entry.mesh.userData.setBrace(s.seal > 0 ? 1 : glowOf(s), s.seal > 0, 1 + SEAL_FLARE * (entry.sealFlash / SEAL_FLASH));
  }

  /** Ship `entry` with an engine shot off (sim/pieces.js) lists to that side, eased; with both gone, neither way. */
  function limp(entry, dt) {
    let to = 0;
    for (const p of entry.ship.pieces.list) if (p.off && p.does === 'engine') to -= Math.sign(p.at.x) * LEAN;
    entry.lean = to + ((entry.lean ?? 0) - to) * Math.exp(-dt / LEANS);
    entry.mesh.quaternion.multiply(_turn.setFromAxisAngle(ASTERN, entry.lean));
  }

  /**
   * Ship `entry` while it arrives from hyperspace: drawn back along its heading by slideOffset (a boss's part by its
   * boss's, along the boss's heading, so the boss arrives whole; a command drone by its launch ship's; a capital ship's part by its capital's slide, see
   * capital.js), the streak laid along the way it came (a part lays none: its host's covers it). Whether it is still
   * drawn sliding in.
   */
  function arrive(entry, alpha) {
    const { ship, mesh } = entry, lead = ship.brought ?? ship.mount?.host ?? ship; // what brings it (a command drone's launch ship) slides in with it
    const left = entry.prevArrival + (ship.arrival - entry.prevArrival) * alpha;
    const back = lead.capital ? capitalSlide(left, lead.plan.length) : slideOffset(left, lead.radius);
    if (back <= 0) {
      entry.streak = null;
      return false;
    }
    mesh.position.addScaledVector(forwardOf(lead.flight.quaternion, _ahead), -back);
    if (lead !== ship) return true;
    if (entry.streak) entry.carry = effects.arrivalStreak(entry.streak, mesh.position, ship.radius, entry.carry, left / HYPERSPACE_TIME);
    else entry.streak = new THREE.Vector3();
    entry.streak.copy(mesh.position);
    return true;
  }

  /**
   * Ship `entry`'s manoeuvring jets this frame: lit for what its flight did over the sim's last step `stepDt` long
   * (none while it is drawn `sliding` in from hyperspace, or cloaked), eased into puffs over the frame's `dt`, and drawn.
   */
  function fireJets(entry, sliding, stepDt, dt, time) {
    const { ship, mesh, jets } = entry, f = ship.flight;
    if (sliding || ship.cloaked) {
      jets.levels.fill(0);
      return;
    }
    shipMotion(entry.prevQuat, f.quaternion, jets.prevVel, f.velocity, stepDt, _omega, _push);
    if (ship.role === 'dreadnought') rollLevels(ship, jets.targets); // its jets roll it, and do nothing in its turns
    else if (ship.role === 'organ') bankLevels(_omega.y, time, jets.targets, ship.ai.loud ? sim.time - ship.ai.sounded : Infinity); // its banks steady it, look only
    else jetLevels(ship.plan.thrusters, ship.radius, _omega, _push, jets.targets);
    easeLevels(jets.levels, jets.targets, dt);
    thrusters.add(mesh, ship.plan.thrusters, jets.levels, ship.id, time, ship.violet ? VIOLET_JETS : undefined);
  }
  let breath = 1;
  /**
   * Ship `entry`'s engine flames this frame (see flames.js): their length from its speed and how it changed over the
   * sim's last step `stepDt` long, each against its own flight numbers as they stand, eased over the frame's `dt`.
   */
  function burn(entry, stepDt, dt) {
    const { ship, mesh } = entry;
    const speed = ship.flight.velocity.length(), steady = flameLength(speed, 0, ship.params);
    const change = stepDt > 0 ? (speed - entry.prevSpeed) / stepDt : 0;
    const target = stepDt > 0 ? flameLength(speed, change, ship.params) : steady;
    if (mesh.userData.kit) move(entry, stepDt, change, dt);
    else mesh.userData.setFlight?.(flightWant(asked, ship.flight, entry.prevQuat, stepDt, change, ship.params), dt); // a warship whose hull moves as it flies
    // Both ease, so a knock flashes neither the flame nor its glow.
    entry.flame = entry.flame === undefined ? target : easeFlame(entry.flame, target, dt);
    entry.steady = entry.steady === undefined ? steady : easeFlame(entry.steady, steady, dt);
    const dim = (ship.dim ? DIM : 1) * (ship === sim.player ? breath : 1); // the Starwake's, its boost spent
    mesh.userData.setEngines(entry.flame * dim, entry.steady * dim);
  }

  /** A kit ship's own motion, by its design (the spec's table): whether what sets it off is so. A design not here has none. What it must remember is its entry's `own`, begun anew with each ship drawn. */
  const OWN = {
    gunship: ({ own }) => sim.time - (own.struck ?? -Infinity) < SHUT_FOR, // its shoulder plates clamp shut
    tendership: ({ ship }) => (ship === sim.player ? sim.player.modules.some(running) : ship.kit?.module?.active > 0), // its crane works
    nightjar: ({ ship }) => ship.cloaked, // its covers close over its slits
    mattock({ ship, own }) { // its bays swing out
      const racks = (ship === sim.player ? sim.player : ship.kit)?.secondaries;
      if (!racks) return false;
      let left = 0, held = false;
      for (const s of racks) {
        left += s.charges;
        held ||= s.phase !== 'idle';
      }
      if (left < own.racks) own.loosed = sim.time;
      own.racks = left;
      return held || sim.time - (own.loosed ?? -Infinity) < BAY_FOR;
    },
    shepherd({ ship, own }) { // its deck opens, its lift comes up
      if (ship !== sim.player) return false;
      const { drones } = sim.pack;
      let out = 0; // of the pack: not the module's drone, the last, which has a cradle; none while you are aboard a capital (pack.js)
      if (!ship.landing) for (let i = 0; i < drones.length - 1; i++) if (drones[i].alive) out++;
      if (out > (own.out ?? 0)) own.launched = sim.time;
      own.out = out;
      return sim.time - (own.launched ?? -Infinity) < DECK_FOR;
    },
    starwake: ({ ship }) => ship.hatch, // its canopy stands open for you, at the end of the last duel
    grafter: ({ ship }) => ship === sim.player && lash.out, // its bow stands open while its tendril is out
  };
  const running = (m) => m.active > 0;

  /** How far open a Switchblade's wings `w` are drawn, `drawn` a frame ago: as the sim has them, and folding as it is taken into a jump, when the sim no longer steps. */
  const wingsSeen = (w, drawn, dt) => (sim.phase === 'warped' ? Math.max(0, drawn - dt / w.stats.toFold) : w.t);

  const asked = {};
  /** A kit ship's moving parts this frame: how it flies, its own motion, and its guns' recoil after its last shot. */
  function move(entry, stepDt, change, dt) {
    const { ship, mesh } = entry, since = sim.time - (entry.fired ?? -Infinity);
    mesh.userData.recoil(recoil(since), since < FIRING, dt);
    flightWant(asked, ship.flight, entry.prevQuat, stepDt, change, ship.params);
    asked.kick = mesh.userData.state.kick;
    asked.spin = mesh.userData.state.spin;
    asked.act = Number(OWN[ship.plan.design]?.(entry) ?? 0);
    asked.wings = ship.wings ? wingsSeen(ship.wings, mesh.userData.state.act, dt) : null;
    asked.hurt = ship.plan.design === 'grafter' ? Math.min(1, Math.max(0, (HURT_FROM - ship.dmg.hull / ship.dmg.hullMax) / HURT_FROM)) : 0; // a Grafter's flesh splits and dims as it smokes
    if (ship.plan.design === 'starwake') { // its wings' plates stand open over its wounds
      const torn = openPlates(entry.own.torn ??= wholeWings(), Math.max(ship.shuts ?? 0, Math.min(ship.dmg.hull / ship.dmg.hullMax, 1 - (ship.lifts ?? 0))), entry.own.side); // (those of the one you fight lift for its dash, and shut at the end)
      asked.tornR = torn.right;
      asked.tornL = torn.left;
    }
    raiderTell(asked, entry, sim, since, dt, recoil);
    mesh.userData.fly(dt, asked);
  }

  /** What an engined ship's jets need between frames: its velocity as the last step began, and each jet's level. */
  const jetsOf = (ship) => {
    const n = ship.plan.thrusters.length;
    return n === 0 ? null : { prevVel: ship.flight.velocity.clone(), targets: new Float32Array(n), levels: new Float32Array(n) };
  };

  const ships = new Map();
  const _drawn = new THREE.Vector3(), _seenAt = new THREE.Vector3(), _sim = new THREE.Vector3();
  /** World point `at`, where the sim has a shot leave `entry`'s ship, moved to where its drawn gun is. */
  function seenFrom(entry, at) {
    if (entry?.mesh.userData.kit !== true) return at;
    const q = entry.ship.flight.quaternion;
    _sim.copy(toLocal(entry.ship.flight, at));
    return _seenAt.copy(at).add(entry.mesh.userData.muzzle(_sim, _drawn).sub(_sim).applyQuaternion(q));
  }
  /** How far off its bolt's place a kit ship's shot is drawn as it leaves (into `out`, world): from the drawn gun, joining the sim's line over its first JOIN units. */
  function joinOf(b, out) {
    const entry = ships.get(b.source < 0 && b.owner === 'player' ? sim.player.id : b.source);
    if (entry?.mesh.userData.kit !== true || b.turned || b.bounced) return false;
    const left = 1 - b.pos.distanceTo(b.origin) / JOIN;
    if (!(left > 0)) return false;
    const q = entry.ship.flight.quaternion;
    _sim.copy(toLocal(entry.ship.flight, b.origin));
    out.copy(entry.mesh.userData.muzzle(_sim, _drawn)).sub(_sim).applyQuaternion(q).multiplyScalar(left);
    return true;
  }
  // The Arc caster's strikes and the Ricochet gun's legs (see projectiles.js `strikes`). An arc's near end follows the
  // gun it left: where each ship last fired one from, in its own frame, taken for each strike as it is drawn (`anchors`,
  // one a record of the pool's ring), so it stays on that gun as the ship flies on, whichever gun fires next.
  const muzzles = new Map(), muzzleAt = new THREE.Vector3();
  const anchors = sim.projectiles.strikes.ring.map(() => ({ id: -1, local: new THREE.Vector3() }));
  let struck = sim.projectiles.strikes.count;
  /** Where anchor `i`'s gun is now; null: none held, or its ship gone. */
  const muzzle = (i) => {
    const anchor = anchors[i], entry = anchor && ships.get(anchor.id);
    return entry ? muzzleAt.copy(anchor.local).applyQuaternion(entry.mesh.quaternion).add(entry.mesh.position) : null;
  };
  function drawStrikes() {
    const { ring, count } = sim.projectiles.strikes;
    for (struck = Math.max(struck, count - ring.length); struck < count; struck++) {
      const i = struck % ring.length, k = ring[i], anchor = anchors[i];
      if (k.kind === 'beamlet') { // a carbine tick's end: your beam lands there (a turned one is drawn as a bolt)
        anchor.id = -1;
        if (k.owner === 'player' && !k.turned) carbine.strike(k, sim.player.flight);
        continue;
      }
      if (k.kind === 'ricochet') { // a slug's leg stays in the world where it flew
        anchor.id = -1;
        trails.leg(k);
        continue;
      }
      const id = k.turned ? -1 : k.source < 0 && k.owner === 'player' ? sim.player.id : k.source;
      const local = muzzles.get(id);
      anchor.id = local ? id : -1;
      if (local) anchor.local.copy(local);
      ordnance.strike(k, muzzle(i) ?? k.from, k.to, local ? i : -1);
    }
  }
  const trails = createSlugTrails(group);
  const carbine = createCarbineBeam(group);
  const fins = createFins(); // a needlefin's entry holds only its pose; the fins draw together
  const droneSwarm = createDroneSwarmView(sim, group, effects, { meshOf: (ship) => ships.get(ship.id)?.mesh ?? null, ordnance });
  group.add(fins.object);
  const raiderPlates = createRaiderPlates(group);
  const stalkers = sim.groundFight ? createStalkerLook(group, effects) : null, landerShields = sim.groundFight ? createLanderShields(group) : null;
  const turrets = createTurrets(); // a capital's turret's entry holds only its pose and aim; the turrets draw together
  group.add(turrets.object);
  /** Who built `ship`: a fusion's host, and a part's what its own host's builder is. */
  const builderOf = (ship) => { const host = ship.mount?.host ?? ship; return host.fusion ?? host.side; };
  /** `ship`'s mesh: a kitted elite's, ace's or wingman's with its tell, a required ground target's or a radar's with its beacon; any but yours may be small on screen. */
  function meshFor(ship) {
    const mesh = buildShipMesh(ship.plan, domes?.palette(ship) ?? ship.palette, { elite: Boolean(ship.kit), strobe: strobeColor(ship), beacon: beaconColor(ship), ground: ship.grounded || Boolean(ship.ai?.walker), far: ship !== sim.player, builder: builderOf(ship), seed: ship.id, mirrored: ship.mount?.offset.x < 0, host: ship.mount?.host.role, ...broodLook(ship) });
    if (ship.pieces?.lost > 0) mesh.userData.lose(ship.pieces.list.filter((p) => p.off).map((p) => p.name)); // one a rider has fused: grown over, not mended
    if (ship.plates) mesh.userData.setPlates(ship.plates); // those shot off in a sector before
    if (bake) mesh.userData.drawStone?.(bake); // (a mimic's)
    if (ship.lander?.off.size > 0) mesh.userData.lose(landerLook.gone(ship.lander));
    if (ship.ai?.gone?.length > 0) mesh.userData.lose(ship.ai.gone); // (a command crawler's: warcrawler.js)
    if (ship.ai?.walker?.off.size > 0) mesh.userData.lose(stalkers.gone(ship));
    return mesh;
  }
  /** Whether `ship` is a navy's destroyer: drawn by destroyerview.js. */
  const isDestroyer = (ship) => ship.role === 'destroyerhegemony' || ship.role === 'destroyercompact';
  const FIN_LOOKS = { setEngines() {}, setGlow() {}, dispose() {} };
  function addShip(ship) {
    if (ship.role === 'needlefin') {
      const pose = new THREE.Object3D();
      Object.assign(pose.userData, FIN_LOOKS);
      ships.set(ship.id, { ship, mesh: pose, prevPos: ship.flight.position.clone(), prevQuat: ship.flight.quaternion.clone(), prevArrival: ship.arrival, streak: null, carry: 0, own: {} });
      return;
    }
    if (ship.role === TURRET_ROLE || ship.role === 'marker' || LANDED.has(ship.role) || ship.mount?.host.cruiser || CRAWLER_PARTS.has(ship.role)) { // in the scene, so a muzzle flash or a shield's flash on it is drawn; a cruiser's parts are its own mesh's (cruiserfight.js, crescentview.js), its marker over your base too (cruiserabove.js), and a command crawler's
      const pose = turretPose();
      group.add(pose);
      ships.set(ship.id, { ship, mesh: pose, prevPos: ship.flight.position.clone(), prevQuat: ship.flight.quaternion.clone(), prevArrival: ship.arrival, streak: null, carry: 0, own: {} });
      return;
    }
    const mesh = ship.role === 'deckdrone' ? destroyers.drone(ship) : ship.role === 'greatgate' ? gate.add(ship, PLACE) : isDestroyer(ship) ? destroyers.stand(ship) : isWarship(ship) ? warships.add(ship) : onWarship(ship) ? warshipPart() : ship.role === 'commanddrone' || ship.role === 'flagdrone' ? commandDroneMesh(ship.side, ship.role === 'flagdrone') : meshFor(ship);
    group.add(mesh);
    ships.set(ship.id, {
      ship, mesh, whole: isWarship(ship) || onWarship(ship) || isDestroyer(ship), // drawn as a warship (warshipview.js), which shows its own hurt
      prevPos: ship.flight.position.clone(), prevQuat: ship.flight.quaternion.clone(),
      prevArrival: ship.arrival, streak: null, carry: 0, // its hyperspace arrival as last stepped, and its streak's last point
      jets: ship.role === 'deckdrone' || isDestroyer(ship) || isWarship(ship) && !['organ', 'dreadnought'].includes(ship.role) ? null : jetsOf(ship), prevSpeed: ship.flight.velocity.length(), own: {},
    });
  }
  /**
   * Ship `id` refitted or changed aboard (the player's: see world.js armAboard): its mesh built again from its plan,
   * in the same entry, so it keeps its place in the draw order (the player's first: its jets always find room).
   */
  function refitShip(id) {
    const entry = ships.get(id);
    if (!entry) return;
    entry.coming?.userData.dispose();
    entry.coming = null;
    const mesh = meshFor(entry.ship);
    // A kit ship still to be built is drawn as it was until it is (a wingman a rider fuses must not blink out).
    if (mesh.userData.kit && !mesh.userData.version) entry.coming = mesh;
    else swap(entry, mesh);
  }
  /** `entry` drawn as `mesh` in place of what it was. */
  function swap(entry, mesh) {
    group.remove(entry.mesh);
    entry.mesh.userData.dispose();
    entry.mesh = mesh;
    entry.own = {};
    entry.mesh.position.copy(entry.ship.flight.position);
    entry.mesh.quaternion.copy(entry.ship.flight.quaternion);
    damage.update(entry, 0); // as hurt as it was
    group.add(entry.mesh);
    entry.jets = jetsOf(entry.ship);
  }
  function removeShip(id) {
    const entry = ships.get(id);
    if (!entry) return;
    landerLook.drop(entry);
    group.remove(entry.mesh);
    entry.mesh.userData.dispose();
    entry.coming?.userData.dispose();
    ships.delete(id);
  }
  addShip(sim.player);
  // Every enemy arrives through its `spawn` event, those placed as the sim is built (ground targets, a hostile
  // satellite, an orbit's boss) included: the first frame drains them, or `read` before it.
  const read = []; // the events `read` has handled, for the next sync to return

  let now = 0; // the view's time, as of this frame
  /** A satellite's wreck takes its guns in one step of the sim: each is drawn going in its turn, its blast and all. True: `ev` waits for that, and is not told till then (to be seen and heard together). */
  function holds(ev) {
    const gun = held.get(ev.id);
    if (gun) { gun.events.push(ev); return true; }
    const wreck = ev.type === 'explode' && sim.satBelow?.wreck, turn = wreck?.down ? wreck.guns.findIndex((g) => g.id === ev.id) : -1;
    if (turn < 0) return false;
    held.set(ev.id, { wait: FELLED.first + turn * FELLED.apart, events: [ev] });
    return true;
  }

  let splashed = -Infinity;
  /** Its acid hits you far oftener than the eye can bear: a splash and your shield's flash, ACID_SHOWN apart at least. */
  function acidOnYou(ev, entry) {
    if (sim.time - splashed < ACID_SHOWN - 1e-6) return;
    splashed = sim.time;
    effects.acidSplash(ev.pos);
    if (ev.shield && !ev.plate && entry) effects.shieldFlash(entry.mesh, entry.ship.plan.radius, toLocal(entry.ship.flight, ev.pos));
  }

  function handle(ev, quality) {
    switch (ev.type) {
      case 'spawn': addShip(ev.ship); break;
      case 'despawn': removeShip(ev.id); break;
      case 'bossWarning': wantBoss(ev.role); warships.want(ev.role, sim.curve ?? 1, ev.side); gate.want(ev.role); droneSwarm.want(ev.role, ev.side); break; // its hull is built while it is on its way
      case 'refit': refitShip(ev.id); break;
      case 'starwakeAgain': if (ev.what === 'leaves') want(specOf(sim.starwake.road.plan), false); else if (ev.what !== 'aims') effects.violetSparks(ev.pos, true); break; // your violet self, made before it is due
      case 'starwakeFalters': effects.debris(ev.pos, 10); effects.sparks(ev.pos, false, 'strong'); break;
      case 'starwakeNext': want(specOf(ev.plan), false); break; // the Starwake's next guns, made before they are due
      case 'starwakeBare': case 'starwakeArm': { const entry = ships.get(ev.id); if (entry) armsChange(entry, ev, sim.time); break; } // its old guns go in; the new come out
      case 'starwakeCloak': case 'starwakeSpent': case 'starwakeStops': case 'starwakeLight': case 'starwakeRam': effects.sparks(ev.pos, true, 'strong'); break;
      case 'starwakeSears': case 'starwakeLoose': effects.sparks(ev.pos, false); break;
      case 'wingOut': case 'freighterSafe': case 'fleetOut': case 'pilotOut': case 'gangAway': case 'convoySafe': case 'courierJump': effects.warpFlash(ev.pos); break; // an ally leaves (a convoy freighter through its warp point), a beaten fleet's ship, or an intercept's courier jumps
      case 'arrived': // a ship in from hyperspace
        effects.arrivalFlash(ev.pos, ev.radius);
        ordnance.ripple(ev.pos, ev.radius * RIPPLE_RADII);
        break;
      case 'mimicWake': effects.debris(ev.pos, 8, ships.get(ev.id)?.ship.palette.rock); break; // its stone bursts
      case 'stalkerLeap': effects.debris(ev.pos, 5); break;
      case 'stalkerLand': effects.debris(ev.pos, 9); break;
      case 'standDown': effects.debris(ev.pos, 9); effects.explosion(ev.pos, 6); break;
      case 'legTorn': case 'landerTorn': case 'crawlerTorn': { // a part shot off a stalker, a dropship over your base or a command crawler: it falls away before its hull is drawn without it
        const entry = ships.get(ev.id);
        if (entry?.mesh.userData.version) {
          wreckage.tear(entry.ship, entry.mesh, ev);
          if (ev.part === 'deck') landerLook.spill(entry, (drawn) => wreckage.spill(entry.ship, drawn, ev.size));
        }
        entry?.mesh.userData.lose(ev.takes); // at once: its wreck, were it shot down in the same frame, is without it
        for (const p of ev.blows) { effects.explosion(p, ev.size); effects.debris(p, 2 * ev.size); }
        break;
      }
      case 'baseBlast': effects.explosion(ev.pos, ev.size); effects.debris(ev.pos, 2 * ev.size); break;
      case 'structureDown': sites.remove(ev.id); break;
      case 'traffic': trafficFalls.told(ev); break;
      case 'droneDown': effects.explosion(ev.pos, 0.7); break;
      case 'sporeBurst': effects.sporeCall(ev.pos); break;
      case 'twinBlast': twoGuns.blast(ev.pos, ev.radius, quality); break;
      case 'shot': {
        if (ev.twin !== undefined) { twoGuns.shot(ev.twin, ev.pos, quality); break; }
        if (ev.arm) { flashes(effects, ev); break; } // between two armies: by its weapon
        const entry = ev.drone ? null : ships.get(ev.id);
        if (ev.weapon === 'beamcarbine' && ev.owner === 'player' && !ev.hung) { // no flash a tick: the beam has its own glow at the nose
          const gun = sim.player.primary.shot;
          carbine.shot(seenFrom(ships.get(sim.player.id), ev.pos), ev.dir, gun.speed * gun.life, sim.player.flight);
          break;
        }
        const look = entry && ROLE_STATS[entry.ship.role]?.boltLook, color = muzzleColor(ev.owner, ev.weapon, look), local = entry ? toLocal(entry.ship.flight, ev.pos) : null;
        if (entry && !ev.turret && !ev.drone) entry.fired = sim.time; // its own guns': what drives their recoil and spin
        const kit = entry?.mesh.userData.kit === true && !ev.turret && !ev.drone; // its gun is seen where its hull carries it, not where the sim has it
        if (kit) entry.mesh.userData.muzzle(local, _drawn).sub(local);
        if (ev.turret && quality !== 'high') break; // a turret's flash is High's
        if (kit) local.add(_drawn);
        if (entry) effects.muzzle(entry.mesh, local, color, flashSize(look) * (ev.drawn ?? 1));
        else effects.muzzle(null, ev.pos, color, ev.drawn);
        if (entry && ev.weapon === 'arccaster') (muzzles.get(ev.id) ?? muzzles.set(ev.id, local.clone()).get(ev.id)).copy(local);
        break;
      }
      case 'explode': {
        const dead = ships.get(ev.id)?.ship; // as the sim counts a meal: an enemy's wreck, not your side's
        if (dead && dead !== sim.player && !dead.wing && !dead.friendly) {
          for (const e of ships.values()) { // a brood's creature hunting near it swallows
            if (e.ship.brood && e.life && e.ship.mind.foe && e.mesh.position.distanceTo(ev.pos) < FEED_REACH) e.life.gulp = 0;
          }
        }
        if (ev.role === 'deckdrone') { // one of a destroyer's drones: dark with its ship, or broken up as the Swarm's are
          const drone = ships.get(ev.id);
          if (drone) destroyers.droneEnds(drone.mesh, !ev.dark);
          if (ev.dark) break;
        }
        const entry = ev.wreck && ev.role !== 'deckdrone' ? ships.get(ev.id) : null;
        if (entry && ev.role === 'ironmaw') entry.mesh.userData.fly(1, { ...entry.mesh.userData.state, act: BOW.wide }); // its bow's halves fall open as it breaks
        if (ev.wreck?.fall) { // a warship: its blasts come as it falls
          if (entry) { if (isDestroyer(entry.ship)) destroyers.fell(entry.ship, ev.wreck.fall); else warships.fell(ev.id, ev.wreck.fall); }
          if (ev.role === 'arsenal') ordnance.laneOff();
          break;
        }
        const dying = entry?.ship, host = dying?.mount?.host;
        if (dying && CRAWLER_PARTS.has(dying.role)) break; // its own blast is `crawlerTorn`'s, or its crawler's
        if (entry?.whole && host && !host.alive) break; // it goes with its ship, whose own blasts these are
        if (dying && LANDED.has(dying.role)) break; // it goes out and falls where it is (bloomarmy.js)
        if (dying?.role === 'greatgate') { // it breaks open and stands: no fireball to hide that
          gate.end(dying);
          ordnance.shockwave(ev.pos, ev.size * 0.6 * SHOCK_REACH);
          break;
        }
        if (host?.role === 'greatgate') gate.lost(dying);
        else if (entry?.whole) warships.lost(entry.ship);
        else if (entry && !dying.ofGarage) { // cut from its mesh before its despawn takes it away (your Garage's lies there whole: base/driving.js)
          if (entry.ship.lander) landerLook.spill(entry, (drawn) => wreckage.spill(entry.ship, drawn, LOAD_PUFF));
          if (entry.ship.grounded && entry.mesh.userData.setStruck) { // what is rooted and grew in shell stands where it died
            husks.take(entry.ship, entry.mesh);
            ships.delete(ev.id);
          } else wreckage.break(entry, ev);
        }
        if (dying?.violet) { effects.violetBreak(ev.pos, ev.size); break; } // your violet self (starwakeagain.js): no fireball, no smoke
        if (ev.torn) { // no fireball to hide the gun coming in (lash.js)
          effects.sparks(ev.pos, false, 'strong');
          effects.debris(ev.pos, ev.size * 0.4);
          break;
        }
        const size = ev.role === 'airfield' ? FIELD_BLAST : entry?.whole ? Math.min(ev.size, ev.role === 'frame' ? FRAME_BLAST : FITTING_BLAST) : entry?.ship.lander ? LANDER_BLAST : ev.role === 'vehicle' && sim.groundFight?.places ? Math.min(ev.size, WAR_BLAST) : ev.role === 'commanddrone' && sim.boss?.alive ? Math.min(ev.size, COMMAND_BLAST) : ev.size; // the last of them goes up as a boss does
        if (ev.wreck?.lasting) for (let k = 0; k < COOKS; k++) { // a command crawler's burns out from end to end, one blast at a time
          cooks.push({ pos: new THREE.Vector3((k % 2 ? 0.2 : -0.2) * ev.size, 0.32 * ev.size, (((k * 3) % COOKS) / (COOKS - 1) - 0.5) * 1.5 * ev.size).applyQuaternion(ev.wreck.quaternion).add(ev.pos), wait: COOK * (k + 1) });
        }
        if (ev.wreck?.falls) { // over a battle, where they go down one after another and burn on as they fall: a burst about as large as the ship, and no ring
          effects.explosion(ev.pos, FALLS_BLAST);
          break;
        }
        effects.explosion(ev.pos, Math.max(1, size * 0.6));
        ordnance.shockwave(ev.pos, size * SHOCK_REACH);
        if (ev.role === 'launcher') effects.debris(ev.pos, 14); // its rack cooks off
        break;
      }
      case 'raiderPlateOff': { // off a leader of your old ship's (sim/oldship.js)
        const entry = ships.get(ev.id);
        if (!entry) break;
        raiderPlates.off(entry.ship, ev.plate, entry.mesh);
        effects.sparks(ev.pos, false);
        break;
      }
      case 'plateOff': { // off you (sim/boltarmour.js): it tumbles away whole, its clamps left on you
        const entry = ships.get(ev.id);
        if (!entry) break;
        wreckage.shed(entry, entry.mesh.userData.plate(ev.plate), ev.at, 0); // iron: nothing of it burns
        entry.mesh.userData.stock(BOLTED + ev.plate, 0);
        effects.sparks(ev.pos, false); // no more than that: it is close before your eyes
        break;
      }
      case 'pieceOff': {
        const entry = ships.get(ev.id);
        if (!entry) break;
        if (isDestroyer(entry.ship)) destroyers.off(entry.ship, ev.piece);
        else {
          wreckage.shed(entry, entry.mesh.userData.piece([ev.piece]), entry.ship.pieces.list.find((p) => p.name === ev.piece).at);
          entry.mesh.userData.lose([ev.piece]);
        }
        const size = isDestroyer(entry.ship) ? 12 : entry.ship.radius; // (a small part of a long hull)
        effects.pop(ev.pos, Math.max(1, size * 0.3));
        effects.sparks(ev.pos, false, 'strong');
        effects.debris(ev.pos, size * 0.35);
        break;
      }
      case 'hit': {
        const entry = ev.targetId === null ? null : ships.get(ev.targetId);
        if (entry) {
          entry.own.struck = sim.time;
          entry.mesh.userData.setStruck?.(toLocal(entry.ship.flight, ev.pos));
          entry.own.side = Math.sign(toLocal(entry.ship.flight, ev.pos).x); // which wing's plates it opens (a Starwake's)
        }
        if (ev.by === 'player') stormlight.struck(sim, ev.pos); // a boss's hull
        if (ev.targetId === null) effects.rockHit(ev.pos, ev.effect, sim.asteroids.some((a) => a.satellite === null && a.pos.distanceTo(ev.pos) < a.radius + ROCK_NEAR) ? sim.plan.material : null); // a rock's own stone, or the dust of a ground, a wreck or a hull
        else if (ev.shot === 'rogueacid' && ev.targetId === sim.player.id) acidOnYou(ev, entry);
        else if (ev.shield && entry?.ship.lander) effects.sparks(landerShields.struck(entry.ship, ev.pos, sim.time), true, ev.effect); // on the shell round it, not on its hull
        else if (ev.shield && entry && !entry.ship.hidden && !(entry.ship.mount?.host.capital && shielded(entry.ship))) {
          effects.shieldFlash(entry.mesh, entry.ship.plan.radius, toLocal(entry.ship.flight, ev.pos));
          effects.sparks(ev.pos, true, ev.effect);
        } else if (ev.shield && entry) effects.sparks(ev.pos, true, ev.effect); // under a capital's ring shield: its sleeve ripples (see capital.js)
        else if (ev.plate) effects.sparks(ev.pos, false); // off your plates
        else effects.hullHit(ev.pos, ev.effect, heatOf((entry?.ship ?? sim.cruisers?.find((c) => c.id === ev.targetId))?.dmg.staying));
        domes?.struck(ev); // one on a dome's generator flickers its line
        break;
      }
      case 'asteroidBreak':
        if (ev.satellite) { // a derelict cracks open, and flies apart in pieces of itself
          const rock = sim.asteroids[ev.index]; // none for a dead ship's crate (sim/wreckinside.js)
          effects.sparks(ev.pos, false, 'strong');
          if (rock) {
            const { root: broken, cells } = brokenSatellite(rock, now, scorchedIn(sim));
            wreckage.burst(broken, cells, ev.radius);
          }
          if (rock?.satellite === 'depot') effects.explosion(ev.pos, ev.radius * 0.3); // what was left in its tanks
        }
        if (ev.litter) { // so does what the rogues left adrift
          const { root: broken, cells } = brokenLitter(sim.asteroids[ev.index]);
          effects.sparks(ev.pos, false, 'strong');
          wreckage.burst(broken, cells, ev.radius);
        }
        effects.debris(ev.pos, ev.satellite || ev.litter ? ev.radius * 0.5 : ev.radius, ev.satellite || ev.litter ? null : sim.plan.material);
        break;
      case 'debrisBreak': effects.debris(ev.pos, ev.radius); break; // a piece of a host's debris breaks to dust
      case 'hulkCrush': effects.debris(ev.pos, ev.radius); effects.explosion(ev.pos, ev.radius * 0.3); break; // crushed in a collapse
      case 'debrisFling': effects.sparks(ev.pos, false); break; // a piece leaves its orbit
      case 'stripped': effects.debris(ev.pos, ev.radius); effects.sparks(ev.pos, false); break; // a Reaver tears a wreck's plating off
      case 'tendril': case 'tendrilSlip': break; // seen as they are (lash.js)
      case 'gunTaken': lash.taken(ev); break;
      case 'wakeRise': {
        const bud = ships.get(ev.husk); // it opens, and the ship comes out of it
        if (bud) {
          spentBuds.take(bud.mesh, bud.ship.flight.velocity);
          ships.delete(ev.husk);
        }
        effects.debris(ev.pos, 4); effects.explosion(ev.pos, 0.5);
        break;
      }
      case 'ordnanceHit': if (ev.smoke) effects.smokeFizzle(ev.pos); else if (ev.salvo) effects.sparks(ev.pos, false); else if (ev.targetId === sim.player.id) { effects.pop(ev.pos, YOUR_BLAST); effects.sparks(ev.pos, false); } else effects.explosion(ev.pos, 0.8); break; // (eight of a salvo on your own hull washed the screen white)
      case 'breach':
        if (ev.link) chains.add(ev.fromId, ev.from, ev.targetId, ev.pos, ev.link); // it flashes as the arc reaches it
        else effects.breachHit(ev.pos);
        break;
      case 'flareOut': if (ev.soaked) effects.explosion(ev.pos, 0.3); break;
      case 'garage': if (ev.what === 'spark' || ev.what === 'quick') effects.repairSparks(ev.pos); break; // the arms of its bay at one of your vehicles
      case 'weld': effects.repairSparks(ev.pos); break; // at a repair rig's torches
      case 'missile': for (const at of ev.mouths) effects.sparks(at, false, null, ev.drawn); break; // at each launcher's mouth
      case 'frameBlow': ordnance.frameBlow(ev.pos, ev.out, ev.full, ev.rounds); break;
      case 'rocketLane': ordnance.rocketLane(ev.pos, ev.dir, ev.length, ev.width, ev.life); break;
      case 'flakFire': if (ev.sap) { effects.muzzle(null, ev.pos, muzzleColor('enemy', 'spit'), 0.7); break; } // falls through
      case 'mortarFire': case 'podFire': if (!ev.turret || quality === 'high') effects.sparks(ev.pos, false, null, ev.drawn); break;
      case 'flakMark': ordnance.flakMark(ev.pos, ev.radius, ev.life, ev.id === (sim.walker ?? sim.diver ?? sim.fort)?.core.id); break; // (a walker's is so wide that you are always in it)
      case 'flakWall': {
        const gun = sim.enemies.find((e) => e.id === ev.id), wall = gun?.ai.laid;
        const off = () => !wall.fired && (!gun.alive || gun.id !== ev.id || gun.ai.laid !== wall); // it died, or lost its shot, before it fired
        if (wall && !ev.friendly) for (const mark of wall.marks) ordnance.wallMark(mark, ev.radius, ev.life, off);
        break;
      }
      case 'spores': ordnance.sporeBurst(ev.pos, ev.radius); break; // your spore pod breaks open (its cloud is drawn as the acid cloud is)
      case 'trailShake': case 'veiled': effects.sparks(ev.pos, true); break; // a missile loses you in the Starwake's wake, or near your Hive-ark
      case 'trailMend': effects.repairSparks(ev.pos); break; // …and a friend begins to mend in it
      case 'refract': effects.sparks(ev.pos, true); break; // a bolt turned back off a refractor shield
      case 'arc': ordnance.leap(ev.from, ev.to, ev.owner, ev.seed); break;
      case 'ricochet':
        trails.turned(ev.pos, ev.owner);
        effects.bounceSpark(ev.pos, muzzleColor(ev.owner, 'ricochet'));
        break;
      case 'beam': ordnance.beam(ev.from, ev.to, ev.stolen ? 'stolen' : ev.owner, { heavy: ev.heavy, over: ev.over }); break;
      case 'missileOpens': ordnance.opens(ev); break;
      case 'intercept': ordnance.beam(ev.from, ev.to, 'enemy'); effects.sparks(ev.to, false); break;
      case 'burst':
        if (ev.kind === 'acid' || ev.kind === 'strike') ordnance.acidBurst(ev.pos, ev.radius);
        else if (ev.kind === 'smoke') effects.smokeBurst(ev.pos);
        else if (ev.sap) effects.flakBurst(ev.pos, SAP_BURST, ev.radius);
        else if (ev.kind === 'great') ordnance.greatBurst(ev.pos, ev.radius); // a great rocket's
        else if (ev.quake) { // a great walker's salvo coming down together
          ordnance.greatBurst(ev.pos, ev.radius);
          for (let k = 0; k < 4; k++) effects.soot(ev.pos, 6, 2.2);
        }
        else if (ev.kind === 'star') effects.sparks(ev.pos, false, 'strong'); // its fire is starwakeroad.js's: no ring, for it is often on you
        else if (ev.kind === 'rocket') rippleLands(effects, ev.pos); // a rack's, on the ground
        else if (ev.wall || (ev.kind === 'flak' && ev.by === (sim.walker ?? sim.diver ?? sim.fort)?.core.id)) { // (its gun may have been destroyed since it fired)
          ordnance.markedBurst(ev.pos, ev.radius, true);
          effects.smoke(ev.pos, WALL_SMOKE);
        } else if (ev.kind === 'flak' && MARKED_FLAK.has(ships.get(ev.by)?.ship.role)) ordnance.markedBurst(ev.pos, ev.radius);
        else if (sim.groundFight?.places && (ev.kind === 'shell' || ev.kind === 'flak') && ev.by !== sim.player.id && !sim.wing.some((w) => w.id === ev.by)) { // between two armies: a siege gun's is the great moment (the ground goes up with it: wararound.js), a flak tank's leaves dark puffs
          if (ev.bomb) effects.explosion(ev.pos, 1);
          else if (ev.kind === 'shell') ordnance.greatBurst(ev.pos, ev.radius);
          else { // theirs black with an orange heart, yours grey with a blue one (its gun may be gone since it fired)
            const own = sim.groundFight.sideOf(ev.by) === sim.groundFight.yours;
            effects.flame(ev.pos, own ? FLAK_HEART.yours : FLAK_HEART.theirs, 3.6, 0.2);
            for (let k = 0; k < 3; k++) if (own) effects.smoke(ev.pos, 3.4); else effects.soot(ev.pos, 3.6, 1.4);
          }
        }
        else ordnance.burst(ev.pos, ev.radius);
        break;
      case 'greatRocket': case 'warArc': heavyFire.handle(ev); break;
      case 'rails': if (ev.what === 'blow') ordnance.greatBurst(ev.pos, ev.radius); break;
      case 'mineWake': effects.sparks(ev.pos, false, 'strong'); break; // a mine wakes and goes after a ship
      case 'mineArm': case 'scramble': case 'clutch': effects.sparks(ev.pos, false); break;
      case 'birth': effects.debris(ev.pos, 8); ordnance.shockwave(ev.pos, 16); break; // the sac bursts
      case 'acidVolley': case 'acidJets': effects.acid(ev.pos, ev.dir, SPIT_FLING, SPIT_CONE); break; // a fling at the maw: an ovarch's acid leaving
      case 'acidMark': ordnance.acidMark(ev.pos, ev.radius, ev.life, () => !ev.glob.active || ev.glob.serial !== ev.serial); break; // gone with its glob, shot down
      case 'contact': case 'spew': case 'bladeThrow': case 'bladeHit': case 'gearJam': effects.sparks(ev.pos, false); break;
      case 'jawsSlam': effects.debris(ev.pos, 10); ordnance.shockwave(ev.pos, 24); break;
      case 'emp': ordnance.emp(ev.pos, ev.radius); break;
      case 'starfall': effects.starfall(poseOf(sim.player).position); break; // your held shots gone, all at once
      case 'arcBurst': ordnance.shockwave(ev.pos, ev.radius); effects.sparks(ev.pos, true, 'strong'); break; // your side ability's ring
      case 'starwakeHome': for (const { prevPos, ship } of ships.values()) prevPos.copy(ship.flight.position); break; // everybody at once elsewhere: nobody is between
      case 'blink': // a phase blink leaves and lands, and is nowhere between
        effects.warpFlash(ev.from);
        effects.warpFlash(ev.to);
        ships.get(ev.id)?.prevPos.copy(ev.to);
        break;
      case 'strikeMark': ordnance.ripple(ev.pos, ev.radius); break; // where a mortar strike will fall
      case 'clamp': case 'tractor': effects.sparks(ev.pos, true); break; // your clamp, or a Tether's tractor, takes hold
      case 'tractorBreak': effects.sparks(ev.pos, false); break;
      case 'aegis': ordnance.ripple(ev.pos, ev.radius); break; // an aegis bubble goes up over what it reaches
      case 'barrierStop': effects.sparks(ev.pos, true); break; // a shot stops on your barrier
      case 'ram': effects.sparks(ev.pos, false, 'strong'); effects.debris(ev.pos, 6); break; // your ram prow strikes
      case 'screenShot': ordnance.beam(ev.from, ev.to, 'wing'); break; // a Needle shoots one down, in the ally colour
      case 'siegeLock': ordnance.shockwave(ev.pos, 20); break; // locked down
      case 'riderLaunch': ordnance.beam(ev.from, ev.to, 'wing'); effects.debris(ev.to, 3); break; // your rider leaps onto its ship, in the ally colour
      case 'wreckRaised': wreckage.raise(ev.of); effects.debris(ev.pos, 4); effects.explosion(ev.pos, 0.5); break; // your Raise: a wreck tears free, risen for you
      case 'shoalCall': effects.debris(ev.pos, 5); break; // your Shoal bursts from your hull
      case 'calledGone': effects.debris(ev.pos, 2); break; // a skimmer of yours scatters, a rider lets go
      case 'regrow': ordnance.acidBurst(ev.pos, 14); break; // your Regrow: a ring of the Bloom's green, flesh knitting over you
      case 'acidGout': effects.acidStream(ev.pos, ev.dir, ev.reach); effects.acid(ev.pos, ev.dir, ev.reach, SPIT_GOUT); break; // your acid spit, out to its reach in its cone
      case 'burning': if (!ships.get(ev.id)?.ship.hidden) effects.acid(ev.pos, FUME_UP, ev.radius * 1.5, Math.PI, FUME_DROPS); break; // a ship your spit burns, fuming
      case 'guardFree': effects.debris(ev.pos, 5); break; // the living hull falls off the old guard
      case 'shedSkin': effects.debris(ev.pos, 4); break; // your Shed: the old skin torn away (the husk is drawn as the decoy: see decoy.js)
      case 'glint': effects.sparks(ev.pos, true); break; // a rail elite's slug comes next
      case 'empWind': { // an elite's EMP: its ring is drawn from the elite's wind (see eliteLook)
        const entry = ships.get(ev.id);
        if (entry) entry.wind = { radius: ev.radius, time: ev.wind };
        break;
      }
      case 'bossPhase': { // the boss sheds armour at its phase mark
        const entry = sim.boss ? ships.get(sim.boss.id) : null;
        if (entry && !entry.whole) damage.shed(entry);
        break;
      }
      case 'bossSeal': { // and its hull seals: its seams flare and a white flash runs over it
        const entry = ships.get(ev.id);
        if (entry?.ship.hidden) break; // nothing gives away a boss that has hidden itself
        if (entry) entry.sealFlash = SEAL_FLASH;
        effects.arrivalFlash(ev.pos, ev.radius * SEAL_REACH);
        break;
      }
      case 'bossUnseal': { // a guard lost while it was sealed tears into it now
        const entry = ev.torn ? ships.get(ev.id) : null;
        if (entry && !entry.whole) damage.shed(entry);
        break;
      }
      case 'domeHit': domes?.hit(ev); break;
      case 'domeBreak': domes?.broke(ev); break;
      case 'domeBack': domes?.back(ev); break;
      case 'domeDown': domes?.down(ev); break;
      case 'wallHit': effects.sparks(ev.pos, false); walls?.hit(ev); break;
      case 'airfieldBurst': // a piece of an airfield going, in turn (airfieldview.js draws what is left)
        effects.explosion(ev.pos, ev.size);
        effects.debris(ev.pos, ev.size * 3);
        break;
      case 'walker': // a great walker's guns going off (walkerview.js draws the rest of it)
        if (WALKER_FLASH[ev.gun] && (ev.what === 'fired' || ev.what === 'horizon')) effects.greatMuzzle(ev.pos, ev.way, WALKER_FLASH[ev.gun]);
        else if (ev.what === 'fired') effects.muzzle(null, ev.pos, muzzleColor('enemy', 'pulse'));
        else if (ev.what === 'knee' || ev.what === 'gun') effects.explosion(ev.pos, ev.what === 'gun' ? 2.4 : 3.5);
        break;
      case 'fort': // a sky fortress's likewise (fortview.js)
        if (FORT_FLASH[ev.gun] && ev.what === 'fired') effects.greatMuzzle(ev.pos, ev.way, FORT_FLASH[ev.gun]);
        break;
      case 'diver': // a diving warship's likewise (diverview.js)
        if (DIVER_FLASH[ev.gun] && (ev.what === 'fired' || ev.what === 'horizon')) effects.greatMuzzle(ev.pos, ev.way, DIVER_FLASH[ev.gun]);
        else if (ev.what === 'fired' && ev.gun === 'guns') effects.muzzle(null, ev.pos, muzzleColor('enemy', 'pulse'));
        else if (ev.what === 'fired') for (let i = 0; i < 20; i++) effects.spray(ev.pos, (Math.random() - 0.5) * 12, 4 + 4.4 * i, (Math.random() - 0.5) * 12, (ev.wet ? 6 : 4) * (1.2 - 0.035 * i), 0.4 + 0.4 * Math.random());
        else if (ev.what === 'gun') effects.explosion(ev.pos, 3.4);
        break;
      case 'swarm': droneSwarm.told(ev); break;
      case 'shockRing': ordnance.jellyRing(ev.pos, ev.max, ev.speed); break;
      default: break;
    }
  }

  const lines = createLines(group, MAX_LINES + 2 * MAX_SHOTS); // a shot burning is two
  const beams = createDarkBeams(group, MAX_SHOTS), rayLight = createRayLight(group), organSound = createOrganSound(group), organRing = createOrganRing(group);
  /** Where a ship is drawn this frame (interpolated), falling back to its sim state before its mesh exists. */
  const poseOf = (ship) => ships.get(ship.id)?.mesh ?? ship.flight;
  const yourOwn = () => [ships.get(sim.player.id).mesh, ...(twoGuns?.drawn ?? [])];

  return {
    effects,
    /** Every ship drawn, by its id: `{ ship, mesh }` and what its look keeps. */
    ships,
    poseOf,
    meshOf: (ship) => ships.get(ship.id)?.mesh ?? null,
    /** Whether `ship` is still drawn standing: alive, or a gun that waits its turn to go. */
    stands: (ship) => ship.alive || held.has(ship.id),
    /** What was built on the ground, a mesh each: made anew when some of it falls. */
    standing: [...(sites?.standing ?? []), ...(convoy ? [convoy.standing] : [])],
    /** The events waiting in the sim handled in steps, as `sync` would at once: a generator that yields after each, for the ships that come with them, and as their kit hulls are built. Asked to hurry (`next(true)`, jump.js), it leaves the near ones, and the raiders still on their way, to be built in play. */
    *read(quality) {
      for (const ev of sim.drainEvents()) {
        handle(ev, quality);
        read.push(ev);
        yield;
      }
      // Who is known to be coming too, so its arrival mid-fight finds its ship built.
      for (const pilot of [...(sim.flight?.pilots ?? []), ...(sim.duel?.foes ?? [])]) wantPilot(pilot);
      if (sim.yours.own.armour) wantPlated(sim.player.plan); // for when you are in its bay
      let hurry = false;
      for (; pending(hurry) > 0; hurry = yield) buildSlices(BUILD_MS);
      wantRaiders(raidersAhead(sim, read), sim.raiders);
      wantSpore();
      wantDiver(sim);
      wantFort(sim);
      for (; !hurry && pending() > 0; hurry = yield) buildSlices(BUILD_MS);
    },
    beforeStep() {
      for (const entry of ships.values()) {
        entry.prevPos.copy(entry.ship.flight.position);
        entry.prevQuat.copy(entry.ship.flight.quaternion);
        entry.prevArrival = entry.ship.arrival;
        entry.jets?.prevVel.copy(entry.ship.flight.velocity);
        entry.prevSpeed = entry.ship.flight.velocity.length();
      }
      drone.beforeStep(sim.drone);
      stepFrom = sim.time;
    },
    sync(dt, alpha, time, quality = 'high') {
      now = time;
      const events = sim.drainEvents().filter((ev) => !holds(ev));
      for (const ev of events) handle(ev, quality);
      events.unshift(...read.splice(0));
      sites?.sync(time);

      const stepDt = sim.time - stepFrom;
      thrusters.begin(); // the player's ship is the first: its jets always find room
      for (const entry of ships.values()) {
        const { ship, mesh } = entry;
        mesh.visible = ship.alive || held.has(ship.id); // (one that waits its turn to go stays as it was)
        if (!ship.alive) continue;
        mesh.position.lerpVectors(entry.prevPos, ship.flight.position, alpha);
        mesh.quaternion.slerpQuaternions(entry.prevQuat, ship.flight.quaternion, alpha);
        if (ship.pieces?.flight) limp(entry, dt);
        if (ship === sim.player || ship.wing) mesh.userData.setClung?.(ship.dmg.clung);
        if (ship === sim.player && sim.starwake) mesh.userData.setHunted?.(sim.starwake.road.again.near);
        const sliding = arrive(entry, alpha);
        if (entry.jets) fireJets(entry, sliding, stepDt, dt, time);
        burn(entry, stepDt, dt);
        if (ship.lander) landerLook.update(entry, dt, sim.terrain?.surfaceAt ?? null, effects);
        if (ship.role === 'grazer') {
          grazerWake(entry, dt, sim.terrain, effects);
          grazerLamps(entry, dt, effects);
        }
        if (ship.guarding) thornLight(entry, dt, effects);
        if (ship.role === 'warden') wardenSigns(entry, dt, sim.terrain, effects);
        if (LOOKS[ship.role]) LOOKS[ship.role](ship, mesh, time + ship.id, sim.time, dt);
        if (ship.ai?.walker) stalkers.update(entry, dt, time, sim.terrain?.surfaceAt ?? null);
        mesh.userData.setLit?.(!ship.hidden); // a command drone's lantern
        if (mesh.userData.setLife) liveCreature(entry, sim.time, stepDt, ship.id, ship.brood ? sim.brood?.kills[ship.brood.id] : 0);
        ship.pivots.forEach((p, k) => mesh.userData.setPivot(k, p.yaw, p.pitch, ship.plan.pivots[k].kick * recoil(sim.time - p.fired))); // its guns on their mounts, kicked back as each shot leaves
        if (ship.stun > 0 && !ship.hidden && Math.random() < STUN_SPARKS * dt) effects.sparks(mesh.position, true);
        if (ship.kit) eliteLook(entry, ship.shuts ? DARK_BEAT : time + ship.id * 0.618, dt); // out of step with one another
        if (ship.star) showStar(entry, sim.player.flight.position, sim.time, effects);
        if (ship.required || ship.caller) mesh.userData.setBeacon(time + ship.id * 0.618);
        if (ship.dmg.staying && !ship.dmg.staying.part) braceLook(entry, dt); // (a part's shows where it is hit)
        if (ship.role === 'freighter') freighters.update(entry);
        if (ship.role === 'ironmaw') {
          mawOf(ship, _maw);
          mawRings(ship, ringOnMaw);
        }
        if (!entry.whole && !entry.ship.ai?.tended) damage.update(entry, dt); // its smoke, fire and loose panels, by its hull
      }
      thrusters.end();
      fins.update(ships.values(), sim.player.flight.position);
      raiderPlates.sync(sim.enemies, (ship) => ships.get(ship.id)?.mesh ?? null, dt);
      droneSwarm.update(alpha, dt, (1 - alpha) * stepDt);
      turrets.update(ships.values(), dt);
      warships.update(dt, sim.time - (1 - alpha) * stepDt, recoil, poseOf(sim.player).position, poseOf);
      late = (1 - alpha) * stepDt;
      trafficFalls?.sync(dt, sim.time - late);
      stormlight.sync(sim, time, late, poseOf);

      const player = sim.player;
      const p = ships.get(player.id);
      if (p?.mesh.userData.kit) for (const s of player.secondaries) p.mesh.userData.stock(s.slot, s.charges);
      if (p) {
        p.mesh.userData.setCloak(player.cloaked ? cloakOpacity(time) : 1);
        p.mesh.userData.setDocked(!sim.drone.active && !sim.pack.drones.at(-1).alive); // the drone leaves its cradle while it flies, alone or with the pack
        // A loaded flank's barrels glow faintly (the Ironclad's).
        for (let k = 0; k < (sim.ship.turrets ? player.pivots.length : 0); k++) p.mesh.userData.setPivotGlow(k, sim.batteries.flanks[flankOf(player.plan.pivots[k])].load >= 1 ? LOADED_GLOW : UNLOADED_GLOW);
        p.mesh.userData.setHeat(player.modules.some((m) => m.id === 'overdrive' && m.active > 0) ? 1 : 0);
        // An overcharge cell: the guns and lights glow and pulse while it runs, then go back as built.
        const charged = player.overcharge > 0;
        if (charged) p.mesh.userData.setGlow(0.35 + 0.2 * Math.sin(time * 10), 1);
        else if (p.charged) p.mesh.userData.setGlow(0, 1);
        p.charged = charged;
        fumes = player.acid > 0 ? fumes - dt : 0;
        if (player.acid > 0 && fumes <= 0) {
          fumes = CLING_EVERY;
          effects.acid(p.mesh.position, FUME_UP, player.radius * 2.5, Math.PI, CLING_DROPS);
        }
      }
      drone.update(sim.drone, sim.player, alpha, time, dt, stepDt);
      pack.update(sim.pack, player, alpha, time, quality);
      twoGuns?.update(alpha, dt, player.cloaked ? cloakOpacity(time) : 1);
      lash.sync(p?.mesh ?? null, dt, quality);
      flares.sync(sim.flares, dt, time);
      let n = 0;
      for (const e of sim.enemies) {
        if (!e.alive || e.hidden || breachFactor(e.breach) === 1) continue;
        const m = markOf(n++);
        m.pos.copy(poseOf(e).position);
        m.radius = e.radius;
        m.breach = e.breach;
      }
      for (const s of sim.structures ?? []) {
        if (!s.alive || breachFactor(s.breach) === 1) continue;
        const k = STRUCTURES[s.kind], m = markOf(n++);
        m.pos.set(s.x, s.y + k.height / 2, s.z);
        m.radius = Math.max(k.radius, k.height / 2);
        m.breach = s.breach;
      }
      marked.length = n;
      markTime = time;
      chains.update(dt, endOf, landChain);

      lines.begin();
      raiderLines(lines, sim, poseOf, time);
      abilityLines(lines, sim, poseOf);
      lineShotLines(lines, sim.lines, time);
      walkerLines(lines, sim.walker);
      walkerMark(lines, sim);
      gantryLines(lines, sim);
      fortLines(lines, sim);
      rayLight.sync(sim, time, poseOf, lines);
      bargeFire.sync(sim, time, poseOf, lines);
      lines.end();
      beams.sync(sim.lines, time);
      const shell = filling(player) ? player.ability.shell : null; // a Starfall's, about your ship as it is drawn
      effects.syncBolts(sim.projectiles, joinOf, shell, shell && poseOf(player).position, sim.falseShots);
      drawStrikes();
      for (let i = cooks.length - 1; i >= 0; i--) if ((cooks[i].wait -= dt) <= 0) {
        const [{ pos }] = cooks.splice(i, 1);
        effects.explosion(pos, 2.2);
        effects.debris(pos, 6);
      }
      for (const [id, gun] of held) if ((gun.wait -= dt) <= 0) {
        held.delete(id);
        for (const ev of gun.events) { handle(ev, quality); events.push(ev); }
      }
      husks.update(dt);
      spentBuds.update(dt);
      wreckage.update(dt, floor, sim.capitals, quality); // on a surface the chunks fall to the ground
      for (const e of sim.enemies) if (e.alive && e.attacks?.cradle?.phase === 'light') ordnance.lights(e);
      ordnance.sync(sim.ordnance, time);
      heavyFire?.update(dt, time);
      cloud.sync(sim.cloud, time);
      spores.sync(sim.spores, time);
      bursts.sync(sim, poseOf, time);
      debris.sync(sim.debris);
      domes?.update(dt, time);
      walls?.update(dt, time, endOf);
      return events;
    },
    /** The guns of outposts (baseguns.js createPostGuns) seen from `eye`: from far off they are in the outpost's own mesh. */
    postGuns(eye) { for (const { ship, mesh } of ships.values()) if (ship.ofPost) mesh.visible = ship.alive && gunsNear(outpostAt(ship.ofPost), eye); },
    /** `foes`: how an enemy is drawn to stand out in the light as it is, where the hour goes round (base.js); your side's ships are as they are. */
    draw(dt, camera, heightPx, foes = null) {
      marks.sync(marked, markTime, camera);
      twoGuns?.draw(camera);
      ordnance.update(dt, camera, muzzle);
      stormlight.draw(camera, heightPx);
      organSound.sync(sim, sim.time, late, poseOf, camera.position);
      organRing.sync(sim, sim.time, poseOf);
      trails.draw(dt, camera.position, sim.projectiles);
      lash.draw(camera, heightPx);
      turrets.lod(camera, heightPx);
      landerShields?.sync(ships, sim.time, camera.position);
      droneSwarm.draw(camera, heightPx);
      gate.draw(sim.time, late, camera, heightPx, sim.gateWreck);
      const p = sim.player, you = ships.get(p.id);
      carbine.update(dt, you && p.alive && p.primary.id === 'beamcarbine' && !filling(p) ? p.primary : null, you?.mesh, p.radius);
      effects.update(dt, heightPx, camera);
      bursts.draw(camera, heightPx);
      for (const entry of ships.values()) {
        entry.mesh.userData.lod?.(camera, heightPx);
        if (foes && entry.ship !== p && !entry.ship.friendly && !entry.ship.wing) entry.mesh.userData.setNight?.(foes);
        if (!entry.coming) continue;
        entry.coming.userData.lod(camera, heightPx);
        if (!entry.coming.userData.version) continue;
        swap(entry, entry.coming);
        entry.coming = null;
      }
      buildSlices(BUILD_MS);
      warships.ready();
      buildGate(BUILD_MS);
    },
    /** Where the stars are bent as seen from `eye` (backdrop.js), into `out`: whether they are. */
    bends: warships.bends,
    struck: wreckage.struck,
    /** Where ship `id` is drawn, or null. */
    endOf,
    /** Your own engines' light taken up or down by `k` (Communion's breath). */
    breathe(k) { breath = k; },
    soloPlayer() {
      const yours = yourOwn();
      for (const child of group.children) child.visible = yours.includes(child);
    },
    /** Your ship and what flies as one with it, as drawn. */
    yours: yourOwn,
    /** A frame of the jump out, your ship drawn where it is now (view.js): what flies with it comes too. */
    tow: (dt) => twoGuns?.tow(dt),
    dispose() {
      for (const id of [...ships.keys()]) removeShip(id);
      fins.dispose();
      raiderPlates.dispose();
      turrets.dispose();
      sites?.dispose();
      convoy?.dispose();
      domes?.dispose();
      walls?.dispose();
      ordnance.dispose();
      heavyFire?.dispose();
      trails.dispose();
      carbine.dispose();
      cloud.dispose();
      spores.dispose();
      debris.dispose();
      lines.dispose();
      beams.dispose();
      rayLight.dispose();
      drone.dispose();
      lash.dispose();
      pack.dispose();
      twoGuns?.dispose();
      flares.dispose();
      marks.dispose();
      bursts.dispose();
      chains.dispose();
      droneSwarm.dispose();
      thrusters.dispose();
      wreckage.dispose();
      husks.dispose();
      spentBuds.dispose();
      warships.dispose();
      gate.dispose();
      bargeFire.dispose();
      stormlight.dispose();
      organSound.dispose();
      organRing.dispose();
      effects.dispose();
      stalkers?.dispose();
      landerShields?.dispose();
      root.remove(group);
      group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    },
  };
}

export const createActors = (sim, root, bake = null) => inOneGo(buildActors(sim, root, null, bake, createDestroyers(root, new THREE.Vector3().fromArray(sim.plan.star.pos))));
