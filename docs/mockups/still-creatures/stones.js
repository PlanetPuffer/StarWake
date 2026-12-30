// The mimic, both choices: the sector's own rock until it wakes, for the stone is cut along the very lines it opens by.
// A: two jaws of stone lined with shell. B: a geode, five petals of stone lined with amber. Within 6.5 asleep, 8 awake.
import { noise } from '../../../src/render/flesh.js';
import { lit } from './shelled.js';
import { BONE, DARK, HORN, IVORY, LIGHT, STONE, TAU, each, hash, mix, model, round, turnAbout, unit, work } from './shellwork.js';

const AMBER = 0xff9a2a, rough = (x, y) => noise(x + 40, y + 40, 4096) - 0.5;
/** How far out the stone is along `d`. */
const out = ([x, y, z]) => 5.75 * (1 + 0.24 * rough(x * 1.7 + 3, y * 1.7 + z * 1.3) + 0.13 * rough(z * 3.1 + x * 2, y * 3.3 + 7) + 0.07 * rough(x * 6 + 9, z * 6 - y * 5)) * (1 - 0.13 * y * y - 0.06 * z * z);
const stone = (d, q = 1) => { const n = unit(d); return n.map((v) => v * out(n) * q); };
/** Stone over `way(u, v)` (a direction), broken off along the edges named in `edges` (u0, u1, v0, v1), `q` how far in it goes. */
function crust(s, way, nu, nv, edges, q = 0.84) {
  const P = (i, j, k = 1) => stone(way(j / nu, i / nv), k), face = (a, b, c, d, paint = STONE) => s.quad(a, b, c, d, paint);
  const flip = (() => { const [a, b, c] = [P(1, 1), P(1, 2), P(2, 1)], n = [0, 1, 2].map((k) => { const x = (k + 1) % 3, y = (k + 2) % 3; return (b[x] - a[x]) * (c[y] - a[y]) - (b[y] - a[y]) * (c[x] - a[x]); }); return n[0] * a[0] + n[1] * a[1] + n[2] * a[2] < 0; })();
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) flip ? face(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)) : face(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j));
  for (const e of edges) { const n = e[0] === 'u' ? nv : nu, at = (k, r) => (e === 'u0' ? P(k, 0, r) : e === 'u1' ? P(k, nu, r) : e === 'v0' ? P(0, k, r) : P(nv, k, r)); for (let k = 0; k < n; k++) { face(at(k, 1), at(k + 1, 1), at(k + 1, q), at(k, q)); } }
}
const spun = (a, e) => [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];

/** A: it parts across the middle into two jaws; under the stone is ribbed shell, two rows of teeth and a furnace of a throat. */
export function jaws(state = {}) {
  const { open = 0, dead = 0 } = state, s = work(), wide = dead ? 0.6 : 0.9 * open, hinge = [0, 0, 4.2], N = 30, line = (a) => 0.1 * Math.sin(a * 5 + 1) + 0.2 * (hash(Math.round((a / TAU) * N) % N, 6) - 0.5);
  for (const y of [1, -1]) s.within(turnAbout(hinge, [1, 0, 0], y * wide * (y > 0 ? 0.52 : 0.5), dead && y > 0 ? [0.9, 0.1, 0.4] : [0, 0, 0]), () => {
    crust(s, (u, v) => spun(u * TAU, mix(line(u * TAU), y * 1.55, v)), N, 7, ['v0']);
    if (!open && !dead) return;
    // The lining: seven plates of shell fitted across the roof of it, their lips of bone.
    for (let i = 0; i < 6; i++) { const z0 = -4.4 + i * 1.35; s.plate((u, v) => { const x = (2 * u - 1) * 1.2, z = z0 + v * 1.65, w = Math.sqrt(Math.max(0.05, 1 - (z / 5.3) ** 2)); return [Math.sin(x) * 4.55 * w, y * (0.5 + Math.cos(x) * 3.0 * w - 0.35 * v), z]; }, { t: 0.22, nu: 5, nv: 1, paint: DARK, rim: HORN, out: [0, -y, 0], bevel: 0.05, flow: 0.4 }); }
    // The gum line is a rail of bone, its teeth set in it: great ones ahead.
    const rail = (b, r = 1) => { const d = unit(spun(b, line(b))); return stone(d, 0.87 * r); };
    s.horn(Array.from({ length: 13 }, (_, i) => rail(-2.35 + (i / 12) * 4.7)), Array.from({ length: 13 }, () => [0.42, 0.5]), { rows: 20, n: 5, tip: null, side: [0, 1, 0] });
    for (let i = 0; i < 15; i++) { const b = -2.1 + (i / 14) * 4.2, p = rail(b), big = (i % 2 ? 1 : 0.55) * (0.65 + 0.6 * Math.cos(b * 0.62) ** 2), l = 2.5 * big; s.horn([p, [p[0] * 0.97, p[1] - y * l * 0.55, p[2] * 0.99], [p[0] * 0.8, p[1] - y * l, p[2] * 0.84]], [[0.42 * big + 0.12, 0.36 * big + 0.1], [0.3 * big + 0.05, 0.26 * big + 0.05], [0.015, 0.015]], { rows: 3, n: 5, paint: IVORY }); }
    // Its eyes: two slits a side, split open in the stone under a brow of bone.
    if (y > 0 && !dead) for (const x of [1, -1]) for (const [b, e, l] of [[0.34, 0.4, 1], [0.78, 0.36, 0.75]]) {
      const [p, m, q] = [0, 0.16, 0.34].map((d, i) => stone(spun(x * (b + d), e + 0.32 * d + (i === 1 ? -0.03 : 0)), 1.0));
      s.horn([p, m, q], [[0.04, 0.04], [0.3 * l, 0.3 * l], [0.04, 0.04]], { rows: 4, n: 6, paint: LIGHT, tip: null, side: [0, 1, 0], flow: 1 });
      s.horn([p, m, q].map(([u, v, w]) => [u * 1.015, v + 0.3 * l, w * 1.015]), [[0.05, 0.05], [0.2, 0.34], [0.05, 0.05]], { rows: 4, n: 4, tip: null, side: [0, 1, 0] });
    }
  });
  if (open || dead) {
    // The throat: a ring of six plates round the light.
    s.within(turnAbout([0, 0, 0], [1, 0, 0], -Math.PI / 2, [0, 0, 3.4]), () => { s.core([0, 0.4, 0], [1.9, 1.5, 1.9], { nu: 10, nv: 5, flow: 1 }); each(7, (a) => leaf7(s, a, open)); });
    for (const x of [1, -1]) each(3, (_, i) => s.horn([[x * 3.9, 2.4 * wide + 0.2, 1.4 + i * 0.6], [x * 4.6, 0, 2.6 + i * 0.4], [x * 3.9, -1.7 * wide - 0.2, 1.4 + i * 0.6]], [[0.2, 0.2], [0.42, 0.34], [0.2, 0.2]], { side: [0, 0, 1], rows: 5, n: 5, tip: null }));
  }
  return s.finish(lit(state, { size: 2.6, inner: AMBER, hit: [-3.4, 2.4, -4.4], beat: 1.15 }));
}
const leaf7 = (s, a, open) => s.plate((u, v) => round(a + (2 * u - 1) * 0.5 * (1 - 0.5 * v) + 0.5 * v, mix(4.0, 0.7 + 0.9 * open, v), 0.2 + 1.3 * Math.sin(v * 2.2)), { t: 0.2, nu: 2, nv: 3, out: [0, 1, 0], paint: DARK, rim: BONE, flow: 0.8 });

/** B: it bursts at the front into five petals of stone, thick with amber inside. */
export function geode(state = {}) {
  const { open = 0, dead = 0 } = state, s = work(), wide = dead ? 0.42 : 0.6 * open, back = 1.72, n = 5;
  // Directions about the line ahead: `a` round it, `e` off it.
  const way = (a, e) => [Math.sin(a) * Math.sin(e), Math.cos(a) * Math.sin(e), -Math.cos(e)], cut = (i, e) => ((i % n) / n) * TAU + 0.2 + 0.3 * (hash(i % n, Math.round(e * 6)) - 0.5) * Math.min(1, e * 2) + (i === n ? TAU : 0);
  crust(s, (u, v) => way(u * TAU + 0.2, mix(back, 3.1, v)), 30, 5, ['v0'], 0.8);
  for (let i = 0; i < n; i++) {
    const m = ((i + 0.5) / n) * TAU + 0.2, at = way(m, back).map((v) => v * 5.4), axis = [Math.cos(m), -Math.sin(m), 0];
    s.within(turnAbout(at, axis, wide * (dead ? 0.6 + 0.8 * hash(i, 3) : 1)), () => {
      crust(s, (u, v) => { const e = mix(0, back, v); return way(mix(cut(i, e), cut(i + 1, e), u), e); }, 6, 8, ['u0', 'u1', 'v1'], 0.82);
      if (!open && !dead) return;
      for (let q = 0; q < 9; q++) { const e = 0.45 + 0.13 * q + 0.05 * hash(q, i), b = m + [0.0, 0.34, -0.3][q % 3] * (0.6 + 0.4 * e), p = stone(way(b, e), 0.95), l = (1.5 + 1.1 * hash(i, q)) * (dead ? 0.5 : 1); s.shard(p, p.map((v, k) => v * (1 - l / 5.4) + (k === 2 ? -0.5 : 0)), 0.52 + 0.2 * hash(q, i + 2), { n: 5, blunt: dead ? 0.8 : 0.12, flow: [0.4, 0.9] }); }
    });
  }
  if (open || dead) {
    const [x, y, z] = [0, 0, 2.6]; each(9, (a, i) => { const p = [Math.sin(a) * 2.5, Math.cos(a) * 2.5, z + 0.6], l = 3.0 + 1.3 * hash(i, 4); s.shard(p, [Math.sin(a) * 3.3, Math.cos(a) * 3.3, z - l * (dead ? 0.4 : 1)], 0.85, { blunt: dead ? 0.8 : 0.12, n: 5, flow: [0.5, 1] }); });
    each(5, (a, i) => { const p = [Math.sin(a) * 1.1, Math.cos(a) * 1.1, z + 0.6]; s.shard(p, [Math.sin(a) * 1.5, Math.cos(a) * 1.5, z - (4.0 + hash(i, 1)) * (dead ? 0.4 : 1)], 0.85, { n: 5, blunt: dead ? 0.8 : 0.12 }); }, 0.5);
    s.shard([x, y, z + 0.6], [x, y, z - (dead ? 2 : 6.4)], 1.35, { n: 6, blunt: dead ? 0.8 : 0.12, flow: [0.7, 1] });
    each(10, (a) => s.horn([[Math.sin(a) * 4.6, Math.cos(a) * 4.6, 2.2], [Math.sin(a) * 3.7, Math.cos(a) * 3.7, 1.0], [Math.sin(a + 0.2) * 2.6, Math.cos(a + 0.2) * 2.6, 0.2 - 0.9]], [[0.4, 0.4], [0.32, 0.3], [0.02, 0.02]], { side: [0, 0, 1], rows: 3, n: 4 }), 0.5);
  }
  return s.finish(lit(state, { size: 2.6, inner: AMBER, hit: [-3.4, 2.4, -4.4], beat: 0.95 }));
}
export const STONES = [model('mimic A', [13, 11, 13], jaws, { ground: null }), model('mimic B', [13, 11, 13], geode, { ground: null })];
