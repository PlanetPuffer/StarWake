// The rooted spitter, three ways (round one). Each stands inside today's hit sphere (7.75 round a point 2.4 up), its muzzle where the gob leaves.
import { BONE, DARK, FLESH, GUM, HORN, PALE, PLUM, SAC, WINE, clay, each, model, round, tint } from './sculpt.js';

const ACID = 0x86e010, LOOK = { inner: ACID, eyes: 0xc8ff50, rim: 0x8a3a86 };
const lit = ({ charge = 0, hurt = 0, dead = 0 }) => ({ ...LOOK, charge, hurt, dead, beat: 0.55 + 0.9 * charge });
/** Toes that hold the ground, out to `r`, each ending in a claw. */
function toes(c, n, r, w, off = 0.5) {
  each(n, (a, i) => {
    const b = a + 0.16 * (i % 2 ? 1 : -1), out = r * (0.92 + 0.1 * (i % 3));
    c.limb([round(a, 1.2, 1.1), round(a, out * 0.45, 1.25), round(b, out * 0.72, 0.5), round(b, out * 0.86, 0.12)], [w * 1.25, w, w * 0.72, w * 0.5], { k: 0.9, paint: PLUM, rings: [5, 0.06], flow: [0, 0.2] });
    c.spine(round(b, out * 0.8, 0.45), round(b, out * 1.06, -0.35), w * 0.5, { bend: [0, 0.35, 0] });
  }, off);
}

/** B: a hooded neck. `open` its jaws and hood. */
export function hooded({ open = 0, charge = 0, hurt = 0, dead = 0 } = {}) {
  const c = clay(0.25).lumps(0.05, 1.6), sag = dead * 1, y = (v) => v * (1 - 0.0 * sag), back = hurt * 0.9;
  c.ball([0, 0.3, 0.5], [2.9, 1.5, 2.9], { paint: PLUM, k: 1.2 });
  toes(c, 5, 6.3, 0.78);
  const P = dead ? [[0, 0.8, 0.8], [0.4, 3.0, 2.2], [1.6, 3.4, 0.2], [2.6, 1.6, -1.8]] : [[0, 0.8, 0.6], [0, 3.1, 1.9 + back * 0.4], [0, 5.7, 1.5 + back], [0, 7.5, -0.1 + back]], h = P[3], T = (x, up, z) => [h[0] + x, h[1] + up, h[2] + z];
  c.limb(P, [2.1, 1.55, 1.3, 1.15], { k: 1.1, paint: FLESH, rings: [11, 0.12], flow: [0.05, 0.8] });
  // The skull: a long wedge of bone over a jaw, the cheeks' muscle between.
  c.ball(T(0, 0.5, -0.7), [1.35, 0.95, 1.7], { paint: BONE, k: 0.5 });
  c.ball(T(0, 0.35, -2.1), [0.85, 0.6, 1.5], { paint: BONE, k: 0.6 });
  for (const s of [1, -1]) {
    c.blade([T(s * 0.95, 0.75, 0.3), T(s * 1.12, 0.98, -1.1), T(s * 0.62, 0.72, -2.7)], [[0.3, 0.26], [0.42, 0.3], [0.05, 0.05]], { side: [1, 0, 0] });
    c.ball(T(s * 0.8, -0.25, -0.4), [0.6, 0.8, 1.0], { paint: WINE, k: 0.5, flow: () => 0.85 });
    c.carve(T(s * 1.05, 0.45, -1.35), [0.42, 0.24, 0.7], { k: 0.15 });
    if (!dead) c.eye(T(s * 0.86, 0.46, -1.4), [0.2, 0.09, 0.36]);
    c.blade([T(s * 0.8, 1.0, 0.1), T(s * 1.35, 1.75, 1.2), T(s * 1.2, 2.0, 2.5)], [[0.42, 0.3], [0.3, 0.2], [0.02, 0.02]], { side: [1, 0, 0] });
  }
  c.blade([T(0, 1.1, 1.0), T(0, 1.55, -0.3), T(0, 0.95, -2.4), T(0, 0.35, -3.9)], [[0.3, 0.3], [0.42, 0.34], [0.3, 0.26], [0.1, 0.12]], { ridge: 0.5 });
  // Its lower jaw, and the gullet lit behind it.
  const drop = 0.25 + 1.25 * open;
  c.ball(T(0, -0.35 - drop * 0.25, -1.3), [0.75, 0.42 + 0.35 * open, 1.0], { paint: tint(GUM, { glow: 0.9 }), k: 0.5, flow: () => 1 });
  c.blade([T(0, -0.75, 0), T(0, -0.8 - drop * 0.5, -1.5), T(0, -0.45 - drop * 1.1, -3.1)], [[0.95, 0.34], [0.75, 0.28], [0.16, 0.14]], { curl: 0.35 });
  for (const s of [1, -1]) for (let i = 0; i < 4; i++) {
    const z = -1.7 - i * 0.48, w = 0.72 - i * 0.13;
    c.spine(T(s * w, 0.02, z), T(s * w * 0.9, -0.62 + i * 0.07, z - 0.12), 0.13);
    c.spine(T(s * w * 0.85, -0.72 - drop * (0.55 + 0.13 * i), z + 0.2), T(s * w * 0.8, -0.2 - drop * (0.55 + 0.13 * i), z + 0.05), 0.11);
  }
  // The throat's pouch, where the acid gathers.
  if (!dead) { c.ball([0, 5.5 , 0.15 + back - 0.45 * charge], [1.25 + 0.35 * charge, 1.45 + 0.25 * charge, 1.1 + 0.45 * charge], { paint: SAC, k: 0.7, flow: () => 0.6 }); } else c.ball([1.4, 2.6, -0.6], [1.0, 0.8, 0.9], { paint: SAC, k: 0.7 });
  // Its hood: ribs of bone and the skin between.
  const wide = dead ? 0.35 : 0.62 + 0.38 * open;
  for (const s of [1, -1]) {
    const N = 5, rib = (i) => { const u = i / (N - 1), root = [P[2][0] + s * 0.7, P[2][1] + 1.35 - u * 3.6, P[2][2] - 0.15 + 0.35 * u], reach = (2.5 + 1.5 * Math.sin(u * Math.PI * 0.85 + 0.35)) * wide; return [root, [root[0] + s * reach * 0.6, root[1] + 0.75 - 0.5 * u, root[2] + 0.55 - 0.5 * wide], [root[0] + s * reach, root[1] + 1.15 - 1.7 * u, root[2] - 0.35 * wide]]; };
    for (let i = 0; i < N; i++) c.blade(rib(i), [[0.2, 0.16], [0.13, 0.1], [0.02, 0.02]], { side: [0, 1, 0], m: 6 });
    c.skin((u, v) => { // u across it, v down it
      const f = v * (N - 1), i = Math.min(N - 2, Math.floor(f)), t = f - i, on = (r) => { const [a, b, d] = r, q = u * 0.97; return a.map((x, k) => (1 - q) ** 2 * x + 2 * q * (1 - q) * (2 * b[k] - (x + d[k]) / 2) + q * q * d[k]); }, p = on(rib(i)), q = on(rib(i + 1)), dip = Math.sin(t * Math.PI) * u;
      return p.map((x, k) => x + (q[k] - x) * t - (k === 0 ? s * 0.4 * dip * wide : 0) + (k === 2 ? 0.18 * dip : 0));
    }, { paint: tint(WINE, { glow: 0.55 }), nu: 10, nv: 24, flow: (u) => 0.45 + 0.5 * u });
  }
  for (let i = 0; i < 6; i++) { const t = i / 5, a = P[1].map((v, k) => v + (P[2][k] - v) * t); c.spine([a[0], a[1], a[2] + 1.05], [a[0], a[1] + 0.8, a[2] + 2.0 - 0.3 * t], 0.24 - 0.05 * t, { bend: [0, -0.1, 0.1] }); }
  return c.finish({ size: 1.5, ...lit({ charge, hurt, dead }) });
}

/** A: a maw set in a cup of shell, four jaws round its gullet. */
export function maw({ open = 0, charge = 0, hurt = 0, dead = 0 } = {}) {
  const c = clay(0.27).lumps(0.08, 1.2), lean = 0.62, up = dead ? 0 : 1;
  const F = (r, a, z) => { const x = Math.sin(a) * r, y = Math.cos(a) * r, s = Math.sin(lean), k = Math.cos(lean); return [x, 3.5 + y * k + z * s, 0.4 + y * s - z * k]; }; // round its throat's own way out: z along it
  c.ball([0, 0.4, 0.4], [3.6, 1.6, 3.6], { paint: PLUM, k: 1.2 });
  toes(c, 6, 6.6, 0.7, 0);
  c.limb([[0, 0.6, 1.0], [0, 2.2, 1.2], F(0, 0, 0), F(0, 0, 1.6)], [3.0, 2.7, 2.45, 2.0], { k: 1, paint: FLESH, rings: [7, 0.14], flow: [0.05, 0.75] });
  c.ball(F(0, 0, 2.1), [2.2, 2.0, 2.0], { paint: WINE, k: 0.8, flow: () => 0.8 });
  c.carve(F(0, 0, 3.3), [1.75, 1.75, 1.75], { k: 0.5, paint: GUM });
  c.carve(F(0, 0, 1.6), [1.1, 1.1, 1.5], { k: 0.5, paint: DARK });
  if (!dead) c.eye(F(0, 0, 0.9 + 0.7 * charge), 0.62 + 0.55 * charge);
  // Shell round its cup, plate over plate.
  each(7, (a, i) => { const b = a + 0.2; c.blade([round(b, 3.0, 0.2), round(b, 3.55, 1.7), round(b, 2.95, 3.3 + 0.4 * (i % 2)), round(b, 2.6, 4.1 + 0.5 * (i % 2))].map((p) => [p[0], p[1], p[2] + 0.7]), [[1.25, 0.25], [1.35, 0.3], [0.85, 0.24], [0.05, 0.05]], { side: [Math.cos(b), 0, Math.sin(b)], curl: -0.22, paint: i % 2 ? BONE : tint(BONE, { c: BONE.c.map((v) => v * 0.7) }), m: 14 }); }, 0.5);
  // Four jaws, hooked, toothed down both edges, and lips of gum in them.
  const wide = dead ? 0.95 : 0.12 + 0.62 * open;
  each(4, (a) => {
    const J = (t, r) => F(1.75 + Math.sin(wide) * 5.0 * t - 1.5 * t * t * t * (1 - wide * 0.4) + r, a, 1.9 + Math.cos(wide) * 4.1 * t), side = [Math.cos(a), -Math.sin(a) * Math.cos(lean), -Math.sin(a) * Math.sin(lean)];
    c.blade([J(0, 0.25), J(0.35, 0.35), J(0.7, 0.15), J(1.02, -0.2)], [[1.35, 0.34], [1.2, 0.36], [0.72, 0.28], [0.03, 0.03]], { side, curl: -0.34, m: 14, ridge: 0.16 });
    c.blade([J(0, -0.02), J(0.35, 0.02), J(0.72, -0.08), J(0.9, -0.25)], [[1.15, 0.26], [1.0, 0.24], [0.5, 0.16], [0.03, 0.03]], { side, curl: -0.3, paint: tint(GUM, { glow: 0.35 }), m: 12, flow: [0.8, 1] });
    for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const t = 0.25 + i * 0.17, w = 1.12 - i * 0.22, p = J(t, 0.0), q = J(t + 0.06, -0.85 + i * 0.08); c.spine(p.map((v, k) => v + side[k] * s * w), q.map((v, k) => v + side[k] * s * w * 0.85), 0.16); }
  }, 0.5);
  // Blisters of acid on its shoulders.
  if (!dead) each(3, (a, i) => { const b = Math.PI + (i - 1) * 0.75; c.ball(round(b, 2.7, 3.0 + 0.5 * (i % 2)).map((v, k) => v + (k === 2 ? 0.6 : 0)), 0.95 + 0.2 * charge, { paint: SAC, k: 0.5, flow: () => 0.3 }); });
  return c.finish({ size: 1.6, ...lit({ charge, hurt, dead }) });
}

/** C: an armoured body on four claws, its sting over its head. */
export function sting({ open = 0, charge = 0, hurt = 0, dead = 0 } = {}) {
  const c = clay(0.25).lumps(0.05, 1.5);
  c.ball([0, 1.7, 0.6], [2.2, 1.5, 3.0], { paint: FLESH, k: 0.9, flow: () => 0.15 });
  c.ball([0, 1.7, -2.2], [1.4, 1.0, 1.5], { paint: FLESH, k: 0.8 });
  each(4, (a, i) => { const z = 2.9 - i * 1.35, w = [1.7, 2.2, 2.35, 2.0][i]; c.ball([0, 1.75, z], [w * 1.12, 1.65 + 0.12 * (i % 2), 0.95], { paint: BONE, k: 0.16 }); c.spine([0, 3.2, z + 0.2], [0, 4.1 - 0.1 * i, z + 1.3], 0.3); });
  c.ball([0, 2.2, -2.7], [1.5, 0.75, 1.7], { paint: BONE, k: 0.3 }); c.ball([0, 1.75, -4.0], [0.7, 0.45, 1.0], { paint: BONE, k: 0.5 });
  for (const s of [1, -1]) {
    if (!dead) { c.eye([s * 0.85, 1.75, -3.35], [0.24, 0.2, 0.3]); c.eye([s * 0.55, 1.45, -3.55], 0.14); }
    c.blade([[s * 0.8, 1.3, -2.6], [s * 1.35, 1.0, -4.0], [s * 0.35, 0.7, -5.2]], [[0.34, 0.24], [0.32, 0.22], [0.02, 0.02]], { side: [0, 1, 0] });
    for (const [z0, x1, z1] of [[-1.0, 5.6, -3.6], [1.6, 5.7, 3.4]]) {
      c.limb([[s * 1.4, 1.6, z0], [s * x1 * 0.52, 2.6, (z0 + z1) / 2], [s * x1 * 0.85, 1.1, z1 * 0.92]], [1.1, 0.85, 0.5], { k: 0.7, paint: FLESH, rings: [5, 0.08] });
      c.blade([[s * x1 * 0.36, 2.75, z0 * 0.7 + z1 * 0.3], [s * x1 * 0.6, 3.05, (z0 + z1 * 1.4) / 2.4], [s * x1 * 0.86, 1.7, z1 * 0.94], [s * x1 * 1.02, -0.4, z1 * 1.05]], [[0.5, 0.25], [0.95, 0.42], [0.7, 0.4], [0.04, 0.04]], { side: [0.3 * -s, 0, 1], m: 10, curl: -0.2 });
    }
  }
  const b = hurt * 0.8, P = dead ? [[0, 2.0, 2.6], [1.2, 3.4, 4.6], [3.4, 2.4, 4.2], [4.6, 1.0, 2.0]] : [[0, 2.0, 2.6], [0, 4.6, 4.7 + b * 0.3], [0, 7.8, 3.7 + b], [0, 8.7 - 0.3 * open, 0.9 + b - 1.1 * open]];
  c.limb(P, [1.45, 1.15, 0.95, 0.95], { k: 0.8, paint: FLESH, rings: [10, 0.12], flow: [0.1, 0.8] });
  const on = (t) => { const u = t * 3, i = Math.min(2, Math.floor(u)), f = u - i; return P[i].map((v, k) => v + (P[i + 1][k] - v) * f); };
  for (let i = 0; i < 6; i++) { const t = 0.12 + i * 0.145, p = on(t), q = on(t + 0.1), d = q.map((v, k) => v - p[k]), n = [0, -d[2], d[1]], l = Math.hypot(...n), N = dead ? [0, 1, 0] : n.map((v) => v / l), w = 1.25 - 0.09 * i; c.blade([p.map((v, k) => v + N[k] * 0.75), p.map((v, k) => v + d[k] * 0.55 + N[k] * 1.28), q.map((v, k) => v + d[k] * 0.35 + N[k] * 1.6)], [[w, 0.22], [w * 0.85, 0.24], [0.12, 0.06]], { curl: -0.4, m: 12 }); }
  const e = P[3], g = 1 + 0.22 * charge, tip = dead ? [0.6, -0.5, -2.2] : [0, -1.5 + 0.9 * open, -3.4];
  c.ball([e[0], e[1] - 0.25, e[2] - 0.75], [1.2 * g, 1.15 * g, 1.45 * g], { paint: SAC, k: 0.5, flow: () => 0.9 });
  for (const s of [1, 0, -1]) c.blade([[e[0] + s * 0.7, e[1] + 0.85 - 0.25 * Math.abs(s), e[2] + 0.4], [e[0] + s * 1.28 * g, e[1] + (s ? 0.25 : 1.15 * g), e[2] - 0.9], [e[0] + s * 0.42 + tip[0] * 0.5, e[1] - 0.45 + tip[1] * 0.35, e[2] - 2.3]], [[0.42, 0.16], [0.36, 0.16], [0.12, 0.1]], { side: s ? [0, 1, 0.4] : [1, 0, 0], m: 8 });
  c.spine([e[0] + tip[0] * 0.4, e[1] - 0.35 + tip[1] * 0.25, e[2] - 1.9], [e[0] + tip[0], e[1] + tip[1], e[2] + tip[2]], 0.42, { bend: dead ? [0, 0, 0] : [0, 0.35, -0.2] });
  return c.finish({ size: 1.4, ...lit({ charge, hurt, dead }) });
}
const ROOM = [12.5, 10, 12.5];
export const SPITTERS = [model('spitter A', ROOM, maw), model('spitter B', ROOM, hooded), model('spitter C', ROOM, sting)];
export { ACID, HORN, PALE };
