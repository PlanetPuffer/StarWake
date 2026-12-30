// The Breaking Shore's one light, just after sunrise: the sun low over the sea, gold on the hulls, rose round it, lilac and
// clear blue behind, the moon still up. What everything drawn there reads: the tones, the haze, the hulls' shadows (a depth
// picture drawn once), and how shut in a place is, worked out once from what is solid into a small volume.
import * as THREE from 'three';
import { SHORE_SUN } from '../../gen/terrain.js';

export const SUN_WAY = new THREE.Vector3(...SHORE_SUN).normalize();
export const SUN_TONE = Object.freeze([1.59, 1.02, 0.64]);
/** The far off's own colour, and the same toward the sun: `scene.fog` has the first for the ships. */
export const AIR = Object.freeze([0.52, 0.48, 0.86]);
const glsl = (rgb) => `vec3(${rgb.map((v) => v.toFixed(3)).join(', ')})`;

/** `hazed`: what the clear air between the eye and `at` does to `lit`; `openAt`: how open to the sky a place is, 0 to 1; `sunAt`: how much of the sun comes to it. */
export const LIGHT_GLSL = /* glsl */ `
uniform sampler3D uShut;
uniform vec3 uShutLow, uShutSize;
const vec3 SUN = ${glsl(SUN_TONE)}, OVER = vec3(0.46, 0.53, 0.8), UNDER = vec3(0.56, 0.46, 0.44);
vec3 hazed(vec3 lit, vec3 at) {
  vec3 d = at - cameraPosition;
  float l = length(d);
  return mix(lit, mix(${glsl(AIR)}, vec3(1.15, 0.66, 0.56), pow(max(0.5 + 0.5 * dot(d / max(l, 1e-3), uSunWay), 0.0), 3.0)), 1.0 - exp(-l / 15000.0));
}
float openAt(vec3 at) { return 1.0 - textureLod(uShut, (at - uShutLow) / uShutSize, 0.0).r; }
vec3 lightOn(vec3 paint, float sunny, vec3 at, vec3 face) { return paint * (SUN * sunny + mix(UNDER, OVER, 0.5 + 0.5 * face.y) * openAt(at + face * 9.0)); }`;
export const SHADOW_GLSL = /* glsl */ `
uniform sampler2DShadow uSunMap;
uniform mat4 uSunMatrix;
uniform vec2 uSunTexel;
float sunAt(vec3 at) {
  vec3 p = (uSunMatrix * vec4(at, 1.0)).xyz;
  if (any(lessThan(p, vec3(0.0))) || any(greaterThan(p, vec3(1.0)))) return 1.0;
  return 0.25 * (texture(uSunMap, p + vec3(vec2(-0.4, -0.9) * uSunTexel, 0.0)) + texture(uSunMap, p + vec3(vec2(0.9, -0.4) * uSunTexel, 0.0))
    + texture(uSunMap, p + vec3(vec2(0.4, 0.9) * uSunTexel, 0.0)) + texture(uSunMap, p + vec3(vec2(-0.9, 0.4) * uSunTexel, 0.0)));
}`;

const CELL = 26, MOST = 0.62; // a cell of the volume, and how much of the sky is lost at most
/** How shut in it is among `spheres` (`{ pos, radius }`): the uniforms for LIGHT_GLSL, and `dispose()`. */
export function shutIn(spheres) {
  const low = new THREE.Vector3(Infinity, Infinity, Infinity), high = low.clone().negate(), p = new THREE.Vector3();
  for (const { pos } of spheres) { low.min(p.fromArray(pos)); high.max(p); }
  low.subScalar(CELL * 3); high.addScalar(CELL * 3);
  const n = high.clone().sub(low).divideScalar(CELL).ceil().toArray(), size = new THREE.Vector3(...n).multiplyScalar(CELL), step = [1, n[0], n[0] * n[1]];
  let sum = new Float32Array(n[0] * n[1] * n[2]);
  for (const { pos, radius } of spheres) {
    const [i, j, k] = [0, 1, 2].map((a) => Math.floor((pos[a] - low.getComponent(a)) / CELL));
    sum[i + step[1] * j + step[2] * k] += (4.19 * Math.min(radius, CELL * 0.6) ** 3) / CELL ** 3;
  }
  for (let round = 0; round < 2; round++) for (const by of step) { // spread to its neighbours; its outer cells are empty
    const next = new Float32Array(sum.length);
    for (let i = by; i < sum.length - by; i++) next[i] = 0.25 * (sum[i - by] + 2 * sum[i] + sum[i + by]);
    sum = next;
  }
  const map = new THREE.Data3DTexture(Uint8Array.from(sum, (v) => 255 * MOST * (1 - Math.exp(-7 * v))), ...n);
  Object.assign(map, { format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, unpackAlignment: 1, needsUpdate: true });
  return { uniforms: { uShut: { value: map }, uShutLow: { value: low }, uShutSize: { value: size } }, dispose: () => map.dispose() };
}
