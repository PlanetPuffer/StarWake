// The fire that crosses between two armies as it is drawn (the ground war design, §3c; where it goes is warline.js): bursts of long
// bright rounds, blue one way and orange the other, a flash where each leaves and where each lands. One draw, moved by its shader: a
// burst is written once, as it begins. Only drawn: a round is gone before it comes near you, and softer than the shots that can hit you.
import * as THREE from 'three';
import { ROUNDS } from './warline.js';

const BURSTS = 60;               // in the air or fading at once
const QUADS = ROUNDS + 2;        // of a burst: its rounds, the flash they leave with and the one they land with
const LIT = Object.freeze({ compact: [0.2, 0.42, 1.5], hegemony: [1.5, 0.62, 0.13] }); // each navy's light
const BRIGHT = 1.6;              // how much brighter than that a round is

const VERTEX = /* glsl */ `
attribute float aWhat;  // which round of its burst; ${ROUNDS} the flash they leave with, ${ROUNDS + 1} the one they land with
attribute vec4 aFrom, aTo, aHow; // where from, and when; where to, and how high it arcs; its rounds, the s between two, the s one flies, and whose it is
uniform float uTime;
uniform vec3 uLit[2];
varying vec2 vP;
varying vec3 vColor;
varying float vRound;
void main() {
  float age = uTime - aFrom.w, share = 0.0;
  vec3 at = aFrom.xyz, up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
  vec2 size = vec2(1.0);
  vP = position.xy * 2.0;
  vRound = 0.0;
  if (aWhat < ${ROUNDS}.0 - 0.5) {
    float t = (age - aWhat * aHow.y) / aHow.z;
    if (aWhat < aHow.x - 0.5 && t > 0.0 && t < 1.0) {
      vec3 way = aTo.xyz - aFrom.xyz;
      at += way * t + vec3(0.0, 4.0 * aTo.w * t * (1.0 - t), 0.0);
      up = normalize(way + vec3(0.0, 4.0 * aTo.w * (1.0 - 2.0 * t), 0.0));
      right = normalize(cross(up, cameraPosition - at) + vec3(1e-5, 0.0, 0.0));
      float far = distance(at, cameraPosition);
      size = vec2(max(3.4, far * 0.011), max(15.0, far * 0.04));
      share = smoothstep(26.0, 60.0, far) * min(1.0, 14.0 * min(t, 1.0 - t));
      vRound = 1.0;
    }
  } else {
    float gone = aWhat > ${ROUNDS}.5 ? age - aHow.z : age, since = gone - aHow.y * clamp(floor(gone / aHow.y), 0.0, aHow.x - 1.0); // since the last of them left, or landed
    if (aWhat > ${ROUNDS}.5) { at = aTo.xyz + vec3(0.0, 1.5, 0.0); size = vec2(12.0); share = 0.5 * exp(-max(since, 0.0) * 9.0); }
    else { size = vec2(9.0); share = 0.5 * exp(-max(since, 0.0) * 18.0); }
    share *= step(0.0, gone) * smoothstep(20.0, 60.0, distance(at, cameraPosition));
  }
  float far = distance(at, cameraPosition);
  vColor = uLit[int(aHow.w + 0.5)] * share * exp(-far * far * 5.0e-7);
  gl_Position = share > 0.004 ? projectionMatrix * viewMatrix * vec4(at + right * position.x * size.x + up * position.y * size.y, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAGMENT = /* glsl */ `
varying vec2 vP;
varying vec3 vColor;
varying float vRound;
void main() {
  float d = mix(dot(vP, vP), vP.x * vP.x + vP.y * vP.y * vP.y * vP.y, vRound), halo = max(0.0, exp(-d * 4.5) - 0.0111), core = exp(-d * 22.0);
  if (halo <= 0.0) discard;
  gl_FragColor = vec4(vColor * ${BRIGHT.toFixed(2)} * halo + dot(vColor, vec3(0.6)) * vec3(0.9, 0.85, 0.8) * core, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The fire between the lines of `sides` (theirs of `k` 0 and 1) in `root`: `begin(burst)` (warline.js `fired`) and `update(time)`. */
export function createWarFire(root, sides) {
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), n = BURSTS * QUADS;
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('aWhat', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, i) => i % QUADS), 1));
  const [from, to, how] = ['aFrom', 'aTo', 'aHow'].map((name) => {
    const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute(name, a);
    return a;
  });
  for (let i = 0; i < n; i++) { from.setW(i, -1e3); how.setXYZW(i, 0, 1, 1, 0); }
  g.instanceCount = n;
  const uniforms = { uTime: { value: 0 }, uLit: { value: sides.map((side) => new THREE.Vector3(...LIT[side])) } };
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
  mesh.name = 'war fire';
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  root.add(mesh);
  let next = 0;
  return {
    begin(b) {
      const first = next * QUADS;
      next = (next + 1) % BURSTS;
      for (let i = first; i < first + QUADS; i++) {
        from.setXYZW(i, b.from.x, b.from.y, b.from.z, b.at);
        to.setXYZW(i, b.to.x, b.to.y, b.to.z, b.lift);
        how.setXYZW(i, b.rounds, b.gap, b.takes, b.k);
      }
      for (const a of [from, to, how]) { a.addUpdateRange(first * 4, QUADS * 4); a.needsUpdate = true; }
    },
    update(time) { uniforms.uTime.value = time; },
  };
}
