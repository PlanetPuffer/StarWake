// The war further off: over any planet with targets on it, two or three columns of smoke, flashes low in the haze and now
// and then a line of tracer going up. All of it stands past the edge of the ground that can be flown over, so nothing here
// is ever a target or taken for one. One draw, moved by its shader; it draws from a stream of its own seed.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { SURFACE } from '../gen/terrain.js';
import { TILE_GLSL } from './skybake.js';
import { SKY_GLSL } from './skyclouds.js';

const PAST = [600, 950]; // how far past the arena's edge it stands: more than anything in it reaches
const PUFFS = 30;     // puffs in a column of smoke…
const RISE = 80;      // …each this many seconds going up it…
const GROWN = [0.55, 2.3], VARIED = [0.8, 0.4], ASTRAY = 0.7; // …as wide as this and by this more at its top, for the column's width, by a chance share of it, and off its line by this share of its own width
const WANDER = 240, FLARE = [0.6, 0.6]; // how wide a flash's place is, and its size, by a chance share
const CLIMB = [210, 16], FADES = [2.2, 3.8], SWAY = 0.5; // a round's speed up and what it loses of it, when it is spent, and how far one burst's lean strays from the last's
const FLASHES = 7, LINES = 3, ROUNDS = 9; // flashes, and lines of tracer of this many rounds each
export const LEAN = 0.55; // how far a column leans on the wind at its top, a share of its height
const SMOKE = 0, FLASH = 1, TRACER = 2, SHIP = 3;
const PAIRS = 8, SPECK = 15, ROUND = [70, 130], OVER = [180, 460]; // two armies' ships beyond where you can fly: so many pairs, as specks this wide, that turn about each other so far apart, so far up

/** Where the war off `terrain`'s arena stands, `air` with ships that fight over it: its `smokes`, `flashes`, `lines` of tracer and `pairs` of ships, each { x, y, z, reach, … }: `reach` is how far over the ground any of it gets from its foot (or, smoke, from its leaning line). */
export function planFarWar(terrain, air = false) {
  const { seed, wind } = terrain.plan, r = createRng(seed).fork('far war'), front = r.range(0, Math.PI * 2);
  /** A place the way `angle`, past the arena's edge (a square), and further where a wind blowing in would lean its smoke, `high`, over it. */
  const spot = (angle, high = 0) => {
    const cx = Math.cos(angle), cz = Math.sin(angle), long = Math.max(Math.abs(cx), Math.abs(cz));
    const inward = -(long === Math.abs(cx) ? Math.sign(cx) * Math.cos(wind) : Math.sign(cz) * Math.sin(wind));
    const far = (SURFACE.half + r.range(...PAST) + Math.max(0, inward) * LEAN * high) / long, x = cx * far, z = cz * far;
    return { x, y: Math.max(terrain.surfaceAt(x, z), terrain.mean - 40), z, high };
  };
  // Most of it one way, the front's, and a column of smoke behind you: a war has a side to it.
  const across = (GROWN[0] + GROWN[1]) * (VARIED[0] + VARIED[1]) * (1 + ASTRAY) * Math.SQRT1_2; // a puff's half side at its widest and turned, and how far astray it is
  const smokes = Array.from({ length: r.int(2, 3) }, (_, i) => ({ ...spot(front + [-0.5, 2.6, 0.45][i] + r.range(-0.3, 0.3), r.range(620, 940)), wide: r.range(75, 115) })).map((s) => ({ ...s, reach: s.wide * across }));
  const flashes = Array.from({ length: FLASHES }, (_, i) => ({ ...spot(front + (i - (FLASHES - 1) / 2) * 0.3 + r.range(-0.15, 0.15)), wide: r.range(420, 760) })).map((f) => ({ ...f, reach: (WANDER + f.wide * (FLARE[0] + FLARE[1])) / 2 }));
  const lines = Array.from({ length: LINES }, (_, i) => ({ ...spot(front + (i - 1) * 0.6 + r.range(-0.2, 0.2)), lean: r.range(0.25, 0.7) * (i % 2 ? 1 : -1) })).map((l) => ({ ...l, reach: Math.sin(Math.atan(Math.abs(l.lean) + SWAY / 2)) * (CLIMB[0] * FADES[1] - CLIMB[1] * FADES[1] ** 2) }));
  const pairs = Array.from({ length: air ? PAIRS : 0 }, () => ({ ...spot(front + r.range(-1.1, 1.1)), up: r.range(...OVER), round: r.range(...ROUND), seed: r.range(0, 90) })).map((s) => ({ ...s, reach: s.round * 2 + SPECK }));
  return { smokes, flashes, lines, pairs };
}

const VERTEX = /* glsl */ `
#define SPECK_W ${SPECK.toFixed(1)}
attribute vec4 aAt; // its foot, and which it is: smoke, flash, tracer or ship
attribute vec4 aHow; // smoke: how high, how wide, its place in the column, its tile and spin; flash: its width; tracer: its lean, its place in the line, its line; ship: how high, how far round, which of the two, its seed
uniform float uTime;
uniform vec2 uWind;
varying vec2 vUv, vAcross;
varying vec3 vWorld;
varying vec3 vDo; // which it is, how much of it is there, how high over its foot
uniform vec3 uSunDir;
${TILE_GLSL}
float hash(float x) { return fract(sin(x * 127.1 + 31.7) * 43758.5453); }
void main() {
  vec3 at = aAt.xyz, right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec2 p = position.xy, size = vec2(1.0);
  float share = 0.0, high = 0.0;
  vAcross = p * 2.0;
  vUv = p + 0.5;
  if (aAt.w < 0.5) {
    float t = fract(aHow.z + uTime / ${RISE.toFixed(1)}), seed = aHow.w, s = aHow.y * (${GROWN.join(' + ')} * t) * (${VARIED.join(' + ')} * hash(seed)), turn = (hash(seed + 3.0) - 0.5) * (2.0 + 1.6 * t);
    high = t * aHow.x;
    at += vec3(uWind.x, 0.0, uWind.y) * t * t * aHow.x * ${LEAN.toFixed(2)} + vec3(0.0, high, 0.0) + vec3(hash(seed + 5.0) - 0.5, 0.0, hash(seed + 7.0) - 0.5) * s * ${ASTRAY};
    size = vec2(s);
    p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
    share = pow(max(1.0 - t, 0.0), 0.8) * smoothstep(0.0, 0.06, t);
    vUv = puffTile(vUv, floor(hash(seed + 9.0) * 3.99));
    vAcross.x = 0.5 + 0.5 * dot(uSunDir, right);
  } else if (aAt.w < 1.5) { // each goes off when its own clock comes round, now and then, a little to one side
    float clock = uTime / (2.6 + 2.2 * hash(aHow.y)) + hash(aHow.y + 2.0) * 9.0, beat = floor(clock), t = clock - beat;
    size = vec2(aHow.x, aHow.x * 0.55) * (${FLARE.join(' + ')} * hash(beat + aHow.y));
    vUv = puffTile(vUv, floor(hash(beat + aHow.y * 3.0) * 3.99)); // what it lights is smoke
    at += right * (hash(beat * 1.7 + aHow.y) - 0.5) * ${WANDER.toFixed(1)} + vec3(0.0, 24.0, 0.0);
    share = step(0.45, hash(beat * 2.3 + aHow.y)) * (exp(-t * 16.0) + 0.6 * exp(-(t - 0.16) * (t - 0.16) * 484.0)) * smoothstep(0.0, 0.012, t);
  } else if (aAt.w > 2.5) { // one of two that turn about each other, never twice the same way round, now and then with a flash of its guns
    float seed = aHow.w, a = uTime * (0.55 + 0.3 * hash(seed)) + seed + 1.1 * sin(uTime * 0.23 + seed) + aHow.z * (2.6 + 0.5 * sin(uTime * 0.31 + seed));
    at += right * cos(a) * aHow.y * (1.3 + 0.5 * sin(uTime * 0.17 + seed)) + up * (aHow.x + sin(a * 1.3) * aHow.y * 0.45);
    size = vec2(SPECK_W, SPECK_W * 0.45);
    float turn = 0.6 * sin(a);
    p = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
    high = step(0.93, hash(floor(uTime * 7.0) + seed + aHow.z * 3.0)); // its guns
    share = 1.0;
  } else { // rounds one after another up the same path, every so often
    float clock = uTime / 13.0 + hash(aHow.z + 1.0), beat = floor(clock), t = (clock - beat) * 13.0 - aHow.y * 0.27, lean = aHow.x + (hash(beat + aHow.z) - 0.5) * ${SWAY};
    vec3 along = normalize(vec3(right.x * lean, 1.0, right.z * lean));
    high = t * ${CLIMB[0].toFixed(1)} - t * t * ${CLIMB[1].toFixed(1)};
    at += along * high;
    vec3 seen = along;
    right = normalize(cross(seen, cameraPosition - at));
    up = seen;
    size = vec2(12.0, 46.0);
    share = step(0.0, t) * (1.0 - smoothstep(${FADES.join(', ')}, t)) * step(0.3, hash(beat * 3.1 + aHow.z));
  }
  at += right * p.x * size.x + up * p.y * size.y;
  vWorld = at;
  vDo = vec3(aAt.w, share, high);
  gl_Position = share > 0.002 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

// Light goes over what is behind it and smoke covers it: both in one draw, the colour weighed by its cover once it is as the screen shows it.
const FRAGMENT = /* glsl */ `
uniform sampler2D uSheet;
uniform vec3 uSmoke;
uniform float uClear;
varying vec2 vUv, vAcross;
varying vec3 vWorld;
varying vec3 vDo;
${SKY_GLSL}
void main() {
  vec3 to = vWorld - cameraPosition;
  float far = length(to), haze = 0.62 * smoothstep(200.0, 3200.0, far), weight, cover = 0.0;
  if (vDo.x < 0.5) {
    vec4 t = texture2D(uSheet, vUv);
    gl_FragColor = vec4(mix(uSmoke * (0.55 + 1.1 * mix(t.r, t.g, vAcross.x)), skyAt(to / far), haze), 1.0);
    weight = cover = t.a * vDo.y * 0.7 * smoothstep(0.0, 130.0, vDo.z) * uClear; // its foot is lost in the haze along the ground
  } else if (vDo.x > 2.5) {
    gl_FragColor = vec4(mix(vDo.z > 0.5 ? vec3(1.3, 0.7, 0.3) : uSmoke * 0.35, skyAt(to / far), haze), 1.0);
    weight = cover = (1.0 - smoothstep(0.5, 1.0, abs(vAcross.x) + abs(vAcross.y))) * 0.85 * uClear;
  } else {
    float r = dot(vAcross, vAcross), glow = vDo.x < 1.5 ? (exp(-r * 2.6) - 0.074) * (0.25 + 0.75 * texture2D(uSheet, vUv).a) : exp(-vAcross.x * vAcross.x * 4.0) * max(0.0, 1.0 - vAcross.y * vAcross.y);
    gl_FragColor = vec4(vDo.x < 1.5 ? vec3(0.46, 0.2, 0.07) : vec3(1.3, 0.5, 0.14), 1.0);
    weight = max(0.0, glow) * vDo.y * (1.0 - 0.5 * haze) * uClear;
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * weight, cover);
}`;

/**
 * The war past the edge of `terrain`, its smoke off `sheet` and lost in the distance in the colours of `sky` (the
 * uniforms of the surface's sky). `update(time, clear)` moves it, `clear` (1 to 0) how much of it the air lets through.
 */
export function createFarWar(terrain, sheet, sky, { air = false } = {}) {
  const { smokes, flashes, lines, pairs } = planFarWar(terrain, air), at = [], how = [];
  smokes.forEach((s, k) => {
    for (let i = 0; i < PUFFS; i++) { at.push(s.x, s.y, s.z, SMOKE); how.push(s.high, s.wide, i / PUFFS, k * PUFFS + i); }
  });
  flashes.forEach((f, k) => { at.push(f.x, f.y, f.z, FLASH); how.push(f.wide, k + 1, 0, 0); });
  lines.forEach((l, k) => { for (let i = 0; i < ROUNDS; i++) { at.push(l.x, l.y, l.z, TRACER); how.push(l.lean, i, k + 1, 0); } });
  pairs.forEach((s) => { for (const k of [0, 1]) { at.push(s.x, s.y, s.z, SHIP); how.push(s.up, s.round, k, s.seed); } });
  const quad = new THREE.PlaneGeometry(1, 1), geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  geometry.setAttribute('position', quad.attributes.position);
  geometry.setAttribute('aAt', new THREE.InstancedBufferAttribute(new Float32Array(at), 4));
  geometry.setAttribute('aHow', new THREE.InstancedBufferAttribute(new Float32Array(how), 4));
  geometry.instanceCount = at.length / 4;
  const uniforms = {
    uSheet: { value: sheet }, uTime: { value: 0 }, uClear: { value: 1 }, uSmoke: { value: new THREE.Color(0x3a3532) },
    uWind: { value: new THREE.Vector2(Math.cos(terrain.plan.wind), Math.sin(terrain.plan.wind)) },
    uSunDir: sky.uSunDir, uZenith: sky.uZenith, uHorizon: sky.uHorizon,
  };
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  }));
  mesh.name = 'far war';
  mesh.frustumCulled = false; // it is all round the arena
  mesh.renderOrder = -3; // behind the clouds
  return {
    mesh,
    update(time, clear) {
      uniforms.uTime.value = time;
      uniforms.uClear.value = clear;
      mesh.visible = clear > 0;
    },
    dispose() {
      geometry.dispose();
      mesh.material.dispose();
    },
  };
}
