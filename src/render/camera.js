// Chase camera, plus the two things that make speed readable in empty space:
// drifting dust around the camera and speed streaks while boosting. The dust's machinery (motes scattered once in a
// box and wrapped round the camera by the vertex shader) is shared with a surface's weather (see weather.js).
import * as THREE from 'three';
import { forwardOf, upOf } from '../sim/flight.js';
import { hullGap, shipHit } from '../sim/boss.js';

/** Where the chase camera sits, from the ship it follows, in the ship's axes. */
export const CHASE = Object.freeze([0, 3.2, 11]);
/** …and behind a ship with a seat of its own: a fifth further back and higher for the Starwake, which is that much broader. */
const SEATS = Object.freeze({ starwake: new THREE.Vector3(...CHASE).multiplyScalar(1.2) });
const SEAT = new THREE.Vector3(...CHASE);
const LOOK_AHEAD = 40;
export const BASE_FOV = 70;
const FOLLOW_RATE = 14; // light smoothing on the aim, so mouse turns feel immediate but not jittery

/** rad: about the most a full shake turns the camera on each axis. */
export const SHAKE_ANGLE = 0.012;

const _v = new THREE.Vector3();
const _e = new THREE.Euler();
const _sq = new THREE.Quaternion();
const _t = new THREE.Vector3();
const _o = new THREE.Vector3();

export function createChaseRig() {
  return { quaternion: new THREE.Quaternion(), ready: false };
}

/**
 * Place the camera behind the ship, looking along the player's aim. The ship lags the aim, so it is drawn
 * swinging toward the screen centre while it turns. `ship`: which ship it is (its id), for one with a seat of its own.
 */
export function updateChaseCamera(camera, rig, position, aimQuaternion, dt, boostT, boostFov, ship = null) {
  if (!rig.ready) {
    rig.quaternion.copy(aimQuaternion);
    rig.ready = true;
  } else {
    rig.quaternion.slerp(aimQuaternion, 1 - Math.exp(-FOLLOW_RATE * dt));
  }
  camera.position.copy(SEATS[ship] ?? SEAT).applyQuaternion(rig.quaternion).add(position);
  camera.up.copy(upOf(rig.quaternion, _v));
  _t.copy(position).addScaledVector(forwardOf(rig.quaternion, _v), LOOK_AHEAD);
  camera.lookAt(_t);
  const fov = BASE_FOV + boostFov * boostT;
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

const NEAREST = 0.4; // of its way behind you, the nearest the camera comes in for what stands there

/** How much of the way from the ship at `position` back to the placed camera nothing stands in (`clear`, see sim/basesolids.js): 1, all of it. */
export function openBehind(camera, position, clear) {
  for (let k = 0.2; k < 1.05; k += 0.1) {
    _t.lerpVectors(position, camera.position, k);
    if (!clear(_t.x, _t.y, _t.z)) return Math.max(NEAREST, k - 0.1);
  }
  return 1;
}

/** Draw the placed camera in toward the ship at `position` as far as something stands between them (`clear`, as above), at once, and let it back out slowly. */
export function drawIn(camera, rig, position, clear, dt) {
  rig.arm = Math.min(openBehind(camera, position, clear), 1 - (1 - (rig.arm ?? 1)) * Math.exp(-EASE_OUT * dt));
  camera.position.lerpVectors(position, camera.position, rig.arm);
}

/** The camera keeps this far off a wall, goes back out at this rate, and this near the ship it is inside it. */
const OFF_WALL = 2.5, EASE_OUT = 2.5, IN_SHIP = 4.5;

/**
 * Keep the placed camera out of the walls of `hull` (a solid one the ship can fly in: the dead ship), drawn in toward the ship at `position` as
 * far as it must be, at once, and let back out slowly. Returns whether it stands clear of the ship itself: if not, the ship is best not drawn.
 */
export function keepOutOfWalls(camera, rig, position, hull, dt) {
  const pad = Math.max(0, Math.min(OFF_WALL, hullGap(hull, position) - 0.3)), free = shipHit(hull, position, camera.position, pad, 1) ?? 1;
  rig.arm = Math.min(free, 1 - (1 - (rig.arm ?? 1)) * Math.exp(-EASE_OUT * dt));
  camera.position.lerpVectors(position, camera.position, rig.arm);
  return camera.position.distanceTo(position) > IN_SHIP;
}

/**
 * A fleet battle's opening shot (the fleet battles design, §2): the camera outside your capital (at `position`, turned
 * `quaternion`, `length` long) as it drops out of warp, off its far flank from the rival's (at `foe`), a little above
 * and ahead of its middle, looking across it toward the rival, so the rival is framed far off beyond it.
 */
export function openingShot(camera, position, quaternion, length, foe) {
  const away = _v.copy(foe).sub(position).normalize();
  const up = upOf(quaternion, _t);
  camera.position.copy(position).addScaledVector(away, -0.9 * length).addScaledVector(up, 0.25 * length)
    .addScaledVector(forwardOf(quaternion, _o), 0.4 * length);
  camera.up.copy(up);
  camera.lookAt(_o.copy(position).addScaledVector(away, 0.25 * length));
  if (camera.fov !== BASE_FOV) {
    camera.fov = BASE_FOV;
    camera.updateProjectionMatrix();
  }
}

/** Shake the placed camera by `amount` (0 to 1) at `time`: a jitter of small turns about its own axes. */
export function shakeCamera(camera, amount, time) {
  if (amount <= 0) return;
  const a = SHAKE_ANGLE * amount;
  _e.set(a * Math.sin(time * 37.1) * Math.sin(time * 5.3 + 1), a * Math.sin(time * 41.7 + 2), 0.6 * a * Math.sin(time * 29.3 + 4));
  camera.quaternion.multiply(_sq.setFromEuler(_e));
}

/** `count` motes scattered by `random` (a function giving [0, 1)) through a cube `box` a side round the origin. */
export function scatterBox(count, box, random) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  for (let i = 0; i < pos.length; i++) pos[i] = (random() - 0.5) * box;
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return geo;
}

/**
 * GLSL: `p` moved by whole boxes to the copy nearest `cam`, so a box of scattered motes always fills the air round
 * the camera and a frame need only hand over the camera's position.
 */
export const AROUND_CAMERA = /* glsl */ `
  vec3 aroundCamera(vec3 p, vec3 cam, float box) {
    return mod(p - cam + box * 0.5, box) - box * 0.5 + cam;
  }`;

const DUST_COUNT = 900;
const DUST_BOX = 220;

export function createSpaceDust() {
  const geo = scatterBox(DUST_COUNT, DUST_BOX, Math.random);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uCam: { value: new THREE.Vector3() }, uBox: { value: DUST_BOX } },
    vertexShader: /* glsl */ `
      uniform vec3 uCam;
      uniform float uBox;
      varying float vFade;
      ${AROUND_CAMERA}
      void main() {
        vec3 p = aroundCamera(position, uCam, uBox);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float d = length(p - uCam);
        vFade = smoothstep(uBox * 0.5, uBox * 0.15, d) * smoothstep(2.0, 8.0, d);
        gl_PointSize = 2.0;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vFade;
      void main() { gl_FragColor = vec4(vec3(0.7, 0.8, 0.95) * vFade * 0.8, 1.0); }`,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;
  return {
    object: points,
    update(camera) { material.uniforms.uCam.value.copy(camera.position); },
    dispose() { geo.dispose(); material.dispose(); },
  };
}

const STREAKS = 140;

export function createSpeedStreaks() {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(STREAKS * 6);
  const seeds = Array.from({ length: STREAKS }, () => ({
    a: Math.random() * Math.PI * 2, r: 4 + Math.random() * 14, z: -Math.random() * 120, len: 6 + Math.random() * 10,
  }));
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.LineBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const lines = new THREE.LineSegments(geo, material);
  lines.frustumCulled = false;
  return {
    object: lines, // parent this to the camera
    update(dt, boostT, speed) {
      material.opacity = boostT * 0.55;
      lines.visible = boostT > 0.01;
      if (!lines.visible) return;
      for (let i = 0; i < STREAKS; i++) {
        const s = seeds[i];
        s.z += speed * 1.6 * dt;
        if (s.z > 5) s.z -= 125;
        const x = Math.cos(s.a) * s.r, y = Math.sin(s.a) * s.r;
        pos.set([x, y, s.z, x, y, s.z - s.len * (0.4 + boostT)], i * 6);
      }
      geo.attributes.position.needsUpdate = true;
    },
    dispose() { geo.dispose(); material.dispose(); },
  };
}
