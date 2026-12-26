// The sky over the base and the cloud that lies in its valley. What is dear of the sky, where its clouds lie and how they turn to the light
// from either side, is drawn once and looked up after; its colours are put on as it is seen, so it goes with the hour for nothing.
import * as THREE from 'three';
import { HOME } from '../../gen/homesystem.js';
import { BAKED } from './skin.js';

const HASH = /* glsl */ `
  float hh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p) { return vn(p) * 0.5 + vn(p * 2.03 + 7.1) * 0.25 + vn(p * 4.1 + 3.7) * 0.125 + vn(p * 8.3 + 1.9) * 0.0625; }`;

/** How the baked sky lies in its picture: round by angle, up from just under the horizon, finest there. */
const LOW = -0.12, SPAN = 1.7, BEND = 1.7;
const { giant } = HOME, num = (v) => v.toFixed(5), vec = (hex) => { const c = new THREE.Color(hex); return `vec3(${[c.r, c.g, c.b].map(num)})`; };
/** The sky from the plateau: towers of cloud along the horizon, thin high cloud, stars, and the ringed giant the planet goes round. */
export function createSky(most) {
  const map = new THREE.WebGLRenderTarget(Math.min(8192, most), 1536, { depthBuffer: false });
  const fragment = /* glsl */ `
      ${HASH}
      float tower(vec2 p) { // how thick the cloud is at (round, up), both in radians
        float base = fbm(vec2(p.x * 3.1, 2.0)), top = 0.02 + 0.3 * smoothstep(0.3, 0.72, base);
        float puff = fbm(vec2(p.x * 15.0, p.y * 24.0)) + 0.45 * fbm(vec2(p.x * 46.0, p.y * 70.0) + 4.0);
        return smoothstep(-0.03, 0.06, top * (0.35 + 1.05 * puff) - p.y) * smoothstep(-0.01, 0.035, p.y);
      }
      vec4 clouded(vec2 p, float up) { // its cloud, how far that is lit from the left and from the right, and the high cloud
        float high = smoothstep(0.42, 0.75, fbm(vec2(p.x * 2.2 + p.y * 5.0, p.y * 17.0))) * smoothstep(0.05, 0.3, up), thick = p.y < 0.63 ? tower(p) : 0.0; // none stands higher
        if (thick <= 0.0) return vec4(0.0, 0.0, 0.0, high);
        float lump = fbm(vec2(p.x * 24.0, p.y * 36.0)); vec2 shade = clamp(0.5 + 1.5 * (thick - vec2(tower(p + vec2(-0.022, 0.02)), tower(p + vec2(0.022, 0.02)))) + 1.3 * p.y, 0.0, 1.0);
        return vec4(thick * 0.95, smoothstep(0.2, 0.95, shade * 0.6 + lump * 0.75) * smoothstep(-0.03, 0.075, p.y), high);
      }
      void main() {
        float turn = (vAt.x - 0.5) * 6.2831853, rise = ${LOW} + ${SPAN} * pow(max(vAt.y, 0.0), ${BEND}); vec3 d = vec3(sin(turn) * cos(rise), sin(rise), -cos(turn) * cos(rise)); float up = max(d.y, 0.0);
        vec2 p = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0)));
        gl_FragColor = mix(clouded(p, up), clouded(p - vec2(6.2831853, 0.0), up), smoothstep(2.5, 3.1415, p.x)); // behind, where the round closes, one end passes into the other
      }`;
  const tone = () => ({ value: new THREE.Color() }), uniforms = { uSky: { value: map.texture }, uSun: { value: new THREE.Vector3() }, uHorizon: tone(), uMid: tone(), uTop: tone(), uHigh: tone(), uLit: tone(), uDark: tone(), uGlow: tone(), uUp: { value: 1 }, uStars: { value: 0 }, uTurn: { value: 0 } };
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(5900, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D uSky; uniform vec3 uSun, uHorizon, uMid, uTop, uHigh, uLit, uDark, uGlow; uniform float uUp, uStars, uTurn; varying vec3 vDir;
      const vec3 GIANT = vec3(${giant.way.map(num)}); const float R = ${num(giant.size)};
      float hash(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      vec3 stars(vec3 d) { // they go round with the sun; one to a cell at most
        float s = sin(uTurn), c = cos(uTurn); vec3 axis = vec3(${num(Math.sin(HOME.star.noon.azimuth) * -Math.cos(HOME.star.pole))}, ${num(Math.sin(HOME.star.pole))}, ${num(-Math.cos(HOME.star.noon.azimuth) * Math.cos(HOME.star.pole))}); d = d * c + cross(axis, d) * s + axis * dot(axis, d) * (1.0 - c);
        vec3 p = d * 130.0, id = floor(p); float h = hash(id); if (h < 0.94) return vec3(0.0);
        vec3 at = id + 0.3 + 0.4 * vec3(hash(id + 7.0), hash(id + 13.0), hash(id + 29.0)); float w = max(length(fwidth(d)) * 130.0, 0.05), size = fract(h * 977.0);
        return mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.7), hash(id + 41.0)) * exp(-dot(p - at, p - at) / (w * w)) * (0.3 + 1.2 * pow(size, 5.0));
      }
      void main() {
        vec3 d = normalize(vDir); float s = max(dot(d, uSun), 0.0), up = max(d.y, 0.0), rise = asin(clamp(d.y, -1.0, 1.0));
        vec3 c = mix(mix(uHorizon, uMid, 1.0 - exp(-up * 9.0)), uTop, smoothstep(0.12, 0.75, up));
        c += uGlow * exp(-up * 7.0) * pow(0.5 + 0.5 * dot(normalize(d.xz + 1e-5), normalize(uSun.xz)), 4.0);
        float clear = smoothstep(0.0, 0.1, d.y), solid = 0.0;
        if (dot(d, GIANT) > ${num(Math.cos(giant.size * 2.3))}) {
          vec3 r = normalize(cross(GIANT, vec3(0.0, 1.0, 0.0))), t = cross(r, GIANT); vec2 q = vec2(dot(d, r), dot(d, t)), e = mat2(${num(Math.cos(giant.rings.turn))}, ${num(Math.sin(giant.rings.turn))}, ${num(-Math.sin(giant.rings.turn))}, ${num(Math.cos(giant.rings.turn))}) * q;
          float l = length(q), ring = length(e * vec2(1.0, ${num(giant.rings.flat)})) / R, band = smoothstep(${num(giant.rings.from)}, ${num(giant.rings.from + 0.05)}, ring) * (1.0 - smoothstep(${num(giant.rings.to - 0.06)}, ${num(giant.rings.to)}, ring)) * (0.55 + 0.45 * sin(ring * 31.5)), face = 1.0 - smoothstep(R - 0.0015, R, l), h = sqrt(max(0.0, 1.0 - l * l / (R * R)));
          vec3 n = (r * q.x + t * q.y) / R - GIANT * h; float lit = smoothstep(-0.12, 0.7, dot(n, uSun)), belt = 0.5 + 0.5 * sin(e.y * 190.0 + 1.4 * sin(e.x * 60.0));
          vec3 body = mix(mix(${vec(giant.colors[0])}, ${vec(giant.colors[1])}, belt), ${vec(giant.colors[2])}, smoothstep(0.8, 1.0, belt) * 0.6);
          float dim = mix(0.72, 0.55, uStars); solid = face * clear * uStars; // by day the air lies before it
          c = mix(c, c * dim + body * (lit * mix(0.8, 1.25, uStars) + 0.03 * uStars), face * clear * mix(0.7, 1.0, uStars));
          c += ${vec(giant.ring)} * mix(0.6, 0.42, uStars) * band * (1.0 - face * step(0.0, e.y)) * clear;
        }
        if (uStars > 0.0) c += stars(d) * uStars * (1.0 - solid) * smoothstep(0.02, 0.2, d.y);
        vec4 m = textureLod(uSky, vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, pow(clamp((rise - ${LOW}) / ${SPAN}, 0.0, 1.0), ${1 / BEND})), 0.0);
        c = mix(c, uHigh, m.a * 0.5);
        float side = smoothstep(-0.6, 0.6, dot(vec2(-d.z, d.x), uSun.xz)); // which hand the sun is on
        c = mix(c, mix(uHorizon, mix(uDark, uLit, mix(m.g, m.b, side)), smoothstep(-0.012, 0.03, rise)), m.r);
        gl_FragColor = vec4(c + vec3(1.0, 0.85, 0.66) * (pow(s, 900.0) * 3.0 + pow(s, 10.0) * 0.16) * uUp, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 5; // after all that is solid: only where it shows
  mesh.frustumCulled = false;
  /** Its colours in the light `l` (hours.js) at `hour`. */
  function paint(l, hour) {
    for (const [name, c] of [['uHorizon', l.horizon], ['uMid', l.mid], ['uTop', l.top], ['uHigh', l.high], ['uLit', l.lit], ['uDark', l.dark], ['uGlow', l.glow]]) uniforms[name].value.copy(c);
    uniforms.uSun.value.copy(l.sun); uniforms.uUp.value = l.up; uniforms.uStars.value = l.stars; uniforms.uTurn.value = (hour / 24) * Math.PI * 2;
  }
  return { map, fragment, mesh, paint };
}

/** Cloud lying in the valley: level sheets, thin where the land comes through them. */
export function createMist(terrain, noise) {
  const group = new THREE.Group(), N = 90, S = 46, color = new THREE.Color(), far = new THREE.Color();
  for (const [y, thick] of [[36, 0.8], [56, 0.6], [78, 0.4]]) {
    const pos = [], a = [], index = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = (i - N / 2) * S, z = (j - N / 2) * S, d = Math.hypot(x, z); pos.push(x, y, z); a.push(thick * Math.min(1, Math.max(0, (y + 8 - terrain.heightAt(x, z)) / 34)) * Math.min(1, Math.max(0, (d - 420) / 160)) * Math.min(1, Math.max(0, (2050 - d) / 500))); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const v = j * (N + 1) + i, n = N + 1; if (a[v] + a[v + 1] + a[v + n] + a[v + n + 1] > 0) index.push(v, v + n, v + 1, v + 1, v + n, v + n + 1); }
    const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('a', new THREE.Float32BufferAttribute(a, 1));
    g.setIndex(index);
    group.add(new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uColor: { value: color }, uFar: { value: far }, uNoise: { value: noise } },
      vertexShader: 'attribute float a; varying float vA; varying vec3 vP, vV; void main() { vA = a; vP = position; vec4 v = modelViewMatrix * vec4(position, 1.0); vV = v.xyz; gl_Position = projectionMatrix * v; }',
      fragmentShader: `uniform vec3 uColor, uFar; varying float vA; varying vec3 vP, vV; ${BAKED}
        void main() { float w = length(fwidth(vP.xz)), n = fbm(vP.xz * 0.0045 + vP.y, w * 0.0045) + 0.5 * fbm(vP.xz * 0.016 + vP.y * 2.0, w * 0.016); gl_FragColor = vec4(mix(uColor, uFar, smoothstep(500.0, 1500.0, length(vV))), vA * smoothstep(0.42, 0.95, n));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })));
  }
  return { group, paint(l) { far.copy(l.horizon); color.copy(l.horizon).lerp(l.mist, 0.35); } };
}
