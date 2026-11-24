// Mirrors the sim into the Three.js scene. Call beforeStep() before every sim
// step so ships can be interpolated between steps; frame() drains the sim's
// events, turns them into visuals and returns them for HUD and audio.
import * as THREE from 'three';
import { createBackdrop } from './backdrop.js';
import { createPlanet, createStar } from './bodies.js';
import { createAsteroids } from './asteroids.js';
import { createSatellites } from './satellites.js';
import { createFins } from './needlefins.js';
import { createWrecks } from './wrecks.js';
import { createClouds } from './nebula.js';
import { buildShipMesh, cloakOpacity, mawLit, rimSwatches, sacSwell, shellOpen, veilOpacity } from './ships.js';
import { createDroneView } from './drone.js';
import { createFlaresView } from './flares.js';
import { createBreachMarks } from './breachmarks.js';
import { breachFactor } from '../sim/breach.js';
import { FORT_TELL, RELAY_FLASH, SALVO_TELL, TENDER_TELL } from '../sim/ai.js';
import { phaseOf } from '../sim/boss.js';
import { STRUCTURES } from '../gen/sites.js';
import { createEffects, muzzleColor } from './effects.js';
import { createOrdnanceView } from './ordnance.js';
import { createLines, raiderLines } from './lines.js';
import { createGate } from './gate.js';
import { createPickups } from './pickups.js';
import { createChaseRig, updateChaseCamera, createSpaceDust, createSpeedStreaks, shakeCamera } from './camera.js';
import { createSurfaceWorld } from './surface.js';
import { createSites } from './sites.js';
import { createLandmark } from './landmarks.js';
import { createDomes } from './domes.js';
import { createHazards } from './hazards.js';
import { createWarpTunnel } from './warptunnel.js';

const BOOST_SMOOTH = 6;
const STUN_SPARKS = 8; // per second, on a ship an EMP left drifting
const REPAIR_SPARKS = 10; // per second, on an ace while its repair runs
const NOVA_TELL = 0.25; // a nova ace's rim flickers while its shield is under this share (its burst comes as it breaks)
const JELLY_TELL = 1;  // a jelly's lights swell over its last second before a pulse

const HIVE_TELL = 1;   // a hive's pores swell over the last second before it sends a spore
const DISH_TURN = 0.8; // a radar dish turns this fast (radians a second)
const LID_OPEN = 0.7;  // a barbshell's upper valve swings this far open (radians)

/**
 * How each creature and lit ground target moves and glows, per frame: `t` is the time, offset per ship so they do
 * not beat together.
 */
const LOOKS = {
  jelly(ship, mesh, t) {
    const beat = Math.sin(t * 2.6);
    mesh.scale.set(1 + 0.07 * beat, 1 + 0.07 * beat, 1 - 0.09 * beat);
    mesh.userData.setGlow(Math.max(0, 1 - ship.ai.timer / JELLY_TELL) + 0.15 * (1 + beat));
  },
  leech(ship, mesh, t) {
    mesh.userData.setGlow(ship.ai.mode === 'latched' ? 0.5 + 0.5 * Math.sin(t * 14) : 0.2 + 0.1 * Math.sin(t * 4));
  },
  spore(ship, mesh, t) {
    mesh.userData.setGlow(0.3 + 0.3 * Math.sin(t * 9));
  },
  leviathan(ship, mesh, t) {
    mesh.userData.setGlow(ship.ai.mode === 'charge' ? 0.7 + 0.3 * Math.sin(t * 16) : 0.3 + 0.1 * Math.sin(t * 2));
  },
  coil(ship, mesh, t) {
    mesh.userData.setGlow(0.08 + 0.06 * Math.sin(t * 2 - ship.mount.dist * 0.05)); // a slow wave of light down the body
  },
  node(ship, mesh, t) {
    mesh.userData.setGlow(0.6 + 0.4 * Math.sin(t * 3));
  },
  ringfort(ship, mesh, t) { // its belt hums, flaring over the last FORT_TELL before each pulse and (in the phase that sows) each shell
    const { timer, pulse } = ship.ai, sows = Number.isFinite(phaseOf(ship).sow);
    mesh.userData.setGlow(pulse < FORT_TELL || (sows && timer < FORT_TELL) ? 0.8 + 0.2 * Math.sin(t * 20) : 0.3 + 0.1 * Math.sin(t * 1.5));
  },
  ring(ship, mesh, t) {
    mesh.userData.setGlow(0.45 + 0.1 * Math.sin(t * 2)); // the lit three quarters' strips; its gap stays dark
  },
  pylon(ship, mesh, t) {
    mesh.userData.setGlow(0.6 + 0.3 * Math.sin(t * 7)); // its emitter, flickering with its beam to the core
  },
  ovarch(ship, mesh, t) { // its sac swells and glows before each birth; its maw and eyes flare before each spray
    mesh.userData.setSwell(sacSwell(ship));
    mesh.userData.setGlow(mawLit(ship) ? 0.8 + 0.2 * Math.sin(t * 22) : 0.2 + 0.1 * Math.sin(t * 1.8));
  },
  gland(ship, mesh, t) {
    mesh.userData.setGlow(0.5 + 0.3 * Math.sin(t * 4)); // a bared gland throbs
  },
  mimic(ship, mesh, t) {
    if (ship.hidden) mesh.userData.setGlow(0, 0); // dark seams: a rock like any other
    else mesh.userData.setGlow(ship.ai.mode === 'lunge' ? 0.25 + 0.1 * Math.sin(t * 20) : 0.04 + 0.03 * Math.sin(t * 3), 0.12); // its core is big: a dim glow through the seams
  },
  veilwing(ship, mesh, t) {
    mesh.userData.setCloak(veilOpacity(ship, t)); // veiled, a shimmer and its rim
    const { mode } = ship.ai;
    mesh.userData.setGlow(mode === 'tell' ? 0.8 + 0.2 * Math.sin(t * 24) : mode === 'rake' ? 0.6 : 0.12); // its markings flare before a rake
  },
  barbshell(ship, mesh, t) {
    const open = shellOpen(ship);
    mesh.userData.setLid(open * LID_OPEN); // its upper valve swings up on its hinge…
    mesh.userData.setGlow(ship.ai.mode === 'tell' ? 0.8 + 0.2 * Math.sin(t * 20) : 0.35 * open, 0.1); // …glowing within as it opens
  },
  generator(ship, mesh, t) {
    mesh.userData.setGlow(0.15 + 0.15 * Math.sin(t * 2.2)); // the core's slow pulse
  },
  hive(ship, mesh, t) {
    mesh.userData.setGlow(0.08 + 0.06 * Math.sin(t * 1.4) + 0.5 * Math.max(0, 1 - ship.ai.timer / HIVE_TELL)); // breathing, swelling before a spore
  },
  battery(ship, mesh) {
    mesh.userData.setGlow(0.08 + 0.92 * Math.max(0, 1 - ship.ai.timer / SALVO_TELL)); // its rails light before a salvo
  },
  mortar(ship, mesh) {
    mesh.userData.setGlow(0.12 + 0.88 * Math.min(1, ship.ai.flash * 4)); // its mouth flashes as a mine leaves it
  },
  beamtower(ship, mesh) {
    const { mode, charge } = ship.ai;
    mesh.userData.setGlow(mode === 'fire' ? 1 : mode === 'aim' ? 0.25 + 0.75 * charge : 0.1); // its lens gathers as it aims
  },
  pointdef(ship, mesh) {
    const { track, timer } = ship.ai;
    if (track) { // the turret turns to the shot it means to bring down (the pose is set afresh each frame)
      _local.copy(track).applyQuaternion(_inverse.copy(ship.flight.quaternion).invert());
      mesh.rotateY(Math.atan2(-_local.x, -_local.z));
    }
    mesh.userData.setGlow(timer > 0 ? 0.9 : track ? 0.45 : 0.15); // its eye wakes as it turns and flares as it fires
  },
  radar(ship, mesh, t) {
    mesh.userData.setTurn(t * DISH_TURN); // the dish turns on its mast; the plinth stands
    mesh.userData.setGlow(0.2 + 0.1 * Math.sin(t * 3));
  },
  relay(ship, mesh, t) {
    mesh.userData.setTurn(t * DISH_TURN); // the dish turns; its emitters flash each time it calls
    mesh.userData.setGlow(0.25 + 0.75 * Math.min(1, ship.ai.flash / RELAY_FLASH));
  },
  tender(ship, mesh) {
    mesh.userData.setGlow(ship.ai.timer < TENDER_TELL ? 0.95 : 0.15); // its rack light, lit before each mine leaves
  },
};
const SHOCK_REACH = 3; // a blown-up ship's shockwave ring, in ship radii
const MAX_LINES = 16;  // aim lines and tethers: more than eight enemies can draw

const _local = new THREE.Vector3();
const _inverse = new THREE.Quaternion();

/** World point `p` in the frame of a ship's flight state (where the sim had it when the event happened). */
function toLocal(flight, p) {
  return _local.copy(p).sub(flight.position).applyQuaternion(_inverse.copy(flight.quaternion).invert());
}

/**
 * Space round the sector under `root`: the starfield, the nebula's fog and clouds, the planets and star and their
 * light, the rocks, the hulks and the dust. `update(time, camera)` each frame; `dispose()` frees them.
 */
function createSpaceWorld(sim, root, scene) {
  const backdrop = createBackdrop(sim.plan.nebula, sim.seed);
  root.add(backdrop);
  const { fog } = sim.plan;
  scene.fog = fog ? new THREE.FogExp2(fog.color, fog.density) : null;
  const clouds = createClouds(sim.plan.clouds, sim.plan.nebula.colors);
  root.add(clouds.object);
  for (const planet of sim.plan.planets) root.add(createPlanet(planet, sim.plan.star.pos));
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
  const wrecks = createWrecks(sim.plan.wrecks);
  root.add(wrecks.object);
  const dust = createSpaceDust();
  root.add(dust.object);
  return {
    update(time, camera) {
      backdrop.position.copy(camera.position);
      star.update(time);
      asteroids.update(time);
      satellites.update(time);
      clouds.update(time);
      dust.update(camera);
    },
    dispose() {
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

  const world = sim.terrain ? createSurfaceWorld(sim, root, scene) : createSpaceWorld(sim, root, scene);
  const sites = sim.terrain ? createSites(sim, root) : null;
  const landmark = sim.landmark ? createLandmark(sim, root) : null;
  const domes = sim.domes.length ? createDomes(sim, root) : null;
  const hazards = sim.hazards ? createHazards(sim, root, scene) : null;
  const effects = createEffects(root);
  const ordnance = createOrdnanceView(root, effects, sim.ordnance.max);
  const drone = createDroneView(root);
  const flares = createFlaresView(root, effects, sim.flares.max);
  const marks = createBreachMarks(root);
  // The breached targets this frame, for the marks: entries kept and reused so a frame allocates nothing.
  const marked = [];
  const markOf = (i) => marked[i] ?? (marked[i] = { pos: new THREE.Vector3(), radius: 0, breach: null });
  const gate = createGate();
  root.add(gate.object);
  const pickups = createPickups(sim.pickups.length);
  root.add(pickups.object);
  const streaks = createSpeedStreaks();
  camera.add(streaks.object);
  const tunnel = createWarpTunnel();
  camera.add(tunnel.object);
  let warping = false;

  /**
   * A kitted elite's or ace's tell (strobes, the pulsing rim; a flicker as a nova ace's shield nears breaking), and
   * its module at work: its guns glowing hot under overdrive (back as built once it ends), green sparks under repair.
   */
  function eliteLook(entry, t, dt) {
    const { ship, mesh } = entry, kit = ship.kit, sup = kit.module, d = ship.dmg;
    mesh.userData.setElite(t, kit.novaArmed && d.shield > 0 && d.shield < NOVA_TELL * d.shieldMax);
    const hot = sup?.id === 'overdrive' && sup.active > 0;
    if (hot) mesh.userData.setGlow(1 + 0.4 * Math.sin(t * 12));
    else if (entry.hot) mesh.userData.setGlow(0);
    entry.hot = hot;
    if (sup?.id === 'repair' && sup.active > 0 && Math.random() < REPAIR_SPARKS * dt) effects.repairSparks(mesh.position);
  }

  const ships = new Map();
  const fins = createFins(); // a needlefin's entry holds only its pose; the fins draw together
  root.add(fins.object);
  const FIN_LOOKS = { setEngines() {}, setGlow() {}, dispose() {} };
  function addShip(ship) {
    if (ship.role === 'needlefin') {
      const pose = new THREE.Object3D();
      Object.assign(pose.userData, FIN_LOOKS);
      ships.set(ship.id, { ship, mesh: pose, prevPos: ship.flight.position.clone(), prevQuat: ship.flight.quaternion.clone() });
      return;
    }
    const mesh = buildShipMesh(ship.plan, ship.palette, { elite: Boolean(ship.kit) }); // a kitted elite or ace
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
  // Every enemy arrives through its `spawn` event, those placed as the sim is built (ground targets, a hostile
  // satellite, an orbit's boss) included: the first frame drains them.

  const rig = createChaseRig();
  let boostT = 0;
  let time = 0;

  function handle(ev) {
    switch (ev.type) {
      case 'spawn': addShip(ev.ship); break;
      case 'despawn': removeShip(ev.id); break;
      case 'structureDown': sites.remove(ev.id); break;
      case 'shot': {
        const entry = ev.drone ? null : ships.get(ev.id);
        const color = muzzleColor(ev.owner, ev.weapon);
        if (entry) effects.muzzle(entry.mesh, toLocal(entry.ship.flight, ev.pos), color);
        else effects.muzzle(null, ev.pos, color);
        break;
      }
      case 'explode':
        effects.explosion(ev.pos, Math.max(1, ev.size * 0.6));
        ordnance.shockwave(ev.pos, ev.size * SHOCK_REACH);
        break;
      case 'hit': {
        const entry = ev.targetId === null ? null : ships.get(ev.targetId);
        if (ev.targetId === null) effects.rockHit(ev.pos, ev.effect);
        else if (ev.shield && entry) {
          effects.shieldFlash(entry.mesh, entry.ship.radius, toLocal(entry.ship.flight, ev.pos));
          effects.sparks(ev.pos, true, ev.effect);
        } else effects.hullHit(ev.pos, ev.effect);
        break;
      }
      case 'asteroidBreak':
        if (ev.satellite) effects.sparks(ev.pos, false, 'strong'); // a derelict cracks open
        effects.debris(ev.pos, ev.satellite ? ev.radius * 0.5 : ev.radius);
        break;
      case 'ordnanceHit': effects.explosion(ev.pos, 0.8); break;
      case 'breach': effects.breachHit(ev.pos); break;
      case 'flareOut': if (ev.soaked) effects.explosion(ev.pos, 0.3); break;
      case 'missile': case 'flakFire': effects.sparks(ev.pos, false); break;
      case 'beam': ordnance.beam(ev.from, ev.to, ev.owner); break;
      case 'intercept': ordnance.beam(ev.from, ev.to, 'enemy'); effects.sparks(ev.to, false); break;
      case 'burst': ordnance.burst(ev.pos, ev.radius); break;
      case 'mineArm': case 'scramble': case 'clutch': effects.sparks(ev.pos, false); break;
      case 'birth': effects.debris(ev.pos, 8); ordnance.shockwave(ev.pos, 16); break; // the sac bursts
      case 'acid': effects.acid(ev.pos, ev.dir, ev.reach, ev.cone); break;
      case 'emp': ordnance.emp(ev.pos, ev.radius); break;
      case 'glint': effects.sparks(ev.pos, true); break; // a rail elite's slug comes next
      case 'empWind': ordnance.jellyRing(ev.pos, ev.radius, ev.radius / ev.wind); break; // an elite's EMP, filling its reach
      case 'domeHit': domes?.hit(ev); break;
      case 'domeDown': domes?.down(ev); break;
      case 'shockRing': ordnance.jellyRing(ev.pos, ev.max, ev.speed); break;
      case 'gateOpen': gate.show(sim.gate); break;
      case 'pickup': {
        const p = ships.get(sim.player.id);
        if (p) effects.sparks(p.mesh.position, ev.kind === 'hull');
        break;
      }
      default: break;
    }
  }

  const lines = createLines(root, MAX_LINES);
  /** Where a ship is drawn this frame (interpolated), falling back to its sim state before its mesh exists. */
  const poseOf = (ship) => ships.get(ship.id)?.mesh ?? ship.flight;

  // Compile every material now, hidden effects and enemy hulls included, so the first enemy, shot, hit, missile or
  // blast of the sector compiles no shader mid-fight (a compile can stall a frame for a long while on some systems).
  const swatches = rimSwatches();
  root.add(swatches.object);
  gfx.compile();

  function warpFrame(dt, aimQuaternion) {
    const { player, playerParams } = sim;
    const { mesh } = ships.get(player.id);
    mesh.position.copy(player.flight.position);
    mesh.quaternion.copy(player.flight.quaternion);
    mesh.userData.setEngines(1, 1);
    updateChaseCamera(camera, rig, mesh.position, aimQuaternion, dt, 1, sim.tuning.boostFov);
    streaks.update(dt, 1, playerParams.boostSpeed);
    tunnel.update(time);
    gfx.render();
    return [];
  }

  return {
    effects,
    poseOf,
    beforeStep() {
      for (const entry of ships.values()) {
        entry.prevPos.copy(entry.ship.flight.position);
        entry.prevQuat.copy(entry.ship.flight.quaternion);
      }
    },
    /**
     * Into the warp tunnel, for good (the next sector builds a new view): the sector is hidden but for the player's
     * ship and the lights, and the tunnel shows round the camera.
     */
    setWarp() {
      warping = true;
      const p = ships.get(sim.player.id);
      for (const child of root.children) child.visible = child === p.mesh || child.isLight === true;
      p.mesh.visible = true;
      tunnel.object.visible = true;
    },
    /**
     * `aimQuaternion` is the player's aim frame: the camera looks along it, shaken by `shake` (0 to 1). In the warp the
     * sim stands still and reads no events: the ship flies flat out down the tunnel, the camera at full boost behind it.
     */
    frame(dt, alpha, aimQuaternion, shake = 0) {
      time += dt;
      if (warping) return warpFrame(dt, aimQuaternion);
      const events = sim.drainEvents();
      for (const ev of events) handle(ev);
      sites?.sync();

      for (const entry of ships.values()) {
        const { ship, mesh } = entry;
        mesh.visible = ship.alive;
        if (!ship.alive) continue;
        mesh.position.lerpVectors(entry.prevPos, ship.flight.position, alpha);
        mesh.quaternion.slerpQuaternions(entry.prevQuat, ship.flight.quaternion, alpha);
        mesh.userData.setEngines(ship.flight.throttle, ship.flight.boosting ? 1 : 0);
        if (ship.role === 'rammer') mesh.userData.setGlow(ship.ai.charge * (0.6 + 0.4 * Math.sin(time * (8 + ship.ai.charge * 20))));
        else if (LOOKS[ship.role]) LOOKS[ship.role](ship, mesh, time + ship.id);
        if (ship.stun > 0 && Math.random() < STUN_SPARKS * dt) effects.sparks(mesh.position, true);
        if (ship.kit) eliteLook(entry, time + ship.id * 0.618, dt); // out of step with one another
      }
      fins.update(ships.values());

      const player = sim.player;
      const p = ships.get(player.id);
      boostT += ((player.alive && player.flight.boosting ? 1 : 0) - boostT) * (1 - Math.exp(-BOOST_SMOOTH * dt));
      if (p) {
        p.mesh.userData.setCloak(player.cloaked ? cloakOpacity(time) : 1);
        p.mesh.userData.setDocked(!sim.drone.active); // the drone leaves its cradle while it flies
        p.mesh.userData.setHeat(player.modules.some((m) => m.id === 'overdrive' && m.active > 0) ? 1 : 0);
        // An overcharge cell: the guns and lights glow and pulse while it runs, then go back as built.
        const charged = player.overcharge > 0;
        if (charged) p.mesh.userData.setGlow(0.35 + 0.2 * Math.sin(time * 10), 1);
        else if (p.charged) p.mesh.userData.setGlow(0, 1);
        p.charged = charged;
      }
      drone.update(sim.drone, alpha, time);
      flares.sync(sim.flares, dt, time);
      let n = 0;
      for (const e of sim.enemies) {
        if (!e.alive || breachFactor(e.breach) === 1) continue;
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
      marks.sync(marked, time, camera);
      if (player.alive && p) {
        updateChaseCamera(camera, rig, p.mesh.position, aimQuaternion, dt, boostT, sim.tuning.boostFov);
        shakeCamera(camera, shake, time);
      }

      world.update(time, camera, gfx.quality);
      lines.begin();
      raiderLines(lines, sim, poseOf, time);
      lines.end();
      effects.syncBolts(sim.projectiles);
      ordnance.sync(sim.ordnance, time);
      gate.update(time);
      domes?.update(dt, time);
      hazards?.update(dt, time, camera);
      pickups.sync(sim.pickups, time);
      ordnance.update(dt, camera);
      effects.update(dt, gfx.renderer.domElement.height, camera);
      streaks.update(dt, boostT, player.flight.velocity.length());
      gfx.render();
      return events;
    },
    dispose() {
      for (const id of [...ships.keys()]) removeShip(id);
      fins.dispose();
      world.dispose();
      sites?.dispose();
      landmark?.dispose();
      domes?.dispose();
      hazards?.dispose();
      ordnance.dispose();
      lines.dispose();
      drone.dispose();
      flares.dispose();
      marks.dispose();
      effects.dispose();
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
