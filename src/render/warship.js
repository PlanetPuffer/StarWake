// The warships that fly as bosses, in the picture (docs/superpowers/specs/2026-12-24-arsenal-boss-design.md; their
// designs gen/warships/). A warship is one mesh in one material and one more for its flames, whatever it is fitted with:
// the vertex shader swings its doors, aims its guns, spends its missiles and puts its wrecks in their place, and the
// fragment shader burns its plate away where it is hurt. Only there: every triangle knows which few of the ship's wounds
// could ever reach it, so a sound ship, and the sound part of a hurt one, pays nothing for them. Lengths in the shader
// are the world's, so a warship's wear, burns and panels are of one size whatever its kit's unit is.
import * as THREE from 'three';
import { SLOTS } from '../gen/shipkit/kit.js';
import { createMoves, easeState, restState } from '../gen/shipkit/motion.js';
import { HOW, WHEN } from '../gen/warships/fittings.js';
import { flameMesh } from './kitflames.js';
import { get, use } from './kitbuild.js';
import { WEAR_GLSL } from './glsl.js';
import { MOVES } from './kitmoves.js';
import { panelMap } from './kitship.js';
import { calm } from './playership.js';
import { WORN_FRAGMENT, WORN_PASS, WORN_VERTEX, wearUniforms } from './worn.js';
import { DIALS, HEARD, NEAR, SITES, SPREAD, pieceAt, thrownOf } from './warshipshape.js';

const DEEP = 14;         // this far inside a wound none of the plate is left, however ragged its edge
export const SWIFT = 1.9;       // a fitting's pieces each take 1 / SWIFT of its opening, and its lamps of its heating, those with a delay later
const FIRE = 2;          // its fire is drawn this much bigger than a fallen gunboat's (wreckfire.js), a ship of a finer grain's less
const EMBER = [1.5, 0.42, 0.06]; // what glows at the edge of a wound, where a design's `look.ember` says no other
const RIM = 0x12161c;    // the light along its edge

/** Each paint's roughness and metalness, how strongly the panel lines show on it, and how easily its edges wear. */
export const FINISH = { body: [0.62, 0.1, 1, 1], accent: [0.6, 0.1, 1, 1], patch: [0.66, 0.12, 1, 1], dark: [0.55, 0.45, 0.7, 0.7], metal: [0.42, 0.6, 0.5, 0.4], mark: [0.7, 0.08, 0, 0], glass: [0.12, 0.2, 0, 0], soot: [0.9, 0, 0, 0], flesh: [0.55, 0.05, 0.3, 0.6] };
const LIT = { fire: 1, lamp: 2, fibre: 2, vein: 3, glass: -1 }; // what gives light of its own, by kind (vGlow): its engines, a fitting's lamps, its windows; and glass

const VERTEX = `
attribute float slot, lit; attribute vec3 edge;${MOVES}
attribute vec4 act, way; attribute vec3 hinge; // what it does as its fitting works: whose, when it is there, how it moves, how late (of 100)
attribute vec4 near, near2; // the places it could burn at, nearest first, -1 for none
#ifdef WORN
${WORN_VERTEX}
#endif
uniform vec4 uDial[${DIALS}]; // a fitting: open 0 to 1, how hot its lamps, the share of its rounds spent, 1 once it is gone
uniform vec4 uWound[${SITES}]; uniform float uUnit;
uniform vec3 uPaint[${SLOTS.length}]; uniform vec4 uFinish[${SLOTS.length}]; uniform float uGlow[${SLOTS.length}];
varying vec3 vPaint, vEdge, vAt; varying vec4 vFinish, vWound[${HEARD}]; varying float vLit, vGlow, vHeat; // vWound: the same at its triangle's three corners
void main() {
  int k = int(slot + 0.5);
  vPaint = uPaint[k]; vFinish = uFinish[k]; vGlow = uGlow[k]; vEdge = edge * uUnit; vLit = lit; vAt = position * uUnit; vHeat = 1.0;
#ifdef WORN
  ${WORN_PASS}
#endif
  for (int i = 0; i < ${HEARD}; i++) vWound[i] = vec4(0.0);
  for (int i = 0, n = 0; i < ${NEAR} && n < ${HEARD}; i++) { int s = int(i < 4 ? near[i] : near2[i - 4]); if (s >= 0 && uWound[s].w > 0.0) vWound[n++] = uWound[s]; }
  vec3 movedAt = position, movedNormal = normal;
  if (act.x > -0.5) {
    vec4 dial = uDial[int(act.x + 0.5)];
    float late = act.w * 0.01, open = smoothstep(0.0, 1.0, dial.x * ${SWIFT} - late * ${(SWIFT - 1).toFixed(1)});
    vHeat = clamp(dial.y * ${SWIFT} - late * ${(SWIFT - 1).toFixed(1)}, 0.0, 1.0);
    if (act.z > ${HOW.turn}.5) movedAt += way.xyz * open;
    else if (act.z > 0.5) {
      float a = way.w * open, c = cos(a), s = sin(a);
      movedAt -= hinge;
      movedAt = movedAt * c + cross(way.xyz, movedAt) * s + way.xyz * dot(way.xyz, movedAt) * (1.0 - c) + hinge;
      movedNormal = normal * c + cross(way.xyz, normal) * s + way.xyz * dot(way.xyz, normal) * (1.0 - c);
    }
    bool standing = act.y < 0.5 || (act.y < ${WHEN.whole}.5) == (dial.w < 0.5);
    if (!standing || (act.z > ${HOW.slide}.5 && late < dial.z)) movedAt = vec3(0.0);
  }
  if (part > -0.5) carry(movedAt, movedNormal);`;
/** Each wound its triangle shows, by a number the compiler knows: a loop over them cost 3 to 4 ms of a close view, on a sound ship too. */
const PAST = Array.from({ length: HEARD }, (_, i) => `if (vWound[${i}].w > 0.5) reach = min(reach, (distance(vAt, vWound[${i}].xyz) - vWound[${i}].w) * uGrain);`).join(' ');
const FRAGMENT = `
uniform float uFill, uFire, uWindow, uLamp, uTime, uGrain; uniform vec3 uRim, uBrace, uEmber;
varying vec3 vPaint, vEdge, vAt; varying vec4 vFinish, vWound[${HEARD}]; varying float vLit, vGlow, vHeat;
${WEAR_GLSL}
#ifdef WORN
${WORN_FRAGMENT}
#endif
void main() {`;

/** Polished steel (a design's `look.steel`), in place of its glass: `vSteel` is how far along the ship it is and how far up its face… */
const STEEL_HEAD = `
varying vec2 vSteel;`;
/** …and it shows a horizon that rides up and down it as you move, pale over a dark line, seams between its sheets, a few stars, the sun, and the light of the lance beside it as that charges (`vHeat`). */
const STEEL = `
      if (vGlow < -0.5) {
        vec3 back = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
        float lies = vSteel.y - 0.46 + 0.22 * clamp(back.y, -0.6, 0.6) + 0.07 * (noise3(vec3(vSteel.x * 0.45, back.xz * 2.0)) - 0.5);
        float shine = mix(mix(0.045, 0.22, smoothstep(0.02, 0.42, -lies)), mix(0.35, 0.19, smoothstep(0.0, 0.5, lies)), smoothstep(-0.02, 0.02, lies));
        shine += 0.07 * exp(-576.0 * (lies - 0.03) * (lies - 0.03)) + 0.07 * (noise3(back * 3.0 + vec3(vSteel.x * 0.2, 0.0, 0.0)) - 0.5);
        shine *= 1.0 - 0.45 * (1.0 - smoothstep(0.012, 0.03, abs(fract(vSteel.x / 1.7) - 0.5) * 1.7));
        vec3 steel = shine * vec3(0.95, 1.0, 1.06) + 0.3 * smoothstep(0.93, 0.97, noise3(back * 140.0));
        #if NUM_DIR_LIGHTS > 0
        vec3 sun = directionalLights[0].direction;
        steel += vec3(1.0, 0.93, 0.82) * pow(max(dot(reflect(-normalize(vViewPosition), normal), sun), 0.0), 30.0) * 0.14 + 0.05 * max(dot(normal, sun), 0.0);
        #endif
        steel += vHeat * vHeat * vec3(0.3, 0.45, 0.65) * (0.08 + 0.5 * exp(-0.028 * max(0.0, length(vAt.xy) - 10.0))) * (0.55 + 0.45 * facing);
        outgoingLight = mix(min(steel, vec3(0.62)) * (1.0 - 0.85 * burnt), outgoingLight, bare) + uEmber * ember;
      }
      #include <opaque_fragment>`;

const NO_BANDS = 1e3; // past any hull's ends
/** A veil (`uVeil`): how far aft it has come (world units from the ship's middle), how much of what is under it is put out, how near you are. It takes the hull a panel at a time, a pale seam running with its edge. Two bands of its light, veiled or not, `uMeet` ahead of its middle and astern… */
const VEIL_HEAD = `
uniform vec3 uVeil;
uniform float uMeet;
float underVeil(vec3 at, out float seam) {
  vec3 cell = floor(at / vec3(5.0, 4.0, 7.0));
  float d = uVeil.x - (cell.z + 0.5) * 7.0 - hash3(cell + 3.0) * 15.0;
  seam = exp(-abs(d - 1.0) * 0.3);
  return smoothstep(0.0, 4.0, d);
}`;
/** …and under it only the edges show, a little of the star sliding over them, and more of it the nearer you are. */
const VEIL = `
      float seam, veil = underVeil(vAt, seam), rim = pow(max(0.0, 1.0 - facing), 3.0), glint = smoothstep(0.72, 0.8, noise3(vAt * vec3(0.06, 0.06, 0.02) + vec3(0.0, 0.0, uTime * 0.5)));
      vec3 shade = vec3(0.50, 0.58, 0.72) * (rim * (0.26 + 0.5 * uVeil.z) + 0.035 * glint + 0.03 * uVeil.z) + vec3(0.15, 0.168, 0.255) * seam;
      float thin = clamp(0.05 + 0.42 * rim + 0.25 * uVeil.z, 0.0, 0.6) * (1.0 - uVeil.y);
      outgoingLight = mix(outgoingLight + vec3(0.11, 0.123, 0.187) * seam, shade / max(thin, 0.05), veil);
      float band = abs(abs(vAt.z) - uMeet);
      outgoingLight += vec3(0.55, 0.78, 1.25) * (exp(-band * 0.9) + 0.22 * exp(-band * 0.2)) * (0.6 + 0.4 * step(0.5, hash3(floor(vAt / vec3(2.5, 2.0, 3.0)))));
      diffuseColor.a = mix(1.0, thin, veil);
      #include <opaque_fragment>`;

function patch(shader) {
  Object.assign(shader.uniforms, this.userData.u);
  shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = movedNormal;')
    .replace('#include <begin_vertex>', 'vec3 transformed = movedAt;');
  shader.fragmentShader = shader.fragmentShader.replace('void main() {', FRAGMENT)
    .replace('#include <map_fragment>', `
      float worn = 0.0, burnt = 0.0, bare = 0.0, ember = 0.0, reach = 1e3; // how far past the nearest of its wounds it is, in a great warship's grain
      vec3 spot = vAt * uGrain;
      ${PAST}
      vec3 panel = texture2D(map, vMapUv).rgb, paint = vPaint * mix(vec3(1.0), panel, vFinish.z);
      #ifdef WORN
      vec3 wear = wearSample(vAt); // taken here, where every pixel takes it
      #endif
      if (reach > -${DEEP}.0) { // where any plate is left; a noise costs, so none is worked out where nothing would show it
        #ifdef WORN
        if (vGlow < 0.5 && vGlow > -0.5) paint = hardUse(paint, vPaint, vAt, vEdge, panel.g, wear, vFinish.w); // worn.js
        #else
        paint *= 1.0 - 0.14 * smoothstep(0.35, 0.8, noise3(vAt * vec3(0.05, 0.05, 0.012))) * vFinish.w; // long streaks of wear, run aft
        float side = min(vEdge.x, min(vEdge.y, vEdge.z));
        if (side < 0.42) { // rubbed along its edges
          float rub = noise3(vAt * 0.5) * 0.6 + noise3(vAt * 1.7) * 0.4;
          worn = vFinish.w * (1.0 - smoothstep(0.03, 0.08 + 0.34 * smoothstep(0.45, 0.78, rub), side));
          paint = mix(paint, mix(vPaint * 1.6 + 0.05, vPaint * 0.5 + 0.02, smoothstep(0.35, 0.6, dot(vPaint, vec3(0.3, 0.6, 0.1)))), worn * 0.75);
        }
        #endif
        if (reach < ${SPREAD}.0) reach += noise3(spot * 0.16) * 9.6 - 4.8; // a ragged edge, and finer where that could show
        if (reach < 15.2 && reach > -8.7) reach += noise3(spot * 0.55) * 6.4 - 3.2;
      }
      // Its wounds: soot spreads from where it was hurt, then the plate is gone and the frame shows, embers at the edge.
      if (reach < 12.0) {
        burnt = 1.0 - smoothstep(-2.0, 12.0, reach);
        bare = 1.0 - smoothstep(-5.0, -4.0, reach);
        paint = mix(paint, vec3(0.02, 0.018, 0.017), 0.88 * burnt);
        vec3 rib = abs(fract(spot * vec3(0.27, 0.27, 0.19)) - 0.5);
        float frame = smoothstep(0.38, 0.41, max(rib.y, rib.z)), edge = 1.0 - smoothstep(0.0, 1.1, abs(reach + 4.4));
        paint = mix(paint, mix(vec3(0.008), vec3(0.13, 0.12, 0.115), frame), bare);
        if (edge > 0.0) ember = edge * smoothstep(0.42, 0.7, noise3(spot * 0.4));
        if (bare * (1.0 - frame) > 0.0) ember += 0.16 * bare * (1.0 - frame) * smoothstep(0.55, 0.8, noise3(spot * 0.12 + vec3(0.0, 0.0, uTime * 0.3)));
      }
      diffuseColor.rgb = vGlow > 0.5 ? vec3(0.0) : paint;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vFinish.x, 0.95, burnt);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vFinish.y, 0.6, worn * (1.0 - burnt));')
    .replace('#include <emissivemap_fragment>', `
      float facing = saturate(dot(normal, normalize(vViewPosition)));
      if (vGlow > 0.5) {
        if (bare < 0.5) totalEmissiveRadiance += vGlow > 2.5 ? vPaint * uWindow : vGlow > 1.5 ? vPaint * uLamp * vHeat + 0.012 : mix(vPaint, vec3(1.0), 0.5 * vLit * vLit) * (0.04 + 0.96 * vLit * vLit) * uFire; // its lights are out where it is broken
      } else {
        totalEmissiveRadiance += uEmber * ember * (0.75 + 0.25 * sin(uTime * 3.0 + vAt.x * 0.2));
        if (vGlow < -0.5) { // glass shows the sky it faces: a pale band over a dark one
          vec3 back = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
          totalEmissiveRadiance += mix(vec3(0.008, 0.012, 0.018), vec3(0.05, 0.075, 0.095), smoothstep(-0.1, 0.75, back.y)) * (0.4 + 0.8 * pow(max(0.0, 1.0 - facing), 2.0));
        } else totalEmissiveRadiance += paint * uFill * mix(vLit, 1.0, 0.25) * (0.4 + 0.6 * facing) + uRim * pow(max(0.0, 1.0 - facing), 2.5) * (1.0 - burnt);
        if (uBrace.g > 0.0) totalEmissiveRadiance += uBrace * (0.02 + 1.0 - smoothstep(0.1, 0.6, texture2D(map, vMapUv, -2.0).g)) * vFinish.z * (1.0 - bare); // as any boss's hull braces (ships.js rimPatch), its joints more than its wide plates
      }`)
    .replace('#include <aomap_fragment>', 'if (vGlow < 0.5) { reflectedLight.indirectDiffuse *= vLit; reflectedLight.directDiffuse *= 0.3 + 0.7 * vLit; reflectedLight.directSpecular *= vLit; reflectedLight.indirectSpecular *= vLit; }');
  if (this.userData.steel) {
    shader.vertexShader = shader.vertexShader.replace('void main() {', `${STEEL_HEAD}\nvoid main() {\n  vSteel = uv;`);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${STEEL_HEAD}\nvoid main() {`).replace('#include <opaque_fragment>', STEEL);
  }
  if (this.userData.veiled) shader.fragmentShader = shader.fragmentShader.replace('void main() {', `${VEIL_HEAD}\nvoid main() {`).replace('#include <opaque_fragment>', VEIL);
}

function materialOf(u, { steel = false }, veiled = false) {
  const m = new THREE.MeshStandardMaterial({ map: panelMap(), transparent: veiled });
  m.userData = { u, steel, veiled };
  if (u.uSoot) m.defines.WORN = '';
  m.onBeforeCompile = patch;
  m.customProgramCacheKey = () => `warship${steel ? ' steel' : ''}${veiled ? ' veiled' : ''}`;
  return m;
}
/** A flat material of `look` (a basic material's) for a hull whose own is of `u`, its parts where they stand. */
export function flatOf(u, look) {
  const m = new THREE.MeshBasicMaterial(look);
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX).replace('#include <begin_vertex>', 'vec3 transformed = movedAt;');
  };
  m.customProgramCacheKey = () => 'warship flat';
  return m;
}
/** Its depth alone, drawn before it, so a hull you see through shows its outside and not its inside. */
const depthOf = (u) => flatOf(u, { colorWrite: false, transparent: true });

const color = (hex) => new THREE.Color(hex);
const TONGUES = [[0, 0, 1], [0.3, -0.3, 0.7], [-0.35, 0.25, 0.5]]; // a wound's flames: each its place along the plate and across it, as a share of the wound, and how long

/**
 * A warship of `design` as an `object` to place in the world, `paints` over its own (its holder's stripe and engines).
 * `fittings` holds each fitting's state by name: `open` (0 to 1), `heat` (0 to 1: its lamps light in turn as it rises, one
 * with no delay at its full by about half), `spent` (the share of its rounds gone), a gun's `yaw`, `pitch` and `kick` (0 to
 * 1); set them and `pose()`. `hurt(name)`: that fitting is lost, or that scar of the hull opens, for good: its wreck stands
 * there and the plate round it burns. One whose hull `flies` is stood by `fly(want, dt)`, how it is flying eased toward
 * `want` (motion.js); one with a `veil` is drawn under it as `veil(aft, out, near)` says, with none once `aft` is null. `update(dt)` each frame, once `object` stands where it is drawn; `fires` is what of
 * it burns, as wreckfire.js reads it. A `piece` of it is for the caller to place in the world: its own `object`, about
 * `at`, a point of the ship. `throwOff(name)` hurts that fitting and gives what stood there; `breakUp()` takes a ship out of
 * the picture for the pieces its design falls into, in their order (warshipshape.js pieceAt), each keeping its wounds and its fires, but for one it has `shed` and fought on without.
 */
export function createWarship(design, { paints = {} } = {}) {
  const shape = get({ warship: design }, true), { look, unit } = design, moves = createMoves(shape.parts), all = { ...look.paints, ...paints };
  const sites = [...design.fittings, ...design.scars], fours = (n) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0));
  use(shape);
  const plain = design.far ? get({ warship: design.far }, true) : null; // the same, drawn cheap: its parts and pieces are the near one's
  if (plain) use(plain);
  const u = {
    ...moves.uniforms, uDial: { value: fours(DIALS) }, uWound: { value: fours(SITES) }, uUnit: { value: unit }, // a wound's place and reach, 0 for none
    uPaint: { value: SLOTS.map((s) => color(all[s] ?? all.body)) }, uFinish: { value: SLOTS.map((s) => { const [rough, metal, lines = 0, edges = 0] = FINISH[s] ?? [1]; return new THREE.Vector4(rough, metal, lines * (look.lines ?? 1), edges * (look.edges ?? 1)); }) }, uGlow: { value: SLOTS.map((s) => LIT[s] ?? 0) },
    uFill: { value: look.fill }, uFire: { value: 1.1 }, uWindow: { value: look.window }, uLamp: { value: look.lamp }, uRim: { value: color(RIM) }, uEmber: { value: new THREE.Vector3(...(look.ember ?? EMBER)) }, uBrace: { value: new THREE.Color(0, 0, 0) }, uTime: { value: 0 }, uGrain: { value: look.grain ?? 1 },
    ...(shape.soot && wearUniforms(shape.soot, look.worn)),
  };
  const object = new THREE.Group(), hull = new THREE.Mesh(shape.geometry, materialOf(u, look));
  const flame = flameMesh(shape.flames, paints.fire ?? look.flame.color, look.flame.radius / unit, look.flame.long / unit, moves);
  flame.userData.set(look.flame.burn);
  object.name = design.id;
  object.scale.setScalar(unit);
  object.add(hull);
  if (design.engined !== false) object.add(flame);
  const veiled = design.veil ? [new THREE.Mesh(shape.geometry, depthOf(u)), new THREE.Mesh(shape.geometry, materialOf(Object.assign(u, { uVeil: { value: new THREE.Vector3() }, uMeet: { value: NO_BANDS } }), look, true))] : [];
  veiled.forEach((m, i) => { m.visible = false; m.renderOrder = 0.5 + 0.5 * i; });
  if (veiled.length) { object.add(...veiled); flame.renderOrder = 2; } // after them, for its light to lie over what is seen through

  const fittings = Object.fromEntries(design.fittings.map((f) => [f.name, { open: 0, heat: f.heat ?? 0, spent: 0, gone: false, yaw: f.yaw ?? 0, pitch: 0, kick: 0 }]));
  const state = { ...restState(), ...design.rest, fittings }, dials = design.fittings.map((f) => fittings[f.name]);
  const pose = () => {
    for (let i = 0; i < dials.length; i++) { const f = dials[i]; u.uDial.value[i].set(f.open, f.heat, f.spent, f.gone ? 1 : 0); }
    moves.set(state);
  };
  pose();

  const big = FIRE / Math.sqrt(look.grain ?? 1), fires = [], stand = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(big, big, big) }, wind = new THREE.Vector3();
  /** The fire of `wound`, standing up from now. */
  let pieces = null, shed = null; // once it has broken up; the lot of its pieces it has lost and fights on without: `{ n, piece }`, `piece` null once that is gone
  function burn({ at, out, r, long, smoke }, seed) {
    const foot = new THREE.Vector3(...at).divideScalar(big), way = new THREE.Vector3(...out), across = new THREE.Vector3(...(Math.abs(out[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])).cross(way).normalize(), along = new THREE.Vector3().crossVectors(way, across);
    fires.push({
      mesh: pieces?.find((p) => p.n === pieceAt(design, at))?.stand ?? stand, wind, age: 0, at,
      tongues: TONGUES.map(([a, b, share], i) => ({ at: foot.clone().addScaledVector(along, (a * r) / big).addScaledVector(across, (b * r) / big), out: way, long: (share * long) / big, seed: (seed + i * 0.37) % 1 })),
      trails: smoke ? [{ at: foot, long: smoke / big, seed: (seed * 0.61 + 0.2) % 1 }] : [],
    });
  }

  /** `geometry` in `material` as a piece about `at`. */
  function pieceOn(geometry, material, at) {
    const piece = new THREE.Group(), mesh = new THREE.Mesh(geometry, material);
    piece.name = `${design.id} piece`;
    piece.scale.setScalar(unit);
    piece.add(mesh);
    mesh.position.copy(at).divideScalar(-unit);
    return { object: piece, at };
  }

  /** Piece `n` of it (or lot `n` of those it can lose), its shape `geometry`. */
  function pieceOfIt(geometry, n) {
    const { center, radius } = geometry.boundingSphere;
    return { ...pieceOn(geometry, hull.material, center.clone().multiplyScalar(unit)), n, radius: radius * unit, stand: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: stand.scale } };
  }
  /** Whether piece `n` is among those it has lost. */
  const gone = (n) => shed !== null && design.sheds[shed.n].includes(n);
  /** What burns on piece `p` stands where that does. */
  const rides = (p) => { // (where the whole ship would stand, for this piece to be where it is)
    p.stand.quaternion.copy(p.object.quaternion);
    p.stand.position.copy(p.at).applyQuaternion(p.object.quaternion).negate().add(p.object.position);
  };

  return {
    design, object, hull, flame, fittings, pose, fires,
    brace: u.uBrace.value, // the light in its seams as its hull braces
    /** How it flies, for its hull to move by, over `dt`; and that as it stands, eased. */
    fly(want, dt) { easeState(state, want, dt, calm()); },
    flying: state,
    /** Point `p` of what is drawn on its moving part `name` (world units, in its own frame), where that part has it, into `out`. */
    stood: (p, name, out) => moves.carry(out.fromArray(p).divideScalar(unit), shape.parts.findIndex((q) => q.name === name)).multiplyScalar(unit),
    /** Its veil: come this far `aft` (world units from its middle; null: lifted), `out` how much of the last of it is put out (0 to 1: nothing at all is drawn), `near` how much more shows, for you are close; `meet`: two bands of its light so far from its middle, with no veil too (null: none). */
    veil(aft, out = 0, near = 0, meet = null) {
      const on = aft !== null || meet !== null;
      hull.visible = !on;
      for (const m of veiled) m.visible = on && out < 1;
      if (!on) return;
      u.uVeil.value.set(aft ?? -NO_BANDS, out, near);
      u.uMeet.value = meet ?? NO_BANDS;
    },
    throwOff(name) {
      const i = design.fittings.findIndex((f) => f.name === name), whole = u.uDial.value.map((d) => d.clone());
      const { rides } = design.fittings[i], geometry = thrownOf(shape, name, i, rides);
      // One thrown off with its moving part keeps that part as it stood: on the hull it is hidden.
      const stood = rides && Object.fromEntries(['uAt', 'uTurn', 'uSlide', 'uSize'].map((key) => [key, { value: u[key].value.map((v) => v.clone()) }]));
      if (rides) shape.parts.forEach((p, k) => { stood.uAt.value[k].w = p.on; });
      this.hurt(name);
      whole[i].w = whole[i].y = 0; // there, its lamps out
      const material = materialOf({ ...u, ...stood, uDial: { value: whole }, uWound: { value: fours(SITES) } }, look);
      return { ...pieceOn(geometry, material, new THREE.Vector3(...design.fittings[i].at)), dispose() { this.object.removeFromParent(); material.dispose(); } };
    },
    breakUp() {
      const names = design.fittings.map((f) => f.name);
      for (const m of [hull, flame, ...veiled]) m.visible = false;
      u.uFire.value = 0.03;
      pieces = shape.broken.map((_, n) => n).filter((n) => !gone(n)).map((n) => pieceOfIt(shape.broken[n], n));
      for (const f of fires) f.mesh = pieces.find((p) => p.n === pieceAt(design, f.at))?.stand ?? f.mesh;
      names.filter((_, i) => design.fittings[i].kind === 'break').forEach(this.hurt);
      return pieces;
    },
    /** It loses lot `n` of its pieces (its design's `sheds`) and fights on: they as one, with their fires, for the caller to place; `gone()`: it is no more. */
    shed(n) {
      hull.geometry = shape.lots[n].rest;
      const piece = pieceOfIt(shape.lots[n].lost, n);
      shed = { n, piece };
      for (const f of fires) if (gone(pieceAt(design, f.at))) f.mesh = piece.stand;
      return { ...piece, gone() {
        piece.object.removeFromParent();
        for (let i = fires.length - 1; i >= 0; i--) if (fires[i].mesh === piece.stand) fires.splice(i, 1);
        shed.piece = null;
      } };
    },
    hurt(name) {
      const i = sites.findIndex((s) => s.name === name), wound = sites[i]?.wound;
      if (!wound) throw new Error(`the ${design.name} has no ${name} to lose`);
      if (u.uWound.value[i].w > 0 || (sites[i].kind !== 'break' && gone(pieceAt(design, wound.at)))) return;
      u.uWound.value[i].set(...wound.at, wound.r);
      if (sites[i].rides) moves.hide(sites[i].rides);
      if (fittings[name]) { fittings[name].gone = true; pose(); }
      burn(wound, i * 0.23);
    },
    /** That fitting, lost once, stands whole again, or that scar is closed. */
    mend(name) {
      const i = sites.findIndex((s) => s.name === name), wound = sites[i]?.wound;
      u.uWound.value[i].w = 0;
      if (sites[i].rides) moves.hide(sites[i].rides, false);
      if (fittings[name]) { fittings[name].gone = false; pose(); }
      for (let n = fires.length - 1; n >= 0; n--) if (fires[n].at === wound.at) fires.splice(n, 1);
    },
    update(dt) {
      u.uTime.value = (u.uTime.value + dt) % 1000;
      for (const f of fires) f.age += dt;
      pieces?.forEach(rides);
      if (shed?.piece) rides(shed.piece);
      if (pieces) return; // its fires blow on as they did
      object.getWorldPosition(stand.position);
      object.getWorldQuaternion(stand.quaternion);
      wind.set(0, 0.33, 0.94).normalize().applyQuaternion(stand.quaternion);
    },
    /** Drawn whole (`near`), or cheap, for far off: a design with a `far` of its own. */
    near(on) { hull.geometry = on || !plain ? shape.geometry : plain.geometry; },
    /** What is its own; its shape is shared, and kept. */
    dispose() {
      use(shape, -1);
      if (plain) use(plain, -1);
      object.removeFromParent();
      for (const p of [...(pieces ?? []), ...(shed?.piece ? [shed.piece] : [])]) p.object.removeFromParent();
      for (const m of [hull, flame, ...veiled]) m.material.dispose();
    },
  };
}
