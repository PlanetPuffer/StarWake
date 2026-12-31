// What the Bloom's soldiers and shield walkers, which hang on their fire, lay on the ground under them: a soft shadow, the light of that fire in the middle of it, and the grass pressed outward. One draw for all of them.
import * as THREE from 'three';
import { LAMPS } from './base/skin.js';

const VERTEX = `attribute vec4 aLight; varying vec2 vAt, vOn; varying vec4 vCast;
void main() { vec4 on = instanceMatrix * vec4(position, 1.0); vAt = position.xz; vOn = on.xz; vCast = aLight; vec4 seen = modelViewMatrix * on; float off = length(seen.xyz); seen.xyz *= 1.0 - min(0.5, 0.4 / off + 0.004); gl_Position = projectionMatrix * seen; } // (a little nearer the eye than the ground, by so little that no more than the very foot of what stands on it is covered, from however far)`;
const FRAGMENT = `varying vec2 vAt, vOn; varying vec4 vCast; uniform vec3 uColor; uniform float uLamps;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
void main() {
  float d = length(vAt); if (d >= 1.0) discard;
  vec2 way = vAt / max(d, 1e-3); float cloudy = noise(vOn * 0.3);
  // The grass pressed flat about it and shining, no brighter by night than the ground is, in drifts that lie where the ground has them (it passes over them, they do not go with it), combed outward so finely that it is seen from close by only.
  float strokes = mix(1.0, 0.55 + 0.9 * noise(way * 34.0 + vAt * 2.0 + vCast.w), 1.0 - smoothstep(0.01, 0.04, fwidth(d)));
  float laid = 0.6 * vCast.z * smoothstep(0.42, 0.66, d) * (1.0 - smoothstep(0.7, 1.0, d)) * strokes * smoothstep(0.35, 0.75, cloudy);
  // Its shadow, and in the middle of that its fire's light, gone well inside it.
  float shadow = vCast.y * (1.0 - smoothstep(0.34, 0.92, d + 0.16 * (cloudy - 0.5))), wide = 0.4 * exp(-d * d * 13.0), hot = 0.55 * exp(-d * d * 55.0);
  gl_FragColor = vec4((uColor * wide + vec3(0.6, 0.9, 0.25) * hot) * vCast.x + vec3(0.30, 0.42, 0.17) * (1.0 - 0.6 * uLamps) * laid, max(shadow, laid));
}`;

/** `count` of them at most, their fire of `color`, over the ground `high(x, z)`. */
export function createUnderlight(count, color, high) {
  const geometry = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), cast = new THREE.InstancedBufferAttribute(new Float32Array(4 * count), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aLight', cast);
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uColor: { value: new THREE.Color(color) }, uLamps: LAMPS }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const mesh = new THREE.InstancedMesh(geometry, material, count), m = new THREE.Matrix4(), x3 = new THREE.Vector3(), y3 = new THREE.Vector3(), z3 = new THREE.Vector3();
  mesh.name = 'bloom underlight';
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    /** One under what is at `x`, `z`, turned `yaw`, `wide` and `long` from its middle: how strong its `fire`, its `shadow` and the `pressed` grass are; `salt`: its own. */
    put(x, z, yaw, wide, long, fire, shadow, pressed, salt) {
      if (n >= count) return;
      const s = Math.sin(yaw), c = Math.cos(yaw), w = wide * 0.6, l = long * 0.6, a = high(x - c * w, z + s * w), b = high(x + c * w, z - s * w), f = high(x - s * l, z - c * l), g = high(x + s * l, z + c * l);
      x3.set(c * wide, (b - a) / 1.2, -s * wide); z3.set(s * long, (g - f) / 1.2, c * long);
      m.makeBasis(x3, y3.crossVectors(z3, x3).normalize(), z3).setPosition(x, Math.max(high(x, z), (a + b) / 2, (f + g) / 2) + 0.3, z);
      mesh.setMatrixAt(n, m);
      cast.setXYZW(n++, fire, shadow, pressed, salt % 50);
    },
    end() {
      if (n === 0) mesh.setMatrixAt(0, m.makeScale(0, 0, 0));
      mesh.count = Math.max(1, n);
      mesh.instanceMatrix.needsUpdate = cast.needsUpdate = true;
    },
    dispose() { geometry.dispose(); material.dispose(); mesh.dispose(); },
  };
}
