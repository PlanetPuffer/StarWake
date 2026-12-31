// A navy's ship once the Bloom has it, two ways, for the dart, the strafer and the gunboat of both navies. A drawing to judge: the game does not use it.
//   A, repainted: the navy's build whole, its hull in stained bone, its stripes plum, its lights acid, a few hard shell plates laid along it with light in the seams.
//   B, taken over: that, with one part of it (a wing, the nose or the back) gone and grown again in the manner of the Bloom's own flyers.
// One material a hull, as today. The sheets (`npm run round`): sheet-a.js, sheet-b.js.
import { BLOOM_PAINT } from '../../../src/gen/palettes.js';
import { createRng } from '../../../src/core/rng.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { drawRaider } from '../../../src/gen/shipkit/raiders.js';
import { BONE, IVORY, LIGHT, PLUM, hash, mix, shellwork } from '../../../src/gen/shipkit/shellparts.js';
import { ROLE_RADIUS } from '../../../src/gen/shipplan.js';
import { planSideShip } from '../../../src/gen/sidekits.js';

const { sin, cos, min, max, abs } = Math, DEG = Math.PI / 180;
const add = (a, b, q = 1) => a.map((v, i) => v + b[i] * q), list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export const ROLES = ['dart', 'strafer', 'gunboat'], SIDES = ['compact', 'hegemony'], ACID = 0x86e010;
const middleOf = (role) => (ROLE_RADIUS[role][0] + ROLE_RADIUS[role][1]) / 2;

// ---------- paint ----------
// The navy's hull is bone gone dull, darker than the shell that grew on it; both are paints of the one material.
const OLD = { body: 'primer', patch: 'iron', accent: 'mark', dark: 'dark', glass: 'glass' };
const PAINTS = { ...BLOOM_PAINT, vein: ACID, fire: 0xb4f04a, lamp: ACID, glass: 0x1b1220, soot: 0x0c080e, primer: 0x857b66, iron: 0x6a5f52, mark: 0x5a2f52 };
const PALETTE = { body: BLOOM_PAINT.body, accent: BLOOM_PAINT.accent, patch: BLOOM_PAINT.patch, dark: BLOOM_PAINT.dark, glow: ACID, engine: ACID, rim: BLOOM_PAINT.rim };

// ---------- the hull it lies on ----------
/** The navy's ship as faces to lay shell on, less its turrets. */
const hulls = new Map();
function hullOf(role, side) {
  const id = `${role} ${side}`;
  if (hulls.has(id)) return hulls.get(id);
  const k = createKit();
  drawRaider(k, { role, side });
  const g = k.finish(), p = g.attributes.position.array, part = g.attributes.part.array, faces = [];
  for (let i = 0; i < part.length; i += 3) if (!/turret|gun/.test(k.parts[part[i]]?.name ?? '') || role !== 'gunboat') faces.push([p.slice(i * 3, i * 3 + 3), p.slice(i * 3 + 3, i * 3 + 6), p.slice(i * 3 + 6, i * 3 + 9)]);
  /** How far out along `way` from `from` the hull still is; 0 where there is none. */
  const reach = (from, way) => {
    let far = 0;
    for (const [a, b, c] of faces) {
      const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const h = [way[1] * f[2] - way[2] * f[1], way[2] * f[0] - way[0] * f[2], way[0] * f[1] - way[1] * f[0]], det = e[0] * h[0] + e[1] * h[1] + e[2] * h[2];
      if (abs(det) < 1e-9) continue;
      const s = [from[0] - a[0], from[1] - a[1], from[2] - a[2]], u = (s[0] * h[0] + s[1] * h[1] + s[2] * h[2]) / det;
      if (u < 0 || u > 1) continue;
      const q = [s[1] * e[2] - s[2] * e[1], s[2] * e[0] - s[0] * e[2], s[0] * e[1] - s[1] * e[0]], v = (way[0] * q[0] + way[1] * q[1] + way[2] * q[2]) / det;
      if (v < 0 || u + v > 1) continue;
      far = max(far, (f[0] * q[0] + f[1] * q[1] + f[2] * q[2]) / det);
    }
    return far;
  };
  hulls.set(id, { reach });
  return hulls.get(id);
}
/** A sheet over the hull: `ray(u, v)` its `[from, way]`, felt out once on a grid and eased over the hull's steps, never below them. `least`: how far out it lies where there is no hull. */
function draped(hull, ray, least = 0) {
  const n = 8, far = list(n + 1, (j) => list(n + 1, (i) => max(least, hull.reach(...ray(i / n, j / n)))));
  const near = (f, i, j) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => f[min(n, max(0, j + a))][min(n, max(0, i + b))]));
  const top = far.map((r, j) => r.map((_, i) => max(...near(far, i, j)))), soft = top.map((r, j) => r.map((x, i) => (x + near(top, i, j).reduce((s, y) => s + y, 0) / 9) / 2));
  const at = (u, v) => { const x = min(1, max(0, u)) * n, y = min(1, max(0, v)) * n, i = min(n - 1, Math.floor(x)), j = min(n - 1, Math.floor(y)); return mix(mix(soft[j][i], soft[j][i + 1], x - i), mix(soft[j + 1][i], soft[j + 1][i + 1], x - i), y - j); };
  return (u, v, up) => { const [from, way] = ray(u, v); return add(from, way, at(u, v) + up); };
}
/** Round a hull whose middle is [`x`, `y`], from angle `a0` to `a1` (degrees: 0 its right, 90 its top) and `z0` to `z1`; and over a wing, `x0` out to `x1`, over the share `q0` to `q1` of its chord. */
const round = (hull, [x, y], [a0, a1], [z0, z1], least) => draped(hull, (u, v) => { const a = mix(a0, a1, u) * DEG; return [[x, y, mix(z0, z1, v)], [cos(a), sin(a), 0]]; }, least);
const over = (hull, [x0, x1], [near, far]) => draped(hull, (u, v) => [[mix(x0, x1, v), -0.6, mix(mix(near[0], far[0], v), mix(near[1], far[1], v), u)], [0, 1, 0]], 0.6);

// ---------- shell ----------
/**
 * Plates grown over `S(u, v, up)`: `n` of them lapped along v, each to a broad pointed lip that stands over the next, acid light under them that shows in the seams, a plum leaf under those in `plum`.
 * `t` thick, `lift` how far a lip stands off, `lit` how far the light runs out past their sides.
 */
function laps(s, S, { n = 3, t, lift = 1.6 * t, plum = [1], salt = 1, nu = 3, nv = 1, lit = 0.02 } = {}) {
  const facing = (P) => add(P(0.5, 0.5, 1), P(0.5, 0.5, 0), -1);
  s.plate((u, v) => S(mix(-lit, 1 + lit, u), mix(-0.02, 1.02, v), t * 0.35), { thin: true, nu, nv: 2, out: facing(S), paint: LIGHT });
  for (let i = 0; i < n; i++) {
    const lean = 0.7 * (hash(i, salt) - 0.5), a = i / n, step = 1 / n, last = i === n - 1;
    const P = (u, w, up = 0) => { const x = 2 * u - 1, tip = 1 - min(1, abs(x - lean) / (1 + abs(lean))) ** 1.5; return S(mix(0.04 * hash(i, salt + 2), 1 - 0.04 * hash(i, salt + 3), u), a + step * (0.1 + w * ((last ? 0.62 : 0.6) + (last ? 0.3 : 0.42) * tip)), t * 1.15 + lift * w ** 1.5 + up); };
    s.plate((u, w) => P(u, w), { t, nu, nv, bevel: 0.07, out: facing(P), paint: (i + salt) % 2 ? BONE : IVORY });
    if (plum.includes(i)) s.plate((u, w) => P(mix(0.08, 0.92, u), mix(0.6, 1.2, w), -t * 0.8), { thin: true, nu: 3, nv: 1, out: facing(P), paint: PLUM });
  }
}

/** Where shell lies on each: [the sheet, its laps]; `where`, the part it is on ('wing' the right one, 'left' the other, 'nose', 'back'), which B grows again instead. */
const LAID = {
  'dart compact': (h, m) => [
    ['mid', round(h, [0, 0], [25, 155], [-1.45, 0.95], 0.1), { n: 3, plum: [1] }],
    ['wing', over(h, [0.42, 1.36], [[0.1, 1.0], [0.75, 1.15]]), { n: 2, plum: [0], salt: 2 }],
    ['left', over(h, [-0.42, -1.2], [[0.1, 1.0], [0.6, 1.1]]), { n: 1, plum: [], salt: 3 }],
  ],
  'dart hegemony': (h) => [
    ['mid', round(h, [0, 0], [30, 150], [-0.95, 1.05], 0.1), { n: 2, plum: [0] }],
    ['wing', over(h, [0.45, 1.05], [[0.0, 0.95], [0.4, 1.0]]), { n: 1, plum: [], salt: 2 }],
    ['left', over(h, [-0.45, -1.05], [[0.0, 0.95], [0.4, 1.0]]), { n: 1, plum: [], salt: 3 }],
  ],
  'strafer compact': (h) => [
    ['mid', round(h, [0, 0], [25, 155], [-1.8, 1.4], 0.15), { n: 3, plum: [1] }],
    ['wing', over(h, [0.7, 2.6], [[-0.4, 1.0], [0.1, 0.95]]), { n: 2, plum: [0], salt: 2 }],
    ['left', over(h, [-0.7, -2.6], [[-0.4, 1.0], [0.1, 0.95]]), { n: 2, plum: [1], salt: 3 }],
  ],
  'strafer hegemony': (h) => [
    ['mid', round(h, [0, 0], [30, 150], [-1.6, 1.4], 0.15), { n: 3, plum: [1] }],
    ['wing', over(h, [0.9, 2.6], [[-0.5, 0.9], [-0.3, 0.9]]), { n: 2, plum: [0], salt: 2 }],
    ['left', over(h, [-0.9, -2.6], [[-0.5, 0.9], [-0.3, 0.9]]), { n: 1, plum: [], salt: 3 }],
  ],
  'gunboat compact': (h) => [
    ['nose', round(h, [0, 0], [35, 145], [-4.6, -2.4], 0.2), { n: 2, plum: [0], salt: 4 }],
    ['mid', round(h, [0, 0], [25, 155], [-0.7, 2.9], 0.3), { n: 3, plum: [1] }],
    ['wing', round(h, [2.72, -0.4], [10, 165], [0.6, 3.6], 0.3), { n: 2, plum: [0], salt: 2 }],
    ['left', round(h, [-2.72, -0.4], [15, 170], [0.6, 3.6], 0.3), { n: 2, plum: [1], salt: 3 }],
  ],
  'gunboat hegemony': (h) => [
    ['nose', round(h, [0, 0], [35, 145], [-3.9, -1.9], 0.2), { n: 2, plum: [0], salt: 4 }],
    ['mid', round(h, [0, 0], [30, 150], [-0.6, 3.1], 0.3), { n: 2, plum: [1] }],
    ['wing', round(h, [2.72, -0.3], [10, 165], [0.9, 3.5], 0.3), { n: 2, plum: [0], salt: 2 }],
    ['left', round(h, [-2.72, -0.3], [15, 170], [0.9, 3.5], 0.3), { n: 2, plum: [], salt: 3 }],
  ],
};
const navy = (k, role, side) => k.repainted(OLD, () => drawRaider(k, { role, side }));
const shelled = (k, role, side, skip = []) => {
  const m = middleOf(role), s = shellwork(k, { size: 0.1 * m });
  for (const [where, S, more] of LAID[`${role} ${side}`](hullOf(role, side), m)) if (!skip.includes(where)) laps(s, S, { t: 0.026 * m, ...more });
  return s;
};

/** A: the whole ship, repainted and shelled. */
export const drawA = (role, side) => (k) => { navy(k, role, side); shelled(k, role, side); };

// ---------- the models ----------
const scaleOf = (role, side) => planSideShip(createRng(2), role, side).radius / middleOf(role);
const model = (way, role, side, draw) => ({ name: `${way} ${role} ${side}`, draw, palette: PALETTE, paints: PAINTS, radius: middleOf(role), flame: 0.35 * middleOf(role), unit: scaleOf(role, side) });
const each = (f) => SIDES.flatMap((side) => ROLES.map((role) => f(role, side)));
export const A = each((role, side) => model('A', role, side, drawA(role, side)));
/** How many triangles `draw` puts down, near. */
export const count = (draw) => { const k = createKit(); draw(k); return k.size(); };
export const plain = (role, side) => (k) => { drawRaider(k, { role, side }); };
