// What the Bloom's soldiers and shield walkers, which hang on their fire, lay on the ground under them: a soft shadow, the light of that fire in the middle of it, and the grass pressed outward. One draw for all of them.
import * as THREE from 'three';

const VERTEX = `attribute vec4 aLight; varying vec2 vAt; varying vec4 vCast;
void main() { vAt = position.xz; vCast = aLight; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
const FRAGMENT = `varying vec2 vAt; varying vec4 vCast; uniform vec3 uColor;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  float d = length(vAt), out1 = max(0.0, 1.0 - d); if (out1 <= 0.0) discard;
  // Blades laid outward, pale side up and dark between, too fine to count from far off: there they are their middling tone.
  float a = atan(vAt.y, vAt.x) * 14.0, row = floor(a), slip = hash(vec2(row, vCast.w)), blade = hash(vec2(row, floor(d * 5.0 + slip * 3.0) + vCast.w)), thin = 1.0 - smoothstep(0.2, 0.9, fwidth(a));
  float across = abs(fract(a) - 0.5) * 2.0, laid = vCast.z * (1.0 - d * d) * smoothstep(0.1, 0.3, d), pale = laid * thin * step(0.55, blade) * (1.0 - across), dim = laid * mix(0.25, 0.5 * step(blade, 0.45), thin);
  float shadow = vCast.y * (1.0 - smoothstep(0.2, 1.0, d)), pool = vCast.x * (0.62 * exp(-d * d * 22.0) + 0.5 * out1 * out1);
  gl_FragColor = vec4(mix(uColor, vec3(0.62, 0.95, 0.25), 0.5 * exp(-d * d * 26.0)) * pool + vec3(0.17, 0.21, 0.08) * pale, clamp(shadow + dim * 0.6, 0.0, 0.85));
}`;

/** `count` of them at most, their fire of `color`, over the ground `high(x, z)`. */
export function createUnderlight(count, color, high) {
  const geometry = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), cast = new THREE.InstancedBufferAttribute(new Float32Array(4 * count), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aLight', cast);
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uColor: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -3000 });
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
