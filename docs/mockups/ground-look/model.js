// A defence stood up as a thing that moves: its pieces (guns.js, works.js) baked once a side, hung on each other, and
// `set(state)` to turn, lift, open, charge and kick them. One material's program for all; today's own models beside them.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { convoyPaint, CONVOY_PAINTS } from '../../../src/gen/palettes.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { planShip } from '../../../src/gen/shipplan.js';
import { buildShipMesh } from '../../../src/render/ships.js';
import { bake, hullMaterial } from '../warship-bosses/paint.js';
import { GUNS } from './guns.js';
import { hash } from './parts.js';
import { CARS, WORKS } from './works.js';

const c = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k);
const COMMON = { glass: c(0x0a1118), soot: c(0x0b0c0f), mark: c(0x888888), bar: c(0x888888), heat: c(0x3a4048), lamp: c(0xffdba0) };
/** Whose they are: the Hegemony's dark steel and orange, the Compact's blue-grey with azure; both on poured concrete. */
const PAINTS = {
  hegemony: { ...COMMON, body: c(0x666e79), patch: c(0x8a8f95), dark: c(0x363c46), metal: c(0x808791), accent: c(0xba6426), flesh: c(0x8a857b), fire: c(0xff5c12), vein: c(0xffb45c) },
  compact: { ...COMMON, body: c(0x8496ad), patch: c(0xc3c9cc), dark: c(0x3c4858), metal: c(0x8f99a6), accent: c(0x2f6db5), flesh: c(0x99988f), fire: c(0xff7a24), vein: c(0x8fd4ff) },
};
const DOME = c(0x8fd4ff);
/** A convoy wears its holder's own (gen/palettes.js CONVOY_PAINTS, the owner's choice), and fuel is rust red whoever's it is. */
const convoy = (side) => { const { body, accent, dark } = CONVOY_PAINTS[side][0]; return { ...PAINTS[side], body: c(body), patch: c(body).lerp(c(0x8a857b), 0.55), accent: c(accent), dark: c(dark).lerp(c(0x2c3036), 0.5) }; };
const paintsFor = (id, side) => (id in CARS ? convoy(side) : id === 'tank' ? { ...PAINTS[side], accent: c(0xa8482a), patch: c(0xc9bfa6) } : PAINTS[side]);
const ALL = { ...GUNS, ...CARS, ...WORKS };
export const KINDS = Object.keys(ALL);
export const kindOf = (id) => ALL[id];
const NOMINAL = 3; // the world's units to one of a gun's, near enough, for the grain of its paint

const baked = new Map();
/** Piece `key` of `id` in `side`'s paint: its geometry and triangles; `fine` false its far version. */
function piece(id, key, side, fine = true) {
  const name = `${id}:${key}:${side}:${fine}`;
  if (!baked.has(name)) {
    const k = createKit({ fine }), works = id in WORKS;
    k.grain = works ? 0.2 : 1;
    (works ? ALL[id].draw : ALL[id].pieces[key].draw)(k);
    const g = bake(k.finish(), paintsFor(id, side), works ? 1 : NOMINAL);
    // What burns is not one flat tone: each face its own, and a shield generator's its dome's pale blue.
    const glow = g.attributes.glow, col = g.attributes.color, dome = ALL[id].role === 'generator' || id === 'generator';
    for (let t = 0; t < glow.count; t += 3) if (glow.getX(t) === 3) for (let v = t; v < t + 3; v++) { const q = 0.7 + 0.5 * hash(Math.floor(t / 6), 3); (dome ? DOME : PAINTS[side].vein).toArray(col.array, v * 3); for (let i = 0; i < 3; i++) col.array[v * 3 + i] *= q; }
    for (let t = 0, lit = g.attributes.lit; t < glow.count; t++) if (glow.getX(t) === 1) lit.setX(t, 0.82); // a warning burns as bright, and as orange, in a mouth as on a roof
    if (g.attributes.position.array.some(Number.isNaN)) throw new Error(`no numbers: ${name}`);
    baked.set(name, { g, triangles: k.size() });
  }
  return baked.get(name);
}
const FILL = 0.5; // the share of its own paint it gives off, so it reads from its shaded side as today's must (ships.js GROUND_FLOOR)
function paint() {
  const m = hullMaterial({ fill: FILL, rim: 0x2c3442 });
  for (const w of m.userData.u.uWound.value) w.set(0, 0, 0, 0);
  return m;
}
const EASE = (x) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** `id` as `side` builds it: { group, set, parts, triangles, draws }, its foot at the group's origin, `s` the world's units to one of its drawing's. */
export function model(id, side = 'hegemony', s = NOMINAL) {
  const def = ALL[id], group = new THREE.Group(), material = paint(), u = material.userData.u;
  if (id in WORKS) {
    const { g, triangles } = piece(id, 'all', side), m = new THREE.Mesh(g, material);
    u.uFire.value = 0.3; u.uLamp.value = 0.8;
    group.add(m);
    return { id, group, set() {}, parts: {}, triangles, draws: 1 };
  }
  const parts = {}, plates = [];
  let triangles = 0;
  for (const [key, p] of Object.entries(def.pieces)) {
    const own = p.charge === undefined ? material : paint(), { g, triangles: n } = piece(id, key, side), m = new THREE.Mesh(g, own), hinge = new THREE.Group(), slide = new THREE.Group();
    m.scale.setScalar(1 / NOMINAL);
    if (p.at) hinge.position.fromArray(p.at);
    if (p.size) hinge.scale.fromArray(p.size);
    slide.add(m); hinge.add(slide);
    (p.on && p.on !== 'root' ? parts[p.on].slide : group).add(hinge);
    parts[key] = { hinge, slide, ...p };
    if (p.charge !== undefined) plates.push(own.userData.u);
    triangles += n;
  }
  group.scale.setScalar(s);
  /** `yaw` and `pitch` of its guns, `kick` 0 to 1, `lids` 0 to 1 each, `charge` its warning or gathering shot, `glow` its core's or eye's, `time`. */
  const set = ({ yaw = 0, pitch = def.rest ?? 0, kick = 0, lids = [0, 0, 0], charge = 0, glow = 0.6, time = 0 } = {}) => {
    for (const { hinge, slide, turns, i } of Object.values(parts)) {
      if (turns === 'yaw') hinge.rotation.y = yaw;
      else if (turns === 'pitch') { hinge.rotation.x = pitch; slide.position.z = kick * (id === 'mortar' ? 0.4 : 0.3); }
      else if (turns === 'lid') hinge.rotation.x = 1.95 * EASE(lids[i]);
      else if (turns === 'spin') hinge.rotation.y = time * 0.5;
      else if (turns === 'tilt') hinge.rotation.set(0.32 * Math.cos(time * 0.7), 0, 0.32 * Math.sin(time * 0.7), 'YXZ');
    }
    u.uFire.value = (id === 'battery' ? 0.55 : 0.04) + 2.2 * charge;
    u.uWindow.value = id === 'beamtower' ? 0.4 + 2.8 * charge ** 2 : (id === 'generator' || id === 'bowl' ? 2.1 : 1.6) * glow;
    u.uLamp.value = 0.8;
    plates.forEach((p, i) => { p.uFire.value = 0.05 + 1.6 * EASE(charge * 5.5 - i); });
  };
  set();
  return { id, group, set, parts, triangles, draws: Object.keys(def.pieces).length, s };
}
export const farTriangles = (id) => (id in WORKS ? piece(id, 'all', 'hegemony', false).triangles : Object.keys(ALL[id].pieces).reduce((n, k) => n + piece(id, k, 'hegemony', false).triangles, 0));

/** Today's `id` as a site's guard (or, grown, its target): { group, plan, s }, its foot at the group's origin. */
export function today(id, { grow = 1.15, paint: palette } = {}) {
  const def = ALL[id], role = def.role ?? id;
  for (let seed = 1; ; seed++) {
    const plan = planShip(createRng(seed), role, null, null, grow);
    if (def.design && plan.design !== def.design) continue;
    const mesh = buildShipMesh(plan, palette ?? (id in CARS ? convoyPaint(createRng(1), 'hegemony', 'ice') : null) ?? { body: 0x2c3138, accent: 0x9aa3ad, glow: 0xffffff, dark: 0x15181c, finish: 'clean', glare: 0.55 }, { ground: true }), group = new THREE.Group();
    mesh.position.y = plan.foot;
    if (!(id in CARS)) mesh.userData.setGlow(0.15);
    group.add(mesh);
    return { group, mesh, plan, s: plan.foot / def.foot };
  }
}
/** The triangles and draws of whatever hangs under `o`. */
export function count(o) {
  let triangles = 0, draws = 0;
  o.traverse((m) => { if (m.isMesh) { const g = m.geometry; triangles += (g.index ? g.index.count : g.attributes.position.count) / 3; draws++; } });
  return { triangles: Math.round(triangles), draws };
}
