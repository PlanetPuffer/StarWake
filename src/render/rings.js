// A planet's rings: fine ringlets of grain with the planet's shadow over them, that turn to rocks of ice round you as you
// come to them. The rings a sector is planned with lie clear of its field (gen/scene.js), and nothing in them is hit.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { RING_INNER, RING_OUTER } from '../gen/scene.js';
import { NOISE_GLSL } from './glsl.js';
import { createPieces } from './pieces.js';

const PIECES = 900, WIDE = 420, THICK = 7; // so many pieces, in a slab this wide round the camera, this far to each side of the rings
const CLUMPS = 40, CLUMP = 30;             // in so many clumps, this wide, with clear gaps between

const VERTEX = 'varying vec3 vAt, vEye; void main() { vAt = position; vEye = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAGMENT = /* glsl */ `
uniform float uInner, uOuter, uBall;
uniform vec3 uC0, uC1, uStar, uSun;
varying vec3 vAt, vEye;
${NOISE_GLSL}
float hash1(float n) { return fract(sin(n) * 43758.5453); }
// One of n bands across the rings at t of the way out, dt of it to a pixel: past what a pixel can show, their mean.
float band(float t, float n, float dt) { float i = floor(t * n), f = fract(t * n); return mix(0.5, mix(hash1(i + n), hash1(i + 1.0 + n), smoothstep(0.0, 1.0, f)), smoothstep(1.4, 0.5, dt * n)); }
// How much is there: broad bands with ringlets in them, the great gaps clear.
float body(float t, float dt) {
  float broad = 0.35 + 0.65 * smoothstep(0.2, 0.75, band(t, 9.0, dt)), fine = 0.55 * band(t, 90.0, dt) + 0.45 * band(t, 370.0, dt);
  float gaps = smoothstep(0.012, 0.03, abs(t - 0.62)) * smoothstep(0.008, 0.02, abs(t - 0.31)) * smoothstep(0.002, 0.005, abs(t - 0.83));
  return broad * (0.25 + 0.75 * fine) * gaps * smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.93, t);
}
void main() {
  float r = length(vAt.xy), t = (r - uInner) / (uOuter - uInner), dt = fwidth(r) / (uOuter - uInner), eye = distance(vEye, vAt), wide = max(fwidth(vAt.x), fwidth(vAt.y)), b = body(t, dt), grit = 0.0;
  vec2 q = vec2(atan(vAt.y, vAt.x) * r, r);
  for (int i = 0; i < 4; i++) { // grain of four sizes, longer round the rings than across them, each till a pixel is too wide for it
    float cell = i == 0 ? 1.3 : i == 1 ? 3.7 : i == 2 ? 11.0 : 34.0, on = smoothstep(cell * 0.9, cell * 0.25, wide) * step(0.01, b);
    if (on > 0.0) grit += on * snoise(vec3(q / cell * vec2(0.42, 1.0), float(i) * 9.0)) * 0.42;
  }
  float near = smoothstep(240.0, 40.0, eye);
  float alpha = clamp(b * (1.0 + grit * mix(0.6, 1.15, near)) * 1.15, 0.0, 0.94) * mix(1.0, 0.62, near) * smoothstep(8.0, 90.0, eye);
  vec3 col = mix(uC0, uC1, band(t, 34.0, dt)) * (0.42 + 0.75 * b) * (0.85 + 0.4 * grit);
  float along = dot(vAt, uStar), off = length(vAt - uStar * along), lit = along > 0.0 ? 1.0 : smoothstep(uBall * 0.94, uBall * 1.05, off); // the planet's shadow
  gl_FragColor = vec4(col * uSun * (0.10 + 0.90 * lit), alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const PARS = 'attribute vec3 aAt; uniform vec3 uHub, uUp; uniform vec2 uSpan;';
// In a box that goes with the camera, its places in the world standing still; then flat to the rings, off their planet.
const PLACE = /* glsl */ `
p = cameraPosition + mod(aAt - cameraPosition + ${WIDE / 2}.0, ${WIDE}.0) - ${WIDE / 2}.0;
float up = dot(p - uHub, uUp);
p += uUp * ((fract(up / ${WIDE}.0) - 0.5) * ${2 * THICK}.0 - up);
float out_ = length(p - uHub);
size = (0.3 + 2.4 * pow(max(aOwn.x, 0.0), 4.0)) * smoothstep(uSpan.x, uSpan.x + 30.0, out_) * smoothstep(uSpan.y, uSpan.y - 30.0, out_);`;

/**
 * The rings of `planet` (a sector plan's), of its colours `c0` to `c1`, its star at `starPos` and of `starColor`: `object`,
 * for the scene (not the planet's own group); `update(time, camera, ship)` each frame, `ship` where yours is.
 */
export function createRings(planet, [c0, c1], starPos, starColor) {
  const inner = planet.radius * RING_INNER, outer = planet.radius * RING_OUTER;
  const hub = new THREE.Vector3(...planet.pos), up = new THREE.Vector3(...planet.axis), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), up); // a RingGeometry faces +z
  const geometry = new THREE.RingGeometry(inner, outer, 192, 1), material = new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: {
      uInner: { value: inner }, uOuter: { value: outer }, uBall: { value: planet.radius }, uC0: { value: c0 }, uC1: { value: c1 },
      uStar: { value: new THREE.Vector3(...starPos).sub(hub).normalize().applyQuaternion(turn.clone().invert()) },
      uSun: { value: new THREE.Color(starColor).lerp(new THREE.Color(1, 1, 1), 0.65) },
    },
  });
  const sheet = new THREE.Mesh(geometry, material);
  sheet.position.copy(hub);
  sheet.quaternion.copy(turn);
  const rng = createRng(Math.round(planet.radius * 1000)).fork('rings');
  const clumps = Array.from({ length: CLUMPS }, () => [rng.range(0, WIDE), rng.range(0, WIDE), rng.range(0, WIDE)]);
  const places = Array.from({ length: PIECES }, () => clumps[Math.floor(rng.range(0, CLUMPS))].map((c) => c + CLUMP * (rng.range(0, 1) - rng.range(0, 1)))).flat();
  const pieces = createPieces(PIECES, 'ice', rng, {
    attributes: { aAt: [places, 3] },
    uniforms: { uHub: { value: hub }, uUp: { value: up }, uSpan: { value: new THREE.Vector2(inner, outer) } }, pars: PARS, place: PLACE, far: WIDE / 2,
  });
  const object = new THREE.Group(), away = new THREE.Vector3();
  object.add(sheet, pieces.object);
  let tried = false;
  return {
    object,
    update(time, camera, ship) {
      pieces.update(time, ship);
      const high = Math.abs(away.copy(camera.position).sub(hub).dot(up)), out = Math.sqrt(Math.max(0, away.lengthSq() - high * high));
      pieces.object.visible = !tried || (high < WIDE / 2 + THICK && out > inner - WIDE / 2 && out < outer + WIDE / 2); // (once as the sector is made ready, for its program)
      tried = true;
    },
    dispose() { geometry.dispose(); material.dispose(); pieces.dispose(); },
  };
}
