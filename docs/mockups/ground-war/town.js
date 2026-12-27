// The siege's two towns, one a navy, for the pictures and the measuring only (docs/superpowers/specs/2026-12-26-ground-war-design.md, section 5): walls with
// bastions, gatehouse, gun towers, terraces of houses, keep and hall, drawn with Cairn's kit (src/render/base). Its own frame: x across, y up, z inward; the
// attacker stands at -z; the origin is the ground at the gate. A building faces +z of the frame it is put down in.
import * as THREE from 'three';
import { KIND, SECTION, TAU, createSoup, paint } from '../../../src/render/base/soup.js';
import { hash } from '../../../src/render/base/parts.js';
import { createShade } from '../../../src/render/base/shade.js';

/** A soup whose boxes, where they stand clear of the ground, have an underside too. */
function closedSoup() {
  const s = createSoup(), { box } = s;
  s.box = ([w, h, l], [x, y, z], p, o = {}) => { box([w, h, l], [x, y, z], p, o); if (y < 0.6) return; const a = w / 2, b = l / 2, c = Math.min(o.cut ?? 0, a * 0.9, b * 0.9); s.fan((c ? [[a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c], [-a + c, b], [a - c, b], [a, b - c]] : [[a, -b], [-a, -b], [-a, b], [a, b]]).map(([u, v]) => [x + u, y, z + v]), p); };
  return s;
}
const both = (c, at, yaw, draw, size = 1) => c.s.stand(at, yaw, () => c.glow.stand(at, yaw, draw, size), size);
const mix = (a, b, t) => a + (b - a) * t, lamp = (r, g, b) => [r, g, b, KIND.light], pick = (list, k) => list[Math.floor(k * list.length) % list.length];
const noise = (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b); return mix(mix(hash(i, j), hash(i + 1, j), p), mix(hash(i, j + 1), hash(i + 1, j + 1), p), q); };
const PAINTS = {
  hegemony: {
    wall: paint(0xa3a4a6, 'plate'), hull: paint(0x666a72, 'plate'), trim: paint(0xc4c4c2, 'plate'), dark: paint(0x2b2e34, 'fine'), black: paint(0x131316), steel: paint(0x6f747b, 'fine'), windows: paint(0x74767b, 'windows'), dusk: paint(0x6d7078, 'windows'),
    flank: [paint(0x9a9b9d, 'windows'), paint(0x7b7e86, 'windows'), paint(0xa08c78, 'windows'), paint(0x8f6450, 'windows')], shell: [paint(0x9a9b9d, 'plate'), paint(0x7b7e86, 'plate'), paint(0xa08c78, 'plate'), paint(0x935a42, 'plate')],
    roofs: [paint(0x4c515a, 'fine'), paint(0x74503f, 'fine'), paint(0x74777d, 'fine'), paint(0x8a4f36, 'fine')], street: paint(0x958a7b, 'deck'), yard: paint(0x7d7468, 'deck'), stone: paint(0x918574, 'deck'), face: paint(0x8b8681, 'plate'),
    mark: paint(0xe2601a, 'plate', 1.15), rim: lamp(2.5, 0.95, 0.24), lit: lamp(2, 0.42, 0.05), room: paint(0xffa048, 'room'), glow: lamp(2.2, 1.0, 0.36), small: lamp(1.5, 0.95, 0.5), rock: paint(0xb5653f, 'rock'), scree: paint(0x9a5b3a, 'rock'), glass: paint(0xff9a4a, 'room', 0.7),
  },
  compact: {
    wall: paint(0xd6d8d6, 'plate'), hull: paint(0xaab4bf, 'plate'), trim: paint(0xf2f3f2, 'plate'), dark: paint(0x3a4450, 'fine'), black: paint(0x161b22), steel: paint(0x8b98a6, 'fine'), windows: paint(0xe4e8ea, 'windows', 1.08), dusk: paint(0xa9b5c1, 'windows'),
    flank: [paint(0xe9ebea, 'windows', 1.08), paint(0xd4dade, 'windows'), paint(0xe2dccf, 'windows'), paint(0xbfc9d2, 'windows')], shell: [paint(0xe4e4df, 'plate'), paint(0xc3ccd4, 'plate'), paint(0xd9ccb4, 'plate'), paint(0xa3b1bf, 'plate')],
    roofs: [paint(0x8d99a5, 'fine'), paint(0xb9bfc3, 'fine'), paint(0xa79c8b, 'fine'), paint(0x74818e, 'fine')], street: paint(0xc2bdb2, 'deck'), yard: paint(0xaeaaa1, 'deck'), stone: paint(0xd2ccbf, 'deck'), face: paint(0xd8d6cf, 'plate'),
    mark: paint(0x1f66d0, 'plate', 1.15), rim: lamp(0.4, 1.1, 2.6), lit: lamp(0.1, 0.55, 2.4), room: paint(0xa9d4ff, 'room'), glow: lamp(0.6, 1.2, 2.2), small: lamp(1.3, 1.25, 1.1), rock: paint(0xc08a5e, 'rock'), scree: paint(0xa97a54, 'rock'), glass: paint(0x7fbcff, 'room', 0.7),
  },
};

// ---------- the plan ----------
/** The wall's corners, the gate between GATE - 1 and GATE; terraces from the lowest up, each its height, its front edge from left to right, and how far back it goes. */
export const PLANS = {
  hegemony: {
    wall: [[-318, 44], [-214, -14], [-118, 22], [-36, -4], [64, 12], [134, 12], [220, -16], [318, 40]], gate: 5, big: [1, 3, 6], breach: 2,
    terraces: [[14, [[-262, 104], [-196, 74], [-122, 82], [-70, 64], [-14, 74], [44, 62], [92, 80], [168, 62], [228, 84], [266, 116]]], [34, [[-222, 170], [-168, 134], [-112, 142], [-78, 116], [-18, 130], [36, 114], [84, 136], [150, 126], [210, 160]]], [58, [[-104, 226], [-86, 190], [-46, 176], [-12, 188], [34, 174], [76, 192], [94, 224]]]], back: 330,
    streets: [[[99, 8], [92, 50], [48, 82], [64, 112], [34, 138], [0, 158], [-4, 194]], [[92, 50], [16, 44], [-90, 50], [-176, 46], [-236, 74]], [[92, 50], [160, 42], [232, 62]], [[64, 112], [112, 122], [190, 122], [236, 136]], [[48, 82], [-20, 96], [-90, 102], [-150, 112], [-232, 134]], [[0, 158], [-92, 160], [-170, 176]], [[0, 158], [72, 156], [142, 160], [196, 196]], [[-150, 112], [-128, 140], [-138, 200]]],
    hall: [-6, 238], works: [-150, 208], barracks: [170, 92], fuel: [-206, 104], square: [6, 86, 15], pad: [158, 194, 24], depot: [-84, 88], mast: [108, 228], generator: [-262, 262], towers: [[-150, 58, 40], [22, 56, 34], [246, 70, 44], [-210, 190, 30], [196, 238, 34, 'battery']],
  },
  compact: {
    wall: [[-318, 60], [-232, 4], [-140, 12], [-72, 12], [16, -20], [112, 10], [212, -10], [318, 52]], gate: 3, big: [1, 4, 6], breach: 5,
    terraces: [[10, [[-240, 128], [-190, 88], [-130, 66], [-66, 58], [0, 66], [66, 56], [132, 62], [196, 84], [240, 126]]], [27, [[-190, 186], [-160, 158], [-112, 120], [-56, 106], [8, 118], [64, 112], [92, 140], [124, 172], [192, 196]]], [46, [[-122, 232], [-98, 196], [-58, 168], [-8, 158], [40, 164], [70, 188], [84, 226]]], [62, [[-54, 246], [-42, 216], [-10, 200], [28, 208], [50, 244]]]], back: 336,
    streets: [[[-106, 6], [-100, 48], [-54, 78], [-66, 110], [-24, 134], [-30, 160], [-6, 182], [-2, 206]], [[-100, 48], [-180, 56], [-236, 98]], [[-100, 48], [-10, 44], [84, 38], [170, 54], [232, 92]], [[-54, 78], [22, 92], [92, 98], [104, 130], [150, 164], [206, 176]], [[-66, 110], [-122, 102], [-170, 146], [-176, 190]], [[-30, 160], [-86, 150], [-138, 184]], [[-24, 134], [50, 138], [92, 172]]],
    hall: [-2, 246], works: [142, 230], barracks: [156, 110], fuel: [-192, 124], square: [-6, 86, 13], pad: [-150, 214, 24], depot: [54, 78], mast: [-92, 234], generator: [264, 262], towers: [[-178, 58, 44], [62, 40, 40], [236, 66, 52], [-206, 214, 36], [92, 258, 40, 'battery']],
  },
};
const inside = (pts, x, z) => { let on = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [c, d] = pts[j]; if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) on = !on; } return on; };
const near = (pts, x, z) => { let best = 1e9; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [c, d] = pts[i], p = c - a, q = d - b, t = Math.max(0, Math.min(1, ((x - a) * p + (z - b) * q) / (p * p + q * q))); best = Math.min(best, Math.hypot(x - a - p * t, z - b - q * t)); } return best; };
const shut = (plan, [, front]) => [...front, [front.at(-1)[0] + 40, plan.back], [front[0][0] - 40, plan.back]];
/** How high the town's ground stands at (x, z), over the ground at its gate. */
export function townHigh(side, x, z) { const plan = PLANS[side]; let y = 0; for (const t of plan.terraces) if (inside(shut(plan, t), x, z)) y = t[0]; return y; }
/** Points along `front`, about `step` apart, each with the way that looks out: [x, z, yaw]. */
function along(front, step, inset) { const out = []; for (let i = 1; i < front.length; i++) { const [a, b] = front[i - 1], [c, d] = front[i], long = Math.hypot(c - a, d - b), n = Math.max(1, Math.floor(long / step)), nx = (d - b) / long, nz = -(c - a) / long; for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; out.push([mix(a, c, t) - nx * inset, mix(b, d, t) - nz * inset, Math.atan2(nx, nz), long / n]); } } return out; }

// ---------- the land it sits in ----------
/** Cliffs round the back and its two shoulders, that the wall runs into: broken steps of rock. */
function cliffs(c, side, Q) {
  const { s } = c, ring = []; // from the left shoulder round the back to the right, [x, z, how high]
  const heg = side === 'hegemony';
  const STEPS = 110, table = (v) => { const k = v * 4; return (Math.floor(k) + Math.min(1, (k % 1) * 3.4)) / 4; }; // flat tops with steep steps between, as the desert's own mesas
  for (let i = 0; i <= STEPS; i++) { const t = i / STEPS, a = mix(-0.12, Math.PI + 0.12, t), q = i * 0.42, r = 318 + 34 * noise(q * 0.5, 2) + 14 * noise(q * 1.7, 5) + (heg ? 0 : 30); ring.push([-Math.cos(a) * r, 60 + Math.sin(a) * (r - 6) * 0.92, heg ? mix(46, 158, Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) ** 0.7) * (0.5 + 0.75 * table(noise(q * 0.33, 7.5) * 0.8 + 0.2 * noise(q, 3))) : mix(34, 86, Math.sin(Math.min(1, Math.max(0, t)) * Math.PI)) * (0.4 + 0.9 * table(noise(q * 0.3, 9.5) * 0.8 + 0.2 * noise(q, 4)))]); }
  const rows = ring.map(([x, z, h], i) => { const dx = x, dz = z - 60, l = Math.hypot(dx, dz), nx = dx / l, nz = dz / l, j = (k) => (noise(i * 0.62, k * 3.1) - 0.5) * 17 + (noise(i * 0.2, k * 1.7) - 0.5) * 14; return [[-6, -14], [2 + j(1) * 0.4, h * 0.3], [12 + j(2) * 0.6, h * 0.34], [15 + j(3) * 0.5, h * 0.66], [27 + j(4), h * 0.72], [31 + j(5), h], [58 + j(6) * 2, h * (1.02 + 0.1 * noise(i, 4))], [120, h * 0.72], [230, -30]].map(([o, y]) => [x + nx * o, y, z + nz * o]); });
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i].length - 1; j++) s.quad(rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1], j > 5 || j % 2 ? Q.scree : Q.rock);
}
function terraces(c, side, Q) {
  const { s } = c, plan = PLANS[side], yard = [...plan.wall.slice(1, -1).map(([x, z]) => [x, z + 5]), [272, 60], [262, 150], [-262, 150], [-272, 60]]; let low = 0;
  for (const f of THREE.ShapeUtils.triangulateShape(yard.map(([x, z]) => new THREE.Vector2(x, z)), [])) s.tri(...f.map((k) => [yard[k][0], 1.8, yard[k][1]]), Q.yard);
  for (const [n, t] of plan.terraces.entries()) {
    const [y, front] = t, all = shut(plan, t), top = all.map(([x, z]) => new THREE.Vector2(x, z));
    for (const f of THREE.ShapeUtils.triangulateShape(top, [])) s.tri(...f.map((k) => [all[k][0], y, all[k][1]]), n === plan.terraces.length - 1 ? Q.stone : Q.yard);
    for (let i = 0; i < all.length - 1; i++) { const [a, b] = all[i], [e, f] = all[i + 1], edge = i < front.length - 1; s.quad([a, low - 6, b], [e, low - 6, f], [e, y, f], [a, y, b], edge ? Q.face : Q.rock); }
    // A parapet and buttresses, and here and there a lit arch into the terrace.
    for (const [k, [x, z, yaw, wide]] of along(front, 13, 0).entries()) { if (plan.streets.some((r) => near(r, x, z) < 9)) continue; s.stand([x, y, z], yaw, () => { s.box([wide + 0.6, 2.2, 1.6], [0, -0.4, -0.4], Q.trim, { top: [1, 0.7] }); s.box([2.6, y - low + 5, 3], [wide / 2, low - y - 5, 0.6], k % 2 ? Q.wall : Q.hull, { top: [0.8, 0.5], shift: [0, -0.8] }); if (hash(k, n) > 0.45) { s.box([wide * 0.5, 4.6, 0.5], [0, low - y, 0.3], Q.dark); s.box([wide * 0.38, 3.6, 0.5], [0, low - y, 0.5], Q.room); } }); }
    low = y;
  }
  for (const [n, road] of plan.streets.entries()) for (let i = 1; i < road.length; i++) { // streets, climbing where a terrace steps
    const [a, b] = road[i - 1], [d, e] = road[i], long = Math.hypot(d - a, e - b), nx = (e - b) / long, nz = -(d - a) / long, w = n ? 5 : 7.5, steps = Math.max(2, Math.round(long / 5)), row = [];
    for (let k = 0; k <= steps; k++) { const t = k / steps, x = mix(a, d, t), z = mix(b, e, t); let y = 0; for (let q = -3; q <= 3; q++) y += townHigh(side, x + (nz * -1) * q * 2.6, z + nx * q * 2.6) / 7; row.push([x, Math.max(1.8, y) + 0.35 + n * 0.02, z]); }
    for (let k = 0; k < steps; k++) { const [p, q] = [row[k], row[k + 1]], at = (r, o, down = 0) => [r[0] + nx * o, r[1] - down, r[2] + nz * o]; s.quad(at(p, -w), at(p, w), at(q, w), at(q, -w), Q.street); for (const o of [-w, w]) s.quad(at(p, o), at(q, o), at(q, o, 9), at(p, o, 9), Q.face); }
  }
}

// ---------- the wall ----------
const THICK = 9, TALL = 27;
/** One stretch of wall from corner `i`, its walk behind a broken parapet; `down`: breached. */
function stretch(c, side, Q, i, down) {
  const { s, glow } = c, { wall } = PLANS[side], heg = side === 'hegemony', [a, b] = [wall[i], wall[i + 1]], long = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / long, dz = (b[1] - a[1]) / long, nx = dz, nz = -dx, yaw = Math.atan2(nx, nz), from = s.mark(), lit = glow.mark();
  const at = (t) => ({ x: a[0] + dx * long * t, y: 0, z: a[1] + dz * long * t, nx, nz });
  const line = heg ? [[17, -16], [14, 3], [11, 4.4], [8.6, 14], [8.6, 17], [10.4, 18.6], [10.4, 24], [8.8, 27], [6.2, 27], [6, 23], [-6, 23], [-6.4, 12], [-11, 11.6], [-12, -10]] : [[19, -16], [14.5, 2], [11, 7], [8.8, 13], [7.6, 20], [7.8, 25], [9, 28], [8.2, 30], [6.4, 30], [6, 25.6], [-5, 25.6], [-5.6, 10], [-9, -10]];
  const skins = heg ? [Q.stone, Q.trim, Q.wall, Q.dusk, Q.hull, Q.trim, Q.wall, Q.trim, Q.steel, Q.street, Q.wall, Q.street, Q.stone] : [Q.stone, Q.wall, Q.wall, Q.wall, Q.dusk, Q.trim, Q.trim, Q.trim, Q.steel, Q.street, Q.wall, Q.stone];
  s.sweep(at, line, skins, { steps: Math.round(long / 12), ends: Q.dark });
  const n = Math.round(long / 15), step = long / n;
  for (let k = 0; k < n; k++) { const q = at((k + 0.5) / n); both(c, [q.x, 0, q.z], yaw, () => {
    if (heg) { s.box([4.4, 31, 8], [-step / 2, -9, 9.8], k % 2 ? Q.wall : Q.hull, { top: [0.74, 0.42], shift: [0, -1.6], cut: 0.8 }); s.box([step - 6.4, 10.4, 2], [0, 3.6, 12], k % 3 ? Q.wall : Q.hull, { cut: 1, top: [0.95, 0.6], shift: [0, -2.4] }); if (hash(i * 7 + k, 41) > 0.2) s.box([5.6, 3.4, 3.6], [0, 26.2, 7.4], Q.trim, { top: [0.9, 0.5], shift: [0, -0.8], cut: 0.3 }); }
    else { s.box([1.7, 32, 5], [-step / 2, -6, 10.4], Q.trim, { top: [0.7, 0.4], shift: [0, -2.6], cut: 0.4 }); s.box([7, 2.8, 2.4], [0, 29.4, 7.2], Q.trim, { top: [0.86, 0.5], cut: 0.4 }); s.box([3, 9, 0.8], [0, 9, 9.7], Q.dark, { top: [0.7, 1], shift: [0, -0.6] }); }
    if (k % 3 === 1) { s.box([4.4, 3, 4], [1.4, 23, -2.6], Q.steel, { cut: 0.5 }); }
    if (k % 2) glow.box([2.6, 0.7, 0.4], [0, heg ? 15.4 : 17.6, heg ? 8.8 : 8.6], Q.small);
  }); }
  for (let k = 0; k < 3; k++) { const q = at(hash(k, i + 90)); if (hash(k, i + 95) > 0.35) c.burns.push([q.x + nx * 11, 4 + 20 * hash(k, i + 91), q.z + nz * 11, 8 + 9 * hash(k, i + 92)]); } // hit before, and still standing
  if (!down) return;
  // Down: a gap six tanks wide, stumps at its ends, and what it was made of lying in a ramp to both sides.
  const m = at(0.44), gap = 30;
  const cut = (x, z) => { const t = (x - m.x) * dx + (z - m.z) * dz, r = Math.abs(t + 6 * (noise(z * 0.2, 3) - 0.5)); return r > gap + 17 ? 60 : 1.5 + 30 * Math.max(0, (r - gap * 0.66) / 24) ** 1.2 + 9 * (noise(x * 0.24, z * 0.24) - 0.5) * (r > 16 ? 1 : 0.4); };
  s.wreck(from, cut); glow.wreck(lit, (x, z) => cut(x, z) - 6);
  for (let k = 0; k < 34; k++) { const t = (hash(k, 31) - 0.5) * 2, o = (hash(k, 32) - 0.4) * 66; if (Math.abs(t) < 0.24 && k % 3) continue; rubble(c, Q, [m.x + dx * t * 36 + nx * o, 0.4, m.z + dz * t * 36 + nz * o], 5 + 9 * hash(k, 33), (4 + 11 * hash(k, 34) * Math.abs(t)) * (1 - Math.abs(o) / 60), k + 60); }
  c.burns.push([m.x, 8, m.z, 48], [m.x - dx * 44, 20, m.z - dz * 44, 26], [m.x + dx * 44, 20, m.z + dz * 44, 26]); c.fires.push([m.x + dx * 17, 7, m.z + dz * 17, 9], [m.x - dx * 20 - nx * 14, 3, m.z - dz * 20 - nz * 14, 7]); c.smoke.push([m.x + dx * 40, 8, m.z + dz * 40 + 14, 1.3]); c.fires.push([m.x + dx * 30, 10, m.z + dz * 30, 10], [m.x - dx * 32, 9, m.z - dz * 32, 9]);
}
/** A bastion on corner `i`: a great one carries a flak gun, a small one a field gun. */
function bastion(c, side, Q, i, down = false) {
  const { s, glow } = c, { wall, big } = PLANS[side], heg = side === 'hegemony', [x, z] = wall[i], great = big.includes(i), k = great ? 1.28 : 0.86, from = c.s.mark(), lit = c.glow.mark(), seg = heg ? 8 : 20, turn = heg ? Math.PI / 8 : 0;
  const line = (heg ? [[25, -16], [21, 3], [19.4, 4.6], [16.6, 18], [16.6, 21], [19.4, 23.6], [19.4, 30], [17.6, 33], [15.4, 33], [15, 29.4], [0.01, 29.4]] : [[24, -16], [18.6, 4], [16, 14], [14.8, 25], [14.8, 28], [17.4, 31], [17.8, 34], [16, 35.6], [14.6, 35.6], [14.2, 32], [0.01, 32]]).map(([r, y]) => [r * k, y + (great ? 7 : 0)]);
  s.lathe([x, 0, z], line, heg ? [Q.stone, Q.trim, Q.wall, Q.dusk, Q.hull, Q.wall, Q.trim, Q.steel, Q.dark, Q.street] : [Q.stone, Q.wall, Q.wall, Q.dusk, Q.trim, Q.trim, Q.trim, Q.steel, Q.steel, Q.street], { seg, turn });
  const n = heg ? 8 : 10; for (let q = 0; q < n; q++) both(c, [x, 0, z], ((q + (heg ? 0.5 : 0)) / n) * TAU, () => { if (heg) { s.box([5.4, 34, 6], [0, -10, 19.4 * k], q % 2 ? Q.hull : Q.trim, { top: [0.7, 0.4], shift: [0, -2.4], cut: 0.8 }); if (q % 2) glow.box([4.4, 1, 0.5], [0, 21.4 + (great ? 7 : 0), 17.6 * k], Q.small); } else { s.box([1.6, 34 + (great ? 6 : 0), 5], [0, -4, 16.6 * k], Q.trim, { top: [0.6, 0.4], shift: [0, -1.6] }); glow.box([3, 0.7, 0.5], [3.4 * k, 26.4 + (great ? 7 : 0), 14 * k], Q.small); } });
  if (down) { const cut = (a, b) => 5 + 25 * Math.max(0, Math.min(1, 0.5 - (a - x) / 30)) + 12 * (noise(a * 0.2, b * 0.2) - 0.5); s.wreck(from, cut); glow.wreck(lit, (a, b) => cut(a, b) - 5); for (let q = 0; q < 6; q++) rubble(c, Q, [x + 22 * (hash(q, 3) - 0.3), 0.4, z - 24 * hash(q, 4)], 6 + 6 * hash(q, 5), 4 + 5 * hash(q, 6), q + 20); c.burns.push([x, 18, z, 34]); return; }
  const top = (heg ? 29.4 : 32) + (great ? 7 : 0); c.guns.push({ id: great ? 'flak' : 'fieldgun', at: [x, top, z], yaw: Math.atan2(x * 0.3, -300), size: great ? 3.4 : 2.7 });
}
/** The gatehouse: two towers leaning over the way, a bridge of guns between, its doors, a ramp and a forework. */
function gatehouse(c, side, Q, open) {
  const { s, glow } = c, { wall, gate } = PLANS[side], heg = side === 'hegemony', [a, b] = [wall[gate - 1], wall[gate]], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], half = Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, way = 13;
  s.stand([mid[0], 0, mid[1]], Math.PI, () => glow.stand([mid[0], 0, mid[1]], Math.PI, () => {
    s.quad([-way - 4, 0.6, -40], [way + 4, 0.6, -40], [way + 3, 0.5, 74], [-way - 3, 0.5, 74], Q.street);
    for (const k of [-1, 1]) {
      const X = k * (way + (half - way) / 2), w = half - way + 1;
      if (heg) {
        s.box([w + 4, 24, 46], [X, -10, 2], Q.hull, { top: [0.9, 0.86], cut: 5 }); s.box([w, 40, 40], [X, 10, 1], Q.wall, { top: [0.76, 0.62], cut: 5, shift: [k * -1.5, 1] }); s.box([w * 0.86, 7, 27], [X - k * 1.5, 49, 2], Q.dusk, { cut: 4 }); s.box([w * 0.98, 4, 31], [X - k * 1.5, 55.4, 2], Q.trim, { top: [0.86, 0.86], cut: 4, cap: Q.dark });
        s.box([4, 44, 9], [k * (way + 1.4), 0, 20], Q.trim, { top: [0.8, 0.5], shift: [0, -4], cut: 0.8 }); s.box([w * 0.5, 22, 3], [X, 16, 20.4], Q.hull, { top: [0.72, 0.6], shift: [0, -5], cut: 1.4 }); s.box([3.4, 16, 6], [X + k * 1.4, 58, -4], Q.hull, { top: [0.4, 0.7], shift: [k * 2, 3] });
        for (const y of [18, 28]) glow.box([0.7, 5, 0.7], [k * (way - 0.4), y - 10, 22], Q.glow);
      } else {
        s.stand([X, -12, 2], 0, () => sail(s, { w: w * 1.14, l: 50, h: 76, top: [0.78, 0.7], shift: [-k * 1.5, -4], slant: 9, skins: [[0.3, Q.wall], [0.34, Q.dark], [0.5, Q.wall], [0.53, Q.dark], [1, Q.trim]], lid: Q.steel }));
        s.stand([k * (half + 1), -10, -4], 0, () => sail(s, { w: w * 0.7, l: 40, h: 50, top: [0.8, 0.74], shift: [-k * 1, -3], slant: 6, skins: [[0.5, Q.wall], [0.55, Q.dark], [0.9, Q.wall], [1, Q.trim]], lid: Q.steel }));
        s.box([2.4, 34, 24], [k * (way + 1.4), 0, 4], Q.trim, { top: [0.8, 0.4], shift: [0, -4], cut: 0.6 }); glow.box([0.8, 14, 0.8], [k * (way - 0.2), 6, 17], Q.glow);
      }
      if (!open) { s.box([way + 0.4, 21, 2.6], [k * way * 0.5, 0, 9], Q.dark, { cut: 0.3 }); for (const y of [2.6, 8.6, 14.6]) s.box([way - 2.4, 3.4, 1.4], [k * way * 0.5, y, 10.6], y === 8.6 ? Q.trim : Q.steel, { cut: 0.4 }); s.box([2, 21, 1.6], [k * way * 0.06, 0, 11], Q.steel); }
      else { s.turned(([x, y, z]) => [x + k * (y * 0.25), y * 0.55, z + y * 0.7], () => s.box([way - 1, 17, 2], [k * way * 0.62, 0, 14], Q.dark, { cut: 0.4 })); }
      // The forework before it: two low arms of wall with a gun in the end of each.
      s.sweep((t) => ({ x: k * mix(way + 8, way + 15, t), y: 0, z: mix(22, 66, t), nx: k, nz: 0 }), [[6, -8], [4, 9], [3, 11], [-3, 11], [-4, 9], [-5, -8]], [Q.stone, Q.trim, Q.street, Q.trim, Q.face], { steps: 4, ends: Q.wall }); s.lathe([k * (way + 15), 0, 66], [[11, -8], [8.6, 10], [9.6, 12], [9.6, 15], [8, 16.6], [0.01, 16.6]], [Q.stone, Q.dusk, Q.trim, Q.wall, Q.street], { seg: heg ? 8 : 16 });
    }
    if (heg) { s.box([way * 2 + 8, 15, 24], [0, 22, 2], Q.wall, { cut: 2, top: [1, 0.76], cap: Q.street }); s.box([way * 2 + 1, 3, 1.4], [0, 30.4, 13.6], Q.dusk); s.box([way * 1.5, 13, 4], [0, 23, 14], Q.trim, { cut: 2.4, top: [0.8, 0.6] }); s.box([way * 0.9, 8, 1.4], [0, 25.2, 16.4], Q.hull, { cut: 2, top: [0.7, 1] }); for (const x of [-9, -3, 3, 9]) s.box([3, 3.2, 3.4], [x, 36.6, 10], Q.trim, { top: [0.8, 0.6] }); glow.box([way * 1.9, 0.8, 0.6], [0, 21.4, 14.6], Q.small); }
    else { for (let j = 0; j < 10; j++) { const p = (j / 10) * Math.PI, q = ((j + 1) / 10) * Math.PI, e = (r, o) => [Math.cos(o) * r, 20 + Math.sin(o) * r * 0.62]; const [A, B, C, D] = [e(way + 1, p), e(way + 1, q), e(way + 7, q), e(way + 7, p)]; for (const z of [12, -8]) s.quad([...A, z], [...D, z], [...C, z], [...B, z], Q.trim); s.quad([...D, 12], [...D, -8], [...C, -8], [...C, 12], Q.wall); s.quad([...A, 12], [...B, 12], [...B, -8], [...A, -8], Q.dusk); } s.box([way * 2 + 2, 2.6, 15], [0, 33.6, 2], Q.trim, { top: [1, 0.8], cap: Q.street }); s.box([way * 1.7, 5, 9], [0, 36, 2], Q.dark, { cut: 3 }); s.box([way * 1.9, 1.6, 11], [0, 40.4, 1], Q.trim, { cut: 4 }); glow.box([way * 1.6, 0.8, 0.6], [0, 31.6, 12.2], Q.small); }
    c.guns.push({ id: 'fieldgun', at: s.at([-way - 15, 16.6, 66]), yaw: Math.PI, size: 2.4 }, { id: 'fieldgun', at: s.at([way + 15, 16.6, 66]), yaw: Math.PI, size: 2.4 });
  }));
  if (open) { for (let k = 0; k < 9; k++) rubble(c, Q, [mid[0] + (hash(k, 71) - 0.5) * 30, 0, mid[1] + (hash(k, 72) - 0.6) * 44], 4 + 4 * hash(k, 73), 2 + 3 * hash(k, 74), k); c.burns.push([mid[0], 12, mid[1], 32]); c.fires.push([mid[0] + 8, 2, mid[1] - 12, 7]); }
}
/** A gun tower standing over the roofs behind the wall. */
function gunTower(c, side, Q, [x, z], y, h, id = 'flak') {
  const { s, glow } = c, heg = side === 'hegemony';
  if (heg) { s.box([25, 10, 25], [x, y - 4, z], Q.hull, { cut: 6, top: [0.9, 0.9] }); s.box([19, h, 19], [x, y, z], Q.dusk, { cut: 4, top: [0.78, 0.78] }); for (let k = 0; k < 4; k++) s.stand([x, y, z], (k / 4) * TAU, () => s.box([5, h + 3, 4], [0, 0, 8.6], Q.wall, { top: [0.7, 0.7], shift: [0, -1.4], cut: 0.6 })); s.lathe([x, y + h, z], [[9, -1], [14, 4], [14, 7.4], [12.6, 9], [11.4, 9], [11.2, 7.4], [0.01, 7.4]], [Q.hull, Q.trim, Q.trim, Q.steel, Q.dark, Q.street], { seg: 8, turn: Math.PI / 8 }); glow.box([1, 1, 1], [x + 11.6, y + h + 8.6, z], Q.rim); c.guns.push({ id, at: [x, y + h + 7.4, z], yaw: Math.PI, size: 3.2 }); }
  else { s.lathe([x, y, z], [[14, -4], [10, 6], [7, 24], [6.2, h - 4], [12, h + 4], [12.6, h + 7], [11, h + 8.4], [10.6, h + 7], [0.01, h + 7]], [Q.wall, Q.wall, Q.windows, Q.trim, Q.dusk, Q.trim, Q.steel, Q.street], { seg: 18 }); for (let k = 0; k < 3; k++) s.stand([x, y, z], (k / 3) * TAU + 0.4, () => s.box([1.4, h, 9], [0, 0, 8], Q.trim, { top: [0.6, 0.3], shift: [0, -2] })); glow.box([1, 1, 1], [x + 11, y + h + 8, z], Q.rim); c.guns.push({ id, at: [x, y + h + 7, z], yaw: Math.PI, size: 3.2 }); }
}
/** A heap of what was built: slabs and ribs fallen on each other. */
function rubble(c, Q, [x, y, z], R, h, salt) {
  c.s.lathe([x, y, z], [[R, 0], [R * 0.7, h * 0.4], [R * 0.36, h * 0.72], [0.01, h * 0.8]], (j, k) => (hash(j * 7 + k, salt) > 0.5 ? Q.scree : Q.dark), { seg: 7, turn: salt, sx: 0.8 + 0.5 * hash(salt, 1), sz: 0.8 + 0.5 * hash(salt, 2) });
  for (let k = 0; k < 9; k++) { const a = hash(k, salt) * TAU, d = R * (0.15 + 0.95 * hash(k, salt + 1)), lean = (hash(k, salt + 2) - 0.5) * 1.6, cs = Math.cos(lean), sn = Math.sin(lean); c.s.stand([x + Math.cos(a) * d, y + h * 0.75 * Math.max(0, 1 - d / R), z + Math.sin(a) * d], hash(k, salt + 3) * TAU, () => c.s.turned(([p, q, r]) => [p * cs - q * sn, p * sn + q * cs, r], () => c.s.box([2 + 6 * hash(k, salt + 4), 0.8 + 1.8 * hash(k, salt + 5), 1.6 + 3.4 * hash(k, salt + 6)], [0, -0.6, 0], [Q.wall, Q.hull, Q.steel, Q.stone, Q.dark][k % 5], { cut: 0.3 }))); }
}

// ---------- the Compact's own shape: a ship's hull stood on end, round at both ends and heavy at the foot ----------
/** A tower of it standing at the origin, `w` across, `l` from end to end and `h` high; `top` its shares at the head, `shift` how far that stands off, `slant` how much higher its back end is; `skins` its paints from the foot up, one a band ([up to what share of h, paint]). */
function sail(s, { w, l, h, top = [0.5, 0.6], shift = [0, 0], slant = 0, skins, lid, bow = 1.6 }) {
  const n = 7, ring = (t) => { const e = t ** bow, a = (w / 2) * mix(1, top[0], e), b = (l / 2) * mix(1, top[1], e), out = []; for (let i = 0; i <= n * 2; i++) { const q = i <= n ? -1 + (2 * i) / n : 3 - (2 * i) / n, k = Math.sign(q) * Math.abs(q) ** 0.7; out.push([shift[0] * e + (i <= n ? 1 : -1) * a * (1 - q * q) ** 0.5, t * h - (slant * (k + 1) * t * t) / 2, shift[1] * e + k * b]); } return out; };
  const cuts = [0]; for (const [t] of skins) { const from = cuts.at(-1), m = Math.max(1, Math.round((t - from) * 7)); for (let i = 1; i <= m; i++) cuts.push(mix(from, t, i / m)); }
  const rows = cuts.map(ring);
  for (let i = 0; i < rows.length - 1; i++) { const p = skins.find(([t]) => t >= cuts[i + 1] - 1e-6)[1]; for (let j = 0; j < rows[i].length - 1; j++) s.quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j], p); }
  s.fan(rows.at(-1).slice(0, -1), lid ?? skins.at(-1)[1]); return ring;
}

// ---------- houses: only there to be seen ----------
/** Roof clutter, [w, l] about the middle at `y`. */
const clutter = (c, Q, w, l, y, n, salt) => { for (let k = 0; k < n; k++) { const h = 1 + 2.4 * hash(k, salt); c.s.box([1.4 + 2.6 * hash(k, salt + 1), h, 1.4 + 2.6 * hash(k, salt + 2)], [(hash(k, salt + 3) - 0.5) * w, y - 0.2, (hash(k, salt + 4) - 0.5) * l], [Q.steel, Q.shell[0], Q.dark][k % 3], { cut: 0.3, top: [0.85, 0.85] }); } };
/** A roof with two slopes along x, `over` past its walls. */
const gable = (s, w, l, y, h, p, end, over = 0.8) => { const X = w / 2 + over, Z = l / 2 + over; s.quad([-X, y, Z], [X, y, Z], [X, y + h, 0], [-X, y + h, 0], p); s.quad([X, y, -Z], [-X, y, -Z], [-X, y + h, 0], [X, y + h, 0], p); for (const e of [-1, 1]) s.tri([e * (X - over), y, Z - over], [e * (X - over), y, -Z + over], [e * (X - over), y + h * 0.94, 0], end); };
const vault = (s, w, h, l, y, p, end, ribs = null) => s.turned(([a, b, d]) => [a, b + y, d], () => { s.hull([[-l / 2, w / 2, h], [l / 2, w / 2, h]], p, { section: SECTION.hall, open: true, ends: [end, end] }); if (ribs) for (let z = -l / 2; z <= l / 2 + 0.1; z += l / 4) s.hull([[z - 0.4, w / 2 + 0.4, h + 0.5], [z + 0.4, w / 2 + 0.4, h + 0.5]], ribs, { section: SECTION.hall, open: true, ends: [ribs, ribs] }); });
const HOUSES = {
  hegemony: [
    (c, Q, w, h, l, n) => { const { s } = c, F = pick(Q.flank, hash(n, 1)); s.box([w + 1.4, 3.4, l + 1.4], [0, 0, 0], Q.hull, { cut: 1.4 }); s.box([w, h, l], [0, 2, 0], F, { cut: 1.2, top: [0.92, 0.9], cap: pick(Q.roofs, hash(n, 2)) }); s.box([w * 0.98, 1.3, l * 0.96], [0, h + 1.4, 0], Q.steel, { cut: 1.2, cap: pick(Q.roofs, hash(n, 2)) }); s.box([w * 0.36, 4 + 4 * hash(n, 3), l * 0.4], [w * 0.2, h + 2, -l * 0.1], pick(Q.shell, hash(n, 4)), { cut: 0.6 }); for (const e of [-1, 1]) s.box([1.5, h * 0.92, 1.5], [e * w * 0.4, 1, l / 2 + 0.1], Q.steel, { top: [0.8, 0.4], shift: [0, -0.8] }); clutter(c, Q, w * 0.7, l * 0.7, h + 2.4, 4, n); s.rod([-w * 0.32, h, -l * 0.3], [-w * 0.32, h + 9, -l * 0.3], 0.8, Q.dark, 0.6, 6); },
    (c, Q, w, h, l, n) => { const { s } = c, k = 3, d = l / k, P = pick(Q.roofs, hash(n, 2)); h *= 0.7; s.box([w * 1.2, h, l], [0, 0, 0], pick(Q.shell, hash(n, 1)), { cut: 0.8 }); for (let i = 0; i < k; i++) { const z = -l / 2 + i * d, X = w * 0.6; s.quad([-X, h, z], [X, h, z], [X, h + 5, z + d * 0.75], [-X, h + 5, z + d * 0.75], P); s.quad([-X, h + 5, z + d * 0.75], [X, h + 5, z + d * 0.75], [X, h, z + d], [-X, h, z + d], i % 2 ? Q.windows : Q.room); for (const e of [-1, 1]) s.tri([e * X, h, z], [e * X, h, z + d], [e * X, h + 5, z + d * 0.75], Q.shell[1]); } s.box([w * 0.5, h * 0.7, 1], [0, 0, l / 2], Q.dark); s.rod([w * 0.5, 0, -l * 0.4], [w * 0.5, h + 15, -l * 0.4], 1.3, Q.hull, 1, 8); },
    (c, Q, w, h, l, n) => { const { s } = c, P = pick(Q.roofs, hash(n, 2)), F = pick(Q.flank, hash(n, 1)); for (let i = 0; i < 3; i++) { const u = (w * 1.15) / 3, H = h * (0.72 + 0.5 * hash(n, i + 5)); s.stand([(i - 1) * u, 0, (hash(n, i) - 0.5) * 2.4], Math.PI / 2, () => { s.box([l, H, u], [0, 0, 0], i === 1 ? pick(Q.flank, hash(n, 9)) : F); gable(s, l, u, H, 4.4, P, Q.shell[2]); s.box([1.6, 6, 1.6], [l * 0.2, H - 0.6, 0], Q.shell[3]); }); } },
    (c, Q, w, h, l, n) => { const { s } = c, F = pick(Q.flank, hash(n, 1)); let y = 0; for (let i = 0; i < 3; i++) { const k = 1 - i * 0.22, H = h * [0.62, 0.42, 0.34][i]; s.box([w * k, H, l * k], [(i * w) * 0.07, y, -i * l * 0.06], i === 1 ? Q.dusk : F, { cut: 1.8 * k, top: [0.95, 0.95], cap: pick(Q.roofs, hash(n, i)) }); s.box([w * k + 0.9, 1, l * k + 0.9], [(i * w) * 0.07, y + H - 1, -i * l * 0.06], Q.steel, { cut: 1.8 * k }); y += H; } clutter(c, Q, w * 0.4, l * 0.4, y, 3, n); s.rod([w * 0.1, y, 0], [w * 0.1, y + 11, 0], 0.3, Q.steel, 0.1, 4); },
    (c, Q, w, h, l, n) => { const { s } = c, R = Math.min(w, l) * 0.42; s.lathe([0, 0, 0], [[R * 0.42, 0], [R * 0.36, h * 0.8], [R, h], [R, h + 8], [R * 0.7, h + 10], [0.01, h + 10.6]], [Q.hull, Q.steel, pick(Q.shell, hash(n, 1)), Q.steel, pick(Q.roofs, hash(n, 2))], { seg: 12 }); for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU; s.rod([Math.cos(a) * R * 1.2, 0, Math.sin(a) * R * 1.2], [Math.cos(a) * R * 0.94, h + 1, Math.sin(a) * R * 0.94], 0.45, Q.steel, 0.4, 5); } s.box([w * 0.9, 6, l * 0.5], [0, 0, l * 0.2], Q.flank[3], { cut: 0.6, cap: Q.roofs[0] }); },
    (c, Q, w, h, l, n) => { const { s } = c; vault(s, w, h * 0.72, l * 1.1, 0, pick(Q.roofs, hash(n, 2)), Q.flank[1], Q.steel); s.box([w * 0.42, h * 0.4, 1], [0, 0, l * 0.55 + 0.4], Q.room); s.box([w * 0.7, 3, l * 0.8], [0, h * 0.68, 0], Q.windows, { cut: 0.5, top: [0.8, 0.95], cap: Q.steel }); },
  ],
  compact: [
    (c, Q, w, h, l, n) => { const { s } = c, F = pick(Q.shell, hash(n, 1)); s.box([w + 2, 3, l + 2], [0, 0, 0], Q.stone, { cut: 5 }); let y = 2; for (let i = 0; i < 3 + (n % 3); i++) { const k = 1 - i * 0.1; s.stand([i * w * 0.05, y, -i * l * 0.06], 0, () => { s.box([w * 0.94 * k, 2.6, l * 0.92 * k], [0, 0, 0], i === 1 ? Q.dark : hash(n, i) > 0.8 ? Q.room : Q.flank[(n + i) % 4], { cut: 4.4 }); s.box([w * 1.04 * k, 3.4, l * 1.02 * k], [0, 2, 0], F, { cut: 5, top: [0.94, 0.94], cap: i % 2 ? Q.stone : pick(Q.roofs, hash(n, 2)) }); }); y += 5.2; } clutter(c, Q, w * 0.4, l * 0.4, y, 3, n); },
    (c, Q, w, h, l, n) => { const { s } = c, H = h * 1.6, F = pick(Q.shell, hash(n, 1)); sail(s, { w: w * 0.8, l: l * 1.2, h: H, top: [0.86, 0.8], shift: [0, -l * 0.06], slant: H * 0.07, skins: [[0.74, F], [0.8, hash(n, 3) > 0.5 ? Q.room : Q.dark], [1, F]], lid: Q.roofs[0] }); s.box([w, 6, l * 0.7], [0, 0, 1], F, { cut: 4, cap: Q.stone }); s.box([w * 1.04, 0.9, l * 0.74], [0, 5.6, 1], Q.trim, { cut: 4, cap: Q.stone }); },
    (c, Q, w, h, l, n) => { const { s } = c, m = 3, F = pick(Q.shell, hash(n, 1)); for (let i = 0; i < m; i++) { const u = (w * 1.24) / m, H = h * (0.8 + 0.7 * hash(n, i + 5)); s.stand([(i - (m - 1) / 2) * u, 0, (hash(n, i) - 0.5) * 3], 0, () => { s.box([u * 0.94, H, l * 0.9], [0, 0, 0], (n + i) % 3 ? F : pick(Q.flank, hash(n, i)), { cap: Q.roofs[1] }); vault(s, u * 0.9, 3, l * 0.94, H - 0.2, pick(Q.roofs, hash(n, i % 2)), Q.dark); for (let v = 3.4; v < H - 2; v += 4.6) { s.box([u * 0.66, 1.9, 0.6], [0, v, l * 0.45], hash(n + i, v) > 0.78 ? Q.room : Q.dark); s.box([u * 0.86, 0.6, 2], [0, v - 0.8, l * 0.46], Q.trim); } }); } },
    (c, Q, w, h, l, n) => { const { s } = c, R = Math.min(w, l) * 0.56, F = pick(Q.shell, hash(n, 1)); s.lathe([0, 0, 0], [[R * 1.2, 0], [R * 1.2, 1.4], [R * 0.84, 1.5], [R * 0.84, h * 0.36], [R * 1.14, h * 0.38], [R * 1.1, h * 0.5], [R * 0.86, h * 0.52], [R * 0.86, h * 0.72], [R * 1.02, h * 0.74], [R * 0.98, h * 0.84], [R * 0.6, h * 0.9], [0.01, h * 0.94]], [Q.stone, Q.stone, Q.dark, Q.trim, F, F, n % 2 ? Q.room : Q.dark, Q.trim, F, Q.roofs[1], Q.roofs[1]], { seg: 20 }); for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; s.box([0.9, h * 0.38, 0.9], [Math.cos(a) * R * 1.04, 0, Math.sin(a) * R * 1.04], Q.trim); } s.rod([R * 0.4, h * 0.8, 0], [R * 0.4, h * 1.5, 0], 0.3, Q.steel, 0.1, 4); },
    (c, Q, w, h, l, n) => { const { s } = c, F = pick(Q.shell, hash(n, 1)); s.box([w * 0.46, h * 1.35, l * 0.56], [-w * 0.26, 0, -l * 0.16], pick(Q.flank, hash(n, 3)), { cut: 2.6, top: [0.9, 0.9], cap: Q.roofs[1] }); s.box([w * 0.56, 1.6, l * 0.66], [-w * 0.26, h * 1.35 - 1, -l * 0.16], Q.trim, { cut: 3, cap: Q.roofs[1] }); s.box([w * 0.7, h * 0.62, l * 0.9], [w * 0.2, 0, 0], F, { cut: 1.4, cap: Q.stone }); for (let k = 0; k < 3; k++) s.box([w * 0.15, h * 0.4, 0.6], [w * (0 + k * 0.21), 0, l * 0.45], Q.dark, { top: [0.6, 1] }); s.box([w * 0.62, 0.7, l * 0.5], [w * 0.2, h * 0.62 + 2.6, l * 0.1], Q.roofs[2], { cut: 1 }); for (const e of [-1, 1]) for (const f of [-1, 1]) s.rod([w * (0.2 + e * 0.26), h * 0.6, l * (0.1 + f * 0.2)], [w * (0.2 + e * 0.26), h * 0.62 + 2.8, l * (0.1 + f * 0.2)], 0.25, Q.steel, 0.25, 4); },
    (c, Q, w, h, l, n) => { const { s } = c, F = pick(Q.shell, hash(n, 1)); for (const [e, k] of [[-1, 1.35], [1, 0.95]]) s.stand([e * w * 0.28, 0, e * 1.4], 0, () => sail(s, { w: w * 0.5, l: l * 1.1, h: h * k, top: [0.9, 0.84], shift: [-e * 0.6, -0.6], slant: h * 0.08, skins: [[0.24, Q.flank[n % 4]], [0.86, F], [1, Q.trim]], lid: Q.roofs[2] })); s.box([w * 0.7, h * 0.5, l * 0.3], [0, 0, -l * 0.1], Q.flank[1], { cap: Q.stone }); s.box([w * 0.8, 1, 3], [0, h * 0.44, l * 0.1], Q.trim); },
  ],
};
/** What is left of a house: its floors on two walls and a half, one side gone, its rubble in the street. */
function ruin(c, Q, w, h, l, n) {
  const { s } = c, F = pick(Q.flank, hash(n, 1)), floors = Math.max(2, Math.round(h / 5)), from = s.mark();
  s.box([w, h, 1.4], [0, 0, -l / 2], F); s.box([1.4, h, l], [-w / 2, 0, 0], F); s.box([1.4, h, l], [w / 2, 0, 0], F); s.box([w * 0.5, h, 1.4], [-w * 0.25, 0, l / 2], F);
  for (let k = 1; k <= floors; k++) { s.box([w * 0.96, 0.8, l * 0.96], [0, (h * k) / floors, 0], k === floors ? Q.roofs[0] : Q.stone); s.box([1, h / floors, l * 0.9], [w * 0.1, (h * (k - 1)) / floors, 0], Q.shell[2]); }
  const at = s.at([0, 0, 0]), a = hash(n, 8) * 1.4 - 0.7, [dx, dz] = [s.at([Math.sin(a), 0, Math.cos(a)])[0] - at[0], s.at([Math.sin(a), 0, Math.cos(a)])[2] - at[2]];
  s.wreck(from, (x, z) => at[1] + h * 1.06 - Math.max(0, (x - at[0]) * dx + (z - at[2]) * dz + 2) * (1.7 + hash(n, 9)) - 5 * noise(x * 0.4, z * 0.4));
  for (let k = 0; k < 2; k++) rubble(c, Q, [(k - 0.5) * w * 0.7, -0.4, l * (0.5 + k * 0.25)], w * 0.4, 3, n + k); c.burns.push([...s.at([0, h * 0.6, l * 0.3]), w * 0.8]);
}

// ---------- the four that count: roofs in the navy's own colour, edged in light, and nothing else has one ----------
/** A roof field in the navy's colour with a lit edge, `w` by `l` at `y`. */
const field = (c, Q, [w, l], [x, y, z], o = {}) => { c.s.box([w, 1.1, l], [x, y, z], Q.mark, { cut: 1, ...o }); for (const e of [-1, 1]) { c.glow.box([w - 1.6, 0.6, 0.8], [x, y + 0.9, z + e * (l / 2 - 0.3)], Q.rim); c.glow.box([0.8, 0.6, l - 1.6], [x + e * (w / 2 - 0.3), y + 0.9, z], Q.rim); } };
/** The mast over a building that counts, as over a post: `h` high on (x, y, z), its lamp in the holder's colour; dark once the building is lost. */
const beacon = (c, Q, [x, y, z], h) => { c.lamps.push(c.s.at([x, y + h + 4, z])); for (const [a, b] of [[-1, -1], [1, -1], [0, 1.3]]) c.s.rod([x + a * 2.6, y - 2, z + b * 2.6], [x + a * 0.5, y + h, z + b * 0.5], 0.5, Q.steel, 0.35, 4); c.s.lathe([x, y + h - 0.6, z], [[0.01, 0], [2.6, 0.6], [2.6, 1.4], [0.01, 1.8]], Q.dark, { seg: 8 }); c.glow.lathe([x, y + h + 0.6, z], [[0.01, 0], [3, 3.4], [3, 5], [0.01, 9]], Q.lit, { seg: 6 }); };
const COUNTS = {
  hegemony: {
    hall(c, Q) { // an iron citadel: a furnace mouth, stepped shoulders, a tower with two horns
      const { s, glow } = c;
      s.box([88, 9, 62], [0, -4, 0], Q.hull, { cut: 10, top: [0.95, 0.94], cap: Q.street }); s.box([74, 24, 48], [0, 4, -2], Q.windows, { cut: 8, top: [0.9, 0.84], cap: Q.street });
      for (const e of [-1, 1]) {
        for (let k = 0; k < 4; k++) s.box([5, 25 - k, 9], [e * (12 + k * 7.6), 3, 23 - k * 1.2], k % 2 ? Q.hull : Q.wall, { top: [0.7, 0.4], shift: [0, -3], cut: 0.8 });
        for (let k = 0; k < 3; k++) s.box([9, 24, 5], [e * 37, 3, -16 + k * 14], Q.wall, { top: [0.4, 0.7], shift: [-e * 3, 0], cut: 0.8 });
        field(c, Q, [22, 32], [e * 23, 28, -3]); s.box([13, 20, 20], [e * 21, 28, -6], Q.dusk, { cut: 4, top: [0.8, 0.8] }); s.box([14, 3, 21], [e * 21, 46, -6], Q.trim, { cut: 4, top: [0.86, 0.86], cap: Q.dark });
        s.turned(([x, y, z]) => [x, z + 26, y], () => s.hull([[0, 6, 11, e * 17, -6], [26, 5, 9, e * 19, -7], [52, 4, 7, e * 25, -6], [72, 2.8, 4.6, e * 24, -2], [92, 0.6, 1, e * 15, 5]], (z) => (z > 60 ? Q.mark : z > 48 ? Q.trim : Q.hull))); }
      s.box([36, 34, 34], [0, 26, -6], Q.wall, { cut: 6, top: [0.78, 0.78] }); s.box([27, 34, 26], [0, 58, -6], Q.windows, { cut: 5, top: [0.84, 0.84] }); s.box([4, 60, 3.4], [0, 27, 9.4], Q.trim, { top: [0.7, 0.6], shift: [0, -4.4] });
      s.lathe([0, 88, -6], [[13, 0], [19, 6], [19.6, 11], [17, 13], [13, 14], [11, 20], [5, 24], [1.2, 27], [0.4, 48]], [Q.hull, Q.room, Q.trim, Q.steel, Q.wall, Q.mark, Q.steel, Q.steel], { seg: 8, turn: Math.PI / 8 }); glow.lathe([0, 98.6, -6], [[19.4, 0], [19.8, 0.9], [18, 1.2]], Q.rim, { seg: 8, turn: Math.PI / 8 });
      c.lamps.push(s.at([0, 131, -6])); glow.lathe([0, 127, -6], [[0.01, 0], [3, 3.4], [3, 5], [0.01, 9]], Q.lit, { seg: 6 }); s.box([19, 19, 5], [0, 2, 24], Q.dark, { cut: 3, top: [0.8, 0.8] }); s.box([13, 14.5, 1], [0, 3, 26.4], Q.room, { cut: 2, top: [0.76, 1] }); s.quad([-9, 0, 27], [9, 0, 27], [12, -8, 48], [-12, -8, 48], Q.street);
      for (const e of [-1, 1]) { s.rod([e * 29, 26, -24], [e * 29, 74, -24], 4, Q.hull, 3, 10); glow.lathe([e * 29, 73, -24], [[3.3, 0], [3.5, 1.2], [3, 1.4]], Q.rim, { seg: 10 }); c.smoke.push([...s.at([e * 29, 76, -24]), 0.5]); }
    },
    works(c, Q) { // a foundry: a melt house with its mouth open, a sawtooth hall, three stacks
      const { s, glow } = c, X = 36; s.box([X * 2 + 6, 4, 50], [0, -3, 0], Q.stone, { cut: 3 }); s.box([X * 2, 15, 38], [0, 0, -2], Q.windows, { cut: 1.4 });
      for (let i = 0; i < 4; i++) { const x = -X + i * 14; for (const [z0, z1] of [[-21, 17]]) { s.quad([x, 15, z1], [x, 15, z0], [x + 10.4, 24, z0], [x + 10.4, 24, z1], Q.mark); s.quad([x + 10.4, 24, z1], [x + 10.4, 24, z0], [x + 14, 15, z0], [x + 14, 15, z1], Q.room); for (const z of [z0, z1]) s.tri([x, 15, z], [x + 14, 15, z], [x + 10.4, 24, z], Q.hull); } glow.box([0.8, 0.8, 37], [x + 10.4, 24, -2], Q.rim); }
      s.box([24, 34, 34], [X - 10, 0, -2], Q.hull, { cut: 3, top: [0.86, 0.9] }); field(c, Q, [18, 28], [X - 10, 34, -2]); beacon(c, Q, [X - 10, 35, -4], 26); s.box([14, 17, 2], [X - 10, 0, 16], Q.dark, { cut: 1.6 }); s.box([10.6, 14, 1], [X - 10, 0, 17.2], Q.glass, { cut: 1.2 }); glow.box([9, 0.5, 16], [X - 10, 0.3, 26], Q.glow);
      for (const [k, [x, h]] of [[-30, 58], [-19, 72], [-8, 50]].entries()) { s.lathe([x, 0, -28], [[6.4, 0], [5, 10], [3.6, h - 4], [4.6, h - 3], [4.6, h], [3.4, h], [3.2, h - 3]], [Q.hull, k % 2 ? Q.shell[3] : Q.wall, Q.trim, Q.trim, Q.dark, Q.dark], { seg: 12 }); glow.lathe([x, h * 0.72, -28], [[3, 0], [4.6, 0.4], [4.6, 1], [3, 1.4]], Q.rim, { seg: 12 }); c.smoke.push([...s.at([x, h, -28]), 0.8]); for (let y = 14; y < h - 8; y += 12) s.lathe([x, y, -28], [[3, 0], [4.9, 0.1], [4.9, 1], [3, 1.2]], Q.steel, { seg: 12 }); }
      for (const [y, z] of [[8, 19], [11, 20.6]]) { s.rod([-X, y, z], [X - 24, y, z], 1.1, Q.steel, 1.1, 8); } for (let x = -X; x < 10; x += 9) s.rod([x, 0, 19.6], [x, 12, 19.6], 0.4, Q.dark, 0.4, 4); s.lathe([-X - 9, 0, 6], [[7, 0], [7, 14], [5, 18], [0.01, 19]], [Q.wall, Q.steel, Q.steel], { seg: 14 });
    },
    barracks(c, Q) { // a long low fort: five doors, two turrets, a yard before it
      const { s, glow } = c; s.quad([-46, 0.5, 14], [46, 0.5, 14], [46, 0.5, 38], [-46, 0.5, 38], Q.street); s.box([86, 8, 30], [0, -4, 0], Q.stone, { cut: 3 }); s.box([82, 15, 26], [0, 2, -1], Q.dusk, { cut: 4, top: [0.95, 0.74], shift: [0, -2] });
      for (let i = 0; i < 6; i++) s.box([3.6, 16, 7], [-37.5 + i * 15, 0, 12], Q.trim, { top: [0.8, 0.4], shift: [0, -3], cut: 0.6 }); for (let i = 0; i < 5; i++) { s.box([10, 9.6, 2], [-30 + i * 15, 0.6, 12.4], Q.dark, { cut: 0.8 }); s.box([8, 7.4, 1], [-30 + i * 15, 0.6, 13.4], i === 3 ? Q.dark : Q.room, { cut: 0.6 }); }
      for (const x of [-20, 20]) field(c, Q, [36, 15], [x, 17, -3.4]); for (const e of [-1, 1]) { s.lathe([e * 42, -2, -1], [[15, -4], [12.6, 8], [12, 21], [14, 23], [14, 26], [12, 27.6], [0.01, 27.6]], [Q.stone, Q.wall, Q.dusk, Q.trim, Q.steel, Q.dark], { seg: 8, turn: Math.PI / 8 }); s.lathe([e * 42, 25.6, -1], [[8, 0], [7, 5], [3, 7], [0.01, 7.4]], [Q.windows, Q.mark, Q.steel], { seg: 8, turn: Math.PI / 8 }); glow.lathe([e * 42, 24, -1], [[14, 0], [14.2, 0.9], [13, 1]], Q.rim, { seg: 8, turn: Math.PI / 8 }); }
      s.box([12, 12, 14], [0, 16, -5], Q.wall, { cut: 2, top: [0.8, 0.8] }); beacon(c, Q, [0, 28, -5], 24);
    },
    fuel(c, Q) { // five great tanks in a bund, joined by pipes, and a flare
      const { s, glow } = c; s.lathe([0, -3, 0], [[36, 0], [34, 7], [31.6, 7], [31, 3.4], [0.01, 3.4]], [Q.stone, Q.trim, Q.stone, Q.yard], { seg: 10 });
      for (const [x, z, R, h] of [[-14, -11, 11, 21], [12, -13, 10, 25], [-17, 13, 9, 17], [16, 11, 11.4, 19], [0, 8, 6.4, 29]]) { s.lathe([x, 0, z], [[R + 0.8, 0], [R, 1.4], [R, h * 0.44], [R + 0.5, h * 0.46], [R + 0.5, h * 0.54], [R, h * 0.56], [R, h], [R * 0.72, h + 3.6], [0.01, h + 5]], [Q.steel, Q.wall, Q.trim, Q.mark, Q.trim, Q.wall, Q.mark, Q.mark], { seg: 18 }); glow.lathe([x, h - 0.4, z], [[R + 0.3, 0], [R + 0.4, 0.9], [R - 0.6, 1]], Q.rim, { seg: 18 }); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; s.rod([x + Math.cos(a) * (R + 0.4), 0, z + Math.sin(a) * (R + 0.4)], [x + Math.cos(a) * (R + 0.4), h, z + Math.sin(a) * (R + 0.4)], 0.35, Q.steel, 0.35, 4); } }
      for (const [a, b] of [[[-14, 9, -11], [12, 9, -13]], [[-17, 6, 13], [16, 6, 11]], [[-14, 11, -11], [-17, 11, 13]], [[12, 13, -13], [16, 13, 11]]]) s.rod(a, b, 1, Q.steel, 1, 8); beacon(c, Q, [0, 33.6, 8], 22);
    },
  },
  compact: {
    hall(c, Q) { // two great hulls stood on end, shoulder to shoulder, a wall of light between them, on a round arcade; two lower ones lean on them
      const { s, glow } = c; s.lathe([0, -4, 0], [[56, 0], [54, 6], [46, 6.4], [44, 19], [49, 21], [49, 24.6], [45, 26.6], [36, 27.2], [35, 38], [38.6, 40], [38.6, 43], [33, 45], [0.01, 45.4]], [Q.stone, Q.stone, Q.dusk, Q.trim, Q.trim, Q.trim, Q.mark, Q.windows, Q.trim, Q.trim, Q.mark, Q.stone], { seg: 30 });
      glow.lathe([0, 20.4, 0], [[49.3, 0], [49.6, 0.9], [48, 1]], Q.rim, { seg: 30 }); glow.lathe([0, 39, 0], [[38.8, 0], [39.1, 0.9], [37.6, 1]], Q.rim, { seg: 30 });
      for (let k = 0; k < 20; k++) s.stand([0, 0, 0], (k / 20) * TAU, () => s.box([2.6, 17, 3], [0, 1, 46.4], Q.trim, { top: [0.8, 0.6] }));
      for (const [x, z, w, l, H, k, d] of [[-15.5, -3, 29, 54, 118, 1, 0], [15.5, 2, 27, 48, 100, -1, 0], [-31, 5, 17, 32, 58, 1, 1], [31, 6, 17, 30, 46, -1, 1]]) both(c, [x, 38, z], 0, () => {
        const ring = sail(s, { w, l, h: H, top: [0.8, 0.72], shift: [k * 1.6, -4], slant: H * 0.09, bow: 1.4, skins: d ? [[0.3, Q.wall], [0.36, Q.windows], [0.82, Q.hull], [1, Q.trim]] : [[0.2, Q.wall], [0.25, Q.dark], [0.45, Q.hull], [0.5, Q.windows], [0.74, Q.wall], [0.8, Q.dark], [1, Q.mark]], lid: Q.trim });
        for (const e of [-1, 1]) s.box([w * 0.16, H * 0.62, 5], [e * w * 0.42, -4, l * 0.26], Q.trim, { top: [0.6, 0.4], shift: [-e * w * 0.03, -4], cut: 0.5 });
        if (!d) { const top = ring(1); for (let i = 0; i < top.length - 1; i++) { const [p, q] = [top[i], top[i + 1]]; glow.quad(p, q, [q[0], q[1] - 1.4, q[2]].map((v, j) => (j === 1 ? v : v * 1.02)), [p[0], p[1] - 1.4, p[2]].map((v, j) => (j === 1 ? v : v * 1.02)), Q.rim); } }
      });
      beacon(c, Q, [0, 146, -2], 12); s.box([9, 116, 30], [0, 30, -2], Q.glass, { top: [0.8, 0.7] }); for (const y of [62, 84, 106]) s.box([14, 3, 38], [0, y, -2], Q.trim, { cut: 3 });
      s.box([20, 17, 8], [0, 2, 45], Q.trim, { cut: 3, top: [0.76, 0.8] }); s.box([11, 12, 1], [0, 2, 49.6], Q.room, { cut: 1.4, top: [0.7, 1] }); s.quad([-10, 2, 49], [10, 2, 49], [13, -8, 66], [-13, -8, 66], Q.street);
    },
    works(c, Q) { // three long halls of glass and two cooling towers
      const { s, glow } = c; s.box([84, 4, 54], [0, -3, 0], Q.stone, { cut: 6 });
      for (let i = 0; i < 3; i++) s.stand([-26 + i * 19, 0, 2], 0, () => { vault(s, 17, 17 + (i === 1 ? 5 : 0), 44, 0, (_, j) => (j === 1 || j === 5 ? Q.glass : j === 0 || j === 6 ? Q.windows : Q.mark), Q.trim, Q.trim); s.box([8, 10, 1], [0, 0, 22.2], Q.room, { cut: 1.6, top: [0.7, 1] }); for (const e of [-1, 1]) glow.box([0.8, 0.8, 43], [e * (i === 1 ? 6.6 : 7.4), 14 + (i === 1 ? 4 : 0), 0], Q.rim); });
      for (const [x, z, h] of [[34, -12, 48], [34, 13, 40]]) { s.lathe([x, 0, z], [[12, 0], [9, h * 0.34], [7, h * 0.66], [7.4, h * 0.86], [9, h], [8, h], [6.4, h * 0.86]], [Q.wall, Q.wall, Q.trim, Q.mark, Q.trim, Q.dark], { seg: 22 }); glow.lathe([x, h - 0.6, z], [[9.2, 0], [9.4, 0.9], [8.4, 1]], Q.rim, { seg: 22 }); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; s.rod([x + Math.cos(a) * 13, 0, z + Math.sin(a) * 13], [x + Math.cos(a) * 9.6, h * 0.34, z + Math.sin(a) * 9.6], 0.5, Q.trim, 0.4, 5); } c.smoke.push([...s.at([x, h, z]), 0.5]); }
      beacon(c, Q, [-7, 22, 0], 32); s.rod([19, 9, -12], [-30, 9, -18], 1.2, Q.steel, 1.2, 8); s.rod([19, 12, -12], [-26, 12, -18], 0.9, Q.steel, 0.9, 8);
    },
    barracks(c, Q) { // a crescent of arches about a parade ground, its two ends towers
      const { s, glow } = c, R = 44, at = (t) => { const a = mix(-0.98, 0.98, t); return { x: Math.sin(a) * R, y: 0, z: 26 - Math.cos(a) * R, nx: -Math.sin(a), nz: Math.cos(a) }; };
      s.lathe([0, 0.2, 22], [[30, 0], [30, 0.4], [0.01, 0.5]], [Q.stone, Q.street], { seg: 24 }); s.sweep(at, [[9, -5], [9, 12], [10.6, 12.6], [10.6, 14.6], [7.6, 15], [6.6, 22], [-6.6, 22], [-8, 15], [-9, 12], [-9, -5]], [Q.dusk, Q.trim, Q.trim, Q.stone, Q.windows, Q.mark, Q.windows, Q.stone, Q.wall], { steps: 22, ends: Q.wall }); glow.sweep(at, [[6.8, 21.6], [6.9, 22.6], [6, 22.7]], Q.rim, { steps: 22 }); glow.sweep(at, [[-6.8, 21.6], [-6.9, 22.6], [-6, 22.7]], Q.rim, { steps: 22 });
      for (let i = 0; i < 13; i++) { const q = at((i + 0.5) / 13); s.stand([q.x, 0, q.z], Math.atan2(q.nx, q.nz), () => { s.box([4.2, 8.4, 0.8], [0, 0.4, 9.2], i % 4 === 2 ? Q.dark : Q.room, { cut: 0.8, top: [0.7, 1] }); s.box([1.4, 14, 2.4], [3.6, 0, 9.4], Q.trim, { top: [0.8, 0.6] }); }); }
      beacon(c, Q, [0, 22, at(0.5).z], 28); for (const t of [0, 1]) { const q = at(t); s.lathe([q.x, -4, q.z], [[13, 0], [10.6, 10], [9.4, 32], [12, 35], [12, 38], [9, 40], [0.01, 41]], [Q.wall, Q.dusk, Q.trim, Q.trim, Q.mark, Q.mark], { seg: 18 }); glow.lathe([q.x, 34, q.z], [[12.2, 0], [12.4, 0.9], [11, 1]], Q.rim, { seg: 18 }); }
    },
    fuel(c, Q) { // spheres on stems, one above another
      const { s, glow } = c; s.lathe([0, -3, 0], [[34, 0], [32, 7], [30, 7], [29.4, 3.4], [0.01, 3.4]], [Q.stone, Q.trim, Q.stone, Q.yard], { seg: 24 });
      for (const [x, z, R, y] of [[-13, -9, 10.4, 17], [12, -13, 9, 28], [-15, 13, 8, 12], [15, 9, 10.6, 15], [0, 14, 6, 25]]) { const ball = Array.from({ length: 11 }, (_, i) => { const a = (i / 10 - 0.5) * Math.PI; return [Math.max(0.01, Math.cos(a) * R), Math.sin(a) * R]; }); s.lathe([x, y, z], ball, (j) => (j > 5 ? Q.mark : j === 5 ? Q.trim : Q.wall), { seg: 20 }); glow.lathe([x, y + R * 0.28, z], [[R * 0.9, 0], [R * 1.02, 0.4], [R * 0.9, 1.2]], Q.rim, { seg: 20 }); s.rod([x, 0, z], [x, y - R * 0.8, z], 2, Q.trim, 1.6, 10); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; s.rod([x + Math.cos(a) * R * 1.05, 0, z + Math.sin(a) * R * 1.05], [x + Math.cos(a) * R * 0.92, y - 1, z + Math.sin(a) * R * 0.92], 0.5, Q.steel, 0.4, 5); } }
      beacon(c, Q, [12, 36.4, -13], 20); for (const [a, b] of [[[-13, 6, -9], [12, 6, -13]], [[-15, 5, 13], [15, 5, 9]], [[12, 8, -13], [15, 8, 9]]]) s.rod(a, b, 0.9, Q.steel, 0.9, 8);
    },
  },
};
/** How far each of the four reaches: no house stands within it. */
const REACH = { hall: 54, works: 50, barracks: 48, fuel: 40 };

// ---------- the rest of the town ----------
function keep(c, side, Q) { // the inner wall along the last terraces' edge, its towers, its own gate where the street comes up
  const { s, glow } = c, plan = PLANS[side], [y, front] = plan.terraces[side === 'hegemony' ? 2 : 2], main = plan.streets[0], heg = side === 'hegemony';
  for (let i = 1; i < front.length; i++) { const [a, b] = front[i - 1], [d, e] = front[i], long = Math.hypot(d - a, e - b), nx = (e - b) / long, nz = -(d - a) / long, m = Math.ceil(long / 7); for (let k = 0; k < m; k++) { const t0 = k / m, t1 = (k + 1) / m; if (near(main, mix(a, d, (t0 + t1) / 2), mix(b, e, (t0 + t1) / 2)) < 11) continue; s.sweep((t) => ({ x: mix(a, d, mix(t0, t1, t)), y, z: mix(b, e, mix(t0, t1, t)), nx, nz }), [[4, -9], [2, 8], [3.4, 10], [3.4, 13], [1.6, 13], [1.4, 10.6], [-3, 10.6], [-3.4, 0]], [Q.wall, Q.trim, Q.trim, Q.steel, Q.steel, Q.street, Q.wall], { steps: 1, ends: Q.wall }); } }
  for (const [i, [x, z]] of front.entries()) if (i % 2 === 0 || heg) { const h = 19 + 7 * hash(i, 3); s.lathe([x, y, z], heg ? [[8.6, -12], [6.6, 4], [6, h], [8, h + 2], [8, h + 5], [5, h + 8], [0.01, h + 9]] : [[8, -12], [5.4, 4], [4.6, h + 4], [6.4, h + 7], [6.4, h + 9], [5, h + 10.4], [0.01, h + 10.4]], heg ? [Q.wall, Q.hull, Q.trim, Q.dusk, Q.trim, Q.roofs[0]] : [Q.wall, Q.wall, Q.dark, Q.trim, Q.trim, Q.stone], { seg: heg ? 8 : 14 }); }
}
/** The houses, along each terrace's edge and in rows behind it, wherever no street, square or great building lies. */
function houses(c, side, Q, hurt) {
  const plan = PLANS[side], heg = side === 'hegemony', list = HOUSES[side], put = [], free = (x, z, r) => plan.streets.every((road, i) => near(road, x, z) > r * 0.7 + (i ? 4 : 7)) && Object.entries(REACH).every(([id, R]) => Math.hypot(plan[id][0] - x, plan[id][1] - z) > R * 0.8 + r * 0.5) && Math.hypot(plan.square[0] - x, plan.square[1] - z) > plan.square[2] + r * 0.7 && Math.hypot(plan.pad[0] - x, plan.pad[1] - z) > plan.pad[2] + r * 0.7 && Math.hypot(plan.depot[0] - x, plan.depot[1] - z) > 26 + r * 0.5 && plan.towers.every(([a, b]) => Math.hypot(a - x, b - z) > 13 + r) && put.every((q) => Math.hypot(q.x - x, q.z - z) > (q.r + r) * 0.76);
  let n = 1;
  const rows = [[0, [[-250, 58], [-120, 44], [0, 32], [120, 34], [250, 54]], [-6, 8, 22, 36]], ...plan.terraces.slice(0, heg ? 2 : 3).map((t) => [t[0], t[1], [11, 25, 39, 53, 67]])];
  for (const [y, front, insets] of rows) for (const inset of insets) for (const [x0, z0, yaw] of along(front, 12.5, inset)) {
    n++; const x = x0 + (hash(n, 11) - 0.5) * 6, z = z0 + (hash(n, 12) - 0.5) * 6, k = 0.8 + 0.42 * hash(n, 10), w = (12 + 7 * hash(n, 13)) * k * (y ? 1 : 0.84), l = (11 + 5 * hash(n, 14)) * k, r = Math.max(w, l) / 2;
    if (townHigh(side, x, z) !== y || townHigh(side, x, z + 7) !== y || (y && townHigh(side, x, z - 6) !== y) || !free(x, z, r) || near(plan.wall, x, z) < 13 + r || hash(n, 19) > 0.95 || z > 300) continue;
    const h = (7 + 15 * hash(n, 15) ** 1.6) * (y === 0 ? 0.62 : 1), turn = yaw + (hash(n, 16) - 0.5) * 0.36 + (hash(n, 17) > 0.8 ? Math.PI / 2 : 0), broken = hurt(x, z, n);
    put.push({ x, z, r }); both(c, [x, y + (y ? -0.5 : 1.4), z], turn, () => { if (broken > 0.62) ruin(c, Q, w, h * 1.1, l, n); else list[Math.floor(hash(n, 18) * list.length)](c, Q, w, h, l, n); });
    if (broken > 0.8) { c.fires.push([x, y + h * 0.5, z, 8 + 4 * hash(n, 20)]); if (hash(n, 21) > 0.72) c.smoke.push([x, y + h * 0.7, z, 0.9]); } if (broken > 0.4) c.burns.push([x, y + h * 0.6, z, r * (0.8 + broken)]);
    if (hash(n, 22) > 0.55) { const a = turn, d = l / 2 + 2; c.glow.box([0.7, 0.7, 0.7], [x + Math.sin(a) * d, y + 5, z + Math.cos(a) * d], Q.small); }
  }
  return put.length;
}
function rest(c, side, Q) { // the square and its column, the landing place, the depot, the mast, what lies in the streets
  const { s, glow } = c, plan = PLANS[side], heg = side === 'hegemony', [qx, qz, qr] = plan.square, y = townHigh(side, qx, qz), [px, pz, pr] = plan.pad, py = townHigh(side, px, pz), [dx, dz] = plan.depot, dy = townHigh(side, dx, dz), [mx, mz] = plan.mast, my = townHigh(side, mx, mz);
  s.lathe([qx, y, qz], [[qr, 0], [qr, 0.7], [0.01, 0.8]], [Q.stone, Q.stone], { seg: 18 }); s.lathe([qx, y + 0.6, qz], [[7, 0], [6, 2.4], [3.6, 3.4], [3, 14], [4, 15.4], [3, 18]], [Q.steel, Q.trim, Q.trim, Q.steel, Q.steel], { seg: 8 }); for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; glow.box([0.8, 0.8, 0.8], [qx + Math.cos(a) * qr * 0.86, y + 5, qz + Math.sin(a) * qr * 0.86], Q.small); s.rod([qx + Math.cos(a) * qr * 0.86, y, qz + Math.sin(a) * qr * 0.86], [qx + Math.cos(a) * qr * 0.86, y + 5, qz + Math.sin(a) * qr * 0.86], 0.25, Q.dark, 0.2, 4); }
  s.lathe([px, py - 3, pz], [[pr + 2, 0], [pr, 5], [pr - 1, 5.6], [0.01, 5.6]], [Q.hull, Q.trim, Q.street], { seg: 12 }); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; glow.box([1.4, 0.5, 1.4], [px + Math.cos(a) * (pr - 3), py + 2.7, pz + Math.sin(a) * (pr - 3)], Q.small); } s.box([7, 11, 7], [px + pr + 3, py, pz + 4], Q.windows, { cut: 1.4, top: [0.8, 0.8] }); s.box([9, 4, 9], [px + pr + 3, py + 11, pz + 4], Q.room, { cut: 2, cap: Q.dark });
  c.ships.push({ at: [px, py + 2.6, pz], yaw: 2.4 });
  s.stand([dx, dy, dz], Math.PI, () => { s.box([44, 1.6, 34], [0, -0.8, 0], Q.street); for (const x of [-11, 11]) { vault(s, 19, 13, 28, 0, Q.roofs[heg ? 0 : 1], Q.shell[1], Q.steel); s.stand([x, 0, 0], 0, () => { vault(s, 19, 13, 28, 0, Q.roofs[heg ? 2 : 0], Q.shell[1], Q.steel); s.box([11, 9, 0.8], [0, 0, 14.4], Q.dark, { cut: 0.6 }); }); } for (let k = 0; k < 7; k++) s.box([4, 3.6, 4], [-18 + k * 5.6, 0, 20 + 3 * hash(k, 5)], Q.shell[k % 4], { cut: 0.4 }); });
  s.lathe([mx, my, mz], [[6, -2], [4, 5], [2.6, 7]], [Q.hull, Q.trim], { seg: 8 }); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; s.rod([mx + Math.cos(a) * 3.4, my, mz + Math.sin(a) * 3.4], [mx, my + 62, mz], 0.5, Q.steel, 0.2, 4); } for (let v = 12; v < 60; v += 7) s.lathe([mx, my + v, mz], [[3.6 - v * 0.05, 0], [3.6 - v * 0.05, 0.6]], Q.steel, { seg: 3 }); s.lathe([mx, my + 44, mz], [[3, 0], [5, 2], [5.2, 2.6], [1, 2]], [Q.steel, Q.trim, Q.dark], { seg: 14 }); glow.box([1.4, 1.4, 1.4], [mx, my + 62, mz], Q.small);
  for (const [n, road] of plan.streets.entries()) for (let i = 1; i < road.length; i++) for (let t = 0.1; t < 1; t += 0.17) { const k = n * 97 + i * 13 + t * 50, x = mix(road[i - 1][0], road[i][0], t) + (hash(k, 1) - 0.5) * 8, z = mix(road[i - 1][1], road[i][1], t) + (hash(k, 2) - 0.5) * 8, v = townHigh(side, x, z); if (hash(k, 3) > 0.62) s.stand([x, v + 0.3, z], hash(k, 4) * 6, () => s.box([2 + 3 * hash(k, 5), 1.6 + 1.6 * hash(k, 6), 2.6], [0, 0, 0], [Q.shell[1], Q.steel, Q.shell[2], Q.dark][Math.floor(hash(k, 7) * 4)], { cut: 0.4 })); else if (hash(k, 3) < 0.13) rubble(c, Q, [x, v, z], 4, 2, k); }
}
/** The town of `side`: its shapes, `guns`, `fires`, `smoke` and `burns` (each a place in its own frame), `lamps` over the four that count. `breached`: the wall and gate open, the streets behind burnt; `hurt`: how much of the town is down, 0 to 1. */
export function drawTown(side, { breached = false, gate = false, hurt = 0.25 } = {}) {
  const Q = PAINTS[side], plan = PLANS[side], c = { land: closedSoup(), s: closedSoup(), glow: closedSoup(), guns: [], burns: [], smoke: [], fires: [], ships: [], lamps: [] }, town = c.s, { wall } = plan, m = plan.breach, bx = (wall[m][0] + wall[m + 1][0]) / 2;
  c.s = c.land; cliffs(c, side, Q); terraces(c, side, Q); c.s = town;
  for (let i = 0; i < wall.length - 1; i++) if (i !== plan.gate - 1) stretch(c, side, Q, i, breached && i === m);
  for (let i = 1; i < wall.length - 1; i++) if (i !== plan.gate - 1 && i !== plan.gate) bastion(c, side, Q, i, breached && i === m);
  gatehouse(c, side, Q, gate);
  for (const [x, z, h, id] of plan.towers) gunTower(c, side, Q, [x, z], townHigh(side, x, z), h, id);
  const count = houses(c, side, Q, (x, z, n) => { const d = Math.hypot(x - bx, (z - 40) * 0.8); return breached ? hash(n, 51) * 0.62 + 0.62 * Math.max(0, 1 - d / 130) + (hash(n, 52) < hurt * 0.3 ? 0.4 : 0) : hash(n, 52) < hurt * 0.4 ? 0.7 + 0.3 * hash(n, 53) : 0; });
  keep(c, side, Q); rest(c, side, Q);
  { const [x, z] = plan.generator; for (const [w, h, y] of [[46, 90, -20], [36, 6, 68]]) c.s.box([w, h, w], [x, y, z], y < 0 ? Q.rock : Q.stone, { cut: w * 0.24, top: [0.84, 0.84] }); for (let k = 0; k < 4; k++) both(c, [x, 74, z], (k / 4) * TAU + 0.6, () => { c.s.box([3, 30, 5], [0, -4, 14], Q.trim, { top: [0.6, 0.5], shift: [0, -7], cut: 0.6 }); c.glow.box([1, 12, 0.6], [0, 6, 14.4], Q.rim, { shift: [0, -4] }); }); c.s.lathe([x, 74, z], [[9, 0], [7, 6], [5, 9], [5, 30], [7.6, 33], [0.01, 34]], [Q.wall, Q.trim, Q.glass, Q.trim, Q.mark], { seg: 16 }); }
  for (const id of Object.keys(REACH)) { const [x, z] = plan[id], y = townHigh(side, x, z), yaw = Math.PI + (id === 'hall' ? 0 : id === 'fuel' ? 0.2 : Math.atan2(x, 420) * -1); const size = id === 'hall' ? (side === 'compact' ? 0.76 : 0.9) : 1; both(c, [x, y, z], yaw, () => COUNTS[side][id](c, Q), size); }
  c.houses = count; return c;
}
/** The town as geometries for the base's material: `land` and four quarters of what stands. */
export function buildTown(side, how) {
  const c = drawTown(side, how), shade = createShade(); shade.add(c.land.pos); shade.add(c.s.pos); c.s.join(c.glow);
  const land = c.land.finish(0.5, shade.open), quarters = c.s.quarters().map((q) => q.finish(0.5, shade.open));
  return { ...c, geometry: [land, ...quarters], triangles: [land, ...quarters].reduce((n, g) => n + g.attributes.position.count / 3, 0) };
}
/** One of its pieces by itself, in plain triangles, for modelcheck. */
const alone = (side, name, draw) => ({ name: `${side} ${name}`, ground: 0, allow: [{ kind: 'inside-out', part: 'the hull', why: 'a town is drawn from both sides, as Cairn is' }], draw(k) { const c = { s: closedSoup(), glow: closedSoup(), guns: [], burns: [], smoke: [], fires: [], ships: [], lamps: [] }; c.land = c.s; draw(c, PAINTS[side]); c.s.join(c.glow); k.other(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(c.s.pos, 3)), 'body'); } });
export const MODELS = ['hegemony', 'compact'].flatMap((side) => [
  ...Object.entries(COUNTS[side]).map(([id, draw]) => alone(side, id, draw)), ...HOUSES[side].map((draw, i) => alone(side, `house ${i + 1}`, (c, Q) => draw(c, Q, 15, 15, 13, i + 3))),
  alone(side, 'gatehouse', (c, Q) => gatehouse(c, side, Q, false)), alone(side, 'bastion', (c, Q) => bastion(c, side, Q, 1)), alone(side, 'gun tower', (c, Q) => gunTower(c, side, Q, [0, 0], 0, 36)), alone(side, 'wall', (c, Q) => stretch(c, side, Q, 0, false)),
]);
