// A nebula's cloud banks: torn curtains of dark dust before the lit gas (gas.js), that sway slowly. Soft cards that face the
// eye, each a piece of one baked picture (its shape, and which way its surface leans), so the star lights the side of it
// that is toward it. One mesh for all of them, fogged, so distant banks melt into the gas.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { NOISE_GLSL } from './glsl.js';

const CARDS = 4;       // curtains to a bank
const THICK = 2.6;     // how much of what is behind it one hides, of its bank's opacity: together they hide no more than the one soft ball a bank was
const NEAR = 70;       // a card goes as you come nearer than this, and is whole well past it
const SWAY = 14;       // units each drifts to either side
const [DARK, LIT, LIT_A] = [0.05, 0.22, 0.1]; // its shade's share of the sky's first colour; its lit side's of the second, and of the first

/** Four billows on one picture: the lean of each place (x, y), how thick it is, and its height. */
const sheet = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const billows = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
  depthTest: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */ `varying vec2 vUv; ${NOISE_GLSL}
    float at(vec2 v) { vec2 tile = floor(v * 2.0), c = fract(v * 2.0) * 2.0 - 1.0; return fbm(vec3(c, tile.x * 7.3 + tile.y * 13.1) * 1.4, 6) * 0.8 + 0.55 - 1.25 * dot(c, c); }
    void main() {
      float e = 1.0 / 512.0, h = at(vUv); vec2 c = abs(fract(vUv * 2.0) * 2.0 - 1.0);
      gl_FragColor = vec4(clamp(0.5 + vec2(h - at(vUv + vec2(e, 0.0)), h - at(vUv + vec2(0.0, e))) * 5.0, 0.0, 1.0), smoothstep(0.0, 1.1, h) * smoothstep(1.0, 0.8, max(c.x, c.y)), clamp(h, 0.0, 1.0));
    }`,
}));
billows.frustumCulled = false;
const flat = new THREE.OrthographicCamera();
function drawBillows(renderer) {
  if (renderer.properties.get(sheet).__webglFramebuffer !== undefined) return;
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(sheet);
  renderer.render(billows, flat);
  renderer.setRenderTarget(was);
}

const VERTEX = /* glsl */ `
attribute vec4 aAt, aOwn; // where, and half how wide; half how high, its turn, how much it hides, its tone and which billow
uniform vec3 uStar;
uniform float uTime;
varying vec2 vUv; varying vec3 vWay; varying float vHides, vTone;
#include <fog_pars_vertex>
void main() {
  vec3 c = aAt.xyz + vec3(sin(uTime * 0.05 + aOwn.y * 9.0), 0.3 * sin(uTime * 0.035 + aOwn.y * 5.0), cos(uTime * 0.045 + aOwn.y * 7.0)) * ${SWAY}.0;
  vec4 mvPosition = viewMatrix * vec4(c, 1.0);
  float t = aOwn.y * 6.2832 + uTime * 0.004, tile = floor(aOwn.w), off = length(mvPosition.xyz);
  vec2 x = vec2(cos(t), sin(t)), e = position.xy * vec2(aAt.w, aOwn.x);
  mvPosition.xy += vec2(e.x * x.x - e.y * x.y, e.x * x.y + e.y * x.x);
  vec3 L = (viewMatrix * vec4(normalize(uStar - c), 0.0)).xyz;
  vWay = vec3(L.x * x.x + L.y * x.y, -L.x * x.y + L.y * x.x, L.z); // the star, as the card lies
  vUv = (position.xy * 0.5 + 0.5 + vec2(mod(tile, 2.0), floor(tile / 2.0))) * 0.5;
  vTone = fract(aOwn.w);
  vHides = aOwn.z * smoothstep(${(NEAR * 0.35).toFixed(1)}, ${(NEAR * 1.6).toFixed(1)}, off);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uSheet;
uniform vec3 uDark, uLit;
varying vec2 vUv; varying vec3 vWay; varying float vHides, vTone;
#include <fog_pars_fragment>
void main() {
  vec4 s = texture2D(uSheet, vUv);
  float a = s.z * vHides;
  if (a < 0.004) discard;
  float k = clamp(dot(normalize(vec3((s.xy - 0.5) * 2.0, 0.42)), normalize(vWay)) * 0.62 + 0.38, 0.0, 1.0);
  float edge = (1.0 - smoothstep(0.1, 0.75, s.z)) * max(0.0, 0.35 - vWay.z) * 1.6; // thin at its edge, the star behind it
  gl_FragColor = vec4(mix(uDark, uLit, k * k * (0.55 + 0.45 * s.w) + edge * 0.5) * (0.8 + 0.4 * vTone), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** The banks `clouds` of a sector plan, in its sky's `colors`, its star at `starPos`: `bake(renderer)` draws what they are cut from. */
export function createClouds(clouds, colors, starPos) {
  const rng = createRng(clouds.length ? Math.round(clouds[0].radius * 1000) : 0).fork('banks'), at = [], own = [];
  clouds.forEach((c, bank) => {
    for (let i = 0; i < CARDS; i++) {
      const off = () => rng.range(-0.5, 0.5) * c.radius, wide = c.radius * rng.range(0.8, 1.2);
      at.push(c.pos[0] + off(), c.pos[1] + off() * 0.6, c.pos[2] + off(), wide);
      own.push(wide * 0.42, rng.range(-0.06, 0.06), c.opacity * THICK, rng.range(0, 0.99) + ((bank * CARDS + i) % 4));
    }
  });
  const geometry = new THREE.InstancedBufferGeometry().copy(billows.geometry), [a, b] = colors.map((c) => new THREE.Color(c));
  geometry.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  geometry.setAttribute('aOwn', new THREE.InstancedBufferAttribute(new Float32Array(own), 4));
  geometry.instanceCount = at.length / 4;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uSheet: { value: sheet.texture }, uTime: { value: 0 }, uStar: { value: new THREE.Vector3(...starPos) },
      uDark: { value: a.clone().multiplyScalar(DARK) }, uLit: { value: b.clone().multiplyScalar(LIT).add(a.clone().multiplyScalar(LIT_A)) },
    },
  });
  const object = new THREE.Mesh(geometry, material);
  object.frustumCulled = false;
  object.visible = clouds.length > 0;
  return {
    object, bake: drawBillows,
    update(time) { material.uniforms.uTime.value = time; },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
