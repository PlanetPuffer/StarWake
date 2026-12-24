// A redrawn ship as it is flown: the game's own flight (sim/flight.js), chase camera, dust and streaks, its stick held
// by a script that ends where it began, so the film loops.
import * as THREE from 'three';
import { FLIGHT_DEFAULTS, createFlightState, forwardOf, scaledParams, steerTo, stepFlight, speedShare, upOf } from '../../../src/sim/flight.js';
import { SHIPS } from '../../../src/sim/progress.js';
import { createChaseRig, createSpaceDust, createSpeedStreaks, updateChaseCamera } from '../../../src/render/camera.js';
import { easeFlame, flameLength } from '../../../src/render/flames.js';
import { easeState, restState } from './motion.js';

const STEP = 1 / 60, WARM = 2; // the ship flies this long before the film starts
const bump = (t, a, b) => (t <= a || t >= b ? 0 : Math.sin((Math.PI * (t - a)) / (b - a)) ** 2);
const held = (t, a, b) => t >= a && t < b;

/** What the pilot does at `t`: the aim's yaw and pitch (radians), and what is held. The last two seconds are each ship's own (`act`). */
export const FLIGHT = Object.freeze({ seconds: 9, turn: [0.6, 3.4], boost: [3.2, 4.9], brake: [4.9, 6.1], fire: [1.4, 2.9], act: [6.2, 8.4] });
function pilot(t) {
  const { turn: [a, b], boost, brake, fire, act } = FLIGHT, mid = (a + b) / 2;
  return {
    yaw: -0.9 * bump(t, a, b) + 0.35 * bump(t, mid, b + 0.6), pitch: 0.45 * bump(t, a + 0.3, b - 0.4) - 0.28 * bump(t, b - 0.8, b + 0.7),
    boost: held(t, ...boost), brake: held(t, ...brake), fire: held(t, ...fire), act: held(t, ...act),
  };
}

export function createFilm({ canvas, renderer, frame, scene, camera, sky, sun, size, stage, redrawn }) {
  const dust = createSpaceDust(), streaks = createSpeedStreaks(), bolts = new THREE.Group();
  const bolt = new THREE.CapsuleGeometry(0.09, 2.6, 3, 6).rotateX(Math.PI / 2);
  let run = null;

  /** One step of the flight. */
  function step(t) {
    const { ship, s, p, state, made } = run, want = pilot(t);
    run.aim.setFromEuler(new THREE.Euler(want.pitch, want.yaw, 0, 'YXZ'));
    const stick = steerTo(s, forwardOf(run.aim, new THREE.Vector3()), upOf(run.aim, new THREE.Vector3())), before = s.velocity.length();
    stepFlight(s, { ...stick, throttle: s.throttle < 0.8 ? 1 : 0, boost: want.boost, brake: want.brake }, p, STEP);
    const speed = s.velocity.length(), change = (speed - before) / STEP;
    run.flame = easeFlame(run.flame, flameLength(speed, change, p), STEP);
    run.boostT += ((s.boosting ? 1 : 0) - run.boostT) * (1 - Math.exp(-6 * STEP));
    // Its guns: a bolt from each muzzle in turn.
    run.wait -= STEP;
    if (want.fire && run.wait <= 0) {
      run.wait = 0.125;
      run.kicked = t;
      const [x, y, z] = made.guns[0].at, side = (run.shots++ % 2) * 2 - 1, b = new THREE.Mesh(bolt, run.glow);
      b.position.set(x * side, y, z).applyQuaternion(s.quaternion).add(s.position);
      b.quaternion.copy(s.quaternion);
      b.userData.velocity = forwardOf(s.quaternion, new THREE.Vector3()).multiplyScalar(420 + speed);
      b.userData.until = t + 0.9;
      bolts.add(b);
    }
    for (const b of [...bolts.children]) { b.position.addScaledVector(b.userData.velocity, STEP); if (t > b.userData.until) bolts.remove(b); }
    run.spin += (want.fire ? 22 : 0) * STEP;
    const kick = Math.exp(-(t - run.kicked) / 0.05), [a, z] = FLIGHT.act, u = Math.min(1, Math.max(0, (t - a) / (z - a)));
    // Its turrets track, fire in turn and load; a ship without them has none to show.
    const turrets = Array.from({ length: 4 }, (_, k) => {
      const left = k % 2 === 0, swing = bump(u, 0, 1), shot = (n) => { const d = u - 0.35 - 0.3 * n - (left ? 0 : 0.12); return d < 0 ? 0 : Math.exp(-d * 22); };
      return { yaw: (left ? -1 : 1) * 0.95 * swing, pitch: 0.22 * swing, kick: Math.max(shot(0), shot(1)), load: bump(u - (left ? 0 : 0.12), 0.4, 0.62) + bump(u - (left ? 0 : 0.12), 0.7, 0.9) };
    });
    easeState(state, { pitch: stick.pitch, yaw: stick.yaw, roll: stick.roll, speed: speedShare(speed, p), boost: s.boosting ? 1 : 0, brake: want.brake ? 1 : 0, kick, act: want.act ? 1 : 0, spin: run.spin, turrets }, STEP);
    state.time = Math.max(0, t - a);
    ship.position.copy(s.position);
    ship.quaternion.copy(s.quaternion);
    updateChaseCamera(camera, run.rig, s.position, run.aim, STEP, run.boostT, p.boostFov);
    streaks.update(STEP, run.boostT, speed);
  }

  return {
    seconds: FLIGHT.seconds,
    /** Puts ship `id` in flight, its film `w` by `h`; `zoom` narrows the game's view on the ship. */
    start({ id, w, h, zoom = 0.6, sunAt = [-0.55, 0.7, 0.45], ...look }) {
      const p = scaledParams(FLIGHT_DEFAULTS, { boostSpeed: 1, boostRefill: 1, ...SHIPS[id] }), ship = redrawn(id, look), s = createFlightState({ params: p });
      s.throttle = 0.8;
      stage.clear();
      bolts.clear();
      stage.add(ship, bolts, dust.object);
      scene.add(camera);
      camera.add(streaks.object);
      size(w, h, 1);
      sun.position.set(...sunAt).multiplyScalar(1000);
      run = { ship, s, p, w, h, zoom, made: ship.userData.made, state: restState(), aim: new THREE.Quaternion(), rig: createChaseRig(), flame: 1.7, boostT: 0, wait: 0, shots: 0, spin: 0, kicked: -9, t: -WARM, glow: new THREE.MeshBasicMaterial({ color: ship.userData.glow, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false }) };
      run.glow.color.multiplyScalar(2);
      while (run.t < -1e-6) { step(run.t); run.t += STEP; }
    },
    /** The next frame, `rate` a second, as a JPEG's data URL. */
    next(rate) {
      for (let i = 0; i < Math.round(60 / rate); i++) { step(run.t); run.t += STEP; }
      run.ship.userData.pose(run.state, run.flame);
      const { w, h, zoom } = run; // the part of the game's frame round the ship
      camera.setViewOffset(w / zoom, h / zoom, (w / zoom - w) / 2, (h / zoom - h) * 0.74, w, h);
      camera.updateMatrixWorld();
      dust.update(camera);
      sky.object.position.copy(camera.position);
      frame.render(renderer, scene, camera);
      camera.clearViewOffset();
      return canvas.toDataURL('image/jpeg', 0.94);
    },
    stop() { camera.remove(streaks.object); scene.remove(camera); stage.clear(); bolts.clear(); run = null; },
  };
}
