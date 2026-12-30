// A surface's weather on screen: motes in the air round the camera, one kind per biome (dust, snow, blown sand,
// embers, sea spray, drizzle, spores), drifting down the surface's wind and drawn as streaks along their motion as the camera
// sees it, so they sell speed. A look only: the sim never sees it, and it draws from a stream of its own seed.
// It is the space dust's machinery (camera.js): one Points draw of motes scattered once in a box and wrapped round
// the camera by the vertex shader, so a frame only moves uniforms.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { AROUND_CAMERA, scatterBox } from './camera.js';

/**
 * Per biome: the mote, how many fill its box (a cube this many units a side round the camera), its size across in
 * units, colour, opacity and blending ('add' glows), its drift (a speed down the surface's wind, a fall, negative to
 * rise, and a sway's reach), and its ceiling: how high over the floor (the liquid's level where there is one, else the
 * mean ground) the motes thin out to nothing, or null for all the air.
 */
export const WEATHER = Object.freeze({
  rocky: Object.freeze({
    mote: 'dust', count: 900, box: 160, size: 0.12, color: [0.8, 0.74, 0.66], opacity: 0.7, blend: 'normal',
    wind: 6, fall: 0.4, sway: 0.5, ceiling: null,
  }),
  ice: Object.freeze({
    mote: 'snow', count: 1800, box: 160, size: 0.18, color: [0.95, 0.97, 1], opacity: 0.9, blend: 'normal',
    wind: 4, fall: 4, sway: 1.2, ceiling: null,
  }),
  desert: Object.freeze({
    mote: 'sand', count: 1600, box: 160, size: 0.09, color: [0.96, 0.86, 0.66], opacity: 0.75, blend: 'normal',
    wind: 24, fall: 0.5, sway: 0.3, ceiling: 220,
  }),
  lava: Object.freeze({
    mote: 'embers', count: 700, box: 180, size: 0.16, color: [1, 0.55, 0.18], opacity: 1, blend: 'add',
    wind: 3, fall: -5, sway: 1.5, ceiling: 240,
  }),
  shore: Object.freeze({ // the Breaking Shore's: a little spray off the sea, gold in the low sun
    mote: 'spray', count: 500, box: 160, size: 0.09, color: [1, 0.86, 0.74], opacity: 0.5, blend: 'normal',
    wind: 7, fall: 0.3, sway: 0.5, ceiling: null,
  }),
  ocean: Object.freeze({
    mote: 'spray', count: 1200, box: 160, size: 0.1, color: [0.9, 0.95, 1], opacity: 0.7, blend: 'normal',
    wind: 16, fall: 1.5, sway: 0.6, ceiling: 90,
  }),
  city: Object.freeze({
    mote: 'drizzle', count: 1400, box: 160, size: 0.05, color: [0.82, 0.86, 0.92], opacity: 0.7, blend: 'normal',
    wind: 3, fall: 45, sway: 0, ceiling: null,
  }),
  // An alien world's spores: soft glowing specks rising slowly off the living ground, wandering wide as they drift.
  alien: Object.freeze({
    mote: 'spores', count: 900, box: 170, size: 0.2, color: [0.55, 1, 0.8], opacity: 0.85, blend: 'add',
    wind: 2.5, fall: -0.8, sway: 2.2, ceiling: 320,
  }),
  // A forest's: seed down and pollen, slow in the sun over the crowns.
  forest: Object.freeze({
    mote: 'dust', count: 800, box: 160, size: 0.14, color: [1, 0.96, 0.78], opacity: 0.6, blend: 'normal',
    wind: 5, fall: 0.2, sway: 1.4, ceiling: 180,
  }),
  // A gas giant's: shreds of vapour, faint.
  gas: Object.freeze({
    mote: 'vapour', count: 700, box: 200, size: 0.16, color: [0.95, 0.86, 0.72], opacity: 0.35, blend: 'normal',
    wind: 14, fall: -0.4, sway: 1.5, ceiling: 380,
  }),
});

/** The share of a biome's motes Low quality draws. */
export const LOW_SHARE = 0.5;
/** The longest a streak is drawn on screen, as a share of the screen's height, per quality. */
export const STREAK_CAP = Object.freeze({ high: 0.08, low: 0.03 });
const EXPOSURE = 0.05;   // s: a streak is the path a mote takes across the view in this long
const MOTION_RATE = 10;  // 1/s: how fast the measured camera motion follows the camera's

const VERTEX = /* glsl */ `
  attribute float aPhase;
  uniform vec3 uCam;
  uniform float uBox;
  uniform vec3 uOffset;
  uniform float uTime;
  uniform vec3 uWind;
  uniform float uSway;
  uniform vec3 uCamVel;
  uniform float uExposure;
  uniform float uSize;
  uniform float uHeight;
  uniform float uStreakCap;
  uniform float uOpacity;
  uniform vec2 uCeiling;
  varying vec4 vShape; // the streak in the sprite's own coordinates: its direction (x, y), half its length, the mote's radius
  varying float vPixel; // one pixel, in the sprite's coordinates
  varying float vAlpha;
  ${AROUND_CAMERA}
  void main() {
    float ph = aPhase * 6.2831853;
    vec2 swing = vec2(uTime * 1.3 + ph, uTime * 1.1 + ph * 1.7);
    vec3 p = aroundCamera(position + uOffset + uSway * vec3(sin(swing.x), 0.0, cos(swing.y)), uCam, uBox);
    // Faded out past the sphere the box holds, up close, and over the ceiling; a mote faded to nothing is culled here,
    // not drawn as a sprite of empty fragments.
    float d = length(p - uCam);
    float fade = smoothstep(uBox * 0.5, uBox * 0.3, d) * smoothstep(1.0, 4.0, d);
    if (uCeiling.y > 0.0) fade *= 1.0 - smoothstep(uCeiling.x + 0.5 * uCeiling.y, uCeiling.x + uCeiling.y, p.y);
    if (fade <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; }
    vec3 motion = uWind + uSway * vec3(1.3 * cos(swing.x), 0.0, -1.1 * sin(swing.y)) - uCamVel; // as the camera sees it
    vec4 head = modelViewMatrix * vec4(p, 1.0);
    if (head.z > -0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; return; } // behind the camera
    vec4 tail = modelViewMatrix * vec4(p - motion * uExposure, 1.0);
    if (tail.z > -0.5) tail = mix(head, tail, (head.z + 0.5) / (head.z - tail.z)); // cut where it passes the camera
    vec4 ch = projectionMatrix * head, ct = projectionMatrix * tail;
    vec2 halfScreen = 0.5 * uHeight * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);
    vec2 sh = ch.xy / ch.w * halfScreen, st = ct.xy / ct.w * halfScreen;
    vec2 seg = sh - st;
    float len = min(length(seg), uStreakCap * uHeight);
    vec2 dir = length(seg) > 1e-4 ? normalize(seg) : vec2(1.0, 0.0);
    // Sized in the world; under a pixel across, held at a pixel and dimmed by the area it lacks, so far motes never sparkle.
    float r = min(0.25 * uSize * projectionMatrix[1][1] * uHeight / -head.z, 0.012 * uHeight);
    float dim = r < 0.5 ? 4.0 * r * r : 1.0;
    r = max(r, 0.5);
    float size = len + 2.0 * r + 2.0;
    gl_Position = vec4((sh - dir * len * 0.5) / halfScreen * ch.w, ch.z, ch.w);
    gl_PointSize = size;
    vShape = vec4(dir.x, -dir.y, 0.5 * len / size, r / size); // a sprite's y runs down the screen
    vPixel = 1.0 / size;
    vAlpha = uOpacity * fade * dim * (0.4 + 0.6 * sqrt(2.0 * r / (2.0 * r + len))); // a longer streak is thinner light
  }`;

const FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  varying vec4 vShape;
  varying float vPixel;
  varying float vAlpha;
  void main() {
    // A capsule along the streak, soft to a pixel at its edge, brightest at its head.
    vec2 q = gl_PointCoord - 0.5;
    float along = clamp(dot(q, vShape.xy), -vShape.z, vShape.z);
    float a = 1.0 - smoothstep(vShape.w - 0.5 * vPixel, vShape.w + 0.5 * vPixel, length(q - vShape.xy * along));
    a *= vShape.z > 0.0 ? mix(0.35, 1.0, 0.5 + 0.5 * along / vShape.z) : 1.0;
    a *= vAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** `v` wrapped into [-half, half]. */
const wrapHalf = (v, half) => v - 2 * half * Math.floor((v + half) / (2 * half));

/**
 * The weather over `terrain`, scattered from the sector's `seed` (a stream of its own: nothing the sim draws).
 * `object` goes in the scene; `update(dt, camera, height, quality)` each frame after the camera is placed, with the
 * drawing buffer's `height` in pixels (a dt of 0 redraws as it stands: no drift, no motion measured); `dispose()`.
 */
export function createWeather(terrain, seed) {
  const { plan } = terrain;
  const look = WEATHER[plan.biome];
  const rng = createRng(seed).fork('weather');
  const geometry = scatterBox(look.count, look.box, rng.next);
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(Float32Array.from({ length: look.count }, rng.next), 1));
  geometry.setDrawRange(0, look.count);
  const uniforms = {
    uCam: { value: new THREE.Vector3() },
    uBox: { value: look.box },
    uOffset: { value: new THREE.Vector3() },
    uTime: { value: 0 },
    uWind: { value: new THREE.Vector3(Math.cos(plan.wind) * look.wind, -look.fall, Math.sin(plan.wind) * look.wind) },
    uSway: { value: look.sway },
    uCamVel: { value: new THREE.Vector3() },
    uExposure: { value: EXPOSURE },
    uSize: { value: look.size },
    uHeight: { value: 1 },
    uStreakCap: { value: STREAK_CAP.high },
    uOpacity: { value: look.opacity },
    uCeiling: { value: new THREE.Vector2(plan.liquid ? plan.liquid.level : terrain.mean, look.ceiling ?? 0) },
    uColor: { value: new THREE.Color(...look.color) },
  };
  const material = new THREE.ShaderMaterial({
    name: 'weather', uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    transparent: true, depthWrite: false, fog: false,
    blending: look.blend === 'add' ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.name = 'weather';
  points.frustumCulled = false;
  // The air nearest the camera draws after the other see-through things, so the water (drawn first) never hides a
  // mote over it; the cost is that a mote behind a glow or a blast, which write no depth, draws over it.
  points.renderOrder = 1;

  const half = look.box / 2;
  const last = new THREE.Vector3(), step = new THREE.Vector3();
  let measured = false;
  return {
    object: points,
    update(dt, camera, height, quality) {
      geometry.setDrawRange(0, quality === 'low' ? Math.round(look.count * LOW_SHARE) : look.count);
      uniforms.uStreakCap.value = quality === 'low' ? STREAK_CAP.low : STREAK_CAP.high;
      uniforms.uHeight.value = height;
      uniforms.uCam.value.copy(camera.position);
      if (dt <= 0) return;
      if (measured) {
        step.subVectors(camera.position, last).divideScalar(dt);
        uniforms.uCamVel.value.lerp(step, 1 - Math.exp(-MOTION_RATE * dt));
      }
      last.copy(camera.position);
      measured = true;
      const off = uniforms.uOffset.value.addScaledVector(uniforms.uWind.value, dt);
      off.set(wrapHalf(off.x, half), wrapHalf(off.y, half), wrapHalf(off.z, half));
      uniforms.uTime.value += dt;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
