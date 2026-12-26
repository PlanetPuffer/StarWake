// Shape A, the split bow: a long hull with a dock right through it. Two tall armoured doors make its prow; they swing
// wide to take a wreck in, shut on it, and it leaves awake by the gate between the engines.
import { AHEAD, block, brick, faces, hash, horn, house, lames, lerp, ship, solid, spitter, winch } from './kin.js';

const UNIT = 16.5, HINGE = [2.75, -4.5];
const WINCHES = [[[1.75, 3.0, -5.1], [0.15, 0.4, -0.9]], [[-1.75, 3.0, -5.1], [-0.15, 0.4, -0.9]], [[1.8, -2.5, -4.9], [0.15, -0.4, -0.9]], [[-1.8, -2.5, -4.9], [-0.15, -0.4, -0.9]]];
const SPITS = [[[0, 3.3, 0.9], [0, 1, 0]], [[0, -2.75, 1.0], [0, -1, 0]]];

/** How wide and how tall the hull is along it: high shoulders at the bow, lean amidships, broad at the engines. */
const RUN = [[-5.2, 0.92, 1.0], [-3.6, 1, 1.0], [1.5, 0.98, 0.86], [6, 1.06, 0.84], [9.6, 0.92, 0.62]];
function size(z) { let i = 0; while (i < RUN.length - 2 && z > RUN[i + 1][0]) i++; const [a, b] = [RUN[i], RUN[i + 1]], t = Math.max(0, Math.min(1, (z - a[0]) / (b[0] - a[0]))); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
const both = (half) => [...half, ...half.slice(0, -1).reverse().map(([x, y]) => [-x, y])];
/** An arch at z: the outside over from the right, then the inside back. */
const arch = (outer, inner) => (z) => { const [w, h] = size(z); return [...both(outer).map(([x, y]) => [x * w, y * h, z]), ...both(inner).reverse().map(([x, y]) => [x, y, z])]; };
const ROOF = arch([[2.95, 0.95], [3.2, 1.3], [2.35, 2.5], [0, 3.35]], [[1.75, 0.95], [1.75, 1.3], [1.6, 1.75], [0, 1.85]]);
const KEEL = arch([[2.95, -0.85], [3.2, -1.2], [2.1, -2.35], [0, -2.95]], [[1.75, -0.85], [1.75, -1.1], [1.6, -1.55], [0, -1.6]]);
const shows = (j) => j < 6;
const BAYS = [-2.35, 0.05, 2.45, 4.85];

/** The right bow door's outer skin at height share v (0 its foot, 1 its head): from the hinge round to the stem. */
function door(k, s) {
  const HEAD = [[-3.7, 1.35, -6.9], [-2.5, 2.3, -9.0], [-0.75, 2.95, -11.3], [1.0, 2.95, -11.7], [2.8, 2.3, -9.7], [4.0, 1.35, -7.3]]; // [y, half width at the hinge, how far ahead the stem is]
  const skin = HEAD.map(([y, w, stem]) => [[w, y, HINGE[1] - 0.05], [w * 0.98, y, lerp(HINGE[1], stem, 0.36)], [w * 0.62, y, lerp(HINGE[1], stem, 0.7)], [0.17, y, stem]].map(([x, a, z]) => [s * x, a, z]));
  const inner = HEAD.map(([y, w, stem], i) => [[w - 0.45, 0, HINGE[1] - 0.05], [w * 0.98 - 0.5, 0, lerp(HINGE[1], stem, 0.34)], [w * 0.62 - 0.45, 0, lerp(HINGE[1], stem, 0.64)], [0.17, 0, stem + 0.55]].map(([x, , z]) => [s * Math.max(0.17, x), y * (i === 0 || i === 5 ? 0.97 : 1), z]));
  solid(k, HEAD.map((_, i) => [...skin[i], ...inner[i].toReversed()]), {
    ends: ['patch', 'body'], paint: (i, j) => (j < 3 ? 'patch' : j === 3 ? 'metal' : 'dark'),
    armour: (i, j) => (j < 3 ? { layer: true, cut: i % 4 ? 2 : 1, skew: 0.3 * (hash(i, j) - 0.5), gap: 0.035, rise: 0.12 + 0.06 * ((i * 2 + j) % 3 === 0), paint: 'body' } : j > 3 && j < 7 && i > 0 && i < 4 ? { rise: 0.06, paint: 'accent' } : null),
  });
  // The stem's ivory cutwater, and red light down the inside where the wreck goes by.
  for (let i = 0; i < 5; i++) {
    const [a, b] = [skin[i][3], skin[i + 1][3]], o = (p, x, z) => [p[0] + s * x, p[1], p[2] + z];
    block(k, [o(a, -0.02, -0.16), o(a, 0.3, 0.12), o(a, 0.2, 0.4), o(a, -0.02, 0.4)], [o(b, -0.02, -0.16), o(b, 0.3, 0.12), o(b, 0.2, 0.4), o(b, -0.02, 0.4)], 'metal');
  }
  // The split itself, lit from within.
  for (let i = 0; i < 5; i++) { const o = (p, x, z) => [s * x, p[1], p[2] + z], [a, b] = [skin[i][3], skin[i + 1][3]]; block(k, [o(a, 0.06, 0.3), o(a, 0.2, 0.3), o(a, 0.2, 0.42), o(a, 0.06, 0.42)], [o(b, 0.06, 0.3), o(b, 0.2, 0.3), o(b, 0.2, 0.42), o(b, 0.06, 0.42)], 'vein'); }
  for (const f of [0.3, 0.55]) for (let i = 1; i < 4; i++) {
    const p = (r, x) => { const q = inner[r], a = q[1], b = q[2]; return a.map((v, c) => lerp(v, b[c], f) - (c === 0 ? s * x : 0)); };
    const [a, b] = [p(i, 0.02), p(i + 1, 0.02)], [c, d] = [p(i, 0.1), p(i + 1, 0.1)];
    block(k, [a, c, [c[0], c[1], c[2] + 0.14], [a[0], a[1], a[2] + 0.14]], [b, d, [d[0], d[1], d[2] + 0.14], [b[0], b[1], b[2] + 0.14]], 'vein');
  }
}
/** Half of the stern gate, shut across the dock's end. */
function gate(k, s) {
  solid(k, [[-1.5, 1.3], [-0.6, 1.72], [0.9, 1.72], [1.8, 1.3]].map(([y, w]) => [[0.03, 9.82], [w, 9.5], [w, 9.2], [0.03, 9.4]].map(([x, z]) => [s * x, y, z])), {
    ends: ['patch', 'patch'], paint: () => 'patch', armour: (i, j) => (j === 0 ? { rise: 0.08, cut: 1 } : null),
  });
}

function* draw(k, rig) {
  lames(k, ROOF, [-5.1, -3.0, -0.6, 1.9, 4.4, 7.0, 9.4], { out: shows, under: (j) => j === 0 || j === 5, salt: 3, about: (z) => [0, 1.4, z] });
  yield;
  lames(k, KEEL, [-5.0, -2.6, 0.2, 3.0, 5.8, 8.2, 9.3], { out: shows, under: (j) => j === 0 || j === 5, salt: 8, about: (z) => [0, -1.2, z] });
  yield;
  for (const s of [1, -1]) {
    // The flank: leaning bulkheads between four great bays, and the engine rooms' solid wall behind them.
    for (const z of [-4.35, -1.15, 1.25, 3.65, 6.05]) {
      const at = (y, x) => [[s * 1.7, y, z + y * -0.35 - 0.34], [s * x, y, z + y * -0.35 - 0.26], [s * x, y, z + y * -0.35 + 0.26], [s * 1.7, y, z + y * -0.35 + 0.34]];
      block(k, at(-1.1, 3.05), at(1.2, 3.05), 'patch', 'body');
    }
    block(k, [[s * 1.7, -1.1, 6.3], [s * 3.1, -1.1, 6.3], [s * 3.1, -1.1, 9.3], [s * 1.7, -1.1, 9.3]], [[s * 1.7, 1.2, 6.3], [s * 3.1, 1.2, 6.3], [s * 3.1, 1.2, 9.3], [s * 1.7, 1.2, 9.3]], 'patch', 'body');
    // In each bay, a sill of red light above and below, and the rail the wreck rides on.
    for (const z of BAYS) for (const y of [-0.8, 0.9]) brick(k, [s * 2.2, s * 2.5], [y - 0.06, y + 0.06], [z - 0.85, z + 0.85], 'vein');
    for (const y of [-1.2, 1.35]) brick(k, [s * 1.45, s * 1.72], [y - 0.12, y + 0.12], [-5, 9.2], 'accent');
    // A broad belt down each flank under the bays, thickest forward: its side is a warship's.
    solid(k, [[-4.9, 0.3], [-3.2, 0.62], [4.6, 0.55], [8.6, 0.3]].map(([z, t]) => [[2.9, -0.75], [3.1 + t, -1.0], [3.0 + t * 0.7, -1.75], [2.5, -1.9]].map(([x, y]) => [s * x, y, z])), { paint: () => 'patch', ends: ['patch', 'patch'], armour: (i, j) => (j < 3 ? { cut: i === 1 ? 4 : 1, gap: 0.04, paint: j === 2 ? 'accent' : 'body' } : null) });
  }
  // Red light down the dock's roof and floor.
  for (let z = -4.4; z < 8.8; z += 1.1) for (const [y, d] of [[1.8, -1], [-1.56, 1]]) brick(k, [-0.8, 0.8], [y, y + d * 0.09], [z, z + 0.16], 'vein');
  yield;
  // The bow's jambs, that the doors hang on.
  for (const s of [1, -1]) solid(k, [[-2.95, 1.75], [-1.2, 2.6], [1.2, 2.85], [2.95, 2.25]].map(([y, w]) => [[w - 0.75, -5.35], [w + 0.15, -5.0], [w + 0.2, -4.2], [w - 0.8, -4.2]].map(([x, z]) => [s * Math.max(0.6, x), y, z])), { paint: () => 'patch', ends: ['patch', 'patch'], armour: (i, j) => (j < 2 ? { paint: 'metal', rise: 0.06 } : null) });
  block(k, [[-1.9, 2.1, -5.3], [1.9, 2.1, -5.3], [1.2, 3.35, -5.0], [-1.2, 3.35, -5.0]], [[-1.9, 2.1, -3.4], [1.9, 2.1, -3.4], [1.2, 3.1, -3.0], [-1.2, 3.1, -3.0]], 'patch', 'body');
  // Four barbs swept back off the jambs, over the roof and under the keel: the bow is an arrowhead, wider than its shaft.
  for (const s of [1, -1]) for (const u of [1, -1]) {
    const ring = (z, x, lo, hi, w) => [[x - w, lo], [x + w, lo], [x + w * 0.3, hi], [x - w * 0.3, hi]].map(([a, b]) => [s * a, u * b, z]);
    solid(k, [ring(-5.5, 1.35, 2.2, 3.1, 0.3), ring(-4.3, 1.75, 2.1, 4.3, 0.42), ring(-2.6, 2.1, 2.0, 4.75, 0.3), ring(-1.3, 2.25, 4.3, 5.0, 0.06)], { paint: (i, j) => (j === 2 ? 'metal' : 'patch'), ends: ['metal', 'metal'], armour: (i, j) => (j % 2 && i < 2 ? { paint: 'body', gap: 0.05 } : null) });
  }
  for (const s of [1, -1]) rig.act('mouth', { how: 'turn', hinge: [s * HINGE[0], 0, HINGE[1]], axis: [0, 1, 0], turn: s * -1.02 }, () => door(k, s));
  for (const s of [1, -1]) rig.act('gate', { how: 'turn', hinge: [s * 1.72, 0, 9.4], axis: [0, 1, 0], turn: s * 1.75 }, () => gate(k, s));
  yield;
  // Engines round the gate, two a side, in armoured trunks.
  for (const s of [1, -1]) for (const [x, y] of [[2.75, 1.35], [2.75, -1.35]]) {
    solid(k, [[4.6, 0.4], [6.4, 1.0], [8.6, 1.02], [9.2, 0.85]].map(([z, r]) => Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * Math.PI * 2; return [s * x + Math.cos(a) * r * 1.02, y + Math.sin(a) * r * 1.02, z]; })), { paint: () => 'patch', armour: (i, j) => ({ cut: i === 1 ? 2 : 1, gap: 0.04, paint: 'body' }) });
    horn(k, [s * x, y, 10.3], 0.78);
  }
  house(k, [0, 2.72, 6.2], 1.1);
  // A ridge of plates along the roof, from the brow to the bridge.
  for (const [z0, z1, h] of [[-3.1, -1.3, 0.55], [-1.4, 0.1, 0.42], [1.8, 3.9, 0.5]]) { const y = size(z0)[1] * 3.35 - 0.15; block(k, [[-0.5, y, z0], [0.5, y, z0], [0.12, y + 0.15, z0], [-0.12, y + 0.15, z0]], [[-0.55, y - 0.15, z1], [0.55, y - 0.15, z1], [0.25, y + h, z1 - 0.2], [-0.25, y + h, z1 - 0.2]], 'patch', 'body'); }
  yield;
  WINCHES.forEach(([at, n], i) => winch(k, rig, `winch-${i + 1}`, at, n, 0.62));
  SPITS.forEach(([at, n], i) => spitter(k, rig, `spit-${i + 1}`, at, n, 0.62));
}

export const A = ship({ id: 'split-bow', name: 'split bow', unit: UNIT, length: 22.2, size: 0.6, winches: WINCHES, spits: SPITS, cuts: [-2.6, 4.4], draw,
  more: { mouth: { at: [0, 0.4, -7], n: AHEAD }, gate: { at: [0, 0, 9.4], n: [0, 0, 1] }, flank: { at: [2.6, 1.9, 2.2], n: [0.8, 0.6, 0], r: 24 } } });
