// Rough dead satellites, six kinds, each inside the sim's sphere: drawn U to its radius and pulled inside it as it is put
// down. Its light is where `LIGHTS` says.
import { hash } from '../../../src/gen/shipkit/growparts.js';
import { block, faces, hatch, ngon, pipe, plate, run, solid, stack, stand } from '../../../src/gen/shipkit/groundparts.js';

export const U = 5;
const TAU = Math.PI * 2;
export const SAT_PAINTS = { body: 0xa9a79f, patch: 0x86888a, accent: 0xa07a34, dark: 0x2b2e33, metal: 0x8f9499, soot: 0x26221f, glass: 0x1d2c52, iron: 0x6e6a64 };
export const LIGHTS = { comsat: [0, 0.5, 0.1], relay: [0, 0.4, 0], telescope: [0, 0.34, 0.55], sentry: [0, 0.55, 0.3], station: [0, 0.52, 0], depot: [0, 0.84, 0] };
const inside = (p) => { const d = Math.hypot(...p), most = U * 0.985; return d <= most ? p : p.map((v) => v * (most / d)); };
const sat = (draw) => (k) => k.turned(inside, () => draw(k, (v) => v * U));
const ring = (n, r, y, x = 0, z = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * TAU; return [x + Math.sin(a) * r, y, z + Math.cos(a) * r]; });
/** A round thing standing up through `rows` of [y, radius] (in radii). */
const drum = (k, rows, { n = 12, x = 0, z = 0, ...o } = {}) => solid(k, rows.map(([y, r]) => ring(k.fine ? n : Math.max(6, n / 2), r * U, y * U, x * U, z * U)), { ends: ['dark', 'dark'], ...o });

/** Foil in crumpled facets round a box [w, h, l] at the middle, one corner torn to the frame. */
function foilBox(k, [w, h, l], salt, paint = 'accent') {
  const q = (a, b, c, d) => [a, b, c, d], [x, y, z] = [w / 2, h / 2, l / 2].map((v) => v * U), P = (a, b, c) => [a * x, b * y, c * z];
  block(k, [2 * x * 0.95, 2 * y * 0.95, 2 * z * 0.95], [0, -y * 0.95, 0], { paint: 'dark' });
  const sides = [q(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1)), q(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1)), q(P(1, -1, 1), P(1, -1, -1), P(1, 1, -1), P(1, 1, 1)), q(P(-1, -1, -1), P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1)), q(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1)), q(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1))];
  sides.forEach((s, f) => { const nu = k.fine ? 3 : 1; for (let u = 0; u < nu; u++) for (let v = 0; v < nu; v++) {
    const t = hash(salt + f * 3.1 + u, v * 7.7 + salt); if (t > 0.86 && k.fine) continue; // torn off
    plate(k, s, [u / nu + 0.01, (u + 1) / nu - 0.01], [v / nu + 0.01, (v + 1) / nu - 0.01], { rise: (0.02 + 0.03 * t) * U, slope: 0.06 * U, paint: t > 0.72 ? 'soot' : t > 0.62 ? 'body' : paint });
  } });
}
/** A wing of solar cells from its root at the origin out along +x, `long` by `wide`: `nx` by `ny` framed cells, those `out(i, j)` gone. */
function cells(k, long, wide, nx, ny, { out = () => false, salt = 1 } = {}) {
  const L = long * U, W = wide * U, t = 0.012 * U, bar = (a, b, r = 0.012) => pipe(k, a, b, r * U, { n: 4, paint: 'metal' });
  for (const s of [-1, 1]) bar([0, 0, (s * W) / 2], [L, 0, (s * W) / 2]);
  for (let i = 0; i <= nx; i++) bar([(i / nx) * L, 0, -W / 2], [(i / nx) * L, 0, W / 2], i % 2 ? 0.008 : 0.014);
  bar([-0.06 * U, 0, 0], [L, 0, 0], 0.016);
  const good = [], spent = [], back = [];
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    if (out(i, j)) continue;
    const g = 0.07, c = (u, v, y) => [((i + u) / nx) * L, y, ((j + v) / ny - 0.5) * W], q = [c(g, g, t), c(g, 1 - g, t), c(1 - g, 1 - g, t), c(1 - g, g, t)], h = hash(salt + i * 2.7, j * 5.3);
    (h > 0.82 ? spent : good).push(q); back.push([...q].reverse().map(([x, , z]) => [x, -t, z]));
  }
  faces(k, good, 'glass'); faces(k, spent, 'soot'); faces(k, back, 'patch');
}
/** A dish of `r` looking up from the origin, in `n` petals, those in `lost` gone, on ribs, its horn on three legs. */
function dish(k, r, { n = 12, lost = [], deep = 0.32, paint = 'body', horn = true } = {}) {
  const q = r * U, up = (x) => q * deep * x * x, xs = k.fine ? [0.12, 0.42, 0.72, 1] : [0.12, 0.6, 1], P = (a, x, d = 0) => [Math.sin(a) * x * q, up(x) + d, Math.cos(a) * x * q];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, b = ((i + 0.94) / n) * TAU;
    run(k, xs.map((x) => P(a, x, -0.035 * U)), 0.014 * U, { paint: 'metal', n: 4 });
    if (lost.includes(i)) continue;
    const inner = [], outer = [];
    for (let j = 0; j < xs.length - 1; j++) { const f = [P(a, xs[j]), P(b, xs[j]), P(b, xs[j + 1]), P(a, xs[j + 1])]; inner.push(f.toReversed()); outer.push(f.map(([x, y, z]) => [x, y - 0.02 * U, z])); }
    const worn = hash(i, r * 9) > 0.7; faces(k, inner.map((f) => f.toReversed()), worn ? 'patch' : paint); faces(k, outer.map((f) => f.toReversed()), 'patch');
  }
  if (!horn) return;
  for (let i = 0; i < 3; i++) if (i !== 1 || !lost.length) pipe(k, P((i / 3) * TAU, 0.7, 0), [0, q * 0.72, 0], 0.014 * U, { n: 4, paint: 'metal' });
  drumAt(k, q * 0.6, q * 0.12, q * 0.2);
}
const drumAt = (k, y, r, h) => stack(k, [[y, ngon(8, r)], [y + h * 0.7, ngon(8, r)], [y + h, ngon(8, r * 0.5)]], { paint: 'dark', ends: ['soot', 'metal'] });
const whip = (k, pts, r = 0.01) => run(k, pts.map((p) => p.map((v) => v * U)), r * U, { paint: 'metal', n: 4 });

export const KINDS = {
  /** 1. A comsat: a foil box between two great wings of cells, one snapped. */
  comsat: sat((k) => {
    foilBox(k, [0.42, 0.62, 0.42], 2);
    stand(k, [0.27 * U, 0.05 * U, 0], [0.25, 0, 0.04], () => cells(k, 0.68, 0.46, 6, 3, { out: (i, j) => (i === 4 && j === 2) || (i === 5 && j > 0) }));
    stand(k, [-0.27 * U, 0.05 * U, 0], [0.25, Math.PI, 0.06], () => cells(k, 0.34, 0.46, 3, 3, { out: (i, j) => i === 2 && j === 0, salt: 4 }));
    stand(k, [-0.63 * U, 0.02 * U, 0.02 * U], [0.7, Math.PI + 0.3, -0.95], () => cells(k, 0.34, 0.46, 3, 3, { out: (i, j) => i === 0 && j === 2, salt: 7 })); // hanging by its cable
    stand(k, [0, 0.02 * U, 0.24 * U], [1.35, 0, 0], () => dish(k, 0.25, { n: 8, lost: [2] }));
    stand(k, [0.06 * U, -0.3 * U, 0], [2.9, 0.4, 0], () => dish(k, 0.17, { n: 8, horn: false }));
    whip(k, [[0.1, 0.32, 0], [0.12, 0.8, 0.02]]); whip(k, [[-0.1, 0.32, 0.1], [-0.12, 0.55, 0.12], [-0.28, 0.7, 0.2]]);
  }),
  /** 2. A relay: a great dish of petals, three gone, on a lattice neck. */
  relay: sat((k) => {
    stand(k, [0, -0.02 * U, 0], [0.3, 0, 0], () => dish(k, 0.9, { n: 16, lost: [3, 4, 9], deep: 0.34 }));
    drum(k, [[-0.2, 0.1], [-0.14, 0.2], [-0.02, 0.18]], { n: 10, paint: 'dark' });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU, p = (y, b = a) => [Math.sin(b) * 0.13 * U, y * U, Math.cos(b) * 0.13 * U]; pipe(k, p(-0.62), p(-0.15), 0.018 * U, { n: 4, paint: 'metal' }); pipe(k, p(-0.62), p(-0.15, a + TAU / 4), 0.012 * U, { n: 4, paint: 'metal' }); }
    k.turned(([x, y, z]) => [x, y - 0.74 * U, z], () => foilBox(k, [0.36, 0.28, 0.36], 5));
    stand(k, [0.2 * U, -0.72 * U, 0], [0.5, 0, 0], () => cells(k, 0.42, 0.3, 4, 2, { out: (i, j) => i === 3 && j === 1 }));
    stand(k, [-0.2 * U, -0.72 * U, 0], [-0.4, Math.PI, 0], () => cells(k, 0.42, 0.3, 4, 2, { salt: 9 }));
  }),
  /** 3. A telescope: a long foil tube, its lid hanging open, its mirror cracked. */
  telescope: sat((k) => {
    stand(k, [0, 0, 0], [Math.PI / 2, 0, 0], () => {
      const r = 0.3;
      drum(k, [[-0.86, 0.2], [-0.8, r * 1.15], [-0.42, r * 1.15], [-0.38, r]], { n: 14, paint: (b, i) => (b === 1 ? (i % 4 ? 'patch' : 'dark') : 'body') });
      drum(k, [[-0.4, r], [-0.1, r], [0.2, r], [0.5, r], [0.78, r]], { n: 14, ends: [null, null], paint: (b, i) => { const t = hash(i * 3.1, b * 2.3); return t > 0.84 ? 'soot' : t > 0.7 ? 'body' : 'accent'; } });
      drum(k, [[0.78, r], [0.8, r * 0.92], [0.3, r * 0.92], [0.28, 0.02]], { n: 14, ends: [null, null], bore: [0, 1, 2], paint: (b) => (b === 2 ? 'glass' : b ? 'soot' : 'metal') });
      for (const y of [-0.12, 0.18, 0.48, 0.77]) drum(k, [[y - 0.015, r * 1.05], [y + 0.015, r * 1.05]], { n: 14, paint: 'metal' });
      drum(k, [[0.36, 0.07], [0.44, 0.07]], { n: 8, paint: 'dark' });
      stand(k, [0, 0.79 * U, -0.3 * U], [-1.9, 0, 0], () => k.turned(([x, y, z]) => [x, y, z + 0.3 * U], () => drum(k, [[-0.012, r], [0.012, r]], { n: 14, paint: 'metal', ends: ['patch', 'body'] })));
      for (const s of [-1, 1]) { pipe(k, [s * 0.28 * U, -0.1 * U, 0], [s * 0.4 * U, -0.1 * U, 0], 0.025 * U, { n: 5, paint: 'metal' }); stand(k, [s * 0.4 * U, -0.1 * U, 0], [s > 0 ? 0.3 : -0.7, s > 0 ? 0 : Math.PI, s > 0 ? 0 : 0.35], () => cells(k, 0.5, 0.62, 3, 4, { out: (i, j) => s < 0 && i === 2 && j > 1, salt: s })); }
    });
    whip(k, [[0, 0.3, 0.5], [0, 0.5, 0.62]]); whip(k, [[0.1, -0.3, 0.4], [0.2, -0.62, 0.5]]);
  }),
  /** 4. A sentry: a navy's gun satellite, its great gun bent, its armour holed. */
  sentry: sat((k) => {
    drum(k, [[-0.34, 0.26], [-0.26, 0.44], [0.16, 0.44], [0.26, 0.3]], { n: 8, paint: (b, i) => (i === 5 && b === 1 ? 'soot' : b === 1 ? ['body', 'patch', 'body', 'body', 'iron', 'soot', 'body', 'patch'][i] : 'dark') });
    for (let i = 0; i < 8; i++) { const a = ((i + 1) / 8) * TAU, p = (r, y) => [Math.sin(a) * r * U, y * U, Math.cos(a) * r * U]; pipe(k, p(0.45, -0.3), p(0.45, 0.2), 0.03 * U, { n: 4, paint: 'dark' }); }
    drum(k, [[0.24, 0.26], [0.34, 0.26], [0.42, 0.18]], { n: 10, paint: 'patch' });
    stand(k, [0, 0.36 * U, 0], [-0.1, 0.35, 0], () => {
      block(k, [0.36 * U, 0.24 * U, 0.44 * U], [0, 0, 0], { paint: 'body', top: [0.7, 0.8], cut: 0.1 });
      for (const s of [-1, 1]) {
        const x = s * 0.1;
        pipe(k, [x * U, 0.12 * U, -0.2 * U], [x * U, 0.11 * U, -0.6 * U], 0.05 * U, { n: 8, paint: 'metal' });
        pipe(k, [x * U, 0.11 * U, -0.58 * U], [(x + (s > 0 ? 0.16 : 0)) * U, (s > 0 ? -0.03 : 0.1) * U, -0.88 * U], 0.036 * U, { n: 8, paint: s > 0 ? 'soot' : 'dark' }); // one bent
        pipe(k, [x * U, 0.12 * U, -0.3 * U], [x * U, 0.12 * U, -0.42 * U], 0.075 * U, { n: 8, paint: 'dark', ends: [true, true] });
      }
      block(k, [0.3 * U, 0.05 * U, 0.05 * U], [0, 0.17 * U, -0.17 * U], { paint: 'accent' });
    });
    for (const s of [-1, 1]) { // its radiators, fanned on a yoke, one side torn short
      pipe(k, [s * 0.4 * U, -0.06 * U, 0], [s * 0.62 * U, -0.06 * U, 0], 0.05 * U, { n: 6, paint: 'dark' });
      for (let i = 0; i < (s > 0 ? 3 : 2); i++) stand(k, [s * 0.6 * U, -0.06 * U, 0], [(i - 1) * 0.75 + (s < 0 ? 0.5 : 0), s > 0 ? 0 : Math.PI, 0], () => {
        const long = s < 0 && i ? 0.2 : 0.42; solid(k, [[0.1, 0.05], [0.16, 0.24], [long, 0.24], [long + 0.02, 0.2]].map(([y, w]) => [[-0.018, -w], [0.018, -w], [0.018, w], [-0.018, w]].map(([x, z]) => [x * U, y * U, z * U])), { paint: (n, j) => (n === 1 ? 'patch' : 'accent'), ends: ['dark', s < 0 && i ? 'soot' : 'metal'] });
        for (const z of [-0.14, 0, 0.14]) block(k, [0.05 * U, (long - 0.2) * U, 0.02 * U], [0, 0.17 * U, z * U], { paint: 'dark' });
      });
    }
    drum(k, [[-0.82, 0.06], [-0.78, 0.2], [-0.42, 0.2], [-0.34, 0.12]], { n: 10, paint: (b, i) => (b === 1 && i % 2 ? 'dark' : 'iron') });
    whip(k, [[-0.12, 0.6, 0.1], [-0.16, 0.9, 0.16]]);
  }),
  /** 5. A little station: four rooms on a node, a truss of cells, a wheel broken through. */
  station: sat((k) => {
    const room = (r, l, holed) => { drum(k, [[0.1, r * 0.55], [0.14, r], [0.14 + l * 0.5, r], [0.14 + l, r], [0.18 + l, r * 0.6]], { n: 12, paint: (b, i) => (holed && b === 2 && i < 5 ? 'soot' : b === 0 || b === 3 ? 'patch' : i % 6 === 2 ? 'accent' : 'body'), ends: ['dark', holed ? 'soot' : 'dark'] }); for (const y of [0.16, 0.14 + l * 0.5, 0.12 + l]) drum(k, [[y - 0.012, r * 1.06], [y + 0.012, r * 1.06]], { n: 12, paint: 'metal' }); for (let i = 0; i < 3; i++) stand(k, [0, (0.2 + i * 0.09) * U, 0], [0, 0.5, 0], () => block(k, [0.05 * U, 0.05 * U, 0.02 * U], [0, 0, -r * 1.0 * U], { paint: 'glass' })); };
    drum(k, [[-0.14, 0.1], [-0.1, 0.16], [0.1, 0.16], [0.14, 0.1]], { n: 8, paint: 'patch' });
    stand(k, [0, 0, 0], [Math.PI / 2, 0, 0], () => room(0.15, 0.56)); stand(k, [0, 0, 0], [-Math.PI / 2, 0, 0], () => room(0.17, 0.5, true));
    stand(k, [0, 0, 0], [0, 0, 0], () => room(0.11, 0.24)); stand(k, [0, 0, 0], [Math.PI, 0, 0], () => room(0.13, 0.4));
    for (const s of [-1, 1]) { for (const y of [-0.03, 0.03]) pipe(k, [s * 0.14 * U, y * U, 0], [s * 0.9 * U, y * U, 0], 0.012 * U, { n: 4, paint: 'metal' }); for (const [y, r] of [[1, -0.15], [-1, 0.2]]) stand(k, [s * 0.68 * U, y * 0.05 * U, 0], [0.15 * y, 0, y * (Math.PI / 2) + (s < 0 && y > 0 ? 0.5 : 0)], () => cells(k, 0.52, 0.34, 4, 2, { out: (i, j) => s < 0 && y > 0 && i > 1 && j, salt: r + s })); }
    // the wheel: two thirds of it left
    const n = 18, w = (i, r, y) => { const a = (i / n) * TAU; return [Math.sin(a) * r * U, y * U, Math.cos(a) * r * U + 0.0 * U]; };
    stand(k, [0, 0, 0.3 * U], [Math.PI / 2, 0, 0], () => { for (let i = 0; i < 12; i++) solid(k, [i, i + 0.97].map((j) => [w(j, 0.47, -0.05), w(j, 0.47, 0.05), w(j, 0.36, 0.05), w(j, 0.36, -0.05)]), { paint: i === 0 || i === 11 ? 'soot' : i % 4 === 1 ? 'patch' : 'body', ends: ['soot', 'soot'] }); for (const i of [1, 5.5, 10]) pipe(k, w(i, 0.12, 0), w(i, 0.38, 0), 0.03 * U, { n: 6, paint: 'metal' }); });
  }),
  /** 6. A fuel depot: tanks in a cage, one burst open. */
  depot: sat((k) => {
    const r = 0.33, spots = [[0.36, 0.36], [-0.36, 0.36], [-0.36, -0.36], [0.36, -0.36]];
    spots.forEach(([x, z], t) => {
      const half = t === 1, rows = [[-0.6, 0.12], [-0.52, 0.24], [-0.36, r], [0, r], [0.34, r], [0.5, 0.24], [0.58, 0.12]].slice(0, half ? 4 : 7);
      drum(k, rows, { n: 12, x, z, paint: (b, i) => (b === 2 ? (t === 3 ? 'accent' : 'body') : b === 3 ? (half ? 'soot' : 'body') : i % 6 ? 'patch' : 'iron'), ends: ['dark', half ? 'soot' : 'dark'] });
      if (half) for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, h = 0.1 + 0.22 * hash(i, 3), o = r + 0.02 + 0.1 * hash(i, 7), P = (b, q, y) => [(x + Math.sin(b) * q) * U, y * U, (z + Math.cos(b) * q) * U], f = [P(a, r, 0), P(a + 0.62, r, 0), P(a + 0.4, o, h)]; faces(k, [f, f.toReversed()], i % 2 ? 'soot' : 'body'); } // its skin peeled back
      for (const y of [-0.3, half ? -0.08 : 0.28]) drum(k, [[y - 0.02, r * 1.04], [y + 0.02, r * 1.04]], { n: 12, x, z, paint: 'metal' });
    });
    drum(k, [[-0.8, 0.1], [-0.7, 0.14], [0.66, 0.14], [0.78, 0.09]], { n: 8, paint: (b) => (b === 1 ? 'dark' : 'metal') });
    for (const y of [-0.62, 0.62]) { const c = [[0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]]; c.forEach(([x, z], i) => { const [u, v] = c[(i + 1) % 4], s = 0.98; pipe(k, [x * s * U, y * U, z * s * U], [u * s * U, y * U, v * s * U], 0.022 * U, { n: 4, paint: 'iron' }); pipe(k, [x * s * U, y * U, z * s * U], [0, y * U, 0], 0.018 * U, { n: 4, paint: 'iron' }); if (y > 0 && i !== 1) pipe(k, [x * 1.02 * U, -0.62 * U, z * 1.02 * U], [x * 1.02 * U, y * U, z * 1.02 * U], 0.022 * U, { n: 4, paint: 'iron' }); }); }
    run(k, [[0, 0.7, 0.1], [0.36, 0.64, 0.36]].map((p) => p.map((v) => v * U)), 0.03 * U, { paint: 'accent' }); run(k, [[0.1, -0.68, -0.1], [0.36, -0.64, -0.36]].map((p) => p.map((v) => v * U)), 0.03 * U, { paint: 'accent' });
    hatch(k, [0, 0.78 * U, 0], 0.08 * U);
  }),
};
