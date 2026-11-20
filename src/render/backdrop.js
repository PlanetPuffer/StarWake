// The sky: an inside-out sphere that follows the camera, drawing a hashed
// starfield and an fbm nebula in the sector's two colours. Inside a nebula the
// sky mixes toward the fog colour, so distant things fade into it seamlessly.
import * as THREE from 'three';
import { NOISE_GLSL } from './glsl.js';

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // pin to the far plane
}`;

const fragmentShader = /* glsl */ `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uDensity;
uniform vec3 uOffset;
uniform vec3 uFogColor;
uniform float uFogMix;
varying vec3 vDir;
${NOISE_GLSL}
float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
vec3 starLayer(vec3 dir, float scale, float keep, float sharp) {
  vec3 p = dir * scale;
  vec3 cell = floor(p);
  float h = hash(cell);
  if (h < keep) return vec3(0.0);
  vec3 jitter = vec3(hash(cell + 3.1), hash(cell + 7.7), hash(cell + 13.3)) - 0.5;
  float d = length(fract(p) - 0.5 - jitter * 0.6);
  float b = pow(max(0.0, 1.0 - d * sharp), 6.0) * (h - keep) / (1.0 - keep);
  float t = hash(cell + 21.0);
  vec3 tint = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.85, 0.65), t);
  return tint * b;
}
void main() {
  vec3 dir = normalize(vDir);
  vec3 q = dir * 1.6 + uOffset;
  float n = fbm(q, 6);
  float warp = fbm(q * 1.7 + n * 1.3, 5);
  float cloud = smoothstep(-0.15, 0.75, warp) * uDensity;
  float lanes = smoothstep(0.1, 0.6, fbm(q * 3.0 + 5.0, 4));
  vec3 neb = mix(uColorA, uColorB, smoothstep(-0.4, 0.6, n)) * cloud * (0.35 + 0.65 * lanes);
  neb *= 0.55;
  float band = exp(-pow(dir.y * 3.2 + fbm(q * 0.8, 3) * 0.6, 2.0));
  vec3 dust = mix(uColorA, vec3(0.8, 0.75, 0.7), 0.5) * band * 0.06;
  vec3 stars = starLayer(dir, 140.0, 0.93, 2.2) * 1.4 + starLayer(dir, 320.0, 0.965, 2.6) + starLayer(dir, 60.0, 0.985, 2.0) * 3.0;
  stars *= (1.0 - clamp(cloud * 0.8, 0.0, 0.7)) * (1.0 - 0.75 * uFogMix);
  gl_FragColor = vec4(mix(neb + dust + stars, uFogColor, uFogMix), 1.0);
}`;

/** `fog` is the plan's fog (null outside a nebula). */
export function createBackdrop(nebula, seed, fog) {
  const offset = new THREE.Vector3((seed % 97) * 1.37, (seed % 89) * 2.11, (seed % 83) * 0.71);
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, side: THREE.BackSide, depthWrite: false,
    uniforms: {
      uColorA: { value: new THREE.Color(nebula.colors[0]) },
      uColorB: { value: new THREE.Color(nebula.colors[1]) },
      uDensity: { value: nebula.density },
      uOffset: { value: offset },
      uFogColor: { value: new THREE.Color(fog ? fog.color : 0) },
      uFogMix: { value: fog ? 0.7 : 0 },
    },
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 64, 32), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}
