// The war round two armies as it is drawn (the ground war design, §3c; where it lies is warline.js): smoke that stands on the front,
// shells that throw the ground up and leave it black, tank traps, wire and stakes, the hulks of days before and of this hour, and the
// shadow under every vehicle with its engine's light behind it. A draw each, moved by their shaders; every buffer is made once. But for
// those lights and a shell's flash it is brown, black and grey; the armies' own fire is warshots.js's.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRng } from '../core/rng.js';
import { STRIP } from '../gen/battlefield.js';
import { ATTACKERS, MOUNT, onField } from '../gen/shipkit/vehicles.js';
import { block, pipe, stand } from '../gen/shipkit/groundparts.js';
import { ARMY, LARGER, WAR_SIZE } from '../sim/groundwar.js';
import { warShareOf } from '../sim/smallforce.js';
import { radialFog } from './fog.js';
import { plain } from './plainkit.js';
import { TILE_GLSL } from './skybake.js';
import { SKY_GLSL } from './skyclouds.js';
import { WAR_LANDS, platesOn } from './warland.js';
import { COLUMNS, QUICK, RISE, SHELLS, createWarLine } from './warline.js';

const PUFFS = 26;                // puffs in a column
const CLODS = 130, DUSTS = 5;    // of a shell: what it throws, and the puffs that hang after it
/** What a column is, as the shader has it: one that rises, a bank along the ground, a bank of a wave's dust; a mark's smoke, one more for each of its colours. */
const FORMS = Object.freeze({ front: 0, beyond: 0, posts: 0, banks: 1, dust: 2, marks: 3 });
const SOOT = 0x1a1513;
const SMOKES = Object.freeze([[null, 0xb8b2a4], ['compact', 0x3f78b8], ['hegemony', 0xb8502a]]); // the smoke at a place fought over: nobody's, and each navy's (dull: no light is in it)
const BURSTS = 4;                 // s after which nothing of a shell is left
const SCARS = 40, SCAR = 7, WIDE = 11; // black places shells leave, so many corners a side, their half width (units)
const WAKE = Object.freeze({ puffs: 260, every: 6, lasts: 3.4, back: 9 }); // dust behind the vehicles: so many puffs in all, one each so far it drives, each for so long (s), from so far behind its middle
const HULKS = 12;                 // of each kind of a side's vehicles, the last so many hulks of this hour stay; those of days before, tanks all, lie where the ground has them (battlefield.js)
const KINDS = Object.freeze(['tank', 'siegegun', 'flaktank', 'rack', 'shield', 'greatrockets', 'arcgun']);
const LEAVES = 24;               // a vehicle's own wreck lies this long (fallen.js, which shrinks away over its last two seconds); then its hulk does, in the same place, and burns on (groundwar.js)
const STREWN = 300;              // pieces of what bars a tank's way, in the clumps the ground has
/**
 * What lies on the ground under a vehicle: its hull's own shadow and, behind it, its engine's light in its side's colour; from far off, where no outline is
 * to be seen, a weaker light all round it. `FEET`: half its hull's width and length as its drawing has it, and how far its middle is behind the vehicle's.
 * `far` [from, all of it at] (units off; orange sinks into dust, so the Hegemony's is there sooner), `back` and `round` how strong the two lights are. A
 * post's gun or bunker has a thin ring of light, so wide.
 */
export const FEET = Object.freeze({
  compact: { flaktank: [4.3, 4.9, 0], tank: [5.9, 8.6, 0], rack: [8.3, 8.5, 0], siegegun: [6.8, 13.9, 0], heavy: [8.3, 17, 0], crawler: [20.5, 35.9, 0] },
  hegemony: { flaktank: [3.8, 4.8, -0.7], tank: [5.2, 8.2, -1.4], rack: [7.4, 8.3, -1.1], siegegun: [6.1, 13.2, -1.7], heavy: [7.4, 17, -0.6], crawler: [15, 29.4, -8.4] },
}), RINGS = Object.freeze({ gun: 6.5, bunker: 11 });
const LIGHT = Object.freeze({ compact: { color: 0x1f6fe0, far: [340, 760], back: 0.78, round: 0.78 }, hegemony: { color: 0xff6a10, far: [320, 640], back: 1.2, round: 0.7 } });
const GROUND_VERTEX = /* glsl */ `
attribute vec4 aAt, aLies; // where it stands, and whose it is (1 the Compact's, -1 the Hegemony's); how it is turned
attribute vec3 aFoot; // half its hull's width and length (0: a ring), and how far behind it the middle of that is
varying vec2 vP;
varying vec4 vFoot; // half its width and length, whose it is, and whether it is a ring
varying float vFar;
void main() {
  float far = distance(aAt.xyz, cameraPosition), ring = 1.0 - step(0.001, aFoot.y);
  vFoot = vec4(aFoot.x, mix(aFoot.y, aFoot.x, ring), aAt.w, ring);
  vFar = (1.0 - ring) * (aAt.w > 0.0 ? smoothstep(${LIGHT.compact.far.map((v) => v.toFixed(1))}, far) : smoothstep(${LIGHT.hegemony.far.map((v) => v.toFixed(1))}, far));
  vP = position.xy * 2.0 * (vFoot.xy + 9.0 + 0.014 * far * vFar);
  vec3 p = vec3(vP.x, 1.1, vP.y + aFoot.z);
  p += 2.0 * cross(aLies.xyz, cross(aLies.xyz, p) + aLies.w * p);
  gl_Position = projectionMatrix * viewMatrix * vec4(aAt.xyz + p, 1.0);
}`;
const linear = (hex) => { const c = new THREE.Color(hex).multiplyScalar(0.9); return `vec3(${[c.r, c.g, c.b].map((v) => v.toFixed(3))})`; };
// Its colour is laid on and what lies under it darkened, in one draw.
const GROUND_FRAGMENT = /* glsl */ `
varying vec2 vP;
varying vec4 vFoot;
varying float vFar;
void main() {
  float r = vFoot.w > 0.5 ? vFoot.x : 2.0;
  vec2 q = abs(vP) - vFoot.xy + r;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r, wide = max(0.28, 0.6 * fwidth(d)), glow = 0.0, dark = 0.0; // so far outside its hull's outline
  if (vFoot.w > 0.5) {
    glow = 1.0 - smoothstep(wide, 2.0 * wide, abs(d - 0.7));
    dark = 0.8 * glow;
  } else {
    float back = length((vP - vec2(0.0, vFoot.y - 0.5)) / vec2(vFoot.x * 0.95, 6.5)), all = length(vP / (vFoot.xy + 8.0 + 8.0 * vFar));
    glow = vFoot.z > 0.0 ? max(${LIGHT.compact.back.toFixed(2)} * smoothstep(1.0, 0.1, back), vFar * ${LIGHT.compact.round.toFixed(2)} * smoothstep(1.0, 0.3, all)) : max(${LIGHT.hegemony.back.toFixed(2)} * smoothstep(1.0, 0.1, back), vFar * ${LIGHT.hegemony.round.toFixed(2)} * smoothstep(1.0, 0.3, all));
    dark = 0.82 * (1.0 - smoothstep(-1.0, 4.5, d)) * (1.0 - max(vFar, 0.7 * smoothstep(1.0, 0.3, back)));
  }
  if (max(glow, dark) < 0.004) discard;
  gl_FragColor = vec4((vFoot.z > 0.0 ? ${linear(LIGHT.compact.color)} : ${linear(LIGHT.hegemony.color)}) * glow, dark);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const BURNT = Object.freeze({ body: 0x3a322d, patch: 0x4a3f37, [MOUNT.body]: 0x3a322d, [MOUNT.patch]: 0x4a3f37, metal: 0x2c2826, dark: 0x1a1715, lamp: 0x0c0b0a, glass: 0x0c0b0a, flesh: 0x231f1c }), IRON = Object.freeze({ metal: 0x3a3430, dark: 0x1d1a18, patch: 0x4a3f35 });

const NOISE = 'float hash(float x) { return fract(sin(x * 127.1 + 31.7) * 43758.5453); }';
const VERTEX = /* glsl */ `
attribute vec4 aHow; // whose (a column's or a shell's number), what (0 a column's puff, 1 a clod, 2 a shell's dust, 3 its flash, 4 dust behind a vehicle), its place in that, its seed
attribute vec4 aAt; // where a vehicle's dust rose, and when
uniform float uTime, uEmbers;
uniform vec2 uWind;
uniform vec3 uSunDir;
uniform vec4 uFoot[${COLUMNS}]; // where a column stands, and when it began
uniform vec4 uStands[${COLUMNS}]; // how high, how wide, when it was let go, and what it is (FORMS)
uniform vec4 uShell[${SHELLS}]; // where a shell came down, and when
uniform float uSize[${SHELLS}];
varying vec2 vUv, vP;
varying vec4 vDo; // what it is, how much of it is there, how light or old, the sun's side
varying vec3 vWorld;
${TILE_GLSL}
${NOISE}
void main() {
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]), at;
  vec2 p = position.xy, size = vec2(0.0);
  float seed = aHow.w, share = 0.0, tone = 0.0, base = 0.0, thin = 0.28, kind = 0.0; // kind: a mark's smoke, 5 and more by its colour
  vP = p * 2.0;
  vUv = p + 0.5;
  int i = int(aHow.x + 0.5);
  if (aHow.y < 0.5) {
    vec4 foot = uFoot[i], how = uStands[i];
    float rise = how.w < 1.5 ? ${RISE.toFixed(1)} : ${QUICK.toFixed(1)}, clock = uTime / rise + aHow.z, t = fract(clock), left = uTime - t * rise, turn = floor(clock); // when this puff left the ground
    float r1 = hash(seed + turn * 0.37), r2 = hash(seed + 5.0 + turn * 0.71), r3 = hash(seed + 9.0 + turn * 0.53);
    at = foot.xyz;
    base = foot.y;
    float s;
    if (how.w < 0.5 || how.w > 2.5) {
      thin = 0.08;
      s = how.y * (1.1 + 3.2 * t) * (0.8 + 0.5 * r1);
      at += vec3(uWind.x, 0.0, uWind.y) * t * t * how.x * 0.5 + vec3(0.0, pow(max(t, 0.0), 0.85) * how.x + s * 0.2, 0.0) + vec3(r2 - 0.5, 0.0, r3 - 0.5) * s * 0.4;
      share = 0.95 * smoothstep(0.0, 0.015, t) * pow(max(1.0 - t, 0.0), 0.9);
      if (how.w > 2.5) kind = how.w + 2.0;
      tone = 0.03 + 0.6 * t * (0.6 + 0.6 * r2);
    } else {
      s = how.y * (0.9 + 0.8 * t) * (0.7 + 0.7 * r1);
      at += vec3(r2 - 0.5, 0.0, r3 - 0.5) * how.y * 3.6 + vec3(uWind.x, 0.0, uWind.y) * (t - 0.5) * 60.0 + vec3(0.0, how.x * (0.2 + r1), 0.0);
      share = (how.w < 1.5 ? 0.32 : 0.6) * sin(3.14159 * t);
      tone = how.w < 1.5 ? 1.15 : 0.6;
    }
    share *= step(foot.w, left) * step(left, how.z);
    size = vec2(s);
    float a = (r3 - 0.5) * (2.0 + 1.5 * t);
    p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
    vUv = puffTile(vUv, floor(r1 * 3.99));
  } else if (aHow.y > 3.5) { // dust a vehicle has thrown up behind it
    float age = uTime - aAt.w, t = clamp(age / ${WAKE.lasts.toFixed(1)}, 0.0, 1.0), r1 = hash(seed + aAt.w);
    base = aAt.y - 1.0;
    at = aAt.xyz + vec3(uWind.x, 0.0, uWind.y) * age * 2.5 + vec3(0.0, 1.0 + 7.0 * t, 0.0);
    size = vec2((5.0 + 15.0 * sqrt(t)) * (0.7 + 0.6 * r1));
    share = step(0.0, age) * 0.62 * (1.0 - t) * (1.0 - t);
    tone = 1.25;
    vUv = puffTile(vUv, floor(r1 * 3.99));
  } else {
    vec4 shell = uShell[i];
    float age = uTime - shell.w, big = uSize[i], r1 = hash(seed + shell.w), r2 = hash(seed * 1.7 + shell.w + 3.0), r3 = hash(seed * 2.3 + shell.w + 7.0), a = r1 * 6.2832;
    at = shell.xyz;
    base = shell.y;
    if (aHow.y < 1.5) { // a clod: thrown up in a wide fan, down again as it was thrown
      float lean = 0.85 * sqrt(r2), v = (26.0 + 34.0 * sqrt(r3)) * sqrt(big), delay = 0.03 * r2;
      vec3 vel = v * vec3(cos(a) * sin(lean), cos(lean), sin(a) * sin(lean));
      float t = max(0.0, age - delay);
      at += vel * t - vec3(0.0, 15.0 * t * t, 0.0);
      vec3 now = vel - vec3(0.0, 30.0 * t, 0.0);
      up = normalize(now + vec3(0.0, 0.001, 0.0));
      right = normalize(cross(up, cameraPosition - at));
      float large = hash(seed + 11.0), s = min((0.45 + 2.3 * large * large * large) * big, 0.016 * distance(at, cameraPosition));
      size = vec2(s, s * (1.0 + 4.5 * exp(-t * 1.6)));
      vUv = vec2(r1, r3);
      share = step(0.0, age) * step(shell.y - 1.0, at.y) * (1.0 - smoothstep(2.6, 3.6, t));
      tone = r1 < uEmbers ? 1.0 + 0.9 * exp(-t * 1.1) : 0.35 * r3;
    } else if (aHow.y < 2.5) {
      float t = clamp(age / ${BURSTS.toFixed(1)}, 0.0, 1.0), grown = 1.0 - exp(-age * 2.4), s = big * (9.0 + 20.0 * grown + 9.0 * t) * (0.7 + 0.6 * r1);
      at += vec3(cos(a) * r2 * 11.0 * grown, (4.0 + 34.0 * r3 * r3) * grown, sin(a) * r2 * 11.0 * grown) * big + vec3(uWind.x, 0.0, uWind.y) * age * 3.0;
      size = vec2(s);
      share = step(0.0, age) * 0.75 * pow(max(1.0 - t, 0.0), 1.6);
      tone = 0.04 + 0.7 * t;
      vUv = puffTile(vUv, floor(r3 * 3.99));
    } else {
      at.y += 5.0;
      at += (cameraPosition - at) * min(0.5, 24.0 / max(1.0, distance(at, cameraPosition))); // before the ground it stands in, which would cut it off flat
      size = vec2(19.0 * min(big, 2.0));
      share = step(0.0, age) * exp(-age * 13.0);
    }
  }
  float far = distance(at, cameraPosition);
  if (aHow.y < 2.5 || aHow.y > 3.5) share *= aHow.y > 0.5 && aHow.y < 1.5 ? smoothstep(8.0, 40.0, far) : smoothstep(40.0, 130.0, far); // flown into, it does not blind you
  at += right * p.x * size.x + up * p.y * size.y;
  if (aHow.y < 0.5 || abs(aHow.y - 2.0) < 0.5 || aHow.y > 3.5) vP.x = (at.y - base) / (thin * size.y); // smoke and dust thin toward the ground they stand on, which would cut them off flat
  vWorld = at;
  vDo = vec4(aHow.y < 0.5 ? kind : aHow.y, share, tone, 0.5 + 0.5 * dot(uSunDir, right));
  gl_Position = share > 0.004 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
// Smoke and earth cover what is behind them, a flash goes over it: both in one draw, as farwar.js has it.
const FRAGMENT = /* glsl */ `
uniform sampler2D uSheet;
uniform vec3 uSoot, uDust, uClod, uMarks[3];
varying vec2 vUv, vP;
varying vec4 vDo;
varying vec3 vWorld;
${SKY_GLSL}
void main() {
  vec3 to = vWorld - cameraPosition, color;
  float far = length(to), weight, cover, haze = 1.0 - exp(-far * far * 5.0e-7);
  if (vDo.x > 2.5 && vDo.x < 3.5) {
    weight = max(0.0, exp(-dot(vP, vP) * 5.0) - 0.0067) * min(1.0, 3.0 * vDo.y);
    color = mix(vec3(0.7, 0.2, 0.04), vec3(1.5, 0.85, 0.35), vDo.y); // white hot, then a dull red
    cover = 0.0;
  } else if (vDo.x > 0.5 && vDo.x < 1.5) {
    weight = cover = (1.0 - smoothstep(0.75, 0.95, max(abs(vP.x + 0.4 * (vUv.x - 0.5) * vP.y) * 1.25 + abs(vP.y) * (0.2 + 0.5 * vUv.y), abs(vP.y)))) * vDo.y; // a lump with corners
    color = vDo.z > 1.0 ? vec3(1.1, 0.2, 0.03) * (vDo.z - 1.0) : mix(uClod, uDust, vDo.z) * 0.55; // (molten, cooling as it falls)
  } else {
    vec4 t = texture2D(uSheet, vUv);
    color = (vDo.x > 4.5 ? uMarks[int(vDo.x - 4.5)] : mix(uSoot, uDust, clamp(vDo.z, 0.0, 1.0))) * (0.45 + 1.2 * mix(t.r, t.g, vDo.w));
    weight = cover = t.a * vDo.y * smoothstep(0.0, 1.0, vP.x);
  }
  if (weight < 0.003) discard;
  gl_FragColor = vec4(mix(color, skyAt(to / far), haze), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * weight, cover);
}`;

/** One quad drawn many times, `list` [[of, what, place, seed]] of them. */
function quads(list) {
  const quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index;
  g.setAttribute('position', quad.attributes.position);
  g.setAttribute('aHow', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
  g.instanceCount = list.length;
  return g;
}
const over = { transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const UP = new THREE.Vector3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler();

/** What bars a tank's way, and what is left of posts: each drawn once and laid many times. */
const TRAPS = [
  (k) => { for (const r of [[0, 0, 0.9], [0.9, 0, 0], [-0.7, 0.8, 0.7]]) stand(k, [0, 2.2, 0], r, () => block(k, [0.7, 0.7, 7.5], [0, -0.35, 0], { paint: 'metal' })); },
  (k) => { for (let i = -1; i < 2; i++) stand(k, [i * 4.5, 0, 0], [0.5 + i * 0.12, 0, i * 0.2], () => pipe(k, [0, -1, 0], [0, 4.6, 0], 0.3, { n: 5, paint: 'dark', ends: [false, true] })); },
  (k) => { for (let i = 0; i < 4; i++) pipe(k, [i * 5 - 7.5, -0.6, 0], [i * 5 - 7.5, 3, 0.4], 0.17, { n: 4, paint: 'dark', ends: [false, true] }); for (const y of [0.9, 1.8, 2.7]) for (let i = 0; i < 3; i++) pipe(k, [i * 5 - 7.5, y, 0.2], [i * 5 - 2.5, y + (i % 2 ? 0.3 : -0.3), 0.2], 0.08, { n: 3, paint: 'dark', ends: [false, false] }); },
  (k) => { pipe(k, [0, -1, 0], [0.7, 8.5, 0.5], 0.5, { r1: 0.3, n: 5, paint: 'dark', ends: [false, true] }); pipe(k, [-1.8, 6.2, 0], [2.7, 6.9, 0.7], 0.22, { n: 4, paint: 'dark', ends: [true, true] }); },
];
/** All of it that is strewn on `field`, as one drawing: in the clumps the ground has, none evenly. */
function strewn(field, ground, r) {
  const shapes = TRAPS.map((draw) => plain(draw, IRON)), all = [], { at, belts } = field;
  for (let tries = 0; all.length < STREWN && tries < STREWN * 6; tries++) {
    const b = r.pick(belts), along = r.range(-1, 1) * b.long, u = b.u + along * Math.sin(b.turn) + r.range(-7, 7), v = b.v + along * Math.cos(b.turn);
    if (Math.abs(v) > STRIP.half + 40) continue;
    const x = at.x(u, v), z = at.z(u, v);
    _e.set(r.range(-0.2, 0.2), b.kind === 2 ? -field.heading - b.turn + r.range(-0.15, 0.15) : r.range(0, 6.28), r.range(-0.2, 0.2), 'XYZ');
    all.push(shapes[b.kind].clone().applyMatrix4(_m.compose(_p.set(x, ground(x, z), z), _q.setFromEuler(_e), _s.setScalar(r.range(0.9, 1.4)))));
  }
  const g = mergeGeometries(all);
  for (const one of [...all, ...shapes]) one.dispose();
  return g;
}

/** `strewn`, and with it what the kind of ground has round its pits, as one drawing. */
function litterOf(field, biome, ground, r) {
  const traps = strewn(field, ground, r.fork('strewn')), plates = platesOn(field, biome, ground, r.fork('plates'));
  if (!plates) return traps;
  const loose = traps.index ? traps.toNonIndexed() : traps, g = mergeGeometries([loose, plates]);
  for (const one of new Set([traps, loose, plates])) one.dispose();
  return g;
}

/** All of it in `root`, for the battle in `sim`: `sheet` the sky's sheet of clouds, `air` its sky's uniforms (surface.js). `update(dt)`; `struck`: the shells that came down in it, `left`: the hulks it laid. */
export function createWarAround(sim, root, { sheet, air }) {
  const { field, armies, places } = sim.groundFight, ground = (x, z) => sim.terrain.surfaceAt(x, z), r = createRng(sim.terrain.plan.seed).fork('war around'), line = createWarLine(sim), { biome } = sim.terrain.plan, land = WAR_LANDS[biome];
  const solid = radialFog(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const add = (mesh, name, order = 0) => { mesh.name = name; mesh.frustumCulled = false; mesh.renderOrder = order; root.add(mesh); return mesh; };
  add(new THREE.Mesh(litterOf(field, biome, ground, r), solid), 'war litter');

  // Hulks: the armies' own vehicles, burnt out. Those of days before lie where nobody drives; one of this hour's is laid where a vehicle's wreck has burnt down.
  const wrecks = armies.flatMap(({ side }) => KINDS.map((kind) => add(new THREE.InstancedMesh(plain(ATTACKERS[`${side} ${onField(side, kind)}`].draw, BURNT), solid, HULKS + (kind === 'tank' ? Math.ceil(field.hulks.length / 2) : 0)), 'hulks'))), laid = wrecks.map(() => 0);
  function hulk(k, x, z, yaw, tip, i) {
    _q.setFromEuler(_e.set(tip * 0.4, yaw, tip, 'YXZ'));
    wrecks[k].setMatrixAt(i, _m.compose(_p.set(x, ground(x, z) - 0.8, z), _q, _s.setScalar(WAR_SIZE)));
    wrecks[k].count = Math.max(wrecks[k].count, i + 1);
    wrecks[k].instanceMatrix.needsUpdate = true;
  }
  for (const mesh of wrecks) mesh.count = 0;
  field.hulks.forEach(({ u, v }, i) => {
    const k = (i % 2) * KINDS.length;
    hulk(k, field.at.x(u, v), field.at.z(u, v), r.range(0, 6.28), r.range(-0.35, 0.35), laid[k]++);
  });
  const old = [...laid], downs = [], left = [], known = new Map(); // (vehicles seen alive, and where they were last)

  // Smoke and shells.
  const list = [];
  for (let c = 0; c < COLUMNS; c++) for (let i = 0; i < PUFFS; i++) list.push([c, 0, (i + 0.35 * r.next()) / PUFFS, r.range(0, 90)]);
  for (let s = 0; s < SHELLS; s++) {
    for (let i = 0; i < DUSTS; i++) list.push([s, 2, i / DUSTS, r.range(0, 90)]);
    for (let i = 0; i < CLODS; i++) list.push([s, 1, i / CLODS, r.range(0, 90)]);
    list.push([s, 3, 0, 0]);
  }
  const dust = list.length;
  for (let i = 0; i < WAKE.puffs; i++) list.push([0, 4, 0, r.range(0, 90)]);
  const uniforms = {
    uTime: { value: 0 }, uSheet: { value: sheet }, uWind: { value: new THREE.Vector2(Math.cos(sim.terrain.plan.wind), Math.sin(sim.terrain.plan.wind)) },
    uFoot: { value: line.columns.map(() => new THREE.Vector4()) }, uStands: { value: line.columns.map(() => new THREE.Vector4()) },
    uShell: { value: Array.from({ length: SHELLS }, () => new THREE.Vector4(0, -1e4, 0, -1e3)) }, uSize: { value: new Array(SHELLS).fill(1) },
    uSoot: { value: new THREE.Color(SOOT) }, uDust: { value: new THREE.Color(land.dust) }, uClod: { value: new THREE.Color(land.clod ?? SOOT) }, uEmbers: { value: land.embers ?? 0 }, uMarks: { value: SMOKES.map(([, hex]) => new THREE.Color(hex)) },
    uSunDir: air.uSunDir, uZenith: air.uZenith, uHorizon: air.uHorizon,
  };
  const smoke = quads(list), risen = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 4).fill(-1e3), 4).setUsage(THREE.DynamicDrawUsage);
  smoke.setAttribute('aAt', risen);
  let puffs = 0;
  function rises(x, z) {
    const n = dust + (puffs++ % WAKE.puffs);
    risen.setXYZW(n, x, ground(x, z) + 1, z, line.time);
    risen.addUpdateRange(4 * n, 4);
    risen.needsUpdate = true;
  }
  /** `n` puffs of dust blown up before a gun that fires from `pos` along `dir`, in a fan; fewer, and nearer to it, before one `drawn` smaller. */
  function kick(pos, dir, full, drawn) {
    const n = Math.round(full * drawn);
    for (let i = 0; i < n; i++) {
      const out = drawn * (3 + 11 * r.next()), aside = (i - (n - 1) / 2) * (1.2 + out * 0.22);
      rises(pos.x + dir.x * out - dir.z * aside, pos.z + dir.z * out + dir.x * aside);
    }
  }
  /** Dust behind what drives over (x, z) toward (dx, dz). */
  function wake(x, z, dx, dz) {
    const aside = puffs % 2 ? 4 : -4;
    rises(x - dx * WAKE.back - dz * aside, z - dz * WAKE.back + dx * aside);
  }
  add(new THREE.Mesh(smoke, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, ...over })), 'war smoke', -1);
  let shells = 0;

  // The black places shells leave: a patch of the ground's own corners each, dark at its middle.
  const scars = new THREE.BufferGeometry(), corners = SCAR * SCAR, at = new Float32Array(SCARS * corners * 3).fill(-1e4), uv = new Float32Array(SCARS * corners * 3), index = [];
  for (let s = 0; s < SCARS; s++) {
    const seed = r.next();
    for (let j = 0; j < SCAR; j++) for (let i = 0; i < SCAR; i++) uv.set([(i / (SCAR - 1)) * 2 - 1, (j / (SCAR - 1)) * 2 - 1, seed], 3 * (s * corners + j * SCAR + i));
    for (let j = 0; j < SCAR - 1; j++) for (let i = 0; i < SCAR - 1; i++) { const k = s * corners + j * SCAR + i; index.push(k, k + SCAR, k + 1, k + 1, k + SCAR, k + SCAR + 1); }
  }
  const spots = new THREE.BufferAttribute(at, 3);
  scars.setAttribute('position', spots);
  scars.setAttribute('aUv', new THREE.BufferAttribute(uv, 3));
  scars.setIndex(index);
  add(new THREE.Mesh(scars, new THREE.ShaderMaterial({
    vertexShader: 'attribute vec3 aUv; varying vec3 vUv; void main() { vUv = aUv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); gl_Position.z -= 0.0004 * gl_Position.w; }',
    fragmentShader: `varying vec3 vUv; void main() { float a = atan(vUv.y, vUv.x), r = length(vUv.xy) * (1.0 + 0.16 * sin(a * 5.0 + vUv.z * 40.0) + 0.1 * sin(a * 11.0 + vUv.z * 70.0)), k = 0.8 * (1.0 - smoothstep(0.25, 0.95, r)); if (k < 0.01) discard; gl_FragColor = vec4(0.012, 0.009, 0.007, k); }`,
    transparent: true, depthWrite: false,
  })), 'war scars', -2);
  let scarred = 0;
  function scar(x, z, size) {
    const s = scarred++ % SCARS, wide = WIDE * size;
    for (let k = 0; k < corners; k++) {
      const n = 3 * (s * corners + k), px = x + uv[n] * wide, pz = z + uv[n + 1] * wide;
      at[n] = px; at[n + 1] = ground(px, pz) + 0.25; at[n + 2] = pz;
    }
    spots.addUpdateRange(3 * s * corners, 3 * corners);
    spots.needsUpdate = true;
  }

  for (let i = 0; i < SCARS * 0.6; i++) { // (they have been at it a while)
    const h = line.heavy[i % line.heavy.length], u = h.u + r.range(-90, 90), v = h.v + r.range(-55, 55);
    scar(field.at.x(u, v), field.at.z(u, v), r.range(0.8, 1.5));
  }

  // The shadow and the light under each vehicle, and the ring round each gun and bunker.
  const most = armies.length * ARMY / warShareOf('tank') + 2 * places.length; // (both armies at their fullest, and every gun and bunker)
  const marks = quads([[0, 0, 0, 0]]), attribute = (name, n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(most * n), n).setUsage(THREE.DynamicDrawUsage); marks.setAttribute(name, a); return a; };
  marks.deleteAttribute('aHow');
  const markAt = attribute('aAt', 4), markLies = attribute('aLies', 4), markFoot = attribute('aFoot', 3);
  add(new THREE.Mesh(marks, new THREE.ShaderMaterial({ vertexShader: GROUND_VERTEX, fragmentShader: GROUND_FRAGMENT, ...over })), 'war lights', -1);
  let lit = 0;
  function light(ship, side, size, wide, long, back) {
    if (lit === most) return;
    const { position: p, quaternion: q } = ship.flight, n = lit++;
    markAt.setXYZW(n, p.x, ground(p.x, p.z), p.z, side === 'compact' ? 1 : -1);
    markLies.setXYZW(n, q.x, q.y, q.z, q.w);
    markFoot.setXYZ(n, wide * size, long * size, back * size);
  }

  /** One comes down at (x, z), `size` large: the ground goes up, and is left black. */
  function shell(x, z, size) {
    uniforms.uShell.value[shells].set(x, ground(x, z), z, line.time);
    uniforms.uSize.value[shells] = size;
    shells = (shells + 1) % SHELLS;
    scar(x, z, size);
  }

  return {
    line, shell, kick,
    struck: line.struck,
    /** The hulks laid in the last update, `[{ x, z }]`. */
    left,
    update(dt) {
      left.length = 0;
      line.step(dt);
      uniforms.uTime.value = line.time;
      line.columns.forEach((c, i) => {
        uniforms.uFoot.value[i].set(c.x, c.y, c.z, c.born);
        uniforms.uStands.value[i].set(c.high, c.wide, Math.min(c.ends, 1e7), FORMS[c.kind] + (c.kind === 'marks' ? SMOKES.findIndex(([side]) => side === c.side) : 0));
      });
      for (const s of line.struck) shell(s.x, s.z, s.size);
      lit = 0;
      armies.forEach((a, k) => {
        const { list: driven } = a.driven;
        for (let i = 0; i < driven.length; i++) {
          const { ship, yaw, kind } = driven[i], p = ship.flight.position;
          if (!ship.alive) continue;
          const [wide, long, back] = FEET[a.side][kind] ?? FEET[a.side].heavy;
          light(ship, a.side, ship.sized, wide, long, back);
          let was = known.get(ship);
          if (!was) known.set(ship, (was = { k: k * KINDS.length + KINDS.indexOf(kind), x: p.x, z: p.z, yaw, px: p.x, pz: p.z }));
          was.x = p.x; was.z = p.z; was.yaw = yaw;
          const dx = p.x - was.px, dz = p.z - was.pz, gone = Math.hypot(dx, dz);
          if (gone < WAKE.every) continue;
          wake(p.x, p.z, dx / gone, dz / gone);
          was.px = p.x; was.pz = p.z;
        }
      });
      for (const p of places) for (const post of ['gun', 'bunker']) if (p[post]?.alive) light(p[post], p[post].side, LARGER, RINGS[post], 0, 0);
      marks.instanceCount = lit;
      markAt.needsUpdate = markLies.needsUpdate = markFoot.needsUpdate = true;
      for (const [ship, was] of known) if (!ship.alive) { known.delete(ship); downs.push({ ...was, at: line.time + LEAVES }); }
      while (downs.length && downs[0].at <= line.time) {
        const d = downs.shift();
        left.push(d);
        hulk(d.k, d.x, d.z, d.yaw, 0.12 * Math.sin(d.x), old[d.k] + ((laid[d.k]++ - old[d.k]) % HULKS));
      }
    },
  };
}
