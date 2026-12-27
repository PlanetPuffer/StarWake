// What is light or feather over Cairn: the glow of its lamps by night, and its birds. A draw each, moved in its shader.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { WAY } from './movers.js';

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
/** The points of the glow of `lamps`, [x, y, z, size, tone, blink, row] each; `row` the mover that carries it, or -1. */
export function glowsOf(lamps) {
  const g = new THREE.BufferGeometry(), put = (key, size, of) => g.setAttribute(key, new THREE.Float32BufferAttribute(lamps.flatMap(of), size));
  put('position', 3, (l) => l.slice(0, 3)); put('tone', 3, (l) => l[4].slice(0, 3)); put('how', 2, (l) => [l[3], l[5]]); put('way', 2, (l) => [l[6], 0]);
  return g;
}
/** What they wear. `light`: { uTime, uWays, uDusk, uTall, uHaze } of life.js. */
export const glowSkin = ({ uTime, uWays, uDusk, uTall, uHaze }) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uWays, uDusk, uTall, uHaze },
  vertexShader: `${WAY}
    attribute vec3 tone; attribute vec2 how; uniform float uDusk, uTall; uniform vec2 uHaze; varying vec3 vTone;
    void main() {
      vec3 at = position; bool goes = way.x >= 0.0; float here = 1.0;
      if (goes) { vec3 p; mat3 t; float b; wayAt(p, t, here, b); at = t * (at * here) + p; }
      vec4 v = viewMatrix * vec4(at, 1.0); float beat = how.y > 0.0 ? pow(max(0.0, 0.5 + 0.5 * cos(uTime * 6.2832 * how.y + position.z + way.x * 1.7)), 6.0) * 1.7 : 1.0;
      gl_Position = projectionMatrix * v; gl_Position.z -= 0.004 * gl_Position.w; // over the lamp it is the glow of
      float s = how.x * (goes ? max(1.0, length(v.xyz) / 620.0) : 1.0) * uTall * projectionMatrix[1][1] / gl_Position.w; gl_PointSize = clamp(s, 2.5, 220.0); // (what moves is held larger far off, to be followed from there)
      vTone = tone * beat * 0.42 * uDusk * exp(-length(v.xyz) / 2600.0) * min(1.0, s / 2.5) * min(1.0, here) * (goes ? 1.0 - smoothstep(uHaze.x, uHaze.y, length(v.xyz)) : 1.0); // (into the haze with the craft that carries it)
    }`,
  fragmentShader: `varying vec3 vTone; void main() { float r = 2.0 * length(gl_PointCoord - 0.5); gl_FragColor = vec4(vTone * (0.7 * pow(max(0.0, 1.0 - r), 2.4) + 1.6 * pow(max(0.0, 1.0 - r), 10.0)), 1.0); ${OUT} }`,
});

const WING = [[0, 0, 0.7, 0], [0, 0, -0.7, 0], [1.2, 0, 0.25, 0.5], [1.2, 0, 0.25, 0.5], [0, 0, -0.7, 0], [2.4, 0, -0.5, 1]]; // half a bird: [x, y, z, how far out along its wing]
/** `n` birds shared among the flocks of `homes`, [x, y, z, how wide] each; they part round your ship. `light`: { uTime, uDusk, uFogTone, uHaze, uShip, uWas } of life.js, your ship and where it was a moment ago. */
export function flock(homes, n, { uTime, uDusk, uFogTone, uHaze, uShip, uWas }) {
  const r = createRng(8), list = { position: [], seat: [], bird: [], home: [] };
  for (let i = 0; i < n; i++) {
    const seat = [r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)], beat = r.range(0, 6.28), size = r.range(0.6, 0.85);
    for (const e of [-1, 1]) for (const [x, y, z, k] of WING) { list.position.push(x * e, y, z); list.seat.push(...seat); list.bird.push(beat, size, k, e); list.home.push(...homes[i % homes.length]); }
  }
  const g = new THREE.BufferGeometry();
  for (const [key, of] of Object.entries(list)) g.setAttribute(key, new THREE.Float32BufferAttribute(of, key === 'bird' || key === 'home' ? 4 : 3));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uTime, uDusk, uFogTone, uHaze, uShip, uWas },
    vertexShader: `attribute vec3 seat; attribute vec4 bird, home; uniform float uTime; uniform vec3 uShip, uWas; varying float vLit, vFar;
      vec3 flown(float t) { return vec3(0.62 * sin(t * 0.071 + home.w) + 0.4 * sin(t * 0.163 + 2.0), 11.0 * sin(t * 0.093 + home.w), 0.3 * sin(t * 0.109 + 1.0) + 0.22 * sin(t * 0.197)); } // where the flock goes: a wandering line, never the same twice
      vec3 seatAt(float t) { vec3 k = flown(t - seat.x * 4.5); return home.xyz + vec3(k.x * home.w, k.y + seat.y * 8.0, k.z * home.w) + seat.zyx * vec3(9.0, 0.0, 9.0) + 2.4 * vec3(sin(t * 0.9 + bird.x), sin(t * 1.3 + bird.x * 2.0), cos(t * 0.8 + bird.x)); }
      vec3 fled(vec3 p) { vec3 d = uShip - uWas; float h = clamp(dot(p - uWas, d) / max(dot(d, d), 0.01), 0.0, 1.0); vec3 away = p - (uWas + d * h); float n = length(away), k = smoothstep(75.0, 8.0, n) * (0.35 + 0.65 * h); return p + normalize(away + vec3(0.0, 0.3 * n + 0.01, 0.0) + seat * 5.0) * 48.0 * k; }
      void main() {
        vec3 at = fled(seatAt(uTime)), then = fled(seatAt(uTime + 0.12)), f = normalize(then - at + vec3(0.0001)), s = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, s);
        float scare = smoothstep(4.0, 30.0, distance(at, seatAt(uTime))), beat = sin(uTime * mix(7.0, 17.0, scare) * (1.6 + 0.5 * bird.y) + bird.x) * mix(smoothstep(-0.2, 0.5, sin(uTime * 0.7 + bird.x * 3.0)), 1.0, scare);
        vec3 p = position * bird.y; p.y += (bird.z * bird.z * 1.4 * beat + bird.z * 0.25) * bird.y; vLit = 0.62 + 0.3 * u.y * (0.7 - 0.5 * beat * bird.z);
        vec4 v = viewMatrix * vec4(at + s * p.x + u * p.y + f * p.z, 1.0); vFar = length(v.xyz); gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `uniform float uDusk; uniform vec3 uFogTone; uniform vec2 uHaze; varying float vLit, vFar; void main() { vec3 c = mix(vec3(0.72, 0.69, 0.66), vec3(0.16, 0.14, 0.2), uDusk) * vLit; gl_FragColor = vec4(mix(c, uFogTone, smoothstep(uHaze.x, uHaze.y, vFar)), 1.0); ${OUT} }`,
  }));
  return Object.assign(mesh, { name: 'birds', frustumCulled: false });
}
