// Mirrors the sim into the Three.js scene. Call beforeStep() before every sim
// step so ships can be interpolated between steps; frame() drains the sim's
// events, turns them into visuals and returns them for HUD and audio.
import * as THREE from 'three';
import { createBackdrop } from './backdrop.js';
import { createPlanet, createStar } from './bodies.js';
import { createAsteroids } from './asteroids.js';
import { buildShipMesh } from './ships.js';
import { createEffects } from './effects.js';
import { createChaseRig, updateChaseCamera, createSpaceDust, createSpeedStreaks } from './camera.js';

const BOOST_SMOOTH = 6;

export function createView(sim, gfx) {
  const { scene, camera } = gfx;
  const root = new THREE.Group();
  scene.add(root);
  scene.add(camera);

  const backdrop = createBackdrop(sim.plan.nebula, sim.seed);
  root.add(backdrop);
  root.add(createPlanet(sim.plan.planet, sim.plan.star.pos));
  const star = createStar(sim.plan.star);
  root.add(star.object);

  const sun = new THREE.DirectionalLight(star.color, 2.6);
  sun.position.fromArray(sim.plan.star.pos);
  root.add(sun, sun.target);
  root.add(new THREE.AmbientLight(0x2a3550, 0.9));
  root.add(new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.6));

  const asteroids = createAsteroids(sim);
  root.add(asteroids.object);
  const effects = createEffects(root);
  const dust = createSpaceDust();
  root.add(dust.object);
  const streaks = createSpeedStreaks();
  camera.add(streaks.object);

  const ships = new Map();
  function addShip(ship) {
    const mesh = buildShipMesh(ship.plan, ship.palette);
    root.add(mesh);
    ships.set(ship.id, {
      ship, mesh,
      prevPos: ship.flight.position.clone(), prevQuat: ship.flight.quaternion.clone(),
    });
  }
  function removeShip(id) {
    const entry = ships.get(id);
    if (!entry) return;
    root.remove(entry.mesh);
    entry.mesh.userData.dispose();
    ships.delete(id);
  }
  addShip(sim.player);
  for (const e of sim.enemies) addShip(e);

  const rig = createChaseRig();
  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  let boostT = 0;
  let time = 0;

  /** A teleport, not motion: drop the interpolation history and let the camera snap behind the ship. */
  function snap(ship) {
    const entry = ships.get(ship.id);
    if (entry) {
      entry.prevPos.copy(ship.flight.position);
      entry.prevQuat.copy(ship.flight.quaternion);
    }
    rig.ready = false;
  }

  function handle(ev) {
    switch (ev.type) {
      case 'spawn': addShip(ev.ship); break;
      case 'playerRespawn': snap(sim.player); break;
      case 'despawn': removeShip(ev.id); break;
      case 'explode': effects.explosion(ev.pos, Math.max(1, ev.size * 0.6)); break;
      case 'hit': effects.sparks(ev.pos, ev.shield); break;
      case 'asteroidBreak': effects.debris(ev.pos, ev.radius); break;
      default: break;
    }
  }

  return {
    effects,
    /** Where a ship is drawn this frame (interpolated), falling back to its sim state before its mesh exists. */
    poseOf(ship) {
      return ships.get(ship.id)?.mesh ?? ship.flight;
    },
    beforeStep() {
      for (const entry of ships.values()) {
        entry.prevPos.copy(entry.ship.flight.position);
        entry.prevQuat.copy(entry.ship.flight.quaternion);
      }
    },
    frame(dt, alpha) {
      time += dt;
      const events = sim.drainEvents();
      for (const ev of events) handle(ev);

      for (const entry of ships.values()) {
        const { ship, mesh } = entry;
        mesh.visible = ship.alive;
        if (!ship.alive) continue;
        mesh.position.lerpVectors(entry.prevPos, ship.flight.position, alpha);
        mesh.quaternion.slerpQuaternions(entry.prevQuat, ship.flight.quaternion, alpha);
        mesh.userData.setEngines(ship.flight.throttle, ship.flight.boosting ? 1 : 0);
        if (ship.role === 'rammer') mesh.userData.setGlow(ship.ai.charge * (0.6 + 0.4 * Math.sin(time * (8 + ship.ai.charge * 20))));
      }

      const player = sim.player;
      const p = ships.get(player.id);
      boostT += ((player.alive && player.flight.boosting ? 1 : 0) - boostT) * (1 - Math.exp(-BOOST_SMOOTH * dt));
      if (player.alive && p) {
        pos.copy(p.mesh.position);
        quat.copy(p.mesh.quaternion);
        updateChaseCamera(camera, rig, pos, quat, dt, boostT, sim.tuning.boostFov);
      }

      backdrop.position.copy(camera.position);
      star.update(time);
      asteroids.update(time);
      effects.syncBolts(sim.projectiles);
      effects.update(dt, gfx.renderer.domElement.height);
      dust.update(camera);
      streaks.update(dt, boostT, player.flight.velocity.length());
      gfx.render();
      return events;
    },
    dispose() {
      for (const id of [...ships.keys()]) removeShip(id);
      asteroids.dispose();
      effects.dispose();
      dust.dispose();
      camera.remove(streaks.object);
      streaks.dispose();
      scene.remove(root);
      root.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
        if (o.material) o.material.dispose();
      });
    },
  };
}
