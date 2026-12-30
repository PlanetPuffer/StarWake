// The smoke of the Breaking Shore's chimneys: soft puffs that face the eye, rising and leaning with the wind, thinner as they
// go. One draw, worked out on the GPU but for their order, the farthest first.
import * as THREE from 'three';
import { HELD_GLSL, VOLUME_GLSL } from '../roguenoise.js';
import { LIGHT_GLSL } from './light.js';

const PUFFS = 7, LIFE = 26, RISE = 7, WIND = 9; // of each chimney; how long one lasts, how fast it rises and how fast the wind takes it

/** `smokes`: [x, y, z, size] each, and `ago()`, how long it has burnt (s), if it is a wreck and not a chimney: thicker and darker; the wind along the unit way [x, z]. `object`, `update(time, camera)`. `uniforms` as buildShoreGround's. */
export function createShoreSmoke(smokes, [wx, wz], uniforms) {
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), count = smokes.length * PUFFS;
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  const at = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage), look = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aAt', at); // where, and how wide
  g.setAttribute('aLook', look); // its seed, how thick it is, and how light
  g.instanceCount = count;
  const object = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
attribute vec4 aAt;
attribute vec3 aLook;
varying vec2 vOn;
varying vec3 vLook;
varying vec3 vAt;
void main() {
  vOn = position.xy * 2.0; vLook = aLook; vAt = aAt.xyz;
  float a = aLook.x * 40.0, c = cos(a), s = sin(a);
  vec4 mid = viewMatrix * vec4(aAt.xyz, 1.0);
  mid.xy += mat2(c, s, -s, c) * position.xy * aAt.w;
  gl_Position = projectionMatrix * mid;
}`,
    fragmentShader: /* glsl */ `
varying vec2 vOn;
varying vec3 vLook;
varying vec3 vAt;
uniform vec3 uSunWay;
uniform float uTime;
${VOLUME_GLSL}
${HELD_GLSL}
${LIGHT_GLSL}
void main() {
  float f = fbm(vec3(vOn * 1.6 + vLook.x * 17.0, vLook.x * 9.0 + uTime * 0.05)), a = smoothstep(1.0, 0.2, length(vOn) + (0.45 - f) * 1.4) * vLook.y;
  if (a < 0.004) discard;
  gl_FragColor = vec4(held(hazed(vec3(0.52, 0.52, 0.56) * vLook.z * (0.7 + 0.6 * f) * (OVER + SUN * 0.4), vAt)), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  }));
  object.name = 'shore smoke';
  object.frustumCulled = false;
  object.renderOrder = 60; // over the sky
  const puffs = Array.from({ length: count }, (_, i) => ({ from: smokes[Math.floor(i / PUFFS)], start: ((i % PUFFS) + ((i * 0.381966) % 1) * 0.6) / PUFFS, seed: (i * 0.618034) % 1, x: 0, y: 0, z: 0, age: 0, far: 0 }));
  const farther = (a, b) => b.far - a.far;
  return {
    object,
    update(time, camera) {
      const eye = camera.position;
      for (const p of puffs) {
        const [x, y, z, size] = p.from, t = (p.age = (time / LIFE + p.start) % 1) * LIFE, lean = WIND * t * Math.min(1, 0.35 + t * 0.05);
        p.x = x + wx * lean + size * 5 * Math.sin(p.seed * 20 + t * 0.3) * p.age;
        p.y = y + RISE * t;
        p.z = z + wz * lean;
        p.far = (p.x - eye.x) ** 2 + (p.y - eye.y) ** 2 + (p.z - eye.z) ** 2;
      }
      puffs.sort(farther);
      for (let i = 0; i < count; i++) {
        const p = puffs[i];
        const lit = p.age * LIFE <= (p.from[4]?.() ?? Infinity); // (one of a wreck that does not burn yet has no width: nothing of it is painted)
        at.setXYZW(i, p.x, p.y, p.z, lit ? p.from[3] * (9 + 62 * p.age) : 0);
        look.setXYZ(i, p.seed, (p.from[4] ? 0.85 : 0.34) * Math.min(1, p.age * 8) * (1 - p.age), p.from[4] ? 0.07 : 1);
      }
      at.needsUpdate = look.needsUpdate = true;
    },
  };
}
