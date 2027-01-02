// What hangs in the lava country's air (see lava.js): smoke off the foundry's stacks and out of the nearest cones, the lit steam where a
// fall comes down, and embers going up with it. All of it rises and leans with the planet's wind by the clock alone, thin enough to see a
// ship through, and gone where the camera comes close.
import * as THREE from 'three';
import { OUT, PARS } from './kit.js';

const CONES = 6, FAR = 1900; // the cones that smoke: so many, the nearest to the start, within so far
const STACK = { puffs: 9, size: 15, grow: 62, climb: 250, lean: 190, time: 26, lit: 0.35, thick: 0.46 }; // `grow`, `climb`, `lean`: over its life of `time` seconds; `lit`: by the fire under it
const CONE = { puffs: 9, size: 30, grow: 120, climb: 420, lean: 340, time: 40, lit: 0.5, thick: 0.44 };
const FALL = { puffs: 7, size: 34, grow: 46, climb: 120, lean: 36, time: 17, lit: 1, thick: 0.36 };
const EMBERS = 22; // over each fall and each side of the foundry

const PUFF = /* glsl */ `
attribute vec4 aFrom, aGoes, aHas; // where it starts and how wide; how much wider, higher and further downwind it ends, and how long that takes; when in that time, how lit, how thick, its own number
uniform vec2 uWind; uniform float uTime; uniform vec3 uSunWay;
varying vec2 vOn, vSun; varying vec3 vHas; varying float vOwn;
void main() {
  float t = fract(aHas.x + uTime / aGoes.w), s = aFrom.w + aGoes.x * t;
  vec3 at = aFrom.xyz + vec3(0.0, aGoes.y * t * (1.35 - 0.35 * t), 0.0); at.xz += uWind * aGoes.z * t * (0.35 + 0.65 * t) + 0.25 * s * vec2(sin(aHas.w * 40.0 + 2.0 * t), cos(aHas.w * 57.0 + 2.0 * t));
  vec4 p = viewMatrix * vec4(at, 1.0); float seen = smoothstep(1.6, 4.0, -p.z / s);
  vOn = position.xy * 2.0; vSun = (viewMatrix * vec4(uSunWay, 0.0)).xy; vOwn = aHas.w * 9.0 + floor(aHas.x + uTime / aGoes.w) * 0.37;
  vHas = vec3(t, aHas.y * (1.0 - 0.75 * t), aHas.z * seen * smoothstep(0.0, 0.1, t) * (1.0 - t) * (1.35 - 0.35 * t));
  p.xy += position.xy * s * 2.0; gl_Position = seen > 0.0 ? projectionMatrix * p : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const SMOKE = /* glsl */ `
varying vec2 vOn, vSun; varying vec3 vHas; varying float vOwn;
${PARS}
void main() {
  float d = length(vOn); if (d > 1.0) discard;
  float n = fbm(vec3(vOn * (0.8 + 0.5 * vHas.x) + vOwn, uTime * 0.05)) * 0.7 + 0.3 * fbm(vec3(vOn * 3.2 - vOwn, uTime * 0.09)), a = smoothstep(1.0, 0.25, d + 1.2 * (0.5 - n)) * vHas.z * smoothstep(1.0, 0.85, d);
  vec3 c = vec3(0.1, 0.105, 0.122) * (0.55 + 1.1 * n) * (1.0 + 0.9 * max(dot(vOn, vSun), 0.0)) + vec3(0.62, 0.19, 0.055) * (0.3 + n) * vHas.y * smoothstep(1.1, -0.9, vOn.y);
  gl_FragColor = vec4(held(c), a); ${OUT}
}`;

const RISE = /* glsl */ `
attribute vec4 aFrom, aHas; // where it starts and how wide; when, how high it goes, how far it strays, its own number
uniform vec2 uWind; uniform float uTime; varying vec2 vOn; varying float vLife;
void main() {
  float t = fract(aHas.x + uTime * (0.07 + 0.08 * aHas.w)); vLife = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.45, t) * (0.65 + 0.35 * sin(uTime * 9.0 + aHas.w * 70.0));
  vec3 at = aFrom.xyz + vec3(aHas.z * sin(t * 7.0 + aHas.w * 30.0), aHas.y * t, aHas.z * cos(t * 6.0 + aHas.w * 50.0)); at.xz += uWind * 70.0 * t * t;
  vec4 p = viewMatrix * vec4(at, 1.0); vOn = position.xy * 2.0; float least = max(aFrom.w, -p.z * 0.0011), part = aFrom.w / least; p.xy += position.xy * 2.0 * least; vLife *= part * part * exp(p.z / 4300.0); /* (never smaller than a point of the screen: as much fainter instead, and lost in the haze) */ gl_Position = projectionMatrix * p;
}`;
const EMBER = /* glsl */ `varying vec2 vOn; varying float vLife; void main() { float a = smoothstep(1.0, 0.1, length(vOn)) * vLife; gl_FragColor = vec4(vec3(2.4, 0.9, 0.2) * a, a); ${OUT} }`;

/** One flat square for each of `list` (an object of rows of four, by attribute), all drawn at once. */
function sheets(list, uniforms, vertexShader, fragmentShader, blending, order) {
  const g = new THREE.InstancedBufferGeometry(), flat = new THREE.PlaneGeometry(1, 1);
  g.index = flat.index; g.setAttribute('position', flat.attributes.position); g.instanceCount = list.length;
  for (const key of Object.keys(list[0])) g.setAttribute(key, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((o) => o[key])), 4));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, blending, transparent: true, depthWrite: false }));
  mesh.frustumCulled = false; mesh.renderOrder = order;
  return mesh;
}

/**
 * The smoke and the embers, as meshes. `stacks`: each top `{ x, y, z, r }` in the world; `falls` as fallsOf has them, `level` the lava's; `cones`
 * the country's, `heightAt` the land; `wind` the way it blows; `uniforms` the country's.
 */
export function buildSmoke({ stacks, falls, cones, works }, level, heightAt, wind, r, uniforms) {
  const puffs = [], sparks = [], own = { ...uniforms, uWind: { value: new THREE.Vector2(Math.cos(wind), Math.sin(wind)) } };
  const smoke = (x, y, z, wide, of, by = 1) => { // `by`: how large, beside the usual
    const first = r.next();
    for (let k = 0; k < of.puffs; k++) puffs.push({ aFrom: [x + wide * r.range(-1, 1), y, z + wide * r.range(-1, 1), of.size * by * r.range(0.85, 1.2)], aGoes: [of.grow * by, of.climb * by * r.range(0.85, 1.15), of.lean * by, of.time], aHas: [first + (k + r.range(-0.2, 0.2)) / of.puffs + 1, of.lit, of.thick, r.next()] });
  };
  const fly = (x, y, z, wide, high) => { for (let k = 0; k < EMBERS; k++) sparks.push({ aFrom: [x + wide * r.range(-1, 1), y, z + wide * r.range(-1, 1), r.range(0.35, 0.8)], aHas: [r.next(), high * r.range(0.4, 1), r.range(6, 26), r.next()] }); };
  for (const { x, y, z, r: wide } of stacks) smoke(x, y, z, wide * 0.3, STACK, wide / 9);
  for (const { x, z, dx, dz, wide } of falls) { smoke(x - dx * 14, level + 16, z - dz * 14, wide * 0.55, FALL, 0.7 + wide / 110); fly(x - dx * 16, level, z - dz * 16, wide * 0.7, 210); }
  for (const { x, z, size, mouth } of cones.filter((c) => Math.hypot(c.x, c.z) < FAR).sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z)).slice(0, CONES)) {
    const wide = size * mouth, lip = Math.max(...[0, 1, 2, 3].map((k) => heightAt(x + Math.sin(k * 1.57) * wide * 1.1, z + Math.cos(k * 1.57) * wide * 1.1)));
    smoke(x, lip - 12, z, wide * 0.3, CONE, 0.5 + size / 420); fly(x, lip - 20, z, wide * 0.5, 190);
  }
  if (works) for (const e of [-1, 1]) fly(works.x + e * 60 * works.size * Math.cos(works.yaw), level, works.z - e * 60 * works.size * Math.sin(works.yaw), 90 * works.size, 260);
  const out = [];
  if (puffs.length) out.push(sheets(puffs, own, PUFF, SMOKE, THREE.NormalBlending, 120));
  if (sparks.length) out.push(sheets(sparks, own, RISE, EMBER, THREE.AdditiveBlending, 121));
  return out;
}
