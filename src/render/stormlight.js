// What a Storm Fort throws, drawn (docs/superpowers/specs/2026-12-25-storm-fort-design.md): its darts on their wires, the
// gas it lays and the lightning that runs down it, its chains, its balls of lightning; its walls and its surge are stormwalls.js's, its bubble stormbubble.js's. All of the light is one draw of quads whose
// buffers are made once, laid anew each frame from the sim's own state (sim/stormfortfight.js) and turned to the eye by the
// shader; a dart is a model of the ship kit's. Nothing it draws covers the screen, and a bolt flashes once.
import * as THREE from 'three';
import { CROWN_HEADS, SPIRE_HEAD, UNIT, dart } from '../gen/warships/stormfort.js';
import { createKit } from '../gen/shipkit/kit.js';
import { BALL, BUBBLE, PULSE, SPEAR, headOf } from '../sim/stormfortfight.js';
import { CHAIN } from '../sim/stormchain.js';
import { THUNDER } from '../sim/stormcloud.js';
import { gunPoint } from '../sim/pivots.js';
import { assembleKitShip } from './kitship.js';
import { createStormBubble } from './stormbubble.js';
import { createStormCloud } from './stormcloud.js';
import { relit } from './stormfortview.js';
import { createStormWalls } from './stormwalls.js';

const QUADS = 8000;
const WAY = 48;        // a jet of gas is this many straight pieces…
const FINE = 2, KINKS = WAY * 2 ** FINE; // …each kinked into 4 by the lightning down it…
const FORKS = 7, TWIG = 16, TWIGS = 2, SPRIG = 8; // …which forks: so many off it, of so many pieces, each with twigs of its own
const FORK_POINTS = (TWIG + 1) + TWIGS * (SPRIG + 1), POINTS = KINKS + 1 + FORKS * FORK_POINTS;
const BOLTS = 6;       // struck and still seen at once
const WIRE = 20;
const WAVES = 10;
const POOL = 15, CATCHES = 24; // the gas gathers this wide where it ends, a chain's, that takes whoever is near it
const KEEP_HEADS = [...CROWN_HEADS, SPIRE_HEAD];
const BLAST = 60;      // puffs of gas in a pulse
const BALL_LOOK = 7;   // half as wide as a ball of lightning is drawn
const EASE = 0.14;     // with flashes reduced a bolt takes this long to come up
const HAZE = [0.62, 0.76, 1], GAS = [0.55, 0.68, 0.9], LAID = [0.16, 0.42, 1.25];
const THIN = 0.12;     // gas and glows are this faint right before the eye
const FLIES = 0.6, STUCK = 0.3; // a dart in the air, and in a ship, which is far smaller than it, as much of the size it has in its gun
const RIBBON = 0, GLOW = 1, PUFF = 2, JET = 3, WAY_LAID = 3.5; // (a jet, but bluer: a way through the cloud, that is not to be taken for the lightning)

const vertexShader = /* glsl */`
attribute vec3 along; attribute vec4 shape; attribute vec2 size; // shape: across, up (a ribbon's: how far along it), its kind, its light; size: half as wide (world units), and the most pixels a ribbon's thread takes
uniform float uPixel, uFine;
varying vec4 vShape;
void main() {
  vec4 p = modelViewMatrix * vec4(position, 1.0);
  float dot1 = max(-p.z, 1.0) * uPixel, wide = size.x;
  vShape = shape;
  if (shape.z > 0.5) vShape.w *= mix(${THIN}, 1.0, smoothstep(20.0, 160.0, -p.z)); // you see out from inside it
  if (shape.z > 1.5 && shape.z < 2.5) { // a puff you are in is not drawn: it would cover the screen
    vShape.w *= smoothstep(0.6, 1.6, -p.z / wide);
    if (-p.z < 0.6 * wide) wide = 0.0;
  }
  if (shape.z > 0.5 && shape.z < 2.5) p.xy += shape.xy * wide;
  else {
    vec3 d = (modelViewMatrix * vec4(along, 0.0)).xyz, across = cross(d, p.xyz);
    float l = length(across);
    vShape.w *= min(1.0, 0.05 + 1.2 * pow(max(l / (length(d) * length(p.xyz) + 1e-6), 0.0), 1.6)); // seen end on, its haze would pile up
    if (shape.z < 0.5) {
      vShape.w *= min(1.0, 0.35 + wide / (dot1 * 0.5));
      wide = min(dot1 * size.y * uFine, max(wide, dot1 * 0.42)) * 9.0;
    } else { // gas you are in or right by is thin air, and never wider than a rope: near the eye its quads would be sheets
      wide = max(min(wide, 0.07 * max(-p.z, 0.0)), dot1 * 2.0);
      vShape.w *= smoothstep(6.0, 36.0, -p.z);
    }
    if (l > 1e-6) p.xyz += across / l * shape.x * wide;
  }
  gl_Position = projectionMatrix * p;
}`;
const vec = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(', ')})`;
const fragmentShader = /* glsl */`
varying vec4 vShape; uniform float uTime;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float light = vShape.w;
  if (vShape.z > 2.5) { // a jet of gas, seen by its puffs, that run along it
    float fall = 1.0 - abs(vShape.x), c = n(vec2(vShape.y * 0.16 - uTime * 5.0, vShape.x * 1.6 + 3.0)) * 0.6 + n(vec2(vShape.y * 0.5 - uTime * 9.0, vShape.x * 3.5)) * 0.4;
    float rope = 0.0; // …and wound of three strands
    for (int k = 0; k < 3; k++) { float s = vShape.x - 0.55 * sin(vShape.y * 0.055 + float(k) * 2.094 - uTime * 1.6); rope += exp(-s * s * 26.0); }
    gl_FragColor = vec4(mix(${vec(GAS)}, ${vec(LAID)}, step(3.2, vShape.z)) * (fall * fall * (0.2 + 0.9 * smoothstep(0.3, 0.75, c)) + 0.6 * rope * min(1.0, 3.0 * fall) * (0.3 + 0.9 * c)) * light, 1.0);
    return;
  }
  float r = vShape.z < 0.5 ? abs(vShape.x) : length(vShape.xy);
  if (r > 1.0) discard;
  float fall = 1.0 - r;
  if (vShape.z < 0.5) gl_FragColor = vec4((vec3(1.2) * (1.0 - smoothstep(0.05, 0.12, r)) + ${vec(HAZE)} * (0.07 * pow(max(fall, 0.0), 3.0) + 0.32 * pow(max(fall, 0.0), 9.0))) * light, 1.0); // a thread a ninth of it, its haze the rest
  else if (vShape.z < 1.5) gl_FragColor = vec4(${vec(HAZE)} * (0.16 * pow(max(fall, 0.0), 2.2) + 0.7 * pow(max(fall, 0.0), 9.0)) * light, 1.0);
  else {
    float s = fract(vShape.z) * 370.0, c = n(vShape.xy * 1.6 + s) * 0.65 + n(vShape.xy * 4.2 - s + uTime * 0.4) * 0.35;
    gl_FragColor = vec4(${vec(GAS)} * pow(max(fall, 0.0), 1.3) * smoothstep(0.22, 0.85, c + 0.25 * fall) * light, 1.0);
  }
}`;

/** A number from 0 to 1 of `seed` and `i` alone. */
function rnd(seed, i) {
  let h = Math.imul(seed ^ 0x5bd1e995, 0x27d4eb2d) ^ Math.imul(i + 1, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 0x100000000;
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _p = new THREE.Vector3(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0.1, 1, 0);

/** A way across `d` at random, into `out`. */
function across(d, seed, i, out) {
  out.set(rnd(seed, i) - 0.5, rnd(seed, i + 1) - 0.5, rnd(seed, i + 2) - 0.5);
  return out.addScaledVector(d, -out.dot(d) / (d.lengthSq() || 1)).normalize();
}

/** The way a jet of gas takes from `a` to `b`, swaying as at `time`: its first `n` + 1 places of WAY + 1, into `out`. */
function streamWay(a, b, seed, time, n, out) {
  _d.copy(b).sub(a);
  const long = _d.length();
  across(_d, seed, 0, _x);
  _y.crossVectors(_d, _x).normalize();
  for (let i = 0; i <= n; i++) {
    const u = i / WAY, hold = Math.min(1, u * 3, (1 - u) * 14);
    let p = 0, q = 0;
    for (let w = 0; w < WAVES; w++) {
      const s = Math.sin(u * (2 + w * 3.1 + rnd(seed, 10 + w) * 2) * 3.1 + rnd(seed, 30 + w) * 6.3 + time * (rnd(seed, 50 + w) - 0.5) * (3 + w) * 1.6) * (0.0085 / (1 + w * 0.62)) * long * hold;
      if (w % 2) p += s; else q += s;
    }
    _p.copy(a).addScaledVector(_d, u).addScaledVector(_x, p).addScaledVector(_y, q).toArray(out, i * 3);
  }
}

/** Kinks the line in `out` whose ends stand at points `at` and `at + n` (`n` a power of two): each half's middle put off by up to `rough` of its length. */
function kink(out, at, n, rough, seed) {
  for (let step = n; step > 1; step /= 2) for (let i = 0; i < n; i += step) {
    _a.fromArray(out, (at + i) * 3);
    _b.fromArray(out, (at + i + step) * 3);
    _d.copy(_b).sub(_a);
    const long = _d.length(), k = (at + i) * 7 + step;
    across(_d, seed, k, _x);
    _a.addScaledVector(_d, 0.38 + 0.24 * rnd(seed, k + 3)).addScaledVector(_x, long * rough * (0.25 + rnd(seed, k + 4))).toArray(out, (at + i + step / 2) * 3);
  }
}

/** A line of `n` pieces from the point at `from` of `out`, laid at `at`: `long`, on the way it was going there but off to a side. */
function fork(out, from, at, n, long, seed) {
  _a.fromArray(out, from * 3);
  _d.fromArray(out, (from + 1) * 3).sub(_a);
  if (_d.lengthSq() < 1e-9) _d.set(0, 1, 0);
  _d.normalize();
  across(_d, seed, 1, _x);
  _d.addScaledVector(_x, 0.6 + 0.7 * rnd(seed, 5)).normalize();
  _a.toArray(out, at * 3);
  _a.addScaledVector(_d, long).toArray(out, (at + n) * 3);
  kink(out, at, n, 0.17, seed);
}

/** The lightning of a bolt that struck, down the jet of gas `way`, into `out`: its channel, then its forks and their twigs. */
function strikeShape(way, seed, out) {
  for (let i = 0; i <= WAY; i++) for (let c = 0; c < 3; c++) out[i * 2 ** FINE * 3 + c] = way[i * 3 + c];
  for (let i = 0; i < WAY; i++) kink(out, i * 2 ** FINE, 2 ** FINE, 0.1, seed);
  const whole = Math.min(420, _a.fromArray(way, 0).distanceTo(_b.fromArray(way, WAY * 3)));
  for (let f = 0; f < FORKS; f++) {
    const at = KINKS + 1 + f * FORK_POINTS, long = whole * 0.25 * (0.2 + 0.8 * rnd(seed, 90 + f) * rnd(seed, 110 + f));
    fork(out, Math.floor(KINKS * (0.1 + 0.8 * rnd(seed, 70 + f))), at, TWIG, long, seed * 3 + f);
    for (let t = 0; t < TWIGS; t++) fork(out, at + 2 + Math.floor(rnd(seed, 130 + f * 2 + t) * (TWIG - 4)), at + TWIG + 1 + t * (SPRIG + 1), SPRIG, long * 0.45, seed * 5 + f * 2 + t);
  }
}

const PIECE = 12, CRACKS = 32; // a limb's piece of the Thunderhead's: its gas, and its lightning, in so many
const BEADS = 4;        // sparks running along each of a chain's threads
const VENTS = 90;       // puffs of gas as it vents

const lessMotion = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');

/** What the Storm Fort throws, under `scene`; `calm()`: whether flashes are to be reduced, for someone who asked for less motion. */
export function createStormLight(scene, { calm = () => lessMotion?.matches === true } = {}) {
  let mesh = null, quads = 0; // made as the first Storm Fort comes
  const at = { pos: null, along: null, shape: null, size: null };
  const way = new Float32Array((WAY + 1) * 3), wire = new Float32Array((WIRE + 1) * 3), piece = new Float32Array((CRACKS + 10) * 3);
  const struck = Array.from({ length: BOLTS }, () => ({ bolt: null, points: new Float32Array(POINTS * 3) }));
  let nextStruck = 0;
  const darts = [];
  let model = null;

  function build() {
    const geometry = new THREE.BufferGeometry(), index = new Uint16Array(QUADS * 6);
    for (let i = 0; i < QUADS; i++) index.set([0, 1, 2, 1, 3, 2].map((k) => i * 4 + k), i * 6);
    for (const [name, key, n] of [['position', 'pos', 3], ['along', 'along', 3], ['shape', 'shape', 4], ['size', 'size', 2]]) {
      const attribute = new THREE.BufferAttribute(new Float32Array(QUADS * 4 * n), n).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
      at[key] = attribute;
    }
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { uTime: { value: 0 }, uPixel: { value: 0.001 }, uFine: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    mesh.name = 'stormlight';
    mesh.frustumCulled = false; // laid anew each frame
    mesh.renderOrder = 5;
    scene.add(mesh);
  }

  /** Corner `c` of the next quad. */
  function corner(c, x, y, z, dx, dy, dz, sx, sy, kind, light, wide, most) {
    const i = quads * 4 + c;
    at.pos.setXYZ(i, x, y, z);
    at.along.setXYZ(i, dx, dy, dz);
    at.shape.setXYZW(i, sx, sy, kind, light);
    at.size.setXY(i, wide, most);
  }
  /** The `n` + 1 places of `line` from its `from`th, as a ribbon `wide` (`wide1` at its far end), as bright as `light(u, i)`, or `light` throughout. */
  function ribbon(line, from, n, wide, light, { kind = RIBBON, wide1 = wide, most = 3.4 } = {}) {
    let run = 0;
    for (let i = 0; i < n && quads < QUADS; i++, quads++) {
      const o = (from + i) * 3, u = i / n, v = (i + 1) / n;
      const x = line[o], y = line[o + 1], z = line[o + 2], X = line[o + 3], Y = line[o + 4], Z = line[o + 5];
      const b = i > 0 ? o - 3 : o, e = i < n - 1 ? o + 6 : o + 3; // its corners lie square to the way through each end, as its neighbours' do
      const long = Math.hypot(X - x, Y - y, Z - z), l0 = typeof light === 'number' ? light : light(u, i), l1 = typeof light === 'number' ? light : light(v, i + 1);
      const w0 = wide + (wide1 - wide) * u, w1 = wide + (wide1 - wide) * v;
      for (const s of [0, 1]) {
        corner(s, x, y, z, X - line[b], Y - line[b + 1], Z - line[b + 2], s * 2 - 1, run, kind, l0, w0, most);
        corner(s + 2, X, Y, Z, line[e] - x, line[e + 1] - y, line[e + 2] - z, s * 2 - 1, run + long, kind, l1, w1, most);
      }
      run += long;
    }
  }
  /** A round of light at `p`, `r` across its half; with `seed` (0 to 1) a puff of gas. */
  function glow(p, r, light, seed = -1) {
    if (quads >= QUADS || light <= 0.004) return;
    for (let c = 0; c < 4; c++) corner(c, p.x, p.y, p.z, 0, 0, 0, (c % 2) * 2 - 1, c < 2 ? -1 : 1, seed < 0 ? GLOW : PUFF + seed * 0.4, light, r, 0);
    quads++;
  }

  /** Dart `n` at `p`, its point along `to`, `size` times as big as in its gun. */
  function showDart(n, palette, p, to, size) {
    if (!model) {
      const k = createKit({ fine: true });
      dart(k);
      model = { geometry: k.finish(), flames: null, parts: k.parts };
    }
    if (!darts[n]) {
      darts[n] = assembleKitShip(model, { palette, radius: 1, flame: 1 });
      darts[n].object.name = 'stormdart';
      scene.add(darts[n].object);
    }
    const { object } = darts[n];
    object.visible = true;
    object.scale.setScalar(UNIT * size);
    object.position.copy(p);
    object.quaternion.setFromRotationMatrix(_m.lookAt(_a.set(0, 0, 0), to, _up));
  }

  /** Spear `s` of `boss`: its gun's glint, or its dart and its wire, with the shocks that run along it. */
  function spear(boss, s, n, time, lag, placeOf) {
    if (s.mode === 'aim') {
      const g = Math.min(1, s.on / SPEAR.tell);
      if (s.on > 0) { glow(s.pos, 5 + 12 * g, 1.3 * g); glow(s.pos, 3 + 3 * g, 1.6 * g); }
      return;
    }
    const from = gunPoint(s.part, 0, _y), slack = s.mode === 'in' ? 0.012 : 0.03, gone = s.mode === 'reel' ? Math.min(1, s.t / SPEAR.reel) : 0;
    _p.copy(s.mode === 'in' ? placeOf(s.who).position : s.pos);
    if (s.mode === 'fly') _p.addScaledVector(s.vel, -lag);
    if (gone > 0) _p.lerp(from, gone);
    _d.copy(_p).sub(from);
    const long = _d.length();
    if (long < 1) return;
    if (s.mode === 'fly') showDart(n, boss.palette, _p, _d, FLIES);
    else if (s.mode === 'in') showDart(n, boss.palette, _a.copy(_p).addScaledVector(_d, -3 / long), _d, STUCK); // its point in the hull
    across(_d, n + 1, 0, _x);
    for (let i = 0; i <= WIRE; i++) {
      const u = i / WIRE, off = (Math.sin(u * Math.PI) + 0.4 * Math.sin(u * 7 - time * 9)) * slack * long * Math.min(1, u * 5, (1 - u) * 5);
      _a.copy(from).addScaledVector(_d, u).addScaledVector(_x, off).toArray(wire, i * 3);
    }
    ribbon(wire, 0, WIRE, 0.09, 0.75 * (1 - gone), { most: 1.4 });
    if (s.mode !== 'in') return;
    const beat = 1 - s.beat / SPEAR.beat; // a shock runs out along it to each beat, and crawls over whom it is in
    ribbon(wire, 0, WIRE, 0.14, (u) => Math.max(0, 1 - Math.abs(u - beat) * 8), { most: 2.6 });
    const shock = Math.max(0, 1 - beat * 1.6);
    glow(_p, 7, 0.7 * shock);
    for (let k = 0; k < 5; k++) crawl(_p, 2.3, k + Math.floor(time * 9) * 5, 0.9 * shock);
  }

  /** A small arc over a ball `r` round `p`, one shape for each `seed`. */
  function crawl(p, r, seed, light) {
    if (light <= 0.01) return;
    _d.set(rnd(seed, 1) - 0.5, rnd(seed, 2) - 0.5, rnd(seed, 3) - 0.5).normalize();
    across(_d, seed, 4, _x);
    _a.copy(p).addScaledVector(_d, r * 0.35).toArray(wire, 0);
    _b.copy(p).addScaledVector(_d, r * 0.3).addScaledVector(_x, r * (0.9 + 0.5 * rnd(seed, 8))).toArray(wire, 24);
    kink(wire, 0, 8, 0.24, seed);
    ribbon(wire, 0, 8, 0.07, light, { most: 1.5 });
  }

  /** Bolt, arc or chain `b`: its gas on its way and where it ends, its coil's head as it charges; then its lightning, once. */
  function bolt(b, time) {
    const seed = b.serial * 13 + 1, before = -b.t, laid = b.of.grow + b.hold, chained = b.of === CHAIN, pool = chained ? CATCHES : POOL;
    if (before > laid) return; // the last phase's second waits its turn
    if (!b.to) {
      const grown = Math.min(1, (laid - before) / (0.6 * b.of.grow)), held = Math.max(0, 1 - before / b.hold), n = Math.max(1, Math.round(WAY * grown));
      streamWay(b.from, b.mark, seed, Math.min(b.t, -b.hold), n, way);
      ribbon(way, 0, n, 2.2, (u) => (0.45 + 0.35 * held) * Math.min(1, (1 - u) * 12 + (grown === 1 ? 0.6 : 0)), { kind: JET, wide1: 7 });
      ribbon(way, 0, n, 0.06, 0.12 + 0.5 * held, { most: 1.2 });
      glow(b.from, 12 + 14 * held, 0.5 + 0.8 * held);
      if (grown === 1) for (let i = 0; i < 4; i++) { // where it will strike
        _p.set(rnd(seed, 200 + i) - 0.5, rnd(seed, 210 + i) - 0.5, rnd(seed, 220 + i) - 0.5).multiplyScalar(pool * 0.8).add(b.mark);
        glow(_p, pool * (0.7 + 0.5 * held), (0.35 + 0.3 * held) * (chained ? 0.4 : 1), i / 4);
      }
      return;
    }
    let shape = struck.find((s) => s.bolt === b);
    if (!shape) {
      shape = struck[nextStruck];
      nextStruck = (nextStruck + 1) % BOLTS;
      shape.bolt = b;
      streamWay(b.from, b.to, seed, -b.hold, WAY, way);
      strikeShape(way, seed, shape.points);
    }
    const soft = calm(), light = Math.max(0, 1 - b.t / b.of.fades) ** 1.6 * (soft ? 0.6 * Math.min(1, b.t / EASE) : 1);
    ribbon(shape.points, 0, KINKS, 0.5, (u) => light * (0.7 + 0.6 * rnd(seed, 300 + Math.floor(u * 14))), { most: 3.2 });
    for (let f = 0; f < FORKS; f++) {
      const o = KINKS + 1 + f * FORK_POINTS;
      ribbon(shape.points, o, TWIG, 0.3, (u) => light * 0.55 * (1 - u), { wide1: 0.06, most: 2 });
      for (let t = 0; t < TWIGS; t++) ribbon(shape.points, o + TWIG + 1 + t * (SPRIG + 1), SPRIG, 0.14, (u) => light * 0.35 * (1 - u), { wide1: 0.04, most: 1.3 });
    }
    glow(b.from, 26, 1.1 * light);
    glow(b.to, 30, 1.2 * light);
    glow(b.to, 11, 1.2 * light);
  }

  /** Where chain `c` runs on to from its end: threads of gas feeling their way from ship to ship and rock to rock, brighter till it strikes; then its lightning. */
  function chain(c, time, placeOf) {
    const lit = c.to !== null, held = Math.max(0, Math.min(1, 1 + c.t / c.hold)), soft = calm();
    const light = lit ? Math.max(0, 1 - c.t / CHAIN.fades) ** 1.6 * (soft ? 0.6 * Math.min(1, c.t / EASE) : 1) : 0;
    _y.copy(c.end);
    for (let i = 0; i < c.n; i++) {
      const { at, who } = c.links[i], seed = c.serial * 17 + i;
      _p.copy(who && !lit ? placeOf(who).position : at);
      if (lit) {
        _y.toArray(piece, 0);
        _p.toArray(piece, CRACKS * 3);
        kink(piece, 0, CRACKS, 0.17, seed);
        ribbon(piece, 0, CRACKS, 0.6, light * (0.9 + 0.5 * rnd(seed, 3)), { most: 3.4 });
        fork(piece, 6 + Math.floor(rnd(seed, 7) * 18), CRACKS + 1, 8, _y.distanceTo(_p) * 0.35, seed + 5);
        ribbon(piece, CRACKS + 1, 8, 0.25, (u) => light * 0.5 * (1 - u), { wide1: 0.05, most: 1.6 });
        glow(_p, 24, light);
        if (who) for (let k = 0; k < 4; k++) crawl(_p, 4, seed * 4 + k + Math.floor(time * (soft ? 3 : 9)) * 5, 0.8 * light);
      } else {
        const come = Math.min(1, Math.max(0, (c.t + CHAIN.grow + c.hold) / 0.4 - 0.7 * i)); // one after another
        const loose = Math.min(5, 0.08 * _y.distanceTo(_p)); // to you at its end there is no way to go
        for (let k = 0; k <= PIECE; k++) {
          const u = k / PIECE, sway = loose * Math.min(1, u * 4, (1 - u) * 4);
          _a.copy(_y).lerp(_p, u * come);
          _a.x += sway * Math.sin(u * 9 + time * 3.1 + seed); _a.y += sway * Math.sin(u * 7 - time * 2.7 + i * 2); _a.z += sway * Math.cos(u * 8 + time * 2.3 + i * 3);
          _a.toArray(piece, k * 3);
        }
        ribbon(piece, 0, PIECE, 5 + 2 * held, come * (0.9 + 0.9 * held), { kind: WAY_LAID });
        ribbon(piece, 0, PIECE, 0.4, come * (0.45 + 0.55 * held), { most: 2.4 });
        for (let k = 0; k < BEADS; k++) { // sparks that run along it, the way its lightning will
          const u = (time * (0.9 + 0.8 * held) + k / BEADS) % 1, n = Math.min(PIECE - 1, Math.floor(u * PIECE));
          _a.fromArray(piece, n * 3).lerp(_b.fromArray(piece, n * 3 + 3), u * PIECE - n);
          glow(_a, 5 + 3 * held, come * (0.7 + 0.5 * held) * Math.min(1, u * 8, (1 - u) * 8));
        }
        glow(_p, 13 + 7 * held, come * (0.35 + 0.5 * held)); // and crawl over whom it has found
        for (let k = 0; k < 3; k++) crawl(_p, 2.6, seed * 4 + k + Math.floor(time * (soft ? 3 : 8)) * 5, come * (0.35 + 0.5 * held));
      }
      _y.copy(_p);
    }
  }

  /** Ball of lightning `o`: gas with lightning caught in it, shedding some behind it. */
  function ball(o, time, lag) {
    _y.copy(o.pos).addScaledVector(o.vel, -lag);
    const beat = Math.floor(time * (calm() ? 3 : 9)) + o.index * 7;
    glow(_y, BALL_LOOK * 1.7, 0.4, (o.index % 5) / 5);
    for (let i = 1; i <= 4; i++) glow(_p.copy(_y).addScaledVector(o.vel, (-i * 0.75 * BALL_LOOK) / BALL.speed), BALL_LOOK * (1.1 - 0.15 * i), 0.4 * (1 - i / 5), i / 5);
    glow(_y, BALL_LOOK * 1.1, 1.1);
    glow(_y, BALL_LOOK * 0.5, 1.5);
    for (let i = 0; i < 7; i++) crawl(_y, BALL_LOOK * 0.65, beat * 7 + i, 0.8);
  }

  /** The pulse of `boss`, `t` seconds after it goes: before that the coils round its keep and on its spire light up as its furnace swells, then gas flies off the keep with the wave (stormbubble.js). */
  function pulse(boss, t, serial) {
    const { position: middle, quaternion } = boss.flight;
    if (t < 0) {
      const up = 1 + t / PULSE.tell;
      for (const h of KEEP_HEADS) glow(_p.fromArray(h).applyQuaternion(quaternion).add(middle), 12 + 34 * up, 1.1 * up * up);
      return;
    }
    const out = t * PULSE.speed, left = Math.max(0, 1 - out / BUBBLE.radius);
    for (let i = 0; i < BLAST; i++) {
      const y = 1 - (2 * i + 1) / BLAST, a = i * 2.39996 + serial, flat = Math.sqrt(1 - y * y); // evenly round it
      glow(_p.set(Math.cos(a) * flat, y, Math.sin(a) * flat).multiplyScalar(out * (0.8 + 0.2 * rnd(serial, i))).add(middle), 22 + 0.2 * out, 0.5 * left * (calm() ? 0.5 : 1), rnd(serial, i + 90));
    }
  }

  /** Strike `s` of the Thunderhead: the gas on each of its ways, brighter and tighter till it strikes; then its lightning, once. */
  function strike(boss, s, time, lag) {
    const t = s.t - lag, big = s.great ? 1.7 : 1;
    if (t < 0) {
      const come = Math.min(1, (t + s.tell) / 0.3), near = Math.max(0, 1 + t / Math.min(1, s.tell)), last = Math.min(1, s.tell), beat = 0.8 + (calm() ? 0 : 0.2 * Math.sin(14 * (t + s.tell) + 11 * near * near * last + s.serial)); // quickening over its last second
      for (let i = 0; i < s.n; i++) {
        const [a, b] = s.limbs[i], tip = i % 4 === 3 && !s.great ? 0.5 : 1;
        for (let k = 0; k <= PIECE; k++) {
          const u = k / PIECE, hold = Math.min(1, u * 4, (1 - u) * 4), sway = 5 * big * hold;
          _a.copy(a).lerp(b, u);
          _a.x += sway * Math.sin(u * 9 + time * 2.1 + s.serial + i); _a.y += sway * Math.sin(u * 7 - time * 1.7 + i * 2); _a.z += sway * Math.cos(u * 8 + time * 1.3 + i * 3);
          _a.toArray(piece, k * 3);
        }
        ribbon(piece, 0, PIECE, big * (7 + 3 * near), come * tip * (0.7 + 1.2 * near), { kind: WAY_LAID });
        ribbon(piece, 0, PIECE, 0.12 * big, come * tip * beat * (0.12 + 0.55 * near * near), { most: 1.2 + near });
      }
      if (s.part) { headOf(boss, s.part, _p); glow(_p, 14 + 26 * near, 0.6 + 0.9 * near); }
      else for (const h of KEEP_HEADS) glow(_p.fromArray(h).applyQuaternion(boss.flight.quaternion).add(boss.flight.position), (s.great ? 12 : 7) + 16 * near, 0.35 + 0.6 * near);
      return;
    }
    const soft = calm(), light = Math.max(0, 1 - t / s.fades) ** 1.6 * (soft ? 0.6 * Math.min(1, t / EASE) : 1);
    if (light <= 0.004) return;
    for (let i = 0; i < s.n; i++) {
      const [a, b] = s.limbs[i], seed = s.serial * 31 + i;
      a.toArray(piece, 0);
      b.toArray(piece, CRACKS * 3);
      kink(piece, 0, CRACKS, 0.2, seed);
      ribbon(piece, 0, CRACKS, 0.7 * big, light * (0.9 + 0.5 * rnd(seed, 3)), { most: 3.6 * big });
      fork(piece, 4 + Math.floor(rnd(seed, 7) * 22), CRACKS + 1, 8, a.distanceTo(b) * 0.4, seed + 5);
      ribbon(piece, CRACKS + 1, 8, 0.3 * big, (u) => light * 0.6 * (1 - u), { wide1: 0.05, most: 1.8 * big });
      glow(a, s.great ? 15 : 22, (s.great ? 0.3 : 0.5) * light);
    }
  }

  /** `boss` is spent: its coils cold, and each lit again in its turn (stormfortview.js) with a flare to be seen from afar. */
  function relights(boss) {
    let nth = 0;
    for (const p of boss.parts) if (p.role === 'stormcoil') {
      const lit = relit(boss, ++nth);
      if (!p.alive || lit <= 0) continue;
      headOf(boss, p, _p);
      glow(_p, 14 + 34 * lit, 0.3 + 1.1 * lit * (calm() ? 0.5 : 1));
    }
  }

  /** All its gas let go of, `t` seconds in: off its rim and its keep, out and away as the cloud takes it. */
  function venting(boss, s, t) {
    if (t >= THUNDER.vent + 1) return;
    for (let i = 0; i < VENTS; i++) {
      const since = t - 1.9 * rnd(s.serial, i), u = since / 2.1;
      if (u <= 0 || u >= 1) continue;
      const a = i * 2.39996, up = rnd(s.serial, i + 200) - 0.5, out = 215 + 330 * u * (0.5 + 0.5 * rnd(s.serial, i + 100));
      glow(_p.set(Math.cos(a) * out, up * (30 + 330 * u), Math.sin(a) * out).add(boss.flight.position), 34 + 90 * u, 0.5 * Math.min(1, u * 6) * (1 - u), rnd(s.serial, i + 300));
    }
  }

  const bubble = createStormBubble(scene, { calm }), cloud = createStormCloud(scene, { calm });
  const walls = createStormWalls(scene, { glow, kink, ribbon, rnd, calm });

  return {
    /** Lay all of it for this frame, `lag` seconds before the sim's last step; `placeOf(ship)`: where a ship is drawn. */
    sync(sim, time, lag, placeOf) {
      const { boss } = sim, storm = boss?.role === 'stormfort' ? boss : null;
      for (const d of darts) if (d) d.object.visible = false;
      quads = 0;
      bubble.sync(storm, sim.time - lag, lag);
      cloud.sync(storm, time, lag);
      if (!storm) {
        walls.sync(null);
        if (mesh) mesh.visible = false;
        return;
      }
      if (!mesh) build();
      for (let i = 0; i < storm.ai.spears.length; i++) spear(storm, storm.ai.spears[i], i, time, lag, placeOf);
      for (const b of storm.ai.bolts) bolt(b, time);
      for (const c of storm.ai.chains) { bolt(c, time); chain(c, time, placeOf); }
      sim.ordnance.forEachActive((o) => { if (o.ball) ball(o, time, lag); });
      const { thunder } = storm.ai;
      if (thunder) {
        venting(storm, thunder, thunder.t - lag);
        for (const s of thunder.strikes) strike(storm, s, time, lag);
        if (storm.ai.spent > 0) relights(storm);
      }
      walls.sync(storm, time, lag);
      if (storm.ai.pulse) pulse(storm, storm.ai.pulse.t - lag, storm.ai.pulse.serial);
      mesh.visible = quads > 0;
      mesh.geometry.setDrawRange(0, quads * 6);
      for (const a of Object.values(at)) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, quads * 4 * a.itemSize);
        a.needsUpdate = true;
      }
      mesh.material.uniforms.uTime.value = time;
    },
    /** You struck the boss's hull at `at`: that may have come through its bubble. */
    struck: (sim, at) => bubble.struck(sim.boss, sim.player.flight.position, at, sim.time),
    draw(camera, heightPx) {
      bubble.draw(camera);
      if (!mesh?.visible) return;
      mesh.material.uniforms.uPixel.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / (camera.zoom * heightPx);
      mesh.material.uniforms.uFine.value = heightPx / 900;
    },
    dispose() {
      for (const d of darts) { d?.object.removeFromParent(); d?.hull.material.dispose(); }
      model?.geometry.dispose();
      walls.dispose();
      bubble.dispose();
      cloud.dispose();
      if (!mesh) return;
      scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}
