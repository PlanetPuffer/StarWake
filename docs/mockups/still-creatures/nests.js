// A nest's two pieces that shoot nothing, the acid sac (4 round, 7 high) and the bone spire (40 high), two ways, and the spore, two ways (round one).
import { BONE, DARK, FLESH, GUM, HORN, PLUM, SAC, WINE, clay, curve, each, model, round, tint } from './sculpt.js';

const ACID = 0x86e010, PINK = 0xff60c0;
const lit = ({ charge = 0, hurt = 0, dead = 0, size = 1.4, inner = ACID, seed = 5.3 }) => ({ size, seed, inner, eyes: 0xc8ff50, rim: 0x8a3a86, charge, hurt, dead, beat: 0.6 + 0.7 * charge });
const LIPS = tint(GUM, { c: [0.32, 0.03, 0.09] });
const roots = (c, n, r0, r1, w, off = 0) => each(n, (a, i) => { const l = r1 * (0.85 + 0.15 * Math.sin(i * 5)); c.limb([round(a, r0, w * 1.3), round(a + 0.15, (r0 + l) / 2, w), round(a + 0.3 * (i % 2 ? 1 : -1), l, -w * 0.4)], [w * 1.3, w, w * 0.25], { k: w, paint: PLUM, rings: [4, w * 0.07], flow: [0.2, 0] }); }, off);

/** A: a gall held in four claws; `full` how far it has swelled. */
export function gall({ charge = 0, hurt = 0, dead = 0 } = {}) {
  const c = clay(0.24).lumps(0.06, 1.3), g = 1 + 0.12 * charge - 0.1 * hurt;
  c.ball([0, 0, 0], [3.2, 1.3, 3.2], { paint: PLUM, k: 1 }); roots(c, 6, 2.2, 4.6, 0.6);
  c.ball([0, dead ? 1.6 : 3.4, 0], [2.7 * g * (dead ? 1.15 : 1), (dead ? 1.3 : 2.75) * g, 2.7 * g], { paint: SAC, k: 0.9, flow: () => 0.5 });
  if (!dead) c.ball([0.3, 5.0 * g, 0], [1.6 * g, 1.7 * g, 1.6 * g], { paint: SAC, k: 1.2, flow: () => 0.7 });
  if (!dead) { each(5, (a) => c.ball(round(a, 0.55, 6.45 * g), [0.42, 0.42, 0.42], { paint: LIPS, k: 0.35, flow: () => 1 })); c.carve([0, 6.7 * g, 0], [0.38, 0.8, 0.38], { k: 0.2 }); }
  each(4, (a) => c.blade([round(a, 2.9, -0.3), round(a, 3.75, 2.0), round(a, 3.2 + dead * 0.8, 4.4), round(a + 0.2, 1.3 + dead * 2, 6.6 - dead)], [[0.8, 0.5], [0.7, 0.42], [0.45, 0.32], [0.03, 0.03]], { side: [Math.cos(a), 0, Math.sin(a)], m: 9, ridge: 0.25 }), 0.12);
  return c.finish(lit({ charge, hurt, dead }));
}
/** …and its spire: a horn wound round with sinew. */
export function tusk({ charge = 0, dead = 0 } = {}) {
  const c = clay(0.5).lumps(0.16, 0.7), P = [[-0.5, -1, 0], [0.5, 9, 0], [-0.2, 19, 0], [0.5, 29, 0], [2.0, 38.6, 0]], R = [3.4, 2.75, 2.2, 1.5, 0.12], line = curve(P, 12);
  c.ball([0, 0, 0], [4.4, 2.2, 4.4], { paint: PLUM, k: 1.4 }); roots(c, 5, 3.2, 5.4, 1.0, 0.5);
  c.limb(P, R, { paint: tint(BONE, {}), k: 0.9, rings: [9, 0.14], n: 7 });
  const wind = (off, top, turns) => Array.from({ length: 22 }, (_, i) => { const t = (i / 21) * top, p = line[Math.round(t * (line.length - 1))], u = t * 4, k = Math.min(3, Math.floor(u)), r = R[k] + (R[k + 1] - R[k]) * (u - k), a = off + t * turns; return [p[0] + Math.sin(a) * r * 1.02, p[1], p[2] - Math.cos(a) * r * 1.02]; });
  for (const [off, top] of [[-0.6, 0.86], [2.5, 0.72]]) c.limb(wind(off, top, 9), [1.1, 0.85, 0.65, 0.4, 0.12], { paint: tint(WINE, { glow: dead ? 0 : 1 }), k: 0.45, flow: [0, 1], n: 1 });
  for (let i = 0; i < 7; i++) { const p = line[4 + i * 5], r = 3.0 - i * 0.26; c.blade([[p[0] - r * 0.4, p[1], 0], [p[0] - r * 1.35, p[1] + 1.2, 0], [p[0] - r * 1.65, p[1] + 4.2, 0]], [[1.1 - i * 0.08, 0.9], [0.5, 0.4], [0.03, 0.03]], { m: 7, side: [0, 0, 1] }); }
  return c.finish(lit({ charge, dead, size: 2.4 }));
}
/** B: blisters round a mouth that puffs its spores. */
export function blisters({ charge = 0, hurt = 0, dead = 0 } = {}) {
  const c = clay(0.24).lumps(0.06, 1.2), g = (1 + 0.1 * charge - 0.1 * hurt) * (dead ? 0.72 : 1);
  c.ball([0, 0, 0], [3.7, 1.4, 3.7], { paint: PLUM, k: 1 }); roots(c, 7, 2.6, 4.6, 0.55);
  c.limb([[0, 0.5, 0], [0.1, 3.6, 0.1], [0, 5.9 * (dead ? 0.7 : 1), -0.4]], [2.3, 1.45, 1.35], { paint: FLESH, k: 1, rings: [6, 0.12], flow: [0.1, 0.9] });
  c.ball([0, 5.95 * (dead ? 0.7 : 1), -0.4], [1.6, 0.8, 1.6], { paint: LIPS, k: 0.5, flow: () => 1 }); c.carve([0, 6.6 * (dead ? 0.7 : 1), -0.45], [1.15, 1.25, 1.15], { paint: tint(SAC, { glow: 1.3 }), k: 0.35 });
  for (const [a, r, y, s] of [[-0.75, 2.5, 2.4, 1.75], [0.55, 2.7, 1.9, 1.5], [1.9, 2.5, 2.6, 1.65], [3.1, 2.6, 2.0, 1.6], [4.35, 2.4, 3.1, 1.35], [-0.1, 1.9, 4.0, 0.95]]) c.ball(round(a, r, y * (dead ? 0.7 : 1)), [s * g, s * 1.15 * g, s * g], { paint: SAC, k: 0.4, flow: () => 0.5 });
  each(6, (a) => c.spine(round(a, 1.45, 5.6 * (dead ? 0.7 : 1)), round(a, 2.5, 7.1 * (dead ? 0.7 : 1)), 0.3, { bend: round(a, 0.35, -0.3) }), 0.3);
  return c.finish(lit({ charge, hurt, dead }));
}
/** …and its spire: a watcher, its eye held up in claws. It only looks. */
export function watcher({ charge = 0, dead = 0 } = {}) {
  const c = clay(0.5).lumps(0.14, 0.7), P = [[0, -1, 0.6], [0, 9, 1.0], [0.3, 19, 0.7], [0.7, 28, 0.6], [1, 33, 0.2]], line = curve(P, 5), e = [1.1, 34.4 - dead * 1.5, -0.7];
  c.ball([0, 0, 0], [4.4, 2.2, 4.4], { paint: PLUM, k: 1.4 }); roots(c, 5, 3.2, 5.4, 1.0, 0.5);
  c.limb(P.map((p) => [p[0], p[1], p[2] - 0.7]), [2.7, 1.7, 1.45, 1.35, 1.5], { paint: FLESH, k: 1, rings: [14, 0.2], flow: [0, 1] });
  line.forEach((p, i) => { const s = 2.1 - 0.05 * i; c.ball([p[0], p[1], p[2] + 0.6], [s, 1.15, s * 0.85], { paint: BONE, k: 0.4 }); c.spine([p[0], p[1], p[2] + s * 0.8], [p[0], p[1] + 1.7, p[2] + s * 1.6], 0.7); if (i > 1 && i < 17 && i % 2 === 0) for (const s1 of [1, -1]) { const w = 3.1 - 0.07 * i; c.blade([[p[0] + s1 * 1.0, p[1] + 0.3, p[2] + 0.4], [p[0] + s1 * w, p[1] + 0.6, p[2] - 0.6], [p[0] + s1 * w * 0.75, p[1] - 0.8, p[2] - 2.6]], [[0.55, 0.42], [0.5, 0.36], [0.04, 0.04]], { side: [0, 1, 0], m: 7 }); } });
  c.ball(e, [1.9, 1.8, 2.0], { paint: tint(SAC, { glow: dead ? 0 : 0.7 }), k: 0.8, flow: () => 1 });
  c.ball([e[0], e[1], e[2] - 1.2], [1.25, 1.15, 1.1], { paint: WINE, k: 0.3, flow: () => 1 }); if (!dead) c.eye([e[0], e[1], e[2] - 1.95], [0.85, 0.75, 0.5]);
  each(5, (a) => { const p = (r, z) => [e[0] + Math.sin(a) * r, e[1] + Math.cos(a) * r, e[2] + z]; c.blade([p(1.0, 2.2), p(2.3, 0.7), p(2.25, -1.2), p(1.3 + dead, -2.8)], [[0.75, 0.5], [0.65, 0.42], [0.4, 0.3], [0.03, 0.03]], { side: [Math.cos(a), -Math.sin(a), 0], m: 8 }); });
  return c.finish(lit({ charge, dead, size: 2.4 }));
}

/** The spore, 1 out: A, a burr, its hooks round a lit seed. */
export function burr({ charge = 0 } = {}) {
  const c = clay(0.075).lumps(0.02, 4);
  c.ball([0, 0, 0], [0.58, 0.58, 0.64], { paint: tint(SAC, { glow: 1.1 }), k: 0.1, flow: () => 0.5 }); c.ball([0.02, 0.02, -0.12], 0.44, { paint: SAC });
  const N = 11; for (let i = 0; i < N; i++) { const y = 1 - (2 * (i + 0.5)) / N, a = i * 2.4, r = Math.sqrt(1 - y * y), d = [Math.cos(a) * r, y, Math.sin(a) * r], tip = [d[0] * 0.98 , d[1] * 0.98, d[2] * 0.98 + 0.16]; c.ball(d.map((v) => v * 0.5), 0.17, { paint: PLUM, k: 0.12, flow: () => 0.3 }); c.spine(d.map((v) => v * 0.5), tip.map((v) => v * 0.97), 0.1, { bend: d.map((v, k) => v * 0.08 - (k === 2 ? 0.09 : 0)) }); }
  each(5, (a) => c.limb([[Math.sin(a) * 0.3, Math.cos(a) * 0.3, 0.45], [Math.sin(a) * 0.42, Math.cos(a) * 0.4, 0.85], [Math.sin(a + 0.6) * 0.3, Math.cos(a + 0.6) * 0.3, 1.25]], [0.085, 0.06, 0.02], { paint: WINE, k: 0.08, flow: [0.4, 1] }));
  return c.finish({ ...lit({ charge, size: 0.7, inner: PINK }), beat: 1.7 });
}
/** B, a seed on three wings that spin it through space. */
export function seed({ charge = 0 } = {}) {
  const c = clay(0.075).lumps(0.02, 4);
  c.ball([0, 0, -0.1], [0.34, 0.34, 0.62], { paint: tint(SAC, { glow: 1.2 }), k: 0.1, flow: () => 0.5 }); c.ball([0, 0, 0.35], [0.26, 0.26, 0.4], { paint: PLUM, k: 0.2 });
  each(3, (a) => {
    const p = (u, r) => { const b = a + r * 0.9 + u * 0.5; return [Math.sin(b) * r, Math.cos(b) * r, -0.35 + u * 1.0 + r * 0.35]; };
    c.skin((u, v) => { const r = 0.2 + v * (0.75 - 0.45 * (1 - u) ** 2 - 0.2 * u ** 4); return p(u, r); }, { paint: tint(WINE, { glow: 0.8 }), nu: 10, nv: 6, flow: (u, v) => 0.4 + 0.5 * v });
    c.blade([p(0, 0.22), p(0.1, 0.6), p(0.45, 0.86), p(0.95, 0.78)], [[0.09, 0.07], [0.075, 0.06], [0.05, 0.04], [0.01, 0.01]], { side: [0, 0, 1], m: 6 });
    c.spine([Math.sin(a + 0.5) * 0.2, Math.cos(a + 0.5) * 0.2, -0.5], [Math.sin(a + 0.5) * 0.3, Math.cos(a + 0.5) * 0.3, -1.0], 0.08);
  });
  return c.finish({ ...lit({ charge, size: 0.7, inner: PINK }), beat: 1.7 });
}
const P = [9, 7.3, 9], T = [14, 40, 14], G = { ground: 0.4 };
export const NESTS = [model('pod A', P, gall, G), model('pod B', P, blisters, G), model('spire A', T, tusk, { ground: 1 }), model('spire B', T, watcher, { ground: 1 })];
export const SPORES = [model('spore A', [1.6, 1.6, 2.4], burr, { ground: null, unit: 0.8 }), model('spore B', [1.6, 1.6, 2], seed, { ground: null, unit: 0.8 })];
export { DARK, HORN };
