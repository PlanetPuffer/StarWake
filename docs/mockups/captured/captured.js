// A navy's ship once the Bloom has it, two ways, for the dart, the strafer and the gunboat of both navies. A drawing to judge: the game does not use it.
//   A, repainted: the navy's build whole, its hull in stained bone, its stripes plum, its lights acid, a few hard shell plates laid along it with light in the seams.
//   B, taken over: that, with one part of it (a wing, the nose or the back) gone and grown again in the manner of the Bloom's own flyers.
// One material a hull, as today. The sheets (`npm run round`): sheet-a.js, sheet-b.js.
import { BLOOM_PAINT } from '../../../src/gen/palettes.js';
import { pickSidePalette } from '../../../src/gen/sidepaints.js';
import { createRng } from '../../../src/core/rng.js';
import { createKit } from '../../../src/gen/shipkit/kit.js';
import { drawRaider } from '../../../src/gen/shipkit/raiders.js';
import { BONE, DARK, IVORY, LIGHT, PLUM, hash, mix, shellwork } from '../../../src/gen/shipkit/shellparts.js';
import { ROLE_RADIUS } from '../../../src/gen/shipplan.js';
import { planSideShip } from '../../../src/gen/sidekits.js';

const { sin, cos, min, max, abs } = Math, DEG = Math.PI / 180;
const add = (a, b, q = 1) => a.map((v, i) => v + b[i] * q), list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
export const ROLES = ['dart', 'strafer', 'gunboat'], SIDES = ['compact', 'hegemony'], ACID = 0x86e010;
const middleOf = (role) => (ROLE_RADIUS[role][0] + ROLE_RADIUS[role][1]) / 2;

// ---------- paint ----------
// The navy's hull is bone gone dull, darker than the shell that grew on it; both are paints of the one material.
const OLD = { body: 'primer', patch: 'iron', accent: 'mark', dark: 'dark', glass: 'glass' };
const PAINTS = { ...BLOOM_PAINT, body: 0xd0c6ab, patch: 0xe0d8c2, accent: 0x6b2c50, vein: ACID, fire: 0xb4f04a, lamp: ACID, glass: 0x1b1220, soot: 0x0c080e, primer: 0x918670, iron: 0x74695a, mark: 0x6b2c50 };
export const PALETTE = { body: BLOOM_PAINT.body, accent: BLOOM_PAINT.accent, patch: BLOOM_PAINT.patch, dark: BLOOM_PAINT.dark, glow: ACID, engine: ACID, rim: BLOOM_PAINT.rim };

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
 * Plates grown over `S(u, v, up)`: `n` of them lapped along v, each to a broad pointed lip that stands over the next, acid light under them that shows in the seams only, a plum leaf under those in `plum`.
 * `t` thick, `lift` how far a lip stands off, `base` how far off the sheet they start, `lit` how far the light runs out past their sides.
 */
function laps(s, S, { n = 3, t, lift = 1.7 * t, base = 1.15 * t, lit = 0.025, plum = [1], salt = 1, nu = 3, nv = 1 } = {}) {
  const facing = (P) => add(P(0.5, 0.5, 1), P(0.5, 0.5, 0), -1);
  s.plate((u, v) => S(mix(-lit, 1 + lit, u), mix(0.02, 0.9, v), base * 0.5), { thin: true, nu, nv: 2, out: facing(S), paint: LIGHT });
  for (let i = 0; i < n; i++) {
    const lean = 0.7 * (hash(i, salt) - 0.5), a = i / n, step = 1 / n, last = i === n - 1, side = (k) => 0.05 * hash(i, salt + k);
    const P = (u, w, up = 0) => { const x = 2 * u - 1, tip = 1 - min(1, abs(x - lean) / (1 + abs(lean))) ** 1.5; return S(mix(side(2), 1 - side(3), u), a + step * ((i ? 0.12 : 0) + w * ((last ? 0.72 : 0.78) + (last ? 0.28 : 0.4) * tip)), base + lift * w ** 1.5 + up); };
    s.plate((u, w) => P(u, w), { t, nu, nv, bevel: 0.07, out: facing(P), paint: (i + salt) % 2 ? BONE : IVORY });
    if (plum.includes(i)) s.plate((u, w) => P(mix(0.06, 0.94, u), mix(0.6, last ? 1.2 : 1.3, w), -t * 0.7), { thin: true, nu: 3, nv: 1, out: facing(P), paint: PLUM });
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

// ---------- grown again ----------
/** `draw()` less all of it whose middle `gone(x, y, z)` says is lost, its engines there too. */
function cut(k, gone, draw) {
  const had = k.engines.length;
  k.without((a, b, c) => gone(...[0, 1, 2].map((i) => (a[i] + b[i] + c[i]) / 3)), draw);
  for (let i = k.engines.length - 1; i >= had; i--) if (gone(...k.engines[i])) k.engines.splice(i, 1);
}
/** Part of a tube, `r(v)` wide and high, about `mid(v)`, from angle `a0` to `a1` (degrees) and `z0` to `z1`. */
const tube = (mid, r, [a0, a1], [z0, z1]) => (u, v, up) => { const a = mix(a0, a1, u) * DEG, w = min(1, max(0, v)), [x, y] = mid(w), [rx, ry] = r(w); return [x + cos(a) * (rx + up), y + sin(a) * (ry + up), mix(z0, z1, v)]; };
/** A drive of the Bloom's at `at`, `r` wide: a lit throat half shut by `n` curved blades of shell. */
function iris(k, s, at, r, n = 5) {
  s.core(add(at, [0, 0, -0.45 * r]), [r * 0.88, r * 0.88, 0.3 * r], { nu: 8, nv: 4 });
  for (let i = 0; i < n; i++) s.plate((u, v) => { const a = (i + mix(0, 0.88, u)) / n * 2 * Math.PI + 1.1 * v, q = r * mix(1.04, 0.3, v); return [at[0] + cos(a) * q, at[1] + sin(a) * q, at[2] + r * (0.12 * u - 0.1 + 0.16 * v)]; }, { thin: true, nu: 2, nv: 2, out: [0, 0, 1], paint: i % 3 === 1 ? PLUM : BONE });
  k.engines.push([at[0], at[1], at[2] + 0.05 * r, r * 0.72, r * 0.72, -1]);
}
/** A dark cord for what is within, `a` to `b`. */
const cord = (s, a, b, [w0, h0], [w1, h1], side = [1, 0, 0]) => s.horn([a, b], [[w0, h0], [w1, h1]], { side, n: 6, rows: 1, tip: null, paint: DARK });

/** A wing: a thick blade of lapped plates over and under a dark core, light along its two edges, from `root` out to `tip` ([x, y, z] of its middle), `chord` ([root, middle, tip]) long and `high` thick, blunt at its end. */
function wing(s, t, { root, tip, chord, high, bow = 0, n = 3 }) {
  const mid = (v) => { const p = mix(root, tip, v); return [p[0], p[1] + bow * sin(v * Math.PI), p[2]]; }, long = (v) => mix(mix(chord[0], chord[1], min(1, v * 2)), chord[2], max(0, v * 2 - 1));
  const S = (sign) => (u, v, up) => { const w = min(1, max(0, v)), m = mid(v), x = 2 * u - 1; return [m[0], m[1] + sign * (high * (1 - 0.55 * w) * (1 - x * x) ** 0.6 + up + 0.1 * high), m[2] + x * long(w) / 2]; };
  cord(s, mid(-0.05), mid(0.93), [chord[0] * 0.4, high * 0.7], [chord[2] * 0.35, high * 0.3], [0, 0, 1]);
  laps(s, S(1), { n, t, lift: t, base: 0.5 * t, plum: [1], salt: 5 });
  laps(s, S(-1), { n: 2, t, lift: 0.4 * t, base: 0, plum: [], salt: 6 });
}
/** A nose or a back: shell over and under a dark core, light along the seams at its sides, lapped from `z0` back to `z1`; `bore`, how deep the lit throat is that a nose ends in, as the gunner's guns do. */
function pod(s, t, { mid, r, z0, z1, over = 3, under = 2, plum = [1], turn = 0, bore = 0 }) {
  cord(s, [...mid(0.04), mix(z0, z1, 0.04)], [...mid(0.96), mix(z0, z1, 0.96)], r(0.1).map((x) => x * 0.86), r(0.9).map((x) => x * 0.86));
  laps(s, tube(mid, r, [8 + turn, 168 + turn], [z0, z1]), { n: over, t, plum, salt: 7, nu: 4 });
  laps(s, tube(mid, r, [190 + turn, 350 + turn], [z0, z1]), { n: under, t, lift: 0.5 * t, base: 0.2 * t, plum: [], salt: 8, nu: 4 });
  if (bore) s.core([...mid(0), z0 + 0.5 * bore], [r(0)[0] * 0.93, r(0)[1] * 0.93, bore], { nu: 8, nv: 4 });
}
/** What each has lost, here by hand (in the game by its seed): the part, what of the navy's goes with it, the shell of A's that lay there, and what grew instead. */
const GROWN = {
  'dart compact': { gone: (x) => x > 0.36, skip: ['wing'], grow: (k, s, t) => wing(s, t, { root: [0.24, 0, 0.45], tip: [1.5, 0.06, 1.0], chord: [1.3, 1.15, 0.5], high: 0.15, bow: 0.08 }) },
  'dart hegemony': { gone: (x, y, z) => z < -0.45 && x < 0.08, skip: [], grow: (k, s, t) => pod(s, t, { mid: (v) => [-0.2 + 0.1 * v, -0.02], r: (v) => [0.13 + 0.16 * v ** 0.6, 0.11 + 0.17 * v ** 0.6], z0: -1.85, z1: -0.2, over: 2, under: 1, plum: [0], bore: 0.12 }) },
  'strafer compact': { gone: (x) => x > 0.62, skip: ['wing'], grow: (k, s, t) => wing(s, t, { root: [0.4, 0, 0.25], tip: [3.1, 0.1, 1.0], chord: [2.0, 2.1, 1.0], high: 0.32, bow: 0.18 }) },
  'strafer hegemony': { gone: (x, y, z) => z > 0.75 && abs(x) < 0.85, skip: [], grow: (k, s, t) => { pod(s, t, { mid: (v) => [0.1 * v, 0.04], r: (v) => [0.74 - 0.08 * v, 0.56 + 0.06 * v], z0: 0.45, z1: 2.5, over: 2, under: 1, plum: [0] }); iris(k, s, [0.1, 0.04, 2.35], 0.56, 5); } },
  'gunboat compact': { gone: (x, y, z) => z < -1.9, skip: ['nose'], grow: (k, s, t) => pod(s, t, { mid: (v) => [0.2 * (1 - v), -0.25 + 0.05 * v], r: (v) => [0.5 + 1.6 * v ** 0.55, 0.42 + 0.88 * v ** 0.55], z0: -5.1, z1: -1.4, over: 3, under: 2, bore: 0.35 }) },
  'gunboat hegemony': { gone: (x, y, z) => x > 1.95 && z > -0.6, skip: ['wing'], grow: (k, s, t) => { pod(s, t, { mid: (v) => [2.75, -0.3 + 0.1 * v], r: (v) => [0.62 + 0.55 * sin(Math.PI * (0.12 + 0.7 * v)), 0.62 + 0.6 * sin(Math.PI * (0.12 + 0.7 * v))], z0: -0.9, z1: 4.5, over: 3, under: 2 }); iris(k, s, [2.75, -0.2, 4.3], 0.86, 5); } },
};
/** B: as A, but one part of it gone and grown again. */
export const drawB = (role, side) => (k) => { const g = GROWN[`${role} ${side}`]; cut(k, g.gone, () => navy(k, role, side)); g.grow(k, shelled(k, role, side, g.skip), 0.026 * middleOf(role)); };

// ---------- the models ----------
export const plain = (role, side) => (k) => { drawRaider(k, { role, side }); };
const scaleOf = (role, side) => planSideShip(createRng(2), role, side).radius / middleOf(role);
const model = (way, role, side, draw, paint = { palette: PALETTE, paints: PAINTS }) => ({ name: `${way} ${role} ${side}`, draw, ...paint, radius: middleOf(role), flame: 0.35 * middleOf(role), unit: scaleOf(role, side), origin: true });
const each = (f) => SIDES.flatMap((side) => ROLES.map((role) => f(role, side)));
export const A = each((role, side) => model('A', role, side, drawA(role, side)));
export const B = each((role, side) => model('B', role, side, drawB(role, side)));
/** The navy's own, with its flame as long as theirs. */
export const PLAIN = each((role, side) => model('plain', role, side, plain(role, side), { palette: { ...pickSidePalette(createRng(3), side, role), rim: null } }));
/** Where its engines are, in the world's units about its middle, and how wide. */
export const enginesOf = (draw, role, side) => { const k = createKit(), q = scaleOf(role, side); draw(role, side)(k); return k.engines.map(([x, y, z, w, h]) => [[x * q, y * q, z * q], Math.max(w, h) * q]); };
/** How many triangles `draw` puts down, near. */
export const count = (draw) => { const k = createKit(); draw(k); return k.size(); };
