// The check for drawing mistakes, for any model drawn into the ship kit (src/gen/shipkit/kit.js), at rest and through the
// whole travel of every moving part: lumps joined to nothing, a moving part that comes away from what carries it or cuts
// deep into what it should clear, faces turned inside out and shapes with no area. How light a model reads needs a real
// picture and is measured in a browser (tones.mjs). Pure geometry, so it runs in node or in a page.
//
//   import { checkModel, report } from '../../scripts/studio/check.js';
//   console.log(report(checkModel(model)));
//
// A model is either drawn whole, its moving parts the kit's own (`k.move`):
//   { name, draw: (k) => {…}, travel?: { dial: [from, to] }, allow? }
// or jointed, pieces hung on each other and posed by the drawing (the way the mockups draw machines):
//   { name, pieces: { key: { draw, at?, on?, stood? } }, pose(state, parts), travel: { dial: [from, to] }, base?: state, allow? }
// or stood by a drawing of its own (a mockup's rig): { name, stood: (state) => [{ name, p, at }], travel?, base? }, `p` a part's corners,
// `at` its THREE.Matrix4 in that state; the first is the body, the same parts in the same order in every state.
// The first piece with no `on` is the body everything else hangs from. A piece may have `paints` of its own over the model's, or
// be no drawing of the kit's but what `object()` gives, a THREE.Object3D (a shot, a glow: not checked, not counted).
// or drawn from the base's own shapes (src/render/base/soup.js), a stiff body: { name, soup: (c) => {…}, allow? }, `c` as movers.js hands it.
//
// `look`, the id of a ground target or a vehicle (gen/shipkit/ground.js): painted and lit as the game does it, in `palette`.
// `ground`, the height of the ground for what stands on it: all that reaches down to it is held by it.
//
// `allow` declares what is meant: [{ kind, part, why, at?, into? }]. `part` is the name a finding gives, `into` what a
// cut goes into; `at` ([x, y, z]) picks
// one lump of it. A finding so declared is listed apart, with its reason.
import * as THREE from 'three';
import { createKit, SLOTS } from '../../src/gen/shipkit/kit.js';
import { createMoves, restState } from '../../src/gen/shipkit/motion.js';
import { WALKER_DESIGNS } from '../../src/gen/walkers/index.js';
import { HOW, WHEN, createRig } from '../../src/gen/warships/fittings.js';
import { createSite } from '../../src/render/base/parts.js';
import { SWIFT } from '../../src/render/warship.js';

/** Gaps and depths as shares of the model's longest side: what is under them cannot be seen. */
export const LIMITS = Object.freeze({
  joined: 0.004, // two lumps this near are joined
  cut: 0.02,     // a point this far inside another part has cut into it
  flat: 1e-4,    // a shape this thin has no thickness
});
const STEPS = 4;      // how many places each dial is stopped at, from one end to the other
const ROUND = { spin: 16, time: 16, walk: 16 }; // and more for those that go round and round

// ---------- reading a model ----------

const KIT_PIECES = ['hull', 'plate', 'wing', 'box', 'channel', 'sheet', 'fin', 'drum', 'bell', 'rod', 'drape', 'other'];
/** A kit that notes every shape it was asked for that drew nothing. */
function watched(o) {
  const k = createKit(o), empty = [];
  for (const name of KIT_PIECES) {
    const draw = k[name];
    k[name] = (...args) => {
      const before = k.size(), got = draw(...args);
      if (k.size() === before) empty.push(name);
      return got;
    };
  }
  return { k, empty };
}

/** The dials of a kit ship (motion.js): sticks both ways, the rest from rest to full. */
export const KIT_DIALS = {
  pitch: [-1, 1], yaw: [-1, 1], roll: [-1, 1], speed: [0, 1], boost: [0, 1], brake: [0, 1], act: [0, 1], hurt: [0, 1], kick: [0, 1],
  spin: [0, 2 * Math.PI], time: [0, 6], charge: [0, 1], recoil: [0, 1], turretYaw: [-1.6, 1.6], turretPitch: [-0.2, 1.3], turretKick: [0, 1],
  walk: [0, 3], // a crawler's two steps (shipkit/bloomground.js)
  feed: [0, 0.9], drives: [0, 0], jab: [0, 0], stride: [0, 0], low: [0, 0], tuck: [0, 0], jet: [0, 0], // an attacker's vehicle (shipkit/vehicleparts.js)
};
const FLOWN = ['pitch', 'yaw', 'roll', 'boost', 'brake']; // those that move a warship that flies as a fighter does
export const KIT_BASE = { ...Object.fromEntries(Object.keys(KIT_DIALS).map((d) => [d, 0])), speed: 0.5 };
export function kitState(v) {
  const { turretYaw, turretPitch, turretKick, ...own } = v, one = { yaw: turretYaw, pitch: turretPitch, kick: turretKick, load: 0 };
  const guns = Array.from({ length: 8 }, () => one); // yours and a raider's are `turrets`, a cruiser's and a guard's `guns` and `lamps`
  return { ...restState(), ...own, jab: Array(5).fill(own.jab ?? 0), turrets: guns, guns, lamps: guns };
}

/**
 * Every place to stop the dials `travel` ({ name: [from, to] }) from `base`: each alone, each with all the others at one
 * end and at the other, and all at once. `[{ label, values }]`, rest first.
 */
function sweep(travel, base) {
  const names = Object.keys(travel), end = (i) => Object.fromEntries(names.map((n) => [n, travel[n][i]]));
  const out = [{ label: 'at rest', values: { ...base } }];
  // Each alone first: poses that stand the model the same way are looked at once, under the plainest name.
  for (const [with_, words] of [[{}, ''], [end(1), ', the rest full'], [end(0), ', the rest at their other end']]) for (const n of names) {
    const [from, to] = travel[n], steps = ROUND[n] ?? STEPS;
    for (let i = 0; i <= steps; i++) {
      const v = +(from + ((to - from) * i) / steps).toFixed(3);
      out.push({ label: `${n} ${v}${words}`, values: { ...base, ...with_, [n]: v } });
    }
  }
  return out;
}

const round3 = (v) => +v.toFixed(2);
/** Where `p` is on a model of box `box`, in plain words. */
function where(p, box) {
  const size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()), d = p.clone().sub(mid);
  const x = d.x > size.x * 0.12 ? 'right' : d.x < -size.x * 0.12 ? 'left' : 'middle';
  const y = d.y > size.y * 0.2 ? 'high' : d.y < -size.y * 0.2 ? 'low' : null;
  const z = d.z > size.z * 0.2 ? 'rear' : d.z < -size.z * 0.2 ? 'front' : null;
  return [x, y, z].filter(Boolean).join(', ');
}

/** The triangles of `positions` picked by `keep(vertex)`, as { p: Float64Array, slot: [] }. */
function pickTris(g, keep) {
  const a = g.attributes.position.array, s = g.attributes.slot.array, p = [], slot = [];
  for (let v = 0; v < s.length; v += 3) if (keep(v)) { for (let i = v * 3; i < v * 3 + 9; i++) p.push(a[i]); slot.push(SLOTS[s[v]]); }
  return { p: Float64Array.from(p), slot };
}

/** Body `part` of a drawn kit moved as `moves` stands it: its corners into `out`. */
function carried(moves, part, p, out) {
  const v = new THREE.Vector3();
  for (let i = 0; i < p.length; i += 3) moves.carry(v.set(p[i], p[i + 1], p[i + 2]), part).toArray(out, i);
  return out;
}

/** A model drawn whole, its parts the kit's. */
function readKit(model) {
  const { k, empty } = watched();
  model.draw(k);
  const g = k.finish({ shade: false }), part = g.attributes.part.array;
  const bodies = [-1, ...k.parts.keys()].map((i) => ({ kit: i, ...pickTris(g, (v) => part[v] === i) }))
    .filter((b) => b.p.length || b.kit < 0);
  const indexOf = (kit) => bodies.findIndex((b) => b.kit === kit);
  for (const b of bodies) {
    const p = k.parts[b.kit];
    b.name = b.kit < 0 ? 'the hull' : p.name ?? `moving part ${b.kit} (hinge ${p.at.map(round3).join(', ')})`;
    b.carrier = b.kit < 0 ? null : Math.max(0, indexOf(p.on));
  }
  const travel = { ...KIT_DIALS, ...model.travel }, base = { ...KIT_BASE, ...model.base };
  const moves = createMoves(k.parts);
  const poses = sweep(travel, base).map(({ label, values }) => ({
    label,
    place(body, out) { moves.set(kitState(values)); return carried(moves, body.kit, body.p, out); },
    key() { moves.set(kitState(values)); return JSON.stringify([moves.uniforms.uTurn.value, moves.uniforms.uSlide.value, moves.uniforms.uSize.value]); },
  }));
  return { bodies, poses, empty };
}

/** A jointed model: pieces in a tree, posed by `model.pose(state, parts)` as the mockups' rigs are. */
function readJointed(model) {
  const root = new THREE.Group(), parts = {}, bodies = [], empty = [];
  for (const [key, piece] of Object.entries(model.pieces).filter(([, p]) => p.draw)) {
    const { k, empty: none } = watched();
    piece.draw(k);
    empty.push(...none.map((shape) => `${shape} of ${key}`));
    if (k.parts.length) throw new Error(`${model.name}: piece ${key} of a jointed model has moving parts of its own`);
    const stood = new THREE.Group(), hinge = new THREE.Group();
    if (piece.at) stood.position.fromArray(piece.at);
    if (piece.stood) stood.rotation.set(...piece.stood, 'YXZ');
    stood.add(hinge);
    parts[key] = hinge;
    bodies.push({ name: key, on: piece.on ?? null, hinge, ...pickTris(k.finish({ shade: false }), () => true) });
  }
  for (const b of bodies) (b.on ? parts[b.on] : root).add(b.hinge.parent); // once all are there: a piece may be listed before what carries it
  const first = bodies.findIndex((b) => !b.on);
  bodies.unshift(...bodies.splice(first, 1));
  bodies.forEach((b, i) => { b.carrier = i === 0 ? null : b.on ? bodies.findIndex((o) => o.name === b.on) : 0; });
  const v = new THREE.Vector3();
  const stand = (values) => { model.pose({ ...values }, parts); root.updateMatrixWorld(true); };
  // A pose sets only what it sets: every one is laid from the pieces as they were drawn.
  const drawn = Object.values(parts).map((o) => [o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
  const reset = () => { for (const [o, p, q, s] of drawn) { o.position.copy(p); o.quaternion.copy(q); o.scale.copy(s); } };
  const zero = Object.fromEntries(Object.entries(model.travel ?? {}).map(([n, [from, to]]) => [n, Math.min(Math.max(0, Math.min(from, to)), Math.max(from, to))]));
  const poses = sweep(model.travel ?? {}, { ...zero, ...model.base }).map(({ label, values }) => ({
    label,
    place(body, out) {
      reset();
      stand(values);
      for (let i = 0; i < body.p.length; i += 3) v.set(body.p[i], body.p[i + 1], body.p[i + 2]).applyMatrix4(body.hinge.matrixWorld).toArray(out, i);
      return out;
    },
    key() { reset(); stand(values); return JSON.stringify(bodies.map((b) => b.hinge.matrixWorld.elements.map((e) => +e.toFixed(4)))); },
  }));
  return { bodies, poses, empty };
}

/**
 * A warship (gen/warships): its turrets are the kit's moving parts, and every other fitting is a piece that turns or
 * slides as its dial opens it and is there only while it stands, or only once it is gone. One whose hull `flies` is
 * moved by how it is flown too; one with dials of its own (a walker's leg) gives their `travel`, and `stateOf(values)`,
 * what its parts are posed by with them there.
 */
function readWarship(model) {
  const design = model.warship, { k, empty } = watched(), rig = createRig(k, design.fittings.map((f) => f.name));
  const drawing = design.draw(k, rig);
  if (drawing?.next) for (let step = drawing.next(); !step.done; step = drawing.next());
  const g = k.finish({ shade: false }), part = g.attributes.part.array, tag = g.attributes.round.array;
  const groups = new Map();
  for (let v = 0; v < part.length; v += 3) {
    const act = rig.acts[tag[v]], name = act ? design.fittings[act.dial].name : null;
    const key = `${part[v]} ${act ? `${act.dial} ${act.when} ${act.how} ${act.delay} ${act.hinge} ${act.way}` : ''}`;
    if (!groups.has(key)) groups.set(key, { kit: part[v], act, name, at: [] });
    groups.get(key).at.push(v);
  }
  const bodies = [...groups.values()].map((b) => {
    const kept = new Set(b.at), p = k.parts[b.kit];
    const still = !b.act || (b.act.how === HOW.still && b.act.when === WHEN.always);
    const name = b.name ? `${b.name}${b.act.when === WHEN.gone ? ' (wrecked)' : ''}` : b.kit < 0 ? 'the hull' : p.name ?? `moving part ${b.kit}`;
    return { ...b, name, still, ...pickTris(g, (v) => kept.has(v)) };
  });
  const hull = bodies.findIndex((b) => b.kit < 0 && !b.act);
  bodies.unshift(...bodies.splice(hull, 1));
  bodies.forEach((b, i) => {
    const ride = b.kit < 0 ? -1 : k.parts[b.kit].on;
    // A fitting is several pieces, held by each other: what must hold is that none is joined to nothing.
    b.carrier = i === 0 || b.act ? null : Math.max(0, bodies.findIndex((o) => o.kit === ride && !o.act));
  });
  const moves = createMoves(k.parts), q = new THREE.Quaternion(), v = new THREE.Vector3(), axis = new THREE.Vector3();
  const flown = design.flies ? FLOWN : [], travel = { open: [0, 1], turretYaw: [-1.6, 1.6], turretPitch: [-0.2, 1.3], ...Object.fromEntries(flown.map((d) => [d, KIT_DIALS[d]])), ...design.travel };
  const whole = sweep(travel, Object.fromEntries(Object.keys(travel).map((d) => [d, 0])));
  const steps = [...whole, ...whole.filter((s) => s.values.open === 0).map(({ label, values }) => ({ label: `${label === 'at rest' ? '' : `${label}, `}its fittings shot off`, values: { ...values, gone: true } }))];
  const fittings = (values) => new Proxy({}, { get: () => ({ open: values.open, yaw: values.turretYaw, pitch: values.turretPitch, kick: 0 }) });
  const set = (values) => moves.set({ ...restState(), ...Object.fromEntries(flown.map((d) => [d, values[d]])), ...design.stateOf?.(values), fittings: fittings(values) });
  const poses = steps.map(({ label, values }) => ({
    label,
    has: (body) => !body.act || body.act.when === WHEN.always || (body.act.when === WHEN.gone) === Boolean(values.gone),
    place(body, out) {
      set(values);
      const { act } = body;
      // A piece with a delay goes later in its fitting's opening (render/warship.js).
      const late = act && !values.gone ? Math.min(1, Math.max(0, values.open * SWIFT - act.delay * (SWIFT - 1))) : 0, open = late * late * (3 - 2 * late);
      for (let i = 0; i < body.p.length; i += 3) {
        v.set(body.p[i], body.p[i + 1], body.p[i + 2]);
        if (open && act.how === HOW.turn) v.sub(axis.fromArray(act.hinge)).applyQuaternion(q.setFromAxisAngle(axis.fromArray(act.way).normalize(), act.way[3] * open)).add(axis.fromArray(act.hinge));
        else if (open && act.how !== HOW.still) v.addScaledVector(axis.fromArray(act.way), open);
        if (body.kit >= 0) moves.carry(v, body.kit);
        v.toArray(out, i);
      }
      return out;
    },
    key() { set(values); return JSON.stringify([values.open, values.gone, moves.uniforms.uTurn.value, moves.uniforms.uSlide.value, moves.uniforms.uSize.value]); },
  }));
  return { bodies, poses, empty };
}

/** A shape of the base's, as movers.js or a site of build.js draws it: one body that stands still. */
function readSoup(model) {
  const c = createSite();
  model.soup({ ...c, limb: (k, high, draw) => draw(), lamp() {} });
  const p = Float64Array.from([...c.s.pos, ...c.glow.pos]);
  return { bodies: [{ name: 'the hull', carrier: null, p, slot: Array(p.length / 9).fill('hull') }], poses: [{ label: 'at rest', place: (body, out) => { out.set(body.p); return out; }, key: () => '' }], empty: [] };
}
/** Parts a drawing of its own stands (`stood`): none is told to hang from another, only that none is joined to nothing. */
function readStood(model) {
  const bodies = model.stood({ ...model.base }).map(({ name, p }, i) => ({ name: i ? `${name} (${i})` : name, i, carrier: null, p: Float64Array.from(p), slot: Array(p.length / 9).fill('hull') })), v = new THREE.Vector3();
  const poses = sweep(model.travel ?? {}, { ...model.base }).map(({ label, values }) => {
    let at = null; const stand = () => (at ??= model.stood(values).map((s) => s.at));
    return { label, place(body, out) { const m = stand()[body.i]; for (let i = 0; i < body.p.length; i += 3) v.set(body.p[i], body.p[i + 1], body.p[i + 2]).applyMatrix4(m).toArray(out, i); return out; }, key: () => JSON.stringify(stand().map((m) => m.elements.map((e) => +e.toFixed(4)))) };
  });
  return { bodies, poses, empty: [] };
}
const read = (model) => (model.stood ? readStood(model) : model.soup ? readSoup(model) : model.warship ? readWarship(model) : model.pieces ? readJointed(model) : readKit(model));

// ---------- triangles ----------

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const along = (a, d, t) => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t];
const corner = (p, i) => [p[i], p[i + 1], p[i + 2]];
const triangle = (p, t) => [corner(p, t * 9), corner(p, t * 9 + 3), corner(p, t * 9 + 6)];

/** Squared distance from point p to triangle abc (Ericson, Real-Time Collision Detection 5.1.5). */
function pointTriangle2(p, [a, b, c]) {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp), cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
  let q;
  if (d1 <= 0 && d2 <= 0) q = a;
  else if (d3 >= 0 && d4 <= d3) q = b;
  else if (vc <= 0 && d1 >= 0 && d3 <= 0) q = along(a, ab, d1 / (d1 - d3));
  else if (d6 >= 0 && d5 <= d6) q = c;
  else if (vb <= 0 && d2 >= 0 && d6 <= 0) q = along(a, ac, d2 / (d2 - d6));
  else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) q = along(b, sub(c, b), (d4 - d3) / (d4 - d3 + (d5 - d6)));
  else { const den = 1 / (va + vb + vc); q = along(along(a, ab, vb * den), ac, vc * den); }
  const d = sub(p, q);
  return dot(d, d);
}

/** Squared distance between segments pq and rs (Ericson 5.1.9). */
function segments2(p, q, r, s) {
  const d1 = sub(q, p), d2 = sub(s, r), w = sub(p, r), a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, w), c = dot(d1, w), b = dot(d1, d2), den = a * e - b * b;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  let t = den > 1e-18 ? clamp((b * f - c * e) / den) : 0, u = e > 0 ? (b * t + f) / e : 0;
  if (u < 0) { u = 0; t = a > 0 ? clamp(-c / a) : 0; } else if (u > 1) { u = 1; t = a > 0 ? clamp((b - c) / a) : 0; }
  const d = sub(along(p, d1, t), along(r, d2, u));
  return dot(d, d);
}

/** How far along from `p` in direction `d` triangle `abc` is met, or -1 (Möller–Trumbore). */
function meets(p, d, [a, b, c]) {
  const e1 = sub(b, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h);
  if (Math.abs(det) < 1e-12) return -1;
  const f = 1 / det, s = sub(p, a), u = f * dot(s, h);
  if (u < 0 || u > 1) return -1;
  const q = cross(s, e1), v = f * dot(d, q);
  if (v < 0 || u + v > 1) return -1;
  return f * dot(e2, q);
}

/** Squared distance between two triangles. */
function triangles2(A, B) {
  for (const [X, Y] of [[A, B], [B, A]]) for (let i = 0; i < 3; i++) { const t = meets(X[i], sub(X[(i + 1) % 3], X[i]), Y); if (t >= 0 && t <= 1) return 0; }
  let best = Infinity;
  for (let i = 0; i < 3; i++) {
    best = Math.min(best, pointTriangle2(A[i], B), pointTriangle2(B[i], A));
    for (let j = 0; j < 3; j++) best = Math.min(best, segments2(A[i], A[(i + 1) % 3], B[j], B[(j + 1) % 3]));
  }
  return best;
}

// ---------- lumps ----------

const finder = (n) => {
  const up = Array.from({ length: n }, (_, i) => i);
  const find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  return { find, join: (a, b) => { up[find(a)] = find(b); } };
};

/** A body cut into lumps: triangles that share corners. Each with its triangles' numbers, whether it is closed and which way it faces. */
function lumpsOf(body, grain) {
  const { p } = body, n = p.length / 9, ids = new Map(), at = new Int32Array(n * 3), set = finder(n), first = [];
  for (let v = 0; v < n * 3; v++) {
    const key = `${Math.round(p[v * 3] / grain)},${Math.round(p[v * 3 + 1] / grain)},${Math.round(p[v * 3 + 2] / grain)}`;
    let id = ids.get(key);
    if (id === undefined) { ids.set(key, (id = ids.size)); first[id] = (v / 3) | 0; } else set.join((v / 3) | 0, first[id]);
    at[v] = id;
  }
  const groups = new Map();
  for (let t = 0; t < n; t++) { const root = set.find(t); if (!groups.has(root)) groups.set(root, []); groups.get(root).push(t); }
  return [...groups.values()].map((tris) => {
    const edges = new Map();
    let area = 0, volume = 0;
    const slots = {};
    for (const t of tris) {
      const [a, b, c] = triangle(p, t), own = Math.hypot(...cross(sub(b, a), sub(c, a))) / 2;
      area += own;
      volume += dot(a, cross(b, c)) / 6;
      slots[body.slot[t]] = (slots[body.slot[t]] ?? 0) + own;
      for (let e = 0; e < 3; e++) {
        const i = at[t * 3 + e], j = at[t * 3 + ((e + 1) % 3)];
        if (i === j) continue;
        const key = i < j ? `${i},${j}` : `${j},${i}`;
        if (!edges.has(key)) edges.set(key, []);
        edges.get(key).push([t, i < j]);
      }
    }
    let open = 0;
    for (const uses of edges.values()) if (uses.length === 1) open++;
    return { tris, edges, area, volume, open, closed: open <= edges.size * 0.02, paint: Object.entries(slots).sort((a, b) => b[1] - a[1])[0][0] };
  });
}

/**
 * The area of `lump` that faces the wrong way, shell by shell (faces that share edges; two boxes that only touch at a
 * corner are two): where two faces share an edge they run it opposite ways when both face out, and a closed shell whose
 * faces agree but hold less than nothing is inside out all over (`thin`: how little of that is nothing).
 */
function turnedIn(p, lump, thin) {
  const index = new Map(lump.tris.map((t, i) => [t, i])), next = lump.tris.map(() => []), rim = new Set();
  for (const uses of lump.edges.values()) {
    if (uses.length !== 2) { for (const [t] of uses) rim.add(index.get(t)); continue; }
    const [[a, x], [b, y]] = uses, i = index.get(a), j = index.get(b), differ = x === y ? 1 : 0;
    next[i].push([j, differ]);
    next[j].push([i, differ]);
  }
  const side = new Array(lump.tris.length).fill(-1);
  let wrong = 0;
  for (let s = 0; s < side.length; s++) {
    if (side[s] >= 0) continue;
    const areas = [0, 0], volumes = [0, 0], queue = [s];
    let open = false;
    side[s] = 0;
    while (queue.length) {
      const i = queue.pop(), [a, b, c] = triangle(p, lump.tris[i]);
      areas[side[i]] += Math.hypot(...cross(sub(b, a), sub(c, a))) / 2;
      volumes[side[i]] += dot(a, cross(b, c)) / 6;
      if (rim.has(i)) open = true;
      for (const [j, differ] of next[i]) if (side[j] < 0) { side[j] = side[i] ^ differ; queue.push(j); }
    }
    const most = areas[0] >= areas[1] ? 0 : 1, area = areas[0] + areas[1];
    wrong += !open && volumes[most] - volumes[1 - most] < -area * thin ? areas[most] : areas[1 - most];
  }
  return wrong;
}

/** Whether all of `lump` lies within `thin` of the plane of its biggest triangle. */
function isFlat(p, lump, thin) {
  let normal = null, on = null, best = 0;
  for (const t of lump.tris) {
    const [a, b, c] = triangle(p, t), n = cross(sub(b, a), sub(c, a)), l = Math.hypot(...n);
    if (l > best) { best = l; normal = n.map((v) => v / l); on = a; }
  }
  return !normal || lump.tris.every((t) => triangle(p, t).every((q) => Math.abs(dot(sub(q, on), normal)) <= thin));
}

/** `lump` of a body where its corners `p` now are: its box and its triangles' boxes. */
function placed(p, lump) {
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  const tris = lump.tris.map((t) => {
    const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let v = 0; v < 9; v += 3) for (let k = 0; k < 3; k++) { const q = p[t * 9 + v + k]; if (q < b[k]) b[k] = q; if (q > b[k + 3]) b[k + 3] = q; }
    for (let k = 0; k < 3; k++) { if (b[k] < box[k]) box[k] = b[k]; if (b[k + 3] > box[k + 3]) box[k + 3] = b[k + 3]; }
    return { v: triangle(p, t), box: b };
  });
  return { box, tris, closed: lump.closed };
}

const boxGap2 = (a, b) => { let s = 0; for (let k = 0; k < 3; k++) { const d = Math.max(0, a[k] - b[k + 3], b[k] - a[k + 3]); s += d * d; } return s; };
const within = (point, box, by = 0) => point.every((q, k) => q >= box[k] - by && q <= box[k + 3] + by);
const SKEW = [[1, 0.1234, 0.0567], [-0.0831, 1, 0.1519], [0.1377, -0.0719, 1]];
/** Whether `point` is inside the closed `lump`: two of three skewed rays cross its skin an odd number of times. */
function inside(point, lump) {
  let odd = 0;
  for (let r = 0; r < 3; r++) {
    let n = 0;
    const d = SKEW[r];
    for (const t of lump.tris) if (meets(point, d, t.v) > 0) n++;
    odd += n % 2;
    if (odd >= 2 || odd + (2 - r) < 2) break;
  }
  return odd >= 2;
}

/** The squared distance between two placed lumps, no further than `limit2` looked for. */
function lumps2(A, B, limit2, enough = 0) {
  let best = limit2;
  if (boxGap2(A.box, B.box) > best) return best;
  const near = B.tris.filter((t) => boxGap2(t.box, A.box) <= best);
  for (const a of A.tris) {
    if (boxGap2(a.box, B.box) > best) continue;
    for (const b of near) {
      if (boxGap2(a.box, b.box) > best) continue;
      const d = triangles2(a.v, b.v);
      if (d < best) { best = d; if (best <= enough) return best; }
    }
  }
  return best;
}

/** Whether two placed lumps are joined: within `gap` of each other, or one inside the other. */
function joined(A, B, gap) {
  if (boxGap2(A.box, B.box) > gap * gap) return false;
  if (lumps2(A, B, gap * gap * 1.0001, gap * gap) <= gap * gap) return true;
  return [[A, B], [B, A]].some(([X, Y]) => Y.closed && within(X.tris[0].v[0], Y.box) && inside(X.tris[0].v[0], Y));
}

/**
 * Points all over the skin of a body whose corners are `p`, one to each cube `apart` a side that the skin passes through:
 * [triangle's first number, u, v]. So many finely cut shapes take no more than they cover, and leave none out.
 */
function skinPoints(p, apart) {
  const points = new Map();
  for (let t = 0; t < p.length; t += 9) {
    const [a, b, c] = [corner(p, t), corner(p, t + 3), corner(p, t + 6)];
    const n = Math.max(1, Math.ceil(Math.max(Math.hypot(...sub(b, a)), Math.hypot(...sub(c, a)), Math.hypot(...sub(c, b))) / apart));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      const [u, v] = [i / n, j / n], key = [0, 1, 2].map((k) => Math.round((a[k] * (1 - u - v) + b[k] * u + c[k] * v) / apart)).join();
      if (!points.has(key)) points.set(key, [t, u, v]);
    }
  }
  return [...points.values()];
}

// ---------- the check ----------

const KINDS = {
  loose: 'is joined to nothing',
  carried: 'comes away from what carries it',
  cuts: 'cuts into',
  'inside-out': 'has faces turned inside out',
  flat: 'has no area or no thickness',
  broken: 'has points that are no numbers',
};

/** A body's triangles that have a point which is no number (a drawing's sum gone wrong: nothing of them is seen), taken out of it: how many, and in which paints. */
function broken(body) {
  const good = [], paints = new Set();
  body.slot.forEach((slot, t) => { if (body.p.subarray(t * 9, t * 9 + 9).every(Number.isFinite)) good.push(t); else paints.add(slot); });
  const count = body.slot.length - good.length;
  if (count) Object.assign(body, { p: Float64Array.from(good.flatMap((t) => [...body.p.subarray(t * 9, t * 9 + 9)])), slot: good.map((t) => body.slot[t]) });
  return { count, paints: [...paints] };
}

/**
 * What is wrong with `model`: `{ name, findings, declared, unused, length, poses, ms }`. A finding is `{ kind, part,
 * says, by, when, at }`, `by` in the drawing's own units.
 */
export function checkModel(model, { cuts = true } = {}) { // `cuts` false: no look for parts that swing into each other, most of the work
  if (model.walker) { // a great walker is its body and one leg, each looked at alone
    const { body, leg } = WALKER_DESIGNS[model.walker], [a, b] = [body, leg].map((warship) => checkModel({ name: model.name, warship, allow: model.allow }, { cuts }));
    return { ...a, findings: [...a.findings, ...b.findings], declared: [...a.declared, ...b.declared], unused: a.unused.filter((u) => b.unused.includes(u)), poses: a.poses + b.poses, ms: a.ms + b.ms };
  }
  const started = performance.now();
  const { bodies, poses, empty } = read(model), findings = new Map();
  const rest = poses[0], all = new THREE.Box3();
  /** A finding kept by `key`: the worst of it, and how many poses show it. */
  const found = (key, kind, part, by, when, text, lump, mark = { pose: rest, red: lump ? lump.tris.map((t) => [lump.body, t]) : [] }, into = undefined) => {
    const was = findings.get(key);
    if (was) {
      was.times++;
      // The worst of it is told; what was so at rest and gets no worse is told as at rest.
      if (by > was.by + length * LIMITS.joined) Object.assign(was, { by, when, text, mark });
      return;
    }
    findings.set(key, { kind, part, into, by, when, text, mark, times: 1, at: lump ? middle(lump).toArray().map(round3) : null, box: lump ? boxOf(lump) : null });
  };
  const has = (pose, body) => pose.has?.(body) ?? true;
  for (const b of bodies) {
    const { count, paints } = broken(b);
    if (count) found(`broken ${b.name}`, 'broken', b.name, count, 'as drawn', `${count} of its triangles (${paints.join(', ')}) have points that are no numbers: they are not drawn (a hull whose stations are not all as long?)`);
    b.rest = rest.place(b, new Float64Array(b.p.length));
    if (!b.rest.every(Number.isFinite)) { // where it stands is no number: nothing more can be said of it
      found(`nowhere ${b.name}`, 'broken', b.name, 1, 'at rest', 'it stands nowhere: its hinge or its pose is no number');
      Object.assign(b, { p: new Float64Array(0), slot: [], rest: new Float64Array(0) });
    }
    for (let i = 0; i < b.p.length; i += 3) all.expandByPoint(new THREE.Vector3(b.rest[i], b.rest[i + 1], b.rest[i + 2]));
  }
  const length = Math.max(...all.getSize(new THREE.Vector3()).toArray()), gap = LIMITS.joined * length, deep = LIMITS.cut * length;

  const lumps = [];
  bodies.forEach((body, i) => {
    body.lumps = body.p.length ? lumpsOf(body, length * 1e-5) : [];
    for (const lump of body.lumps) { lump.body = i; lump.id = lumps.length; lumps.push(lump); }
  });
  const percent = (by) => `${round3(by)} (${Math.max(1, Math.round((by / length) * 100))}% of its length)`;
  const middle = (lump) => { const b = placed(bodies[lump.body].rest, lump).box; return new THREE.Vector3((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2); };
  const boxOf = (lump) => placed(bodies[lump.body].rest, lump).box;
  const trisOf = (list) => list.flatMap((l) => l.tris.map((t) => [l.body, t]));

  // Faces and areas, as drawn.
  for (const shape of empty) found(`empty ${shape}`, 'flat', shape, 0, 'as drawn', `a ${shape} drew nothing`);
  for (const lump of lumps) {
    const body = bodies[lump.body], at = () => `${body.name} (${where(middle(lump), all)}, ${lump.paint})`;
    const paper = lump.closed && isFlat(body.p, lump, length * LIMITS.flat), wrong = paper ? 0 : turnedIn(body.p, lump, length * LIMITS.flat);
    if (paper) found(`flat ${lump.id}`, 'flat', body.name, 0, 'as drawn', `${at()}: it has no thickness`, lump);
    else if (wrong > lump.area * 0.999) found(`turned ${lump.id}`, 'inside-out', body.name, wrong, 'as drawn', `${at()}: the whole of it is turned inside out`, lump);
    else if (wrong > lump.area * 0.001 && wrong > gap * gap) found(`turned ${lump.id}`, 'inside-out', body.name, wrong, 'as drawn', `${at()}: ${Math.round((wrong / lump.area) * 100)}% of its skin is turned inside out`, lump);
    if (lump.area < (length * LIMITS.flat) ** 2) found(`speck ${lump.id}`, 'flat', body.name, 0, 'as drawn', `${at()}: it has no area`, lump);
  }

  // What is joined to what: within a body once, between bodies wherever they stand to each other.
  const own = [];
  const restPlaced = lumps.map((l) => placed(bodies[l.body].rest, l));
  bodies.forEach((body) => {
    for (let a = 0; a < body.lumps.length; a++) for (let b = a + 1; b < body.lumps.length; b++) {
      const [A, B] = [body.lumps[a], body.lumps[b]];
      if (joined(restPlaced[A.id], restPlaced[B.id], gap)) own.push([A.id, B.id]);
    }
  });
  const between = new Map(), buried = new Map(), now = bodies.map((b) => new Float64Array(b.p.length)), seen = new Set();
  /** How two bodies stand to each other, told by the distances between a few of their corners. */
  const stance = (i, j) => {
    const pick = (p) => [0, 0.31, 0.63, 0.97].map((f) => corner(p, Math.floor((f * (p.length - 3)) / 3) * 3));
    const A = pick(now[i]), B = pick(now[j]);
    return `${i} ${j} ${A.flatMap((a) => B.map((b) => Math.round(Math.hypot(...sub(a, b)) / (gap * 0.25)))).join()}`;
  };
  const skins = cuts ? bodies.map((b) => skinPoints(b.rest, deep * 2)) : [];
  /** Point `at` of a skin, where its triangle's corners `p` now are. */
  const sample = (p, [t, u, v]) => [0, 1, 2].map((k) => p[t + k] * (1 - u - v) + p[t + 3 + k] * u + p[t + 6 + k] * v);
  /** How deep `point` is inside any of the closed lumps `solids`, placed as `lumpsAt`. */
  const depth = (point, solids, lumpsAt) => {
    let worst = 0;
    for (const lump of solids) {
      const L = lumpsAt[lump.id];
      if (!within(point, L.box, -deep * 0.5) || !inside(point, L)) continue;
      let near = Infinity;
      for (const t of L.tris) near = Math.min(near, pointTriangle2(point, t.v));
      worst = Math.max(worst, Math.sqrt(near));
    }
    return worst;
  };
  /** Whether `point` was clear of body `j` as drawn: outside it, and not up against it. */
  const clearAtRest = (point, j) => bodies[j].lumps.every((lump) => {
    const L = restPlaced[lump.id];
    if (!within(point, L.box, deep * 0.5)) return true;
    if (L.tris.some((t) => pointTriangle2(point, t.v) < (deep * 0.5) ** 2)) return false;
    return !(lump.closed && inside(point, L));
  });

  for (const pose of poses) {
    const key = pose.key();
    if (seen.has(key)) continue;
    seen.add(key);
    bodies.forEach((b, i) => pose.place(b, now[i]));
    const unmoved = bodies.map((b, i) => now[i].every((v, k) => v === b.rest[k]));
    const here = lumps.map((l) => (!has(pose, bodies[l.body]) ? null : unmoved[l.body] ? restPlaced[l.id] : placed(now[l.body], l)));
    const there = (i) => has(pose, bodies[i]) && bodies[i].lumps.length > 0;
    const set = finder(lumps.length);
    for (const [a, b] of own) if (here[a] && here[b]) set.join(a, b);
    const stances = new Map();
    for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
      if (!there(i) || !there(j)) continue;
      const s = stance(i, j);
      stances.set(`${i} ${j}`, s);
      if (!between.has(s)) {
        const pairs = [];
        for (const a of bodies[i].lumps) for (const b of bodies[j].lumps) if (joined(here[a.id], here[b.id], gap)) pairs.push([a.id, b.id]);
        between.set(s, pairs);
      }
      for (const [a, b] of between.get(s)) set.join(a, b);
    }
    // Lumps joined to nothing: all that does not reach the biggest lump of the main body.
    const main = (bodies[0].lumps.length ? bodies[0].lumps : lumps).reduce((best, l) => (l.area > best.area ? l : best)), home = set.find(main.id);
    const clusters = new Map();
    for (const l of lumps) if (here[l.id] && set.find(l.id) !== home) { const r = set.find(l.id); if (!clusters.has(r)) clusters.set(r, []); clusters.get(r).push(l); }
    const adrift = new Set();
    for (const cluster of clusters.values()) {
      if (model.ground !== undefined && cluster.some((l) => here[l.id].box[1] <= model.ground + gap)) continue;
      const lead = cluster.reduce((best, l) => (l.area > best.area ? l : best)), body = bodies[lead.body];
      let best2 = (length * 2) ** 2;
      for (const l of cluster) for (const o of lumps) if (here[o.id] && set.find(o.id) === home) best2 = lumps2(here[l.id], here[o.id], best2);
      const by = Math.sqrt(best2), moving = lead.body > 0 && body.carrier !== null && pose !== rest;
      adrift.add(lead.body);
      const kind = moving && !findings.has(`loose ${lead.id}`) ? 'carried' : 'loose';
      const more = cluster.length > 1 ? ` and ${cluster.length - 1} more with it` : '';
      const text = `${body.name} (${where(middle(lead), all)}, ${lead.paint}${more}): ${kind === 'carried' ? `comes away from what carries it (${bodies[body.carrier].name})` : 'joined to nothing'}, ${percent(by)} off`;
      found(findings.has(`loose ${lead.id}`) ? `loose ${lead.id}` : `${kind} ${lead.id}`, kind, body.name, by, pose.label, text, lead, { pose, red: trisOf(cluster) });
    }
    // A part that no longer touches what carries it, though something else holds it.
    for (let i = 1; i < bodies.length; i++) {
      const c = bodies[i].carrier;
      if (c === null || !there(i) || !there(c) || adrift.has(i)) continue;
      const [a, b] = i < c ? [i, c] : [c, i];
      if (between.get(stances.get(`${a} ${b}`)).length) continue;
      let best2 = (length * 2) ** 2;
      for (const l of bodies[i].lumps) for (const o of bodies[c].lumps) best2 = lumps2(here[l.id], here[o.id], best2);
      const by = Math.sqrt(best2);
      found(`apart ${i}`, 'carried', bodies[i].name, by, pose.label, `${bodies[i].name}: does not touch what carries it (${bodies[c].name}), ${percent(by)} off`, bodies[i].lumps[0], { pose, red: trisOf(bodies[i].lumps) });
    }
    // What a part has swung into: its points that were clear of the other as drawn, and now lie deep in it.
    if (!cuts || pose === rest) continue;
    for (let i = 0; i < bodies.length; i++) for (let j = 0; j < bodies.length; j++) {
      if (i === j || !there(i) || !there(j)) continue;
      const s = stances.get(i < j ? `${i} ${j}` : `${j} ${i}`), k = `${i}>${j} ${s}`;
      if (!buried.has(k)) {
        let worst = 0;
        const reach = bodies[i].lumps.map((l) => here[l.id].box);
        const solids = bodies[j].lumps.filter((l) => l.closed && reach.some((box) => boxGap2(box, here[l.id].box) === 0));
        for (const at of solids.length ? skins[i] : []) {
          const point = sample(now[i], at);
          if (!solids.some((l) => within(point, here[l.id].box, -deep * 0.5))) continue;
          const d = depth(point, solids, here);
          if (d > deep && d > worst && clearAtRest(sample(bodies[i].rest, at), j)) worst = d;
        }
        buried.set(k, worst);
      }
      const by = buried.get(k);
      if (by > 0) {
        const [moving, into] = i > j ? [i, j] : [j, i];
        found(`cuts ${into} ${moving}`, 'cuts', bodies[moving].name, by, pose.label, `${bodies[moving].name} and ${bodies[into].name} cut into each other, ${percent(by)} deep`, null, { pose, red: trisOf(bodies[moving].lumps), amber: trisOf(bodies[into].lumps) }, bodies[into].name);
      }
    }
  }

  // The same words for several lumps (two tubes of a rack, say) are said once, and counted.
  const said = new Map();
  for (const f of findings.values()) {
    const was = said.get(f.text);
    if (was) { was.lumps++; was.by = Math.max(was.by, f.by); } else said.set(f.text, { ...f, lumps: 1 });
  }
  const list = [...said.values()].map(({ text, mark, ...f }) => {
    const when = f.when === 'as drawn' ? '' : `, ${f.when === 'at rest' ? 'at rest' : `when ${f.when}`}${f.times > 1 ? ` (${f.times} poses)` : ''}`;
    const out = { ...f, says: `${text}${when}${f.lumps > 1 ? `, ${f.lumps} such lumps` : ''}` };
    // The model as it stood when this was seen, for a picture of it: nine numbers a triangle, and 1 the fault, 2 what it cuts.
    Object.defineProperty(out, 'picture', { value: () => {
      const tone = new Map([...(mark.amber ?? []).map(([b, t]) => [`${b} ${t}`, 2]), ...mark.red.map(([b, t]) => [`${b} ${t}`, 1])]);
      const at = [], tones = [];
      bodies.forEach((body, i) => {
        if (!has(mark.pose, body)) return;
        const p = mark.pose.place(body, new Float64Array(body.p.length));
        for (let t = 0; t < p.length / 9; t++) { for (let k = 0; k < 9; k++) at.push(Math.round(p[t * 9 + k] * 1e4) / 1e4); tones.push(tone.get(`${i} ${t}`) ?? 0); }
      });
      return { at, tones };
    } });
    return out;
  });
  const allow = model.allow ?? [], used = new Set();
  const meant = (f) => allow.find((a) => (a.kind ?? f.kind) === f.kind && a.part === f.part && (!a.into || a.into === f.into) && (!a.at || (f.box && a.at.every((q, k) => q >= f.box[k] - gap && q <= f.box[k + 3] + gap))));
  const declared = [], open = [];
  for (const f of list) {
    const a = meant(f);
    delete f.box;
    if (a) { used.add(a); f.why = a.why; declared.push(f); } else open.push(f);
  }
  return { name: model.name, findings: open, declared, unused: allow.filter((a) => !used.has(a)), length, poses: seen.size, ms: Math.round(performance.now() - started) };
}

export { KINDS };

/** `result` (checkModel) in plain words. */
export function report({ name, findings, declared, unused, poses, ms }) {
  const head = `${name}: ${findings.length ? `${findings.length} to look at` : 'clean'} (${poses} pose${poses > 1 ? 's' : ''}, ${ms} ms)`;
  return [
    head,
    ...findings.map((f) => `  ${f.says}`),
    ...declared.map((f) => `  meant: ${f.says}. ${f.why}`),
    ...unused.map((a) => `  declared and not found: ${a.kind ?? 'anything'} of ${a.part}`),
  ].join('\n');
}
