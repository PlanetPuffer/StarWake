// High over everything: ships going by with their white trails, far over the ceiling and the clouds, a ribbon each and always broad side to you; and over the ice an aurora.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { daylight, letGo, slowNoise } from './living.js';

const SOLID = { rocky: 0.4, forest: 0.4, ocean: 0.5, desert: 0.36, ice: 0.5, lava: 0.2, alien: 0.24, city: 0.4 }; // faint: a bright line over a fight is somebody's shot
const SHIPS = 3, STEPS = 40;
const VERTEX = /* glsl */ `
attribute vec3 row; uniform float uLifeTime, uHigh; varying vec2 vRow; varying float vFar;
vec3 on(float s) { vec2 d = vec2(cos(position.x), sin(position.x)), p = d * s + vec2(-d.y, d.x) * (position.z - 1.0) * 1300.0 + cameraPosition.xz * 0.6; return vec3(p.x, uHigh + position.z * 160.0, p.y); }
void main() {
  float head = fract(uLifeTime / 74.0 + position.y) * 9000.0 - 3600.0, s = head - row.x * 3200.0;
  vec3 p = on(s), way = on(s + 10.0) - p; p += normalize(cross(way, p - cameraPosition)) * row.y * (3.0 + 46.0 * sqrt(row.x));
  vRow = row.xy; vFar = length(p - cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const FRAGMENT = /* glsl */ `
uniform float uSolid; uniform sampler2D uSlow; uniform vec3 uLit; varying vec2 vRow; varying float vFar;
void main() {
  float g = texture2D(uSlow, vec2(vRow.x * 3.0, vRow.y * 0.12)).g, soft = max(0.0, 1.0 - pow(clamp(abs(vRow.y), 0.0, 1.0), 1.5));
  gl_FragColor = vec4(uLit * 1.05, uSolid * soft * mix(1.0, smoothstep(0.2, 0.7, g), vRow.x) * pow(max(1.0 - vRow.x, 0.0), 0.9) * (1.0 - smoothstep(3200.0, 5200.0, vFar)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** The trails over `terrain`, the same for a `seed`, in the lit clouds' colour as it stands (`shared`'s uLit). */
export function createTrails({ terrain, seed, shared }) {
  const r = createRng(seed).fork('trails'), pos = [], row = [], index = [];
  for (let i = 0; i < SHIPS; i++) {
    const heading = r.range(0, 2 * Math.PI), base = pos.length / 3;
    for (let k = 0; k <= STEPS; k++) for (const side of [-1, 1]) { pos.push(heading, (i + 0.35) / SHIPS, i); row.push(k / STEPS, side, 0); }
    for (let k = 0; k < STEPS; k++) { const q = base + k * 2; index.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('row', new THREE.Float32BufferAttribute(row, 3));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VERTEX, fragmentShader: FRAGMENT,
    uniforms: { uLifeTime: shared.uLifeTime, uSlow: { value: slowNoise() }, uSolid: { value: SOLID[terrain.plan.biome] }, uLit: shared.uLit, uHigh: { value: terrain.ceiling + 650 } },
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -2.8; // over the far war (-3), under the clouds (-2)
  return { object: mesh, update() {}, dispose() { geometry.dispose(); letGo(material); } };
}

const FOLDS = 160, FAINT = 0.16, BRIGHT = 0.75; // …how strong an aurora is at noon, and with no sun at all
/** Curtains of light far off and high over the ice, behind the clouds: only just there by day, and brighter as the sun goes. */
export function createAurora({ shared, sun }) {
  const pos = [], index = [];
  for (let k = 0; k <= FOLDS; k++) for (const v of [0, 1]) pos.push(k / FOLDS, v, 0);
  for (let k = 0; k < FOLDS; k++) { const q = k * 2; index.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
  const geometry = new THREE.BufferGeometry(), uStrong = { value: FAINT };
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uLifeTime: shared.uLifeTime, uSlow: { value: slowNoise() }, uStrong },
    vertexShader: /* glsl */ `uniform float uLifeTime; varying vec3 vAt;
void main() {
  float t = position.x * 9.0, a = position.x * 5.0, r = 2400.0 + 420.0 * sin(t + uLifeTime * 0.09) + 120.0 * sin(t * 3.7 - uLifeTime * 0.23);
  vec3 p = cameraPosition + vec3(cos(a) * r, 620.0 + 220.0 * sin(t * 0.7 + uLifeTime * 0.07) + position.y * (800.0 + 300.0 * sin(t * 2.1)), sin(a) * r);
  vAt = vec3(position.x * 60.0 + sin(t * 3.7 - uLifeTime * 0.23), position.y, position.x); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`,
    fragmentShader: /* glsl */ `uniform float uLifeTime, uStrong; uniform sampler2D uSlow; varying vec3 vAt;
void main() {
  float ray = texture2D(uSlow, vec2(vAt.x * 0.031 + uLifeTime * 0.006, 0.3)).g, fold = texture2D(uSlow, vec2(vAt.x * 0.009 - uLifeTime * 0.004, 0.7)).r, y = vAt.y;
  float a = smoothstep(0.0, 0.07, y) * pow(max(1.0 - y, 0.0), 1.4 + 1.6 * (1.0 - ray)) * (0.25 + 1.1 * smoothstep(0.3, 0.8, ray)) * smoothstep(0.3, 0.6, fold) * smoothstep(0.0, 0.08, vAt.z) * smoothstep(1.0, 0.92, vAt.z);
  gl_FragColor = vec4(mix(vec3(0.05, 0.85, 0.5), vec3(0.3, 0.35, 0.95), smoothstep(0.12, 0.75, y)), a * uStrong);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'aurora';
  mesh.frustumCulled = false;
  mesh.renderOrder = -2.9; // over the far war (-3), under the trails and the clouds
  return { object: mesh, update() { uStrong.value = BRIGHT + (FAINT - BRIGHT) * daylight(sun); }, dispose() { geometry.dispose(); letGo(material); } };
}
