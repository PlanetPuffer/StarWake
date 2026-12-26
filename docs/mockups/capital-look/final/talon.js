// The Compact's capital: an ivory hull behind one of two armoured noses (NOSES), and three great scythes that grow out of its stern and
// sweep forward to free points, two over its shoulders and one under its keel. In the ship kit's units.
import { curve, hash, keyed, mix, SIDES, soup, strap } from '../shapes.js';
import { bay, brick, clutter, emitter, fireNode, gallery, pipes, windows } from '../parts.js';
import { at, both } from '../places.js';
import { dish, frames, lattice, mainBattery, number, pointGun, rail, slabs, tinyGun, trench } from './works.js';

// --- The scythes -----------------------------------------------------------------------------------------------------

const over = curve([[7.8, 12.2, -41], [12.2, 14.6, -29], [16.0, 15.9, -13], [17.6, 15.4, 4], [16.2, 13.3, 20], [11.2, 7.9, 33], [6.4, 2.8, 41]]);
const wideOver = keyed([[0, 0.12], [0.22, 4.4], [0.6, 9.0], [0.84, 6.8], [1, 2.6]]), thickOver = keyed([[0, 0.12], [0.2, 1.7], [0.6, 2.9], [1, 1.7]]);
const SCYTHE = Object.fromEntries(SIDES.map((s) => [s, strap((t) => { const p = over(t); return { p: [s * p[0], p[1], p[2]], face: [s * 0.72, 0.69, 0], wide: wideOver(t), thick: thickOver(t) }; })]));
const under = curve([[0, -12.0, -32], [0, -15.2, -20], [0, -17.5, -6], [0, -17.7, 8], [0, -14.7, 22], [0, -9.0, 32], [0, -4.0, 38]]);
const wideUnder = keyed([[0, 0.12], [0.25, 3.6], [0.6, 6.8], [0.85, 4.8], [1, 2]]), thickUnder = keyed([[0, 0.12], [0.2, 1.4], [0.6, 2.5], [1, 1.4]]);
const KEEL = strap((t) => ({ p: under(t), face: [0, -1, 0], wide: wideUnder(t), thick: thickUnder(t) }));
/** How far along curve `c` it is at `z`. */
const where = (c, z) => { let a = 0, b = 1; for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (c(m)[2] < z) a = m; else b = m; } return (a + b) / 2; };
const onScythe = (z, c, off = 0, s = 1) => { const t = where(over, z); return { pos: SCYTHE[s].spot(t, c, off), normal: SCYTHE[s].frame(t).n.toArray() }; };

/** Scythe `b`: a dark spine, plated in long lengths a hand's breadth apart, a blue bevel, then the cutting edge in bare steel; `edge` the side it is on, or 0 for both. */
function scythe(k, b, n, { edge = 1, salt = 0, t1 = 0.985 } = {}) {
  b.draw(k, { n: 34, paint: (i) => (i < 4 ? 'patch' : 'dark') });
  const t0 = 0.13, step = (t1 - t0) / n, back = edge ? -0.84 : -0.52, to = edge ? 0.5 : 0.52, C = (a, c) => (edge < 0 ? [-c, -a] : [a, c]);
  for (let i = 0; i < n; i++) {
    const a = t0 + i * step + 0.003, c = t0 + (i + 1) * step - 0.003, wide = b.at((a + c) / 2).wide, own = hash(i, salt) < 0.2 ? 'patch' : 'body';
    const cuts = wide > 5 ? [[back, mix(back, to, 0.46)], [mix(back, to, 0.49), to]] : [[back, to]];
    cuts.forEach((q, j) => b.draw(k, { t0: a, t1: c, n: 2, across: C(...q), proud: 0.3 + 0.12 * hash(i, salt + j), paint: () => own }));
    if (wide > 4 && hash(i, salt + 4) < 0.5) b.draw(k, { t0: mix(a, c, 0.2), t1: mix(a, c, 0.75), n: 1, across: C(mix(back, to, 0.12), mix(back, to, 0.36)), proud: 0.54, paint: () => 'body' });
    if (i % 3 === 0 && wide > 2.4) b.draw(k, { t0: a - 0.008, t1: a + 0.002, n: 1, across: [-0.98, 0.98], proud: 0.5, paint: () => 'patch' }); // a hoop
    for (const s of wide > 3 ? [0.3, 0.7] : []) brick(k, [0.4, 0.2, 0.9], b.spot(mix(a, c, s), 0.2 * (hash(i, s) - 0.5), -0.3), hash(i, s * 9) < 0.5 ? 'metal' : 'patch'); // what runs along the inside of it
  }
  for (const e of edge ? [edge] : [-1, 1]) {
    const E = (a, c) => (e < 0 ? [-c, -a] : [a, c]);
    b.draw(k, { t0: 0.1, t1, n: 30, across: E(0.54, 0.86), proud: 0.26, paint: () => 'accent' });
    b.draw(k, { t0: 0.1, t1, n: 30, across: E(0.88, 0.999), proud: 0.14, paint: () => 'metal' });
  }
}
/**
 * The sail between scythe `b` and the hull, from `t0` aft to its foot along `foot(z)`: ribs, and between them strakes that
 * run with the blade, each lapping the one below, no two joints in line.
 */
function sail(k, b, t0, foot, { wing = 0, thick = 1.2, salt = 0, rows = 5 } = {}) {
  const q = soup(), t1 = 0.955;
  const at = (t, u, d) => { const a = b.spot(t, wing, -0.2), c = foot(a[2]), p = a.map((v, i) => mix(v, c[i], u)), way = c.map((v, i) => v - a[i]), out = [way[1], -way[0], 0], l = Math.hypot(...out) || 1; return p.map((v, i) => v + (d * out[i]) / l); };
  for (const d of [-1, 1]) {
    const T = (x) => mix(t0, t1, x), out = (t, u) => { const o = at(t, u, 0); return at(t, u, d).map((v, i) => v - o[i]); };
    for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) q.facing(out(T((i + 0.5) / 10), j / 2 + 0.25), at(T(i / 10), j / 2, (d * thick) / 2), at(T((i + 1) / 10), j / 2, (d * thick) / 2), at(T((i + 1) / 10), (j + 1) / 2, (d * thick) / 2), at(T(i / 10), (j + 1) / 2, (d * thick) / 2), 'dark');
    for (let j = 0; j < rows; j++) {
      const n = 4 + (j % 2), u0 = j / rows + 0.012, u1 = (j + 1) / rows - 0.004, shift = j % 2 ? 0 : 0.06;
      for (let i = 0; i < n; i++) {
        const a = T(Math.min(1, i / n + (i ? shift : 0))) + 0.003, c = T(Math.min(1, (i + 1) / n + (i < n - 1 ? shift : 0))) - 0.003, m = (a + c) / 2, low = d * (thick / 2 + 0.1), high = d * (thick / 2 + 0.42), paint = hash(i * 5 + j, salt + d) < 0.16 ? 'patch' : 'body';
        for (const [x, y] of [[a, m], [m, c]]) { q.facing(out(m, (u0 + u1) / 2), at(x, u0, low), at(y, u0, low), at(y, u1, high), at(x, u1, high), paint); q.facing(at(m, 1, 0).map((v, e) => v - at(m, 0, 0)[e]), at(x, u1, high), at(y, u1, high), at(y, u1, (d * thick) / 2), at(x, u1, (d * thick) / 2), 'patch'); }
        for (const [x, s] of [[a, -1], [c, 1]]) q.facing([0, 0, s], at(x, u0, low), at(x, u1, high), at(x, u1, (d * thick) / 2), at(x, u0, (d * thick) / 2), 'patch');
      }
    }
  }
  q.into(k);
  for (const x of [0.3, 0.62]) for (const d of [-1, 1]) { const t = mix(t0, t1, x); k.rod(at(t, 0.02, (d * thick) / 2 + d * 0.3), at(t, 0.98, (d * thick) / 2 + d * 0.3), 0.36, { r1: 0.5, seg: 6, paint: 'patch' }); } // its ribs
  // Its forward edge: a hollowed bar, plated.
  const E = curve([0, 0.33, 0.66, 1].map((u) => { const a = at(t0, u, 0); return [a[0], a[1], a[2] + 1.7 * Math.sin(Math.PI * u)]; })), f = at(t0, 0.5, 1).map((v, i) => v - at(t0, 0.5, 0)[i]), bar = strap((t) => ({ p: E(t), face: f, wide: 2.1, thick: thick * 2 }));
  bar.draw(k, { n: 8, paint: () => 'patch' });
  for (let i = 0; i < 3; i++) bar.draw(k, { t0: 0.05 + i * 0.31, t1: 0.33 + i * 0.31, n: 2, across: [-0.9, 0.9], proud: 0.14, paint: () => 'body' });
}
/** A stay from the hull at `a` to a blade at `b`: a tapered leg, plated, a shoe at its foot, a strut behind it. */
function stay(k, a, b, w, th) {
  const way = b.map((v, i) => v - a[i]), l = Math.hypot(way[0], way[1]) || 1, face = [way[1] / l, -way[0] / l, 0];
  const s = strap((t) => ({ p: a.map((v, i) => mix(v, b[i], t)), face, wide: w * mix(1.3, 0.8, Math.min(1, t * 2)), thick: th * mix(1.3, 1, t) }));
  s.draw(k, { n: 4, paint: () => 'patch' });
  for (const [t0, t1] of [[0.04, 0.34], [0.37, 0.66], [0.69, 0.96]]) s.draw(k, { t0, t1, n: 1, across: [-0.86, 0.86], proud: 0.16, paint: () => 'body' });
  k.rod([a[0], a[1], a[2] + w * 1.15], b.map((v, i) => mix(a[i], v, 0.7) + (i === 2 ? w * 0.4 : 0)), 0.3, { seg: 7, paint: 'metal' });
  for (const t of [0.355, 0.675]) s.draw(k, { t0: t - 0.02, t1: t + 0.02, n: 1, across: [-1, 1], proud: 0.26, paint: () => 'patch' });
}

// --- The places its functions need -----------------------------------------------------------------------------------

export const BAYS = [-18.4, -9.1, 9.1, 17.9], MOUTH = 8.1;
const inBay = (z, w = 2.01) => BAYS.some((b) => Math.abs(z - b) < w);
const wing = (s) => { const { pos, normal } = onScythe(13.5, 0, 0.35, s); return [`wing-${s > 0 ? 'r' : 'l'}`, pos, normal, 2.1, 0, 0.7]; };
const GUNS = [['fore-1', [0, 6.7, -20.6], [0, 1, 0], 2.1, 0, 1.0], ['fore-2', [0, 9.0, -11.6], [0, 1, 0], 2.3, 0, 1.0], ['aft', [0, 6.0, 36.4], [0, 1, 0], 1.5, Math.PI, 1.6], ['keel', KEEL.spot(where(under, 2), 0, 0.35), [0, -1, 0], 2.1, 0, 0.7], wing(1), wing(-1)];
export const batteries = GUNS.map(([name, pos, up, u, rest, foot]) => ({ name, at: pos, up, u, rest, foot }));
export const parts = [
  ...both([onScythe(-23, -0.1, 0.1), onScythe(28.5, 0, 0.1), onScythe(-6, -0.4, 0)].map(({ pos, normal }) => at('pdturret', pos, normal))),
  ...both([at('pdturret', [5.0, 3.9, -14.2], [0, 1, 0]), at('pdturret', [5.0, -3.9, -14.2], [0, -1, 0]), at('pdturret', [5.6, 3.9, 1.6], [0, 1, 0]), at('pdturret', [5.6, -3.9, 1.6], [0, -1, 0]), at('pdturret', [5.6, 3.9, 23.4], [0, 1, 0]), at('pdturret', [5.6, -3.9, 23.4], [0, -1, 0])]),
  ...BAYS.flatMap((z) => SIDES.map((s) => at('bay', [s * (MOUTH - 3.2), 0, z], [s, 0, 0]))),
  ...[-6.2, 0, 6.2].map((x) => at('engine', [x, 0, 45], [0, 0, 1])),
  ...both([-17, 5, 23].map((z) => { const { pos, normal } = onScythe(z, 0, 0.1); return at('emitter', pos, normal); })),
  at('firenode', [0, 5.6, -27.6], [0, 1, 0]), at('firenode', [0, -7.6, -1.4], [0, -1, 0]), at('firenode', [0, 5.1, 30.8], [0, 1, 0]),
];

// --- The bow ---------------------------------------------------------------------------------------------------------

/** An armoured prow: flat faces that close on an upright stem, its foot ahead of its head. Three courses of plate, each standing proud of the one ahead of it. */
const PROW = [[0, 1], [0.36, 0.97], [1, 0.3], [1, -0.26], [0.5, -0.94], [0, -1]];
const RAKE = ([x, y, z]) => [x, y, z + Math.max(0, (-24 - z) / 21) * 0.34 * (y + 6.6)];
function prow(k) {
  k.turned(RAKE, () => {
    k.hull([[-43.6, 0.7, 2.2, 4.4, 0, -0.6], [-26, 6.4, 4.8, 6.4, 0, -0.6], [-21, 5.6, 4.4, 6.2, 0, -0.5]], { section: PROW, paint: 'dark', ends: ['dark', 'dark'] });
    const courses = [[-44.6, -37.6, 0.75, 3.7, 2.6, 4.1, 4.8, 5.7], [-38.6, -31.4, 4.5, 7.2, 4.7, 5.3, 6.6, 7.5], [-32.4, -24.6, 7.9, 8.8, 5.8, 5.8, 8.2, 8.4]]
      .map(([z0, z1, w0, w1, t0, t1, b0, b1]) => k.hull([[z0, w0 - 0.35, t0 - 0.3, b0 - 0.35, 0, -0.6], [z0 + 0.5, w0 + 0.2, t0, b0, 0, -0.6], [z1, w1, t1, b1, 0, -0.6]], { section: PROW, paint: (z) => (z < z0 + 0.6 ? 'dark' : 'patch'), ends: ['dark', 'patch'] }));
    courses.forEach((h, i) => {
      const z0 = h.z0 + (i === 2 ? 2.3 : 0.7), z1 = h.z1 - 0.3;
      for (const [j, [s0, s1]] of [[0.06, 0.94], [1.05, 1.95], [2.06, 2.94], [3.05, 3.95], [4.05, 4.94]].entries()) slabs(k, h, [z0, z1], 2, [s0, s1], { rise: 0.3, lap: 0.08, gap: 0.2, salt: i * 7 + j, lugs: j === 2, dress: j === 2, paint: 'body' });
      if (i === 2) k.plate(h, [h.z0 + 0.7, h.z0 + 2.1], [-4.94, 4.94], { rise: 0.42, paint: 'accent' }); // the one band of blue on it, from deck to foot
    });
    // The stem: one forging from the deck to the foot.
    k.hull([[-45.5, 0.3, 2.4, 4.7, 0, -0.6], [-44.6, 0.95, 3.1, 5.3, 0, -0.6], [-42.6, 1.5, 3.8, 6.0, 0, -0.6]], { section: [[0, 1], [0.7, 1], [1, 0.9], [1, -0.9], [0.7, -1], [0, -1]], paint: 'patch', ends: ['patch', 'dark'] });
    for (const s of SIDES) { const p = courses[2].at(-28.4, s * 2.5, 0.42); k.box([0.5, 2.1, 2.6], p, { paint: 'dark', both: false, cut: 0.4 }); k.box([0.6, 1.3, 0.6], [p[0] + s * 0.14, p[1], p[2]], { paint: 'patch', both: false, cut: 0.15 }); } // the hawse
    windows(k, courses[0], -42, -38.6, 1.99, { on: 0.6, salt: 3, tall: 0.05 }); windows(k, courses[2], -31, -25.6, 1.99, { on: 0.5, salt: 6, tall: 0.05 });
    for (const s of SIDES) { rail(k, [[s * 1.9, 5.3, -31.2], [s * 1.9, 5.4, -25.2]], { every: 1.4 }); tinyGun(k, [s * 1.1, 4.95, -33.6], [0, 1, 0], -s * 0.6); }
  });
}

/**
 * A claw: a long wedge that carries the scythes' line forward. Its back curves over and down to the tip, its underside hollows up
 * behind it. Four courses of plate lap toward the tip, each leaning back at the foot, and close on a forged steel edge.
 */
const CLAW = [[0, 1], [0.2, 0.9], [1, 0.08], [0.98, -0.24], [0.36, -0.9], [0, -1]];
const LINE = [[-45, 0.5, 1.3, 1.2, 0, -3.9], [-41, 1.75, 2.8, 2.3, 0, -2.7], [-36, 3.6, 4.2, 3.7, 0, -1.7], [-30, 5.6, 5.3, 5.3, 0, -1.0], [-22.8, 7.6, 5.7, 6.6, 0, -0.8]]; // [z, half width, up, down, x, y]
const lineAt = (z) => { let i = 0; while (i < LINE.length - 2 && z > LINE[i + 1][0]) i++; const [a, b] = [LINE[i], LINE[i + 1]], t = (z - a[0]) / (b[0] - a[0]); return a.map((v, j) => mix(v, b[j], t)); };
const LEAN = ([x, y, z]) => [x, y, z + 0.42 * Math.max(0, Math.min(1, (z + 45) / 7, (-22.8 - z) / 7)) * (0.5 - y)];
function claw(k) {
  const grown = (z, d) => { const [, w, t, b, x, y] = lineAt(z); return [z, w + d, t + d * 0.8, b + d * 0.8, x, y]; };
  k.turned(LEAN, () => {
    k.hull(LINE.map(([z]) => grown(z, -0.5)), { section: CLAW, paint: 'dark', ends: ['dark', 'dark'] });
    const courses = [[-43.6, -39.6], [-40.4, -34.6], [-35.4, -28.8], [-29.6, -22.8]].map(([z0, z1], i) => {
      const d = 0.05 + 0.4 * i, mids = LINE.map((q) => q[0]).filter((z) => z > z0 + 1 && z < z1 - 0.3);
      return k.hull([[z0, ...grown(z0, d - 0.3).slice(1)], ...[z0 + 0.4, ...mids, z1].map((z) => grown(z, d))], { section: CLAW, cuts: [z0 + 0.8], paint: (z) => (z < z0 + 0.8 ? 'dark' : 'patch'), ends: ['dark', 'patch'] });
    });
    courses.forEach((h, i) => {
      const z0 = h.z0 + (i === 3 ? 2.2 : 0.85), z1 = h.z1 - 0.25;
      for (const [j, [s0, s1]] of [[0.05, 0.95], [1.04, 1.96], [2.05, 2.95], [3.04, 3.96], [4.05, 4.94]].entries()) slabs(k, h, [z0, z1], i ? 2 : 1, [s0, s1], { rise: 0.24, lap: 0.08, gap: 0.18, salt: 50 + i * 7 + j, lugs: false, dress: i > 0 && (j === 1 || j === 3) });
      if (i === 3) k.plate(h, [h.z0 + 0.8, h.z0 + 2.0], [-4.94, 4.94], { rise: 0.36, paint: 'accent' }); // its one band of blue
    });
    // The edge: a bare forging round the tip (matte: polished, it flares like a lamp), and a steel spine run back from it, over and under.
    k.hull([[-45.0, 0.16, 0.9, 0.9, 0, -4.1], [-44.4, 0.6, 1.6, 1.5, 0, -3.9], [-43.2, 1.12, 2.3, 1.95, 0, -3.35], [-41.8, 1.2, 2.5, 2.0, 0, -3.0]], { section: [[0, 1], [0.55, 0.92], [1, 0.3], [1, -0.4], [0.5, -0.94], [0, -1]], paint: 'patch', ends: ['patch', 'dark'] });
    courses.slice(0, 3).forEach((h, i) => { for (const q of [[0, 0.86 - i * 0.2], [4.3 + i * 0.2, 5]]) k.plate(h, [h.z0 + 0.3, h.z1 - 0.1], q, { rise: 0.5, both: true, paint: 'metal' }); });
    windows(k, courses[2], -34, -29.6, 1.99, { on: 0.5, salt: 3, tall: 0.05 }); windows(k, courses[3], -27, -23.4, 1.99, { on: 0.5, salt: 6, tall: 0.05 });
    for (const s of SIDES) { const at = courses[2].at(-31.6, s * 0.7, 0.2); tinyGun(k, at, [s * 0.2, 1, 0], -s * 0.6); }
  });
}
/** The ship's two noses, for the owner to choose one. */
export const NOSES = { prow, claw };

// --- The hull --------------------------------------------------------------------------------------------------------

const FLANK = [[0, 1], [0.6, 1], [1, 0.52], [1, -0.52], [0.6, -1], [0, -1]];
function* hull(k) {
  const H = k.hull([[-27, 5.0, 4.4, 6.4, 0, -0.5], [-18, 5.0, 3.9, 6.6, 0, -0.4], [-6, 5.4, 4.0, 7.0, 0, -0.3], [10, 5.8, 4.2, 7.4, 0, -0.3], [26, 6.0, 4.3, 6.6, 0, -0.2], [35, 6.6, 4.2, 5.2, 0, 0], [40, 6.2, 3.6, 4.4, 0, 0]], { section: 'fold', smooth: true, steps: 3, ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(s) > 4 ? 'dark' : 'patch') });
  slabs(k, H, [-10, 35], 9, [0.14, 0.94], { rise: 0.2, salt: 40, dress: false, lugs: false });
  slabs(k, H, [-26, 38], 11, [4.1, 4.94], { rise: 0.3, salt: 41, lap: 0.1, lugs: false }); slabs(k, H, [-26, 38], 9, [5.1, 5.9], { rise: 0.3, salt: 44, lugs: false, dress: false, paint: 'patch' });
  slabs(k, H, [27, 38], 2, [1.1, 2.9], { rise: 0.3, salt: 42, lugs: false }); slabs(k, H, [27, 38], 2, [3.1, 3.9], { rise: 0.3, salt: 43, lugs: false });
  pipes(k, H, -12, 26, [1.0], { r: 0.15 }); pipes(k, H, -20, 30, [5.02], { r: 0.2, every: 3.6 });
  yield;
  // The hangar gallery down each flank: bays, and between them a third of the deck open to its machinery.
  const keys = (d) => [[-26, 1.4, 2.4, 2.4, 5.0 - d, 0], [-22, 3.1 - d, 3.8 - d * 0.4, 3.8 - d * 0.4, 5.0, 0], [21.6, 3.1 - d, 3.8 - d * 0.4, 3.8 - d * 0.4, 5.0, 0], [29.5, 0.8, 1.6, 1.6, 5.6 - d, 0]];
  const cuts = [...BAYS.flatMap((z) => [z - 2, z + 2]), -5.8, 5.8], hole = (z, s) => s > 2 && s < 3 && (inBay(z) || Math.abs(z) < 5.8);
  const G = k.hull(keys(0), { section: FLANK, both: true, cuts, paint: (z, s) => (hole(z, s) ? null : Math.abs(s) > 4 ? 'patch' : 'body') }), I = k.hull(keys(0.9), { section: FLANK, both: true, cuts, paint: (z, s) => (s > 1 && s < 4 && Math.abs(z) < 5.8 ? 'soot' : null), ends: [null, null] });
  gallery(k, G, I, [-5.8, 5.8], [2, 3], { salt: 3, every: 1.45 });
  for (const s of SIDES) for (const [i, z] of BAYS.entries()) bay(k, s, { x: MOUTH, y: 0, z }, { salt: i, door: i === 0 || i === 3 ? 0.3 : null });
  const own = { twin: true, lugs: false };
  slabs(k, G, [-21.8, 21.4], 9, [1.08, 1.95], { ...own, rise: 0.3, salt: 60, lap: 0.06 }); slabs(k, G, [-21.8, 21.4], 9, [3.05, 3.92], { ...own, rise: 0.3, salt: 62 }); slabs(k, G, [-21.8, 21.4], 11, [0.24, 0.92], { ...own, rise: 0.14, salt: 61, dress: false });
  for (const [a, b] of [[-15.9, -11.6], [11.6, 15.4]]) { slabs(k, G, [a, b], 1, [2.06, 2.94], { ...own, rise: 0.26, salt: a, dress: false }); k.plate(G, [a + 0.5, b - 0.5], [2.45, 2.55], { rise: 0.34, both: true, paint: 'accent' }); }
  slabs(k, G, [21.9, 29], 2, [1.1, 3.9], { ...own, rise: 0.24, salt: 66 }); slabs(k, G, [-25.8, -22.1], 1, [1.1, 3.9], { ...own, rise: 0.24, salt: 67, dress: false });
  frames(k, G, [-6.3, 6.3], [1.0, 4.0], { wide: 0.7, rise: 0.55, paint: 'body' });
  trench(k, G, [-20, 20], 4.5, { salt: 12, twin: true, big: 0.5, lights: 0, every: 1.6 });
  // Its decks: a walk along the gallery's edge, tubs of small guns, lockers.
  for (const s of SIDES) {
    rail(k, [[s * 6.9, 3.95, -21], [s * 6.9, 3.95, -8]], { every: 1.45 }); rail(k, [[s * 6.9, 3.95, 5], [s * 6.9, 3.95, 20]], { every: 1.5 });
    for (const z of [-19.4, -9.6, 7.4, 17.2]) tinyGun(k, [s * 6.0, 4.1, z], [0, 1, 0], -s * 1.2);
    for (const z of [-10, 9]) tinyGun(k, [s * 5.4, -4.05, z], [0, -1, 0], s * 1.2);
  }
  clutter(k, (a, b) => [mix(3.4, 5.4, a), 3.95, mix(-6, 15, b)], 12, 71);
  return H;
}

/** The tower: four decks, each set back on the last, a bridge under a brim, masts and dishes. */
function tower(k) {
  const S = [[0, 1], [0.6, 1], [0.86, 0.8], [1, 0.1], [0.94, -1], [0, -1]], deck = (z0, z1, w, y, h) => k.hull([[z0, w * 0.3, h * 0.2, 0.7, 0, y], [z0 + 2.4, w * 0.92, h * 0.94, 0.7, 0, y], [mix(z0, z1, 0.6), w, h, 0.7, 0, y], [z1 - 1.4, w * 0.8, h * 0.9, 0.7, 0, y], [z1, w * 0.5, h * 0.4, 0.7, 0, y]], { section: S, smooth: true, steps: 2, ends: ['dark', 'dark'], paint: (z, s) => (Math.abs(s) < 1 ? 'patch' : 'dark') });
  const D = [[3.4, 28.4, 3.5, 4.0, 3.2], [6.6, 25.6, 2.9, 7.2, 3.0], [9.4, 22.4, 2.3, 10.2, 2.8], [11.2, 19.6, 1.7, 13.0, 2.2]].map((q) => deck(...q));
  D.forEach((d, i) => { const z0 = d.z0 + 1.0, z1 = d.z1 - 0.8, n = 5 - i; slabs(k, d, [z0, z1], n, [3.06, 3.94], { rise: 0.26, salt: 5 + i, lugs: false, dress: i < 2 }); slabs(k, d, [z0 + 0.6, z1 - 0.4], n, [1.1, 2.9], { rise: 0.2, salt: 9 + i, lugs: false, dress: false }); if (i) windows(k, d, z0 + 0.8, z1 - 0.8, 2.99, { on: 0.45, salt: 2 + i, tall: 0.05 }); });
  // The bridge: dark glass from wing to wing, brims over and under it.
  k.box([6.4, 0.4, 3.0], [0, 15.4, 13.4], { paint: 'body', both: false, nose: [0.62, 1], cut: 0.1 });
  k.box([5.6, 0.75, 2.5], [0, 15.95, 13.5], { paint: 'soot', both: false, nose: [0.62, 1], cut: 0.05 }); k.box([3.3, 0.18, 0.1], [0, 16.0, 12.2], { paint: 'vein', both: false, cut: 0 });
  k.box([6.8, 0.5, 3.6], [0, 16.55, 13.8], { paint: 'body', both: false, nose: [0.62, 0.5], cut: 0.14 }); k.box([4.6, 0.12, 0.5], [0, 16.84, 14.4], { paint: 'accent', both: false, cut: 0 });
  for (const s of SIDES) k.box([0.7, 1.0, 1.7], [s * 3.3, 15.0, 14.2], { paint: 'patch', both: false, cut: 0.14 });
  k.drum([0, 0], [[16.6, 1.0, 1.0, 'dark'], [17.5, 0.9, 0.9, 'body'], [17.6, 0.7, 0.7, 'dark'], [17.6, 0.02, 0.02, 'dark']], { stand: [0, 15.2], seg: 12, both: false });
  k.box([4.6, 0.4, 0.6], [0, 17.8, 15.1], { paint: 'body', both: false, nose: [1, 0.7], cut: 0.1 });
  lattice(k, [0, 15.0, 17.6], 7.4, { rake: 0.2, r: 0.18 });
  dish(k, [0, 12.9, 21.0], 1.1, { yaw: Math.PI, pitch: 0.5 }); dish(k, [1.5, 9.9, 24.0], 0.8, { yaw: Math.PI - 0.6, pitch: 0.4 });
  for (const s of SIDES) tinyGun(k, [s * 1.9, 10.4, 8.4], [0, 1, 0], -s * 0.6);
}

/** An engine whose mouth is `r` across its half at [x, 0, 45]: a nacelle in long petals over a dark drum, a blue ring round its mouth. */
function engine(k, x, r, long) {
  const z = 45, N = k.hull([[z - long, r * 0.3, r * 0.3, r * 0.3, x, 0], [z - long * 0.62, r * 1.08, r * 1.1, r * 1.1, x, 0], [z - r * 1.15, r * 1.22, r * 1.24, r * 1.24, x, 0], [z - r * 0.62, r * 1.08, r * 1.1, r * 1.1, x, 0]], { section: 'round', smooth: true, steps: 3, ends: ['body', 'dark'], paint: 'dark' });
  for (let i = 0; i < 8; i++) for (const e of [1, -1]) { const S = (a, b) => (e > 0 ? [i + a, i + b] : [-i - b, -i - a]); k.plate(N, [z - long * 0.9, z - long * 0.56], S(0.06, 0.94), { rise: 0.12, paint: 'body' }); k.plate(N, [z - long * 0.54, z - r * 1.4], S(0.06, 0.94), { rise: 0.24, lift: 0.36, paint: i % 3 === 1 ? 'patch' : 'body' }); k.plate(N, [z - r * 1.3, z - r * 1.0], S(0, 1), { rise: 0.3, paint: 'accent' }); k.plate(N, [z - r * 0.95, z - r * 0.7], S(0.1, 0.9), { rise: 0.16, paint: 'metal' }); }
  k.bell([x, 0, z], r, r, { both: false, still: true, seg: 22 });
}
/** What is between the engines: a bulkhead, its ribs and vents, feeds to each nacelle. */
function stern(k) {
  const B = k.hull([[36, 7.2, 3.4, 3.4, 0, 0], [40.6, 7.6, 3.4, 3.4, 0, 0], [41.8, 6.8, 2.7, 2.7, 0, 0]], { section: 'belt', ends: [null, 'dark'], paint: 'dark' });
  slabs(k, B, [36.4, 40.4], 1, [1.1, 5.9], { rise: 0.22, lugs: false, dress: false }); slabs(k, B, [36.4, 40.4], 1, [0.1, 0.9], { rise: 0.22, lugs: false, dress: false });
  k.box([1.4, 4.2, 1.2], [3.1, 0, 42], { paint: 'patch', cut: 0.2 }); for (let i = 0; i < 4; i++) brick(k, [1.0, 0.16, 0.3], [3.1, -1.3 + i * 0.86, 42.62], 'dark', true);
  for (const s of SIDES) for (const y of [-1, 1]) k.rod([s * 3.1, y * 1.7, 42.3], [s * 4.6, y * 0.9, 43.2], 0.24, { seg: 5, paint: 'metal' });
}

/** The whole ship with nose `nose`, a section at a time. */
export function* talon(k, nose) {
  yield* hull(k);
  NOSES[nose](k);
  yield;
  for (const s of SIDES) {
    scythe(k, SCYTHE[s], 15, { edge: -s, salt: 3 });
    sail(k, SCYTHE[s], where(over, 1), (z) => [s * (z > 30 ? 5.2 : 4.6), 3.0, z + 1], { salt: 5, wing: s * -0.55 });
    stay(k, [s * 4.6, 3.4, -9.6], SCYTHE[s].spot(where(over, -13), 0, -0.4), 3.6, 0.9);
    yield;
  }
  scythe(k, KEEL, 11, { edge: 0, salt: 9 });
  sail(k, KEEL, where(under, 5), (z) => [0, z > 24 ? -6 + 0.3 * (z - 24) : -6, z], { salt: 8, rows: 4 });
  stay(k, [0, -6.8, -7], KEEL.spot(where(under, -9), 0, -0.4), 3.4, 0.9);
  yield;
  tower(k);
  yield;
  // The deckhouse the two forward batteries stand on, the after one a deck above the first.
  const house = (keys) => k.hull(keys, { section: [[0, 1], [0.8, 1], [1, 0.72], [1, -1], [0, -1]], ends: ['patch', 'patch'], paint: 'dark' });
  const low = house([[-25.6, 2.2, 1.1, 1.1, 0, 4.3], [-23.4, 3.9, 1.3, 1.3, 0, 4.3], [-7, 4.2, 1.3, 1.3, 0, 4.3]]), high = house([[-16.0, 2.2, 1.1, 1.1, 0, 6.6], [-14.2, 3.4, 1.2, 1.2, 0, 6.6], [-5.6, 3.0, 1.2, 1.2, 0, 6.6]]);
  for (const [i, h] of [low, high].entries()) { slabs(k, h, [h.z0 + 0.4, h.z1 - 0.3], 5 - i, [2.08, 2.92], { rise: 0.24, salt: 20 + i, lugs: false }); slabs(k, h, [h.z0 + 0.4, h.z1 - 0.3], 4 - i, [0.1, 0.94], { rise: 0.12, salt: 24 + i, lugs: false, dress: false }); slabs(k, h, [h.z0 + 0.4, h.z1 - 0.3], 4 - i, [1.08, 1.92], { rise: 0.16, salt: 27 + i, lugs: false, dress: false, paint: 'patch' }); }
  for (const g of batteries) { mainBattery(k, 'compact', g); yield; }
  for (const p of parts) {
    if (p.kind === 'pdturret') pointGun(k, 'compact', p.pos, p.normal, 0.78, -Math.sign(p.pos[0]) * 0.5);
    if (p.kind === 'emitter') emitter(k, p.pos, p.normal);
    if (p.kind === 'firenode') fireNode(k, p.pos, p.normal);
  }
  yield;
  for (const x of [-6.2, 0, 6.2]) engine(k, x, 2.35, 17);
  stern(k);
}
