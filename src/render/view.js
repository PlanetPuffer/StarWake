// Mirrors the sim into the Three.js scene: a sector's world round its actors (see actors.js). Call beforeStep()
// before every sim step so ships can be interpolated between steps; frame() drains the sim's events, turns them into
// visuals and returns them for HUD and audio.
import * as THREE from 'three';
import { createBackdrop } from './backdrop.js';
import { createPlanet, createStar } from './bodies.js';
import { createAsteroids } from './asteroids.js';
import { createSatellites } from './satellites.js';
import { createWrecks } from './wrecks.js';
import { createClouds } from './nebula.js';
import { warmCreatures } from './creature.js';
import { rimSwatches } from './ships.js';
import { FLAME } from './flames.js';
import { createActors } from './actors.js';
import { createCapitals } from './capital.js';
import { createCapitalFight } from './capitalfight.js';
import { createScramble } from './scramble.js';
import { createFinisherView } from './finisher.js';
import { createGate } from './gate.js';
import { createPickups } from './pickups.js';
import { createLostPods } from './lostpods.js';
import { createDecoy } from './decoy.js';
import { createChaseRig, updateChaseCamera, createSpaceDust, createSpeedStreaks, openingShot, shakeCamera } from './camera.js';
import { createSurfaceWorld } from './surface.js';
import { createLandmark } from './landmarks.js';
import { createBurnerFlames } from './burners.js';
import { createHazards } from './hazards.js';
import { createWarpTunnel } from './warptunnel.js';
import { createWeather } from './weather.js';

const BOOST_SMOOTH = 6;

/**
 * Space round the sector under `root`: the starfield, the nebula's fog and clouds, the planets and star and their
 * light, the rocks, the hulks and the dust. `update(time, camera)` each frame; `dispose()` frees them.
 */
function createSpaceWorld(sim, root, gfx) {
  const { scene } = gfx;
  const backdrop = createBackdrop(sim.plan.nebula, sim.seed);
  root.add(backdrop.object);
  const { fog } = sim.plan;
  scene.fog = fog ? new THREE.FogExp2(fog.color, fog.density) : null;
  const clouds = createClouds(sim.plan.clouds, sim.plan.nebula.colors);
  root.add(clouds.object);
  const planets = sim.plan.planets.map((p) => createPlanet(p, sim.plan.star.pos));
  for (const planet of planets) root.add(planet.object);
  const kept = [backdrop, ...planets], forget = kept.map((body) => gfx.bake(body.bake)); // their noise, drawn once
  const star = createStar(sim.plan.star);
  root.add(star.object);

  const sun = new THREE.DirectionalLight(star.color, 2.6);
  sun.position.fromArray(sim.plan.star.pos);
  root.add(sun, sun.target);
  root.add(new THREE.AmbientLight(0x2a3550, 0.9));
  root.add(new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.6));

  const asteroids = createAsteroids(sim);
  root.add(asteroids.object);
  const satellites = createSatellites(sim);
  root.add(satellites.object);
  const wrecks = createWrecks(sim.plan.wrecks, sim.derelictHulks);
  root.add(wrecks.object);
  const dust = createSpaceDust();
  root.add(dust.object);
  return {
    update(time, camera) {
      backdrop.object.position.copy(camera.position);
      star.update(time);
      asteroids.update(time);
      satellites.update(time);
      wrecks.update();
      clouds.update(time);
      dust.update(camera);
    },
    dispose() {
      for (const f of forget) f();
      for (const body of kept) body.dispose();
      asteroids.dispose();
      satellites.dispose();
      wrecks.dispose();
      clouds.dispose();
      dust.dispose();
      scene.fog = null;
    },
  };
}

export function createView(sim, gfx) {
  const { scene, camera } = gfx;
  const root = new THREE.Group();
  scene.add(root);
  scene.add(camera);

  const world = sim.terrain ? createSurfaceWorld(sim, root, scene) : createSpaceWorld(sim, root, gfx);
  const landmark = sim.landmark ? createLandmark(sim, root, world.look) : null;
  const hazards = sim.hazards ? createHazards(sim, root, scene) : null;
  const burners = sim.landing ? createBurnerFlames(sim, root, sim.landing.most) : null;
  const weather = sim.terrain ? createWeather(sim.terrain, sim.seed) : null; // a surface's air; space has its dust
  if (weather) root.add(weather.object);
  const actors = createActors(sim, root);
  const { effects, poseOf } = actors;
  const capitals = createCapitals(sim, root, effects);
  const capitalFight = createCapitalFight(sim, root, effects, capitals);
  const scramble = createScramble(sim, root, poseOf);
  const finisher = createFinisherView(sim, root);
  const gate = createGate();
  root.add(gate.object);
  const pickups = createPickups(sim.pickups.length);
  root.add(pickups.object);
  const lostPods = createLostPods(root);
  const decoy = createDecoy();
  root.add(decoy.object);
  const streaks = createSpeedStreaks();
  camera.add(streaks.object);
  const tunnel = createWarpTunnel();
  camera.add(tunnel.object);
  let warping = false;

  const rig = createChaseRig();
  let boostT = 0;
  let time = 0;

  /** The events the actors leave to the view: the gate opening, and a pickup's sparks on the player's ship. */
  function handle(ev) {
    capitals.handle(ev);
    capitalFight.handle(ev);
    scramble.handle(ev);
    finisher.handle(ev);
    switch (ev.type) {
      case 'gateOpen': gate.show(sim.gate); break;
      case 'pickup': {
        const p = actors.meshOf(sim.player);
        if (p) effects.sparks(p.position, ev.kind === 'hull');
        break;
      }
      default: break;
    }
  }

  // Compile every material now, hidden effects and enemy hulls included, so the first enemy, shot, hit, missile or
  // blast of the sector compiles no shader mid-fight (a compile can stall a frame for a long while on some systems);
  // and build the wild creatures' shapes, for the same reason.
  warmCreatures();
  const swatches = rimSwatches();
  root.add(swatches.object);
  gfx.compile();

  function warpFrame(dt, aimQuaternion) {
    const { player, playerParams } = sim;
    const mesh = actors.meshOf(player);
    mesh.position.copy(player.flight.position);
    mesh.quaternion.copy(player.flight.quaternion);
    mesh.userData.setEngines(FLAME.boost);
    updateChaseCamera(camera, rig, mesh.position, aimQuaternion, dt, 1, sim.tuning.boostFov);
    streaks.update(dt, 1, playerParams.boostSpeed);
    tunnel.update(time);
    gfx.render();
    return [];
  }

  return {
    effects,
    poseOf,
    /** A city surface redrawn in the next palette (a debug key); nothing elsewhere. */
    nextLook() {
      const look = world.nextLook?.();
      if (look) landmark?.paint(look);
    },
    beforeStep() {
      actors.beforeStep();
      capitals.beforeStep();
    },
    /**
     * Into the warp tunnel, for good (the next sector builds a new view): the sector is hidden but for the player's
     * ship and the lights, and the tunnel shows round the camera.
     */
    setWarp() {
      warping = true;
      for (const child of root.children) child.visible = child.name === 'actors' || child.isLight === true;
      actors.soloPlayer();
      tunnel.object.visible = true;
    },
    /**
     * `aimQuaternion` is the player's aim frame: the camera looks along it, shaken by `shake` (0 to 1). In the warp the
     * sim stands still and reads no events: the ship flies flat out down the tunnel, the camera at full boost behind it.
     */
    frame(dt, alpha, aimQuaternion, shake = 0) {
      time += dt;
      if (warping) return warpFrame(dt, aimQuaternion);
      const events = actors.sync(dt, alpha, time, gfx.quality);
      capitals.sync(alpha, gfx.quality, time); // before its arrival's flash is handled below
      for (const ev of events) handle(ev);
      capitalFight.sync(dt, gfx.quality, camera.position, alpha);

      const player = sim.player;
      const p = actors.meshOf(player);
      boostT += ((player.alive && player.flight.boosting ? 1 : 0) - boostT) * (1 - Math.exp(-BOOST_SMOOTH * dt));
      const outside = sim.opening?.phase === 'warp' ? player.landing.cap : null; // a fleet battle's opening: your capital seen dropping out of warp
      if (p) p.visible = player.alive && !outside; // aboard it, out of sight until the cut to its bay
      if (outside) {
        const foe = sim.capitals.find((c) => c !== outside) ?? outside;
        openingShot(camera, outside.flight.position, outside.flight.quaternion, outside.plan.length, foe.flight.position);
      } else if (player.alive && p) {
        updateChaseCamera(camera, rig, p.position, aimQuaternion, dt, boostT, sim.tuning.boostFov);
        shakeCamera(camera, shake, time);
      }

      scramble.sync(dt, camera);
      finisher.sync(dt, camera.position);
      hazards?.update(dt, time, camera, gfx.quality);
      burners?.update(time);
      world.update(time, camera, gfx.quality, hazards?.dust);
      gate.update(time);
      weather?.update(dt, camera, gfx.renderer.domElement.height, gfx.quality);
      pickups.sync(sim.pickups, time);
      lostPods.sync(sim.pods, time);
      decoy.sync(sim.decoy, time);
      actors.draw(dt, camera, gfx.renderer.domElement.height);
      streaks.update(dt, boostT, player.flight.velocity.length());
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
        burners?.update(time);
        world.update(time, camera, gfx.quality, hazards?.dust);
        weather?.update(0, camera, gfx.renderer.domElement.height, gfx.quality);
      }
      gfx.render();
    },
    dispose() {
      actors.dispose();
      lostPods.dispose();
      capitals.dispose();
      capitalFight.dispose();
      world.dispose();
      landmark?.dispose();
      hazards?.dispose();
      burners?.dispose();
      weather?.dispose();
      swatches.dispose();
      camera.remove(streaks.object);
      streaks.dispose();
      camera.remove(tunnel.object);
      tunnel.dispose();
      scene.remove(root);
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    },
  };
}
