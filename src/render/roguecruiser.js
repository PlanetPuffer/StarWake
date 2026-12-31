// The rogues' cruiser in the picture (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md; its plan gen/roguecruiserplan.js, its shape
// gen/shipkit/roguecruiser.js): one mesh of the ship kit's and one for its engines' flames, whatever moves on it; while a fin's jet or the sparks
// of its point burn, one more draw for all of those. Its shader is a kit ship's, but that each moving part has a light of its own: a fin heats
// through from its hinge, a bore, a peak's mouth and the wires in its point light up before they fire.
import * as THREE from 'three';
import { FINS, GUNS, PRONGS, PROW, UNIT, drawnIn, finFrame, frame, prongEnd } from '../gen/roguecruiserplan.js';
import { HEATS, PAINTS, PALETTE, rogueCruiser, roughPlate } from '../gen/shipkit/roguecruiser.js';
import { PARTS, SLOTS, createKit } from '../gen/shipkit/kit.js';
import { restState } from '../gen/shipkit/motion.js';
import { WOUNDS } from '../gen/shipkit/spots.js';
import { flamesOf } from './kitflames.js';
import { assembleKitShip, paintsOf } from './kitship.js';
import { flameGeometry } from './thrusters.js';

/** Its name among the cruisers (cruiser.js). */
export const ROGUE_CRUISER = 'sheath';
export const FAR = 5500;      // further off than this (units) it is drawn without its fittings: past where a fight of it ever reaches, as the change can be seen
const FLAME = { radius: 36, base: 16 }; // its engines' own size, and their flames'
const HOT = ['lamp', 'vein', 'fibre', 'primer'];
const GIVES = [0.75, 0.36, 0.36, 0.2]; // the share of each heat's colour a fin's metal gives off as light
/** What lights in each part's bores: a gun's in its old owner's colour, a peak's the Bloom's, the wires of its point in the Storm Fort's (stormlight.js). */
const STORM = new THREE.Color(0.62, 0.76, 1), LIGHTS = { compact: new THREE.Color(0x58a8ff), hegemony: new THREE.Color(0xffa030), bloom: new THREE.Color(0x9dff50) };
/** A fin's jet, no brighter than one of your own (thrusters.js) when both its layers lie one on the other: the fire round a blue-white heart. How long at full, its flicker's share. */
export const JET = { fire: new THREE.Color(0.95, 0.36, 0.1), heart: new THREE.Color(0.5, 0.62, 0.85), long: 25, heartLong: 0.5, heartWide: 0.55, flicker: 0.14 };
const SPARK = { legs: 3, wide: 0.13, wild: 0.7, every: 0.05 }; // a spark from prong to prong: so many straight legs, how thick, how far they stray, how long each lasts
const MOST = FINS.length * 2 + PRONGS.length * SPARK.legs;

const DECLARES = `uniform float uLit[${PARTS}]; uniform vec3 uHue[${PARTS}]; uniform vec3 uRamp[${HEATS.length * HOT.length}]; uniform vec3 uCold[${HOT.length}]; varying vec3 vHot;\n`;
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

/** The kit ship's material `m`, its parts lit one by one as `own` ({ uLit, uHue, ... }) says. */
function lightParts(m, own) {
  const kit = m.onBeforeCompile;
  Object.assign(m.userData.u, own);
  m.onBeforeCompile = function (shader, renderer) {
    kit.call(this, shader, renderer);
    const put = (code, at, add) => { if (!code.includes(at)) throw new Error('the kit ship\'s shader has changed'); return code.replace(at, `${at}${add}`); };
    shader.vertexShader = DECLARES + put(shader.vertexShader, 'vec3 movedAt = position, movedNormal = normal;', LIGHTS_IT);
    shader.fragmentShader = `varying vec3 vHot;\n${put(shader.fragmentShader, 'totalEmissiveRadiance += uArms.rgb * vArms;', ' totalEmissiveRadiance += vHot * (0.6 + 0.4 * facing);')}`;
  };
  m.customProgramCacheKey = () => 'ship-kit-rogue-cruiser';
}

const shapes = {};
/** Her shape made, near and far, if it is not yet: a generator, a slice at a time. */
export function* rogueCruiserSteps() {
  for (const fine of [true, false]) {
    if (shapes[fine]) continue;
    const k = createKit({ fine });
    rogueCruiser(k);
    yield;
    const geometry = yield* k.finishSteps();
    shapes[fine] = { geometry, parts: k.parts, flames: flamesOf(k.engines, { fine }) };
  }
}

const hash = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
const _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _tint = new THREE.Color();
/** The fire of her fins and the sparks of her point, in her own drawing: one draw, none when nothing burns. */
function createFires(object) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const mesh = new THREE.InstancedMesh(flameGeometry(), material, MOST), at = frame(), ends = PRONGS.map(() => new THREE.Vector3());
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
  return {
    mesh,
    sync(state, gone, time) {
      n = 0;
      FINS.forEach(({ name, mouth }, i) => {
        const fire = gone.has(name) ? 0 : state.jets[i];
        if (fire < 0.02) return;
        finFrame(i, state.act, state.lean, at);
        const long = JET.long * (0.25 + 0.75 * fire) * (1 - JET.flicker * hash(Math.floor(time * 40), i)), from = _from.copy(at.mouth).addScaledVector(at.way, -mouth.lip * 0.6);
        put(from, at.across, at.face, at.way, mouth.wide * 1.9, mouth.high * 1.9, long, JET.fire, 0.4 + 0.6 * fire);
        put(from, at.across, at.face, at.way, mouth.wide * 1.9 * JET.heartWide, mouth.high * 1.9 * JET.heartWide, long * JET.heartLong, JET.heart, fire);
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
const _legs = Array.from({ length: SPARK.legs + 1 }, () => new THREE.Vector3()), _way = new THREE.Vector3(), _across = new THREE.Vector3(), _face = new THREE.Vector3(), _from = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();

/** What she is doing, at rest: `act` how far open, `lean` her fins' (radians), `parted` her point; `guns`, how each looks (radians) and its kick; and what is lit, 0 to 1: `heat` and `jets` her fins', `bores` her guns', `peaks`, `spark` her point's; `engine`, how hard they burn. */
const restOf = () => ({ ...restState(), lean: 0, parted: 0, guns: GUNS.map(() => ({ yaw: 0, pitch: 0, kick: 0 })), heat: [0, 0, 0], jets: [0, 0, 0], bores: GUNS.map(() => 0), peaks: [0, 0], spark: 0, engine: 0.2 });

/**
 * One rogues' cruiser as an `object` to place in the world. `state` says what she is doing (restOf); `pose()` stands her so. `lose(name)`: a part of her
 * plan is shot off, its stump bare; `patch(name)`: it is, and rough plates are nailed over that; `scar(at)`: her plate burnt and holed there, as she stands shut (a hit on a part that has moved is taken back to where that lies shut first; in her own
 * drawing), WOUNDS of them at most. `update(dt, eye)` each frame. `draws`, how many meshes she is drawn in.
 */
export function createRogueCruiser() {
  for (const _ of rogueCruiserSteps()); // made at once if it was not made before
  const { true: fine, false: far } = shapes, paints = { ...paintsOf(PALETTE), ...PAINTS };
  const ship = assembleKitShip(fine, { palette: PALETTE, paints, radius: FLAME.radius, flame: FLAME.base }), { object, hull, moves } = ship;
  const parts = fine.parts.map((p) => p.name), lit = new Array(PARTS).fill(-1), hue = Array.from({ length: PARTS }, () => new THREE.Color(0, 0, 0)), u = hull.material.userData.u;
  lightParts(hull.material, {
    uLit: { value: lit }, uHue: { value: hue }, uCold: { value: HOT.map((s) => HEATS[0][s].clone()) },
    uRamp: { value: HEATS.flatMap((heat, step) => HOT.map((s, i) => heat[s].clone().multiplyScalar(step && (s !== 'primer' || step > 2) ? GIVES[i] : 0))) },
  });
  const partOf = (name) => { const i = parts.indexOf(name); if (i < 0) throw new Error(`no part ${name} on the rogues' cruiser`); return i; };
  const fins = FINS.map((f) => partOf(f.name)), bores = GUNS.map((g) => partOf(`${g.name} barrels`)), peaks = [1, 2].map((i) => partOf(`peak ${i}`)), point = ['prow', ...PRONGS.map((_, i) => `prong ${i + 1}`)].map(partOf);
  fins.forEach((i) => hue[i].setRGB(-1, 0, 0));
  bores.forEach((i, g) => hue[i].copy(LIGHTS[GUNS[g].kind]));
  peaks.forEach((i) => hue[i].copy(LIGHTS.bloom));
  point.forEach((i) => hue[i].copy(STORM));
  u.uUnit.value = 7; // how big a burnt hole in her is
  const state = restOf(), gone = new Set(), fires = createFires(object);
  object.name = 'cruiser sheath';
  object.scale.setScalar(UNIT);
  for (const p of fine.parts) { // no plate over a hole there is not
    const plate = roughPlate(p.name);
    if (plate) plated(plate, false);
  }
  let time = 0, scars = 0;
  function plated({ stock, part }, on) { if (part) moves.hide(part, !on); else moves.stock(stock, on ? 1 : 0); }
  function pose() {
    fins.forEach((i, f) => { lit[i] = state.heat[f]; });
    bores.forEach((i, g) => { lit[i] = state.bores[g]; });
    peaks.forEach((i, p) => { lit[i] = state.peaks[p]; });
    for (const i of point) lit[i] = state.spark;
    ship.pose(state, state.engine * 8, true);
  }
  pose();
  return {
    design: ROGUE_CRUISER, plan: { side: 'rogue' }, object, hull, state, u, pose, fires: [], gone,
    get draws() { return object.children.filter((o) => o.visible).length; },
    lose(name) { partOf(name); gone.add(name); moves.hide(name); },
    patch(name) { partOf(name); gone.add(name); moves.hide(name); const plate = roughPlate(name); if (plate) plated(plate, true); },
    scar([x, y, z], open = 1) {
      if (scars >= WOUNDS) return;
      ship.wounds[scars].set(x, y, z);
      u.uOpen.value[scars++] = open;
      u.uHurt.value = 2.4;
    },
    update(dt, eye) {
      time = (time + dt) % 1000;
      pose();
      fires.sync(state, gone, time);
      hull.geometry = eye.distanceTo(object.position) > FAR ? far.geometry : fine.geometry;
    },
    dispose() {
      object.removeFromParent();
      hull.material.dispose();
      ship.flame.material.dispose();
      fires.dispose();
    },
  };
}
