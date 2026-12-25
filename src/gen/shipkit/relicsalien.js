// The alien world's landmarks, drawn into a kit as relics.js draws the desert's and the ocean's, but grown: each part is a hull
// drawn straight and bent onto its line, ribbed and lobed, in paints that render/relics.js gives no panels.
// gen/relicsalien.js says where each stands and what it is solid with: whatever is drawn here has its solid there.
import { bent, turned } from '../relickit.js';
import { BELL, BELLS, GONE, HORNS, LEAVES, MOUTH, RIBS, ROOT, ROUND, SEPTA, SHELL, SIDE, STALK, coil, crook, hornOf, isGone, outward, ribAt, stalkAt, stemAt, tubeAt } from '../relicsalien.js';

const TAU = Math.PI * 2;
const each = (n, f) => { for (let i = 0; i < n; i++) f(i); };
const mirrored = (map) => ([x, y, z]) => map([-x, y, z]); // the same shape seen from inside
/** A drum about Z in the way of what is drawn: `rows` [along, how far out, paint]. */
const ringed = (k, rows, seg) => k.drum([0, 0], rows.map(([z, r, paint]) => [z, r, r, paint]), { both: false, seg });

export const ALIEN_SHAPES = {
  /** The shell: a coiled tube in sharp ribs, banded, horned along its shoulders, its lip rolled out; along the top its wall is gone and its chambers stand open. */
  shell(k) {
    const keys = [], at = (s, amp) => { const r = tubeAt(s) * amp; return [s, r, r, r, 0, 0]; };
    for (let i = RIBS; i > 0; i--) { const [a, b] = [ribAt(i), ribAt(i - 1)], d = b - a; keys.push(at(a, 1.07), at(a + 0.14 * d, 0.965), at(a + 0.7 * d, 0.955)); }
    keys.push(at(ribAt(0), 1.07), at(MOUTH - 0.5, 1.0));
    const gapOf = (z) => { let i = RIBS; while (i > 0 && ribAt(i - 1) < z) i--; return i; }, bands = new Map();
    /** Its colours: pale on the front of each rib, dark bands down its flanks that break off as they near its belly. */
    const paint = (z, station) => {
      if (!bands.has(z)) { const i = gapOf(z), a = i < RIBS ? ribAt(i) : keys[0][0], b = i ? ribAt(i - 1) : MOUTH; bands.set(z, [i, (z - a) / (b - a)]); }
      const [i, t] = bands.get(z), s = Math.abs(station);
      if (isGone(i, station) || (s > 8 && i > 16)) return null; // gone, or lying on the turn within
      if (t < 0.14 || t > 0.85) return 'patch';
      return i % 5 < 2 && s < 4 + ((i * 7) % 4) ? 'accent' : 'body';
    };
    const tube = (map, list, name) => k.turned(map, () => k.hull(list, { section: ROUND, paint: name, ends: [null, null] }));
    tube(coil, keys, paint);
    // Inside it where the wall is gone.
    const [from, to] = [ribAt(GONE[1] + 1), ribAt(GONE[0] - 2)], open = keys.filter(([z]) => z >= from && z <= to);
    tube(mirrored(coil), open, (z, station) => paint(z, -station) && 'flesh');
    k.turned(coil, () => {
      const h = { at: (z, s, k_ = 1) => { const r = tubeAt(z) * k_, i = Math.min(SIDE - 1, Math.floor(Math.abs(s))), f = Math.abs(s) - i; return [Math.sign(s) * r * (ROUND[i][0] + (ROUND[i + 1][0] - ROUND[i][0]) * f), r * (ROUND[i][1] + (ROUND[i + 1][1] - ROUND[i][1]) * f), z]; } };
      for (let i = GONE[0]; i <= GONE[1]; i++) { const s = ribAt(i); for (let q = -8; q < 8; q++) k.rod(h.at(s, q || 0.001, 0.98), h.at(s, q + 1, 0.98), tubeAt(s) * 0.1, { seg: 6, paint: 'patch' }); }
      for (const i of SEPTA) { const s = ribAt(i) - 0.12, r = tubeAt(s); ringed(k, [[s + 0.1 * r, 0.001, 'flesh'], [s - 0.04 * r, 0.5 * r, 'flesh'], [s - 0.02 * r, 0.93 * r, 'bar'], [s + 0.05 * r, 0.93 * r, 'flesh'], [s + 0.05 * r, 0.5 * r, 'flesh'], [s + 0.18 * r, 0.001, 'flesh']], 22); }
      for (const i of HORNS) for (const side of [-1, 1]) {
        const [a, b, c] = hornOf(i, side), r = tubeAt(ribAt(i));
        k.rod(a, b, r * 0.17, { r1: r * 0.09, seg: 7, paint: 'patch' });
        k.rod(b, c, r * 0.09, { r1: 0.04, seg: 7, paint: 'bar' });
      }
      // Its mouth: the lip rolled out in two folds, the hollow behind it, and the last wall, dished, with the hole its owner drew back through.
      const r = tubeAt(MOUTH), m = MOUTH, d = SHELL.deep;
      ringed(k, [
        [m - 1.5, 0.98 * r, 'body'], [m - 1.1, 1.1 * r, 'patch'], [m - 0.85, 1.05 * r, 'body'], [m - 0.3, 1.15 * r, 'patch'], [m, 1.21 * r, 'bar'], [m + 0.12, 1.15 * r, 'bar'], [m - 0.1, 1.04 * r, 'flesh'],
        [m - 1.2, 0.95 * r, 'flesh'], [m - d * 0.6, 0.9 * r, 'flesh'], [m - d, 0.84 * r, 'soot'], [m - d - 0.5, 0.6 * r, 'soot'], [m - d - 0.7, 0.2 * r, 'soot'], [m - d - 0.9, 0.001, 'soot'],
      ], 32);
      each(16, (i) => { const a = ((i + 0.5) / 16) * TAU, p = (q, z) => [Math.cos(a) * r * q, Math.sin(a) * r * q, z]; k.rod(p(1.0, m - 0.4), p(0.87, m - d * 0.9), 0.14, { r1: 0.05, seg: 4, paint: 'bar' }); }); // folds down into it
    });
  },

  /** The stalk: ridged, sheathed at each joint, curled in at its tip; its bells hang under the crook, six great ribs and six points to each. */
  stalk(k) {
    const { from, to, ridges, nodes } = STALK, star = Array.from({ length: ridges + 1 }, (_, i) => { const a = (i / ridges) * Math.PI, q = i % 2 ? 0.8 : 1.04; return [Math.sin(a) * q, Math.cos(a) * q]; });
    const keys = Array.from({ length: 56 }, (_, i) => { const t = i / 55, s = from + (to - from) * (1.5 * t - 0.5 * t * t), r = stalkAt(s); return [s, r, r, r]; });
    k.turned(crook, () => {
      k.hull(keys, { section: star, paint: (z, s) => (Math.floor(Math.abs(s)) % 2 ? 'body' : 'patch') });
      for (const s of nodes) { // a sheath of pointed scales round each joint
        const r = stalkAt(s), long = r * 1.5;
        k.turned(([x, y, z]) => { const a = Math.atan2(y, x), q = Math.hypot(x, y) / r, tip = Math.max(0, q - 1.1) * 3; return [x, y, z + tip * long * 0.4 * (0.5 + 0.5 * Math.cos(a * 6)) * (z > s ? 1 : 0)]; },
          () => ringed(k, [[s - long, 0.98 * r, 'dark'], [s - long * 0.4, 1.2 * r, 'dark'], [s + 0.2 * r, 1.42 * r, 'accent'], [s + 0.24 * r, 1.36 * r, 'dark'], [s - 0.1 * r, 0.9 * r, 'dark']], 24));
      }
    });
    for (const bell of BELLS) {
      const { top, wide: R, turn } = bell, seg = R > 2.5 ? 36 : 24;
      each(6, (i) => k.rod(stemAt(bell, i / 6), stemAt(bell, (i + 1) / 6), 0.34 - i * 0.02, { r1: 0.32 - i * 0.02, seg: 7, paint: 'body' }));
      // Drawn upright: along Z its height, then stood up, lobed, its points turned out.
      const lobed = ([x, y, z]) => {
        const a = Math.atan2(y, x), q = Math.cos(a * BELL.lobes), low = Math.max(0, (-1.2 * R - z) / (0.8 * R)), f = 1 + q * (0.05 + 0.07 * low), p = [x * f, z - 0.2 * R * q * low * low, -y * f];
        return turned(turn, p).map((v, i) => v + top[i]);
      };
      k.turned(lobed, () => {
        const out = BELL.out.map(([y, r]) => [y * R, r * R]), t = BELL.thick * R;
        ringed(k, [
          [-0.5 * R, 0.001, 'vein'], [-0.52 * R, 0.4 * R, 'vein'], [-0.66 * R, 0.56 * R, 'flesh'], ...out.slice(1, 4).reverse().map(([y, r]) => [y, r - t, 'flesh']),
          [out[0][0] + 0.02 * R, out[0][1] - 0.02 * R, 'bar'],
          ...out.map(([y, r], i) => [y, r, ['bar', 'patch', 'accent', 'accent', 'accent', 'accent', 'dark', 'dark'][i]]), [0.02 * R, 0.001, 'dark'],
        ], seg);
        // The ribs down its outside, over each lobe.
        each(BELL.lobes, (j) => { const a = (j / BELL.lobes) * TAU; for (let i = 1; i < 7; i++) { const [p, q] = [out[i - 1], out[i]].map(([y, r]) => [Math.cos(a) * r, Math.sin(a) * r, y]); k.rod(p, q, 0.035 * R + 0.03, { seg: 4, paint: 'patch' }); } });
        each(3, (j) => { const a = -(j / 3) * TAU - 0.4, p = (r, y) => [Math.cos(a) * r * R, Math.sin(a) * r * R, y * R]; k.rod(p(0.1, -0.5), p(0.24, -2.1), 0.05 * R, { seg: 5, paint: 'patch' }); k.rod(p(0.24, -2.04), p(0.26, -2.34), 0.1 * R, { r1: 0.05 * R, seg: 7, paint: 'bar' }); });
      });
    }
    /** What grows from the foot: `rows` [out, height, half width, over, under] along a line of its own in the plane it grows in. */
    const grown = (yaw, rows, section, paint) => {
      const pts = rows.map(([o, y]) => [o, y]), long = [0];
      for (let i = 1; i < pts.length; i++) long.push(long[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
      const line = bent((s) => {
        let i = 0;
        while (i < pts.length - 2 && long[i + 1] < s) i++;
        const [a, b] = [pts[i], pts[i + 1]], d = long[i + 1] - long[i], t = (s - long[i]) / d, way = (j) => { const [p, q] = [pts[Math.max(0, j - 1)], pts[Math.min(pts.length - 1, j + 1)]], l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
        const [u, v] = [way(i), way(i + 1)], dir = [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t], l = Math.hypot(...dir);
        return [a[1] + (b[1] - a[1]) * t, a[0] + (b[0] - a[0]) * t, dir[1] / l, dir[0] / l]; // out is its Z
      });
      k.turned((p) => { const [x, y, o] = line(p); return outward(yaw, [o, y, -x]); }, () => k.hull(rows.map(([, , w, t, b], i) => [long[i], w, t, b]), { section, paint, smooth: true, steps: 3 }));
    };
    for (const yaw of STALK.roots) grown(yaw, ROOT.map(([o, y, r]) => [o, y, r, r * 1.15, r]), [[0, 1], [0.3, 0.62], [0.72, 0.4], [1, -0.1], [0.7, -0.75], [0, -1]], (z, s) => (Math.abs(s) < 1 ? 'patch' : 'body'));
    for (const { yaw, size, rib } of LEAVES) grown(yaw, rib.map((r) => { const [o, y, w] = r.map((v) => v * size); return [o, y, w, w * 0.42 + 0.05, 0.18 * w + 0.02]; }), [[0, 0.3], [0.1, 0.05], [0.55, 0.42], [1, 1], [0.97, 0.86], [0.55, 0.12], [0.12, -0.5], [0, -1]], (z, s) => (Math.abs(s) < 1 || Math.abs(s) > 6 ? 'patch' : Math.abs(s) < 3 ? 'accent' : 'dark'));
  },
};
