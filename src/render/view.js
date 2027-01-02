// Mirrors the sim into a Three.js scene of its own: a sector's world round its actors (see actors.js). Call beforeStep()
// before every sim step so ships can be interpolated between steps; frame() drains the sim's events, turns them into
// visuals and returns them for HUD and audio. A sector is made in steps (buildView), so the jump to it can go on moving.
import * as THREE from 'three';
import { inOneGo } from '../core/steps.js';
import { createBackdrop } from './backdrop.js';
import { createPlanet, createStar } from './bodies.js';
import { buildAsteroids } from './asteroids.js';
import { createGasSky } from './gas.js';
import { createRings } from './rings.js';
import { bakeGrain, warmStones } from './stones.js';
import { buildSatellites } from './satellites.js';
import { buildWrecks } from './wrecks.js';
import { createClouds } from './nebula.js';
import { warmCreatures } from './creature.js';
import { rimSwatches } from './ships.js';
import { kitSwatch } from './playership.js';
import { turretSwatch } from './turrets.js';
import { FLAME } from './flames.js';
import { buildActors } from './actors.js';
import { WAIT, warmWaiting, workOn } from './warmup.js';
import { makeNoise } from './roguenoise.js';
import { createRogueSky } from './roguesky.js';
import { createGangView } from './gangview.js';
import { buildRogueLitter } from './rogueview.js';
import { passOver } from './outofsight.js';
import { createCapitals } from './capital.js';
import { createCapitalGuards, readyCrew } from './capitalguards.js';
import { createCrewLook } from './capitalcrew.js';
import { createCapitalFight } from './capitalfight.js';
import { createScramble } from './scramble.js';
import { createFinisherView } from './finisher.js';
import { createGate, gateShapes } from './gate.js';
import { beaconShapes, createFirstBeacon } from './firstbeacon.js';
import { createDrones, droneShapes } from './drones.js';
import { createHullLight, hullShapes } from './livinghull.js';
import { createSnareView } from './snare.js';
import { createAirfieldView } from './airfieldview.js';
import { createWarView } from './groundwar.js';
import { createDiverView, diverShapes } from './diverview.js';
import { createFortView, fortShapes } from './fortview.js';
import { createWalkerView } from './walkerview.js';
import { createShadowCasters } from './shadowcasters.js';
import { createDeadShipView } from './deadship.js';
import { createCruisers } from './cruiser.js';
import { armyShapes, createBloomArmyView } from './bloomarmy.js';
import { createCruiserAboveView } from './cruiserabove.js';
import { createSatBelowView } from './satbelow.js';
import { createCruiserFight } from './cruiserfight.js';
import { createDestroyers } from './destroyerview.js';
import { OWN_SIDE } from '../sim/sides.js';
import { drawnAs, errandPlan } from '../gen/cruiserplan.js';
import { createCairnBelow } from './cairnbelow.js';
import { createSatelliteOver } from './base/satellite.js';
import { createCrescentAboveView } from './crescentabove.js';
import { createCrescentView } from './crescentview.js';
import { createPickups } from './pickups.js';
import { createLostPods } from './lostpods.js';
import { createDecoy } from './decoy.js';
import { createChaseRig, updateChaseCamera, createSpaceDust, createSpeedStreaks, drawIn, openBehind, keepOutOfWalls, openingShot, shakeCamera } from './camera.js';
import { createSurfaceWorld, sunDirection } from './surface.js';
import { createGasWorld } from './gasgiant/world.js';
import { buildShoreWorld } from './shore/world.js';
import { buildLavaWorld } from './places/lava.js';
import { buildNebulaPlace } from './places/nebula.js';
import { GAS, SHORE } from '../gen/terrain.js';
import { createLandmark } from './landmarks.js';
import { createBurnerFlames } from './burners.js';
import { createHazards } from './hazards.js';
import { createWeather } from './weather.js';
import { overTunnel } from './warptunnel.js';
import { forwardOf } from '../sim/flight.js';
import { CONVERGE_RANGE } from '../sim/world.js';
import { createCloseRoll } from './closeroll.js';
import { createSpaceEvents } from './spaceevents.js';
import { createSmokeView } from './smoke.js';
import { createStarwakeLights } from './starwakelights.js';
import { createStarwakeMany } from './starwakemany.js';
import { createStarwakeThread } from './starwakethread.js';
import { createStarwakeTunnel } from './starwaketunnel.js';
import { createStarwakeRoad } from './starwakeroad.js';
import { createStarwakeRoadLights } from './starwakeroadlights.js';
import { windowShapes } from './starwakewindow.js';
import { createStarwakePlates } from './starwakeplates.js';
import { createStarwakeSky } from './starwakesky.js';
import { SHELLS } from '../sim/starwakewindow.js';
import { STAYS } from '../sim/trail.js';
import { createTrailView } from './trail.js';
import { bakeStormNoise } from './storm.js';
import { bought } from '../sim/oldship.js';
import { breakAt, placeOf } from '../sim/base.js';
const ITS_WAKE = Object.freeze({ points: STAYS.points, strength: 0.55, slim: Object.freeze({ to: 0.35, eye: 160, ship: 1.2 }) }); // you fly through the wake of the Starwake you fight, close: it leads to the ship, and never hides it

const BOOST_SMOOTH = 6;
const LEAVE_TIME = 2.2; // seconds the camera takes from the base's still view to behind the ship as its engines light
const DART_WIDE = 7;      // units across: a bulwark's missile landing, about as wide as its body is high
const smoothstep = (t) => t * t * (3 - 2 * t);
const AT_REST = Object.freeze({ cover: 0, rush: 0, pull: 0, back: 0 }); // no jump under way (see jump.js jumpLook)

/**
 * Space round the sector under `root`: the starfield, the nebula's fog and clouds, the planets and star and their
 * light, the rocks, the hulks and the dust, made in steps (see buildView). `update(time, camera)` each frame; `dispose()`
 * frees them.
 */
function* buildSpaceWorld(sim, root, scene, gfx) {
  const { litter } = sim.plan, sunWay = new THREE.Vector3(...sim.plan.star.pos).normalize(); // the rogues' space has a sky and a paint of its own
  if (litter) yield* makeNoise();
  const place = sim.plan.place ? yield* buildNebulaPlace(sim, root, gfx) : null, backdrop = place ?? (litter ? createRogueSky(sunWay, sim.skyGate) : createBackdrop(sim.plan.nebula, sim.seed, sim.skyGate));
  root.add(backdrop.object);
  yield;
  const { color, density } = place?.fog ?? sim.plan.fog ?? { color: 0, density: 0 };
  scene.fog = new THREE.FogExp2(color, density); // one in every sector, of no density where it is clear: with and without are different programs, all compiled again between the two
  const clouds = createClouds(place ? [] : sim.plan.clouds, sim.plan.nebula.colors, sim.plan.star.pos), gas = sim.plan.fog && createGasSky(sim.seed);
  root.add(clouds.object);
  yield;
  const planets = [], rings = [];
  for (const p of sim.plan.planets) {
    if (p.painted) continue; // its sky shows it
    const planet = createPlanet(p, sim.plan.star.pos);
    planets.push(planet);
    root.add(planet.object);
    if (p.rings) {
      rings.push(createRings(p, [planet.colors[2], planet.colors[0]], sim.plan.star.pos, sim.plan.star.color));
      root.add(rings.at(-1).object);
    }
    yield;
  }
  const kept = [backdrop, ...planets], forget = [];
  // The noise of each drawn once, enough for a frame's drawing: the gas and its clouds, the rings' rocks' (where no stone is), every body's.
  for (const bake of [...(gas ? [gas.bake, clouds.bake] : []), ...(rings.length ? [bakeGrain] : []), ...kept.map((body) => body.bake)]) {
    forget.push(gfx.bake(bake));
    yield WAIT;
  }
  const star = place ? null : createStar(sim.plan.star); // (a place draws its own)
  if (star) root.add(star.object);

  const sun = new THREE.DirectionalLight(place?.light.color ?? star.color, place ? 1.2 : 2.6); // (a place's glow is as wide as a cloud: little of it glints, most is its sky's)
  if (place) sun.position.copy(place.light.way).multiplyScalar(1000); else sun.position.fromArray(sim.plan.star.pos);
  root.add(sun, sun.target);
  const round = new THREE.AmbientLight(0x2a3550, 0.9), over = place ? new THREE.HemisphereLight(place.light.sky, place.light.ground, 3.0) : new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.6), lights = [sun, round, over].map((light) => [light, light.intensity]);
  root.add(round, over);

  yield;
  const asteroids = yield* buildAsteroids(sim, gfx.bake);
  root.add(asteroids.object);
  yield;
  const satellites = yield* buildSatellites(sim);
  root.add(satellites.object);
  yield;
  const wrecks = yield* buildWrecks(sim.plan.wrecks, sim.derelictHulks);
  root.add(wrecks.object);
  const adrift = litter ? yield* buildRogueLitter(sim, backdrop, sunWay) : null;
  if (adrift) {
    root.add(adrift.object);
    forget.push(gfx.bake(adrift.bake));
    yield WAIT;
  }
  const dust = createSpaceDust();
  root.add(dust.object);
  yield;
  const far = [clouds, ...(star ? [star] : []), ...planets, ...rings, ...(place?.far ?? [])];
  return {
    foes: place?.foes, // how an enemy is drawn to stand out from it (actors.js draw)
    /** Whether the stars are drawn: not while Communion's sky lies over all of it (starwakesky.js); and whether the bodies and clouds before them are, which its light then lies over. In the `tunnel` of the jump the dust, which stands still, is not. */
    hide(hidden, emptied, tunnel) {
      backdrop.object.visible = !hidden;
      dust.object.visible = !tunnel;
      for (const { object } of far) object.visible = !emptied;
    },
    /** What the rogues' space is littered with (rogueview.js), or null. */
    adrift,
    /** What of the bodies and clouds is seen through comes before anything else that is. */
    sinks() { for (const { object } of far) object.traverse((o) => { o.renderOrder -= 10; }); },
    /** Its lights down by the share `k`: what stands before Communion's light is dark. */
    dim(k) { for (const [light, full] of lights) light.intensity = full * (1 - k); },
    /** Its stars bent where `bends(eye, out)` says they are (warshipview.js). */
    bend(bends) { if (!bends(backdrop.object.position, backdrop.bend)) backdrop.bend.w = 0; },
    update(time, camera) {
      backdrop.object.position.copy(camera.position);
      star?.update(time);
      if (gas?.lost()) gfx.bake(gas.bake)();
      for (const r of rings) r.update(time, camera, sim.player.flight.position);
      asteroids.update(time, camera);
      satellites.update(time, camera);
      wrecks.update(camera);
      adrift?.update(camera, gfx.quality);
      place?.update(camera, gfx.quality);
      clouds.update(time);
      dust.update(camera);
    },
    dispose() {
      for (const f of forget) f();
      for (const body of kept) body.dispose();
      for (const r of rings) r.dispose();
      asteroids.dispose();
      satellites.dispose();
      wrecks.dispose();
      adrift?.dispose();
      place?.dispose();
      clouds.dispose();
      dust.dispose();
    },
  };
}

/** The noise of every sky, planet, nebula's gas and stone drawn once, for nobody, in steps: its programs are kept (cubebake.js), and the first space of a page does not wait for them. */
export function* warmSpace(gfx) {
  const sky = createBackdrop({ colors: [0, 0], density: 0.5 }, 1), planet = createPlanet({ type: 'rocky', pos: [0, 0, 0], radius: 1, colors: [0, 0, 0], axis: [0, 1, 0], rings: null }, [1, 0, 0]);
  for (const body of [sky, planet]) {
    gfx.bake(body.bake)();
    body.dispose();
    yield;
  }
  gfx.bake(createGasSky(1).bake)();
  yield;
  yield* warmStones(gfx.bake);
  yield* makeNoise();
}

/** Your `base` (see base.js) as a view's world: lent to its scene, and only taken out of it when the view goes. */
function standIn(base, root, scene) {
  root.add(base.object);
  base.object.visible = true; // a view that left through the tunnel hid what was in it (warpFrame)
  scene.fog = base.fog;
  return { update: base.update, foes: base.foes, dispose() { root.remove(base.object); base.react(null); } };
}

/**
 * The view of `sim`, made in steps: a generator that yields between them and returns the view, with nothing compiled and
 * not yet on screen (see `enter`), so another can go on drawing meanwhile. With your `base` (see base.js) the ship
 * stands there, seen from the base's own still camera; the base outlives the view. `sheath`: what the rogues' cruiser remembers of you in this run
 * (sim/roguecruiserback.js), for how it looks.
 */
export function* buildView(sim, gfx, base = null, sheath = null) {
  const { camera } = gfx;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const root = new THREE.Group();
  scene.add(root);

  const world = base ? standIn(base, root, scene) : sim.terrain?.plan.biome === GAS ? createGasWorld(sim, root, scene, gfx) : sim.terrain?.plan.biome === SHORE ? yield* buildShoreWorld(sim, root, scene, gfx) : sim.terrain?.plan.country ? yield* buildLavaWorld(sim, root, scene, gfx) : sim.terrain ? createSurfaceWorld(sim, root, scene, gfx.bake) : yield* buildSpaceWorld(sim, root, scene, gfx);
  yield;
  const landmark = sim.landmark ? createLandmark(sim, root, world.look) : null;
  const hazards = sim.hazards && !sim.hazards.bolt ? createHazards(sim, root, scene) : null;
  const burners = sim.landing ? createBurnerFlames(sim, root, sim.landing.most) : null;
  const weather = sim.terrain && !base ? createWeather(sim.terrain, sim.seed) : null; // a surface's air; space has its dust, your base neither
  if (weather) root.add(weather.object);
  yield;
  const destroyers = createDestroyers(root, new THREE.Vector3(...sim.plan.star.pos)); // (in a navy's ordinary sectors; see destroyerwaves.js)
  const actors = yield* buildActors(sim, root, world.shade ?? null, gfx.bake, destroyers);
  yield;
  const { effects, poseOf } = actors;
  if (sim.space) yield* bakeStormNoise();
  const spaceEvents = createSpaceEvents(sim, root, poseOf, gfx.bake);
  const smoke = sim.smoke ? createSmokeView(sim, root, scene, effects, base?.smoke) : null;
  let wake = sim.trail ? createTrailView(root) : null; // the Starwake's, or made once one is boarded in mid-sector
  const itsLights = sim.starwake ? createStarwakeLights(sim, root) : null; // …and what stands there besides the two of you
  if (sim.starwake) yield* windowShapes(sim.starwake.road.windows);
  const itsRoad = sim.starwake ? createStarwakeRoad(sim, root) : null; // …and what it hangs in the sky at the end of the road
  const itsThread = sim.starwake ? createStarwakeThread(sim, root) : null; // …and what it sews in the wreck
  const itsTunnel = sim.starwake ? createStarwakeTunnel(sim, root) : null; // …and the road inside the jump
  const itsRoadLights = itsTunnel && createStarwakeRoadLights(sim, root, itsTunnel); // …with what it does with it
  const itsSky = sim.starwake ? createStarwakeSky(sim.starwake.road.communion, root) : null, forgetSky = []; // …and the sky that opens there: its map is drawn now, a tile a frame
  for (const tile of itsSky?.bakes ?? []) {
    forgetSky.push(gfx.bake(tile));
    yield WAIT;
  }
  if (itsSky) world.sinks();
  const itsMany = itsSky && createStarwakeMany(sim, root, itsSky), itsPlates = itsSky && createStarwakePlates(root);
  itsPlates?.ready(actors.meshOf(sim.player));
  const itsWake = sim.starwake ? createTrailView(root, ITS_WAKE) : null; // the Starwake's you fight (starwakefight.js)
  const drawWake = (alpha) => {
    if (sim.trail) (wake ??= createTrailView(root)).update(sim, actors.meshOf(sim.player), alpha, gfx.quality, slid);
    else wake?.hide();
    if (itsWake) itsWake.update({ trail: sim.starwake.trail, time: sim.time, player: sim.starwake.foe, glows: itsSky.look.wake }, actors.meshOf(sim.starwake.foe), alpha, gfx.quality, slid);
  };
  if (sim.smoke && (sim.groundFight?.crawlers?.length || sim.enemies.some((e) => e.role === 'smokegun'))) yield* smoke.ready(); // (a command crawler throws a cloud of its own)
  passOver(scene, actors.ships, world.before);
  yield;
  const capitals = createCapitals(sim, root, effects), guards = createCapitalGuards(root), throwers = sim.groundFight?.crawlers?.length ? sim.groundFight.crawlers.map((c) => c.ship) : sim.capitals, // (two armies' command crawlers throw a capital's flares)
     crewLook = createCrewLook(root, effects);
  if (sim.yours.crew.drones) readyCrew(sim.ship.side, ['drone']);
  if (sim.yours.crew.tug) readyCrew(sim.ship.side, ['tug']);
  for (const [side, ship] of Object.entries(sim.foes?.ships ?? {})) if (bought(ship)) readyCrew(side, ['plate', 'platform', 'decoy', 'drone', 'tug']); // one you improved and left has its own out
  const capitalFight = createCapitalFight(sim, root, effects, capitals);
  const scramble = createScramble(sim, root, poseOf);
  const finisher = createFinisherView(sim, root);
  yield;
  yield* gateShapes();
  const gate = createGate();
  root.add(gate.object);
  const walker = sim.walker ? createWalkerView(sim, root, sunDirection(sim.terrain.plan).multiplyScalar(1000), effects) : null;
  const war = sim.groundFight?.places ? createWarView(sim, root, sunDirection(sim.terrain.plan).multiplyScalar(1000), world.smoke) : null; // two armies' posts, and the war round them
  const airfield = sim.airfield ? createAirfieldView(sim, root, sunDirection(sim.terrain.plan).multiplyScalar(1000), effects, { meshOf: actors.meshOf, shade: world.shade }) : null;
  if (sim.diver) yield* diverShapes(sim.diver.side);
  const diver = sim.diver ? createDiverView(sim, root, sunDirection(sim.terrain.plan).multiplyScalar(1000), effects) : null;
  if (sim.fort) yield* fortShapes(sim.fort.navy);
  const fort = sim.fort ? createFortView(sim, root, sunDirection(sim.terrain.plan).multiplyScalar(1000), effects) : null;
  const casters = world.shade ? createShadowCasters(sim, world.shade, actors.meshOf, actors.standing, actors.stands) : null;
  if (landmark) world.shade?.cast(landmark.object);
  let roadEnds = null; // the warp gate at the end of the story's road, once it is there (sim/voyageend.js)
  const lighting = Boolean(sim.mission?.place); // the first beacon's sector, or the last's
  if (lighting) yield* beaconShapes();
  const beacon = lighting ? createFirstBeacon(sim, root, gate) : null;
  yield* droneShapes();
  yield* hullShapes(sim);
  const drones = base ? null : createDrones(sim, root, (ship) => actors.meshOf(ship)), gangs = createGangView(sim, root, world.adrift, (ship) => actors.meshOf(ship)), hullLight = createHullLight(sim, root);
  yield;
  const snare = sim.snare ? createSnareView(sim, root) : null;
  if (snare) yield* snare.build();
  const deadShip = sim.deadShip ? createDeadShipView(sim.deadShip, root, sim.plan.star) : null;
  if (deadShip) yield* deadShip.build(gfx);
  const cruisers = createCruisers(root, effects, new THREE.Vector3(...sim.plan.star.pos)), cruiserFight = createCruiserFight(sim, root, effects, cruisers, poseOf);
  const cairn = sim.baseFight?.inSpace ? createCairnBelow(sim, root, effects) : null; // your base, far below the fight over it
  const satellite = cairn && sim.baseFight.satShown ? yield* createSatelliteOver(sim.baseFight.satShown, root, sim.baseFight.sat, effects)
    : sim.satOver ? yield* createSatelliteOver(sim.satOver.sat, root, null, effects, sim.satOver.stands) : null; // …and yours beside it (broken, the level under it fights), or there as you take off
  const sky = base && sim.baseFight && !cairn ? base.satellite : null; // …or in the sky over the fight on its ground
  const above = sim.baseFight?.above ? createCruiserAboveView(sim, root, effects, (ship) => actors.meshOf(ship), sky?.group.position) : null; // their cruiser, far over the fight on its ground
  if (sim.satBelow) yield* cruisers.prepare(sim.satBelow.design);
  const satBelow = sim.satBelow ? createSatBelowView(sim, root, effects, cruisers, sunDirection(sim.terrain.plan), (ship) => actors.meshOf(ship)) : null; // their satellite, far over the ground of a planet you attack
  if (sim.baseFight?.packs) yield* armyShapes();
  const landed = sim.baseFight?.packs ? createBloomArmyView(sim, root, effects, (ship) => actors.meshOf(ship), () => crescent.shown?.ship.object ?? null, () => base?.object ?? null) : null; // the Bloom's pods and soldiers on its ground
  const overhead = sim.baseFight?.overhead ? yield* createCrescentAboveView(sim, root) : null; // …and its great ship, far over that
  const crescent = createCrescentView(sim, root, effects, new THREE.Vector3(...sim.plan.star.pos));
  const pickups = createPickups(sim.pickups.length);
  root.add(pickups.object);
  const lostPods = createLostPods(root);
  const decoy = createDecoy();
  root.add(decoy.object);
  const streaks = createSpeedStreaks();
  scene.add(streaks.object); // on the camera once this view is on screen
  let warping = false;
  let alone = false; // in the tunnel, the sector out of sight
  const heading = forwardOf(sim.player.flight.quaternion, new THREE.Vector3()); // the way your ship came in, and then the way it goes out
  const slid = new THREE.Vector3(); // from where it is to where it is drawn, as it drops out of a jump

  const rig = createChaseRig();
  const closeRoll = createCloseRoll(), sight = new THREE.Vector3();
  const still = new THREE.PerspectiveCamera(); // the base's own
  let boostT = 0;
  let time = 0;

  let solids = null; // what the camera keeps out of over the base (basesolids.js), once it is known…
  let aloft = false; // …and whether the ship has been clear of it all, the camera too; null while it comes down on the strip
  let gone = sim.baseFight ? LEAVE_TIME : null; // seconds since the ship was set flying from the base, or null while it stands (in a fight over it, never)
  /** The base's still camera, or `t` (0 to 1) of the way from it to where the camera is. */
  function stillCamera(t) {
    const { eye, look, fov } = base.view, k = smoothstep(Math.min(1, t));
    still.position.set(...eye);
    still.lookAt(...look);
    camera.position.lerpVectors(still.position, camera.position, k);
    camera.quaternion.slerpQuaternions(still.quaternion, camera.quaternion, k);
    camera.fov = fov + (camera.fov - fov) * k;
    camera.updateProjectionMatrix();
  }

  /** The events the actors leave to the view: the gate opening, and a pickup's sparks on the player's ship. */
  function handle(ev) {
    capitals.handle(ev);
    capitalFight.handle(ev);
    cruiserFight.handle(ev);
    cairn?.handle(ev);
    satellite?.handle(ev);
    sky?.handle(ev, effects);
    above?.handle(ev);
    satBelow?.handle(ev);
    scramble.handle(ev);
    finisher.handle(ev);
    crewLook.handle(ev, sim.capitals);
    smoke?.handle(ev);
    war?.handle(ev);
    switch (ev.type) {
      case 'burst': if (ev.kind === 'star') itsRoad?.burst(ev.pos, ev.radius); break;
      case 'gateOpen':
        gate.show(sim.gate, time);
        break;
      case 'bulwarkHit': effects.dartBurst(ev.at, DART_WIDE); break;
      case 'starwakeShell': itsRoad.burst(ev.pos, SHELLS.blast * 1.5); break;
      case 'starwakeHint': itsSky.hint(camera); break;
      case 'closeCall': closeRoll.kick(ev.side); break;
      case 'pickup': {
        const p = actors.meshOf(sim.player);
        if (p) effects.sparks(p.position, ev.kind === 'hull');
        break;
      }
      default: break;
    }
  }

  // What the first enemy, shot, hit, missile or blast of the sector will need is made now, not mid-fight: the wild
  // creatures' shapes, and a hull of each kind for its materials to be compiled with the rest (see createView, warmUp).
  for (const _ of warmCreatures()) yield;
  const swatches = rimSwatches(), kit = kitSwatch(), gun = turretSwatch(); // (a capital's turrets are drawn instanced)
  root.add(swatches.object, kit, gun);
  yield;

  let drawnBroken = 0, redrawing = null, parked = -1; // over your base in a fight: how much of what has broken is drawn so, and its drawing under way, a step a frame
  function drawBroken() {
    const { broken } = sim.baseFight;
    if (!redrawing && drawnBroken < broken.length) {
      redrawing = base.showing(broken.filter((at) => placeOf(at) !== 'ship').reduce(breakAt, base.state)); // (a ship shot down is not at its berth)
      drawnBroken = broken.length;
    }
    if (redrawing?.next().done) {
      redrawing = null;
      parked = -1;
    }
    const { ships } = sim.baseFight;
    if (parked === ships.changed) return;
    parked = ships.changed;
    base.standing(ships.stands);
  }

  let early = []; // the events of `settle`, for the first frame to return
  const readied = new Map(); // what was asked for before it came, by design: whether it is made ready yet
  const navyOf = (design) => (design.startsWith('destroyer') ? OWN_SIDE[design] : null);
  /** A cruiser of `design` made ready while this is on screen: its steps. */
  function* ready(design) {
    const navy = navyOf(design);
    if (navy) yield* destroyers.prepare(navy);
    else yield* cruiserFight.prepare(design, sheath);
    const waits = navy ? destroyers.waiting(navy) : null;
    yield* warmWaiting(gfx, scene);
    if (waits) destroyers.remove(waits);
  }

  /** Everything placed as the sim stands, `alpha` of the way through its step, and the camera; returns the sim's events. */
  function place(dt, alpha, aimQuaternion, shake, jump, steady) {
    const events = actors.sync(dt, alpha, time, gfx.quality);
    capitals.sync(alpha, gfx.quality, time); // before its arrival's flash is handled below
    for (const ev of events) handle(ev);
    capitalFight.sync(dt, gfx.quality, camera.position, alpha);
    snare?.sync(time, actors.meshOf(sim.player)?.position ?? sim.player.flight.position);

    const player = sim.player;
    const p = actors.meshOf(player);
    boostT += ((player.alive && player.flight.boosting ? 1 : 0) - boostT) * (1 - Math.exp(-BOOST_SMOOTH * dt));
    const outside = sim.opening?.phase === 'warp' ? player.landing.cap : null; // a fleet battle's opening: your capital seen dropping out of warp
    if (p) p.visible = player.alive && !outside; // aboard it, out of sight until the cut to its bay
    slid.copy(heading).multiplyScalar(-jump.back);
    if (outside) {
      const foe = sim.capitals.find((c) => c !== outside) ?? outside;
      openingShot(camera, outside.flight.position, outside.flight.quaternion, outside.plan.length, foe.flight.position);
    } else if (player.alive && p) {
      if (jump.back > 0) { // dropping out of the jump, your wing with you: only the drawing, as any ship's arrival (see arrival.js)
        p.position.add(slid);
        for (const mate of sim.wing) actors.meshOf(mate)?.position.add(slid);
      }
      updateChaseCamera(camera, rig, p.position, aimQuaternion, dt, boostT + jump.rush, sim.tuning.boostFov, sim.ship.id);
      if (solids && aloft === false) aloft = openBehind(camera, p.position, solids.clear) === 1; // till it is well off the strip the deck is no wall behind it
      if (aloft) drawIn(camera, rig, p.position, solids.clear, dt);
      if (base && (gone === null || gone < LEAVE_TIME)) stillCamera(gone === null ? 0 : (gone += dt) / LEAVE_TIME);
      if (sim.deadShip && !keepOutOfWalls(camera, rig, p.position, sim.deadShip, dt)) p.visible = false;
      shakeCamera(camera, shake, time);
      const range = player.target?.alive && player.hasLead ? player.lead.distanceTo(player.flight.position) : CONVERGE_RANGE; // as the crosshair is placed (hud.js)
      forwardOf(p.quaternion, sight).multiplyScalar(range).add(p.position);
      closeRoll.apply(camera, sight, dt, steady);
    }

    scramble.sync(dt, camera);
    finisher.sync(dt, camera.position);
    guards.sync(throwers, alpha);
    crewLook.sync(dt, sim.capitals, camera.position);
    cruiserFight.sync(dt, alpha, camera.position);
    cairn?.sync(dt, time);
    satellite?.sync(time);
    sky?.sync(time);
    above?.sync(dt, time);
    satBelow?.sync(dt, time, camera.position);
    crescent.sync(dt, alpha, camera.position, gfx.quality);
    overhead?.sync(dt, time);
    landed?.sync(dt, time, camera.position); // (after it: what lies in its seats)
    cruisers.update(dt, time, gfx.quality, camera.position);
    destroyers.update(dt, time, gfx.quality, camera.position, sim.time);
    hazards?.update(dt, time, camera, gfx.quality);
    smoke?.update(dt, time, camera, gfx.quality);
    itsLights?.update(dt);
    itsThread?.update(dt, poseOf(sim.starwake.foe).position, camera);
    itsRoad?.update(dt, poseOf(sim.player).position, poseOf(sim.starwake.foe).position, gfx.renderer.domElement.height, sim.starwake.road.twin?.alive ? poseOf(sim.starwake.road.twin) : null, camera);
    if (itsSky) {
      itsSky.update(dt, camera, gfx.renderer.domElement.height, gfx.lessStrange);
      itsMany.update(dt, poseOf(sim.player).position, camera);
      itsPlates.update(p, sim.starwake.road.communion, itsSky.look, camera, gfx.lessStrange);
      actors.breathe(1 + (0.75 * itsSky.look.air - 0.35) * itsSky.look.shown);
      itsTunnel.update(dt);
      itsRoadLights.update(dt, camera, poseOf(sim.player).position);
      world.hide(itsSky.covers || itsTunnel.covers, sim.starwake.emptied, itsTunnel.covers);
      world.dim(itsSky.look.dark);
    }
    drawWake(alpha);
    burners?.update(time);
    walker?.sync(dt, time, gfx.quality, camera.position);
    airfield?.sync(dt, time, gfx.quality);
    diver?.sync(dt, time, gfx.quality, camera.position);
    fort?.sync(dt, time, gfx.quality, camera.position);
    casters?.sync(gfx.quality);
    gangs?.sync(time, alpha); // before the litter they move is drawn
    world.update(time, camera, gfx.quality, hazards?.dust, alpha);
    base?.raise(effects.dustUp);
    casters?.lay(gfx.quality);
    deadShip?.sync(camera, gfx.quality, time);
    spaceEvents.update(time, gfx.quality, alpha);
    if (!roadEnds && sim.starwake?.ending.gate) gate.stand(roadEnds = sim.starwake.ending.gate); // it stands dead at the road's end till the last beacon burns
    gate.update(time);
    war?.update(dt, time, gfx.quality, actors.struck, actors.endOf);
    hullLight?.update(time);
    drones?.sync(time, dt, camera);
    gfx.renderer.toneMappingExposure = beacon?.update(time) ?? 1; // the picture brightens a moment as the beacon fires
    weather?.update(dt, camera, gfx.renderer.domElement.height, gfx.quality);
    pickups.sync(sim.pickups, time);
    lostPods.sync(sim.pods, time);
    decoy.sync(sim.decoy, time);
    if (base && sim.baseFight) actors.postGuns(camera.position);
    actors.draw(dt, camera, gfx.renderer.domElement.height, world.foes);
    cruiserFight.draw(camera, gfx.renderer.domElement.height);
    airfield?.draw(camera, gfx.renderer.domElement.height, world.foes);
    world.bend?.(actors.bends);
    if (base && sim.baseFight) {
      base.react(sim.baseFight);
      drawBroken();
      if (sim.baseFight.over === 'fell') base.topple(sim.baseFight.down);
    }
    streaks.update(dt, boostT, player.flight.velocity.length());
    return events;
  }

  /** A frame of the jump out of this sector: the sim stands still, and the ship is drawn flying on until the tunnel has it. */
  function warpFrame(dt, aimQuaternion, jump) {
    const { player, playerParams } = sim;
    const mesh = actors.meshOf(player);
    mesh.position.copy(player.flight.position).addScaledVector(heading, jump.pull);
    mesh.quaternion.copy(player.flight.quaternion);
    mesh.userData.setEngines(FLAME.boost);
    actors.tow(dt);
    if (!jump.calm) boostT += (1 - boostT) * (1 - Math.exp(-BOOST_SMOOTH * dt));
    updateChaseCamera(camera, rig, mesh.position, aimQuaternion, dt, boostT + jump.rush, sim.tuning.boostFov, sim.ship.id);
    if (base && gone < LEAVE_TIME) stillCamera((gone += dt) / LEAVE_TIME);
    streaks.update(dt, boostT, playerParams.boostSpeed);
    if (jump.cover < 1) {
      gangs?.sync(time);
      world.update(time, camera, gfx.quality, hazards?.dust);
      spaceEvents.update(time, gfx.quality);
      gate.update(time);
      beacon?.update(time);
      hullLight?.update(time);
      drones?.sync(time, dt, camera);
      actors.draw(dt, camera, gfx.renderer.domElement.height);
    } else if (!alone) {
      alone = true;
      for (const child of root.children) child.visible = child.name === 'actors' || child.isLight === true;
      actors.soloPlayer();
    }
    gfx.render();
    return [];
  }

  return {
    scene,
    effects,
    /** The shells that came down round two armies in the last frame, `[{ x, y, z, size }]` (wararound.js), or null. */
    shelled: war?.struck ?? null,
    cruisers, destroyers, satBelow,
    crescent,
    satellite,
    poseOf,
    /** The wrecks that came down on the ground this frame, each `{ pos, size }`: whoever hears them empties it. */
    struck: actors.struck,
    /** Where the bulwarks' walls came down, likewise. */
    trodden: landed?.trodden ?? [],
    /** On screen from now on, in place of the view that was. */
    enter() {
      gfx.scene = scene;
      scene.add(camera);
      camera.add(streaks.object);
    },
    /** `then()` once a cruiser of `design` (or a navy's destroyer, by its role) is made ready, to come without a stop: at once if it is, or has come; else after a slice in each frame `later` gives. A call while it is being made is left to the first. */
    whenReady(design, then, later) {
      const made = readied.get(design);
      if (made === false) return;
      if (made || (!navyOf(design) && cruiserFight.made(design))) { then(); return; }
      readied.set(design, false);
      const steps = ready(design);
      const more = () => {
        if (!workOn(steps, 4).done) later(more);
        else { readied.set(design, true); then(); }
      };
      more();
    },
    /** Everything in its place for the first frame, before it is seen: a generator, in steps as buildView. */
    *settle() {
      yield* capitals.build(gfx.quality);
      yield* cruiserFight.build();
      for (const side of sim.destroyersDue) yield* destroyers.prepare(side);
      if (sim.cruiserDue === 'crescent') crescent.ready();
      else if (sim.baseFight?.cruiserDue === 'crescent') crescent.ready(true);
      else if (sim.cruiserDue) yield* cruiserFight.prepare(sim.cruiserDue);
      else if (sim.rogueCruiserDue) yield* cruiserFight.prepare('sheath', sheath);
      else if (sim.baseFight?.cruiserDue) yield* cruiserFight.prepare(drawnAs(errandPlan(sim.baseFight.cruiserDue)));
      yield* actors.read(gfx.quality);
      beacon?.ready();
      gate.ready();
      itsRoad?.window.ready();
      early = place(0, 1, sim.player.flight.quaternion, 0, AT_REST, true);
    },
    /** A city surface redrawn in the next palette (a debug key); nothing elsewhere. */
    nextLook() {
      const look = world.nextLook?.();
      if (look) landmark?.paint(look);
    },
    /** The ship standing at the base is flown from here on, and seen from behind: the camera comes round to it, or with `calm` is there at once. */
    fly(calm) {
      gone = calm ? LEAVE_TIME : 0;
      aloft = false;
      rig.arm = 1;
    },
    /** It comes down on the strip: the deck is no wall behind it, till it has flown off again. */
    land() { aloft = null; },
    /** What stands there is `known` (basesolids.js): the camera keeps out of it. */
    mind(known) { solids = known; },
    beforeStep() {
      actors.beforeStep();
      capitals.beforeStep();
      guards.beforeStep();
      cruiserFight.beforeStep();
      crescent.beforeStep();
    },
    /**
     * Out of this sector by a jump, for good (the next sector builds a new view): the sim stands still and is read no
     * more, and the ship flies flat out, the camera at full boost behind it. Once the tunnel has closed over the sector,
     * only the ship and the lights are drawn.
     */
    setWarp() {
      warping = true;
      forwardOf(sim.player.flight.quaternion, heading);
      for (const o of actors.yours()) overTunnel(o);
    },
    /**
     * `aimQuaternion` is the player's aim frame: the camera looks along it, shaken by `shake` (0 to 1). `jump` is how a
     * jump into this sector, or out of it, stands (see jump.js jumpLook). `steady` keeps the view from rolling at a close
     * call: you fire, or want less motion.
     */
    frame(dt, alpha, aimQuaternion, shake = 0, jump = AT_REST, steady = false) {
      time += dt;
      if (warping) return warpFrame(dt, aimQuaternion, jump);
      let events = place(dt, alpha, aimQuaternion, shake, jump, steady);
      if (early.length > 0) events = early.concat(events);
      early = [];
      gfx.render();
      return events;
    },
    /**
     * The frame again as it stands, the sim and the time still (paused, or after a resize cleared the canvas): the
     * world first takes what changed meanwhile, the quality among it.
     */
    redraw() {
      if (!warping) {
        hazards?.update(0, time, camera, gfx.quality);
        smoke?.update(0, time, camera, gfx.quality);
        burners?.update(time);
        cruisers.update(0, time, gfx.quality, camera.position);
        destroyers.update(0, time, gfx.quality, camera.position, sim.time);
        casters?.sync(gfx.quality);
        world.update(time, camera, gfx.quality, hazards?.dust);
        if (base && sim.baseFight) actors.postGuns(camera.position);
        casters?.lay(gfx.quality);
        world.bend?.(actors.bends);
        deadShip?.sync(camera, gfx.quality, time);
        spaceEvents.update(time, gfx.quality);
        weather?.update(0, camera, gfx.renderer.domElement.height, gfx.quality);
      }
      gfx.render();
    },
    dispose() {
      actors.dispose();
      lostPods.dispose();
      capitals.dispose();
      capitalFight.dispose();
      cruiserFight.dispose();
      cairn?.dispose();
      satBelow?.dispose();
      landed?.dispose();
      overhead?.dispose();
      satellite?.dispose();
      crescent.dispose();
      cruisers.dispose();
      destroyers.dispose();
      guards.dispose();
      crewLook.dispose();
      spaceEvents.dispose();
      world.dispose();
      landmark?.dispose();
      deadShip?.dispose();
      hazards?.dispose();
      smoke?.dispose();
      wake?.dispose();
      itsWake?.dispose();
      itsLights?.dispose();
      itsRoad?.dispose();
      itsThread?.dispose();
      itsRoadLights?.dispose();
      itsTunnel?.dispose();
      for (const f of forgetSky) f();
      itsMany?.dispose();
      itsPlates?.dispose();
      itsSky?.dispose();
      burners?.dispose();
      walker?.dispose();
      airfield?.dispose();
      diver?.dispose();
      fort?.dispose();
      beacon?.dispose();
      gate.dispose();
      drones?.dispose();
      gangs?.dispose();
      hullLight?.dispose();
      weather?.dispose();
      swatches.dispose();
      kit.userData.dispose();
      kit.removeFromParent(); // its geometry is kept for the next
      gun.userData.dispose();
      gun.removeFromParent();
      streaks.object.removeFromParent();
      streaks.dispose();
      root.traverse((o) => {
        if (o.geometry && !o.isSprite) o.geometry.dispose(); // every sprite there is shares one: the base's, which stays, too
        if (o.material) o.material.dispose();
      });
    },
  };
}

/** The view of `sim` (at your `base`, if given: see buildView) made in one go, compiled and on screen. */
export function createView(sim, gfx, base = null) {
  const view = inOneGo(buildView(sim, gfx, base));
  view.enter();
  gfx.compile();
  return view;
}
