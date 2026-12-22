// The sky: an inside-out sphere that follows the camera, drawing a hashed starfield over an fbm nebula in the sector's
// two colours. The nebula never changes within a sector and costs eighteen octaves of noise a pixel, so it is worked out
// once, into a cube map, as the sector loads (`bake`); the stars, finer than any map of the sky, are drawn afresh each
// frame. The sky is drawn after everything solid, so only where nothing covers it. Inside a nebula it mixes toward the
// scene's fog exactly as three fogs its own materials, so distant things fade into it seamlessly at either quality.
import * as THREE from 'three';
import { NOISE_GLSL } from './glsl.js';

const FACE = 1024; // the cube map's face, in pixels: its finest wisp is about eight of them across
const LAST = 100;  // renderOrder: after every other opaque thing (the see-through ones come after those whatever theirs)

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // pin to the far plane
}`;

/** The nebula and its dust in linear light, and in alpha how thick the cloud is, which dims the stars behind it. */
const nebulaShader = /* glsl */ `
uniform vec3 uColorA;
uniform vec3 uColorB;
uniform float uDensity;
uniform vec3 uOffset;
varying vec3 vDir;
${NOISE_GLSL}
void main() {
  vec3 dir = normalize(vDir);
  vec3 q = dir * 1.6 + uOffset;
  float n = fbm(q, 6);
  float warp = fbm(q * 1.7 + n * 1.3, 5);
  float cloud = smoothstep(-0.15, 0.75, warp) * uDensity;
  float lanes = smoothstep(0.1, 0.6, fbm(q * 3.0 + 5.0, 4));
  vec3 neb = mix(uColorA, uColorB, smoothstep(-0.4, 0.6, n)) * cloud * (0.35 + 0.65 * lanes);
  neb *= 0.55;
  float across = dir.y * 3.2 + fbm(q * 0.8, 3) * 0.6; // squared by hand: pow of a negative base is NaN on some GPUs
  float band = exp(-across * across);
  vec3 dust = mix(uColorA, vec3(0.8, 0.75, 0.7), 0.5) * band * 0.06;
  gl_FragColor = vec4(neb + dust, cloud);
}`;

const skyShader = /* glsl */ `
uniform samplerCube uNebula;
#ifdef USE_FOG
uniform vec3 fogColor; // three fills this in the colour space of whatever it is drawing into
const float SKY_FOG = 0.7; // how far the sky mixes toward the fog: some of the gas's structure still shows
#endif
varying vec3 vDir;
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
  vec4 nebula = textureCube(uNebula, dir);
  vec3 stars = starLayer(dir, 140.0, 0.93, 2.2) * 1.4 + starLayer(dir, 320.0, 0.965, 2.6) + starLayer(dir, 60.0, 0.985, 2.0) * 3.0;
  stars *= 1.0 - clamp(nebula.a * 0.8, 0.0, 0.7);
#ifdef USE_FOG
  stars *= 1.0 - 0.75 * SKY_FOG;
#endif
  gl_FragColor = vec4(nebula.rgb + stars, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
#ifdef USE_FOG
  // Built-in fog mixes after the output transform, so the sky does too: drawn straight to the screen (Low quality)
  // the two would otherwise disagree, and fogged rocks would stand out against the sky as flat silhouettes.
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, SKY_FOG);
#endif
}`;

/**
 * The sky of `nebula` (a sector plan's), `seed` picking its clouds: `object` goes in the scene, taking its fog from it (a
 * nebula's FogExp2) as every fogged material does. `bake(renderer)` draws the nebula, before the first frame and again if
 * the GPU loses it; `dispose()` frees it.
 */
export function createBackdrop(nebula, seed) {
  const offset = new THREE.Vector3((seed % 97) * 1.37, (seed % 89) * 2.11, (seed % 83) * 0.71);
  // Half floats, as the frame it is drawn into: the clouds' darkest shades would band in bytes.
  const map = new THREE.WebGLCubeRenderTarget(FACE, { type: THREE.HalfFloatType, depthBuffer: false });
  const geometry = new THREE.SphereGeometry(1000, 64, 32);
  const object = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    vertexShader, fragmentShader: skyShader, side: THREE.BackSide, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uNebula: { value: map.texture } },
  }));
  object.frustumCulled = false;
  object.renderOrder = LAST;
  return {
    object,
    bake(renderer) {
      const material = new THREE.ShaderMaterial({
        vertexShader, fragmentShader: nebulaShader, side: THREE.BackSide, depthTest: false, depthWrite: false,
        uniforms: {
          uColorA: { value: new THREE.Color(nebula.colors[0]) },
          uColorB: { value: new THREE.Color(nebula.colors[1]) },
          uDensity: { value: nebula.density },
          uOffset: { value: offset },
        },
      });
      const inside = new THREE.Mesh(geometry, material);
      inside.frustumCulled = false;
      new THREE.CubeCamera(1, 2000, map).update(renderer, inside);
      material.dispose();
    },
    dispose() {
      map.dispose();
      geometry.dispose();
      object.material.dispose();
    },
  };
}
