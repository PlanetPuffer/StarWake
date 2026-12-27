// What an attack leaves in the air over the base, and the shield over it: columns of smoke leaning in the wind (one draw),
// and a dome of the game's own blue, clear in the middle and bright at its rim.
import * as THREE from 'three';
import { hash } from './parts.js';

const PUFFS = 15;
/** `columns`: [x, y, z, size], a column of smoke rising from each. `light`: { way, tone }, as it is lit; kept, and followed. */
export function createSmoke(columns, light, noise) {
  const quad = new THREE.PlaneGeometry(2, 2), n = columns.length * PUFFS, geo = new THREE.InstancedBufferGeometry(), at = [], look = [];
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  const far = [...columns].sort((a, b) => a[0] + a[2] - b[0] - b[2]); // seen from +x, +z: the farther first
  for (const [i, [x, y, z, size]] of far.entries()) for (let k = PUFFS - 1; k >= 0; k--) {
    const t = k / (PUFFS - 1), lean = t ** 1.5 * 62 * size, w = (3.4 + 17 * t ** 0.85) * size;
    at.push(x - lean + (hash(k, i) - 0.5) * w * 0.8, y + 82 * t * size, z - lean * 0.35 + (hash(k, i + 9) - 0.5) * w * 0.8, w); look.push(0.92 * (1 - t) ** 0.6 * Math.min(1, 0.4 + k), t, hash(k, i + 3) * 60);
  }
  geo.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); geo.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(look), 3)); geo.instanceCount = n;
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uNoise: { value: noise }, uSun: { value: light.way }, uTone: { value: light.tone } },
    vertexShader: 'attribute vec4 at; attribute vec3 look; varying vec2 vP; varying vec3 vLook, vSun; uniform vec3 uSun; void main() { vP = position.xy; vLook = look; vSun = (viewMatrix * vec4(uSun, 0.0)).xyz; vec4 v = viewMatrix * vec4(at.xyz, 1.0); v.xy += position.xy * at.w; gl_Position = projectionMatrix * v; }',
    fragmentShader: `uniform sampler2D uNoise; uniform vec3 uTone; varying vec2 vP; varying vec3 vLook, vSun;
      void main() { float r = length(vP), n = texture2D(uNoise, (vP * 1.5 + vLook.z) / 64.0 * 1.6).r, a = smoothstep(0.02, 0.42, (1.0 - r) * (0.55 + 1.9 * n) - 0.08) * vLook.x; if (a < 0.004) discard;
        float lit = 0.5 + 0.5 * dot(normalize(vec3(vP + (n - 0.45) * 1.4, sqrt(max(0.05, 1.0 - r * r)))), vSun);
        gl_FragColor = vec4(mix(mix(vec3(0.035, 0.03, 0.04), vec3(0.17, 0.15, 0.18), lit), mix(vec3(0.2, 0.18, 0.23), vec3(0.5, 0.45, 0.45), lit), vLook.y) * uTone, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 8;
  return mesh;
}
/** A shield dome of radius `R` standing at `at`. */
export function createDome([x, y, z], R) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(R, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vN, vV; varying float vUp; void main() { vN = normalMatrix * normal; vUp = normal.y; vec4 v = modelViewMatrix * vec4(position, 1.0); vV = v.xyz; gl_Position = projectionMatrix * v; }',
    fragmentShader: `varying vec3 vN, vV; varying float vUp;
      void main() { float rim = pow(max(1.0 - min(abs(dot(normalize(vN), normalize(vV))), 1.0), 0.0), 2.6), foot = 1.0 - smoothstep(0.0, 0.05, vUp);
        gl_FragColor = vec4(vec3(0.2, 0.62, 1.0) * (0.03 + 0.42 * rim + 0.3 * foot), 1.0); // as it is on Low too: light added to a picture in the screen's colours would be many times too much in them
      }`,
  }));
  mesh.position.set(x, y, z); mesh.renderOrder = 9;
  return mesh;
}
