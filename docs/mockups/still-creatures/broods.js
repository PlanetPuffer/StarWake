// The hatching sac, two ways, and the hive, broad and tall, two ways (round one). A sac stands inside today's hit sphere (14 round a point
// 2.1 up), a broad hive inside its own (15, 4.5 up), a tall one inside its own (15, 5 up).
import { BONE, DARK, FLESH, GUM, PLUM, SAC, WINE, clay, curve, each, hash, model, round, tint } from './sculpt.js';

const BROOD = 0xff7428, LOOK = { size: 2.6, inner: BROOD, eyes: 0xffb060, rim: 0x8a3a70 };
const lit = ({ charge = 0, hurt = 0, dead = 0, size = 2.6, seed = 0 }) => ({ ...LOOK, size, seed, charge, hurt, dead, beat: 1.3 + 0.8 * charge });
const LIPS = tint(GUM, { c: [0.32, 0.03, 0.09] });
const mound = (c, r, h, paint = PLUM) => c.ball([0, 0, 0], [r, h, r], { paint, k: 1.6, flow: () => 0.05 });
/** Roots that run out over the ground from a mound. */
const roots = (c, n, r0, r1, w, off = 0) => each(n, (a, i) => { const b = a + 0.3 * (hash(i, 3) - 0.5), l = r1 * (0.82 + 0.18 * hash(i, 5)); c.limb([round(a, r0, w * 1.4), round(b, (r0 + l) * 0.52, w * 1.2), round(b + 0.18 * (i % 2 ? 1 : -1), l * 0.86, w * 0.4), round(b + 0.25 * (i % 2 ? 1 : -1), l, -w * 0.4)], [w * 1.35, w, w * 0.6, w * 0.25], { k: w * 1.2, paint: PLUM, rings: [5, w * 0.07], flow: [0.2, 0] }); }, off);

/** A: one great sac between tusks, the young curled in it. */
export function womb({ open = 0, charge = 0, hurt = 0, dead = 0 } = {}) {
  const c = clay(0.5).lumps(0.14, 0.7), g = 1 + 0.07 * charge - 0.07 * hurt, slack = dead ? 0.55 : 1;
  mound(c, 8.2, 3.2); roots(c, 7, 6, 13.2, 1.5);
  c.limb([[0, 1.5, 0], [0, 4.2, 0]], [5.2, 4.4], { paint: FLESH, k: 1.8, rings: [2, 0.3], flow: [0.1, 0.45] });
  c.ball([0, 7.6 * (dead ? 0.62 : 1), 0], [5.5 * g * (dead ? 1.1 : 1), 6.2 * g * slack, 5.5 * g], { paint: SAC, k: 1.4, flow: (p) => 0.4 + 0.045 * p[1] });
  if (!dead) c.ball([0.5, 11.0 * g, 0.4], [3.2 * g, 3.6 * g, 3.2 * g], { paint: SAC, k: 2.4, flow: () => 0.9 });
  const young = dead ? [] : [[-0.68, 6.7, 3.1, 0.9], [0.02, 9.2, 2.3, 2.2], [0.95, 6.8, 2.6, 2.4], [1.9, 7.2, 2.7, 1.2], [3.2, 8.4, 2.6, 5], [-2.0, 7.6, 2.6, 3]].map(([a, y, r, turn]) => ({ at: round(a, 5.2 * g, y), r, out: a, turn }));
  // Its mouth on top, a ring of lips that parts.
  const top = dead ? 7.0 : 13.2 * (0.97 + 0.03 * g), w = 0.9 + 1.7 * open;
  each(7, (a) => c.limb([round(a, w + 1.5, top - 1.2), round(a, w + 0.6, top - 0.1), round(a, w * 0.75, top + 0.35 + 0.6 * open)], [0.75, 0.7, 0.35], { paint: LIPS, k: 0.7, flow: [0.85, 1] }));
  c.carve([0, top + 0.6, 0], [w + 0.2, 1.8 + open, w + 0.2], { paint: tint(SAC, { glow: 1.2 }), k: 0.5 });
  // Four tusks round it, and the sinew that ties it to them.
  each(4, (a) => {
    const out = 0.6 * open + (dead ? 1.6 : 0), P = [round(a, 7.4, 0.6), round(a, 8.7 + out * 0.4, 5), round(a, 7.5 + out, 10), round(a - 0.12, 3.9 + out * 1.8, 15.2 - out * 0.8)];
    c.blade(P, [[1.75, 1.2], [1.35, 1.0], [0.95, 0.75], [0.05, 0.05]], { side: [Math.cos(a), 0, Math.sin(a)], m: 12, ridge: 0.22 });
    c.ball(round(a, 7.7, 1.2), [2.0, 2.0, 2.0], { paint: FLESH, k: 1.2 });
    if (!dead) for (const [y, s] of [[5.2, 1], [8.8, -1], [10.6, 1]]) c.limb([round(a, 8.1 + out * 0.6 - (y > 8 ? 0.7 : 0), y), round(a + 0.2 * s, 6.4, y + 0.35 * s), round(a + 0.42 * s, 4.7, y + 0.6 * s)], [0.42, 0.22, 0.5], { paint: GUM, k: 0.5, flow: [0.3, 0.5] });
    for (let i = 0; i < 3; i++) c.spine(round(a, 9.5 + out * 0.4 - i * 0.3, 3.4 + i * 2.5), round(a, 11.6 - i * 0.7, 4.8 + i * 2.7), 0.55 - 0.1 * i);
  }, 0.12);
  return c.finish({ ...lit({ charge, hurt, dead }), young });
}

/** B: a clutch of eggs in a hand of bone. */
export function clutch({ open = 0, charge = 0, hurt = 0, dead = 0 } = {}) {
  const c = clay(0.46).lumps(0.12, 0.8), eggs = [[0, 0, 7.2, 3.6], [0.4, 5.0, 4.3, 2.9], [1.5, 5.4, 3.6, 2.5], [2.6, 4.9, 4.4, 3.0], [3.7, 5.2, 3.8, 2.7], [4.75, 5.3, 4.2, 2.7], [5.7, 5.5, 3.2, 2.3]];
  const young = [];
  mound(c, 8.6, 2.6); roots(c, 6, 6.5, 13, 1.4, 0.5);
  c.limb([[0, 0, 0], [0, 4, 0]], [6.6, 4.2], { paint: FLESH, k: 1.5, flow: [0.05, 0.4] });
  eggs.forEach(([a, r, y, s], i) => {
    const hot = (i === 0 ? 1 + 0.1 * charge : 1) - 0.07 * hurt, at = round(a, r, y), lean = [0.12 * at[0], 0, 0.12 * at[2]], dim = dead ? 0 : i === 0 ? 1 : 0.7 + 0.25 * hash(i, 2);
    c.ball(at, [s * hot, s * 1.28 * hot * (dead ? 0.7 : 1), s * hot], { paint: tint(SAC, { glow: dim }), k: 0.35, flow: () => (i ? 0.45 : 0.95) });
    for (let j = 0; j < 3; j++) { const b = (j / 3) * Math.PI * 2 + i; c.limb([[at[0] + Math.sin(b) * s * 0.75, at[1] - s * 1.05, at[2] - Math.cos(b) * s * 0.75], [at[0] + Math.sin(b) * s * 1.02, at[1] - s * 0.1, at[2] - Math.cos(b) * s * 1.02], [at[0] + Math.sin(b + 0.4) * s * 0.62, at[1] + s * 0.95, at[2] - Math.cos(b + 0.4) * s * 0.62]], [0.5, 0.3, 0.1], { paint: GUM, k: 0.35 }); }
    const out = i ? Math.atan2(at[0], -at[2]) : -0.5;
    if (!dead) young.push({ at: at.map((v, k) => v + [Math.sin(out), 0, -Math.cos(out)][k] * s * hot), r: s * 0.95, out, turn: i * 1.9 + 0.6 });
  });
  if (open) c.carve([0, 13, 0], [1.9 * open, 3.0, 1.9 * open], { paint: tint(SAC, { glow: 1.4 }), k: 0.8 });
  // The hand over it: five fingers of bone, jointed, that lift as the great egg opens.
  each(5, (a, i) => {
    const o = dead ? 2.6 : 2.4 * open, y = dead ? -2 : 0.6 * open, P = [round(a, 8.6, 0), round(a, 10.4 + o * 0.3, 5.4 + y * 0.4), round(a, 8.6 + o * 0.8, 10.6 + y * 0.8), round(a + 0.1, 3.4 + o * 1.7, 13.8 + y)];
    c.blade(P, [[1.25, 1.0], [1.05, 0.85], [0.85, 0.7], [0.05, 0.05]], { side: [Math.cos(a), 0, Math.sin(a)], m: 10, ridge: 0.2 });
    for (const j of [1, 2]) c.ball(P[j], [1.45 - 0.2 * j, 1.5 - 0.2 * j, 1.45 - 0.2 * j], { paint: BONE, k: 0.4 });
    c.ball(P[0], [2.2, 2.6, 2.2], { paint: FLESH, k: 1.1 });
    c.limb([P[0], [P[1][0] * 0.94, P[1][1], P[1][2] * 0.94], [P[2][0] * 0.93, P[2][1], P[2][2] * 0.93]], [1.2, 0.75, 0.35], { paint: WINE, k: 0.6, rings: [6, 0.08], flow: [0.1, 0.5] });
    c.spine(P[1], P[1].map((v, k) => (k === 1 ? v + 2.2 : v * 1.16)), 0.6);
  }, 0.06);
  return c.finish({ ...lit({ charge, hurt, dead, size: 2.4 }), young });
}

/** A throat out of a body: from `a` by `b` to `d`, its rim `r` wide, lit within, `open` a share. */
function throat(c, a, b, d, r, open, flow = [0.3, 1]) {
  const way = d.map((v, k) => v - b[k]), l = Math.hypot(...way), n = way.map((v) => v / l), q = 0.42 + 0.3 * open;
  c.limb([a, b, d], [r * 1.7, r * 1.15, r * 1.1], { paint: FLESH, k: r * 0.9, rings: [6, r * 0.09], flow });
  c.ball(d, r * 1.22, { paint: LIPS, k: r * 0.5, flow: () => 1 });
  c.carve(d.map((v, k) => v + n[k] * r * 0.95), [r * (0.55 + q), r * (0.55 + q), r * (0.55 + q)], { paint: LIPS, k: r * 0.4 });
  c.carve(d.map((v, k) => v + n[k] * r * 0.1), r * q * 1.15, { paint: tint(SAC, { glow: 1.3 }), k: r * 0.3 });
}
/** B: a heap of lungs, ribbed with bone, that breathes out its young. */
export function lungs({ open = 0, charge = 0, hurt = 0, dead = 0 } = {}) {
  const c = clay(0.55).lumps(0.16, 0.6), g = (1 + 0.06 * open) * (dead ? 0.8 : 1);
  mound(c, 11.6, 3.0); roots(c, 8, 9, 14.0, 1.5);
  for (const [x, y, z, r, h] of [[0, 6.2, 0.6, 6.6, 6.6], [-6.0, 4.0, -2.4, 4.6, 4.4], [5.8, 4.2, -2.9, 4.8, 4.8], [5.2, 4.0, 5.0, 4.4, 4.2], [-5.0, 4.2, 5.2, 4.6, 4.6]]) c.ball([x, y * g, z], [r * g, h * g, r * g], { paint: tint(FLESH, { glow: 0.12 }), k: 1.1, flow: () => 0.4 });
  for (const [x, y, z, r] of [[-2.8, 4.8, -6.0, 2.5], [3.0, 3.9, -7.0, 2.1], [-9.0, 4.2, 1.6, 2.2], [9.2, 4.4, 1.2, 2.3], [0.4, 4.6, 7.0, 2.4]]) c.ball([x, y * g, z], [r * g, r * 1.15 * g, r * g], { paint: SAC, k: 0.7, flow: () => 0.55 }); // the skin thin over the brood
  throat(c, [0, 9 * g, 0.5], [0.3, 12.0 * g, 0.0], [0.2, 14.2 * g, -1.4], 2.3, open);
  throat(c, [-5.8, 6 * g, -2.6], [-7.2, 8.8 * g, -3.4], [-8.4, 10.8 * g, -4.6], 1.55, open);
  throat(c, [5.8, 6.5 * g, -2.8], [7.0, 9.6 * g, -3.6], [7.9, 11.8 * g, -5.0], 1.6, open);
  throat(c, [4.6, 6 * g, 5.2], [6.2, 9.0 * g, 6.4], [7.4, 10.6 * g, 7.6], 1.45, open);
  // Ribs of bone that rise out of the ground and close over it.
  for (const [a, r, h, l] of [[-0.02, 11.4, 8.4, 5.6], [0.72, 12.4, 7.2, 6.4], [-0.75, 12.3, 7.4, 6.2], [1.6, 12.8, 7.6, 7.0], [-1.6, 12.6, 7.4, 6.8], [2.45, 12.2, 8.4, 6.0], [-2.45, 12.2, 8.2, 6.2], [3.14, 11.6, 9.0, 5.4]])
    c.blade([round(a, r * 0.95, -0.8), round(a, r * 1.0, h * 0.55), round(a, r * 0.84, h), round(a + 0.12, l, h * 1.38)], [[1.25, 0.9], [1.1, 0.8], [0.85, 0.6], [0.05, 0.05]], { side: [Math.cos(a), 0, Math.sin(a)], m: 10, ridge: 0.25 });
  return c.finish(lit({ charge, hurt, dead, size: 3 }));
}
/** …and tall: a twisted trunk of the same. */
export function windpipe({ open = 0, charge = 0, hurt = 0, dead = 0 } = {}) {
  const c = clay(0.5).lumps(0.14, 0.7), P = [[0, 0, 0.5], [0.9, 4.6, 0.6], [-0.5, 9.4, 0.2], [0.2, 14.0, -0.3], [0, 17.2, -1.2]], swell = 1 + 0.1 * open;
  mound(c, 5.6, 2.6); roots(c, 6, 4, 9.6, 1.35);
  c.limb(P, [4.3, 3.1, 2.7, 2.1, 1.9], { paint: FLESH, k: 1.4, rings: [12, 0.16], flow: [0, 0.9], n: 6 });
  for (const [x, y, z, r] of [[-1.6, 5.2, -2.1, 1.9], [1.5, 9.8, -1.6, 1.75], [-1.9, 10.6, 1.6, 1.6], [2.6, 5.4, 1.8, 1.8]]) c.ball([x, y, z], [r * swell, r * 1.3 * swell, r * swell], { paint: SAC, k: 0.7, flow: () => 0.25 + y * 0.05 });
  throat(c, [0.1, 14, -0.2], [0.1, 15.6, -0.6], [0, 17.0, -1.3], 2.0, open, [0.8, 1]);
  throat(c, [-1.0, 7.0, 0.3], [-3.3, 8.2, -0.4], [-4.9, 9.7, -1.0], 1.15, open);
  throat(c, [0.4, 11.4, 0.2], [2.8, 12.6, 0.5], [4.0, 14.0, 0.7], 1.05, open);
  each(4, (a, i) => { const t = 0.9; c.blade([0, 1, 2, 3, 4].map((k) => { const y = 0.2 + k * 3.7, r = [5.4, 4.3, 3.4, 2.9, 4.0][k], b = a + k * 0.42 * t; return [Math.sin(b) * r, y, -Math.cos(b) * r]; }), [[1.05, 0.7], [0.95, 0.6], [0.8, 0.5], [0.7, 0.45], [0.04, 0.04]], { side: [Math.cos(a + 0.8), 0.4, Math.sin(a + 0.8)], m: 10, ridge: 0.25 }); }, 0.3);
  return c.finish(lit({ charge, hurt, dead, size: 2.6, seed: 3.7 }));
}
/** A: a brood in the bones of something greater: its spine for a roof, its ribs for walls. */
export function bones({ open = 0, charge = 0, hurt = 0, dead = 0 } = {}) {
  const c = clay(0.55).lumps(0.14, 0.6), spine = curve([[0, 5.0, -10.0], [0, 10.2, -6.0], [0, 12.4, 0], [0, 10.2, 6.2], [0, 4.6, 11.0], [0, 0.6, 13.4]], 3);
  c.ball([0, 0, 0], [9.0, 2.6, 12.2], { paint: PLUM, k: 1.6 }); roots(c, 8, 7.5, 13.4, 1.35, 0.5);
  spine.forEach((p, i) => { const s = 1.55 - 0.06 * i; c.ball(p, [s * 1.05, s, s * 0.95], { paint: BONE, k: 0.35 }); c.spine([p[0], p[1] + s * 0.5, p[2]], [0, p[1] + s * 2.1, p[2] + 1.2], 0.62); });
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const p = spine[2 + i * 2], w = [6.0, 8.0, 9.2, 8.8, 7.4, 5.4][i], z = p[2], o = open * 0.5; c.blade([[s * 0.6, p[1] - 0.2, z], [s * (w * 0.74 + o), p[1] * 0.93, z - 0.5], [s * (w + o), p[1] * 0.45, z - 0.9], [s * w * 0.8, -0.7, z - 1.5]], [[0.7, 0.62], [0.85, 0.6], [0.8, 0.55], [0.3, 0.3]], { side: [0, 0, 1], m: 9 }); }
  // The skull, jaw to the ground, brood behind its eyes.
  c.ball([0, 5.2, -11.0], [2.7, 2.2, 3.2], { paint: BONE, k: 0.9 }); c.ball([0, 4.0, -13.0], [1.7, 1.3, 2.0], { paint: BONE, k: 0.9 });
  for (const s of [1, -1]) { c.carve([s * 2.0, 5.4, -12.3], [1.15, 0.95, 1.2], { k: 0.3 }); if (!dead) c.eye([s * 1.5, 5.35, -12.2], [0.5, 0.3, 0.5]); c.blade([[s * 2.0, 6.6, -10], [s * 4.4, 8.4, -9.2], [s * 5.8, 9.4, -12.0]], [[0.9, 0.75], [0.7, 0.55], [0.04, 0.04]], { side: [0, 1, 0] }); c.blade([[s * 2.0, 3.6, -10], [s * 1.7, 1.6, -11.6], [s * 0.5, 0.9, -14.2]], [[0.7, 0.45], [0.6, 0.4], [0.2, 0.2]], { side: [0, 1, 0] }); for (let i = 0; i < 4; i++) c.spine([s * (1.7 - i * 0.28), 3.2, -12.2 - i * 0.75], [s * (1.6 - i * 0.28), 1.9, -12.4 - i * 0.75], 0.3); }
  // What nests in it: sacs slung from the spine and heaped below, one of them the way out.
  for (const [x, y, z, r, t] of [[-3.4, 4.0, -3.6, 3.2, 1], [3.5, 3.8, -2.2, 3.4, 1.2], [-3.8, 4.0, 3.0, 3.5, 1.15], [3.4, 3.6, 4.4, 3.1, 1], [0, 7.2, 0.4, 3.5, 1.05], [0.2, 5.2, 7.4, 2.6, 1], [0, 4.2, -6.4, 2.7, 1]]) { const g = (dead ? 0.7 : 1) * (1 + 0.07 * open * t); c.ball([x, y * (dead ? 0.75 : 1), z], [r * g, r * 1.12 * g, r * g], { paint: tint(SAC, { glow: 0.6 + 0.3 * hash(r, 2) }), k: 0.7, flow: () => 0.5 }); }
  for (const [x, z, h] of [[-1.4, -1.4, 11.5], [1.5, 2.2, 11.4], [-1.2, 5, 9.6]]) c.limb([[x * 0.4, h, z], [x, 8.8, z], [x * 1.9, 6.4, z]], [0.8, 0.5, 0.9], { paint: GUM, k: 0.7, flow: [0.7, 0.4] });
  throat(c, [-3.8, 5.5, 3.0], [-6.4, 8.0, 3.2], [-8.0, 9.6, 2.6], 1.55, open); throat(c, [3.6, 5.5, -2.4], [6.2, 7.6, -3.0], [7.8, 9.2, -3.8], 1.5, open);
  return c.finish(lit({ charge, hurt, dead, size: 3 }));
}
/** …and tall: a cage of ribs stood on end, a heart hung in it. */
export function cage({ open = 0, charge = 0, hurt = 0, dead = 0 } = {}) {
  const c = clay(0.5).lumps(0.12, 0.7), g = 1 + 0.12 * charge;
  mound(c, 6.2, 2.8); roots(c, 6, 4.5, 10.2, 1.4);
  const B = [[0, 0.5, 4.4], [0, 5.5, 5.0], [0, 11.0, 4.0], [0, 15.6, 1.6], [0, 18.2, -1.6]], line = curve(B, 3);
  line.forEach((p, i) => { const s = 1.5 - 0.05 * i; c.ball(p, [s, s * 0.95, s], { paint: BONE, k: 0.35 }); if (i % 2 === 0) c.spine([p[0], p[1], p[2] + s * 0.6], [0, p[1] + 1.4, p[2] + s * 2.2], 0.6); });
  for (let i = 0; i < 6; i++) for (const s of [1, -1]) { const p = line[2 + i * 1.5 | 0], w = [4.6, 5.4, 5.6, 5.2, 4.4, 3.3][i] + 0.7 * open, y = 3.4 + i * 2.45; c.blade([[s * 0.6, y + 0.8, p[2]], [s * w, y + 0.5, p[2] - 2.4], [s * w * 0.95, y - 0.4, p[2] - 6.2], [s * (0.9 + 1.4 * open), y - 1.4, p[2] - 8.8]], [[0.75, 0.6], [0.85, 0.55], [0.7, 0.45], [0.06, 0.06]], { side: [0, 1, 0], m: 9 }); }
  c.ball([0, dead ? 5.4 : 8.4, 0.4], [3.5 * g, (dead ? 2.8 : 4.4) * g, 3.3 * g], { paint: SAC, k: 1.0, flow: () => 0.8 });
  c.limb([[0, 2, 0.8], [0.3, 4.6, 0.6]], [3.0, 2.0], { paint: FLESH, k: 1.2, flow: [0.1, 0.5] }); if (!dead) c.limb([[0, 16.4, 1.0], [0.3, 13.8, 0.6], [0, 11.6, 0.4]], [1.0, 0.7, 1.4], { paint: GUM, k: 0.9, flow: [1, 0.7] });
  for (const s of [1, -1]) c.limb([[s * 1.0, 6, 4.4], [s * 2.2, 7.4, 3.2], [s * 2.0, 9, 1.4]], [0.7, 0.45, 0.8], { paint: GUM, k: 0.7, flow: [0.3, 0.7] });
  each(3, (a) => c.blade([round(a, 0.8, 17.4), round(a, 2.6, 18.4), round(a, 2.3, 19.9)].map((p) => [p[0], p[1], p[2] - 1.4]), [[0.7, 0.4], [0.55, 0.35], [0.04, 0.04]], { side: [Math.cos(a), 0, Math.sin(a)] }));
  throat(c, [0, 14.4, 2.0], [0, 16.6, 0.0], [0, 18.0, -1.8], 1.35, open, [0.8, 1]);
  return c.finish(lit({ charge, hurt, dead, size: 2.6 }));
}
const SUNK = { ground: 1.2 }; // (the studio's ground falls away under them; a site's is level)
const S = [27, 16, 27], H = [29, 19, 29], T = [21, 20, 21];
export const BROODS = [model('sac A', S, womb, SUNK), model('sac B', S, clutch, SUNK), model('hive A', H, bones, SUNK), model('tall hive A', T, cage, SUNK), model('hive B', H, lungs, SUNK), model('tall hive B', T, windpipe, SUNK)];
