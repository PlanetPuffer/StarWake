// The gas a gas giant's works and floats let off: vapour, flames and their glow, quads that go by the time alone, in one material and one
// draw a cloud of them; and the kept shapes of all that floats there.
import * as THREE from 'three';
import { inOneGo } from '../../core/steps.js';
import { UNIT } from '../../gen/gasworks.js';
import { createKit } from '../../gen/shipkit/kit.js';
import { WEAR_GLSL } from '../glsl.js';

const shapes = new Map(); // by name, kept: every gas giant's are the same
export const shapeOf = (name, draw) => inOneGo(shapeSteps(name, draw));
/** The same made in steps (see core/steps.js), where it is not kept yet. */
export function* shapeSteps(name, draw) {
  if (!shapes.has(name)) {
    const k = createKit();
    draw(k);
    yield;
    const g = yield* k.finishSteps();
    g.computeBoundingSphere();
    shapes.set(name, g);
  }
  return shapes.get(name);
}

const GAS_VERTEX = /* glsl */ `
attribute vec3 aAt;
attribute vec4 aHow; // its phase, its size in the works' units, its kind (0 vapour, 1 flame, 2 glow), how often it comes
uniform float uTime;
uniform vec2 uDown; // down the wind, in the works' own axes
varying vec2 vUv;
varying float vAge, vKind, vSeed, vNear;
#include <fog_pars_vertex>
void main() {
  float age = fract(uTime * aHow.w + aHow.x), kind = aHow.z, grow = kind < 0.5 ? 0.55 + 2.6 * sqrt(age) : kind < 1.5 ? 1.1 - 0.8 * age : 1.0;
  vec3 at = aAt;
  if (kind < 0.5) at += vec3(uDown.x, 0.0, uDown.y) * age * (1.0 + age) * 4.2 + vec3(0.0, 3.6 * sqrt(age), 0.0);
  else if (kind < 1.5) at += vec3(uDown.x, 0.0, uDown.y) * age * 1.1 + vec3(0.0, 1.5 * age, 0.0);
  vec4 mvPosition = modelViewMatrix * vec4(at, 1.0);
  mvPosition.xy += position.xy * aHow.y * grow * ${UNIT.toFixed(1)} * 2.0;
  gl_Position = projectionMatrix * mvPosition;
  vUv = position.xy * 2.0;
  vNear = smoothstep(14.0, 80.0, -mvPosition.z); // none of it over the whole view as you fly through
  vAge = age; vKind = kind; vSeed = aHow.x * 17.0;
  #include <fog_vertex>
}`;
const GAS_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vAge, vKind, vSeed, vNear;
uniform vec3 uLit, uShade;
uniform float uTime;
#include <fog_pars_fragment>
${WEAR_GLSL}
void main() {
  float r = length(vUv);
  if (r >= 1.0) discard;
  float cover = 0.0, much = 0.0, round = 1.0 - r * r, n = noise3(vec3(vUv * 1.7 + vSeed, uTime * 0.35 + vSeed)) * 0.65 + noise3(vec3(vUv * 4.1 - vSeed, uTime * 0.6)) * 0.35;
  if (vKind < 0.5) {
    float a = smoothstep(0.25, 0.95, round * 0.75 + n * 0.55 - 0.08) * round * (1.0 - vAge) * smoothstep(0.0, 0.08, vAge) * 0.62;
    vec3 c = mix(uShade, uLit, clamp(0.45 + 0.5 * vUv.y + 0.4 * (n - 0.5), 0.0, 1.0));
    gl_FragColor = vec4(c, 1.0); cover = a; much = a;
  } else if (vKind < 1.5) {
    float a = round * round * (0.55 + 0.9 * n) * (1.0 - vAge);
    gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.36), vec3(0.9, 0.3, 0.08), vAge) * 2.6, 1.0); much = a;
  } else { gl_FragColor = vec4(1.0, 0.55, 0.24, 1.0); much = round * round * round * 0.32 * (0.85 + 0.3 * noise3(vec3(uTime * 7.0, vSeed, 0.0))); }
  #ifdef USE_FOG
  float haze = smoothstep(fogNear, fogFar, vFogDepth);
  if (cover > 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, haze); else much *= 1.0 - haze;
  #endif
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * much, cover) * vNear;
}`;

/** Its material, the vapour `lit` by the sun and `dark` in shade. Its `uDown` is the way of the wind, in the axes of what is drawn. */
export const gasMaterial = (lit, dark) => new THREE.ShaderMaterial({
  vertexShader: GAS_VERTEX, fragmentShader: GAS_FRAGMENT, transparent: true, depthWrite: false, fog: true,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uDown: { value: new THREE.Vector2() }, uLit: { value: lit }, uShade: { value: dark } },
});

/** What the gas is made of, in one draw: `fill(add)` puts each quad there is, `add(its place, its phase, its size, its kind, how often it comes)`. */
export function puffs(fill) {
  const at = [], how = [];
  fill((p, ...h) => { at.push(...p); how.push(...h); });
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1));
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(Float32Array.from(at), 3));
  g.setAttribute('aHow', new THREE.InstancedBufferAttribute(Float32Array.from(how), 4));
  g.instanceCount = at.length / 3;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 6, 0), 26);
  return g;
}
/** A puff of vapour, off `p`, and a flame of `n` quads standing at `p`, `size` times a works'. */
export const puffAt = (add, p, phase, size, every) => add(p, phase, size, 0, every);
export function flameAt(add, p, n, size) {
  for (let i = 0; i < n; i++) add(p, i / n, (0.42 + 0.2 * ((i * 0.618) % 1)) * size, 1, 1.5);
  add(p, 0.5, 2.6 * size, 2, 0);
}
