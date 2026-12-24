// The Switchblade as flown, a loop: the game's own flight step, chase camera, sky, light, bloom, bolts and blasts, with the
// wings' rule (rule.js) laid over them. pictures.mjs draws it frame by frame into an mp4.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { planSideShip } from '../../../src/gen/sidekits.js';
import { factionOf, pickPalette } from '../../../src/gen/palettes.js';
import { FLIGHT_DEFAULTS, createFlightState, forwardOf, scaledParams, steerTo, stepFlight, speedShare } from '../../../src/sim/flight.js';
import { createBackdrop } from '../../../src/render/backdrop.js';
import { createChaseRig, createSpaceDust, createSpeedStreaks, shakeCamera, updateChaseCamera } from '../../../src/render/camera.js';
import { createEffects, muzzleColor } from '../../../src/render/effects.js';
import { easeFlame, flameLength } from '../../../src/render/flames.js';
import { createHighFrame } from '../../../src/render/highframe.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { easeState, restState } from '../ship-looks/motion.js';
import { RULE, speedOf, standsOpen } from './rule.js';

const STEP = 1 / 120, WARM = 2;
export const SECONDS = 11;

/** What the hands do, from each second on: the throttle's setting, what is held, and the raider aimed at. */
const HANDS = [
  [-WARM, { throttle: 0.75 }],
  [0.9, { throttle: 0.75, boost: true }],
  [1.9, { throttle: 0.75, boost: true, aim: 0 }],
  [2.2, { throttle: 0.75, boost: true, aim: 0, fire: true }],
  [2.75, { throttle: 0.55, brake: true, aim: 0, fire: true }],
  [4.6, { throttle: 0.55, aim: 1 }],
  [4.85, { throttle: 0.55, aim: 1, fire: true }],
  [6.2, { throttle: 0.75, away: true }],
  [6.45, { throttle: 0.75, boost: true, away: true }],
  [7.6, { throttle: 0.75 }],
  [9.6, { throttle: 0.75, brake: true }],
  [10.1, { throttle: 0.75 }],
];
/** The raiders, from where the ship brakes: where they stand, how they drift, and when they fall. */
const RAIDERS = [
  { role: 'frigate', at: [-20, 15, -130], drift: [7, -1, -14], falls: 4.5 },
  { role: 'strafer', at: [40, 12, -135], drift: [-9, 4, -14], falls: 5.85 },
];
const BRAKES = 2.75;
const LOADOUT = { primary: 'pulse', secondaries: [{ id: 'seeker', charges: 4 }, { id: 'flak', charges: 3 }] };

export function createFilm({ canvas, side, w, h, frameShip }) {
  const random = createRng(3);
  Math.random = () => random.next(); // the same film each time
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, preserveDrawingBuffer: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  const frame = createHighFrame(), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(70, w / h, 0.5, 20000);
  frame.setSize(w, h);
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0, 0);
  const sky = createBackdrop({ colors: [0x1a3a5c, 0x33234f], density: 0.62 }, 11);
  sky.bake(renderer);
  const sun = new THREE.DirectionalLight(0xfff1dd, 2.6);
  scene.add(sky.object, sun, sun.target, new THREE.AmbientLight(0x2a3550, 0.9), new THREE.HemisphereLight(0x3a4a70, 0x120c08, 0.6), camera);
  const dust = createSpaceDust(), streaks = createSpeedStreaks(), effects = createEffects(scene);
  scene.add(dust.object);
  camera.add(streaks.object);
  const ship = window.shipLooks.redrawn('switchblade', { side, loadout: LOADOUT }), { muzzle } = ship.userData.made;
  scene.add(ship);

  const flight = createFlightState({ params: FLIGHT_DEFAULTS }), params = {}, rig = createChaseRig(), state = restState(), wings = { open: true, t: 1 };
  const top = FLIGHT_DEFAULTS.maxSpeed * RULE.ship.speed;
  flight.throttle = HANDS[0][1].throttle;
  flight.velocity.set(0, 0, -(8 + 0.45 * (top * RULE.opened.speed - 8)));
  let hits = 0, time = -WARM, flame = 1.2, boostT = 0, shake = 0, cool = 0, shot = 0, kicked = -9;
  const raiders = RAIDERS.map((r, i) => {
    const plan = planSideShip(createRng(21 + i), r.role, side === 'hegemony' ? 'compact' : 'hegemony'), mesh = buildShipMesh(plan, pickPalette(createRng(8 + i), factionOf(r.role), r.role));
    mesh.visible = false;
    scene.add(mesh);
    return { ...r, plan, mesh, vel: new THREE.Vector3(...r.drift), wait: 0.3 + 0.2 * i, up: false, down: false };
  });
  const bolts = [], projectiles = { max: 128, forEachActive: (f) => bolts.forEach(f) };
  const v = new THREE.Vector3(), d = new THREE.Vector3(), want = new THREE.Vector3(), aim = new THREE.Vector3(0, 0, -1), up = new THREE.Vector3(0, 1, 0), aimQ = new THREE.Quaternion(), m = new THREE.Matrix4(), O = new THREE.Vector3();
  const loose = (from, dir, speed, owner, weight, life) => bolts.push({ pos: from.clone(), prev: from.clone(), vel: dir.clone().multiplyScalar(speed), owner, kind: 'bolt', taper: true, damage: weight, full: 1, life });

  function step(dt) {
    const hand = HANDS.findLast(([from]) => time >= from)[1], foe = raiders[hand.aim];
    if (foe?.up) want.copy(foe.mesh.position).addScaledVector(foe.vel, foe.mesh.position.distanceTo(flight.position) / 420).sub(flight.position).normalize();
    else if (hand.away) want.set(0.75, 0.32, -1).normalize();
    else want.set(0, 0, -1);
    aim.lerp(want, 1 - Math.exp(-(hand.aim === undefined ? 1.9 : 4.5) * dt)).normalize();
    const lean = hand.away ? 1.25 : 0;
    up.lerp(v.set(Math.sin(lean), Math.cos(lean), 0), 1 - Math.exp(-3.4 * dt)).normalize();
    aimQ.setFromRotationMatrix(m.lookAt(O, aim, up));

    const was = flight.velocity.length(), t = wings.t;
    wings.open = standsOpen(wings.open, { boosting: flight.boosting, braking: !!hand.brake, throttle: flight.throttle, speed: was, top, most: params.maxSpeed });
    wings.t = Math.min(1, Math.max(0, t + (wings.open ? dt / RULE.toOpen : -dt / RULE.toFold)));
    if (wings.t !== t && wings.t % 1 === 0) shake = 1; // they lock
    scaledParams(FLIGHT_DEFAULTS, { ...RULE.ship, speed: RULE.ship.speed * speedOf(wings.t), boostSpeed: 1, boostRefill: 1 }, params);
    Object.assign(flight, { throttle: hand.throttle, boost: 100 });
    const stick = steerTo(flight, aim, up);
    stepFlight(flight, { ...stick, throttle: 0, boost: !!hand.boost, brake: !!hand.brake }, params, dt);
    const speed = flight.velocity.length();
    flame = easeFlame(flame, flameLength(speed, (speed - was) / dt, params), dt);
    boostT += ((flight.boosting ? 1 : 0) - boostT) * (1 - Math.exp(-6 * dt));
    shake = Math.max(0, shake - dt / 0.16);
    ship.position.copy(flight.position);
    ship.quaternion.copy(flight.quaternion);
    easeState(state, { ...stick, speed: speedShare(speed, params), boost: flight.boosting ? 1 : 0, brake: hand.brake ? 1 : 0, kick: Math.exp(-(time - kicked) / 0.05) }, dt);
    state.act = wings.t;

    raiders.forEach((r, i) => {
      if (r.down) return;
      if (!r.up) {
        if (time < 1.75) return;
        r.up = r.mesh.visible = true;
        r.mesh.position.set(...r.at).add(flight.position).addScaledVector(v.set(0, 0, -1), 170 * (BRAKES - time) + 112); // where it will be as you brake
      }
      r.mesh.position.addScaledVector(r.vel, dt);
      r.mesh.lookAt(v.copy(r.mesh.position).multiplyScalar(2).sub(flight.position)); // its nose on you…
      r.mesh.rotateY(i ? -0.7 : 0.9); // …or near it
      r.mesh.userData.setEngines(1.4, 1.4);
      if ((r.wait -= dt) <= 0 && time > 2.2) {
        r.wait = 0.45;
        v.copy(flight.position).addScaledVector(flight.velocity, r.mesh.position.distanceTo(flight.position) / 240).sub(r.mesh.position);
        v.x += (random.next() < 0.5 ? -1 : 1) * random.range(13, 22); // wide of the ship either side, so none crosses the camera
        v.y += 9 * (random.next() - 0.15);
        loose(r.mesh.position, v.normalize(), 240, 'enemy', 1, 1.4);
      }
      if (time >= r.falls) { r.down = true; r.mesh.visible = false; effects.explosion(r.mesh.position, 0.6); }
    });
    cool -= dt;
    if (hand.fire && cool <= 0) {
      const heavy = 0.55 + 1.05 * wings.t, s = shot++ % 2 ? 1 : -1;
      cool = 1 / 7;
      kicked = time;
      v.set(...muzzle(wings.t));
      v.x *= s;
      effects.muzzle(ship, v, muzzleColor('player', 'pulse'));
      v.applyQuaternion(ship.quaternion).add(ship.position);
      if (foe?.up && !foe.down) d.copy(foe.mesh.position).addScaledVector(foe.vel, foe.mesh.position.distanceTo(v) / 420).sub(v).normalize();
      else forwardOf(flight.quaternion, d);
      loose(v, d, 420, 'player', heavy, 1);
    }
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.prev.copy(b.pos);
      b.pos.addScaledVector(b.vel, dt);
      b.life -= dt;
      const hit = b.owner === 'player' && raiders.find((r) => r.up && !r.down && r.mesh.position.distanceTo(b.pos) < r.plan.radius);
      if (hit) effects.sparks(b.pos, b.owner === 'player' && hits++ % 3 > 0);
      if (hit || b.life <= 0) bolts.splice(i, 1);
    }
    updateChaseCamera(camera, rig, flight.position, aimQ, dt, boostT, FLIGHT_DEFAULTS.boostFov);
    camera.updateMatrixWorld();
    streaks.update(dt, boostT, speed);
    effects.syncBolts(projectiles);
    effects.update(dt, h / frameShip, camera);
    time += dt;
  }
  while (time < -1e-6) step(STEP);

  return {
    seconds: SECONDS,
    /** The next frame, `rate` a second, as a JPEG's data URL. */
    next(rate) {
      for (let i = 0; i < Math.round(1 / rate / STEP); i++) step(STEP);
      shakeCamera(camera, 0.6 * shake, time);
      ship.userData.pose(state, flame);
      camera.setViewOffset(w / frameShip, h / frameShip, (w / frameShip - w) / 2, (h / frameShip - h) * 0.62, w, h); // the part of the game's frame round the ship
      camera.updateMatrixWorld();
      sun.position.copy(ship.position).add(v.set(-550, 700, 450));
      sun.target.position.copy(ship.position);
      sky.object.position.copy(camera.position);
      dust.update(camera);
      frame.render(renderer, scene, camera);
      camera.clearViewOffset();
      return canvas.toDataURL('image/jpeg', 0.94);
    },
    /** What it is doing now, to check the film by. */
    get now() { return { time, speed: flight.velocity.length() / top, open: wings.t }; },
  };
}
