// Billows of gas or dust: soft cards that face the eye, each a piece of one baked picture (its shape, and which way its
// surface leans), so the star lights the side of it that is toward it. One mesh for all.
import * as THREE from 'three';
import { NOISE_GLSL } from '../../../src/render/glsl.js';

let sheets = {};
/** Four billows on one picture: the lean of each place (x, y), how thick it is, and its height. `kind`: round heads, dust, or veils. */
function billows(renderer, kind) {
  if (sheets[kind]) return sheets[kind].texture;
  const map = sheets[kind] = new THREE.WebGLRenderTarget(1024, 1024, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 vUv; ${NOISE_GLSL}
    float at(vec2 v) {
      vec2 tile = floor(v * 2.0), c = fract(v * 2.0) * 2.0 - 1.0; vec3 q = vec3(c, tile.x * 7.3 + tile.y * 13.1);
      ${kind === 'heads' ? `// a heap of balls, small ones on the great, and a little noise over them
      q.xy += 0.05 * vec2(snoise(q * 3.0), snoise(q * 3.0 + 9.0)) + 0.02 * vec2(snoise(q * 8.0), snoise(q * 8.0 + 9.0)); float s = 0.0;
      for (int i = 0; i < 46; i++) { float k = float(i) + tile.x * 61.0 + tile.y * 137.0, a = fract(sin(k * 12.99) * 43758.5) * 6.2832, r = (i < 8 ? 0.42 : 0.72) * sqrt(fract(sin(k * 78.23) * 43758.5)), R = i < 8 ? 0.34 : 0.10 + 0.13 * fract(sin(k * 39.4) * 43758.5);
        vec2 o = q.xy - r * vec2(cos(a), sin(a) * 0.8); float d = 1.0 - dot(o, o) / (R * R); if (d > 0.0) { float z = R * sqrt(d) + 0.30 * (1.0 - r); s = max(s, z) + 0.05 * min(s, z) * d; } }
      return s * 1.5 + (0.07 * snoise(q * 4.0) + 0.02 * snoise(q * 11.0)) * smoothstep(0.0, 0.3, s);`
    : kind === 'dust' ? `return fbm(q * 1.4, 6) * 0.8 + 0.55 - 1.25 * dot(c, c);`
    : `return fbm(vec3(q.x * 0.8, q.y * 2.6 + 0.5 * snoise(vec3(q.x * 1.2, 0.0, q.z)), q.z), 5) * 0.7 + 0.5 - 1.2 * dot(c, c);`}
    }
    void main() { float e = 1.0 / 512.0, h = at(vUv), a = smoothstep(0.0, ${kind === 'heads' ? '0.95' : '1.1'}, h); vec2 c = abs(fract(vUv * 2.0) * 2.0 - 1.0); a *= smoothstep(1.0, 0.8, max(c.x, c.y));
      gl_FragColor = vec4(clamp(0.5 + vec2(h - at(vUv + vec2(e, 0.0)), h - at(vUv + vec2(0.0, e))) * ${kind === 'heads' ? '9.0' : '5.0'}, 0.0, 1.0), a, clamp(h, 0.0, 1.0)); }` }));
  mesh.frustumCulled = false;
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(map); renderer.render(mesh, new THREE.OrthographicCamera()); renderer.setRenderTarget(was);
  return map.texture;
}

/** `cards` ([{ pos, w, h, roll, alpha, tone, drift }]) drawn as billows: `dark` in their shade, `lit` toward `star`, seen from `near` on. */
export function createPuffs(renderer, cards, { kind = 'heads', dark, lit, star, near = 60, rim = 1 }) {
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2)), n = cards.length, at = new Float32Array(n * 4), own = new Float32Array(n * 4);
  cards.forEach((c, i) => { at.set([...c.pos, c.w], i * 4); own.set([c.h, c.roll, c.alpha, c.tone + Math.floor((i * 0.618 % 1) * 4)], i * 4); });
  g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 4)); g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(own, 4)); g.instanceCount = n;
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uSheet: { value: null }, uDark: { value: new THREE.Color(...dark) }, uLit: { value: new THREE.Color(...lit) }, uStar: { value: new THREE.Vector3(...star) }, uNear: { value: near }, uTime: { value: 0 }, uRim: { value: rim } },
    vertexShader: `attribute vec4 aAt, aOwn; uniform vec3 uStar; uniform float uNear, uTime; varying vec2 vUv; varying vec4 vWay; varying float vA, vTone;
      #include <fog_pars_vertex>
      void main() {
        vec3 c = aAt.xyz + vec3(sin(uTime * 0.05 + aOwn.y * 9.0), 0.3 * sin(uTime * 0.035 + aOwn.y * 5.0), cos(uTime * 0.045 + aOwn.y * 7.0)) * 14.0;
        vec4 mvPosition = viewMatrix * vec4(c, 1.0); float t = aOwn.y * 6.2832 + uTime * 0.004, tile = floor(aOwn.w); vec2 at = position.xy, x = vec2(cos(t), sin(t));
        float off = length(mvPosition.xyz); vec2 s = vec2(aAt.w, aOwn.x);
        vec2 e = at * s; mvPosition.xy += vec2(e.x * x.x - e.y * x.y, e.x * x.y + e.y * x.x);
        vec3 L = (viewMatrix * vec4(normalize(uStar - c), 0.0)).xyz; vWay = vec4(L.x * x.x + L.y * x.y, -L.x * x.y + L.y * x.x, L.z, 0.0);
        vUv = (at * 0.5 + 0.5 + vec2(mod(tile, 2.0), floor(tile / 2.0))) * 0.5; vTone = fract(aOwn.w);
        vA = aOwn.z * smoothstep(uNear * 0.35, uNear * 1.6, off);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D uSheet; uniform vec3 uDark, uLit; uniform float uRim; varying vec2 vUv; varying vec4 vWay; varying float vA, vTone;
      #include <fog_pars_fragment>
      void main() {
        vec4 s = texture2D(uSheet, vUv); float a = s.z * vA; if (a < 0.004) discard;
        vec3 n = normalize(vec3((s.xy - 0.5) * 2.0, 0.42)); float k = clamp(dot(n, normalize(vWay.xyz)) * 0.62 + 0.38, 0.0, 1.0);
        float edge = (1.0 - smoothstep(0.1, 0.75, s.z)) * max(0.0, 0.35 - vWay.z) * uRim; // thin at its edge, the star behind it
        gl_FragColor = vec4(mix(uDark, uLit, k * k * (0.55 + 0.45 * s.w) + edge * 0.5) * (0.8 + 0.4 * vTone), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  material.uniforms.uSheet.value = billows(renderer, kind);
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  return { object: mesh, update(time) { material.uniforms.uTime.value = time; }, dispose() { g.dispose(); material.dispose(); } };
}
