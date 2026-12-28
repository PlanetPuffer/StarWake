// The dead machines that stand as landmarks, drawn (docs/superpowers/specs/2026-12-24-planet-fights-design.md, section 4):
// each `RELIC_SHAPES[shape](k)` puts one into a kit (kit.js) at relickit.js UNIT world units to one of the kit's. Nothing
// moves, and nothing on them is lit but the city's. gen/relics.js says where each stands and what it is solid with: whatever is drawn here has
// its solid there. relicsland.js has the rocky, the ice and the lava planet's, relicscity.js the city's, relicsalien.js the alien world's.
import { BARREL, FRAMES, LEGS, RING, TORN, WARGUNS, YOKE, ringAt } from '../relics.js';
import { ALIEN_SHAPES } from './relicsalien.js';
import { FOREST_SHAPES } from './relicsforest.js';
import { CITY_SHAPES } from './relicscity.js';
import { LAND_SHAPES } from './relicsland.js';

const TAU = Math.PI * 2, X_ROD = (k, x0, x1, y, z, r, o = {}) => k.rod([x0, y, z], [x1, y, z], r, { seg: 16, ...o });
const each = (n, f) => { for (let i = 0; i < n; i++) f(i); };

/** A row of `n` dark window slits from `a` to `b` up a wall, each `w` long and `h` high. */
function slits(k, a, b, n, { w, h, both = true }) {
  const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]);
  k.detail(() => each(n, (i) => k.box([0.05, h, w], a.map((v, j) => v + ((b[j] - v) * i) / (n - 1)), { paint: 'soot', cut: 0, both, rot: [0, yaw, 0] })));
}

/** A low armoured gunhouse of size `w`, its two barrels `long`, turned by `yaw` at `at`. */
function gunhouse(k, w, long, { at, yaw }) {
  const o = { rot: [0, yaw, 0], pivot: at }, [x, y, z] = at, c = Math.cos(yaw), s = Math.sin(yaw);
  const to = (px, py, pz) => [x + c * px + s * pz, y + py, z - s * px + c * pz];
  k.drum([x, 0], [[-0.3 * w, 0.74 * w, 0.74 * w, 'dark'], [0.06 * w, 0.74 * w, 0.74 * w, 'dark'], [0.06 * w, 0.01, 0.01, 'dark']], { both: false, seg: 20, stand: [y, z] });
  k.hull([[-0.95, 0.5, 0.14, 0.2], [-0.35, 0.78, 0.36, 0.24], [0.6, 0.72, 0.34, 0.24], [0.95, 0.46, 0.2, 0.2]].map(([f, hw, t, b]) => [z + f * w, hw * w, t * w, b * w, x, y + 0.3 * w]),
    { section: 'block', paint: (zz, st) => (zz - z > 0.6 * w ? 'dark' : st < 1 && zz - z > -0.3 * w ? 'accent' : 'body'), ...o });
  for (const px of [-0.23 * w, 0.23 * w]) for (const [from, reach, r, paint] of [[-0.7, -0.7 - long * 0.4, 0.13, 'dark'], [-0.7, -0.7 - long, 0.085, 'metal'], [-0.62 - long, -0.76 - long, 0.12, 'dark']]) {
    k.rod(to(px, 0.32 * w, from * w), to(px, 0.32 * w, reach * w), r * w, { seg: 12, paint });
  }
}

/** The warship's hull from `z0` to `z1`: plates over it, some a shade off, and its frames torn out at the break, at `z` and pointing `way`. */
function warHull(k, z0, z1, { z, way }) {
  const keys = [[-20, 0.2, 2.6, 2.6, 0, 1.2], [-16, 1.7, 2.1, 2.6, 0, 0.8], [-9, 3.1, 1.8, 2.8, 0, 0.3], [4, 3.5, 1.7, 2.9, 0, 0], [14, 3.0, 1.8, 2.6, 0, 0.1], [18, 2.2, 1.9, 1.8, 0, 0.3]].filter((q) => q[0] >= z0 && q[0] <= z1);
  const h = k.hull(keys, { section: 'block', paint: (_, st) => (Math.abs(st) > 2.6 ? 'accent' : Math.abs(st) > 1.2 ? 'body' : 'dark'), ends: ['dark', 'dark'] });
  for (let a = z0 + 1; a < z1 - 2; a += 2.3) k.plate(h, [a, a + 1.9], [1.25, 2.5], { rise: 0.07, lift: 0.12, both: true, paint: (((a * 7) % 3) + 3) % 3 > 2 ? 'patch' : 'body' });
  for (const { x, y, out } of FRAMES) k.rod([x, y, z], [x * 1.06, y, z + way * out], 0.16, { r1: 0.07, seg: 6, paint: 'metal' });
}

const thighKeys = (a, w) => [[-a, 0.34, 0.4, 0.34], [-a * 0.8, 0.44, 0.5, 0.42], [-a * 0.28, 0.56, 0.62, 0.5], [-0.1, 0.42, 0.46, 0.4]].map(([z, ...q]) => [z, ...q.map((v) => v * w), 0, 0]);
const shinKeys = (b, w) => [[-b * 0.74, 0.36, 0.34, 0.32], [-b * 0.6, 0.5, 0.52, 0.4], [-b * 0.26, 0.66, 0.78, 0.5], [-b * 0.1, 0.58, 0.62, 0.44], [-0.2 * w, 0.36, 0.4, 0.34]].map(([z, ...q]) => [z, ...q.map((v) => v * w), 0, 0]);

export const RELIC_SHAPES = {
  /** A great ring's piece: a plated band with a flange down each side, a frame at every length, bare beams where the plate is gone. */
  ring(k) {
    const { R, N, span, from, bare } = RING, step = span / N;
    each(N, (i) => {
      const a = from + i * step, m = a + step / 2, l = step * R * 1.03, turn = [m - Math.PI / 2, 0, 0];
      const seg = (w, h, r, paint, x = 0, len = l) => k.box([w, h, len], ringAt(m, r, x), { paint, both: x > 0, cut: 0.1, rot: turn });
      if (!bare(i)) {
        seg(4.2, 1.1, R, i % 6 === 2 ? 'patch' : 'body');
        seg(3.2, 0.7, R - 0.8, 'dark');
        seg(0.5, 1.7, R - 0.2, i % 5 === 0 ? 'accent' : 'body', 2.0);
        seg(0.7, 0.5, R + 0.7, 'dark', 1.0);
      } else {
        seg(0.3, 0.3, R + 0.3, 'dark', 1.8, l * 1.05);
        seg(0.3, 0.3, R - 0.7, 'metal', 1.5, l * 1.05);
      }
      k.box([4.0, 1.5, 0.22], ringAt(a, R - 0.2), { paint: 'dark', both: false, rot: [a - Math.PI / 2, 0, 0] });
    });
    const end = from + span;
    for (const [x, r, d] of TORN) k.rod(ringAt(end, r, x), ringAt(end + d, r - d * 4, x * 1.15), 0.16, { r1: 0.07, seg: 6, paint: 'metal' });
  },
  /** One of its spokes. */
  spoke(k) {
    k.box([1.3, 1.1, 13], [0, 0, 0], { paint: 'body', both: false });
    k.box([1.42, 1.22, 1.0], [0, 0, -2], { paint: 'accent', both: false });
    for (const z of [-5.8, 3.4]) k.box([1.4, 1.2, 0.3], [0, 0, z], { paint: 'dark', both: false });
  },

  /** The siege walker's yoke: blocks round a circle open in front, the arms that carry its gun, the well its house stood over. */
  yoke(k) {
    const { R, blocks, from, step } = YOKE;
    each(blocks, (i) => {
      const a = ((from + (i + 0.5) * step) * Math.PI) / 180, o = { rot: [0, Math.PI / 2 - a, 0], pivot: [0, 0, 0] }, end = i === 0 || i === blocks - 1;
      const h = k.hull([[-1.12, 0.62, 0.42, 0.62, R, 0], [-0.8, 0.86, 0.62, 0.86, R, 0], [0.8, 0.86, 0.62, 0.86, R, 0], [1.12, 0.62, 0.42, 0.62, R, 0]], { section: 'block', paint: end ? 'accent' : i % 3 === 1 ? 'patch' : 'body', ends: ['dark', 'dark'], ...o });
      k.plate(h, [-0.6, 0.6], [1.2, 2.6], { rise: 0.09, paint: 'body', both: false, ...o });
      k.box([0.5, 0.16, 1.5], [R, 0.68, 0], { paint: 'dark', both: false, ...o });
    });
    for (const s of [-1, 1]) {
      k.hull([[-2.3, 0.3, 0.7, 0.7, s * 1.5, 0], [-1.4, 0.36, 1.1, 1.0, s * 1.5, 0], [0.6, 0.4, 1.0, 1.0, s * 1.6, 0], [3.4, 0.5, 0.5, 0.7, s * 1.9, 0]], { section: 'block', paint: 'body', ends: ['dark', 'dark'] });
      k.rod([s * 1.9, -0.1, 0.6], [s * 4.0, -0.1, 0.9], 0.42, { seg: 14, paint: 'dark' });
      k.rod([s * 1.8, -0.1, -1.2], [s * 3.7, -0.1, -1.9], 0.3, { seg: 12, paint: 'metal' });
    }
    k.box([3.0, 0.5, 3.6], [0, 0, 4.2], { paint: 'dark', both: false });
    k.rod([2.3, 0.5, 4.2], [2.3, 4.6, 4.3], 0.07, { seg: 6, paint: 'metal' });
  },
  /** Its one great gun, about the trunnion, the muzzle at -Z. */
  gun(k) {
    const L = BARREL, rows = [[3.0, 0.01, 'dark'], [3.0, 0.95, 'dark'], [1.4, 1.05, 'body'], [-1.6, 1.0, 'dark'], [-1.6, 0.84, 'body'], [-L * 0.42, 0.74, 'accent'], [-L * 0.45, 0.74, 'dark'], [-L * 0.45, 0.6, 'metal'], [-L * 0.86, 0.5, 'dark'], [-L * 0.86, 0.78, 'dark'], [-L * 0.89, 0.8, 'body'], [-L * 0.93, 0.8, 'dark'], [-L * 0.945, 0.8, 'body'], [-L * 0.985, 0.76, 'dark'], [-L, 0.7, 'dark'], [-L, 0.38, 'soot'], [-L * 0.9, 0.36, 'soot'], [-L * 0.9, 0.01, 'soot']].reverse();
    k.drum([0, 0], rows.map(([z, r], i) => [z, r, r, (rows[i + 1] ?? rows[i])[2]]), { both: false, seg: 24 });
    k.rod([0.55, 0.8, 1.6], [0.55, 0.72, -L * 0.38], 0.2, { seg: 10, paint: 'dark', both: true });
    k.rod([0.55, 0.72, -L * 0.36], [0.34, 0.5, -L * 0.6], 0.1, { seg: 8, paint: 'metal', both: true });
    each(6, (i) => k.box([0.24, 0.3, 0.3], [0, 0.9 - i * 0.012, -2.2 - i * 0.66], { paint: 'dark', both: false }));
    X_ROD(k, -1.3, 1.3, 0, 0, 0.5, { paint: 'metal' });
  },
  /** Half of the house that stood over its core. */
  door(k) {
    const h = k.hull([[-2.1, 0.8, 0.9, 0.4, 0.75, 0], [-1.6, 0.9, 1.8, 0.5, 0.88, 0], [0.9, 0.88, 1.9, 0.5, 0.86, 0], [2.3, 0.62, 1.1, 0.5, 0.62, 0]], { section: 'block', paint: 'body', ends: ['dark', 'dark'] });
    k.plate(h, [-1.4, 0.6], [0, 1.4], { rise: 0.1, paint: 'accent', both: false });
    slits(k, [1.77, 1.05, -1.4], [1.75, 1.05, 0.6], 5, { w: 0.24, h: 0.1, both: false });
    for (const z of [0.9, 1.4, 1.9]) k.box([0.8, 0.5, 0.26], [0.6, 1.6 - (z - 0.9) * 0.5, z], { paint: 'dark', both: false });
  },
  /** Its core, long cold: a drum in a cage of ribs. */
  core(k) {
    k.drum([0, 0], [[0, 0.8, 0.8, 'dark'], [0.5, 1.0, 1.0, 'metal'], [2.0, 1.0, 1.0, 'dark'], [2.5, 0.7, 0.7, 'dark'], [2.5, 0.01, 0.01, 'dark']], { both: false, seg: 18, stand: [0, 0] });
    for (const y of [0.1, 1.25, 2.4]) k.drum([0, 0], [[y - 0.07, 1.08, 1.08, 'dark'], [y - 0.07, 1.35, 1.35, 'dark'], [y + 0.07, 1.35, 1.35, 'dark'], [y + 0.07, 1.08, 1.08, 'dark'], [y - 0.07, 1.08, 1.08, 'dark']], { both: false, seg: 18, stand: [0, 0] });
    each(8, (i) => { const a = (i / 8) * TAU, c = Math.cos(a) * 1.24, s = Math.sin(a) * 1.24; k.rod([c, 0, s], [c, 2.5, s], 0.07, { seg: 6, paint: 'metal' }); });
  },
  /** One of its four small guns. */
  turret(k) {
    const w = 0.8;
    k.drum([0, 0], [[-0.08, 0.5, 0.5, 'dark'], [0.05, 0.5, 0.5, 'dark'], [0.05, 0.01, 0.01, 'dark']], { both: false, seg: 18, stand: [0, 0] });
    k.hull([[-0.72, 0.34, 0.14, 0.14], [-0.3, 0.56, 0.3, 0.22], [0.5, 0.5, 0.28, 0.22], [0.72, 0.34, 0.16, 0.16]].map(([z, ...q]) => [z * w, ...q.map((v) => v * w), 0, 0.22]), { section: 'block', paint: (z) => (z > 0.4 ? 'dark' : 'body') });
    k.rod([0.14, 0.22, -0.4], [0.14, 0.22, -1.0], 0.1, { seg: 10, paint: 'dark', both: true });
    k.rod([0.14, 0.22, -0.4], [0.14, 0.22, -1.8], 0.06, { seg: 10, paint: 'metal', both: true });
  },
  /** A leg from the hip at the origin to the knee, its outer face up. */
  thigh(k) {
    const a = LEGS.thigh, w = LEGS.bulk;
    X_ROD(k, -0.62 * w, 0.62 * w, 0, 0, 0.62 * w, { paint: 'dark' });
    X_ROD(k, -0.7 * w, 0.7 * w, 0, 0, 0.4 * w, { paint: 'metal' });
    const h = k.hull(thighKeys(a, w), { section: 'block', paint: 'body', ends: ['dark', 'dark'] });
    k.plate(h, [-a * 0.74, -a * 0.3], [0, 1.7], { rise: 0.09 * w, paint: 'body', both: true });
    k.plate(h, [-a * 0.52, -a * 0.44], [0, 1.6], { rise: 0.13 * w, paint: 'accent', both: true });
    k.box([0.2 * w, 0.26 * w, a * 0.4], [0.6 * w, 0.05 * w, -a * 0.5], { paint: 'dark', both: true });
  },
  /** From the knee to the ankle: the knee's drum, a greave that swells, a bare strut. */
  shin(k) {
    const b = LEGS.shin, w = LEGS.bulk;
    X_ROD(k, -0.78 * w, 0.78 * w, 0, 0, 0.72 * w, { paint: 'dark', seg: 22 });
    X_ROD(k, -0.86 * w, 0.86 * w, 0, 0, 0.34 * w, { paint: 'metal' });
    const h = k.hull(shinKeys(b, w), { section: 'belt', paint: 'body', ends: ['dark', 'dark'] });
    k.plate(h, [-b * 0.58, -b * 0.16], [0, 1.6], { rise: 0.1 * w, paint: 'body', both: true });
    k.plate(h, [-b * 0.5, -b * 0.44], [0, 1.9], { rise: 0.15 * w, paint: 'accent', both: true });
    k.plate(h, [-b * 0.3, -b * 0.2], [2.4, 3.4], { rise: 0.06 * w, paint: 'dark', both: true });
    k.rod([0, 0, -b * 0.7], [0, 0, -b], 0.27 * w, { r1: 0.24 * w, seg: 14, paint: 'metal' });
    k.rod([0, 0, -b * 0.7], [0, 0, -b * 0.8], 0.36 * w, { seg: 14, paint: 'dark' });
    k.rod([0.42 * w, -0.1 * w, -b * 0.55], [0.34 * w, -0.05 * w, -b * 0.95], 0.08 * w, { seg: 8, paint: 'metal', both: true });
  },
  /** At the ankle: a hub and four splayed toes. */
  foot(k) {
    const r = LEGS.reach, w = LEGS.bulk;
    k.drum([0, 0], [[-0.62, 0.62, 'dark'], [-0.5, 0.66, 'dark'], [-0.1, 0.42, 'metal'], [0.3, 0.34, 'metal'], [0.34, 0.01, 'metal']].map(([y, q, p]) => [y * w, q * w, q * w, p]), { both: false, seg: 16, stand: [0, 0] });
    each(4, (i) => {
      const a = (i / 4) * TAU + Math.PI / 4;
      k.hull([[-r, 0.26, 0.06, 0.14, -0.52], [-r * 0.8, 0.36, 0.2, 0.16, -0.52], [-r * 0.3, 0.3, 0.42, 0.18, -0.42], [0, 0.22, 0.4, 0.2, -0.3]].map(([z, hw, t, b, y]) => [z, hw * w, t * w, b * w, 0, y * w]), { section: 'block', paint: (z) => (z < -r * 0.8 ? 'dark' : 'body'), rot: [0, a, 0], pivot: [0, 0, 0] });
    });
  },

  /** The warship's bow, broken off. */
  bow(k) {
    warHull(k, -20, -9, { z: -9, way: 1 });
    k.rod([0, 2.6, -15], [0, 5.0, -15.4], 0.12, { seg: 6, paint: 'metal' });
    gunhouse(k, 1.5, 2, WARGUNS.bow);
  },
  /** Her after part: a stepped house, a raked tower, a mast. */
  stern(k) {
    warHull(k, 4, 18, { z: 4, way: -1 });
    for (const [a, b, w, y, t] of [[4.4, 11, 2.3, 1.6, 1.4], [4.7, 9, 1.8, 2.9, 1.4], [5.1, 7.4, 1.3, 4.2, 1.3]]) {
      k.hull([[a, w * 0.9, t, 0.1, 0, y], [b, w * 0.9, t, 0.1, 0, y]], { section: 'block', paint: 'body', ends: ['dark', 'dark'] });
      slits(k, [w * 0.9, y + t * 0.55, a + 0.5], [w * 0.9, y + t * 0.55, b - 0.5], Math.round((b - a) * 1.2), { w: 0.34, h: 0.2 });
    }
    k.hull([[7.4, 0.9, 3.4, 0.1, 0, 5.4], [8.6, 1.15, 4.4, 0.1, 0, 4.2], [10.6, 1.0, 2.2, 0.1, 0, 2.9], [11.6, 0.6, 1.2, 0.1, 0, 2.9]], { section: 'block', paint: (z) => (z < 8 ? 'dark' : 'body'), ends: ['dark', 'dark'] });
    k.box([2.6, 0.35, 0.7], [0, 8.2, 8.1], { paint: 'accent', both: false });
    k.drum([0, 0], [[8.4, 0.7, 0.7, 'dark'], [9.2, 0.9, 0.9, 'patch'], [9.6, 0.3, 0.3, 'dark'], [9.6, 0.01, 0.01, 'dark']], { both: false, seg: 14, stand: [0, 8.4] });
    k.rod([0, 5.4, 5.6], [0.3, 10.5, 6.2], 0.16, { seg: 8, paint: 'metal' });
    k.rod([-1.3, 8.4, 5.9], [1.7, 8.7, 5.9], 0.09, { seg: 6, paint: 'metal' });
    k.rod([-0.8, 9.6, 6], [1.2, 9.8, 6], 0.07, { seg: 6, paint: 'metal' });
    gunhouse(k, 1.5, 2, WARGUNS.stern);
  },

  /** A dead beacon: a lattice mast, a gallery, a lamp gone dark, a panel hanging off it. */
  beacon(k) {
    k.place([0, 0, 0], 0.8, () => {
      const legs = [[0.7, 0.7], [-0.7, 0.7], [-0.7, -0.7], [0.7, -0.7]];
      legs.forEach(([x, z], i) => {
        const [u, v] = legs[(i + 1) % 4];
        k.rod([x, -2, z], [x * 0.2, 7, z * 0.2], 0.09, { seg: 6, paint: 'dark' });
        each(5, (j) => { const q = 1 - j * 0.15, w = 1 - (j + 1) * 0.15; k.rod([x * q, j * 1.35, z * q], [u * w, (j + 1) * 1.35, v * w], 0.055, { seg: 4, paint: 'metal' }); });
      });
      k.drum([0, 0], [[4.6, 0.01, 0.01, 'dark'], [4.6, 1.1, 1.1, 'dark'], [4.8, 1.2, 1.2, 'accent'], [5.0, 1.2, 1.2, 'dark'], [5.0, 0.01, 0.01, 'dark']], { both: false, seg: 14, stand: [0, 0] });
      k.drum([0, 0], [[6.9, 0.5, 0.5, 'dark'], [7.3, 0.62, 0.62, 'glass'], [8.1, 0.5, 0.5, 'accent'], [8.5, 0.1, 0.1, 'dark']], { both: false, seg: 12, stand: [0, 0] });
      k.box([2.4, 1.6, 0.12], [0.9, 3.4, 0], { paint: 'metal', both: false, rot: [0.2, 0.5, 0.3] });
    });
  },
  ...LAND_SHAPES,
  ...CITY_SHAPES,
  ...ALIEN_SHAPES,
  ...FOREST_SHAPES,
};
