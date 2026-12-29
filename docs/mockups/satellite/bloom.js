// The Bloom's: it is grown, not built, and looks alive. Small, a bud with its eye half open; middling, a flower round that eye with spore pods on stalks; great, a crown of ribs
// and petals over a brood sac, its roots hanging down toward the ground. `beat` (0 to 1) swells its sacs and opens its petals.
import { TAU, polar, solid } from './parts.js';
import { beam, curve, hash, leaf } from '../../../src/gen/shipkit/growparts.js';
import { ngon } from '../../../src/gen/shipkit/groundparts.js';

const bulb = (k, rows, { n = 12, lumpy = 0.07, paint = 'flesh', at = [0, 0, 0], ends = [null, null], salt = 0 } = {}) => solid(k, rows.map(([y, r], i) => ngon(n, 1).map(([x, z], j) => { const q = r * (1 + lumpy * (hash(j + salt, i) - 0.5) * 2 + 0.05 * (j % 2)); return [x * q + at[0], y + at[1], z * q + at[2]]; })), { turned: true, paint, ends });
/** A tapering root or feeler through `pts`. */
const limb = (k, pts, a, b, paint = 'body') => beam(k, curve(pts, 4), [[a, a], [(a + b) * 0.55, (a + b) * 0.55], [b, b]], { n: 7, paint, ends: [paint, paint] });
/** The eye: a wet ball in a ring of lids, looking along +y. */
function eye(k, y, r) {
  bulb(k, [[y - r * 0.5, r * 1.02], [y, r * 1.0], [y + r * 0.42, r * 0.8], [y + r * 0.62, r * 0.5]], { paint: 'flesh', ends: [null, 'vein'], lumpy: 0.02, n: 16 });
  solid(k, [[y + r * 0.6, r * 0.52], [y + r * 0.72, r * 0.4], [y + r * 0.78, r * 0.2]].map(([h, q]) => ngon(16, q).map(([x, z]) => [x, h, z])), { paint: 'lamp', ends: [null, 'dark'] });
}
/** Glowing veins up a body: thin ridges, lit. */
const veins = (k, n, rows, w, off = 0) => { for (let i = 0; i < n; i++) { const a = ((i + off) / n) * TAU; beam(k, curve(rows.map(([y, r], j) => polar(a + 0.16 * Math.sin(j * 2 + i), r, y)), 3), [[w, w], [w * 1.2, w], [w * 0.5, w * 0.5]], { n: 5, paint: 'vein', ends: ['vein', 'vein'] }); } };
/** A pod on a stalk out at `a`: a spore sac in half a husk. */
function pod(k, a, r, y, s, lift = 0.6) {
  const tip = polar(a, r, y + lift * r * 0.4);
  limb(k, [polar(a, 0.5, y * 0.5), polar(a + 0.1, r * 0.55, y - 0.2 * r * lift), tip], 0.62 * s, 0.4 * s);
  bulb(k, [[-1.0 * s, 0.35 * s], [-0.6 * s, 0.95 * s], [0.1 * s, 1.15 * s], [0.8 * s, 0.8 * s], [1.2 * s, 0.3 * s]], { at: tip, paint: (b) => (b === 2 ? 'lamp' : b === 3 ? 'vein' : 'flesh'), ends: ['body', 'vein'], salt: a });
  for (let i = 0; i < 5; i++) { const q = (i / 5) * TAU; beam(k, curve([[0.4, -1.1], [1.25, -0.4], [1.42, 0.5], [0.95, 1.35]].map(([o, h]) => { const p = polar(q, o * s, h * s); return p.map((v, m) => v + tip[m]); }), 2), [[0.55 * s, 0.22 * s], [0.62 * s, 0.24 * s], [0.12 * s, 0.1 * s]], { paint: 'body' }); }
}
const petals = (k, n, rows, t, off = 0, o = {}) => { for (let i = 0; i < n; i++) leaf(k, ((i + off) / n) * TAU, rows.map(([r, y, w]) => [r * (0.94 + 0.12 * hash(i, 3)), y * (0.95 + 0.1 * hash(i, 5)), w]), t, { paint: (r2, c) => ((r2 + c + i) % 4 === 0 ? 'patch' : 'body'), inner: 'flesh', edge: 'accent', ...o }); };
export const bloom = [
  (k) => {
    bulb(k, [[-3.0, 0.4], [-2.2, 1.3], [-0.9, 2.0], [0.5, 2.05], [1.5, 1.6]], { ends: ['body', 'flesh'] });
    veins(k, 7, [[-2.6, 0.95], [-1.0, 2.05], [0.4, 2.15]], 0.2);
    petals(k, 5, [[1.5, -1.8, 0.35], [2.55, -0.5, 0.52], [2.75, 1.1, 0.42], [2.1, 2.7, 0.0]], 0.34);
    eye(k, 1.7, 1.25);
    for (let i = 0; i < 5; i++) { const a = ((i + 0.5) / 5) * TAU, l = 0.8 + 0.5 * hash(i, 1); limb(k, [polar(a, 0.9, -2.2), polar(a + 0.2, 1.9, -3.8 * l), polar(a - 0.1, 1.2, -5.6 * l), polar(a + 0.3, 2.0, -7.2 * l)], 0.5, 0.12); }
  },
  (k) => {
    bulb(k, [[-3.6, 0.6], [-2.6, 1.9], [-1.0, 2.8], [0.6, 2.7], [1.7, 2.1]], { ends: ['body', 'flesh'], n: 14 });
    veins(k, 9, [[-3.0, 1.45], [-1.0, 2.9], [0.6, 2.85]], 0.24);
    petals(k, 7, [[2.2, -0.8, 0.3], [4.2, -0.2, 0.42], [6.0, 1.0, 0.36], [6.9, 2.9, 0.0]], 0.4);
    petals(k, 6, [[2.0, 0.6, 0.3], [3.2, 1.5, 0.42], [3.7, 2.9, 0.3], [3.3, 4.3, 0.0]], 0.34, 0.5);
    eye(k, 2.2, 1.7);
    for (let i = 0; i < 4; i++) pod(k, ((i + 0.3) / 4) * TAU, 7.0, -1.6, 1.15, 0.2);
    for (let i = 0; i < 7; i++) { const a = ((i + 0.5) / 7) * TAU, l = 0.75 + 0.5 * hash(i, 2); limb(k, [polar(a, 1.4, -2.8), polar(a + 0.25, 3.0, -5.4 * l), polar(a - 0.1, 1.8, -8.2 * l), polar(a + 0.3, 3.2, -11 * l)], 0.72, 0.14); }
  },
  (k) => {
    bulb(k, [[-5.2, 0.9], [-4.0, 2.8], [-1.6, 4.3], [0.8, 4.2], [2.4, 3.2]], { ends: ['body', 'flesh'], n: 16 });
    bulb(k, [[-9.4, 0.7], [-8.6, 2.2], [-7.0, 3.0], [-5.4, 2.5], [-4.2, 1.6]], { paint: (b) => (b === 1 || b === 2 ? 'vein' : 'flesh'), ends: ['lamp', null], n: 14, salt: 4 }); // the brood sac
    for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; beam(k, curve([polar(a, 3.4, -3.6), polar(a, 3.9, -6.4), polar(a, 2.9, -9.0), polar(a, 1.2, -10.4)], 3), [[1.0, 0.5], [0.9, 0.45], [0.2, 0.2]], { paint: 'body' }); }
    veins(k, 11, [[-4.4, 2.35], [-1.6, 4.45], [0.8, 4.35]], 0.32);
    petals(k, 9, [[3.6, -1.6, 0.24], [7.2, -1.2, 0.36], [10.4, 0.4, 0.32], [12.6, 3.4, 0.0]], 0.55);
    petals(k, 7, [[3.2, 0.6, 0.3], [5.4, 1.6, 0.42], [6.6, 3.8, 0.32], [6.4, 6.4, 0.0]], 0.45, 0.5);
    eye(k, 3.2, 2.6);
    for (let i = 0; i < 6; i++) { const a = ((i + 0.25) / 6) * TAU; beam(k, curve([polar(a, 3.6, 0.6), polar(a, 6.8, 4.2), polar(a, 7.4, 8.4), polar(a, 4.6, 12.0)], 4), [[1.5, 0.8], [1.2, 0.7], [0.18, 0.18]], { paint: 'body', ends: ['accent', 'accent'] }); }
    for (let i = 0; i < 5; i++) pod(k, ((i + 0.6) / 5) * TAU, 11.4, -3.6, 1.7, 0.1);
    for (let i = 0; i < 9; i++) { const a = ((i + 0.5) / 9) * TAU, l = 0.75 + 0.5 * hash(i, 2); limb(k, [polar(a, 2.4, -4.4), polar(a + 0.25, 5.2, -8.6 * l), polar(a - 0.1, 3.4, -13 * l), polar(a + 0.35, 5.6, -18 * l)], 1.1, 0.16); }
  },
];
