// Choice A, shelled: the Bloom's still creatures in fitted plates of bone that open, their light in the seams and behind
// them. States: `open` (0 to 1, about to act), `hurt`, `dead`. Each lies inside today's hit shape (costs.mjs).
import { BONE, DARK, HORN, IVORY, LIGHT, PLUM, TAU, along, cross, each, hash, mix, model, round, turnAbout, unit, work } from './shellwork.js';

export const ACID = 0x86e010, BROOD = 0xff7428, PINK = 0xff60c0;
/** The light and the wounds of a creature `size` big, struck at `hit` ([x, y, z]). */
export const lit = ({ open = 0, hurt = 0, dead = 0 }, { size, inner, hit, beat = 1, ...more }) => ({ size, inner, dead, charge: open, beat: beat * (1 + (inner === ACID ? 0.25 : 0.6) * open), ...(hurt && { hit, ripple: size * 1.55, crack: size * 1.75 }), ...more });

/** A leaf of shell on something round: at angle `a`, `half` wide each way (by v), its outside `[r, y]` along `line`; `twist` round it, `lap` one side over the next, `keel` down its back, laid open by `lean` about its foot. */
export function leaf(s, a, line, half, { twist = 0, lap = 0, keel = 0, lean = 0, drop = 0, ...o } = {}) {
  const P = (u, v) => { const [r, y] = along(line, v), w = Array.isArray(half) ? along(half, v) : half, x = 2 * u - 1; return round(a + twist * v + x * w, Math.max(0.02, r * (1 + lap * x) + keel * (1 - Math.abs(x)) * (1 - 0.6 * v)), y); };
  const foot = round(a, ...line[0]), draw = () => s.plate(P, { out: round(a + twist * 0.5, 1, 0), ...o });
  return lean || drop ? s.within(turnAbout(foot, [-Math.cos(a), 0, -Math.sin(a)], lean, [0, -drop, 0]), draw) : draw();
}
/** Armour laid over a bent back: lames across the line `spine` at `stops`, each lapped over the next; `r(t)` half its width, `h(t)` its height; `from`, `to` the angles it spans off straight up; `lift(i)` how far one is raised. */
export function lames(s, spine, stops, { r, h, span = 1.6, lap = 0.3, keel = 0.12, lift = () => 0, back = [0, 1, 0], ...o }) {
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i], b = stops[i + 1] + (stops[i + 1] - stops[i]) * lap, up = lift(i);
    s.plate((u, v) => {
      const t = mix(a, b, v), p = along(spine, t), way = unit(along(spine, Math.min(1, t + 0.02)).map((x, k) => x - along(spine, Math.max(0, t - 0.02))[k])), side = [1, 0, 0], n = unit(cross(side, way)), sign = n[0] * back[0] + n[1] * back[1] + n[2] * back[2] < 0 ? -1 : 1;
      const x = (2 * u - 1) * span, q = 1 + 0.12 * (1 - v) + 0.0 * i + up * (1 - v) * 0.28, ridge = keel * Math.max(0, 1 - Math.abs(x) * 1.6);
      return p.map((c, k) => c + side[k] * Math.sin(x) * r(t) * q + sign * n[k] * (Math.cos(x) + ridge) * h(t) * q);
    }, { out: back, ...o });
  }
}
/** A claw that grips the ground, from the body at `r0`, `y0` over a knee to its point at `r1`. */
const THIGH = (u, v) => (v < 0.3 ? PLUM : BONE), FLANK = (u) => (u < 0.2 || u > 0.8 ? PLUM : BONE), HEM = (u, v) => (v < 0.3 ? PLUM : BONE);
export const claw = (s, a, r0, y0, r1, w, o = {}) => { const m = r1 - r0; s.horn([round(a, r0, y0), round(a, r0 + m * 0.36, y0 + w * 1.7), round(a, r0 + m * 0.74, y0 * 0.45 + w * 0.9), round(a, r1, -w * 0.6)], [[w * 0.7, w * 0.8], [w * 0.95, w], [w * 0.6, w * 0.62], [0.02, 0.02]], { side: [Math.cos(a), 0, Math.sin(a)], rows: 8, n: 4, paint: THIGH, ...o }); };
const FALL = [0.55, 1.2, 0.8, 1.45, 0.65, 1.05, 1.3]; // how far each leaf of a dead one has dropped open

/** The spitter: a hunched back of lames on six claws, its head a beak of four jaws that opens at you. */
export function spitter(state = {}) {
  const { open = 0, dead = 0 } = state, s = work(), spine = dead ? [[0, 0.8, 2.4], [0, 3.2, 2.2], [0, 3.9, 0.4], [0, 2.7, -1.6]] : [[0, 0.8, 1.4], [0, 3.4, 2.3], [0, 5.4, 1.7], [0, 6.0 - 0.3 * open, 0.1 + 0.4 * open]];
  each(6, (a) => claw(s, a, 2.6, 1.7, 7.2, 0.8), 0.5);
  s.core([0, 0.8, 0.3], [3.6, 2.4, 3.6], { nu: 10, nv: 5, paint: PLUM, from: 0.4 });
  // Its foot: pointed plates, plum behind bone, the light under them.
  each(6, (a) => leaf(s, a, [[4.2, 0.2], [3.8, 1.6], [3.0, 3.4], [2.7, 4.5]], [0.34, 0.36, 0.2, 0.02], { t: 0.22, nu: 2, nv: 3, keel: 0.3, paint: PLUM, rim: HORN }), 0.5);
  each(6, (a) => leaf(s, a, [[4.7, 0.0], [4.4, 1.3], [3.7, 2.7], [3.6, 3.7]], [0.36, 0.4, 0.26, 0.02], { t: 0.3, nu: 2, nv: 4, keel: 0.45, paint: HEM }));
  // The neck: a throat of light, armoured down its back, a spur on every lame.
  s.horn(spine, [[1.9, 1.6], [1.5, 1.35], [1.25, 1.2], [1.0, 1.0]], { n: 10, rows: 9, paint: LIGHT, tip: null, flow: [0, 0.85] });
  const w = (t) => mix(2.6, 1.6, t), h = (t) => mix(2.2, 1.5, t), back = dead ? [0, 1, 0.5] : [0, 0.6, 1];
  lames(s, spine, [1.0, 0.78, 0.56, 0.34, 0.1], { r: w, h, span: 1.75, back, t: 0.24, nu: 6, nv: 3, keel: 0.34, lap: 0.2, paint: FLANK, lift: () => 0.35 + 0.9 * open });
  for (const t of dead ? [0.3, 0.6] : [0.2, 0.42, 0.64, 0.86]) { const p = along(spine, t), k = h(t) * 1.35; s.horn([[0, p[1] + k * t * 0.8, p[2] + k * (1 - 0.3 * t)], [0, p[1] + k * (0.25 + t), p[2] + k * 1.35], [0, p[1] + k * (0.65 + 1.0 * t), p[2] + k * 1.5]], [[0.3, 0.5], [0.22, 0.34], [0.02, 0.02]], { rows: 3, n: 4 }); }
  // The head, drawn as if it looked straight up, then laid forward.
  const at = spine.at(-1), tip = dead ? 2.1 : 1.32 + 0.1 * open;
  s.within(turnAbout([0, 0, 0], [1, 0, 0], -tip, [0, at[1], at[2]]), () => {
    s.horn([[0, -0.9, 0], [0, 0.35, 0]], [[1.5, 1.5], [1.85, 1.85]], { n: 8, rows: 1, paint: PLUM, tip: null });
    s.core([0, 0.6 + 0.9 * open, 0], [1.1, 1.3, 1.1], { nu: 10, nv: 5, flow: 1 });
    each(4, (a, i) => {
      const lean = dead ? FALL[i] * 0.45 : 0.72 * open;
      leaf(s, a, [[1.55, 0.0], [1.95, 1.1], [1.55, 2.7], [0.85, 4.1], [0.1, 5.3]], [0.62, 0.66, 0.6, 0.5, 0.2], { t: 0.26, nu: 4, nv: 6, keel: 0.42, lean, flow: [0.7, 1] });
      if (open || dead) s.within(turnAbout(round(a, 1.55, 0), [-Math.cos(a), 0, -Math.sin(a)], lean), () => { for (const x of [-1, 1]) for (const [y, r, l] of [[1.3, 1.8, 0.95], [2.3, 1.55, 0.85], [3.2, 1.15, 0.6]]) s.horn([round(a + x * 0.6, r, y), round(a + x * 0.36, r - l, y + 0.35)], [[0.2, 0.2], [0.02, 0.02]], { rows: 1, n: 4, paint: IVORY }); });
    }, 0.5);
  });
  return s.finish(lit(state, { size: 2.6, inner: ACID, hit: [-2.3, 4.4, 1.0] }));
}

/** The hatching sac: a great bud of plates wound shut over its light, plum leaves behind bone, thorned plates round its foot. */
export function sac(state = {}) {
  const { open = 0, dead = 0 } = state, s = work(), wind = 0.85;
  each(7, (a) => claw(s, a, 7.0, 2.2, 13.2, 1.25), 0.2);
  s.core([0, 0.6, 0], [8.0, 2.6, 8.0], { nu: 14, nv: 5, paint: DARK, from: 0.45 });
  if (dead) s.core([0, 2.0, 0], [4.4, 2.4, 4.4], { nu: 12, nv: 6 }); else s.core([0, 7.0, 0], [4.7 + 0.2 * open, 6.6 + 0.3 * open, 4.7 + 0.2 * open], { nu: 14, nv: 9, flow: 0.8 });
  const n = 5, bud = [[6.0, 1.4], [7.2, 4.6], [6.3, 8.6], [3.9, 12.2], [1.7, 14.2], [1.35, 16.0]], inner = [[5.4, 1.4], [6.4, 4.6], [5.5, 8.6], [3.3, 11.9], [1.4, 13.8]];
  each(n, (a, i) => leaf(s, a, inner, [0.17, 0.18, 0.17, 0.14, 0.03], { t: 0.3, nu: 2, nv: 6, twist: wind, keel: 0.35, paint: PLUM, rim: HORN, lean: dead ? FALL[i + 1] * 0.3 : 0.12 * open, flow: [0.3, 1] }), 0.75);
  each(n, (a, i) => { if (dead && (i === 1 || i === 4)) return; leaf(s, a, bud, [0.37, 0.4, 0.42, 0.42, 0.36, 0.05], { t: 0.45, nu: 4, nv: 7, twist: wind, keel: 0.9, lean: dead ? FALL[i] * 0.42 : 0.05 + 0.27 * open, flow: [0.3, 1] }); }, 0.25);
  each(7, (a, i) => leaf(s, a, [[9.1, 0.2], [9.3, 2.6], [8.4, 5.0], [8.9, 7.6 - 1.2 * (i % 2)]], [0.4, 0.43, 0.3, 0.02], { t: 0.45, nu: 2, nv: 5, keel: 1.1, paint: HEM, lean: dead ? 0.3 * FALL[i] : 0.16 * open }), 0.7);
  return s.finish(lit(state, { size: 5, inner: BROOD, hit: round(-0.5, 7.0, 7.6), beat: 1.9 }));
}

/** The broad hive: seven arches of shell, each standing over the one behind, the brood's light under every lip and between the ribs of its front; three hollow horns on its back that its young leave by. */
export function hive(state = {}) {
  const { open = 0, dead = 0 } = state, s = work(), k = dead ? 0.72 : 1, N = 7, Z = [-12.6, 13.0], spine = [[0, 0.3, Z[0]], [0, 0.3, Z[1]]];
  const r = (t) => along([5.2, 9.4, 11.6, 11.9, 10.6, 8.0, 4.6, 1.4], t), h = (t) => along([3.7, 7.2, 9.9, 10.7, 9.4, 7.0, 4.2, 1.2], t) * k, stops = Array.from({ length: N + 1 }, (_, i) => (i / N) * 0.92), q = 1.12 + 0.08 * open;
  for (let i = 0; i < N; i++) s.core([0, 0.3, mix(...Z, stops[i] + 0.06)], [r(stops[i] + 0.05) * 0.93, h(stops[i] + 0.05) * 0.93, i ? 1.9 : 1.0], { nu: 12, nv: 4, from: 0.48, flow: i / N });
  lames(s, spine, stops, { r, h, span: 1.5, keel: 0.15, t: 0.55, nu: 8, nv: 3, lap: 0.2, paint: FLANK, lift: (i) => (dead ? 0.7 * hash(i, 4) - 0.4 : 0.1 + 0.55 * open) });
  for (let i = 0; i < N; i++) {
    const t = stops[i], z = mix(...Z, t), w = r(t) * q, y = h(t) * q;
    for (const x of [1, -1]) { // spines at each arch's foot and on its shoulder, swept back
      s.horn([[x * w * 0.96, h(t) * 0.3, z + 0.6], [x * (w + 1.1), h(t) * 0.16 + 0.5, z + 1.7], [x * (w + 0.8), -0.3, z + 3.4]], [[0.95, 0.6], [0.7, 0.44], [0.02, 0.02]], { side: [0, 0, 1], rows: 4, n: 4 });
      s.horn([[x * w * 0.68, y * 0.7, z + 0.5], [x * w * 0.78, y * 0.84, z + 1.0], [x * w * 0.8, y * 0.98, z + 2.6]], [[0.42, 0.6], [0.3, 0.42], [0.02, 0.02]], { rows: 3, n: 4 });
    }
    s.horn([[0, y * 1.08, z + 0.2], [0, y * 1.14 + 0.8, z + 1.0], [0, y * 1.14 + 1.5, z + 2.8]], [[0.45, 0.9], [0.34, 0.6], [0.02, 0.02]], { rows: 3, n: 4 });
  }
  // Ribs down its open front, horns out over it, and a collar of pointed plates either side.
  for (let i = -2; i <= 2; i++) { const x = i * 1.75, y = Math.sqrt(Math.max(0.04, 1 - (x / 5.2) ** 2)) * 3.9 * k; s.horn([[x * 0.95, y * 1.05, Z[0] + 0.2], [x * 1.06, y * 0.6, Z[0] - 0.9 - 0.5 * open], [x * 1.1, -0.4, Z[0] - 0.7]], [[0.5, 0.36], [0.46, 0.34], [0.3, 0.24]], { side: [1, 0, 0], rows: 4, n: 4, tip: null }); }
  for (const x of [1, -1]) {
    s.horn([[x * 3.6, 3.4 * k, Z[0] + 1.0], [x * 5.8, 5.2 * k, Z[0] - 0.2], [x * 5.6, 8.0 * k, Z[0] - 0.6]], [[0.95, 0.8], [0.7, 0.58], [0.02, 0.02]], { rows: 5, n: 4 });
    s.horn([[x * 5.0, 1.0, Z[0] + 1.4], [x * 6.2, 0.9, Z[0] - 0.6], [x * 3.6, 0.2, Z[0] - 1.9]], [[0.85, 0.6], [0.7, 0.5], [0.02, 0.02]], { side: [0, 1, 0], rows: 5, n: 4 });
  }
  // The horns its young leave by: hollow, four claws of bone at the mouth, lit within.
  for (const [x, z, l, w] of [[0, 1.2, 5.4, 2.0], [-5.8, -2.4, 5.2, 1.55], [5.8, -2.4, 5.2, 1.55]]) {
    const t = (z - Z[0]) / (Z[1] - Z[0]), y0 = h(t) * Math.sqrt(Math.max(0.1, 1 - (x / r(t)) ** 2)), l1 = l * (dead ? 0.55 : 1), P = [[x, y0 - 0.6, z], [x * 1.12, y0 + l1 * 0.5, z + 0.5], [x * 1.35, y0 + l1, z - 1.2]], g = 1 + 0.22 * open;
    s.horn(P, [[w * 1.8, w * 1.8], [w * 0.95, w * 0.95], [w * 0.95 * g, w * 0.95 * g]], { n: 8, rows: 4, tip: null, paint: PLUM });
    each(4, (a) => s.horn([[x + Math.sin(a) * w * 1.6, y0 - 0.3, z - Math.cos(a) * w * 1.6], [x * 1.12 + Math.sin(a) * w * 1.02, y0 + l1 * 0.5, z + 0.5 - Math.cos(a) * w * 1.02], [P[2][0] + Math.sin(a) * w * 1.1 * g, P[2][1] + 0.2, P[2][2] - Math.cos(a) * w * 1.1 * g], [P[2][0] + Math.sin(a) * w * (0.4 + 0.9 * open), P[2][1] + w * 1.6, P[2][2] - 0.6 - Math.cos(a) * w * (0.4 + 0.9 * open)]], [[w * 0.62, w * 0.34], [w * 0.5, w * 0.28], [w * 0.52, w * 0.24], [0.02, 0.02]], { side: [Math.cos(a), 0, Math.sin(a)], rows: 6, n: 4 }), 0.5);
    s.horn([P[2], mix(P[2], P[1], 0.35)], [[w * 0.95 * g, w * 0.95 * g], [w * 0.6, w * 0.6]], { n: 8, rows: 1, paint: DARK, tip: null }); s.core(mix(P[2], P[1], 0.1), [w * 0.8, w * 0.55, w * 0.8], { nu: 8, nv: 4, flow: 1 });
  }
  return s.finish(lit(state, { size: 5.5, inner: BROOD, hit: [-7.4, 6.6, -6.6] }));
}

/** The tall hive: a spindle of four long blades wound round a stem of light, their points parted at its top. */
export function tall(state = {}) {
  const { open = 0, dead = 0 } = state, s = work(), k = dead ? 0.72 : 1, line = [[5.6, 0], [4.3, 3.2], [3.9, 7.4], [3.0, 12], [2.5, 15.2], [3.2 + 1.2 * open, 18.0]].map(([r, y]) => [r, y * k]);
  each(4, (a) => claw(s, a, 4.0, 1.6, 9.4, 1.25), 0.5);
  s.horn([[0, 0, 0], [0, 5 * k, 0], [0, 11 * k, 0], [0, 16.4 * k, 0]], [[3.4, 3.4], [2.9 + 0.25 * open, 2.9 + 0.25 * open], [2.1 + 0.2 * open, 2.1 + 0.2 * open], [1.5 + 0.5 * open, 1.5 + 0.5 * open]], { n: 10, rows: 7, paint: LIGHT, tip: null, flow: [0, 1] });
  s.core([0, 16.4 * k, 0], [1.5 + 0.5 * open, 1.2 + 0.7 * open, 1.5 + 0.5 * open], { nu: 10, nv: 4, flow: 1 });
  each(4, (a, i) => { if (dead && i === 0) return; leaf(s, a, line, [0.62, 0.66, 0.64, 0.6, 0.46, 0.05], { twist: 1.9, lap: 0.07, keel: 0.4, t: 0.4, nu: 3, nv: 10, paint: (u) => (u > 0.68 ? PLUM : BONE), bevel: 0.08, flow: [0, 1], lean: dead ? 0.1 * FALL[i] : 0.08 * open }); });
  each(4, (a, i) => { for (const [v, l] of [[0.24, 2.0], [0.5, 1.7], [0.74, 1.4]]) { if (dead && i === 0) continue; const [r, y] = along(line, v), b = a + 1.9 * v; s.horn([round(b, r + 0.2, y), round(b, r + l * 0.7, y + 0.5), round(b, r + l, y + 1.9)], [[0.5, 0.42], [0.36, 0.3], [0.02, 0.02]], { side: [Math.cos(b), 0, Math.sin(b)], rows: 3, n: 4 }); } });
  return s.finish(lit(state, { size: 4.6, inner: BROOD, hit: round(-0.6, 4.0, 8.4), beat: 1.05 }));
}

/** The acid sac: a pointed globe of green light in four hooked plates that do not quite meet, a thorn on the back of each. */
export function pod(state = {}) {
  const { open = 0, dead = 0 } = state, s = work(), lean = (i) => (dead ? 0.25 * FALL[i] : 0.2 * open), line = [[1.9, 0.3], [3.0, 1.6], [3.15, 3.2], [2.3, 5.2], [0.95, 6.5], [0.75, 7.2]];
  each(4, (a) => claw(s, a, 2.0, 0.6, 3.2, 0.36, { rows: 5 }));
  if (dead) s.core([0, 1.0, 0], [2.3, 0.8, 2.3], { nu: 10, nv: 5 }); else { s.core([0, 3.0, 0], [2.7, 2.6, 2.7], { nu: 12, nv: 5, to: 0.55, flow: 0.7 }); s.horn([[0, 3.0, 0], [0, 4.6, 0], [0, 5.8, 0], [0, 6.8, 0]], [[2.7, 2.7], [2.3, 2.3], [1.35, 1.35], [0.15, 0.15]], { n: 12, rows: 5, paint: LIGHT, tip: null, flow: [0.7, 1] }); }
  each(4, (a, i) => leaf(s, a, [[2.4, 0.2], [3.1, 1.2], [3.1, 2.4]], [0.3, 0.3, 0.02], { t: 0.16, nu: 2, nv: 2, keel: 0.2, paint: PLUM, rim: HORN, lean: lean(i) }));
  each(4, (a, i) => {
    leaf(s, a, line, [0.5, 0.5, 0.42, 0.36, 0.34, 0.05], { t: 0.2, nu: 2, nv: 6, twist: 0.35, keel: 0.5, lean: lean(i), paint: HEM });
    s.within(turnAbout(round(a, 1.9, 0.3), [-Math.cos(a), 0, -Math.sin(a)], lean(i)), () => { for (const [v, l] of [[0.5, 0.8], [0.72, 0.65]]) { const [r, y] = along(line, v), b = a + 0.35 * v; s.horn([round(b, r + 0.1, y - 0.2), round(b, r + l * 0.75, y + 0.35), round(b, r + l * 0.8, y + 1.1)], [[0.26, 0.22], [0.18, 0.15], [0.01, 0.01]], { side: [Math.cos(b), 0, Math.sin(b)], rows: 3, n: 4 }); } });
  }, 0.5);
  return s.finish(lit(state, { size: 1.9, inner: ACID, hit: round(-0.5, 3.1, 3.6), beat: 1.0 }));
}

/** The spire: one great horn wound of three strands, light down the grooves between them. */
export function spire(state = {}) {
  const { dead = 0 } = state, s = work(), top = dead ? 0.62 : 1, bend = (y) => 1.5 * (y / 40) ** 2, wide = (y) => 3.35 * (1 - y / 41) ** 0.8;
  const strand = (off, y0, y1, r, w, o) => s.horn(Array.from({ length: 9 }, (_, i) => { const y = mix(y0, y1, i / 8), a = off + y * 0.17, q = wide(y) * r; return [bend(y) + Math.sin(a) * q, y, -Math.cos(a) * q]; }), Array.from({ length: 9 }, (_, i) => { const q = wide(mix(y0, y1, i / 8)); return [q * w, q * w]; }), { rows: 30, n: 6, side: [1, 0, 0], ...o });
  each(3, (a, i) => strand(a, -1, dead ? [24, 21, 26][i] : 39.2, 0.5, 0.62, { tip: null }));
  s.horn([[0, -1, 0], [bend(20), 20 * top, 0], [bend(39), 38.5 * top, 0]], [[2.95, 2.95], [1.9, 1.9], [0.05, 0.05]], { n: 8, rows: 6, paint: LIGHT, tip: null, flow: [0, 1] });
  each(5, (a) => claw(s, a, 2.2, 2.0, 4.6, 0.85), 0.5);
  each(6, (a) => leaf(s, a, [[4.1, 0], [3.7, 2.4], [2.9, 4.6]], [0.5, 0.46, 0.06], { t: 0.35, nu: 2, nv: 3, keel: 0.3 }));
  for (let i = 0; i < 6; i++) { const y = 7 + i * 4.4, a = 4.71 + (i % 2 ? 0.35 : -0.35); if (dead && y > 20) break; const r = wide(y); s.horn([round(a, r * 0.8, y), round(a, r * 1.5, y + 0.9), round(a, r * 1.75, y + 3.4)].map(([x, h, z]) => [x + bend(y), h, z]), [[r * 0.26, r * 0.22], [r * 0.18, r * 0.16], [0.02, 0.02]], { rows: 3, n: 4 }); }
  return s.finish(lit(state, { size: 4, inner: ACID, hit: [-2, 12, -2], beat: 1.1 }));
}

/** The spore: a seed shut in hooked plates, its light where they meet, three spurs behind it. */
export function spore(state = {}) {
  const s = work(); s.core([0, 0, 0], [0.56, 0.6, 0.56], { nu: 8, nv: 6, flow: 1 });
  s.within(turnAbout([0, 0, 0], [1, 0, 0], -Math.PI / 2), () => {
    each(4, (a) => leaf(s, a, [[0.34, -0.62], [0.74, -0.2], [0.68, 0.35], [0.12, 0.92]], [0.5, 0.6, 0.55, 0.3], { t: 0.1, nu: 2, nv: 4, keel: 0.14, twist: 0.5 }));
    each(4, (a) => s.horn([round(a + 0.3, 0.55, -0.1), round(a + 0.3, 0.88, 0.05), round(a + 0.35, 0.86, 0.45)], [[0.13, 0.1], [0.09, 0.08], [0.01, 0.01]], { side: [Math.cos(a), 0, Math.sin(a)], rows: 3, n: 4 }), 0.5);
    each(3, (a) => s.horn([round(a, 0.3, -0.45), round(a, 0.42, -0.75), round(a, 0.26, -0.96)], [[0.11, 0.09], [0.07, 0.06], [0.01, 0.01]], { side: [Math.cos(a), 0, Math.sin(a)], rows: 3, n: 4, paint: HORN }));
  });
  return s.finish(lit(state, { size: 0.55, inner: PINK, hit: [-0.4, 0.4, -0.4], beat: 1.8 }));
}
const S = [27, 16, 27], G = { ground: 0.8 };
export const SHELLED = [model('spitter A', [13, 10, 13], spitter, { ground: 0.4 }), model('sac A', S, sac, G), model('hive A', [29, 18, 29], hive, G), model('tall A', [21, 20, 21], tall, G), model('pod A', [8, 7.3, 8], pod, { ground: 0.3 }), model('spire A', [12, 40, 12], spire, { ground: 1 }), model('spore A', [1.8, 1.8, 2], spore, { ground: null, unit: 0.8 })];
