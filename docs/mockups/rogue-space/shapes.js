// The shapes of the rogues' littered space and of the Breaking Shore: a rough mockup. Each is drawn once with the ship kit
// and stood many times over (look.js draws a shape as one instanced mesh). A dwelling has its back at z = 0, its front to +z
// and its foot at y = 0. `lamps`: the light it throws about it ([x, y, z, colour, power, reach]), in world units.
import * as THREE from 'three';
import { createRng } from '../../../src/core/rng.js';
import { SLOTS, createKit } from '../../../src/gen/shipkit/kit.js';
import { DRAW_CRUISER } from '../../../src/gen/shipkit/cruisers.js';
import { drawRaider } from '../../../src/gen/shipkit/raiders.js';

export const WARM = 0xff9238, AMBER = 0xffb060, COLD = 0xcfe4ff, HOT = 0xff6a20, TORCH = 0x9fd0ff;
/** How a paint is drawn: 0 plain, 1 in its instance's own tint, 2 a window, 3 hot metal, 4 cloth (5 a washed wall; a quarter more, a hull's skin, painted at its waterline: see geometryOf). */
const KIND = { accent: 1, lamp: 2, fire: 3, fibre: 4 };
const STEEL = { body: 0x98a0a8, accent: 0xffffff, patch: 0xc4c8c8, dark: 0x4a5058, metal: 0xa4a9ae, glass: 0x18242e, soot: 0x1a1a1c, iron: 0x9a5a4a, primer: 0x6a8478, keen: 0xc4c6c4, bar: 0xa04a40, mark: 0xd8b020, heat: 0x5a5054, skin: 0x7a7476 };
/** A capital's frames and decks, in the pale primers they were built in. */
const PRIMED = { ...STEEL, body: 0xdde3e3, iron: 0xb9d6cb, dark: 0x9ab4bc };
const NAVY = {
  compact: { ...STEEL, body: 0x8d9bab, accent: 0x3f6fa0, patch: 0xb4bcc0, dark: 0x3b4654 },
  hegemony: { ...STEEL, body: 0x5d646e, accent: 0xa85e2a, patch: 0x82878c, dark: 0x333943 },
};

/** What the kit drew, as look.js reads it, `unit` world units to one of the kit's; `keep(x, y, z)` false: cut away there. `grain`: how many world units its plates' pattern is across; `line`: a hull's skin, another paint under its waterline; `walls`: a house, its walls washed in colours. */
function geometryOf(draw, { unit = 5, paints = STEEL, keep = null, fine = true, plain = false, grain = 26, line = false, walls = false } = {}) {
  const k = createKit({ fine });
  draw(k);
  let g = k.finish({});
  if (keep) {
    const p = g.attributes.position, left = [], cut = new THREE.BufferGeometry();
    for (let t = 0; t < p.count; t += 3) if (keep(...[0, 1, 2].map((a) => (p.getComponent(t, a) + p.getComponent(t + 1, a) + p.getComponent(t + 2, a)) / 3))) left.push(t);
    for (const [name, a] of Object.entries(g.attributes)) {
      const out = new a.array.constructor(left.length * 3 * a.itemSize);
      left.forEach((t, i) => out.set(a.array.subarray(t * a.itemSize, (t + 3) * a.itemSize), i * 3 * a.itemSize));
      cut.setAttribute(name, new THREE.BufferAttribute(out, a.itemSize));
    }
    g = cut;
  }
  const n = g.attributes.position.count, color = new Float32Array(n * 3), fin = new Float32Array(n * 4), c = new THREE.Color(), { slot, lit, round } = g.attributes;
  for (let i = 0; i < n; i++) {
    const name = SLOTS[slot.getX(i)], skin = line && (name === 'accent' || name === 'patch'), kind = (walls && name === 'body' ? 5 : walls && name === 'patch' ? 5.125 : plain && (name === 'accent' || name === 'lamp') ? 0 : KIND[name] ?? 0) + (skin ? 0.25 : 0);
    c.set(paints[plain && name === 'lamp' ? 'glass' : name] ?? 0xffffff); // no light in a wreck
    color.set([c.r, c.g, c.b], i * 3);
    fin.set([kind, lit ? lit.getX(i) : 1, round.getX(i), grain], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3));
  g.setAttribute('aFin', new THREE.BufferAttribute(fin, 4));
  for (const name of ['slot', 'lit', 'part', 'round', 'uv', 'edge']) g.deleteAttribute(name);
  g.scale(unit, unit, unit);
  return g;
}

const P = { both: false }, TAU = Math.PI * 2;
const box = (k, s, p, paint, o = {}) => k.box(s, p, { paint, ...P, ...o });
const up = (k, x, z, rows, seg = 12) => k.drum([x, 0], rows.map(([y, r, paint]) => [y, r, r, paint]), { both: false, seg, stand: [0, z] });
const round = (k, rows, seg = 18) => k.drum([0, 0], rows.map(([z, r, paint]) => [z, r, r, paint]), { both: false, seg });
const pipe = (k, pts, r, paint = 'metal', seg = 7) => { for (let i = 1; i < pts.length; i++) k.rod(pts[i - 1], pts[i], r, { paint, seg }); };

// ---- capitals: ribs, stringers, decks and what skin is left ----
const FACETS = 20;
let coarse = false; // drawing for far off: the skin and the great frames only
/** The outline of a capital at `a` (0 the crown, clockwise round to 1), its half width 1 and half height 1: a flat keel, full bilges, sides that lean in to a narrow back. */
const outline = (a) => { const t = a * TAU, s = Math.sin(t), c = Math.cos(t), p = (v, e) => Math.sign(v) * Math.abs(v) ** e; return [p(s, 0.62) * (c > 0 ? 1 - 0.34 * c * c : 1), p(c, 0.55)]; };
/**
 * A capital of `long`, `wide` and `high` (kit units), bow at -z, its keel on y = 0. `skin(a, z)`: whether its plating is on
 * there (a round it from the crown, z -0.5 to 0.5); `rib(a, z)`: the same of its frames, one every `step`; `deck(z)`: its
 * decks' heights there (shares of the height), none on side s (1 or -1) where `gap(s, z)`.
 */
function capital(k, { long, wide, high, skin, rib = () => true, deck = () => [], gap = () => false, step = 4, from = -0.5, to = 0.5, engines = true }) {
  const girth = (z) => { const q = z + 0.5; return [(q < 0.3 ? 0.34 + 0.66 * Math.sin((q / 0.3) * 1.57) : 1) * (q > 0.86 ? 1 - (q - 0.86) * 1.3 : 1), (q < 0.24 ? 0.55 + 0.45 * Math.sin((q / 0.24) * 1.57) : 1) * (q > 0.8 ? 1 - (q - 0.8) * 0.7 : 1)]; };
  const at = (a, z, inner = 0) => { const [gw, gh] = girth(z), [x, y] = outline(a), w = (wide / 2) * gw - inner, h = (high / 2) * gh - inner; return [x * w, high * 0.5 * gh + y * h, z * long]; };
  const rows = Math.round(((to - from) * long) / 2), zs = Array.from({ length: rows + 1 }, (_, i) => from + ((to - from) * i) / rows);
  const cell = (i, j) => skin((j + 0.5) / FACETS, (zs[i] + zs[i + 1]) / 2);
  const lap = (i, j) => 0.09 * (((Math.floor(i / 3) * 5 + Math.floor((j % FACETS) / 2) * 3) % 4) / 3);
  const paint = (i, j) => { const b = Math.floor(i / 3), c = Math.floor(j / 2), h = (b * 7 + c * 13) % 17; return h === 0 ? 'dark' : h < 3 ? 'patch' : h < 5 ? 'iron' : 'accent'; };
  k.drape(zs.map((z, i) => Array.from({ length: FACETS + 1 }, (_, j) => at(j / FACETS, z, -lap(i, j)))), { paint: (i, j) => (cell(i, j) ? paint(i, j) : null) });
  if (!coarse) k.turned((p) => p, () => k.drape(zs.map((z) => Array.from({ length: FACETS + 1 }, (_, j) => at(1 - j / FACETS, z, 0.22))), { paint: (i, j) => (cell(i, FACETS - 1 - j) ? 'dark' : null) }));
  // The bow's own end, closed.
  if (from <= -0.5) k.drape([[0, 0], [0.45, 0.016], [0.8, 0.012], [1, 0]].map(([share, out]) => Array.from({ length: FACETS + 1 }, (_, j) => { const [x, y, z] = at(1 - j / FACETS, from), [, m] = at(0.25, from); return [x * share, m + (y - m) * share, z - (share < 1 ? (1 - share) * 0.02 * long + out : 0)]; })), { paint: () => 'accent' });
  const beam = (pts, w, d) => k.drape(pts.map(([o, n]) => [[-w, 0], [w, 0], [w, d], [-w, d], [-w, 0]].map(([z, r]) => [o[0] + (n[0] - o[0]) * r, o[1] + (n[1] - o[1]) * r, o[2] + z])), { paint: (i, j) => (coarse && j !== 2 && j !== 1 ? null : j === 1 || j === 3 ? 'iron' : 'body'), ends: coarse ? false : ['dark', 'dark'] });
  for (let z = Math.ceil((from * long) / step) * step; z <= to * long; z += step) {
    const main = Math.round(z / step) % 3 === 0, thick = main ? 0.34 : 0.2, deep = main ? 1.5 : 0.95, s = z / long, M = coarse ? 20 : 40;
    let run = [];
    for (let i = 0; i <= M; i++) {
      if (rib(i / M, s)) { const o = at(i / M, s, 0.2), n = at(i / M, s, 0.2 + deep); run.push([o, n]); }
      if ((!rib(i / M, s) || i === M) && run.length) { if (run.length > 1) beam(run, thick, 1); run = []; }
    }
  }
  if (!coarse) for (const a of [0.07, 0.17, 0.25, 0.33, 0.42, 0.5, 0.58, 0.67, 0.75, 0.83, 0.93]) for (let i = 0; i < rows; i++) if (rib(a, zs[i]) && rib(a, zs[i + 1])) k.rod(at(a, zs[i], 0.45), at(a, zs[i + 1], 0.45), 0.17, { paint: 'iron', seg: 4, ends: false });
  const by = coarse ? 6 : 2;
  for (let i = 0; i < rows; i += by) for (const share of deck((zs[i] + zs[Math.min(rows, i + 2)]) / 2)) {
    const z = (zs[i] + zs[Math.min(rows, i + 2)]) / 2, y = high * share, [gw] = girth(z), hw = (wide / 2) * gw * Math.min(1, Math.sqrt(Math.max(0, 1 - ((share - 0.5) * 2) ** 6))) - 1.4;
    for (const s of [-1, 1]) { if (gap(s, z)) continue; const w = hw * (0.34 + 0.1 * Math.sin(i * 2.1 + s + share * 9)); if (coarse) { box(k, [w, 0.4, ((to - from) * long * by) / rows - 0.15], [s * (hw - w / 2), y, z * long], 'body', { cut: 0 }); continue; } box(k, [w, 0.26, ((to - from) * long * 2) / rows - 0.15], [s * (hw - w / 2), y, z * long], (i / 2) % 3 ? 'body' : 'iron', { cut: 0 }); box(k, [0.24, 0.5, 2], [s * (hw - w), y + 0.1, z * long], 'dark', { cut: 0 }); if (share > 0.1) k.rod([s * (hw - w + 0.3), y - 0.1, z * long], [s * (hw - 0.2), y - w * 0.75, z * long], 0.2, { paint: 'iron', seg: 5 }); }
  }
  if (engines && to > 0.45) for (const [x, y] of [[-0.5, 0.36], [0.5, 0.36], [0, 0.62], [0, 0.22]]) k.turned(([a, b, c]) => [a + x * wide * 0.5, b + y * high * 0.8, c + long * 0.5 - 0.4], () => round(k, [[-1.6, 1, 'dark'], [0, 1.5, 'metal'], [1.7, 2.1, 'body'], [2.6, 2.3, 'metal'], [2.6, 2.05, 'soot'], [0.6, 1.4, 'soot'], [0, 0.01, 'soot']], 16));
}
/** A capital's towers, guns and hatches, where its back is still whole. */
function topside(k, y, zs) {
  for (const [z, w, h] of zs) {
    k.hull([[z - w * 0.9, w * 0.34, h * 0.5, 0.2, 0, y], [z - w * 0.4, w * 0.5, h * 0.8, 0.2, 0, y], [z + w * 0.3, w * 0.5, h, 0.2, 0, y], [z + w * 0.8, w * 0.36, h * 0.55, 0.2, 0, y]], { section: 'block', paint: 'accent', ends: ['dark', 'dark'] });
    box(k, [w * 0.7, h * 0.34, w * 0.5], [0, y + h * 1.05, z], 'body', { cut: 0.2 }); box(k, [w * 0.74, h * 0.09, w * 0.1], [0, y + h * 1.08, z - w * 0.23], 'glass', { cut: 0 });
    k.rod([w * 0.1, y + h, z + w * 0.2], [w * 0.12, y + h * 2.1, z + w * 0.3], 0.1, { paint: 'dark', seg: 5 }); k.rod([-w * 0.14, y + h, z], [-w * 0.2, y + h * 1.7, z], 0.07, { paint: 'dark', seg: 5 });
  }
}
const wave = (a, z, n = 1) => 0.5 * Math.sin(z * 31 * n + a * 9) + 0.3 * Math.sin(z * 67 * n - a * 21) + 0.2 * Math.sin(a * 53 + z * 13);
/** How far over its keel a place on the outline is, 0 to 1. */
const over = (a) => (outline(a)[1] + 1) / 2;
/** The size a grounded capital is drawn at, in world units (see CAPITALS). */
export const SHIP = Object.freeze({ long: 880, wide: 210, high: 220 });
const BIG = { long: 88, wide: 21, high: 22 };
const CAPITALS = {
  /** Run aground whole but for a few plates. */
  whole: (k) => { capital(k, { ...BIG, skin: (a, z) => !(z < -0.12 && z > -0.2 && a > 0.6 && a < 0.82) && wave(a, z) < 0.78, rib: (a, z) => Math.abs(z + 0.16) < 0.07, step: 4 }); topside(k, 20.8, [[8, 9, 6], [-14, 5, 3], [24, 6, 3.4]]); },
  /** Its back and one side taken off, decks bare. */
  half: (k) => { capital(k, { ...BIG, skin: (a, z) => (over(a) < 0.42 + 0.2 * wave(a, z) + (a > 0.5 ? 0.3 * Math.sin(z * 9 + 1) : 0) || z > 0.33 + 0.05 * wave(a, z)) && wave(a, z, 2) < 0.8, rib: (a, z) => over(a) < 0.86 + 0.24 * Math.sin(z * 23), deck: (z) => (z < -0.4 || z > 0.42 ? [] : [0.2, 0.44, 0.66]), step: 4 }); },
  /** Ribs, keel, and a few plates low down: open right through, from bow to stern. */
  ribs: (k) => capital(k, { ...BIG, from: -0.42, to: 0.4, engines: false, skin: (a, z) => over(a) < 0.16 + 0.22 * Math.max(0, wave(a, z)), rib: (a, z) => { const h = over(a), side = a > 0.5 ? 1 : 0; if (z < -0.15) return h < 0.5 + 0.1 * Math.sin(z * 40 + side); return h < 0.98 - 0.42 * Math.max(0, Math.sin(z * 19 + side * 2)) || (Math.sin(z * 19) < -0.2 && Math.sin(z * 19 + 2) < 0.1); }, step: 4 }),
  /** The one you fly through: ribs closed overhead, its skin in tatters, ledges down both walls, its right side broken open amidships. */
  nave: (k) => capital(k, { ...BIG, from: -0.46, to: 0.42, engines: false, skin: (a, z) => !broken(a, z) && over(a) > 0.02 && wave(a, z) < (over(a) > 0.8 ? -0.42 : over(a) > 0.5 ? 0.02 : 0.42), rib: (a, z) => !broken(a, z), deck: (z) => (Math.abs(z) > 0.4 ? [] : [0.3, 0.52]), gap: (s, z) => s > 0 && Math.abs(z + 0.13) < 0.13, step: 4 }),
};
/** Where the nave's side is broken out (+x). */
const broken = (a, z) => a > 0.1 && a < 0.42 && Math.abs(z + 0.13) < 0.1 + 0.02 * Math.sin(a * 40);

// ---- what they were cut into, adrift ----
const cut = (from, to, o) => (k) => k.turned(([x, y, z]) => [x, y - 9, z - ((from + to) / 2) * 60], () => capital(k, { long: 60, wide: 20, high: 18, from, to, step: 3, engines: false, skin: () => true, ...o }));
const rag = (z, end, a, n) => Math.abs(z - end) > 0.018 + 0.03 * Math.abs(wave(a, n));
const LITTER = {
  /** A ring of a capital's hull, sawn off at both ends, its decks open to the sky. */
  slice: cut(-0.13, 0.13, { skin: (a, z) => rag(z, -0.13, a, 1) && rag(z, 0.13, a, 2) && wave(a, z) < 0.74, deck: () => [0.26, 0.5, 0.74] }),
  /** A bow, sawn off behind. */
  bow: cut(-0.5, -0.24, { skin: (a, z) => rag(z, -0.24, a, 3), deck: () => [0.4, 0.66] }),
  /** One flank, its frames still on it. */
  flank: cut(-0.2, 0.16, { skin: (a, z) => a > 0.1 && a < 0.42 && rag(z, -0.2, a, 4) && rag(z, 0.16, a, 5) && wave(a, z) < 0.6, rib: (a) => a > 0.05 && a < 0.47 }),
  /** Frames with nothing on them. */
  cage: cut(-0.16, 0.14, { skin: () => false, rib: (a, z) => a > 0.2 - 0.1 * Math.sin(z * 30) && a < 0.92 }),
  /** An engine block pulled out whole: four bells and their feeds. */
  engines(k) { box(k, [9, 7, 5], [0, 0, -3], 'iron', { cut: 1.2, nose: [0.7, 0.7] }); box(k, [9.6, 1.2, 3], [0, 0, -2.6], 'accent', { cut: 0.3 }); for (const [x, y] of [[-2.4, 1.8], [2.4, 1.8], [-2.4, -1.8], [2.4, -1.8]]) { k.turned(([a, b, c]) => [a + x, b + y, c], () => { round(k, [[-1, 1.2, 'dark'], [0, 1.3, 'metal'], [0.6, 1.1, 'dark'], [2.4, 1.75, 'body'], [4.4, 2.15, 'metal'], [4.6, 2.15, 'dark'], [4.6, 1.95, 'soot'], [2, 1.4, 'soot'], [0.8, 0.01, 'soot']], 16); for (const z of [1.2, 2.4, 3.4]) { const R = 1.3 + z * 0.19; round(k, [[z, R, 'dark'], [z, R + 0.14, 'iron'], [z + 0.2, R + 0.18, 'dark'], [z + 0.2, R, 'dark']], 16); } }); pipe(k, [[x * 1.5, y * 1.5, -5], [x * 1.75, y * 1.6, -1], [x * 1.2, y * 1.3, 0.8]], 0.2); } pipe(k, [[-1, 3.4, -6.5], [1, 4, -4], [3, 3.6, -1]], 0.3, 'body'); },
  /** A torn sheet of plating, bent, its stiffeners behind. */
  plate(k) {
    const r = createRng(3), N = 9, M = 6;
    const at = (i, j, off) => { const u = i / N - 0.5, v = j / M - 0.5, e = i === 0 || i === N ? 0.07 * Math.sin(j * 7.3 + i) : 0, f = j === 0 || j === M ? 0.08 * Math.sin(i * 5.1 + j) : 0; return [(u + e) * 9, (v + f) * 5.5, 3.6 * u * u + 0.5 * Math.sin(v * 5 + u * 3) + off]; };
    for (const off of [0, 0.16]) k.drape(Array.from({ length: N + 1 }, (_, i) => Array.from({ length: M + 1 }, (_, j) => at(i, j, off))), { paint: (i, j) => ((i * 3 + j * 5) % 13 === 0 ? 'dark' : off ? 'accent' : 'iron'), way: [0, 0, off ? 1 : -1] });
    for (const j of [1, 2, 3, 4, 5]) for (let i = 0; i < N; i++) if (r.chance(0.85)) k.rod(at(i, j, -0.16), at(i + 1, j, -0.16), 0.13, { paint: 'dark', seg: 4 });
    for (const i of [2, 5, 7]) pipe(k, Array.from({ length: M + 1 }, (_, j) => at(i, j, -0.3)), 0.1, 'iron', 4);
  },
  girder(k) { const e = (x, y, z) => [x, y + 0.02 * x * x, z]; for (const [y, z] of [[0.7, 0.7], [-0.7, 0.7], [0, -0.7]]) pipe(k, Array.from({ length: 8 }, (_, i) => e(-7 + i * 2, y, z)), 0.15, y ? 'iron' : 'dark', 5); for (let i = 0; i < 9; i++) { const x = -6.6 + i * 1.5, y = i % 2 ? 0.7 : -0.7; k.rod(e(x, y, 0.7), e(x + 1.5, -y, 0.7), 0.08, { paint: 'iron', seg: 4 }); k.rod(e(x, y, 0.7), e(x + 0.75, 0, -0.7), 0.08, { paint: 'dark', seg: 4 }); } },
  tank(k) { round(k, [[-4, 0.01, 'patch'], [-3.8, 0.8, 'patch'], [-3.2, 1.4, 'accent'], [-1, 1.5, 'patch'], [1.6, 1.5, 'accent'], [3.2, 1.4, 'patch'], [3.8, 0.8, 'patch'], [4, 0.01, 'patch']], 22); for (const z of [-2.6, 0, 2.6]) round(k, [[z, 1.4, 'dark'], [z, 1.65, 'iron'], [z + 0.3, 1.65, 'dark'], [z + 0.3, 1.4, 'dark']], 22); pipe(k, [[1.1, 1.2, -3], [1.2, 1.3, 3], [0.4, 1.9, 3.3]], 0.14); for (const s of [-1, 1]) box(k, [0.4, 0.5, 6.4], [s * 1.1, -1.5, 0], 'dark'); },
  /** Cargo blocks still lashed in their stack. */
  cargo(k) {
    const r = createRng(9);
    [[0, 0, 0, 'accent'], [0.1, 1.55, 0.3, 'iron'], [2, 0, 0.4, 'patch'], [1.9, 1.55, -0.2, 'accent'], [1.1, 3.1, 0.1, 'body']].forEach(([x, y, z, paint]) => {
      const rot = [0, r.range(-0.1, 0.1), r.range(-0.04, 0.04)]; box(k, [1.75, 1.45, 4.6], [x, y, z], paint, { cut: 0.05, rot });
      for (let i = 0; i < 9; i++) box(k, [1.9, 1.25, 0.16], [x, y, z - 2 + i * 0.5], paint, { cut: 0, rot: [0, 0, rot[2]] });
      for (const e of [-1, 1]) box(k, [1.5, 1.2, 0.08], [x, y, z + e * 2.33], 'dark', { cut: 0.02, rot });
    });
  },
  /** Cable off a drum, in loose turns, an end trailing. */
  cable(k) { const n = 74, at = (i) => { const a = i * 0.52, R = 2.3 + 0.35 * Math.sin(i * 0.37) + (i > 62 ? (i - 62) * 0.5 : 0); return [Math.cos(a) * R, Math.sin(a) * R * 0.92, (i / n - 0.5) * 4 + 0.4 * Math.sin(i * 0.9) + (i > 62 ? (i - 62) * 0.25 : 0)]; }; pipe(k, Array.from({ length: n }, (_, i) => at(i)), 0.17, 'dark', 6); round(k, [[-1.9, 1.5, 'iron'], [-1.9, 1.7, 'iron'], [-1.7, 1.7, 'accent'], [-1.7, 0.9, 'dark'], [1.4, 0.9, 'dark'], [1.4, 1.7, 'accent'], [1.6, 1.7, 'iron'], [1.6, 0.01, 'iron']], 16); },
  pipes(k) { const r = createRng(6); for (let i = 0; i < 11; i++) { const a = i * 2.4, R = 0.42 * Math.sqrt(i), l = r.range(3.4, 6), z = r.range(-1.4, 1.4); k.turned(([x, y, zz]) => [x + Math.cos(a) * R * 1.4, y + Math.sin(a) * R * 1.4, zz + z], () => round(k, [[-l, 0.46, 'dark'], [-l, 0.52, i % 3 ? 'iron' : 'accent'], [l, 0.52, 'dark'], [l, 0.42, 'soot'], [-l, 0.4, 'soot']], 10)); } for (const z of [-1.8, 1.8]) round(k, [[z, 2.2, 'dark'], [z, 2.45, 'metal'], [z + 0.3, 2.45, 'dark'], [z + 0.3, 2.2, 'dark']], 16); },
};

// ---- the slums ----
let pane = 0;
/** One lit window, told apart from every other so that some stay dark. */
const window_ = (k, p, w = 0.32, h = 0.26, rot = null) => { box(k, [w + 0.12, h + 0.12, 0.06], p, 'dark', { cut: 0, rot }); k.tag((pane = (pane % 60) + 1), () => box(k, [w, h, 0.09], [p[0], p[1], p[2] + 0.015], 'lamp', { cut: 0, rot })); };
const row = (k, x0, x1, y, z, n) => { for (let i = 0; i < n; i++) window_(k, [x0 + ((x1 - x0) * (i + 0.5)) / n, y, z]); };
const patches = (k, r, w, y0, y1, z, n) => { for (let i = 0; i < n; i++) box(k, [r.range(0.5, 1.1), r.range(0.4, 0.8), 0.05], [r.range(-w / 2 + 0.4, w / 2 - 0.4), r.range(y0, y1), z + r.range(0, 0.02)], r.pick(['iron', 'patch', 'accent', 'dark', 'primer']), { cut: 0.02, rot: [0, 0, r.range(-0.14, 0.14)] }); };
const awning = (k, x, y, z, w, d) => k.tag((pane = (pane % 60) + 1), () => k.drape([0, 1, 2].map((i) => Array.from({ length: 5 }, (_, j) => [x + (j / 4 - 0.5) * w, y - (i / 2) * d * 0.42 - 0.12 * Math.sin((j / 4) * Math.PI) * (i / 2), z + (i / 2) * d])), { paint: 'fibre', way: [0, 1, 0.3] }));
const struts = (k, w, d, drop) => { for (const x of [-w * 0.38, w * 0.38]) k.rod([x, -0.1, d * 0.9], [x, -drop, 0], 0.1, { paint: 'iron', seg: 5 }); };
const mast = (k, x, y, z, h) => { k.rod([x, y, z], [x + 0.04, y + h, z], 0.05, { r1: 0.02, paint: 'dark', seg: 4 }); for (let i = 1; i < 3; i++) k.rod([x - 0.3, y + h * (0.45 + i * 0.16), z], [x + 0.3, y + h * (0.47 + i * 0.16), z], 0.02, { paint: 'metal', seg: 3 }); };
const rail = (k, x0, x1, y, z) => { k.rod([x0, y + 0.42, z], [x1, y + 0.42, z], 0.03, { paint: 'metal', seg: 3 }); const n = Math.round((x1 - x0) / 1.1); for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; k.rod([x, y, z], [x, y + 0.42, z], 0.025, { paint: 'metal', seg: 3 }); } };
const stackpipe = (k, x, z, y0, y1, r = 0.22) => up(k, x, z, [[y0, r, 'iron'], [y1, r * 0.85, 'soot'], [y1, r * 1.2, 'dark'], [y1 + 0.2, r * 1.2, 'dark'], [y1 + 0.2, 0.01, 'soot']], 7);
const roof = (k, w, d, y, z, lean, paint = 'accent') => { const n = Math.round(w / 0.3); k.drape([0, 1].map((i) => Array.from({ length: n * 2 + 1 }, (_, j) => [(j / (2 * n) - 0.5) * w, y - i * lean + (j % 2) * 0.09, z + (i - 0.5) * d])), { paint, way: [0, 1, 0] }); };
const SLUM = {
  /** Storeys pushed out over one another, each its own scrap. */
  stack(k) {
    const r = createRng(11); let y = 0;
    [[4.4, 1.7, 2.6], [3.7, 1.5, 3.2], [4.1, 1.35, 2.3], [2.2, 1.2, 1.8]].forEach(([w, h, d], i) => {
      const x = [0, 0.35, -0.4, 0.7][i], rot = [0, [0.02, -0.07, 0.06, -0.12][i], [0, 0.02, -0.025, 0.04][i]];
      box(k, [w, h, d], [x, y + h / 2, d / 2], ['body', 'accent', 'iron', 'patch'][i], { cut: 0.12, rot }); box(k, [w + 0.35, 0.12, d + 0.35], [x, y, d / 2 + 0.1], 'dark', { cut: 0.03, rot });
      row(k, x - w * 0.38, x + w * 0.38, y + h * 0.56, d + 0.04, [4, 3, 4, 2][i]);
      if (i < 3) { patches(k, r, w, y + 0.3, y + h - 0.3, d + 0.02, 2); awning(k, x + r.range(-0.6, 0.6), y + h * 0.95, d + 0.05, 1.6, 0.8); }
      y += h;
    });
    box(k, [1.5, 0.1, 1.5], [0.7, y + 0.05, 0.9], 'dark', { rot: [0.15, 0, 0.1] }); mast(k, 0.2, y, 0.6, 2.2); pipe(k, [[-2.3, 0.2, 0.6], [-2.35, 3.6, 0.6], [-2.1, 4.9, 0.7]], 0.12, 'iron', 5); stackpipe(k, -1.2, 0.7, 4.4, 6.2); struts(k, 4.2, 2.6, 2.4);
  },
  /** A length of some ship's hull, laid down and lived in. */
  fuselage(k) {
    const R = 1.7;
    k.turned(([x, y, z]) => [z - 4, y + R + 0.2, x + 1.75], () => { round(k, [[0.2, 0.01, 'soot'], [0.2, R * 0.9, 'dark'], [0, R * 0.92, 'metal'], [0, R, 'body'], [2.6, R, 'accent'], [3.6, R, 'body'], [7.4, R * 0.96, 'patch'], [8, R * 0.86, 'iron'], [8, 0.01, 'iron']], 16); for (const z of [0.9, 3.7, 6.6]) round(k, [[z, R, 'dark'], [z, R + 0.12, 'dark'], [z + 0.16, R + 0.12, 'dark'], [z + 0.16, R, 'dark']], 16); });
    for (let i = 0; i < 7; i++) window_(k, [-3.2 + i * 1.02, 2.35, 3.42], 0.42, 0.42); for (let i = 0; i < 4; i++) window_(k, [-2.6 + i * 1.5, 1.25, 3.35], 0.3, 0.2);
    box(k, [7.6, 0.12, 1.6], [0, 0.35, 3.4], 'dark'); rail(k, -3.8, 3.8, 0.42, 4.15); box(k, [2.2, 1.1, 1.5], [1.6, 4.0, 1.7], 'iron', { rot: [0, 0.12, 0.03] }); row(k, 0.8, 2.4, 4.05, 2.5, 3); awning(k, -1.6, 3.7, 2.3, 2.2, 1.2); mast(k, 2.4, 4.5, 1.5, 1.8); stackpipe(k, -3, 1.4, 3, 5.4); struts(k, 6.6, 3.8, 2.6);
  },
  /** A fuel tank stood on end, galleries round it. */
  tower(k) {
    up(k, 0, 2, [[-0.6, 0.6, 'dark'], [0, 1.5, 'iron'], [0.5, 1.7, 'body'], [2.6, 1.7, 'accent'], [3.6, 1.7, 'body'], [6.4, 1.7, 'patch'], [7.4, 1.35, 'patch'], [8, 0.6, 'dark'], [8.4, 0.5, 'dark'], [8.4, 0.01, 'dark']], 16);
    for (const y of [1.9, 4.5]) up(k, 0, 2, [[y, 1.7, 'dark'], [y, 2.45, 'dark'], [y + 0.12, 2.45, 'dark'], [y + 0.12, 1.7, 'dark']], 16);
    for (const [y, n, off] of [[1.2, 6, 0], [2.9, 7, 0.3], [5.3, 7, 0.1]]) for (let i = 0; i < n; i++) { const a = off + (i / n) * TAU; if (Math.sin(a) < -0.75) continue; k.turned(([x, yy, z]) => [Math.cos(a) * (1.7 + z) - Math.sin(a) * x, yy, 2 + Math.sin(a) * (1.7 + z) + Math.cos(a) * x], () => window_(k, [0, y, 0.02])); }
    box(k, [1.9, 1.3, 1.6], [1.7, 5.3, 2.4], 'iron', { rot: [0, 0.3, 0] }); awning(k, 0, 3.7, 3.7, 1.8, 1); mast(k, 0, 8.3, 2, 2.6); pipe(k, [[-1.5, -0.4, 1.2], [-1.75, 6.6, 1.2], [-0.8, 7.7, 1.6]], 0.13, 'iron', 5); struts(k, 3, 2.6, 2);
  },
  /** A long low row under one patched roof, its fronts open and lit. */
  terrace(k) {
    const r = createRng(5);
    box(k, [9, 1.9, 2.6], [0, 0.95, 1.3], 'body', { cut: 0.08 }); box(k, [9.4, 0.14, 3.6], [0, 0, 1.8], 'dark', { cut: 0.03 });
    [-3.5, -1.2, 1.1, 3.4].forEach((x, i) => { box(k, [1.7, 1.25, 0.1], [x, 0.75, 2.6], 'dark', { cut: 0.02 }); k.tag(70 + i, () => box(k, [1.5, 1.05, 0.12], [x, 0.75, 2.62], 'lamp', { cut: 0 })); box(k, [1.4, 0.35, 0.3], [x, 0.3, 2.8], r.pick(['iron', 'patch']), { cut: 0.03 }); awning(k, x, 1.75, 2.65, 1.9, 1.05); });
    roof(k, 9.3, 3.1, 2.3, 1.45, 0.4); box(k, [3, 1.3, 2], [-2, 2.9, 1.1], 'iron', { rot: [0, 0.05, 0.02] }); row(k, -3.2, -0.8, 2.95, 2.13, 4); roof(k, 3.4, 2.4, 3.8, 1.1, 0.35, 'patch'); stackpipe(k, 1.6, 0.8, 2, 4.2); stackpipe(k, 3.6, 0.8, 2, 3.8); patches(k, r, 8.5, 0.5, 1.6, 2.62, 3); struts(k, 8.4, 3.4, 2.4);
  },
  /** An engine's bell turned on its side: a smelter's mouth, its fire lit. */
  forge(k) {
    k.turned(([x, y, z]) => [x, y + 2.3, z], () => { round(k, [[0, 1.1, 'dark'], [0.8, 1.2, 'metal'], [1.6, 1.5, 'iron'], [3, 2.05, 'body'], [4.4, 2.35, 'metal'], [4.6, 2.35, 'dark'], [4.6, 2.15, 'soot'], [3, 1.85, 'soot'], [2.4, 1.6, 'fire'], [2, 0.01, 'fire']], 20); for (const z of [1.7, 2.6, 3.6]) { const R = 1.5 + (z - 1.6) * 0.33; round(k, [[z, R, 'dark'], [z, R + 0.16, 'iron'], [z + 0.2, R + 0.22, 'dark'], [z + 0.2, R, 'dark']], 20); } });
    box(k, [5.4, 0.18, 5.2], [0, -0.1, 2.6], 'dark'); for (const s of [-1, 1]) for (const z of [2.2, 3.8]) box(k, [0.4, 1.9, 0.5], [s * 2, 0.8, z], 'iron', { rot: [0, 0, s * 0.4] });
    box(k, [2.2, 1.6, 1.8], [3.1, 0.8, 1.4], 'accent', { rot: [0, 0.1, 0] }); row(k, 2.3, 3.9, 0.95, 2.4, 2); stackpipe(k, 1.2, 0.8, 3.6, 7.6, 0.34); pipe(k, [[-2.6, 0, 1], [-2.6, 3.4, 1], [-1.2, 3.9, 1]], 0.18); struts(k, 5, 4.6, 3);
  },
  /** A thin crooked house, a watch room at its head. */
  spire(k) {
    let y = 0;
    for (const [w, h, x, a, p] of [[2.4, 2, 0, 0, 'body'], [2, 2.1, 0.2, 0.08, 'accent'], [2.2, 1.7, -0.1, -0.06, 'patch'], [1.6, 2, 0.15, 0.1, 'iron']]) { box(k, [w, h, w * 0.9], [x, y + h / 2, 1.3], p, { cut: 0.22, rot: [0, a * 2, a * 0.4] }); row(k, x - w * 0.3, x + w * 0.3, y + h * 0.6, 1.3 + w * 0.47, 2); box(k, [w + 0.3, 0.1, w * 0.9 + 0.3], [x, y, 1.3], 'dark', { cut: 0.02, rot: [0, a * 2, 0] }); y += h; }
    up(k, 0.1, 1.3, [[y, 0.8, 'dark'], [y + 0.2, 1.5, 'metal'], [y + 0.5, 1.6, 'body'], [y + 0.6, 1.55, 'lamp'], [y + 1.15, 1.45, 'dark'], [y + 1.3, 1.7, 'iron'], [y + 1.9, 0.4, 'dark'], [y + 2.1, 0.01, 'dark']], 12); mast(k, 0.1, y + 1.9, 1.3, 2.2); awning(k, 0, 1.9, 2.4, 1.6, 0.9); struts(k, 2.4, 2.2, 2.2);
  },
};
const LIGHT = { stack: [[1, 9, 22, WARM, 2.2, 60], [-3, 26, 20, AMBER, 1.4, 46]], fuselage: [[-6, 11, 26, WARM, 2.2, 62]], tower: [[0, 14, 28, AMBER, 1.8, 56]], terrace: [[-14, 5, 22, WARM, 2.2, 52], [12, 5, 22, AMBER, 2.2, 52]], forge: [[0, 12, 36, HOT, 2.6, 90]], spire: [[0, 46, 18, WARM, 2.4, 66], [0, 10, 18, WARM, 1.4, 44]] };

/** Something small hung out, each piece its own colour. */
const hung = (k, p, w, h, rot = null) => k.tag((pane = (pane % 60) + 1), () => box(k, [w, h, 0.05], p, 'fibre', { cut: 0, rot }));
const CLOTHS = {
  /** Washing on a line between two poles. */
  washing(k) { const r = createRng(21), y = (x) => 4 - 0.55 * (1 - (x / 5) ** 2); for (const s of [-1, 1]) k.rod([s * 5, -0.6, 0], [s * 5.05, 4.3, 0], 0.08, { paint: 'dark', seg: 5 }); for (let x = -5; x < 5; x += 2) k.rod([x, y(x), 0], [x + 2, y(x + 2), 0], 0.025, { paint: 'dark', seg: 3 }); for (let x = -4.3; x < 4.3;) { const w = r.range(0.6, 1.3), h = r.range(0.8, 1.9); hung(k, [x + w / 2, y(x + w / 2) - h / 2, 0], w, h, [r.range(-0.25, 0.25), 0, 0]); x += w + r.range(0.12, 0.4); } },
  /** Flags on a line, slung from wall to wall: 16 across. */
  bunting(k) { const y = (x) => -1.5 * (1 - (x / 8) ** 2); for (let i = 0; i < 32; i++) { const x = -8 + i * 0.5; k.rod([x, y(x), 0], [x + 0.5, y(x + 0.5), 0], 0.02, { paint: 'dark', seg: 3 }); if (i % 3) hung(k, [x + 0.25, y(x) - 0.27, 0], 0.36, 0.5, [0.2 * Math.sin(i * 2.3), 0, 0]); } },
  /** A great sheet stretched over a market, on four poles. */
  canopy(k) { for (const x of [-4, 4]) for (const z of [-3, 3]) k.rod([x, -0.5, z], [x, 3 + 0.4 * Math.sin(x + z), z], 0.09, { paint: 'dark', seg: 5 }); k.tag((pane = (pane % 60) + 1), () => k.drape(Array.from({ length: 6 }, (_, i) => Array.from({ length: 7 }, (_, j) => { const u = i / 2.5 - 1, v = j / 3 - 1; return [v * 4.3, 2.4 + 0.75 * Math.max(u * u, v * v) ** 1.5 + 0.35 * Math.sin(v * 4 + u) * 0.4, u * 3.3]; })), { paint: 'fibre', way: [0, 1, 0] })); for (let i = 0; i < 5; i++) hung(k, [-3 + i * 1.5, 0.5, 1.2 * Math.sin(i * 2.2)], 1.1, 0.8, [1.3, i, 0]); },
  /** A small boat, its nose up, a sheet over its back. */
  boat(k) { box(k, [2, 1.1, 6.4], [0, 0.35, 0], 'accent', { nose: [0.15, 1], tail: [0.8, 0.9], cut: 0.3 }); box(k, [1.7, 0.1, 5], [0, 0.92, 0.3], 'iron', { nose: [0.4, 1] }); box(k, [1.2, 1, 1.4], [0, 1.4, 1.3], 'body', { cut: 0.1 }); box(k, [1.26, 0.35, 1.1], [0, 1.6, 1.2], 'glass', { cut: 0 }); awning(k, 0, 2.1, -1.5, 1.7, 2); k.rod([0, 1, -0.4], [0, 3.6, -0.4], 0.05, { paint: 'dark', seg: 4 }); hung(k, [0.4, 3.3, -0.4], 0.8, 0.5); },
};

const WORKS = {
  /** 40 long, four chords: what cranes are made of. */
  truss(k) { const w = 0.6; for (const [x, y] of [[-w, -w], [w, -w], [w, w], [-w, w]]) k.rod([x, y, 0], [x, y, 8], 0.1, { paint: 'accent', seg: 4 }); for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1; for (const f of [-w, w]) { k.rod([f, -w * s, i], [f, w * s, i + 1], 0.055, { paint: 'accent', seg: 3 }); k.rod([-w * s, f, i], [w * s, f, i + 1], 0.055, { paint: 'accent', seg: 3 }); } } },
  chimney(k) { up(k, 0, 0, [[0, 1.5, 'iron'], [1, 1.2, 'body'], [6, 0.95, 'accent'], [7, 0.93, 'body'], [13, 0.75, 'soot'], [15, 0.72, 'soot'], [15, 0.95, 'dark'], [15.6, 0.95, 'dark'], [15.6, 0.7, 'soot'], [14.8, 0.6, 'fire'], [14.6, 0.01, 'fire']], 14); for (const y of [3, 6.4, 9.8]) up(k, 0, 0, [[y, 1, 'dark'], [y, 1.3, 'dark'], [y + 0.12, 1.3, 'dark'], [y + 0.12, 0.9, 'dark']], 14); pipe(k, [[1.5, 0, 0.3], [1.2, 9, 0.3]], 0.12); },
  /** A winch house: a great drum of chain between two cheeks. */
  winch(k) { for (const s of [-1, 1]) k.sheet([[-2.6, 0], [2.6, 0], [1.2, 4], [-1.2, 4]].map(([a, b]) => [a, b]), s * 2, 0.5, { paint: 'accent', both: false, rot: [0, 0, Math.PI / 2], pivot: [0, 0, 0] }); k.turned(([x, y, z]) => [z, y + 2.4, x], () => { round(k, [[-2, 0.01, 'dark'], [-2, 2.2, 'dark'], [-1.8, 2.2, 'iron'], [-1.8, 1.4, 'iron'], [1.8, 1.4, 'iron'], [1.8, 2.2, 'dark'], [2, 2.2, 'dark'], [2, 0.01, 'dark']], 18); for (let i = 0; i < 6; i++) round(k, [[-1.7 + i * 0.58, 1.4, 'dark'], [-1.55 + i * 0.58, 1.75, 'metal'], [-1.3 + i * 0.58, 1.75, 'dark'], [-1.15 + i * 0.58, 1.4, 'dark']], 14); }); box(k, [3, 2.2, 2.6], [4.2, 1.1, 0], 'body'); box(k, [6.4, 0.5, 6], [0.6, 0.1, 0], 'dark'); row(k, 3.2, 5.2, 1.3, 1.34, 3); },
  link(k) { const n = 8; for (let i = 0; i < n; i++) { const p = (j) => { const a = (j / n) * TAU; return [Math.cos(a) * 0.55, 0, Math.sin(a) * 1.05]; }; k.rod(p(i), p(i + 1), 0.24, { paint: i % 3 ? 'iron' : 'dark', seg: 5 }); } },
  magnet(k) { up(k, 0, 0, [[-1.4, 0.01, 'dark'], [-1.4, 3.2, 'dark'], [-0.9, 3.4, 'mark'], [-0.2, 3.4, 'iron'], [0.3, 2.6, 'body'], [1, 1.1, 'dark'], [1.4, 0.01, 'dark']], 22); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; k.rod([Math.cos(a) * 2.6, 0.2, Math.sin(a) * 2.6], [0, 3.6, 0], 0.12, { paint: 'dark' }); } },
  lamp(k) { k.rod([0, 0, 0], [0, 9, 0], 0.14, { r1: 0.09, paint: 'dark', seg: 5 }); box(k, [1.6, 0.5, 0.5], [0, 9, 0.2], 'dark'); k.tag(92, () => box(k, [1.4, 0.34, 0.2], [0, 8.95, 0.45], 'lamp', { cut: 0 })); },
};

const ragged = (x, y) => 0.5 * Math.sin(x * 2.3 + y) + 0.35 * Math.sin(y * 4.1 - x * 1.3);
let made = null;
/** `g` without its small loose pieces, those under `share` of it across: what nobody can tell from far off. */
function bare(g, share) {
  const p = g.attributes.position, n = p.count, ids = new Map(), of = new Uint32Array(n), up_ = [], find = (a) => { while (up_[a] !== a) a = up_[a] = up_[up_[a]]; return a; };
  for (let i = 0; i < n; i++) { const k = `${p.getX(i).toFixed(2)},${p.getY(i).toFixed(2)},${p.getZ(i).toFixed(2)}`; let id = ids.get(k); if (id === undefined) { ids.set(k, (id = up_.length)); up_.push(id); } of[i] = id; }
  for (let t = 0; t < n; t += 3) { const a = find(of[t]); up_[find(of[t + 1])] = a; up_[find(of[t + 2])] = find(a); }
  const boxes = new Map(), v = new THREE.Vector3(), left = [];
  for (let i = 0; i < n; i++) { const a = find(of[i]); if (!boxes.has(a)) boxes.set(a, new THREE.Box3()); boxes.get(a).expandByPoint(v.fromBufferAttribute(p, i)); }
  g.computeBoundingSphere(); const least = g.boundingSphere.radius * 2 * share, out = new THREE.BufferGeometry();
  for (let t = 0; t < n; t += 3) if (boxes.get(find(of[t])).getSize(v).length() > least) left.push(t);
  for (const [name, a] of Object.entries(g.attributes)) { const w = a.itemSize * 3, b = new a.array.constructor(left.length * w); left.forEach((t, i) => b.set(a.array.subarray(t * a.itemSize, t * a.itemSize + w), i * w)); out.setAttribute(name, new THREE.BufferAttribute(b, a.itemSize)); }
  return out;
}
/** Every shape by name: { geometry, lamps }, and `plain`: the same drawn cheap, for far off. */
export function shapes() {
  if (made) return made;
  made = {};
  const put = (name, draw, o, lamps = []) => { const geometry = geometryOf(draw, o); coarse = true; const cheap = geometryOf(draw, { ...o, fine: false }); coarse = false; made[name] = { geometry, plain: bare(cheap, SLUM[name] ? 0.27 : name === 'cargo' ? 0.4 : 0.24), lamps }; };
  for (const [n, draw] of Object.entries(SLUM)) put(n, draw, { grain: 18, walls: true, paints: { ...STEEL, iron: 0x8c9aa0 } }, LIGHT[n]);
  for (const [n, draw] of Object.entries({ ...WORKS, ...CLOTHS })) put(n, draw, { grain: 18, walls: n === 'boat', unit: n === 'bunting' ? 10 : 5 });
  for (const [n, draw] of Object.entries(CAPITALS)) put(n, draw, { unit: 10, grain: 90, line: true, paints: PRIMED });
  for (const [n, draw] of Object.entries(LITTER)) put(n, draw, /^(slice|bow|flank|cage)$/.test(n) ? { unit: 9, grain: 70, line: true, paints: PRIMED } : { grain: 30, paints: { ...STEEL, iron: 0x8f8580 } });
  const hull = (name, draw, unit, paints, keep) => put(name, draw, { unit, paints, keep, plain: true, fine: false, grain: 60 });
  hull('vigil', DRAW_CRUISER.vigil, 8, NAVY.compact, (x, y, z) => z < 4 + ragged(x, y));
  hull('bombard', DRAW_CRUISER.bombard, 10, NAVY.hegemony, (x, y, z) => z > -6 + ragged(x, y));
  hull('tanker', (k) => drawRaider(k, { role: 'freighter', side: 'hegemony', alt: false }), 9, NAVY.hegemony, (x, y, z) => z < 3 + ragged(x, y) || Math.abs(x) < 0.7);
  hull('train', (k) => drawRaider(k, { role: 'freighter', side: 'compact', alt: true }), 9, NAVY.compact, (x, y, z) => !(x > 1 && z > -4 && z < 5));
  return made;
}
/** A place on a grounded capital's inside wall: `share` of its height up, `z` along it (-0.5 to 0.5), side 1 or -1. */
export function wallAt(share, z, side) {
  let best = 0.25, off = 9;
  for (let a = 0.02; a < 0.5; a += 0.005) { const d = Math.abs(over(a) - share); if (d < off) { off = d; best = a; } }
  const q = z + 0.5, gw = (q < 0.3 ? 0.34 + 0.66 * Math.sin((q / 0.3) * 1.57) : 1) * (q > 0.86 ? 1 - (q - 0.86) * 1.3 : 1);
  return [side * outline(best)[0] * (SHIP.wide / 2) * gw, share * SHIP.high, z * SHIP.long];
}
