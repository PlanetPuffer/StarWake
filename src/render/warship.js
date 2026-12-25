// The warships that fly as bosses, in the picture (docs/superpowers/specs/2026-12-24-arsenal-boss-design.md; their
// designs gen/warships/). A warship is one mesh in one material and one more for its flames, whatever it is fitted with:
// the vertex shader swings its doors, aims its guns, spends its missiles and puts its wrecks in their place, and the
// fragment shader burns its plate away where it is hurt. Only there: every triangle knows which few of the ship's wounds
// could ever reach it, so a sound ship, and the sound part of a hurt one, pays nothing for them. Lengths in the shader
// are the world's, so a warship's wear, burns and panels are of one size whatever its kit's unit is.
import * as THREE from 'three';
import { SLOTS, createKit } from '../gen/shipkit/kit.js';
import { createMoves, restState } from '../gen/shipkit/motion.js';
import { HOW, WHEN, createRig } from '../gen/warships/fittings.js';
import { flameMesh, flamesOf } from './kitflames.js';
import { WEAR_GLSL } from './glsl.js';
import { MOVES } from './kitmoves.js';
import { panelMap } from './kitship.js';

export const DIALS = 32; // the most fittings a warship has: the biggest Dreadnought's guns, slabs, racks, cheeks and core are 30
export const SITES = 40; // the most places it can burn: those, and its hull's own scars
const NEAR = 8;          // the most of them that may lie in reach of a triangle
const HEARD = 4;         // and of those that burn, how many it shows: the nearest
const FACE = 6;          // a triangle is cut up till each point of it shows the wound nearest it, but none shorter than this (units)
const SPREAD = 20;       // a wound's soot reaches this far past it (units)
const DEEP = 14;         // this far inside a wound none of the plate is left, however ragged its edge
const SWIFT = 1.9;       // a fitting's pieces each take 1 / SWIFT of its opening, and its lamps of its heating, those with a delay later
const FIRE = 2;          // its fire is drawn this much bigger than a fallen gunboat's (wreckfire.js)
const RIM = 0x12161c;    // the light along its edge

/** Each paint's roughness and metalness, how strongly the panel lines show on it, and how easily its edges wear. */
const FINISH = { body: [0.62, 0.1, 1, 1], accent: [0.6, 0.1, 1, 1], patch: [0.66, 0.12, 1, 1], dark: [0.55, 0.45, 0.7, 0.7], metal: [0.42, 0.6, 0.5, 0.4], glass: [0.12, 0.2, 0, 0], soot: [0.9, 0, 0, 0], flesh: [0.55, 0.05, 0.3, 0.6] };
const LIT = { fire: 1, lamp: 2, vein: 3, glass: -1 }; // what gives light of its own, by kind (vGlow): its engines, a fitting's lamps, its windows; and glass

const VERTEX = `
attribute float slot, lit; attribute vec3 edge;${MOVES}
attribute vec4 act, way; attribute vec3 hinge; // what it does as its fitting works: whose, when it is there, how it moves, how late (of 100)
attribute vec4 near, near2; // the places it could burn at, nearest first, -1 for none
uniform vec4 uDial[${DIALS}]; // a fitting: open 0 to 1, how hot its lamps, the share of its rounds spent, 1 once it is gone
uniform vec4 uWound[${SITES}]; uniform float uUnit;
uniform vec3 uPaint[${SLOTS.length}]; uniform vec4 uFinish[${SLOTS.length}]; uniform float uGlow[${SLOTS.length}];
varying vec3 vPaint, vEdge, vAt; varying vec4 vFinish, vWound[${HEARD}]; varying float vLit, vGlow, vHeat; // vWound: the same at its triangle's three corners
void main() {
  int k = int(slot + 0.5);
  vPaint = uPaint[k]; vFinish = uFinish[k]; vGlow = uGlow[k]; vEdge = edge * uUnit; vLit = lit; vAt = position * uUnit; vHeat = 1.0;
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
const PAST = Array.from({ length: HEARD }, (_, i) => `if (vWound[${i}].w > 0.5) reach = min(reach, distance(vAt, vWound[${i}].xyz) - vWound[${i}].w);`).join(' ');
const FRAGMENT = `
uniform float uFill, uFire, uWindow, uLamp, uTime; uniform vec3 uRim, uBrace;
varying vec3 vPaint, vEdge, vAt; varying vec4 vFinish, vWound[${HEARD}]; varying float vLit, vGlow, vHeat;
${WEAR_GLSL}
void main() {`;

function patch(shader) {
  Object.assign(shader.uniforms, this.userData.u);
  shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX)
    .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = movedNormal;')
    .replace('#include <begin_vertex>', 'vec3 transformed = movedAt;');
  shader.fragmentShader = shader.fragmentShader.replace('void main() {', FRAGMENT)
    .replace('#include <map_fragment>', `
      float worn = 0.0, burnt = 0.0, bare = 0.0, ember = 0.0, reach = 1e3; // how far past the nearest of its wounds it is
      ${PAST}
      vec3 paint = vPaint * mix(vec3(1.0), texture2D(map, vMapUv).rgb, vFinish.z);
      if (reach > -${DEEP}.0) { // where any plate is left; a noise costs, so none is worked out where nothing would show it
        paint *= 1.0 - 0.14 * smoothstep(0.35, 0.8, noise3(vAt * vec3(0.05, 0.05, 0.012))) * vFinish.w; // long streaks of wear, run aft
        float side = min(vEdge.x, min(vEdge.y, vEdge.z));
        if (side < 0.42) { // rubbed along its edges
          float rub = noise3(vAt * 0.5) * 0.6 + noise3(vAt * 1.7) * 0.4;
          worn = vFinish.w * (1.0 - smoothstep(0.03, 0.08 + 0.34 * smoothstep(0.45, 0.78, rub), side));
          paint = mix(paint, mix(vPaint * 1.6 + 0.05, vPaint * 0.5 + 0.02, smoothstep(0.35, 0.6, dot(vPaint, vec3(0.3, 0.6, 0.1)))), worn * 0.75);
        }
        if (reach < ${SPREAD}.0) reach += noise3(vAt * 0.16) * 9.6 - 4.8; // a ragged edge, and finer where that could show
        if (reach < 15.2 && reach > -8.7) reach += noise3(vAt * 0.55) * 6.4 - 3.2;
      }
      // Its wounds: soot spreads from where it was hurt, then the plate is gone and the frame shows, embers at the edge.
      if (reach < 12.0) {
        burnt = 1.0 - smoothstep(-2.0, 12.0, reach);
        bare = 1.0 - smoothstep(-5.0, -4.0, reach);
        paint = mix(paint, vec3(0.02, 0.018, 0.017), 0.88 * burnt);
        vec3 rib = abs(fract(vAt * vec3(0.27, 0.27, 0.19)) - 0.5);
        float frame = smoothstep(0.38, 0.41, max(rib.y, rib.z)), edge = 1.0 - smoothstep(0.0, 1.1, abs(reach + 4.4));
        paint = mix(paint, mix(vec3(0.008), vec3(0.13, 0.12, 0.115), frame), bare);
        if (edge > 0.0) ember = edge * smoothstep(0.42, 0.7, noise3(vAt * 0.4));
        if (bare * (1.0 - frame) > 0.0) ember += 0.16 * bare * (1.0 - frame) * smoothstep(0.55, 0.8, noise3(vAt * 0.12 + vec3(0.0, 0.0, uTime * 0.3)));
      }
      diffuseColor.rgb = vGlow > 0.5 ? vec3(0.0) : paint;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vFinish.x, 0.95, burnt);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(vFinish.y, 0.6, worn * (1.0 - burnt));')
    .replace('#include <emissivemap_fragment>', `
      float facing = saturate(dot(normal, normalize(vViewPosition)));
      if (vGlow > 0.5) {
        if (bare < 0.5) totalEmissiveRadiance += vGlow > 2.5 ? vPaint * uWindow : vGlow > 1.5 ? vPaint * uLamp * vHeat + 0.012 : mix(vPaint, vec3(1.0), 0.5 * vLit * vLit) * (0.04 + 0.96 * vLit * vLit) * uFire; // its lights are out where it is broken
      } else {
        totalEmissiveRadiance += vec3(1.5, 0.42, 0.06) * ember * (0.75 + 0.25 * sin(uTime * 3.0 + vAt.x * 0.2));
        if (vGlow < -0.5) { // glass shows the sky it faces: a pale band over a dark one
          vec3 back = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
          totalEmissiveRadiance += mix(vec3(0.008, 0.012, 0.018), vec3(0.05, 0.075, 0.095), smoothstep(-0.1, 0.75, back.y)) * (0.4 + 0.8 * pow(max(0.0, 1.0 - facing), 2.0));
        } else totalEmissiveRadiance += paint * uFill * mix(vLit, 1.0, 0.25) * (0.4 + 0.6 * facing) + uRim * pow(max(0.0, 1.0 - facing), 2.5) * (1.0 - burnt);
        if (uBrace.g > 0.0) totalEmissiveRadiance += uBrace * (0.02 + 1.0 - smoothstep(0.1, 0.6, texture2D(map, vMapUv, -2.0).g)) * vFinish.z * (1.0 - bare); // as any boss's hull braces (ships.js rimPatch), its joints more than its wide plates
      }`)
    .replace('#include <aomap_fragment>', 'if (vGlow < 0.5) { reflectedLight.indirectDiffuse *= vLit; reflectedLight.directDiffuse *= 0.3 + 0.7 * vLit; reflectedLight.directSpecular *= vLit; reflectedLight.indirectSpecular *= vLit; }');
}

function materialOf(u) {
  const m = new THREE.MeshStandardMaterial({ map: panelMap() });
  m.userData.u = u;
  m.onBeforeCompile = patch;
  m.customProgramCacheKey = () => 'warship';
  return m;
}

const SLICE = 2500; // the triangles a slice of a shape's making gets through: a few milliseconds
/** What generator `steps` comes to, run to its end. */
const runOut = (steps) => { for (;;) { const { done, value } = steps.next(); if (done) return value; } };

/** What the pieces of `geometry` do (`acts`, by the number each triangle carries), read into attributes for the shader. */
function bakeActs(geometry, acts) {
  const round = geometry.attributes.round.array, n = round.length, act = new Int8Array(4 * n), way = new Float32Array(4 * n), hinge = new Float32Array(3 * n);
  const does = acts.map((a) => (a ? [a.dial, a.when, a.how, Math.round(100 * a.delay)] : [-1, 0, 0, 0]));
  for (let v = 0; v < n; v++) {
    const a = acts[round[v]];
    act.set(does[round[v]], 4 * v);
    if (a) { way.set(a.way, 4 * v); hinge.set(a.hinge, 3 * v); }
  }
  geometry.deleteAttribute('round');
  geometry.setAttribute('act', new THREE.BufferAttribute(act, 4));
  geometry.setAttribute('way', new THREE.BufferAttribute(way, 4));
  geometry.setAttribute('hinge', new THREE.BufferAttribute(hinge, 3));
}

/**
 * Which of `sites` (wounds, or null) can reach each triangle of `geometry`, the nearest NEAR of them, as attributes of it.
 * It shows the first HEARD of them that burn: a triangle so long that a point of it could be left without the wound nearest
 * it, whichever of them burn, is cut in two, and again. None reaches a triangle that `takes(v)` says takes none.
 */
export const bakeNear = (geometry, sites, unit, takes) => runOut(nearSteps(geometry, sites, unit, takes));
function* nearSteps(geometry, sites, unit, takes = () => true) {
  const spots = sites.map((w) => w && { at: new THREE.Vector3(...w.at).divideScalar(unit), r: w.r / unit }), reach = SPREAD / unit, shortest = FACE / unit;
  const from = Object.entries(geometry.attributes), whole = geometry.attributes.position, t = new THREE.Triangle(), mid = new THREE.Vector3(), foot = new THREE.Vector3();
  /** The places that can reach triangle `t`, nearest first. */
  const inReach = () => {
    t.getMidpoint(mid);
    const wide = Math.max(mid.distanceTo(t.a), mid.distanceTo(t.b), mid.distanceTo(t.c)), found = [];
    spots.forEach((s, i) => {
      if (!s || s.at.distanceTo(mid) > s.r + reach + wide) return;
      const past = t.closestPointToPoint(s.at, foot).distanceTo(s.at) - s.r;
      if (past < reach) found.push([past, i]);
    });
    return found.sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  };
  /** Whether point `p` of a triangle in reach of `names` could go without the wound nearest it: too many named before it, all farther from `p`. */
  const missed = (p, names) => {
    const past = names.map((i) => spots[i].at.distanceTo(p) - spots[i].r);
    return past.some((d, w) => d < reach && (w >= NEAR || (w >= HEARD && past.filter((e, u) => u < w && e > d + 1 / unit).length >= HEARD)));
  };
  const sides = () => [t.a.distanceTo(t.b), t.b.distanceTo(t.c), t.c.distanceTo(t.a)];
  const halves = [0, 1, 2].map(() => new THREE.Vector3());
  const tooLong = (names) => names.length > HEARD && Math.max(...sides()) > shortest && [t.a, t.b, t.c, t.getMidpoint(mid), halves[0].lerpVectors(t.a, t.b, 0.5), halves[1].lerpVectors(t.b, t.c, 0.5), halves[2].lerpVectors(t.c, t.a, 0.5)].some((p) => missed(p, names));

  const all = []; // each triangle: its `names`, and the first of its corners in the shape as it came (`first`), or its `corners` where it was cut
  /** The triangle of `corners` (each its numbers by attribute), cut up as it needs. */
  const cut = (corners) => {
    [t.a, t.b, t.c].forEach((p, i) => p.fromArray(corners[i].position));
    const names = inReach();
    if (!tooLong(names)) { all.push({ corners, names }); return; }
    const long = sides(), i = long.indexOf(Math.max(...long)), [a, b, c] = [0, 1, 2].map((k) => corners[(i + k) % 3]);
    const half = Object.fromEntries(from.map(([name]) => [name, a[name].map((v, k) => (v + b[name][k]) / 2)]));
    cut([a, half, c]);
    cut([half, b, c]);
  };
  for (let v = 0; v < whole.count; v += 3) {
    if (v % (3 * SLICE) === 0) yield;
    if (!takes(v)) { all.push({ first: v, names: [] }); continue; }
    t.setFromAttributeAndIndices(whole, v, v + 1, v + 2);
    const names = inReach();
    if (!tooLong(names)) all.push({ first: v, names });
    else cut([v, v + 1, v + 2].map((k) => Object.fromEntries(from.map(([name, { array, itemSize }]) => [name, Array.from(array.subarray(k * itemSize, (k + 1) * itemSize))]))));
  }
  for (const [name, { array, itemSize }] of from) {
    yield;
    const out = new array.constructor(all.length * 3 * itemSize);
    all.forEach(({ first, corners }, i) => {
      if (corners) corners.forEach((c, j) => out.set(c[name], (3 * i + j) * itemSize));
      else for (let k = 3 * itemSize, to = 3 * i * itemSize, at = first * itemSize; k-- > 0;) out[to + k] = array[at + k];
    });
    geometry.setAttribute(name, new THREE.BufferAttribute(out, itemSize));
  }
  for (const [name, first] of [['near', 0], ['near2', 4]]) {
    const out = new Int8Array(all.length * 12);
    all.forEach(({ names }, i) => { for (let k = 0; k < 12; k++) out[12 * i + k] = names[first + (k % 4)] ?? -1; });
    geometry.setAttribute(name, new THREE.BufferAttribute(out, 4));
  }
}

/** The sphere that holds `geometry` however its fittings are open and its moving `parts` turned. */
function boundsOf(geometry, parts) {
  const { position, act, way, hinge, part } = geometry.attributes, p = new THREE.Vector3(), q = new THREE.Vector3();
  const center = new THREE.Box3().setFromBufferAttribute(position).getCenter(new THREE.Vector3()), hinges = parts.map((o) => new THREE.Vector3(...o.at));
  const slid = parts.map((o) => { // how far a part runs along itself, at most
    const everything = new Proxy({}, { get: () => ({ yaw: 0, pitch: 0, kick: 1 }) });
    return Math.hypot(...(o.pose({ ...restState(), fittings: everything }).slide ?? [0]));
  });
  /** How far from `to` corner `v` can be, however far open its fitting is. */
  const reach = (v, to) => {
    p.fromBufferAttribute(position, v);
    const here = p.distanceTo(to), how = act.getZ(v);
    if (how === HOW.still) return here;
    if (how !== HOW.turn) return Math.max(here, p.add(q.fromBufferAttribute(way, v)).distanceTo(to));
    q.fromBufferAttribute(hinge, v);
    return Math.max(here, q.distanceTo(to) + p.distanceTo(q));
  };
  let radius = 0;
  for (let v = 0; v < position.count; v++) {
    let on = part.getX(v);
    if (on < 0) { radius = Math.max(radius, reach(v, center)); continue; }
    let far = reach(v, hinges[on]) + slid[on]; // it may turn any way about its hinge, and that about what it rides on
    for (; parts[on].on >= 0; on = parts[on].on) far += hinges[on].distanceTo(hinges[parts[on].on]) + slid[parts[on].on];
    radius = Math.max(radius, hinges[on].distanceTo(center) + far);
  }
  return new THREE.Sphere(center, radius);
}

/** How far off a straight cut a hull breaks at [x, y] (kit units), so the break is ragged. */
const jag = (x, y) => 0.42 * Math.sin(x * 2.1 + 1.7 * Math.sin(y * 1.3)) + 0.3 * Math.sin(y * 2.9 + x * 0.8);
/** Whether triangle `v` of `geometry` is part of the hull itself: nothing that moves, or is there only by a fitting's leave. */
const ofHull = ({ act, part }, v) => part.getX(v) < 0 && (act.getX(v) < 0 || act.getY(v) === WHEN.always);

/** Cut the hull's own plates through where it will break, at each z of `cuts` (kit units), so that it comes apart there with no more to draw. */
function* cutThrough(geometry, cuts) {
  const from = Object.entries(geometry.attributes), { position } = geometry.attributes, made = [], gone = []; // the triangles there are more of, and those they took the place of
  const past = (c, z) => c.position[2] - z - jag(c.position[0], c.position[1]);
  for (let v = 0; v < position.count; v += 3) {
    if (v % (12 * SLICE) === 0) yield;
    const a = position.getZ(v), b = position.getZ(v + 1), c = position.getZ(v + 2), low = Math.min(a, b, c) - 1, high = Math.max(a, b, c) + 1;
    if (!cuts.some((z) => low < z && z < high) || !ofHull(geometry.attributes, v)) continue;
    let list = [[v, v + 1, v + 2].map((i) => Object.fromEntries(from.map(([name, { array, itemSize }]) => [name, Array.from(array.subarray(i * itemSize, (i + 1) * itemSize))])))];
    const whole = list;
    for (const z of cuts) list = list.flatMap((t) => {
      const far = t.map((c) => past(c, z)), lone = [0, 1, 2].find((i) => (far[i] > 0) !== (far[(i + 1) % 3] > 0) && (far[i] > 0) !== (far[(i + 2) % 3] > 0));
      if (lone === undefined) return [t];
      const [a, b, c] = [0, 1, 2].map((i) => t[(lone + i) % 3]);
      /** Where the edge from `a` to `q` crosses the break: the same from either side of it. */
      const cross = (q) => {
        let [lo, hi] = [0, 1];
        const at = (s) => Object.fromEntries(from.map(([name]) => [name, a[name].map((x, i) => x + (q[name][i] - x) * s)]));
        for (let i = 0; i < 16; i++) { const mid = (lo + hi) / 2; if ((past(at(mid), z) > 0) === (far[lone] > 0)) lo = mid; else hi = mid; }
        return at(lo);
      };
      const p = cross(b), q = cross(c);
      return [[a, p, q], [p, b, c], [p, c, q]];
    });
    if (list === whole || list.length === 1) continue;
    gone.push(v);
    made.push(...list);
    if (gone.length % 40 === 0) yield; // those to cut lie together
  }
  if (made.length === 0) return;
  for (const [name, { array, itemSize }] of from) {
    yield;
    const out = new array.constructor(array.length + (made.length - gone.length) * 3 * itemSize);
    let at = 0, v = 0;
    for (const next of [...gone, position.count]) { out.set(array.subarray(v * itemSize, next * itemSize), at); at += (next - v) * itemSize; v = next + 3; }
    for (const t of made) for (const c of t) { out.set(c[name], at); at += itemSize; }
    geometry.setAttribute(name, new THREE.BufferAttribute(out, itemSize));
  }
}

/** Which of the pieces `design` breaks into, from the bow, `z` of it goes to. */
const pieceAt = ({ cuts = [] }, z) => cuts.filter((c) => c < z).length;

/** Triangles picked out of `geometry`, over the same corners: `add` one by its first corner, then `done()` is their geometry. */
function pick({ attributes }) {
  const index = [], box = new THREE.Box3(), p = new THREE.Vector3();
  return {
    add(v) { for (let i = v; i < v + 3; i++) { index.push(i); box.expandByPoint(p.fromBufferAttribute(attributes.position, i)); } },
    done() {
      const g = new THREE.BufferGeometry();
      for (const [key, a] of Object.entries(attributes)) g.setAttribute(key, a);
      g.setIndex(new THREE.BufferAttribute(new Uint32Array(index), 1));
      g.boundingBox = box;
      g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      return g;
    },
  };
}

/** The geometries `geometry` breaks into at `design`'s cuts, bow first: a fitting whole to one of them. */
function* piecesOf(design, { attributes }) {
  const { act, position } = attributes, picks = Array.from({ length: design.cuts.length + 1 }, () => pick({ attributes }));
  for (let v = 0; v < position.count; v += 3) {
    const dial = act.getX(v), fitting = dial < 0 || act.getY(v) === WHEN.always ? null : design.fittings[dial];
    let z = 0; // its middle, or its fitting's
    if (fitting && fitting.kind !== 'break') z = fitting.at[2];
    else for (let i = v; i < v + 3; i++) z += ((position.getZ(i) - (fitting ? 0 : jag(position.getX(i), position.getY(i)))) / 3) * design.unit;
    picks[pieceAt(design, z)].add(v);
    if (v % (3 * SLICE) === 0) yield;
  }
  return picks.map((p) => p.done());
}

const shapes = new Map(), making = new Map(); // by design, kept: ships alike share one; and those not yet made, as far as they have come
/** The shape of `design`, made a slice at a time. */
function* shapeSteps(design) {
  const k = createKit(), rig = createRig(k, design.fittings.map((f) => f.name));
  if (design.fittings.length > DIALS || design.fittings.length + design.scars.length > SITES) throw new Error(`the ${design.name} is fitted with too much`);
  const drawing = design.draw(k, rig);
  if (drawing?.next) yield* drawing; // a design draws at once, or a section at a time
  yield;
  const geometry = yield* k.finishSteps();
  yield;
  bakeActs(geometry, rig.acts);
  yield;
  if (design.cuts) yield* cutThrough(geometry, design.cuts.map((z) => z / design.unit));
  // What turns is not where it was drawn, and what shows where a hull has broken is dark already.
  const { part, act } = geometry.attributes, plain = (v) => part.getX(v) < 0 && !(act.getX(v) >= 0 && design.fittings[act.getX(v)].kind === 'break');
  yield* nearSteps(geometry, [...design.fittings, ...design.scars].map((f) => f.wound), design.unit, plain);
  yield;
  geometry.boundingSphere = boundsOf(geometry, k.parts);
  yield;
  const broken = design.cuts ? yield* piecesOf(design, geometry) : [];
  return { geometry, flames: flamesOf(k.engines), parts: k.parts, acts: rig.acts, broken, thrown: new Map() };
}
/** Ask for `design`'s shape to be made by and by (`makeShapes`), so that no ship of it has to wait for one. */
export function wantShape(design) { if (!shapes.has(design) && !making.has(design)) making.set(design, shapeSteps(design)); }
/** Whether `design`'s shape is made. */
export const shapeMade = (design) => shapes.has(design);
/** Get on with the shapes wanted for about `budget` ms; whether any is left to make. */
export function makeShapes(budget) {
  const until = performance.now() + budget;
  for (const [design, steps] of making) do {
    const { done, value } = steps.next();
    if (!done) continue;
    shapes.set(design, value);
    making.delete(design);
    break;
  } while (performance.now() < until);
  return making.size > 0;
}
/** The shape of warship `design` (gen/warships): its `geometry`, its `flames`, what moves (`parts`), what its pieces do (`acts`), what it breaks into (`broken`), and what has been thrown off one (`thrown`, by fitting). Made now if it is not. */
export function shapeOf(design) {
  if (!shapes.has(design)) {
    shapes.set(design, runOut(making.get(design) ?? shapeSteps(design)));
    making.delete(design);
  }
  return shapes.get(design);
}

/** What stands at fitting `name` of `shape`, its `i`th, to be thrown off it. */
function thrownOf({ geometry, thrown }, name, i) {
  if (!thrown.has(name)) {
    const { act, position } = geometry.attributes, picked = pick(geometry);
    for (let v = 0; v < position.count; v += 3) if (act.getX(v) === i && act.getY(v) === WHEN.whole) picked.add(v);
    thrown.set(name, picked.done());
  }
  return thrown.get(name);
}

const color = (hex) => new THREE.Color(hex);
const TONGUES = [[0, 0, 1], [0.3, -0.3, 0.7], [-0.35, 0.25, 0.5]]; // a wound's flames: each its place along the plate and across it, as a share of the wound, and how long

/**
 * A warship of `design` as an `object` to place in the world, `paints` over its own (its holder's stripe and engines).
 * `fittings` holds each fitting's state by name: `open` (0 to 1), `heat` (0 to 1: its lamps light in turn as it rises, one
 * with no delay at its full by about half), `spent` (the share of its rounds gone), a gun's `yaw`, `pitch` and `kick` (0 to
 * 1); set them and `pose()`. `hurt(name)`: that fitting is lost, or that scar of the hull opens, for good: its wreck stands
 * there and the plate round it burns. `update(dt)` each frame, once `object` stands where it is drawn; `fires` is what of
 * it burns, as wreckfire.js reads it. A `piece` of it is for the caller to place in the world: its own `object`, about
 * `at`, a point of the ship. `throwOff(name)` hurts that fitting and gives what stood there; `breakUp()` takes a ship of a
 * design with `cuts` out of the picture for the pieces it falls into, bow first, each keeping its wounds and its fires.
 */
export function createWarship(design, { paints = {} } = {}) {
  const shape = shapeOf(design), { look, unit } = design, moves = createMoves(shape.parts), all = { ...look.paints, ...paints };
  const sites = [...design.fittings, ...design.scars], fours = (n) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0));
  const u = {
    ...moves.uniforms, uDial: { value: fours(DIALS) }, uWound: { value: fours(SITES) }, uUnit: { value: unit }, // a wound's place and reach, 0 for none
    uPaint: { value: SLOTS.map((s) => color(all[s] ?? all.body)) }, uFinish: { value: SLOTS.map((s) => new THREE.Vector4(...(FINISH[s] ?? [1, 0, 0, 0]))) }, uGlow: { value: SLOTS.map((s) => LIT[s] ?? 0) },
    uFill: { value: look.fill }, uFire: { value: 1.1 }, uWindow: { value: look.window }, uLamp: { value: look.lamp }, uRim: { value: color(RIM) }, uBrace: { value: new THREE.Color(0, 0, 0) }, uTime: { value: 0 },
  };
  const object = new THREE.Group(), hull = new THREE.Mesh(shape.geometry, materialOf(u));
  const flame = flameMesh(shape.flames, paints.fire ?? look.flame.color, look.flame.radius / unit, look.flame.long / unit, moves);
  flame.userData.set(look.flame.burn);
  object.name = design.id;
  object.scale.setScalar(unit);
  object.add(hull, flame);

  const fittings = Object.fromEntries(design.fittings.map((f) => [f.name, { open: 0, heat: 0, spent: 0, gone: false, yaw: f.yaw ?? 0, pitch: 0, kick: 0 }]));
  const state = { ...restState(), fittings }, dials = design.fittings.map((f) => fittings[f.name]);
  const pose = () => {
    dials.forEach((f, i) => u.uDial.value[i].set(f.open, f.heat, f.spent, f.gone ? 1 : 0));
    moves.set(state);
  };
  pose();

  const fires = [], stand = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: new THREE.Vector3(FIRE, FIRE, FIRE) }, wind = new THREE.Vector3();
  /** The fire of `wound`, standing up from now. */
  let pieces = null; // once it has broken up
  function burn({ at, out, r, long, smoke }, seed) {
    const foot = new THREE.Vector3(...at).divideScalar(FIRE), way = new THREE.Vector3(...out), across = new THREE.Vector3(...(Math.abs(out[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])).cross(way).normalize(), along = new THREE.Vector3().crossVectors(way, across);
    fires.push({
      mesh: pieces?.[pieceAt(design, at[2])].stand ?? stand, wind, age: 0, z: at[2],
      tongues: TONGUES.map(([a, b, share], i) => ({ at: foot.clone().addScaledVector(along, (a * r) / FIRE).addScaledVector(across, (b * r) / FIRE), out: way, long: (share * long) / FIRE, seed: (seed + i * 0.37) % 1 })),
      trails: smoke ? [{ at: foot, long: smoke / FIRE, seed: (seed * 0.61 + 0.2) % 1 }] : [],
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

  return {
    design, object, hull, flame, fittings, pose, fires,
    brace: u.uBrace.value, // the light in its seams as its hull braces
    throwOff(name) {
      const i = design.fittings.findIndex((f) => f.name === name), whole = u.uDial.value.map((d) => d.clone());
      const geometry = thrownOf(shape, name, i);
      this.hurt(name);
      whole[i].w = 0;
      const material = materialOf({ ...u, uDial: { value: whole }, uWound: { value: fours(SITES) } });
      return { ...pieceOn(geometry, material, new THREE.Vector3(...design.fittings[i].at)), dispose() { this.object.removeFromParent(); material.dispose(); } };
    },
    breakUp() {
      const names = design.fittings.map((f) => f.name);
      hull.visible = flame.visible = false;
      u.uFire.value = 0.03;
      pieces = shape.broken.map((geometry) => {
        const { center, radius } = geometry.boundingSphere;
        return { ...pieceOn(geometry, hull.material, center.clone().multiplyScalar(unit)), radius: radius * unit, stand: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion(), scale: stand.scale } };
      });
      for (const f of fires) f.mesh = pieces[pieceAt(design, f.z)].stand;
      names.filter((_, i) => design.fittings[i].kind === 'break').forEach(this.hurt);
      return pieces;
    },
    hurt(name) {
      const i = sites.findIndex((s) => s.name === name), wound = sites[i]?.wound;
      if (!wound) throw new Error(`the ${design.name} has no ${name} to lose`);
      if (u.uWound.value[i].w > 0) return;
      u.uWound.value[i].set(...wound.at, wound.r);
      if (fittings[name]) { fittings[name].gone = true; pose(); }
      burn(wound, i * 0.23);
    },
    update(dt) {
      u.uTime.value = (u.uTime.value + dt) % 1000;
      for (const f of fires) f.age += dt;
      for (const p of pieces ?? []) { // where the whole ship would stand, for this piece to be where it is
        p.stand.quaternion.copy(p.object.quaternion);
        p.stand.position.copy(p.at).applyQuaternion(p.object.quaternion).negate().add(p.object.position);
      }
      if (pieces) return; // its fires blow on as they did
      object.getWorldPosition(stand.position);
      object.getWorldQuaternion(stand.quaternion);
      wind.set(0, 0.33, 0.94).normalize().applyQuaternion(stand.quaternion);
    },
    /** What is its own; its shape is shared, and kept. */
    dispose() {
      object.removeFromParent();
      for (const p of pieces ?? []) p.object.removeFromParent();
      hull.material.dispose();
      flame.material.dispose();
    },
  };
}
