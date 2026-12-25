// How a warship's shape is made of its design (gen/warships), for warship.js to draw: its geometry with what the shader
// reads of every triangle (what its piece does, which wounds could ever reach it), and the pieces it breaks into. It takes
// long, so it is made a slice at a time, in the kit's queue (kitbuild.js).
import * as THREE from 'three';
import { createKit } from '../gen/shipkit/kit.js';
import { restState } from '../gen/shipkit/motion.js';
import { HOW, WHEN, createRig } from '../gen/warships/fittings.js';
import { flamesOf } from './kitflames.js';

export const DIALS = 32; // the most fittings a warship has: the biggest Dreadnought's guns, slabs, racks, cheeks and core are 30
export const SITES = 40; // the most places it can burn: those, and its hull's own scars
export const NEAR = 8;   // the most of them that may lie in reach of a triangle
export const HEARD = 4;  // and of those that burn, how many it shows: the nearest
const FACE = 6;          // a triangle is cut up till each point of it shows the wound nearest it, but none shorter than this (units)
export const SPREAD = 20; // a wound's soot reaches this far past it (units)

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

/**
 * Which of `sources` (a design's `soot`: { at, r, gun } a mouth, { at, vent } a vent; world units) blackens each
 * triangle of `geometry` most, as an attribute of it (glsl.js HARD_GLSL). A gun's mouth takes only the part it is on,
 * so its soot goes round with it and marks nothing that lies under it as drawn.
 */
function* sootSteps(geometry, sources = [], unit) {
  const { position, part } = geometry.attributes, out = new Float32Array(4 * position.count), t = new THREE.Triangle(), mid = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3();
  const list = sources.map(({ at, r, vent, gun }) => ({ at: new THREE.Vector3(...at), r: r ?? vent, vent: !!vent, gun, on: -1 }));
  for (const s of list.filter((o) => o.gun)) {
    let best = Infinity;
    for (let v = 0; v < position.count; v++) {
      if (part.getX(v) < 0) continue;
      const d = p.fromBufferAttribute(position, v).multiplyScalar(unit).distanceToSquared(s.at);
      if (d < best) { best = d; s.on = part.getX(v); }
    }
  }
  for (let v = 0; v < position.count; v += 3) {
    if (v % (3 * SLICE) === 0) yield;
    t.setFromAttributeAndIndices(position, v, v + 1, v + 2);
    for (const c of [t.a, t.b, t.c]) c.multiplyScalar(unit);
    t.getMidpoint(mid);
    const wide = Math.max(mid.distanceTo(t.a), mid.distanceTo(t.b), mid.distanceTo(t.c));
    let found = null, best = 1;
    for (const s of list) {
      if ((s.gun && part.getX(v) !== s.on) || s.at.distanceTo(mid) > wide + s.r * (s.vent ? 10 : 4)) continue;
      for (let i = 0; i < (s.vent ? 6 : 1); i++) {
        q.copy(s.at).z += i * s.r * 1.2; // along its streak
        t.closestPointToPoint(q, p);
        // a mouth's soot reaches farther along the ship than across it, as HARD_GLSL draws it
        const d = s.vent ? Math.hypot(p.x - q.x, p.y - q.y, (p.z - q.z) * 0.5) / (s.r * (1 + i * 0.25)) : Math.hypot(p.x - q.x, p.y - q.y, (p.z - q.z) * 0.55) / (s.r * 2.2);
        if (d < best) { best = d; found = s; }
      }
    }
    if (found) for (let i = v; i < v + 3; i++) out.set([found.at.x, found.at.y, found.at.z, found.vent ? -found.r : found.r], 4 * i);
  }
  geometry.setAttribute('soot', new THREE.BufferAttribute(out, 4));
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
export const pieceAt = ({ cuts = [] }, z) => cuts.filter((c) => c < z).length;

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

/**
 * The shape of warship `design` (gen/warships), made a slice at a time for kitbuild.js to keep: its `geometry`, its `flames`,
 * what moves (`parts`), what its pieces do (`acts`), what it breaks into (`broken`), and what has been thrown off one
 * (`thrown`, by fitting).
 */
export function* shapeSteps(design) {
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
  yield* sootSteps(geometry, design.soot, design.unit);
  yield;
  geometry.boundingSphere = boundsOf(geometry, k.parts);
  yield;
  const broken = design.cuts ? yield* piecesOf(design, geometry) : [];
  return { users: 0, geometry, flames: flamesOf(k.engines), parts: k.parts, acts: rig.acts, broken, thrown: new Map() };
}
/** What stands at fitting `name` of `shape`, its `i`th, to be thrown off it. */
export function thrownOf({ geometry, thrown }, name, i) {
  if (!thrown.has(name)) {
    const { act, position } = geometry.attributes, picked = pick(geometry);
    for (let v = 0; v < position.count; v += 3) if (act.getX(v) === i && act.getY(v) === WHEN.whole) picked.add(v);
    thrown.set(name, picked.done());
  }
  return thrown.get(name);
}
