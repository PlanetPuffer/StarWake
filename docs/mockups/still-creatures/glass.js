// Choice B, glass: the same creatures as lit glass, acid green or amber, grown in shards through a setting of bone and thorn.
// States as in shelled.js: `open` (about to act), `hurt`, `dead`.
import { ACID, PINK, claw, leaf, lit } from './shelled.js';
import { BONE, DARK, HORN, IVORY, along, each, hash, mix, model, round, turnAbout, work } from './shellwork.js';

const AMBER = 0xff8426;
/** A shard from `a` toward `b`; a dead one is snapped off short. */
const shard = (s, a, b, r, dead, o = {}) => { const cut = 0.32 + 0.3 * hash(a[0] + b[1], r); s.shard(a, dead ? mix(a, b, cut) : b, r, dead ? { at: 0.9, blunt: 0.75, ...o } : o); };
/** A thorned stem along `pts`, `w` thick, `thorns` of them up it, standing off the upright through `about`. */
function briar(s, pts, w, thorns = 3, { about = [0, 0], rows = 8, side = [1, 0, 0], ...o } = {}) {
  s.horn(pts, [[w, w * 0.8], [w * 0.85, w * 0.7], [w * 0.6, w * 0.5], [0.02, 0.02]], { n: 5, rows, side, ...o });
  for (let i = 0; i < thorns; i++) { const t = (i + 0.7) / (thorns + 0.8), p = along(pts, t), x = p[0] - about[0], z = p[2] - about[1], l = Math.hypot(x, z) || 1, q = w * (1.25 - 0.6 * t), out = (k, up) => [p[0] + (x / l) * k, p[1] + up, p[2] + (z / l) * k]; s.horn([out(q * 0.3, -q * 0.3), out(q * 1.5, q * 0.6), out(q * 2.1, q * 2.4)], [[q * 0.55, q * 0.5], [q * 0.36, q * 0.32], [0.02, 0.02]], { rows: 2, n: 4 }); }
}

/** The spitter: a crown of green glass in a hand of thorn, that spreads as its middle shard fills. */
export function spitter(state = {}) {
  const { open = 0, dead = 0 } = state, s = work(), lean = dead ? 1.25 : 0.85;
  each(6, (a) => claw(s, a, 2.4, 1.8, 7.1, 0.85), 0.5);
  each(6, (a) => leaf(s, a, [[4.0, 0.1], [3.3, 1.8], [1.9, 3.3]], [0.5, 0.5, 0.3], { t: 0.3, nu: 2, nv: 2, keel: 0.4 }));
  each(5, (a, i) => shard(s, round(a, 3.6, 0.4), round(a + 0.1, 5.4 + 0.5 * (i % 2), 2.2 + 0.8 * (i % 2)), 0.6, dead, { n: 5 }), 0.3);
  s.within(turnAbout([0, 2.4, 0.4], [1, 0, 0], -lean, [0, 0.9, 1.6]), () => {
    each(4, (a) => briar(s, [round(a, 0.9, 1.6), round(a, 2.3, 3.0), round(a, 2.5 + 0.5 * open, 4.9), round(a, 1.9 + 1.5 * open, 7.2)], 0.62, 2, { side: [Math.cos(a), 0, Math.sin(a)], rows: 6 }), 0.5);
    s.horn([[0, 1.0, 0], [0, 3.4, 0]], [[1.5, 1.5], [1.7, 1.7]], { n: 8, rows: 1, paint: DARK, tip: null });
    each(6, (a, i) => shard(s, round(a, 1.2, 2.9), round(a, 1.6 + 2.5 * open, 7.0 + 0.6 * (i % 2) - 0.8 * open), 0.86, dead, { n: 5 }));
    shard(s, [0, 2.6, 0], [0, 8.7, 0], 1.35 + 0.12 * open, dead, { n: 6, flow: [0.7, 1] });
  });
  return s.finish(lit(state, { size: 2.6, inner: ACID, hit: [-1.4, 5.0, -2.2], beat: 1.05 }));
}

/** The hatching sac: a bud of amber shards standing point to point round its light, briars laced over it. */
export function sac(state = {}) {
  const { open = 0, dead = 0 } = state, s = work();
  each(7, (a) => claw(s, a, 6.4, 2.0, 13.2, 1.35), 0.2);
  each(7, (a) => leaf(s, a, [[8.6, 0.2], [8.0, 2.4], [5.6, 4.2]], [0.5, 0.5, 0.2], { t: 0.45, nu: 2, nv: 3, keel: 0.8 }), 0.7);
  if (!dead) s.core([0, 6.4, 0], [3.6, 5.6, 3.6], { nu: 10, nv: 6, flow: 1 });
  each(7, (a, i) => { const h = 13.4 + 1.8 * hash(i, 2), o = 0.34 * open; s.within(turnAbout(round(a, 4.4, 1), [-Math.cos(a), 0, -Math.sin(a)], o), () => shard(s, round(a, 4.3, 0.8), round(a + 0.25, 1.5 + 0.6 * (i % 2), h), 2.15 + 0.3 * (i % 2), dead, { at: 0.62, base: 0.8 })); });
  each(9, (a, i) => { const q = 5.0 + 3.4 * hash(i, 5); shard(s, round(a, 6.0, 0.8), round(a + 0.1, 8.0 + 0.9 * hash(i, 1), q), 1.15, dead, { n: 5, at: 0.66 }); }, 0.4);
  each(4, (a) => { const o = 1.6 * open + 1.2 * dead; briar(s, [round(a, 8.0, 0.6), round(a + 0.5, 7.0 + o, 5.4), round(a + 1.05, 5.0 + o * 1.5, 10.2 - 3 * dead), round(a + 1.6, 2.3 + o * 2.2, 14.6 - 5 * dead)], 0.95, 4, { side: [Math.cos(a), 0, Math.sin(a)], rows: 9 }); }, 0.15);
  return s.finish(lit(state, { size: 5, inner: AMBER, hit: round(-0.35, 5.4, 7.4), beat: 1.6 }));
}

/** The broad hive: a great shell burst open by the amber in it, three bone mouths among the shards. */
export function hive(state = {}) {
  const { open = 0, dead = 0 } = state, s = work();
  each(8, (a) => claw(s, a, 9.5, 2.4, 14.6, 1.3), 0.5);
  s.core([0, 0.8, 0], [10.4, 5.4, 10.4], { nu: 14, nv: 5, from: 0.46, paint: DARK });
  each(9, (a, i) => leaf(s, a, [[12.4, 0.1], [12.0, 2.4], [10.6, 4.4 + 0.8 * hash(i, 1)], [10.3, 6.2 + 2.0 * hash(i, 3)]], [0.33, 0.32, 0.2, 0.02], { t: 0.6, nu: 2, nv: 5, keel: 1.4, lean: 0.1 * open + 0.25 * dead * FALLEN(i) }));
  each(9, (a, i) => shard(s, round(a, 7.6, 1.0), round(a + 0.12, 10.8 + 1.4 * open, 9.6 + 3.0 * hash(i, 7)), 1.9 + 0.4 * hash(i, 9), dead, { at: 0.66 }), 0.5);
  each(6, (a, i) => shard(s, round(a, 3.8, 3.4), round(a + 0.2, 5.4 + 0.9 * open, 14.0 + 2.4 * hash(i, 4)), 1.9 + 0.3 * hash(i, 6), dead, { at: 0.7 }), 0.2);
  shard(s, [0, 3, 0.6], [0.8, 18.0, 0.8], 2.7, dead, { at: 0.72, n: 7 });
  // Its mouths: bone, hooked, lit far down.
  each(3, (a, i) => { const [x, , z] = round(a, 6.6, 0), y = 6.4, w = 1.9 * (1 + 0.2 * open); s.horn([[x * 0.9, 3.4, z * 0.9], [x, y, z], [x * 1.12, y + 2.4, z * 1.12]], [[2.7, 2.7], [w, w], [w * 1.1, w * 1.1]], { n: 7, rows: 3, tip: null }); s.core([x * 1.1, y + 1.9, z * 1.1], [w * 0.95, w * 0.5, w * 0.95], { nu: 7, nv: 3, flow: 1 }); each(4, (b) => s.horn([[x * 1.1 + Math.sin(b) * w, y + 1.4, z * 1.1 - Math.cos(b) * w], [x * 1.14 + Math.sin(b) * w * 1.35, y + 3.0, z * 1.14 - Math.cos(b) * w * 1.35], [x * 1.14 + Math.sin(b) * w * (0.6 + 0.8 * open), y + 4.4, z * 1.14 - Math.cos(b) * w * (0.6 + 0.8 * open)]], [[0.7, 0.45], [0.6, 0.4], [0.02, 0.02]], { side: [Math.cos(b), 0, Math.sin(b)], rows: 3, n: 4 }), 0.5); }, 0.86);
  return s.finish(lit(state, { size: 5.5, inner: AMBER, hit: [-6.4, 7.6, -8.4] }));
}
const FALLEN = (i) => [0.4, 1.6, 0.8, 2.0, 0.5, 1.2, 1.7, 0.6, 1.4][i % 9];

/** The tall hive: a stand of long amber, two great briars wound up it and hooked over its mouth. */
export function tall(state = {}) {
  const { open = 0, dead = 0 } = state, s = work();
  each(5, (a) => claw(s, a, 3.6, 1.7, 9.4, 1.2), 0.5);
  each(5, (a) => leaf(s, a, [[5.4, 0], [4.8, 2.4], [3.2, 4.6]], [0.6, 0.55, 0.1], { t: 0.4, nu: 2, nv: 3, keel: 0.6 }));
  shard(s, [0, 0.6, 0], [0.4, 17.4, -0.4], 2.4, dead, { at: 0.8, base: 0.9, n: 7 });
  each(5, (a, i) => shard(s, round(a, 1.9, 0.8), round(a + 0.2, 2.3 + 1.3 * open + 0.3 * (i % 2), [13.6, 9.6, 15.4, 11.2, 8.2][i]), 1.45, dead, { at: 0.78 }), 0.2);
  each(5, (a, i) => shard(s, round(a, 3.2, 0.6), round(a, 5.4, 4.4 + 2.2 * hash(i, 2)), 0.95, dead, { n: 5 }), 0.6);
  for (const off of [0.5, 0.5 + Math.PI]) briar(s, [0, 1, 2, 3, 4, 5].map((i) => { const y = [0.4, 4, 8, 12, 15.6, 18.8][i] * (dead ? 0.8 : 1); return round(off + i * 0.85, [4.9, 4.3, 3.7, 3.3, 3.6 + open, 1.5 + 1.8 * open][i], y); }), 1.15, 6, { rows: 16 });
  return s.finish(lit(state, { size: 4.6, inner: AMBER, hit: round(-0.6, 2.8, 8.4) }));
}

/** The acid sac: one cut green stone in a ring of thorns. */
export function pod(state = {}) {
  const { open = 0, dead = 0 } = state, s = work(), g = 1 + 0.1 * open;
  each(5, (a) => claw(s, a, 1.8, 0.7, 3.2, 0.36, { rows: 5 }), 0.5);
  if (dead) each(6, (a, i) => s.shard(round(a, 1.6, 0.2), round(a + 0.2, 2.4, 1.5 + 0.9 * hash(i, 3)), 0.75, { n: 5, at: 0.85, blunt: 0.6 })); else { s.shard([0, 3.3, 0], [0.2, 6.6, 0], 2.75 * g, { n: 7, at: 0.3, base: 0.98, blunt: 0.34, salt: 4.2, flow: [0.6, 1] }); s.shard([0, 3.3, 0], [0, -0.6, 0], 2.75 * g, { n: 7, at: 0.3, base: 0.98, blunt: 0.4, salt: 4.2, flow: [0.6, 0.2] }); }
  each(4, (a) => { const o = 0.5 * open + 1.1 * dead; briar(s, [round(a, 2.4, 0.1), round(a + 0.2, 3.35 + 0.2 * o, 2.6), round(a + 0.45, 2.75 + 0.5 * o, 5.2 - dead), round(a + 0.8, 1.2 + 1.2 * o, 7.0 - 2.4 * dead)], 0.4, 2, { side: [Math.cos(a), 0, Math.sin(a)], rows: 6 }); });
  each(5, (a, i) => shard(s, round(a, 2.2, 0.2), round(a, 3.1, 1.7 + 0.8 * hash(i, 8)), 0.45, dead, { n: 4 }), 0.1);
  return s.finish(lit(state, { size: 1.9, inner: ACID, hit: round(-0.6, 2.7, 4.4), beat: 0.7 }));
}

/** The spire: two horns wound about each other, green glass grown through between them to its point. */
export function spire(state = {}) {
  const { dead = 0 } = state, s = work(), bend = (y) => 1.5 * (y / 40) ** 2, wide = (y) => 3.0 * (1 - y / 44) ** 0.8;
  each(2, (a, k) => { const top = dead ? [27, 20][k] : [37.5, 34][k]; s.horn(Array.from({ length: 8 }, (_, i) => { const y = mix(-1, top, i / 7), b = a + y * 0.15, q = wide(y) * 0.72; return [bend(y) + Math.sin(b) * q, y, -Math.cos(b) * q]; }), Array.from({ length: 8 }, (_, i) => { const q = wide(mix(-1, 41, i / 7)) * 0.62; return i === 7 ? [0.03, 0.03] : [q, q]; }), { rows: 24, n: 6 }); });
  shard(s, [0, 0, 0], [bend(26), 26, 0], 1.75, dead, { at: 0.9, base: 1.1, n: 6, flow: [0, 0.6] });
  if (!dead) s.shard([bend(24), 23, 0], [bend(39), 39.4, 0], 1.45, { at: 0.5, base: 0.7, n: 6, flow: [0.5, 1] });
  for (let i = 0; i < 9; i++) { const y = 3.5 + i * 3.5, a = i * 2.3 + 0.8, r = wide(y); if (dead && y > 18) break; const q = (k, h) => { const [x, , z] = round(a, r * k, 0); return [x + bend(y), y + h, z]; }; shard(s, q(0.4, 0), q(1.5, 3.8 - 0.1 * i), 0.95 - 0.06 * i, dead, { n: 5 }); }
  each(5, (a) => claw(s, a, 2.2, 2.0, 4.6, 0.85), 0.5);
  each(5, (a, i) => shard(s, round(a, 2.6, 0), round(a, 3.9, 3.4 + 2 * hash(i, 1)), 0.9, dead, { n: 5 }));
  return s.finish(lit(state, { size: 4, inner: ACID, hit: [-2, 12, -2] }));
}

/** The spore: a burst of small shards in a clasp of three horns. */
export function spore(state = {}) {
  const s = work(), N = 13;
  for (let i = 0; i < N; i++) { const y = 1 - (2 * (i + 0.5)) / N, a = i * 2.4, r = Math.sqrt(1 - y * y), d = [Math.cos(a) * r, y, Math.sin(a) * r], l = 0.8 + 0.18 * hash(i, 2); s.shard([0, 0, 0], d.map((v) => v * l), 0.24, { n: 4, at: 0.62, base: 0.5 }); }
  each(3, (a) => { const p = (r, z) => [Math.sin(a) * r, Math.cos(a) * r, z]; s.horn([p(0.12, 0.92), p(0.6, 0.62), p(0.78, 0.0), p(0.36, -0.86)], [[0.1, 0.1], [0.15, 0.11], [0.12, 0.09], [0.01, 0.01]], { side: [Math.cos(a), -Math.sin(a), 0], rows: 7, n: 4 }); });
  return s.finish(lit(state, { size: 0.55, inner: PINK, hit: [-0.4, 0.4, -0.4], beat: 2.2 }));
}
const S = [27, 16, 27], G = { ground: 0.8 };
export const GLASSY = [model('spitter B', [13, 10, 13], spitter, { ground: 0.4 }), model('sac B', S, sac, G), model('hive B', [29, 18, 29], hive, G), model('tall B', [21, 20, 21], tall, G), model('pod B', [8, 7.3, 8], pod, { ground: 0.3 }), model('spire B', [12, 40, 12], spire, { ground: 1 }), model('spore B', [1.8, 1.8, 2], spore, { ground: null, unit: 0.8 })];
