// How a kit ship (gen/shipkit) is painted, lit and put together: one material for the whole hull, its colours looked
// up by each triangle's paint (kit.js SLOTS), and one mesh for its flames (kitflames.js). Two draw calls a ship.
import * as THREE from 'three';
import { createRng } from '../core/rng.js';
import { SLOTS } from '../gen/shipkit/kit.js';
import { createMoves } from '../gen/shipkit/motion.js';
import { flameMesh, flamesOf } from './kitflames.js';
import { WOUNDS, woundsOf } from '../gen/shipkit/spots.js';
import { BAR_PAINT } from '../gen/palettes.js';
import { WEAR_GLSL } from './glsl.js';
import { MOVES } from './kitmoves.js';
import { shellMaterial } from './shellcoat.js';
import { WORN_FRAGMENT, WORN_PASS, WORN_VERTEX, wearUniforms } from './worn.js';

export { spotsOn, woundsOf } from '../gen/shipkit/spots.js';

/** Each paint's roughness and metalness, how strongly the panel lines show on it, and how easily its edges wear. */
const FINISH = { body: [0.64, 0.05, 1, 1], accent: [0.58, 0.08, 1, 1], patch: [0.68, 0.08, 1, 1], dark: [0.55, 0.45, 0.6, 0.8], metal: [0.5, 0.5, 0.5, 0.4], glass: [0.12, 0.2, 0, 0], soot: [0.9, 0, 0, 0], fire: [1, 0, 0, 0], lamp: [1, 0, 0, 0], flesh: [0.42, 0, 0, 0], vein: [1, 0, 0, 0], mark: [0.58, 0.08, 1, 1], bar: [0.68, 0.08, 0, 0], heat: [0.55, 0.45, 0.6, 0.8], skin: [0.42, 0, 0, 0], fibre: [1, 0, 0, 0], iron: [0.58, 0.08, 1, 1], keen: [0.68, 0.08, 0, 0], primer: [0.8, 0.02, 1, 1] };

/** The body, accent and patch of `palette` on a ship painted mostly in the side's dark: the paint's own `night`, or one darkened from it. */
function nightPaint(palette, c) {
  if (palette.night) return { body: c(palette.night.body), accent: c(palette.accent), patch: c(palette.night.patch) };
  const body = c(palette.dark).lerp(c(palette.body), 0.09).lerp(c(0x5c636c), 0.55);
  return { body, accent: c(palette.accent).multiplyScalar(0.7), patch: body.clone().multiplyScalar(1.45) };
}

/** The colours of `palette` (gen/palettes.js wornPalette) by paint; `night`: a ship painted mostly in the side's dark. */
export function paintsOf(palette, { night = false } = {}) {
  const c = (hex) => new THREE.Color(hex), dark = c(palette.dark).lerp(c(0x59616c), 0.3), engine = c(palette.engine ?? palette.glow);
  const { body, accent, patch } = night ? nightPaint(palette, c) : { body: c(palette.body), accent: c(palette.accent), patch: c(palette.patch) };
  return { body, accent, patch, dark, metal: dark.clone().lerp(c(0x9aa3ae), 0.45), glass: c(0x0a1118), soot: c(0x07080a), fire: engine.clone().lerp(c(0xffffff), 0.12), lamp: engine, flesh: c(0x4a2a5e), vein: c(0x46b8a4), skin: accent, fibre: engine, mark: c(palette.mark ?? palette.accent), bar: c(BAR_PAINT), heat: dark.clone().multiplyScalar(0.8), iron: c(0x9a9da2), keen: c(0xd2d6da), primer: c(0x69703f) };
}

let panels = null;
/** Clean panels, a hair apart in tone, split again and again, with thin joints, hatches and fasteners. Shared by every ship. */
export function panelMap() {
  if (panels) return panels;
  if (typeof document === 'undefined') return (panels = new THREE.Texture()); // with no page, as the sites' tests run, nothing is drawn
  const size = 1024, c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d'), r = createRng(17), line = (a) => { x.strokeStyle = `rgba(30,34,42,${a})`; };
  const cut = (l, t, w, h, depth) => {
    if (depth > 0 && (w > 210 || h > 300)) {
      const k = Math.round((r.range(0.36, 0.64) * (h > w ? h : w)) / 8) * 8, down = h > w * r.range(1, 2.4);
      if (down) { const q = Math.min(h - 24, k); cut(l, t, w, q, depth - 1); cut(l, t + q, w, h - q, depth - 1); } else { const q = Math.min(w - 24, k); cut(l, t, q, h, depth - 1); cut(l + q, t, w - q, h, depth - 1); }
      return;
    }
    const tone = Math.round(r.range(226, 252));
    x.fillStyle = `rgb(${tone},${tone},${tone})`;
    x.fillRect(l, t, w, h);
    line(0.5); x.lineWidth = 2.2; x.strokeRect(l, t, w, h);
    x.strokeStyle = 'rgba(255,255,255,0.5)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(l + 3, t + h - 3); x.lineTo(l + 3, t + 3); x.lineTo(l + w - 3, t + 3); x.stroke();
    if (w > 70 && h > 70 && r.chance(0.34)) { const hw = Math.min(64, w * 0.45), hh = Math.min(44, h * 0.35); line(0.4); x.lineWidth = 2; x.strokeRect(l + w * 0.25, t + h * 0.3, hw, hh); x.fillStyle = 'rgba(30,34,42,0.08)'; x.fillRect(l + w * 0.25, t + h * 0.3, hw, hh); }
    else if (w > 60 && h > 60 && r.chance(0.4)) { x.fillStyle = 'rgba(30,34,42,0.42)'; for (let k = 10; k < w - 8; k += 16) x.fillRect(l + k, t + 7, 3, 3); }
    else if (w > 80 && h > 50 && r.chance(0.25)) { line(0.4); x.lineWidth = 3; for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(l + 16, t + 16 + k * 8); x.lineTo(l + Math.min(w - 12, 62), t + 16 + k * 8); x.stroke(); } }
  };
  cut(0, 0, size, size, 9);
  panels = new THREE.CanvasTexture(c);
  panels.wrapS = panels.wrapT = THREE.RepeatWrapping;
  panels.repeat.set(0.24, 0.24);
  panels.anisotropy = 8;
  panels.colorSpace = THREE.SRGBColorSpace;
  return panels;
}

const VERTEX = `
attribute float slot; attribute vec3 edge; attribute float lit;${MOVES}
uniform vec3 uPaint[${SLOTS.length}]; uniform vec4 uFinish[${SLOTS.length}]; uniform float uShare[${SLOTS.length}]; // the share of its paint a ground defence or a site's building gives off, slot by slot (groundlook.js); none on a ship
uniform float uWhole; // 1 where a marking's bands go over the hull's moving parts too, as a vehicle's fans and tracks
uniform vec4 uArms; // what it carries: its light, and how far it is slid back into the hull (starwakearms.js); 0 on every other ship
varying float vArms;
varying float vShare;
#ifdef WORN
${WORN_VERTEX}
#endif
varying vec3 vPaint; varying vec4 vFinish; varying vec3 vEdge; varying float vLit; varying float vFire; varying vec3 vAt; varying float vDress, vTough; varying vec3 vInto; // a painted plate of the hull, which a marking's band covers
void main() {
  int k = int(slot + 0.5);
  vPaint = uPaint[k]; vFinish = uFinish[k]; vShare = uShare[k]; vEdge = edge; vLit = lit; vAt = position;
  vDress = k <= ${SLOTS.indexOf('patch')} && (part < -0.5 || uWhole > 0.5) ? 1.0 : 0.0;
  vFire = k == ${SLOTS.indexOf('fire')} ? 1.0 : k == ${SLOTS.indexOf('lamp')} ? 2.0 : k == ${SLOTS.indexOf('vein')} || k == ${SLOTS.indexOf('fibre')} ? 3.0 : k == ${SLOTS.indexOf('glass')} ? -1.0 : k == ${SLOTS.indexOf('heat')} ? -2.0 : 0.0;
  vec3 movedAt = position, movedNormal = normal;
  if (part > -0.5) carry(movedAt, movedNormal);
#ifdef WORN
  ${WORN_PASS}
#endif
  vTough = abs(round) > 0.5 || k == ${SLOTS.indexOf('flesh')} || k == ${SLOTS.indexOf('skin')} ? 1.0 : 0.0;
  vInto = transpose(mat3(modelViewMatrix)) * (modelViewMatrix * vec4(movedAt, 1.0)).xyz; // the way the eye looks through it, in the ship's own axes
  if (round > 0.5) { float r = round - 1.0, s = floor(r / 16.0); if (r - 16.0 * s > uStock[int(s)] - 0.5) movedAt = vec3(0.0); }
  vArms = abs(round) > 0.5 ? 1.0 : 0.0;
  if (uArms.w * vArms > 0.0) movedAt = uArms.w > 0.99 ? vec3(0.0) : movedAt + uArms.w * vec3(0.0, -0.7, 1.6);`;
/**
 * How an enemy is drawn at midnight at your base, so that it stands out as at noon (tests/tools/nightfoes.mjs): of the light on its dark
 * paint, how much goes; how much of its pale paint it gives off; and a faint `line` of moonlight along the edges its plates meet in,
 * `wide` (kit units), the most where they turn away, gone where it would be thinner than a pixel. More of any and it looks lit, or drawn.
 */
const NIGHT = { dark: '0.7', pale: '0.3', line: '0.2', wide: '0.01', moon: '0.6, 0.75, 1.0' };
const FRAGMENT = `
varying float vShare, vArms; uniform vec4 uArms;
uniform float uFill, uFire, uLamp, uWear, uHurt, uGlow, uUnit, uHeat, uVein, uMottle; uniform vec2 uNight; uniform vec3 uRim, uBrace, uWound[${WOUNDS}]; uniform float uOpen[${WOUNDS}];
varying vec3 vPaint; varying vec4 vFinish; varying vec3 vEdge; varying float vLit; varying float vFire; varying vec3 vAt; varying float vDress, vTough; varying vec3 vInto;
uniform vec3 uMark; uniform vec4 uBand; // a marking's two bands round the hull: the middle and half width of each along it, none where the width is 0
${WEAR_GLSL}
#ifdef WORN
${WORN_FRAGMENT}
#endif
void main() {`;

function patch(shader) {
  Object.assign(shader.uniforms, this.userData.u);
  shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = movedNormal;')
    .replace('#include <begin_vertex>', 'vec3 transformed = movedAt;');
  shader.fragmentShader = shader.fragmentShader.replace('void main() {', FRAGMENT)
    .replace('#include <map_fragment>', `
      float shade = clamp(vLit, 0.0, 1.0); // (past a sliver's edge, where a pixel's middle is off it, it runs far out of its bounds: a one-frame flash of an engine's fire)
      vec3 panel = texture2D(map, vMapUv).rgb;
      float worn = min(vEdge.x, min(vEdge.y, vEdge.z)), rub = worn < 0.052 ? noise3(vAt * 5.0) * 0.6 + noise3(vAt * 17.0) * 0.4 : 0.0; // (no edge is rubbed further in than that)
      worn = uWear * vFinish.w * (1.0 - smoothstep(0.003, 0.006 + 0.045 * smoothstep(0.5, 0.78, rub), worn));
      vec3 base = vDress > 0.5 && (abs(vAt.z - uBand.x) < uBand.y || abs(vAt.z - uBand.z) < uBand.w) ? uMark : vPaint;
      vec3 paint = base * mix(vec3(1.0), panel, vFinish.z);
      float pale = dot(base, vec3(0.3, 0.6, 0.1));
      #ifdef WORN // a boss hard used (worn.js): its own wear in place of the plain rub
      worn = 0.0;
      vec3 wear = wearSample(vAt); // taken here, where every pixel takes it
      if (vFire < 0.5 && vFire > -0.5) paint = hardUse(paint, base, vAt, vEdge, panel.g, wear, vFinish.w);
      #else
      paint = mix(paint, mix(base * 1.5 + 0.06, base * 0.5 + 0.02, smoothstep(0.35, 0.6, pale)), worn * 0.75);
      #endif
      // Its hurts (uHurt, uOpen: hurtHull), wound by wound: soot spreads round it, then its plate is torn away. Through
      // the hole its torn edge, the ship's frame under it, and past that what burns inside. What it carries is only blackened, so
      // it can still be told, and so is flesh; lengths in the Wayfarer's units.
      vec3 ember = vec3(0.0);
      if (uHurt > 0.01 && (abs(vFire) < 0.5 || vFire < -1.5)) { // not its lights or its glass
        vec3 at = vAt / uUnit, into = normalize(vInto);
        float ragged = (noise3(at * 4.0) * 0.5 + noise3(at * 11.0) * 0.3) * 0.42 - 0.16, near = 9.0, under = 9.0, most = min(uHurt, 3.4);
        for (int i = 0; i < ${WOUNDS}; i++) {
          float open = uOpen[i], reach = (0.14 + 0.062 * most * most) * (1.0 - 0.15 * float(i)) * open - 0.8 * (1.0 - open);
          near = min(near, distance(at, uWound[i] / uUnit) - reach);
          under = min(under, distance(at + into * 0.07, uWound[i] / uUnit) - reach);
        }
        near += ragged;
        under += ragged;
        float burnt = 1.0 - smoothstep(0.0, 0.3 + 0.15 * most, near);
        burnt = max(burnt, 0.85 * min(uHurt, 1.0) * smoothstep(0.56 - 0.07 * most, 0.66 - 0.065 * most, noise3(at * 1.7 + 7.0) * 0.8 + noise3(at * 7.0) * 0.2)); // and scorches all over it
        paint = mix(paint, vec3(0.018, 0.016, 0.015), (0.92 - 0.35 * vTough) * burnt);
        float torn = smoothstep(1.5, 2.0, uHurt), hole = near + 0.06 + 0.6 * (1.0 - torn);
        if (hole < 0.0 && vTough < 0.5) {
          vec3 deep = at + into * 0.1, rib = abs(fract(deep * vec3(2.3, 2.3, 2.6)) - 0.5);
          float edge = step(0.0, under + 0.06), frame = (1.0 - edge) * smoothstep(0.4, 0.43, max(rib.x, rib.z)) * smoothstep(0.25, 0.4, noise3(deep * 3.3 + 3.0));
          float fire = smoothstep(0.52, 0.85, noise3((at + into * 0.45) * vec3(4.6, 4.6, 3.4))) * smoothstep(0.08, 0.45, -hole) * smoothstep(1.8, 3.0, uHurt);
          paint = mix(mix(vec3(0.012, 0.01, 0.009), vec3(0.12, 0.11, 0.105), frame), vec3(0.2, 0.19, 0.18), edge);
          ember = vec3(0.5, 0.08, 0.012) * fire * (1.0 - 0.85 * max(frame, edge)) * uGlow;
        }
        if (vTough < 0.5) ember += vec3(0.75, 0.24, 0.05) * smoothstep(2.0, 3.0, uHurt) * (1.0 - smoothstep(0.0, 0.02, abs(hole - 0.005))) * smoothstep(0.42, 0.75, noise3(at * 9.0)) * uGlow; // its edge still hot
      }
      diffuseColor.rgb = vFire > 0.5 ? vec3(0.0) : paint;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFinish.x;')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vFinish.y, 0.7, worn);')
    .replace('#include <emissivemap_fragment>', `
      float facing = saturate(dot(normal, normalize(vViewPosition)));
      totalEmissiveRadiance += ember;
      float mottle = 1.0;
      if (uMottle > 0.0 && vFire > 0.5) { // a skin over what glows, patched light and dark
        float q = noise3(vAt * 2.6);
        mottle = mix(1.0, 0.3 + 1.1 * q * q, uMottle);
      }
      if (vFire > 2.5) totalEmissiveRadiance += vPaint * 0.42 * uVein * mottle * (0.35 + 0.65 * facing);
      else if (vFire > 1.5) totalEmissiveRadiance += vPaint * 0.75 * uLamp * mottle;
      else if (vFire > 0.5) totalEmissiveRadiance += mix(vPaint, vec3(1.0), 0.65 * shade * shade) * (0.05 + 0.95 * shade * shade) * uFire;
      else if (vFire < -1.5) totalEmissiveRadiance += vec3(1.0, 0.23, 0.1) * 2.0 * uHeat + paint * uFill * shade; // the overdrive's fins, red while it runs
      else if (vFire < -0.5) { // glass shows the sky it faces: a pale band over a dark one
        vec3 back = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        totalEmissiveRadiance += mix(vec3(0.012, 0.02, 0.032), vec3(0.16, 0.25, 0.33), smoothstep(-0.1, 0.75, back.y)) * (0.45 + 0.8 * pow(max(0.0, 1.0 - facing), 2.0));
      }
      else totalEmissiveRadiance += paint * uFill * shade * (0.4 + 0.6 * facing) + uRim * pow(max(0.0, 1.0 - facing), 2.5);
      float shone = 1.0; // of the light on it, what an enemy's dark paint keeps by night
      if (uNight.x > 0.0) {
        float bright = smoothstep(0.12, 0.4, max(base.r, max(base.g, base.b))), side = min(vEdge.x, min(vEdge.y, vEdge.z)), px = fwidth(side), wide = max(px, ${NIGHT.wide});
        float line = (1.0 - smoothstep(0.5 * wide, 1.5 * wide, side)) * min(1.0, 2.0 * ${NIGHT.wide} / px) * (0.5 + 0.5 * pow(max(0.0, 1.0 - facing), 1.5));
        if (abs(vFire) < 0.5) {
          shone = 1.0 - uNight.x * ${NIGHT.dark} * (1.0 - bright);
          totalEmissiveRadiance = totalEmissiveRadiance * shone + uNight.y * paint * bright * ${NIGHT.pale} + uNight.x * vec3(${NIGHT.moon}) * ${NIGHT.line} * line;
        }
      }
      if (abs(vFire) < 0.5 && vShare > 0.0) totalEmissiveRadiance += paint * vShare * (0.5 + 0.5 * shade) * (0.45 + 0.55 * facing + 0.35 * saturate(inverseTransformDirection(normal, viewMatrix).y)); // lit to be seen on a surface, as a ground target is (ships.js GROUND_SHAPE)
      if (uBrace.g > 0.0) totalEmissiveRadiance += uBrace * vFinish.z * (0.06 + 1.0 - smoothstep(0.1, 0.6, texture2D(map, vMapUv, -2.0).g)); // a boss's bracing, in the joints of its plates
      #ifdef USE_COLOR
        totalEmissiveRadiance *= vColor.rgb; // an instance's shade takes its glow with it (turrets.js: a gun gone dark)
      #endif
      totalEmissiveRadiance += uArms.rgb * vArms;`)
    .replace('#include <aomap_fragment>', 'if (vFire < 0.5) { reflectedLight.indirectDiffuse *= shone; reflectedLight.directDiffuse *= shone; reflectedLight.indirectDiffuse *= shade; reflectedLight.directDiffuse *= 0.35 + 0.65 * shade; reflectedLight.directSpecular *= shade; reflectedLight.indirectSpecular *= shade; }');
}

const SKYLIGHT = 0xa3a8b0, luma = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const FILL = 0.12; // the share of its paint a hull gives off, so one flown at the sun still reads
/** What a paint of the kit's that a look has no colour for is drawn in: no triangle of its drawing wears it, but the shader takes them all. */
const UNUSED = new THREE.Color(0);
/** The one material of a ship in `paints`. `poised`: for an InstancedMesh each of whose instances turns its own parts (kitmoves.js `poise`). */
export function shipMaterial(paints, { rim = null, fill = FILL, moves, wear = null, poised = false, wounds = Array.from({ length: WOUNDS }, () => new THREE.Vector3()) } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: panelMap() });
  m.userData.u = {
    uPaint: { value: SLOTS.map((s) => paints[s] ?? UNUSED) }, uFinish: { value: SLOTS.map((s) => new THREE.Vector4(...FINISH[s])) },
    ...moves.uniforms,
    uArms: { value: new THREE.Vector4(0, 0, 0, 0) }, uFill: { value: fill }, uShare: { value: new Array(SLOTS.length).fill(0) }, uFire: { value: 1 }, uLamp: { value: 1 }, uWear: { value: 1 }, uHurt: { value: 0 }, uOpen: { value: new Array(WOUNDS).fill(0) }, uGlow: { value: 1 }, uUnit: { value: 1 }, uHeat: { value: 0 }, uBrace: { value: new THREE.Color(0, 0, 0) }, uVein: { value: 1 }, uMottle: { value: 0 }, uNight: { value: new THREE.Vector2() }, uBand: { value: new THREE.Vector4(0, 0, 0, 0) }, uWhole: { value: 0 }, uMark: { value: paints.mark ?? UNUSED }, uWound: { value: wounds }, uRim: { value: rim === null ? new THREE.Color(SKYLIGHT).multiplyScalar(luma(paints.body) < 0.12 ? 0.1 : 0.03) : new THREE.Color(rim).multiplyScalar(0.35) }, // a dark hull shows its edge against a dark sky
  };
  if (wear) {
    m.defines = { WORN: '' };
    Object.assign(m.userData.u, wearUniforms(wear.sources, wear.worn));
  }
  if (poised) m.defines = { ...m.defines, POISED: '' };
  m.onBeforeCompile = patch;
  m.customProgramCacheKey = () => (wear ? 'ship-kit-worn' : 'ship-kit');
  return m;
}


/**
 * The colour of triangle `t` of a hull as its shader paints it, unlit, into `out` (for its wreck: wreckage.js);
 * false if nothing is drawn of it: a part come off, or a round spent.
 */
const paintOf = (geometry, u, moves) => (t, out) => {
  const { slot, part, round, position } = geometry.attributes, v = t * 3;
  if (moves.gone(part.getX(v), round.getX(v))) return false;
  const k = slot.getX(v), band = u.uBand.value, z = (position.getZ(v) + position.getZ(v + 1) + position.getZ(v + 2)) / 3;
  const dressed = k <= SLOTS.indexOf('patch') && (part.getX(v) < 0 || u.uWhole.value > 0) && (Math.abs(z - band.x) < band.y || Math.abs(z - band.z) < band.w);
  out.copy(dressed ? u.uMark.value : u.uPaint.value[k]);
  return true;
};

/** How far wound `i` is open, 0 to 1, on a hull hurt `hurt`: the first is scorched from 1 and torn from 2, and each other opens a step after the one before it. */
export const openOf = (hurt, i) => THREE.MathUtils.smoothstep(hurt - (i > 0 ? i + 1 : 0), 0, 1);
/** Draws the hull whose dials are `u` as hurt as `hurt` (damagelook.js hurtOf). */
export function hurtHull(u, hurt) {
  u.uHurt.value = hurt;
  for (let i = 0; i < WOUNDS; i++) u.uOpen.value[i] = openOf(hurt, i);
}

/**
 * A ship drawn into `kit`, put together: two meshes, so two draws, in `object` (one, and `flame` null, with no engine). `palette` its side's paints
 * (gen/palettes.js wornPalette), `radius` its size in the world, `flame` its engines' drawn size (what the ship's
 * drawing gives), `night` a ship painted mostly in the side's dark; `paints` in place of the palette's own (paintsOf);
 * `wounds` where it is wounded (woundsOf), else picked by `seed` from what is drawn, weapons and all: pick them from the
 * bare hull to keep them where they are whatever it carries.
 * `pose(state, length)` stands its moving parts as `state` says (motion.js) and burns its flames `length` long
 * (flames.js flameLength). The hull's dials are `hull.material.userData.u` (uLamp, uFill, uRim), the
 * glow's `flame.userData.glow`; `moves.stock` and `moves.hide` spend a rack's rounds and take a part off.
 * `shell`: what grew in shell is painted by its own material, `{ inner, size }` (shellcoat.js).
 * A finished ship's geometry and materials are its own: dispose of them with it.
 */
export function buildKitShip(kit, { seed = 0, wounds, ...look }) {
  const geometry = kit.finish();
  const flames = kit.engines.length ? flamesOf(kit.engines, { fine: kit.fine }) : null;
  return assembleKitShip({ geometry, flames, parts: kit.parts }, { ...look, wounds: wounds ?? woundsOf(geometry, createRng(seed)) });
}

/**
 * The same from a ship already built: its `geometry` (kit.finish), its `flames` (kitflames.js flamesOf; null with no
 * engine) and its moving `parts`. Its geometry may be shared by many; each has its own materials and motion.
 */
export function assembleKitShip({ geometry, flames, parts, worn = null }, { palette, radius, flame, night = false, paints = paintsOf(palette, { night }), wounds, shell = null }) {
  const moves = createMoves(parts);
  const plain = shipMaterial(paints, { moves, rim: palette.rim ?? null, fill: palette.fill, wounds, wear: worn }), material = shell ? shellMaterial(plain.userData.u, shell) : plain;
  const hull = new THREE.Mesh(geometry, material);
  hull.frustumCulled = false; // its moving parts reach past the bounds of the ship at rest
  hull.userData.paintOf = paintOf(geometry, material.userData.u, moves);
  hull.userData.standAt = (v, p) => moves.carry(p, geometry.attributes.part.getX(v));
  hull.userData.standing = moves.standing;
  const object = new THREE.Group().add(hull);
  const fire = flames ? flameMesh(flames, palette.engine ?? palette.glow, radius, flame, moves) : null;
  if (fire) object.add(fire);
  const pose = (state, length, steady) => { moves.set(state); if (fire) material.userData.u.uFire.value = fire.userData.set(length, steady); };
  return { object, hull, flame: fire, moves, pose, wounds: material.userData.u.uWound.value };
}
