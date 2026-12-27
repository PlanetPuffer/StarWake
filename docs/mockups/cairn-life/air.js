// What is light or feather over Cairn: the lamps' glow (points), a flock of birds, searchlights and fireworks; each one draw, moved in its shader.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { WALL, LEVEL } from '../../../src/gen/baseplan.js';

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n', floats = (list, n) => new THREE.Float32BufferAttribute(list, n);
const still = (o, name, order) => Object.assign(o, { name, frustumCulled: false, renderOrder: order });
/** `lamps`: [x, y, z, size, tone, blink] each. `blink`: 0 steady, or how often a second it comes round. */
export function glows(lamps) {
  const g = new THREE.BufferGeometry().setAttribute('position', floats(lamps.flatMap((l) => l.slice(0, 3)), 3)).setAttribute('tone', floats(lamps.flatMap((l) => l[4].slice(0, 3)), 3)).setAttribute('how', floats(lamps.flatMap((l) => [l[3], l[5]]), 2));
  return still(new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uDusk: { value: 0 }, uTall: { value: 720 } },
    vertexShader: 'attribute vec3 tone; attribute vec2 how; uniform float uTime, uDusk, uTall; varying vec3 vTone; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); float beat = how.y > 0.0 ? pow(0.5 + 0.5 * cos(uTime * 6.2832 * how.y + position.x), 6.0) * 1.7 : 1.0; vTone = tone * beat * mix(0.12, 0.42, uDusk) * exp(-length(v.xyz) / 2600.0); gl_Position = projectionMatrix * v; gl_Position.z -= 0.004 * gl_Position.w; float s = how.x * uTall * projectionMatrix[1][1] / gl_Position.w; vTone *= min(1.0, s / 3.0); gl_PointSize = clamp(s, 3.0, 220.0); }',
    fragmentShader: `varying vec3 vTone; void main() { float r = 2.0 * length(gl_PointCoord - 0.5), a = pow(max(0.0, 1.0 - r), 2.4); gl_FragColor = vec4(vTone * a, 1.0); ${OUT} }` })), 'glows', 9);
}
/** A flock of `n` round `at`, `wide`; it parts round your ship (`uShip`, and where it was a moment ago `uWas`). */
export function flock(at, wide, n = 130) {
  const r = createRng(8), pos = [], seat = [], bird = [], wing = [[0, 0, 0.7, 0], [0, 0, -0.7, 0], [1.2, 0, 0.25, 0.5], [1.2, 0, 0.25, 0.5], [0, 0, -0.7, 0], [2.4, 0, -0.5, 1]];
  for (let i = 0; i < n; i++) { const s = [r.range(-1, 1), r.range(-1, 1), r.range(-1, 1)], b = [r.range(0, 6.28), r.range(1.3, 1.8)]; for (const e of [-1, 1]) for (const [x, y, z, k] of wing) { pos.push(x * e, y, z); seat.push(...s); bird.push(...b, k, e); } }
  const g = new THREE.BufferGeometry().setAttribute('position', floats(pos, 3)).setAttribute('seat', floats(seat, 3)).setAttribute('bird', floats(bird, 4));
  return still(new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: { value: 0 }, uDusk: { value: 0 }, uShip: { value: new THREE.Vector3(0, -999, 0) }, uWas: { value: new THREE.Vector3(0, -999, 0) }, uAt: { value: new THREE.Vector3(...at) }, uWide: { value: wide }, uFogTone: { value: new THREE.Color() } },
    vertexShader: `attribute vec3 seat; attribute vec4 bird; uniform float uTime, uWide; uniform vec3 uShip, uWas, uAt; varying float vLit, vFar;
      vec3 seatAt(float t) { float a = t * 0.16 + seat.x * 0.9, k = uWide * (0.72 + 0.3 * sin(t * 0.11 + seat.z * 2.0) + 0.16 * seat.y); return uAt + vec3(cos(a) * k, seat.y * 13.0 + 12.0 * sin(t * 0.23 + seat.x * 1.6), sin(a) * k * 0.5 + seat.z * 9.0) + 2.4 * vec3(sin(t * 0.9 + bird.x), sin(t * 1.3 + bird.x * 2.0), cos(t * 0.8 + bird.x)); }
      vec3 fled(vec3 p) { vec3 d = uShip - uWas; float h = clamp(dot(p - uWas, d) / max(dot(d, d), 0.01), 0.0, 1.0); vec3 away = p - (uWas + d * h); float n = length(away), k = smoothstep(75.0, 8.0, n) * (0.35 + 0.65 * h); return p + normalize(away + vec3(0.0, 0.3 * n, 0.0) + seat * 5.0) * 48.0 * k; }
      void main() { vec3 at = fled(seatAt(uTime)), then = fled(seatAt(uTime + 0.12)), f = normalize(then - at + vec3(0.0001)), s = normalize(cross(vec3(0.0, 1.0, 0.0), f)), u = cross(f, s); float scare = smoothstep(4.0, 30.0, distance(at, seatAt(uTime)));
        float beat = sin(uTime * mix(7.0, 17.0, scare) * bird.y + bird.x) * mix(smoothstep(-0.2, 0.5, sin(uTime * 0.7 + bird.x * 3.0)), 1.0, scare); vec3 p = position * bird.y; p.y += bird.z * bird.z * 1.4 * beat + bird.z * 0.25; vLit = 0.62 + 0.3 * u.y * (0.7 - 0.5 * beat * bird.z);
        vec4 v = viewMatrix * vec4(at + s * p.x + u * p.y + f * p.z, 1.0); vFar = length(v.xyz); gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform float uDusk; uniform vec3 uFogTone; varying float vLit, vFar; void main() { vec3 c = mix(vec3(0.72, 0.69, 0.66), vec3(0.16, 0.14, 0.2), uDusk) * vLit; gl_FragColor = vec4(mix(c, uFogTone, smoothstep(700.0, 2150.0, vFar)), 1.0); ${OUT} }` })), 'birds', 0);
}
/** Searchlights from the wall's bastions, swaying over the sky. */
export function searchlights() {
  const pos = [], look = [], at = []; WALL.forEach(([x, z], i) => { if (i % 2) return; const S = 14; for (let k = 0; k < S; k++) { const a = (k / S) * 6.2832, b = ((k + 1) / S) * 6.2832; for (const [t, v] of [[a, 0], [b, 0], [b, 1], [a, 0], [b, 1], [a, 1]]) { pos.push(Math.cos(t), v, Math.sin(t)); look.push(v, i); at.push(x, LEVEL + 24, z); } } });
  const g = new THREE.BufferGeometry().setAttribute('position', floats(pos, 3)).setAttribute('look', floats(look, 2)).setAttribute('foot', floats(at, 3));
  return still(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } },
    vertexShader: 'attribute vec2 look; attribute vec3 foot; uniform float uTime; varying float vUp, vRim; void main() { float a = atan(foot.z, foot.x) + 0.6 * sin(uTime * 0.31 + look.y * 1.7), l = 0.5 + 0.28 * sin(uTime * 0.23 + look.y); vec3 d = normalize(vec3(cos(a) * l, 1.0, sin(a) * l)), s = normalize(cross(d, vec3(0.0, 0.0, 1.0))), u = cross(s, d); float r = mix(1.6, 26.0, look.x); vec3 n = s * position.x + u * position.z, p = foot + d * 430.0 * look.x + n * r; vec4 v = viewMatrix * vec4(p, 1.0); vUp = look.x; vRim = abs(dot(normalize((viewMatrix * vec4(n, 0.0)).xyz), normalize(v.xyz))); gl_Position = projectionMatrix * v; }',
    fragmentShader: `varying float vUp, vRim; void main() { gl_FragColor = vec4(vec3(0.62, 0.7, 0.82) * 0.3 * pow(vRim, 2.0) * pow(1.0 - vUp, 1.5), 1.0); ${OUT} }` })), 'searchlights', 9);
}
/** The sirens' turning lights at `places`: two amber beams each, level, sweeping round together over the roofs. */
export function warnings(places, { long = 150, every = 2.6 } = {}) {
  const pos = [], ray = []; places.forEach(([x, y, z], i) => { for (const e of [0, Math.PI]) for (const flat of [0, 1]) for (const [u, w] of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) { pos.push(x, y + 2, z); ray.push(u, w, flat, e + i * 0.35); } });
  const g = new THREE.BufferGeometry().setAttribute('position', floats(pos, 3)).setAttribute('ray', floats(ray, 4));
  return still(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 } },
    vertexShader: `attribute vec4 ray; uniform float uTime; varying vec2 vRay; void main() { float a = ray.w + uTime * ${(Math.PI * 2 / every).toFixed(3)}, far = ray.x * ${long.toFixed(1)}, w = ray.y * (1.6 + far * 0.13); vec3 d = vec3(sin(a), 0.0, cos(a)), s = ray.z > 0.5 ? vec3(0.0, 1.0, 0.0) : vec3(d.z, 0.0, -d.x);
      vRay = ray.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + d * far + s * w, 1.0); }`,
    fragmentShader: `varying vec2 vRay; void main() { gl_FragColor = vec4(vec3(1.0, 0.45, 0.06) * 0.85 * pow(max(0.0, 1.0 - abs(vRay.y)), 1.6) * pow(max(0.0, 1.0 - vRay.x), 1.3), 1.0); ${OUT} }` })), 'warnings', 9);
}
/** Fireworks over `places` ([x, y, z]), one after another, for ever. */
export function fireworks(places, each = 190) {
  const r = createRng(3), pos = [], way = [], tone = [], TONES = [[1.6, 0.62, 1.0], [1.6, 1.1, 0.5], [1.3, 1.25, 1.1], [0.5, 1.2, 0.95], [0.95, 0.75, 1.5]];
  places.forEach((p, i) => { const c = TONES[i % 5]; for (let k = 0; k < each; k++) { const y = r.range(-1, 1), a = r.range(0, 6.28), q = Math.sqrt(1 - y * y), long = i % 3 === 1 ? 1 : r.range(0.72, 1); pos.push(...p); way.push(Math.cos(a) * q * long, y * long, Math.sin(a) * q * long, i / places.length); tone.push(...(k % 6 === 0 ? TONES[2] : c)); } });
  const g = new THREE.BufferGeometry().setAttribute('position', floats(pos, 3)).setAttribute('way', floats(way, 4)).setAttribute('tone', floats(tone, 3));
  return still(new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: { value: 0 }, uTall: { value: 720 } },
    vertexShader: 'attribute vec4 way; attribute vec3 tone; uniform float uTime, uTall; varying vec3 vTone; void main() { float t = fract(uTime / 5.2 + way.w) * 5.2 - 0.5; vec3 p = position; float a = 0.0; if (t > 0.0) { p += way.xyz * 58.0 * (1.0 - exp(-2.3 * t)) - vec3(0.0, 4.5 * t * t, 0.0); a = smoothstep(2.9, 0.7, t); } else { p.y -= 130.0 * t * t * 4.0; a = step(way.y, -0.9) * 0.6; } vec4 v = viewMatrix * vec4(p, 1.0); vTone = tone * a * a; gl_Position = projectionMatrix * v; gl_PointSize = clamp(2.6 * uTall * projectionMatrix[1][1] / gl_Position.w, 2.0, 30.0) * (a > 0.01 ? 1.0 : 0.0); }',
    fragmentShader: `varying vec3 vTone; void main() { float r = 2.0 * length(gl_PointCoord - 0.5); gl_FragColor = vec4(vTone * pow(max(0.0, 1.0 - r), 1.6), 1.0); ${OUT} }` })), 'fireworks', 9);
}
/** Water thrown from hoses: `jets` of [from, to]. */
export function hoses(jets) {
  const pos = [], u = []; for (const [a, b] of jets) for (let i = 0; i < 10; i++) { const p = (t, w) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + 9 * 4 * t * (1 - t) * 0.5 + w * (0.15 + 0.9 * t), a[2] + (b[2] - a[2]) * t]; const [s, e] = [i / 10, (i + 1) / 10]; for (const [t, w] of [[s, -1], [e, -1], [e, 1], [s, -1], [e, 1], [s, 1]]) { pos.push(...p(t, w)); u.push(t, w); } }
  const g = new THREE.BufferGeometry().setAttribute('position', floats(pos, 3)).setAttribute('u', floats(u, 2));
  return still(new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: { value: 0 } }, vertexShader: 'attribute vec2 u; varying vec2 vU; void main() { vU = u; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }', fragmentShader: `varying vec2 vU; uniform float uTime; void main() { gl_FragColor = vec4(vec3(0.62, 0.7, 0.78), (1.0 - abs(vU.y)) * (0.75 - 0.45 * vU.x) * (0.75 + 0.25 * sin(vU.x * 40.0 - uTime * 30.0))); ${OUT} }` })), 'hoses', 8);
}
