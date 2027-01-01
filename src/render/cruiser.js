// The cruisers in the picture (docs/superpowers/specs/2026-12-24-cruisers-design.md; their plans gen/cruiserplan.js,
// their shapes gen/shipkit/cruisers.js). A cruiser is one mesh in one material and one more for its flames. The shader
// does the rest: its guns and lamps turn, or are gone where they were broken; the plate round each burns away to the
// frames; and when it breaks up its three pieces are the same triangles, each keeping its own stretch of the hull up to a
// ragged edge, with the decks inside laid bare. All their fire and smoke is one draw (wreckfire.js).
import * as THREE from 'three';
import { CRUISER_PLANS, DYING, UNIT, VIGIL_LENSED } from '../gen/cruiserplan.js';
import { RIVAL_SAT_PLANS } from '../gen/rivalsatplan.js';
import { DRAW_RIVAL_SAT } from '../gen/shipkit/theirsatellites.js';
import { DRAW_BLOOM_SAT } from '../gen/shipkit/bloomsatellites.js';
import { SLOTS, createKit } from '../gen/shipkit/kit.js';
import { DRAW_CRUISER } from '../gen/shipkit/cruisers.js';
import { createMoves, restState } from '../gen/shipkit/motion.js';
import { flameMesh, flamesOf } from './kitflames.js';
import { WEAR_GLSL } from './glsl.js';
import { MOVES } from './kitmoves.js';
import { panelMap } from './kitship.js';
import { WORN_FRAGMENT, WORN_PASS, WORN_VERTEX, wearSteps, wearUniforms } from './worn.js';
import { driftLeft } from '../sim/wreck.js';
import { ROGUE_CRUISER, createRogueCruiser, looksBy, rogueCruiserSteps } from './roguecruiser.js';
import { createWreckFire } from './wreckfire.js';

const WOUNDS = 13;             // the most places a hull burns at: every part of the Vigil's, and the blasts it dies by
const FAR = 1500;              // further off than this it is drawn without its fittings
const MOST = 2;                // a side has one at most
const RAGGED = 24;             // a torn edge wanders this far (units), and what is inside stands out past it
const BEYOND = 1e4;            // no break at this end of a piece
// How it dies: small blasts run along it for DYING, then it comes apart.
const SMALL = [[0.25, -0.55, 4], [1.2, 0.5, 4.5], [2.15, -0.1, 5.5]]; // each: when, where along it (of half its length), how big (effects.explosion)
const LARGE = 9;               // the blast at each break
const DRAG = 1 / 15;           // its pieces' way slows, so a long battle's wreck stays by where it fell
const CRAWL = 0.5;             // its flames at its crawl (flames.js)
const GUN_IDLE = 0.8, GUN_CHARGED = 1; // how hot the great gun's chamber glows at rest, and how much hotter charged
const FLAME_BASE = 3.4, FLAME_RADIUS = 15; // its engines' drawn size, and its own, in the kit's units
/** Fire is drawn this much bigger than a fallen gunboat's. */
const FIRE = 2;

const c = (hex) => new THREE.Color(hex);
/** Each side's paints, how much of its own paint a hull gives off, and its flames' colour. */
const LOOKS = {
  compact: { fill: 0.1, flame: 0x9fd8ff, paints: { body: 0xd9d3c2, accent: 0x2b68b0, patch: 0xaaa595, dark: 0x343a44, metal: 0x8b929b, glass: 0x0a1118, soot: 0x07080a, fire: 0x9fd8ff, lamp: 0x58c8ff, vein: 0xffd9a0, heat: 0x58c8ff } },
  hegemony: { fill: 0.34, flame: 0xffc860, paints: { body: 0x646b74, accent: 0x9a7040, patch: 0x4b5058, dark: 0x26292e, metal: 0x80868d, glass: 0x0b0d10, soot: 0x07080a, fire: 0xff7a1c, lamp: 0xffa21e, vein: 0xffc070, heat: 0xff5a10 } },
  bloom: { fill: 0.3, flame: 0xb6f258, paints: { body: 0xe6dcc2, accent: 0x7c4577, patch: 0xcabfa5, dark: 0x3a2540, metal: 0x9a8f7c, flesh: 0x563055, glass: 0x0c0a10, soot: 0x08070a, fire: 0xb6f258, lamp: 0x5f8a26, vein: 0x6f9c30, heat: 0x6fa030 } }, // (its satellites': its cruiser is drawn by crescentview.js)
};
/** A navy's satellite's over those: its iron is paler, or its star is lost against the dark (the tones' rule), and the cells of its ear and the heart of its dish are the light it calls with. */
const RIVAL_SAT_PAINTS = { hegemony: { body: 0x7b838e, accent: 0xa87a45, patch: 0x929aa4, dark: 0x363b43, metal: 0x98a0a8, lamp: 0xffb45c, heat: 0xff9a30 }, compact: { body: 0xe4decd, patch: 0xb4af9f, lamp: 0x4f98c8, heat: 0x8fd4ff } };
/** …and it gives off this much of its own paint: it lies still before a bright planet, its near side in the dark. */
const RIVAL_SAT_FILL = { hegemony: 0.4, compact: 0.26, bloom: 0.46 };
/** Where it is blackened besides behind its engines (worn.js): the mouth of the Bombard's great gun. */
const SOOT = { bombard: [{ at: [0, 3.5, -183], r: 14, along: [0, 0, 1], long: 70, dark: 0.9 }] };
/** Each paint's roughness and metalness, how strongly the panel lines show on it, and how easily its edges wear. */
const FINISH = { body: [0.62, 0.08, 1, 1], accent: [0.55, 0.1, 1, 1], patch: [0.66, 0.1, 1, 1], dark: [0.55, 0.45, 0.7, 0.7], metal: [0.45, 0.55, 0.5, 0.4], glass: [0.12, 0.2, 0, 0], soot: [0.9, 0, 0, 0] };
const LIT = { fire: 1, lamp: 2, vein: 3, heat: 4, glass: -1 }; // what gives light of its own, by kind (vGlow)

const VERTEX = `
attribute float slot; attribute vec3 edge; attribute float lit;${MOVES}
${WORN_VERTEX}
uniform vec3 uPaint[${SLOTS.length}]; uniform vec4 uFinish[${SLOTS.length}]; uniform float uGlow[${SLOTS.length}];
varying vec3 vPaint, vEdge, vAt; varying vec4 vFinish; varying float vLit, vGlow, vInner;
void main() {
  ${WORN_PASS}
  int k = int(slot + 0.5);
  vPaint = uPaint[k]; vFinish = uFinish[k]; vGlow = uGlow[k]; vEdge = edge * ${UNIT}.0; vLit = lit; vAt = position * ${UNIT}.0; vInner = round > 0.5 ? 1.0 : 0.0;
  vec3 movedAt = position, movedNormal = normal;
  if (part > -0.5) carry(movedAt, movedNormal);
  if (round > 0.5 && uStock[0] < 0.5) movedAt = vec3(0.0); // the decks inside, till it is torn open`;
const FRAGMENT = `
uniform float uAcid, uFill, uFire, uLamp, uWindow, uGun, uTime, uDead, uHurt; uniform vec3 uRim; uniform vec4 uWound[${WOUNDS}]; uniform vec2 uKeep;
varying vec3 vPaint, vEdge, vAt; varying vec4 vFinish; varying float vLit, vGlow, vInner;
${WEAR_GLSL}
${WORN_FRAGMENT}
void main() {
  // Broken: only what stands between uKeep's two torn edges is of this piece, what is inside reaching out past them.
  float tear = 1e3;
  if (uKeep.x > -${BEYOND}.0 || uKeep.y < ${BEYOND}.0) {
    float ragged = vInner > 0.5 ? 0.0 : (noise3(vAt * 0.09) - 0.5) * 22.0 + (floor(noise3(vAt * vec3(0.3, 0.3, 0.05)) * 5.0) - 2.0) * 1.8;
    tear = min(vAt.z + ragged - uKeep.x, uKeep.y - vAt.z - ragged) + (vInner > 0.5 ? 6.0 : 0.0);
    if (tear < 0.0) discard;
  }`;

function patch(shader) {
  Object.assign(shader.uniforms, this.userData.u);
  shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = movedNormal;')
    .replace('#include <begin_vertex>', 'vec3 transformed = movedAt;');
  shader.fragmentShader = shader.fragmentShader.replace('void main() {', FRAGMENT)
    .replace('#include <map_fragment>', `
      vec3 panel = texture2D(map, vMapUv).rgb, fine = texture2D(map, vMapUv * 2.7 + 0.37).rgb;
      vec3 paint = vPaint * mix(vec3(1.0), panel * mix(vec3(1.0), fine, 0.55), vFinish.z);
      vec3 wear = wearSample(vAt);
      if (vGlow < 0.5 && vGlow > -0.5) paint = hardUse(paint, vPaint, vAt, vEdge, panel.g, wear, vFinish.w); // worn.js
      float bare = 0.0, ember = 0.0, burnt = 0.0, near = 1e3;
      if (uHurt > 0.5) for (int i = 0; i < ${WOUNDS}; i++) if (uWound[i].w > 0.0) near = min(near, distance(vAt, uWound[i].xyz) - uWound[i].w);
      if (vGlow < 0.5 && uHurt > 0.5) {
        // Its hurts: soot spreads from where each part broke, then the plate is gone and the frame shows, embers at the edge; and at a torn end.
        if (near < 22.0 || tear < 36.0) { // the noise is dear: none of it where the hull is sound
          float rough = noise3(vAt * 0.16) * 0.6 + noise3(vAt * 0.55) * 0.4;
          near += (rough - 0.5) * 16.0;
          burnt = max(1.0 - smoothstep(-2.0, 14.0, near), 1.0 - smoothstep(0.0, 26.0, tear + (rough - 0.5) * 20.0));
          bare = 1.0 - smoothstep(-5.0, -4.0, near);
          paint = mix(paint, vec3(0.016, 0.014, 0.013), 0.9 * burnt * (1.0 - 0.6 * vInner));
          vec3 rib = abs(fract(vAt * vec3(0.12, 0.12, 0.09)) - 0.5);
          float frame = smoothstep(0.38, 0.41, max(rib.y, rib.z));
          paint = mix(paint, mix(vec3(0.006), vec3(0.13, 0.12, 0.115), frame), bare);
          float edge = 1.0 - smoothstep(0.0, 1.1, abs(near + 4.4)), torn = 1.0 - smoothstep(0.0, 1.8, tear);
          if (edge > 0.0) ember = edge * smoothstep(0.52, 0.78, noise3(vAt * 0.4));
          if (torn > 0.0) ember = max(ember, torn * smoothstep(0.45, 0.75, noise3(vAt * 0.35 + 3.0)));
          if (bare > 0.0) ember += 0.35 * bare * (1.0 - frame) * smoothstep(0.55, 0.8, noise3(vAt * 0.12 + vec3(0.0, 0.0, uTime * 0.3)));
          ember += vInner * 0.5 * smoothstep(0.5, 0.8, noise3(vAt * 0.14 + vec3(0.0, uTime * 0.25, 0.0)));
        }
      }
      if (!gl_FrontFacing && tear < 900.0) paint = vec3(0.02, 0.018, 0.017) * (0.5 + noise3(vAt * 0.2)); // the plate from inside
      paint = mix(paint, vec3(dot(paint, vec3(0.3, 0.6, 0.1))) * 0.55, uDead);
      diffuseColor.rgb = vGlow > 0.5 ? vec3(0.004) : paint;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vFinish.x, 0.95, burnt);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFinish.y;')
    .replace('#include <emissivemap_fragment>', `
      float facing = saturate(dot(normal, normalize(vViewPosition)));
      totalEmissiveRadiance += mix(vec3(1.05, 0.27, 0.035), vec3(0.27, 1.05, 0.035), uAcid) * ember * (0.75 + 0.25 * sin(uTime * 3.0 + vAt.x * 0.2));
      if (vGlow > 0.5 && near < 0.0) {} // its lights are out where it is broken
      else if (vGlow > 3.5) totalEmissiveRadiance += mix(vPaint, mix(vec3(1.0, 0.9, 0.7), vec3(0.8, 1.0, 0.35), uAcid), 0.6 * vLit * clamp(uGun - 0.8, 0.0, 1.0)) * vLit * uGun;
      else if (vGlow > 2.5) totalEmissiveRadiance += vPaint * uWindow;
      else if (vGlow > 1.5) totalEmissiveRadiance += vPaint * uLamp;
      else if (vGlow > 0.5) totalEmissiveRadiance += mix(vPaint, vec3(1.0), 0.5 * vLit * vLit) * (0.04 + 0.96 * vLit * vLit) * uFire;
      else if (vGlow < -0.5) { // glass shows the sky it faces: a pale band over a dark one
        vec3 back = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        totalEmissiveRadiance += mix(vec3(0.01, 0.016, 0.026), vec3(0.12, 0.2, 0.27), smoothstep(-0.1, 0.75, back.y)) * (0.4 + 0.8 * pow(max(0.0, 1.0 - facing), 2.0));
      } else totalEmissiveRadiance += paint * uFill * vLit * (0.4 + 0.6 * facing) + uRim * pow(max(0.0, 1.0 - facing), 2.5) * (1.0 - burnt);`)
    .replace('#include <aomap_fragment>', 'if (vGlow < 0.5) { reflectedLight.indirectDiffuse *= vLit; reflectedLight.directDiffuse *= 0.3 + 0.7 * vLit; reflectedLight.directSpecular *= vLit; reflectedLight.indirectSpecular *= vLit; }');
}

function materialOf(u) {
  const m = new THREE.MeshStandardMaterial({ map: panelMap(), side: THREE.DoubleSide }); // both sides: torn open, its plate is seen from inside
  m.userData.u = u;
  m.onBeforeCompile = patch;
  m.customProgramCacheKey = () => 'cruiser';
  return m;
}

const shapes = new Map(); // by design and fineness, kept: ships alike share one
/** Cruiser `design`'s shape made, if it is not yet, a slice at a time: a generator. */
function* shapeSteps(design, fine) {
  const key = `${design} ${fine}`;
  if (!shapes.has(key)) {
    const k = createKit({ fine });
    (DRAW_CRUISER[design] ?? DRAW_RIVAL_SAT[design] ?? DRAW_BLOOM_SAT[design])(k);
    yield;
    const geometry = yield* k.finishSteps();
    geometry.computeBoundingSphere();
    geometry.boundingSphere.radius *= 1.04; // a gun's barrels swing a little past it
    const soot = yield* wearSteps(geometry, { sources: SOOT[design], engines: k.engines, unit: UNIT });
    shapes.set(key, { geometry, parts: k.parts, engines: k.engines, soot });
  }
}
/** Cruiser `design`'s shape: its `geometry`, what moves (`parts`), its `engines` and the sources of its `soot`. */
function shapeOf(design, fine) {
  for (const _ of shapeSteps(design, fine)); // made at once if it was not made before
  return shapes.get(`${design} ${fine}`);
}

/** The triangles of `geometry` that `[from, to]` along the ship (units) may keep some of, as a geometry of the same corners. */
function stretch(geometry, [from, to]) {
  const { position } = geometry.attributes, index = [];
  for (let v = 0; v < position.count; v += 3) {
    const zs = [0, 1, 2].map((i) => position.getZ(v + i) * UNIT);
    if (Math.max(...zs) > from - RAGGED && Math.min(...zs) < to + RAGGED) index.push(v, v + 1, v + 2);
  }
  const out = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geometry.attributes)) out.setAttribute(name, a);
  out.setIndex(index);
  out.boundingSphere = geometry.boundingSphere;
  return out;
}

/** What a cruiser of `plan` is doing, at rest: where its lamps and guns look (radians, about the way each stands), how its great gun is charged and how far it has run back. */
const restOf = (plan) => {
  const kind = (k) => plan.mounts.filter((m) => m.kind === k).map((m) => ({ yaw: m.rest, pitch: 0.12, kick: 0 }));
  return { ...restState(), lamps: kind('lamp'), guns: kind('twin'), charge: 0, recoil: 0, ...(plan.berths && { dish: 0, jaw0: 0, jaw1: 0, jaw2: 0 }) };
};

/**
 * Cruiser `design` as an `object` to place in the world. `state` (restOf) says how its moving parts stand, `pose()` stands
 * them so. `hurt(name)`: a part of its plan is broken, its gun or lamp gone and its plate burning; `breakUp()`: it dies
 * from now, coming apart DYING seconds on. `update(dt, eye, blast)` each frame, `blast(at, size)` called for each blast
 * then due (in the world); `fires` what of it burns, as wreckfire.js reads it. `draws` how many meshes it is drawn in.
 * `paints` are over its side's own.
 */
export function createCruiser(design, { paints = RIVAL_SAT_PAINTS[RIVAL_SAT_PLANS[design]?.side] ?? {} } = {}) {
  const plan = design === VIGIL_LENSED.drawn ? VIGIL_LENSED : CRUISER_PLANS[design] ?? RIVAL_SAT_PLANS[design], look = LOOKS[plan.side], all = { ...look.paints, ...paints }, fine = shapeOf(design, true), far = shapeOf(design, false);
  const moves = createMoves(fine.parts), state = restOf(plan);
  moves.stock(0, 0); // the decks inside, not drawn till it is open
  const u = {
    ...moves.uniforms, ...wearUniforms(fine.soot),
    uPaint: { value: SLOTS.map((s) => c(all[s] ?? all.body)) }, uFinish: { value: SLOTS.map((s) => new THREE.Vector4(...(FINISH[s] ?? [1, 0, 0, 0]))) }, uGlow: { value: SLOTS.map((s) => LIT[s] ?? 0) },
    uAcid: { value: Number(plan.side === 'bloom') }, uFill: { value: plan.berths ? RIVAL_SAT_FILL[plan.side] : look.fill }, uFire: { value: 1.3 }, uLamp: { value: 1.6 }, uWindow: { value: 0.95 }, uGun: { value: GUN_IDLE }, uTime: { value: 0 }, uDead: { value: 0 }, uHurt: { value: 0 },
    uRim: { value: c(0x10141a) }, uWound: { value: Array.from({ length: WOUNDS }, () => new THREE.Vector4(0, 0, 0, 0)) }, // w its reach: none yet
  };
  const keep = (from, to) => ({ ...u, uKeep: { value: new THREE.Vector2(from, to) } });
  const object = new THREE.Group(), hull = new THREE.Mesh(fine.geometry, materialOf(keep(-BEYOND, BEYOND)));
  const flame = flameMesh(flamesOf(fine.engines), look.flame, FLAME_RADIUS, FLAME_BASE, moves);
  flame.userData.set(CRAWL);
  object.name = `cruiser ${design}`;
  object.scale.setScalar(UNIT);
  object.add(hull, flame);
  const pieces = [], fires = [], broken = new Set();
  let dying = -1, wounds = 0, scars = 0;

  /** Fire at `at` (the ship's own frame, units) at the hearth `on`: `long` its flames' length, `trail` its smoke's. */
  function burn(on, at, out, long, trail, seed) {
    const foot = new THREE.Vector3(...at).divideScalar(FIRE), way = new THREE.Vector3(...out).normalize();
    on.tongues.push(...[[0, 0, 0, 1], [0.35, 0, 0.3, 0.7], [-0.3, 0, -0.35, 0.55]].map(([x, y, z, k], i) => ({ at: foot.clone().add(new THREE.Vector3(x, y, z).multiplyScalar(long / FIRE)), out: way, long: (long * k) / FIRE, seed: (seed + i * 0.37) % 1 })));
    if (trail) on.trails.push({ at: foot, long: trail / FIRE, seed: (seed * 0.61 + 0.2) % 1 });
  }
  const hearth = (mesh) => { const f = { mesh, wind: new THREE.Vector3(0.2, 0.5, 0.8).normalize(), age: 0, tongues: [], trails: [] }; fires.push(f); return f; };
  const stand = () => ({ position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(FIRE, FIRE, FIRE) });
  const whole = hearth(stand());

  function wound([x, y, z], r) { if (wounds < WOUNDS) u.uWound.value[wounds++].set(x, y, z, r); u.uHurt.value = 1; }
  const pose = () => {
    moves.set(state);
    u.uGun.value = broken.has('breech') || pieces.length ? 0 : GUN_IDLE + GUN_CHARGED * state.charge;
  };
  pose();

  /** It comes apart: its hull gives way to three pieces of it. */
  function part() {
    hull.visible = flame.visible = false;
    moves.stock(0, 1);
    for (const lit of ['uWindow', 'uLamp', 'uGun', 'uFire']) u[lit].value = 0;
    u.uDead.value = 0.35;
    u.uHurt.value = 1;
    fires.length = 0;
    const ends = [-BEYOND, ...plan.breaks, BEYOND];
    plan.drift.forEach(({ at, way, spin }, i) => {
      const mesh = new THREE.Mesh(stretch(fine.geometry, [ends[i], ends[i + 1]]), materialOf(keep(ends[i], ends[i + 1]))), fire = hearth(stand());
      object.add(mesh);
      ends.slice(i, i + 2).forEach((z, j) => { if (Math.abs(z) < BEYOND) for (const [x, y, long] of [[9, 7, 26], [-9, 1, 20]]) burn(fire, [x, y, z + (j ? -6 : 6)], [x, 8, j ? 14 : -14], long, x > 0 ? 260 : 0, i * 0.3 + j * 0.17); });
      pieces.push({ mesh, fire, middle: new THREE.Vector3(...at), way: new THREE.Vector3(...way), axis: new THREE.Vector3(...spin).normalize(), rate: Math.hypot(...spin), age: 0 });
    });
  }

  return {
    design, plan, object, hull, state, pose, fires, u,
    get draws() { return object.children.filter((o) => o.visible).length; },
    get apart() { return pieces.length > 0; },
    hurt(name) {
      if (broken.has(name) || pieces.length) return;
      const p = plan.parts.find((q) => q.name === name);
      if (!p) throw new Error(`no part ${name} on the ${plan.name}`);
      broken.add(name);
      moves.hide(name);
      wound(p.pos, p.wound);
      if (!whole.tongues.length) whole.age = 0; // its fire stands up from now
      burn(whole, p.pos, p.normal, p.vital ? 20 : 12, p.vital && broken.size % 2 ? 260 : 0, broken.size * 0.23);
    },
    /** How many of its plan's `scars` burn, and the next of them: a satellite's hull is worn. */
    get scars() { return scars; },
    scar() {
      const i = scars++, { at, out } = plan.scars[i];
      wound(at, 16);
      burn(whole, at, out, 16, i ? 0 : 200, 0.4 + i * 0.3);
    },
    breakUp() { if (dying < 0) dying = 0; },
    update(dt, eye, blast) {
      u.uTime.value = (u.uTime.value + dt) % 1000;
      for (const f of fires) f.age += dt;
      if (dying >= 0 && !pieces.length) {
        const was = dying, from = (y, z, size) => blast(object.localToWorld(new THREE.Vector3(0, y, z).divideScalar(UNIT)), size);
        dying += dt;
        object.updateMatrixWorld();
        for (const [when, along, size] of SMALL) {
          if (was >= when || dying < when) continue;
          const z = (along * plan.length) / 2;
          from(6, z, size);
          wound([0, 10, z], 13);
          burn(whole, [0, 14, z], [0, 1, 0], 18, 0, when);
        }
        if (dying >= DYING) { part(); for (const z of plan.breaks) from(6, z, LARGE); }
      }
      whole.mesh.position.copy(object.position);
      whole.mesh.quaternion.copy(object.quaternion);
      for (const p of pieces) {
        p.age += dt;
        // Turned about its own middle, and drifting: so it stands this far from where it was.
        p.mesh.quaternion.setFromAxisAngle(p.axis, p.rate * p.age);
        p.mesh.position.copy(p.middle).negate().applyQuaternion(p.mesh.quaternion).add(p.middle).addScaledVector(p.way, driftLeft(1, DRAG, p.age)).divideScalar(UNIT);
        const at = p.fire.mesh;
        at.position.copy(p.mesh.position).multiplyScalar(UNIT).applyQuaternion(object.quaternion).add(object.position);
        at.quaternion.copy(object.quaternion).multiply(p.mesh.quaternion);
      }
      if (!pieces.length) hull.geometry = eye.distanceTo(object.position) > FAR ? far.geometry : fine.geometry;
    },
    dispose() {
      object.removeFromParent();
      hull.material.dispose();
      flame.geometry.dispose();
      flame.material.dispose();
      for (const { mesh } of pieces) { mesh.geometry.dispose(); mesh.material.dispose(); }
    },
  };
}

/** The cruisers of a sector under `root`, their blasts through `effects`, lit by the star at `sun`: `add(design, flight)` stands one (`flight` its position and quaternion), `prepare(design)` makes its shapes first, a generator in slices, `update(dt, time, quality, eye)` each frame. */
export function createCruisers(root, effects, sun) {
  const ships = [], burning = [], blast = (at, size) => effects.explosion(at, size);
  let fire = null, waits = null; // `waits`: the rogues', made and hidden until it comes, so that it is on the GPU with the rest (warmup.js)
  const fires = () => (fire ??= createWreckFire(root, MOST * WOUNDS * 4, sun));
  const clear = () => { for (const s of ships.splice(0)) s.dispose(); fire?.sync([], 0, 'high'); };
  // `prepare('sheath')` is asked for only while a sector loads (its single steps take up to 0.1 s), never in flight; the debug key may hitch.
  function* prepare(design, back) {
    if (design !== ROGUE_CRUISER) { for (const fine of [true, false]) yield* shapeSteps(design, fine); return; }
    if (waits?.looks === looksBy(back)) return;
    yield* rogueCruiserSteps(back);
    waits?.dispose(); // (made for another memory)
    waits = createRogueCruiser(back);
    waits.object.visible = false;
    waits.object.userData.waits = fires().mesh.userData.waits = true;
    root.add(waits.object);
  }
  return {
    ships,
    add(design, { position, quaternion }, back) {
      if (design === ROGUE_CRUISER && waits && waits.looks !== looksBy(back)) { waits.dispose(); waits = null; }
      const ship = design === ROGUE_CRUISER ? waits ?? createRogueCruiser(back) : createCruiser(design);
      if (ship === waits) waits = null;
      ship.object.visible = true;
      ship.object.userData.waits = false;
      ship.object.position.copy(position);
      ship.object.quaternion.copy(quaternion);
      root.add(ship.object);
      ships.push(ship);
      fires().acid(ship.plan.side === 'bloom');
      return ship;
    },
    remove(ship) {
      ships.splice(ships.indexOf(ship), 1);
      ship.dispose();
      if (!ships.length) clear();
    },
    clear, prepare,
    update(dt, time, quality, eye) {
      if (!ships.length) return;
      burning.length = 0;
      for (const s of ships) if (s.object.visible) { s.update(dt, eye, blast); burning.push(...s.fires); }
      fire.sync(burning, time, quality);
    },
    dispose() { clear(); waits?.dispose(); waits = null; fire?.dispose(); },
  };
}
