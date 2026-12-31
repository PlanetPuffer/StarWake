// The rogues' cruiser in the picture (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md; its plan gen/roguecruiserplan.js, its shape
// gen/shipkit/roguecruiser.js): one mesh of the ship kit's and one for its engines' flames, whatever moves on it; while a fin's jet or the sparks
// of its point burn, one more draw for all of those. Its shader is a kit ship's, but that each moving part has a light of its own: a fin heats
// through from its hinge, a bore, a peak's mouth and the wires in its point light up before they fire.
import * as THREE from 'three';
import { DYING } from '../gen/cruiserplan.js';
import { BREAKS, ENGINES, FINS, GUNS, LENGTH, PART, PRONGS, PROW, UNIT, drawnIn, finFrame, footOf, frame, prongEnd, standing } from '../gen/roguecruiserplan.js';
import { HEATS, PAINTS, PALETTE, rogueCruiser, roughPlate } from '../gen/shipkit/roguecruiser.js';
import { PARTS, SLOTS, createKit } from '../gen/shipkit/kit.js';
import { restState } from '../gen/shipkit/motion.js';
import { WOUNDS } from '../gen/shipkit/spots.js';
import { flamesOf } from './kitflames.js';
import { assembleKitShip, paintsOf } from './kitship.js';
import { driftLeft } from '../sim/wreck.js';

/** Its name among the cruisers (cruiser.js). */
export const ROGUE_CRUISER = 'sheath';
export const FAR = 5500;      // further off than this (units) it is drawn without its fittings: past where a fight of it ever reaches, as the change can be seen
const FLAME = { radius: 36, base: 16 }; // its engines' own size, and their flames'
const HOT = ['lamp', 'vein', 'fibre', 'primer'];
const GIVES = [0.75, 0.36, 0.36, 0.2]; // the share of each heat's colour a fin's metal gives off as light
/** What lights in each part's bores: a gun's in its old owner's colour, a peak's the Bloom's, the wires of its point in the Storm Fort's (stormlight.js). */
const STORM = new THREE.Color(0.62, 0.76, 1), LIGHTS = { compact: new THREE.Color(0x58a8ff), hegemony: new THREE.Color(0xffa030), bloom: new THREE.Color(0x9dff50) };
/** A fin's jet, no brighter than one of your own (thrusters.js) when both its layers lie one on the other: the fire round a blue-white heart. How long at full, its flicker's share. */
export const JET = { fire: new THREE.Color(0.95, 0.36, 0.1), heart: new THREE.Color(0.5, 0.62, 0.85), long: 32, heartLong: 0.5, heartWide: 0.55, flicker: 0.14 };
/** Her engines' core as she runs, at each mouth over their own flames: the fins' fire round a heart that is white. How long, its share of the mouth's width and the heart's of that. */
const CORE = { heart: new THREE.Color(0.85, 0.9, 1), long: 52, wide: 0.92, heartLong: 0.55, heartWide: 0.6 };
const SPARK = { legs: 3, wide: 0.13, wild: 0.7, every: 0.05 }; // a spark from prong to prong: so many straight legs, how thick, how far they stray, how long each lasts
const MOST = (FINS.length + ENGINES.length) * 2 + PRONGS.length * SPARK.legs;

/** A part shot off: how fast it goes out and `back`, one from before her middle ahead instead, not along her side (units a second), what it `keeps` of her own way (no more, or it would hover along with her), how fast it turns, and once it is so old and so far off it is drawn no more. */
const LOOSE = { out: 62, back: 46, keeps: 0.4, turns: [0.9, 1.7], drag: 1 / 9, old: 18, off: 1600 };
/** Her end, as the other cruisers' (cruiser.js): small blasts run along her for DYING (each when, where along her in half lengths, how big), then she comes apart in three, each its own way (units a second, radians a second). */
const SMALL = [[0.25, -0.55, 4], [0.9, 0.62, 4.5], [1.6, 0.1, 4.5], [2.3, -0.2, 5.5]], LARGE = 9, BEYOND = 1e4, DRAG = 1 / 15;
const DRIFT = [{ at: -115, way: [9, 7, -26], spin: [0.13, 0.05, 0.16] }, { at: 0, way: [-8, -5, 1], spin: [-0.06, 0.1, -0.07] }, { at: 120, way: [6, -9, 25], spin: [0.07, -0.12, 0.1] }];
const FIRE = 2; // a unit of its fires (wreckfire.js) in the world

const DECLARES = `varying float vAlong; uniform float uLit[${PARTS}]; uniform vec3 uHue[${PARTS}]; uniform vec3 uRamp[${HEATS.length * HOT.length}]; uniform vec3 uCold[${HOT.length}]; varying vec3 vHot;\n`;
const hotSlot = HOT.map((s, i) => `k == ${SLOTS.indexOf(s)} ? ${i}`).join(' : ');
/** Each part's own light (uLit, 0 to 1; under 0 it has none of its own): a fin's (uHue's red under 0) goes up through the heats, any other's lights its lamps in its hue. */
const LIGHTS_IT = `
  vHot = vec3(0.0);
  int hotAs = ${hotSlot} : -1;
  if (part > -0.5 && hotAs >= 0) {
    int own = int(part + 0.5); float lit = uLit[own];
    if (lit >= 0.0 && (uHue[own].r < 0.0 || hotAs == 0)) {
      vFire = 0.0; vFinish = vec4(0.6, 0.1, 1.0, 0.8);
      if (uHue[own].r < 0.0) {
        float at = min(lit * ${HEATS.length - 1}.0, ${HEATS.length - 1}.0 - 0.001); int step_ = int(at);
        vHot = mix(uRamp[step_ * ${HOT.length} + hotAs], uRamp[(step_ + 1) * ${HOT.length} + hotAs], at - float(step_));
        vPaint = uCold[hotAs] * (1.0 - 0.9 * min(1.0, at));
      } else { vHot = uHue[own] * lit * lit * 1.6; vPaint = mix(vec3(0.03), uHue[own] * 0.12, 0.5); }
    }
  }`;

/** What it gives off; and of a wreck's piece (uKeep.z over 0) only what lies between its two breaks (uKeep.xy, along her as she stood), ragged and hot there, dark inside, its lights out. */
const TORN = ` totalEmissiveRadiance += vHot * (0.6 + 0.4 * facing);
      if (uKeep.z > 0.5) {
        float wild = (noise3(vAt * 0.5) - 0.5) * 7.0 + (noise3(vAt * 1.7) - 0.5) * 2.5, tear = min(vAlong - uKeep.x, uKeep.y - vAlong) + wild;
        if (tear < 0.0) discard;
        float burnt = 1.0 - smoothstep(0.0, 9.0, tear);
        if (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.022, 0.018, 0.016); totalEmissiveRadiance = vec3(0.0); }
        diffuseColor.rgb *= 1.0 - 0.85 * burnt;
        totalEmissiveRadiance = totalEmissiveRadiance * (vFire > 0.5 ? 0.0 : 1.0 - 0.8 * burnt) + vec3(1.05, 0.27, 0.035) * (1.0 - smoothstep(0.0, 0.7, tear)) * smoothstep(0.4, 0.7, noise3(vAt * 1.3));
      }`;

/** The kit ship's material `m`, its parts lit one by one as `own` ({ uLit, uHue, ... }) says. */
function lightParts(m, own) {
  const kit = m.onBeforeCompile;
  Object.assign(m.userData.u, own);
  m.onBeforeCompile = function (shader, renderer) {
    kit.call(this, shader, renderer);
    const put = (code, at, add) => { if (!code.includes(at)) throw new Error('the kit ship\'s shader has changed'); return code.replace(at, `${at}${add}`); };
    shader.vertexShader = DECLARES + put(shader.vertexShader, 'vec3 movedAt = position, movedNormal = normal;', LIGHTS_IT);
    shader.vertexShader = put(shader.vertexShader, 'if (part > -0.5) carry(movedAt, movedNormal);', ' vAlong = movedAt.z;');
    shader.fragmentShader = `varying vec3 vHot; varying float vAlong; uniform vec3 uKeep;\n${put(shader.fragmentShader, 'totalEmissiveRadiance += uArms.rgb * vArms;', TORN)}`;
  };
  m.customProgramCacheKey = () => 'ship-kit-rogue-cruiser';
}

const shapes = {};
/** The triangles of each part that comes off, with all that rides on it, by name, in the shape's own corners. */
function piecesOf({ geometry, parts }) {
  const { part, position } = geometry.attributes, lists = new Map(Object.values(PART).filter((p) => p.off).map((p) => [p.name, []]));
  const of = parts.map((p) => { for (let q = p; q; q = parts[q.on]) if (lists.has(q.name)) return lists.get(q.name); return null; });
  for (let v = 0; v < position.count; v += 3) of[part.getX(v)]?.push(v, v + 1, v + 2);
  return new Map([...lists].map(([name, index]) => {
    const out = new THREE.BufferGeometry();
    for (const [n, a] of Object.entries(geometry.attributes)) out.setAttribute(n, a);
    out.setIndex(index);
    return [name, out];
  }));
}
/** Her shape made, near and far, if it is not yet: a generator, a slice at a time. */
export function* rogueCruiserSteps() {
  for (const fine of [true, false]) {
    if (shapes[fine]) continue;
    const k = createKit({ fine });
    rogueCruiser(k);
    yield;
    const geometry = yield* k.finishSteps();
    shapes[fine] = { geometry, parts: k.parts, engines: k.engines, flames: flamesOf(k.engines, { fine }) };
    yield;
    if (fine) shapes[fine].pieces = piecesOf(shapes[fine]);
  }
}

/** A jet as it leaves a flat mouth, along +Z from 0 to 1, one unit wide and high at its mouth and nowhere more: a sleeve, open at both ends, narrowing. */
function jetGeometry() {
  const g = new THREE.CylinderGeometry(0.16, 0.5, 1, 24, 8, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { // full at the mouth, drawn in slowly at first
    const t = p.getZ(i), r = (0.5 - 0.34 * t ** 1.6) / Math.hypot(p.getX(i), p.getY(i));
    p.setXY(i, p.getX(i) * r, p.getY(i) * r);
  }
  return g;
}
const THIN = 0.2; // an instance no wider than this is a spark: as bright all along
/** Fire, soft at its edges: one sheet at the mouth that parts into tongues, each as long as it is this moment. */
const fireMaterial = () => new THREE.ShaderMaterial({
  uniforms: { uBeat: { value: 0 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  vertexShader: `varying vec3 vAt, vTint; varying float vFace, vSpark;
    void main() {
      vec3 wide = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
      vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      vec3 out_ = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * (vec3(normalize(position.xy), 0.0) / (wide * wide)));
      vAt = position; vTint = instanceColor; vSpark = step(wide.x, ${THIN}); vFace = dot(out_, normalize(at.xyz));
      gl_Position = projectionMatrix * at;
    }`,
  fragmentShader: `uniform float uBeat; varying vec3 vAt, vTint; varying float vFace, vSpark;
    void main() {
      float across = (vAt.x + 0.5) * 5.0, tongue = floor(across), wild = fract(sin(tongue * 91.7 + floor(uBeat) * 17.3) * 43758.5453), next = fract(sin(tongue * 91.7 + (floor(uBeat) + 1.0) * 17.3) * 43758.5453);
      float t = clamp(vAt.z, 0.0, 1.0), ends = 0.55 + 0.45 * mix(wild, next, fract(uBeat));
      float parts = mix(1.0, pow(max(0.0, 0.5 - 0.5 * cos(6.2832 * across)), 0.7), smoothstep(0.08, 0.5, t));
      float k = mix(pow(max(0.0, 1.0 - t / ends), 1.5) * parts, 0.8, vSpark) * smoothstep(0.0, 0.75, abs(vFace));
      gl_FragColor = vec4(vTint * k, 1.0);
      #include <colorspace_fragment>
    }`,
});

const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _tint = new THREE.Color();
/** The fire of her fins and the sparks of her point, in her own drawing: one draw, none when nothing burns. */
function createFires(object, engines) {
  const material = fireMaterial(), mesh = new THREE.InstancedMesh(jetGeometry(), material, MOST), at = frame(), ends = PRONGS.map(() => new THREE.Vector3());
  mesh.name = 'rogue cruiser fires';
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.setColorAt(0, _tint);
  object.add(mesh);
  let n = 0;
  /** One flame from `from` along `way`, `long`; `across` and `face` its width's and its height's ways, `w` and `h` as wide and as high in all. */
  function put(from, across, face, way, w, h, long, tint, k) {
    _m.makeBasis(_a.copy(across).multiplyScalar(w), _b.copy(face).multiplyScalar(h), _c.copy(way).multiplyScalar(long)).setPosition(from);
    mesh.setMatrixAt(n, _m);
    mesh.setColorAt(n++, _tint.copy(tint).multiplyScalar(k));
  }
  function spark(from, to, salt, k) {
    const far = from.distanceTo(to) * SPARK.wild;
    let was = _legs[0].copy(from);
    for (let i = 1; i <= SPARK.legs; i++) {
      const next = _legs[i].copy(from).lerp(to, i / SPARK.legs);
      if (i < SPARK.legs) next.add(_d.set(hash(salt, i) - 0.5, hash(salt, i + 7) - 0.5, (hash(salt, i + 13) - 0.7) * 0.6).multiplyScalar(far));
      const way = _way.subVectors(next, was), long = way.length() || 1e-6;
      way.divideScalar(long);
      _across.set(way.y, -way.x, 0.001).normalize();
      put(was, _across, _face.crossVectors(way, _across), way, SPARK.wide, SPARK.wide, long * 1.15, STORM, k);
      was = next;
    }
  }
  const astern = new THREE.Vector3(0, 0, 1), right = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(0, 1, 0);
  return {
    mesh,
    sync(state, gone, time) {
      n = 0;
      material.uniforms.uBeat.value = time * 18;
      FINS.forEach(({ name, mouth }, i) => {
        const fire = gone.has(name) ? 0 : state.jets[i];
        if (fire < 0.02) return;
        finFrame(i, state.act, state.lean, at);
        const long = JET.long * (0.25 + 0.75 * fire) * (1 - JET.flicker * hash(Math.floor(time * 40), i)), from = _from.copy(at.mouth).addScaledVector(at.way, -mouth.lip * 0.6);
        put(from, at.across, at.face, at.way, mouth.wide * 1.9, mouth.high * 1.9, long, JET.fire, 0.4 + 0.6 * fire);
        put(from, at.across, at.face, at.way, mouth.wide * 1.9 * JET.heartWide, mouth.high * 1.9 * JET.heartWide, long * JET.heartLong, JET.heart, fire);
      });
      if (state.kick > 0.02) engines.forEach(([x, y, z, w, h], i) => {
        if (gone.has(ENGINES[i].name)) return;
        const long = CORE.long * (0.4 + 0.6 * state.kick) * (1 - JET.flicker * hash(Math.floor(time * 40), i + 3)), wide = 2 * w * CORE.wide, high = 2 * h * CORE.wide, from = _from.set(x, y, z);
        put(from, right, up, astern, wide, high, long, JET.fire, state.kick);
        put(from, right, up, astern, wide * CORE.heartWide, high * CORE.heartWide, long * CORE.heartLong, CORE.heart, state.kick);
      });
      if (state.spark > 0.02 && !gone.has('prow')) {
        const beat = Math.floor(time / SPARK.every), back = drawnIn(state.act);
        PRONGS.forEach((p, i) => { prongEnd(p, state.parted, ends[i]).z += back; });
        for (let i = 0; i < PRONGS.length; i++) if (hash(beat, i) < 0.3 + 0.7 * state.spark) { // each from somewhere along one prong to the next one's
          _p.set(PRONGS[i].at[0], PRONGS[i].at[1], PROW.hinge + back).lerp(ends[i], 0.35 + 0.65 * hash(beat, i + 20));
          _q.set(PRONGS[(i + 1) % 4].at[0], PRONGS[(i + 1) % 4].at[1], PROW.hinge + back).lerp(ends[(i + 1) % 4], 0.35 + 0.65 * hash(beat, i + 30));
          spark(_p, _q, beat + i * 17, 1.4 * state.spark);
        }
      }
      mesh.count = n;
      mesh.visible = n > 0;
      if (n) mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
    dispose() { mesh.geometry.dispose(); material.dispose(); mesh.dispose(); },
  };
}
const _spun = new THREE.Quaternion();
const _legs = Array.from({ length: SPARK.legs + 1 }, () => new THREE.Vector3()), _way = new THREE.Vector3(), _across = new THREE.Vector3(), _face = new THREE.Vector3(), _from = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();

/** What she is doing, at rest: `act` how far open, `lean` her fins' (radians), `parted` her point; `guns`, how each looks (radians) and its kick; and what is lit, 0 to 1: `heat` and `jets` her fins', `bores` her guns', `peaks`, `spark` her point's; `engine`, how hard they burn, and `kick`, the core at their mouths. */
const restOf = () => ({ ...restState(), lean: 0, parted: 0, guns: GUNS.map(() => ({ yaw: 0, pitch: 0, kick: 0 })), heat: [0, 0, 0], jets: [0, 0, 0], bores: GUNS.map(() => 0), peaks: [0, 0], spark: 0, engine: 0.2, kick: 0 });

/** Where the stump of part `p` of her plan is, open by `act`, into `out` (her own frame, the plan's units). */
export function stumpAt(p, act, lean, out) {
  if (p.kind === 'fin') return out.copy(finFrame(FINS.findIndex((f) => f.name === p.name), act, lean, _stump).hinge);
  const gun = GUNS.findIndex((g) => g.name === p.name);
  if (gun >= 0) return footOf(gun, act, out);
  standing(p, act, lean, out, _turn);
  return out;
}
const _stump = frame(), _turn = new THREE.Quaternion();

/**
 * One rogues' cruiser as an `object` to place in the world. `state` says what she is doing (restOf); `pose()` stands her so. `lose(name)`: a part of her
 * plan is shot off, its stump bare; `patch(name)`: it is, and rough plates are nailed over that; `scar(at)`: her plate burnt and holed there, as she stands shut (a hit on a part that has moved is taken back to where that lies shut first; in her own
 * drawing), WOUNDS of them at most. `hurt(name, velocity)`: that part is shot off as she goes so (world), and comes away as a piece of its own,
 * its stump burning; `worn(name)`: it is badly hurt, and smokes; `breakUp()`: she dies from now, coming apart DYING seconds on. `update(dt, eye, blast)` each frame, `blast(at, size)` called for each blast then due. `draws`, how many meshes she is drawn in.
 */
export function createRogueCruiser() {
  for (const _ of rogueCruiserSteps()); // made at once if it was not made before
  const { true: fine, false: far } = shapes, paints = { ...paintsOf(PALETTE), ...PAINTS };
  const ship = assembleKitShip(fine, { palette: PALETTE, paints, radius: FLAME.radius, flame: FLAME.base }), { object, hull, moves } = ship;
  const parts = fine.parts.map((p) => p.name), lit = new Array(PARTS).fill(-1), hue = Array.from({ length: PARTS }, () => new THREE.Color(0, 0, 0)), u = hull.material.userData.u;
  lightParts(hull.material, {
    uKeep: { value: new THREE.Vector3(-BEYOND, BEYOND, 0) }, uLit: { value: lit }, uHue: { value: hue }, uCold: { value: HOT.map((s) => HEATS[0][s].clone()) },
    uRamp: { value: HEATS.flatMap((heat, step) => HOT.map((s, i) => heat[s].clone().multiplyScalar(step && (s !== 'primer' || step > 2) ? GIVES[i] : 0))) },
  });
  const partOf = (name) => { const i = parts.indexOf(name); if (i < 0) throw new Error(`no part ${name} on the rogues' cruiser`); return i; };
  const fins = FINS.map((f) => partOf(f.name)), bores = GUNS.map((g) => partOf(`${g.name} barrels`)), peaks = [1, 2].map((i) => partOf(`peak ${i}`)), point = ['prow', ...PRONGS.map((_, i) => `prong ${i + 1}`)].map(partOf);
  fins.forEach((i) => hue[i].setRGB(-1, 0, 0));
  bores.forEach((i, g) => hue[i].copy(LIGHTS[GUNS[g].kind]));
  peaks.forEach((i) => hue[i].copy(LIGHTS.bloom));
  point.forEach((i) => hue[i].copy(STORM));
  u.uUnit.value = 7; // how big a burnt hole in her is
  const state = restOf(), gone = new Set(), fires = createFires(object, fine.engines);
  object.name = 'cruiser sheath';
  object.scale.setScalar(UNIT);
  for (const p of fine.parts) { // no plate over a hole there is not
    const plate = roughPlate(p.name);
    if (plate) plated(plate, false);
  }
  let time = 0, scars = 0, dying = -1;
  const loose = [], halves = [], smokes = [], stand = () => ({ position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(FIRE, FIRE, FIRE) });
  const hearth = () => ({ mesh: stand(), wind: new THREE.Vector3(0.1, 0.35, 0.95).normalize(), age: 0, tongues: [], trails: [] }), whole = hearth(), burning = [whole];

  /** A mesh of `geometry` in her own material as she stands now, whatever she does after: `keep` the stretch of her it shows. */
  function frozen(geometry, keep = null) {
    const m = hull.material.clone(), still = (value) => ({ value: value.map((v) => v.clone?.() ?? v) });
    m.userData = { u: { ...u, uAt: still(u.uAt.value), uTurn: still(u.uTurn.value), uSlide: still(u.uSlide.value), uSize: still(u.uSize.value), uLit: still(u.uLit.value) } };
    m.onBeforeCompile = hull.material.onBeforeCompile;
    m.customProgramCacheKey = hull.material.customProgramCacheKey;
    if (keep) { m.userData.u.uKeep = { value: new THREE.Vector3(...keep, 1) }; m.side = THREE.DoubleSide; }
    const mesh = new THREE.Mesh(geometry, m);
    mesh.frustumCulled = false; // it is not where its geometry says
    return mesh;
  }
  /** Smoke, and flames `long` (world units; 0 none), from part `p`'s place on her. */
  function burns(p, long, trail) {
    const at = new THREE.Vector3(), seed = (smokes.length * 0.37) % 1, out = new THREE.Vector3(p.mid[0], p.mid[1], 6).normalize();
    if (!whole.trails.length) whole.age = 0;
    smokes.push({ p, at });
    if (long) for (const k of [1, 0.6]) whole.tongues.push({ at, out, long: (long * k) / FIRE, seed: (seed + k) % 1 });
    whole.trails.push({ at, long: trail / FIRE, seed });
  }
  const torn = frozen(fine.geometry, [0, 0]); // unseen: her broken pieces' material is drawn on both sides, a program of its own, and is compiled with the rest of her
  torn.visible = false;
  object.add(torn);
  const smoking = new Set();
  function goes(name, velocity) {
    const i = partOf(name), p = PART[name], mesh = frozen(fine.pieces.get(name)), mid = new THREE.Vector3();
    standing(p, state.act, state.lean, mid, _turn);
    const n = loose.length, way = new THREE.Vector3(mid.x, mid.y, 0);
    if (way.lengthSq() < 4) way.set(0.5, 0.8, 0); // (off her middle line: out to a side)
    way.normalize().multiplyScalar(LOOSE.out).setZ(LOOSE.back * (mid.z < 0 ? -1 : 1)).applyQuaternion(object.quaternion);
    mesh.material.userData.u.uLit.value[i] = 0; // cold from here
    mesh.scale.setScalar(UNIT);
    (object.parent ?? object).add(mesh);
    loose.push({
      mesh, mid: mid.multiplyScalar(UNIT), from: object.position.clone(), stood: object.quaternion.clone(), going: velocity.clone().multiplyScalar(LOOSE.keeps), way, age: 0,
      axis: new THREE.Vector3(hash(n, 1) - 0.5, hash(n, 2) - 0.5, hash(n, 3) - 0.5).normalize(), rate: LOOSE.turns[0] + (LOOSE.turns[1] - LOOSE.turns[0]) * hash(n, 4),
    });
  }
  function drifts(l, dt) {
    l.age += dt;
    _spun.setFromAxisAngle(l.axis, l.rate * l.age);
    l.mesh.quaternion.copy(l.stood).multiply(_spun);
    // Turned about its own middle, which goes on as she went and out from her, slower and slower.
    l.mesh.position.copy(l.mid).applyQuaternion(l.stood).add(l.from).addScaledVector(l.going, l.age).addScaledVector(l.way, driftLeft(1, LOOSE.drag, l.age)).sub(_d.copy(l.mid).applyQuaternion(l.mesh.quaternion));
  }
  function dropped(l) { l.mesh.removeFromParent(); l.mesh.material.dispose(); }
  /** She comes apart: her hull gives way to three pieces of it. */
  function apart() {
    state.jets.fill(0); state.heat.fill(0); state.bores.fill(0); state.peaks.fill(0); state.spark = state.kick = 0;
    pose();
    u.uHurt.value = Math.max(u.uHurt.value, 1);
    const ends = [-BEYOND, ...BREAKS.map((z) => z / UNIT), BEYOND];
    burning.length = 0;
    DRIFT.forEach(({ at, way, spin }, i) => {
      const mesh = frozen(fine.geometry, [ends[i], ends[i + 1]]), fire = hearth();
      for (const z of [ends[i], ends[i + 1]]) if (Math.abs(z) < BEYOND) for (const [x, y, long] of [[9, 7, 26], [-9, 1, 20]]) {
        const foot = new THREE.Vector3(x, y, z * UNIT + (z * UNIT < at ? 8 : -8)).divideScalar(FIRE);
        fire.tongues.push({ at: foot, out: new THREE.Vector3(x, 8, z * UNIT < at ? -14 : 14).normalize(), long: long / FIRE, seed: hash(i, x) });
        if (x > 0) fire.trails.push({ at: foot, long: 240 / FIRE, seed: hash(i, y) });
      }
      object.add(mesh);
      burning.push(fire);
      halves.push({ mesh, fire, middle: new THREE.Vector3(0, 0, at), way: new THREE.Vector3(...way), axis: new THREE.Vector3(...spin).normalize(), rate: Math.hypot(...spin), age: 0 });
    });
    hull.visible = fires.mesh.visible = false;
    if (ship.flame) ship.flame.visible = false;
  }
  function dies(dt, blast) {
    const was = dying, from = (z, size) => blast(_d.set(0, 8, z).applyQuaternion(object.quaternion).add(object.position).clone(), size);
    dying += dt;
    state.engine *= Math.exp(-dt * 1.5);
    state.kick *= Math.exp(-dt * 5);
    for (let i = 0; i < 3; i++) { state.jets[i] *= Math.exp(-dt * 5); state.heat[i] *= Math.exp(-dt * 1.2); }
    for (const [when, along, size] of SMALL) if (was < when && dying >= when) from((along * LENGTH) / 2, size);
    if (dying < DYING) return;
    apart();
    for (const z of BREAKS) from(z, LARGE);
  }
  function plated({ stock, part }, on) { if (part) moves.hide(part, !on); else moves.stock(stock, on ? 1 : 0); }
  function pose() {
    fins.forEach((i, f) => { lit[i] = state.heat[f]; });
    bores.forEach((i, g) => { lit[i] = state.bores[g]; });
    peaks.forEach((i, p) => { lit[i] = state.peaks[p]; });
    for (const i of point) lit[i] = state.spark;
    ship.pose(state, state.engine * 8);
  }
  pose();
  return {
    design: ROGUE_CRUISER, plan: { side: 'rogue' }, object, hull, state, u, pose, fires: burning, gone, loose,
    get draws() { return object.children.filter((o) => o.visible).length; },
    get apart() { return halves.length > 0; },
    hurt(name, velocity) {
      if (gone.has(name) || halves.length) return false;
      goes(name, velocity);
      this.lose(name);
      burns(PART[name], PART[name].kind === 'fin' || PART[name].kind === 'engine' ? 34 : 22, 120);
      return true;
    },
    worn(name) {
      if (gone.has(name) || smoking.has(name) || halves.length) return;
      smoking.add(name);
      burns(PART[name], 0, 60);
    },
    breakUp() { if (dying < 0) dying = 0; },
    lose(name) { partOf(name); gone.add(name); moves.hide(name); },
    patch(name) { partOf(name); gone.add(name); moves.hide(name); const plate = roughPlate(name); if (plate) plated(plate, true); },
    scar([x, y, z], open = 1) {
      if (scars >= WOUNDS) return;
      ship.wounds[scars].set(x, y, z);
      u.uOpen.value[scars++] = open;
      u.uHurt.value = 2.4;
    },
    update(dt, eye, blast) {
      time = (time + dt) % 1000;
      for (let i = loose.length - 1; i >= 0; i--) {
        drifts(loose[i], dt);
        if (loose[i].age > LOOSE.old && eye.distanceTo(loose[i].mesh.position) > LOOSE.off) dropped(loose.splice(i, 1)[0]);
      }
      for (const f of burning) f.age += dt;
      if (dying >= 0 && !halves.length) dies(dt, blast);
      for (const h of halves) {
        h.age += dt;
        h.mesh.quaternion.setFromAxisAngle(h.axis, h.rate * h.age);
        h.mesh.position.copy(h.middle).negate().applyQuaternion(h.mesh.quaternion).add(h.middle).addScaledVector(h.way, driftLeft(1, DRAG, h.age)).divideScalar(UNIT);
        const { mesh: at } = h.fire;
        at.position.copy(h.mesh.position).multiplyScalar(UNIT).applyQuaternion(object.quaternion).add(object.position);
        at.quaternion.copy(object.quaternion).multiply(h.mesh.quaternion);
      }
      if (halves.length) return;
      whole.mesh.position.copy(object.position);
      whole.mesh.quaternion.copy(object.quaternion);
      for (const s of smokes) stumpAt(s.p, state.act, state.lean, s.at).multiplyScalar(UNIT / FIRE);
      pose();
      fires.sync(state, gone, time);
      hull.geometry = eye.distanceTo(object.position) > FAR ? far.geometry : fine.geometry;
    },
    dispose() {
      object.removeFromParent();
      for (const l of loose) dropped(l);
      for (const h of halves) h.mesh.material.dispose();
      hull.material.dispose();
      torn.material.dispose();
      ship.flame.material.dispose();
      fires.dispose();
    },
  };
}
