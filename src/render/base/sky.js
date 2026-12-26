// The sky over the base, drawn once and looked up after, and the cloud that lies in its valley.
import * as THREE from 'three';
import { BAKED } from './skin.js';

const HASH = /* glsl */ `
  float hh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return vn(p) * 0.5 + vn(p * 2.03 + 7.1) * 0.25 + vn(p * 4.1 + 3.7) * 0.125 + vn(p * 8.3 + 1.9) * 0.0625; }`;

/** How the baked sky lies in its picture: round by angle, up from just under the horizon, finest there. */
const LOW = -0.12, SPAN = 1.7, BEND = 1.7;
/** The sky from the plateau, drawn once into a picture: towers of cloud along the horizon, thin high cloud, and the ringed neighbour the planet goes round with. */
export function createSky(horizon, sunDir, most) {
  const map = new THREE.WebGLRenderTarget(Math.min(8192, most), 1536, { depthBuffer: false });
  const fragment = /* glsl */ `
      uniform vec3 uHorizon, uMoon;
      ${HASH}
      float tower(vec2 p) { // how thick the cloud is at (round, up), both in radians
        float base = fbm(vec2(p.x * 3.1, 2.0)), top = 0.02 + 0.3 * smoothstep(0.3, 0.72, base);
        float puff = fbm(vec2(p.x * 15.0, p.y * 24.0)) + 0.45 * fbm(vec2(p.x * 46.0, p.y * 70.0) + 4.0);
        return smoothstep(-0.03, 0.06, top * (0.35 + 1.05 * puff) - p.y) * smoothstep(-0.01, 0.035, p.y);
      }
      vec3 clouded(vec3 c, vec2 p, float up) { // c with the clouds over it at p
        float high = smoothstep(0.42, 0.75, fbm(vec2(p.x * 2.2 + p.y * 5.0, p.y * 17.0))) * smoothstep(0.05, 0.3, up);
        c = mix(c, vec3(0.6, 0.55, 0.64), high * 0.5);
        float thick = p.y < 0.63 ? tower(p) : 0.0; // none stands higher
        if (thick > 0.0) {
          float shade = clamp(0.5 + 1.5 * (thick - tower(p + vec2(-0.022, 0.02))) + 1.3 * p.y, 0.0, 1.0);
          float lump = fbm(vec2(p.x * 24.0, p.y * 36.0));
          vec3 cloud = mix(vec3(0.3, 0.29, 0.47), vec3(0.8, 0.69, 0.61), smoothstep(0.2, 0.95, shade * 0.6 + lump * 0.75) * smoothstep(-0.03, 0.075, p.y));
          c = mix(c, mix(uHorizon, cloud, smoothstep(-0.012, 0.03, p.y)), thick * 0.95);
        }
        return c;
      }
      void main() {
        float turn = (vAt.x - 0.5) * 6.2831853, rise = ${LOW} + ${SPAN} * pow(max(vAt.y, 0.0), ${BEND}); vec3 d = vec3(sin(turn) * cos(rise), sin(rise), -cos(turn) * cos(rise)); float up = max(d.y, 0.0);
        vec3 c = mix(uHorizon, vec3(0.15, 0.24, 0.54), 1.0 - exp(-up * 9.0));
        c = mix(c, vec3(0.04, 0.09, 0.32), smoothstep(0.12, 0.75, up));
        vec3 r = normalize(cross(uMoon, vec3(0.0, 1.0, 0.0))), t = cross(r, uMoon); vec2 q = vec2(dot(d, r), dot(d, t)); // the neighbour
        if (dot(d, uMoon) > 0.0) {
          float R = 0.075, l = length(q); vec2 e = mat2(0.94, 0.34, -0.34, 0.94) * q; float ring = length(e * vec2(1.0, 4.6)), band = smoothstep(0.1, 0.104, ring) * (1.0 - smoothstep(0.152, 0.158, ring)) * (0.55 + 0.45 * sin(ring * 420.0));
          float face = 1.0 - smoothstep(R - 0.0015, R, l), lit = smoothstep(-0.25, 0.9, dot(vec3(q / R, sqrt(max(0.0, 1.0 - l * l / (R * R)))), normalize(vec3(-0.75, 0.35, 0.5))));
          float clear = 0.7 * smoothstep(0.0, 0.1, d.y);
          c = mix(c, c * 0.72 + vec3(0.62, 0.5, 0.5) * lit * (0.85 + 0.15 * sin(e.y * 190.0 + 3.0 * vn(e * 40.0))), face * clear);
          c = mix(c, c + vec3(0.42, 0.34, 0.36), band * (1.0 - face * step(0.0, e.y)) * clear);
        }
        vec2 p = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0)));
        c = mix(clouded(c, p, up), clouded(c, p - vec2(6.2831853, 0.0), up), smoothstep(2.5, 3.1415, p.x)); // behind, where the round closes, one end passes into the other
        gl_FragColor = vec4(sqrt(c), 1.0);
      }`;
  const uniforms = { uHorizon: { value: horizon.clone() }, uMoon: { value: new THREE.Vector3(-0.16, 0.098, -0.98).normalize() } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(5900, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uSky: { value: map.texture }, uSun: { value: sunDir } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uSky; uniform vec3 uSun; varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir); float s = max(dot(d, uSun), 0.0);
        vec3 c = textureLod(uSky, vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, pow(clamp((asin(clamp(d.y, -1.0, 1.0)) - ${LOW}) / ${SPAN}, 0.0, 1.0), ${1 / BEND})), 0.0).rgb;
        gl_FragColor = vec4(c * c + vec3(1.0, 0.85, 0.66) * (pow(s, 900.0) * 3.0 + pow(s, 10.0) * 0.16), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 5; // after all that is solid: only where it shows
  mesh.frustumCulled = false;
  return { map, fragment, uniforms, mesh };
}

/** Cloud lying in the valley: level sheets, thin where the land comes through them. */
export function createMist(terrain, horizon, noise) {
  const group = new THREE.Group(), N = 90, S = 46, color = horizon.clone().lerp(new THREE.Color(1, 0.95, 0.95), 0.35);
  for (const [y, thick] of [[36, 0.8], [56, 0.6], [78, 0.4]]) {
    const pos = [], a = [], index = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = (i - N / 2) * S, z = (j - N / 2) * S, d = Math.hypot(x, z); pos.push(x, y, z); a.push(thick * Math.min(1, Math.max(0, (y + 8 - terrain.heightAt(x, z)) / 34)) * Math.min(1, Math.max(0, (d - 420) / 160)) * Math.min(1, Math.max(0, (2050 - d) / 500))); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = j * (N + 1) + i, n = N + 1; if (a[v] + a[v + 1] + a[v + n] + a[v + n + 1] > 0) index.push(v, v + n, v + 1, v + 1, v + n, v + n + 1); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('a', new THREE.Float32BufferAttribute(a, 1));
    g.setIndex(index);
    group.add(new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uColor: { value: color }, uFar: { value: horizon.clone() }, uNoise: { value: noise } },
      vertexShader: 'attribute float a; varying float vA; varying vec3 vP, vV; void main() { vA = a; vP = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vV = v.xyz; gl_Position = projectionMatrix * v; }',
      fragmentShader: `uniform vec3 uColor, uFar; varying float vA; varying vec3 vP, vV; ${BAKED}
        void main() { float w = length(fwidth(vP.xz)), n = fbm(vP.xz * 0.0045 + vP.y, w * 0.0045) + 0.5 * fbm(vP.xz * 0.016 + vP.y * 2.0, w * 0.016); gl_FragColor = vec4(mix(uColor, uFar, smoothstep(500.0, 1500.0, length(vV))), vA * smoothstep(0.42, 0.95, n));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })));
  }
  return group;
}
