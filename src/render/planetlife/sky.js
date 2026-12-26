// High over everything: ships going by with their white trails, and over the ice an aurora. And your own wake: what your ship tears up
// when it flies low over water, sand or snow, a ribbon laid along where it has been, its edges thrown up in sheets.
import * as THREE from 'three';
import { createRng } from '../../core/rng.js';
import { slowNoise } from './living.js';

const TAIL = { rocky: 0.6, ocean: 0.75, desert: 0.55, ice: 0.7, lava: 0.3, alien: 0.35, city: 0.6 };
/** Three trails, far over the ceiling and the clouds: a ribbon each, always broad side to you, its ship a point at the head. */
export function createTrails({ terrain, seed, shared }) {
  const r = createRng(seed).fork('trails'), n = 3, w = 40, pos = [], row = [], index = [];
  for (let i = 0; i < n; i++) { const a = r.range(0, 6.28), base = pos.length / 3; for (let k = 0; k <= w; k++) for (const s of [-1, 1]) { pos.push(a, r.range(0, 1), i); row.push(k / w, s, 0); } for (let k = 0; k < w; k++) { const q = base + k * 2; index.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); } for (let k = 0; k < (w + 1) * 2; k++) pos[(base + k) * 3 + 1] = (i + 0.35) / n; }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setAttribute('row', new THREE.Float32BufferAttribute(row, 3)); geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, uSlow: { value: slowNoise() }, uSolid: { value: TAIL[terrain.plan.biome] ?? 0.5 }, uLit: shared.uLit, uHigh: { value: terrain.ceiling + 650 } },
    vertexShader: `attribute vec3 row; uniform float uTime, uHigh; varying vec2 vRow; varying float vFar;
      vec3 on(float s) { vec2 d = vec2(cos(position.x), sin(position.x)); vec2 p = d * s + vec2(-d.y, d.x) * (position.z - 1.0) * 1300.0 + cameraPosition.xz * 0.6; return vec3(p.x, uHigh + position.z * 160.0, p.y); }
      void main() { float head = fract(uTime / 74.0 + position.y) * 9000.0 - 3600.0, s = head - row.x * 3200.0; vec3 p = on(s), way = on(s + 10.0) - p, side = normalize(cross(way, p - cameraPosition)); p += side * row.y * (3.0 + 46.0 * sqrt(row.x)); vRow = row.xy; vFar = length(p - cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uTime, uSolid; uniform sampler2D uSlow; uniform vec3 uLit; varying vec2 vRow; varying float vFar; void main() { float g = texture2D(uSlow, vec2(vRow.x * 3.0, vRow.y * 0.12)).g, e = max(0.0, 1.0 - pow(abs(vRow.y), 1.5)); float a = uSolid * e * mix(1.0, smoothstep(0.2, 0.7, g), vRow.x) * pow(max(1.0 - vRow.x, 0.0), 0.9) * (1.0 - smoothstep(3200.0, 5200.0, vFar)); vec3 c = uLit * 1.05; c += vec3(1.0) * (1.0 - smoothstep(0.0, 0.006, vRow.x)); gl_FragColor = vec4(c, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = -2.8;
  return { mesh, dispose() { geometry.dispose(); material.dispose(); } };
}
/** Curtains of light over the ice, far off and high; by day only just there, by night the sky's own lamp (`dark`: 0 by day). */
export function createAurora({ terrain, shared, dark = 0.35 }) {
  if (terrain.plan.biome !== 'ice') return null;
  const w = 220, pos = [], index = [];
  for (let b = 0; b < 2; b++) for (let k = 0; k <= w; k++) for (const v of [0, 1]) pos.push(k / w, v, b);
  for (let b = 0; b < 2; b++) for (let k = 0; k < w; k++) { const q = (b * (w + 1) + k) * 2; index.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, uSlow: { value: slowNoise() }, uDark: { value: dark } },
    vertexShader: `uniform float uTime; uniform sampler2D uSlow; varying vec3 vAt; void main() { float t = position.x * 9.0 + position.z * 4.0, r = 2300.0 + 700.0 * position.z, a = position.x * 6.2832 * 0.8 + position.z * 2.0; vec2 o = vec2(cos(a), sin(a)); r += 420.0 * sin(t + uTime * 0.09) + 120.0 * sin(t * 3.7 - uTime * 0.23);
      vec3 p = cameraPosition + vec3(o.x * r, 700.0 + 260.0 * sin(t * 0.7 + uTime * 0.07) + position.y * (900.0 + 350.0 * sin(t * 2.1)), o.y * r); vAt = vec3(position.x * 60.0 + sin(t * 3.7 - uTime * 0.23), position.y, position.x); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `uniform float uTime, uDark; uniform sampler2D uSlow; varying vec3 vAt; void main() { float ray = texture2D(uSlow, vec2(vAt.x * 0.031 + uTime * 0.006, 0.3)).g, fold = texture2D(uSlow, vec2(vAt.x * 0.009 - uTime * 0.004, 0.7)).r; float y = vAt.y, a = smoothstep(0.0, 0.07, y) * pow(max(1.0 - y, 0.0), 1.4 + 1.6 * (1.0 - ray)) * (0.25 + 1.1 * smoothstep(0.3, 0.8, ray)) * smoothstep(0.3, 0.6, fold) * smoothstep(0.0, 0.08, vAt.z) * smoothstep(1.0, 0.92, vAt.z);
      vec3 c = mix(vec3(0.05, 0.85, 0.5), vec3(0.45, 0.2, 0.95), smoothstep(0.12, 0.75, y)); gl_FragColor = vec4(c, a * (0.3 + 0.7 * uDark));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = -2.9;
  return { mesh, dispose() { geometry.dispose(); material.dispose(); } };
}

const TORN = { ocean: { colour: 0xffffff, solid: 0.95 }, desert: { colour: 0xf0cd96, solid: 0.6 }, ice: { colour: 0xffffff, solid: 0.6 } };
const POINTS = 26, AHEAD = 4, LOW = 46;
/** Your wake: opens a little before your bow (so that you see it), widens and is gone in three seconds. */
export function createWake({ terrain, shared }) {
  const kind = TORN[terrain.plan.biome];
  if (!kind) return null;
  const pos = [], index = [], uniforms = { uTime: shared.uTime, uSlow: { value: slowNoise() }, uWake: { value: Array.from({ length: POINTS }, () => new THREE.Vector4()) }, uTint: { value: new THREE.Color(kind.colour) }, uLit: shared.uLit, uSolid: { value: kind.solid } };
  for (let i = 0; i < POINTS; i++) for (const s of [-2, -1, 0, 1, 2]) pos.push(s, i, 0);
  for (let i = 0; i < POINTS - 1; i++) for (const s of [0, 1, 2, 3]) { const a = i * 5 + s; index.push(a, a + 1, a + 5, a + 5, a + 1, a + 6); }
  const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms,
    vertexShader: `uniform vec4 uWake[${POINTS}]; varying vec4 vAt; void main() { int i = int(position.y + 0.5), a = max(0, i - 1), b = min(${POINTS - 1}, i + 1); vec4 w = uWake[i]; vec2 d = uWake[a].xz - uWake[b].xz; d /= max(length(d), 0.01); float age = float(i) / ${POINTS - 1}.0; float up = step(1.5, abs(position.x)) * smoothstep(0.02, 0.2, age) * (1.0 - smoothstep(0.2, 0.55, age)), x = clamp(position.x, -1.0, 1.0); vec3 p = w.xyz + vec3(-d.y, 0.0, d.x) * (x * (5.0 + 34.0 * pow(age, 0.7)) + sign(x) * up * 7.0) + vec3(0.0, up * 9.0 * w.w, 0.0); vAt = vec4(position.x, age, w.w, dot(p.xz, vec2(0.7, 0.3))); vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uSlow; uniform float uTime, uSolid; uniform vec3 uTint, uLit; varying vec4 vAt; void main() { float x = abs(vAt.x), f = texture2D(uSlow, vec2(vAt.x * 0.5, vAt.w / 26.0)).g, e = x + 0.5 * (f - 0.5), arm = smoothstep(0.35, 0.8, e) * (1.0 - smoothstep(0.85, 1.1, e)), mid = (1.0 - smoothstep(0.1, 0.6, x)) * (1.0 - vAt.y); float sheet = step(1.0, x) * (2.0 - x) * smoothstep(0.3, 0.75, texture2D(uSlow, vec2(vAt.w / 15.0, x * 0.3)).g + 0.3 * (2.0 - x)); float a = uSolid * vAt.z * (arm * step(x, 1.0) + sheet * 0.6 + mid * 0.8) * smoothstep(0.0, 0.06, vAt.y) * pow(max(1.0 - vAt.y, 0.0), 0.7) * smoothstep(0.25, 0.6, f + 0.25 * (1.0 - vAt.y)); gl_FragColor = vec4(uTint * uLit, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
  const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = -3.3; mesh.visible = false;
  const trail = Array.from({ length: POINTS - AHEAD }, () => ({ x: 0, y: 0, z: 0, k: 0 }));
  let since = 0;
  return {
    mesh,
    update(time, dt, ship) {
      const y = terrain.surfaceAt(ship.x, ship.z), over = ship.y - y, speed = Math.hypot(ship.vx, ship.vz) || 1, wet = terrain.plan.biome !== 'ocean' || terrain.liquidAt(ship.x, ship.z), k = wet ? Math.min(1, Math.max(0, (LOW - over) / 22)) * Math.min(1, speed / 70) : 0;
      since += dt;
      if (since > 0.12) { since = 0; trail.unshift(trail.pop()); }
      Object.assign(trail[0], { x: ship.x, y: y + 0.5, z: ship.z, k });
      const dx = ship.vx / speed, dz = ship.vz / speed, w = uniforms.uWake.value;
      for (let i = 0; i < AHEAD; i++) { const d = (AHEAD - i) * 10, x = ship.x + dx * d, z = ship.z + dz * d; w[i].set(x, terrain.surfaceAt(x, z) + 0.5, z, k); }
      trail.forEach((t, i) => w[AHEAD + i].set(t.x, t.y, t.z, t.k));
      mesh.visible = trail.some((t) => t.k > 0);
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}
