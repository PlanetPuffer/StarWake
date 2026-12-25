// The alien world's landmarks, drawn into a kit as relics.js draws the desert's and the ocean's. What grew of them (the shell,
// the stalk, and what has taken the old ship) is a hull drawn straight and bent onto its line, or lumps and vines, in paints that
// render/relics.js gives no panels.
// gen/relicsalien.js says where each stands and what it is solid with: whatever is drawn here has its solid there.
import { bent } from '../relickit.js';
import * as THREE from 'three';
import { BELL, BELLS, BLISTERS, GONE, HORNS, LEAVES, MOUND, MOUTH, OLD, RIBS, ROOT, ROOTS, ROUND, SECTION, SEPTA, SHELL, STALK, VINES, coil, crook, gunAt, hornOf, isGone, lobed, outward, ribAt, skinOf, stalkAt, stemAt, tubeAt, wallOf } from '../relicsalien.js';

const TAU = Math.PI * 2;
const each = (n, f) => { for (let i = 0; i < n; i++) f(i); };
const mirrored = (map) => ([x, y, z]) => map([-x, y, z]); // the same shape seen from inside
/** A drum about Z in the way of what is drawn: `rows` [along, how far out, paint]. */
const ringed = (k, rows, seg) => k.drum([0, 0], rows.map(([z, r, paint]) => [z, r, r, paint]), { both: false, seg });

/** A swelling: a ball of growth, puckered inward so it is never a smooth bead. */
function lump(k, at, r, paint, detail = 2) {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i) / r, p.getY(i) / r, p.getZ(i) / r], q = 0.92 + 0.08 * Math.sin(5.1 * x + at[0]) * Math.sin(4.3 * y + at[1]) * Math.sin(4.7 * z + at[2]) - 0.05 * Math.max(0, Math.sin(9 * (x + y - z)));
    p.setXYZ(i, x * r * q, y * r * q, z * r * q);
  }
  k.other(g.translate(...at), paint);
}
/** A thick stem through `pts` ([point, how thick]), a knuckle where it bends. */
function vine(k, pts, paint, seg = 9) {
  for (let i = 1; i < pts.length; i++) k.rod(pts[i - 1][0], pts[i][0], pts[i - 1][1], { r1: pts[i][1], seg, paint });
  for (let i = 4; i < pts.length - 1; i += 5) lump(k, pts[i][0], pts[i][1] * 1.04, 'bar', 1);
}

export const ALIEN_SHAPES = {
  /**
   * An old warship, plainly one: a long armoured hull, a pod on a pylon either side, a stepped bridge with its mast, three
   * great engines, gun turrets, a flank torn open to its frames. Over her the growth: vines wound round, swellings on the plating.
   */
  oldship(k) {
    const hullOf = (rows, x, y, paint, o = {}) => k.hull(rows.map(([z, w, t, b]) => [z, w, t, b, x, y]), { section: SECTION, paint, ends: ['dark', 'dark'], ...o });
    const h = hullOf(OLD.hull, 0, 0, (z, s) => (Math.abs(s) > 4 ? 'accent' : Math.abs(s) > 3 ? 'dark' : 'body'), { cuts: [-9, -4.8, -0.8, 5] });
    // Plates lapped over her, a shade apart, and the dark gaps where some are gone.
    for (let z = -11, i = 0; z < 11; z += 2.5, i++) {
      k.plate(h, [z, z + 2.1], [0.2, 2], { rise: 0.09, lift: 0.14, paint: i % 3 === 1 ? 'patch' : 'body' });
      if (i % 4 !== 2) k.plate(h, [z + 0.3, z + 2.3], [-2.4, -0.3], { rise: 0.08, paint: i % 3 === 0 ? 'patch' : 'body' });
    }
    k.plate(h, [-5.2, -0.6], [1.3, 3.1], { rise: 0.03, paint: 'soot' }); // torn open…
    for (const z of OLD.ribs) for (const s of [1.5, 2.6]) k.rod(skinOf(OLD.hull, z, s, -0.1), skinOf(OLD.hull, z, s + 0.8, 0.75), 0.16, { r1: 0.07, seg: 6, paint: 'metal' }); // …to her frames
    // Rows of dead ports down each flank, her belt's strake and a stripe across her bow.
    for (let z = -8; z < 12.5; z += 1.1) for (const side of [-1, 1]) k.box([0.08, 0.2, 0.55], skinOf(OLD.hull, z, side * 3.5, 0.02), { paint: 'soot', both: false, cut: 0 });
    k.plate(h, [-10.4, -9.2], [0, 3], { rise: 0.05, paint: 'accent', both: true });
    for (const side of [-1, 1]) {
      const x = side * OLD.pod.out;
      const p = hullOf(OLD.pod.rows, x, OLD.pod.y, (z, s) => (Math.abs(s) > 3 ? 'dark' : z > 2.5 && z < 4 ? 'accent' : 'patch'));
      k.plate(p, [5, 11], [0, 2], { rise: 0.07, paint: 'body', both: false });
      for (const z of OLD.pylons) k.box([OLD.pod.out - 3, 0.5, 1.7], [side * (2.6 + (OLD.pod.out - 3) / 2), OLD.pod.y + 0.1, z], { paint: 'dark', both: false, nose: [1, 1] });
      k.bell([x, OLD.pod.y, 13.7], 0.62, 0.62, { both: false, still: true, seg: 16 });
    }
    // The bridge: three steps of house, a band of windows in the top two, the mast and its yards.
    OLD.house.forEach(([c, half], i) => {
      k.box(half.map((v) => v * 2), c, { paint: i === 2 ? 'patch' : 'body', both: false });
      if (i) k.box([half[0] * 2 + 0.04, 0.24, half[2] * 2 - 0.5], [c[0], c[1] + 0.08, c[2]], { paint: 'soot', both: false, cut: 0 });
    });
    k.box([1.1, 0.2, 1.2], [0, 5.25, 9.4], { paint: 'accent', both: false });
    k.rod(...OLD.mast, 0.2, { r1: 0.08, seg: 8, paint: 'metal' });
    k.rod([-1.6, 6.6, 9.9], [1.6, 6.6, 9.9], 0.1, { seg: 6, paint: 'metal' });
    k.rod([-0.9, 7.5, 10.05], [0.9, 7.5, 10.05], 0.07, { seg: 6, paint: 'metal' });
    // Three great bells across her stern.
    for (const [x, y, r] of OLD.bells) k.bell([x, y, OLD.stern + r * 0.9], r, r, { both: false, still: true, long: 1.3 });
    for (const g of OLD.guns) {
      const [x, y, z] = gunAt(g);
      k.drum([x, 0], [[y - 0.1, 0.7, 0.7, 'dark'], [y + 0.25, 0.68, 0.68, 'body'], [y + 0.75, 0.46, 0.46, 'patch'], [y + 0.85, 0.001, 0.001, 'patch']], { both: false, seg: 14, stand: [0, z] });
      for (const dx of [-0.25, 0.25]) k.rod([x + dx, y + 0.55, z - 0.3], [x + dx, y + 0.55, z - 2.1], 0.11, { seg: 8, paint: 'metal' });
    }
    // The growth on her.
    VINES.forEach((v, i) => vine(k, v, i === 1 || i > 3 ? 'bar' : 'flesh', i > 2 ? 6 : 9));
    for (const [i, v] of VINES.slice(0, 3).entries()) for (let j = 2; j < v.length - 1; j += 3) { // suckers, pale, along each
      const [p, t] = v[j], out = Math.hypot(p[0], p[1]) || 1;
      lump(k, [p[0] * (1 + t * 0.62 / out), p[1] * (1 + t * 0.62 / out), p[2]], t * (i ? 0.34 : 0.42), 'vein', 1);
    }
    for (const { at, r, pale } of BLISTERS) lump(k, at, r, pale ? 'vein' : 'flesh');
  },

  /** What grew from the ground: thick roots up to her and the mound closed over her bow, knobbed. */
  overgrowth(k) {
    ROOTS.forEach((root, i) => vine(k, root, i % 3 === 1 ? 'bar' : 'flesh', 10));
    MOUND.forEach(([at, r], i) => {
      lump(k, at, r, i % 3 === 2 ? 'bar' : 'flesh');
      for (let j = 0; j < 5; j++) { const a = i * 1.7 + j * 1.26, up = 0.45 + 0.1 * (j % 3); lump(k, [at[0] + Math.cos(a) * r * Math.cos(up) * 0.86, at[1] + r * Math.sin(up) * 0.86, at[2] + Math.sin(a) * r * Math.cos(up) * 0.86], r * (j % 2 ? 0.14 : 0.17), j % 4 === 3 ? 'vein' : 'bar', 1); }
    });
  },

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
      if (isGone(i - 1, station)) return null;
      if (t < 0.14 || t > 0.85) return 'patch';
      return i % 5 < 2 && s < 4 + ((i * 7) % 4) ? 'accent' : 'body';
    };
    const tube = (map, list, name) => k.turned(map, () => k.hull(list, { section: ROUND, paint: name, ends: [null, null] }));
    tube(coil, keys, paint);
    // Inside it where the wall is gone.
    const [from, to] = [ribAt(GONE[1] + 1), ribAt(GONE[0] - 1)], open = keys.filter(([z]) => z >= from && z <= to);
    tube(mirrored(coil), open, (z, station) => paint(z, -station) && 'flesh');
    k.turned(coil, () => {
      for (let i = GONE[0]; i <= GONE[1]; i++) { const s = ribAt(i); for (let q = -8; q < 8; q++) k.rod(wallOf(s, q || 0.001, 0.98), wallOf(s, q + 1, 0.98), tubeAt(s) * 0.1, { seg: 6, paint: 'patch' }); }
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
      const { wide: R } = bell, seg = R > 2.5 ? 36 : 24;
      each(6, (i) => k.rod(stemAt(bell, i / 6), stemAt(bell, (i + 1) / 6), 0.34 - i * 0.02, { r1: 0.32 - i * 0.02, seg: 7, paint: 'body' }));
      k.turned(lobed(bell), () => { // drawn straight, along Z its height
        const out = BELL.out.map(([y, r]) => [y * R, r * R]), t = BELL.thick * R;
        ringed(k, [
          [-0.5 * R, 0.001, 'vein'], [-0.52 * R, 0.4 * R, 'vein'], [-0.66 * R, 0.56 * R, 'flesh'], ...out.slice(1, 4).reverse().map(([y, r]) => [y, r - t, 'flesh']),
          [out[0][0] + 0.02 * R, out[0][1] - 0.02 * R, 'bar'],
          ...out.map(([y, r], i) => [y, r, ['bar', 'patch', 'accent', 'accent', 'accent', 'accent', 'dark', 'dark'][i]]), [0.02 * R, 0.001, 'dark'],
        ], seg);
        // The ribs down its outside, over each lobe.
        each(BELL.lobes, (j) => { const a = (j / BELL.lobes) * TAU; for (let i = 1; i < 7; i++) { const [p, q] = [out[i - 1], out[i]].map(([y, r]) => [Math.cos(a) * r, Math.sin(a) * r, y]); k.rod(p, q, 0.035 * R + 0.03, { seg: 4, paint: 'patch' }); } });
        each(3, (j) => { const a = (j / 3) * TAU + 0.4, p = (r, y) => [Math.cos(a) * r * R, Math.sin(a) * r * R, y * R]; k.rod(p(0.1, -0.5), p(0.24, -2.1), 0.05 * R, { seg: 5, paint: 'patch' }); k.rod(p(0.24, -2.04), p(0.26, -2.34), 0.1 * R, { r1: 0.05 * R, seg: 7, paint: 'bar' }); }); // what hangs in it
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
    for (const { yaw, rib } of LEAVES) grown(yaw, rib.map(([o, y, w]) => [o, y, w, w * 0.42 + 0.05, 0.18 * w + 0.02]), [[0, 0.3], [0.1, 0.05], [0.55, 0.42], [1, 1], [0.97, 0.86], [0.55, 0.12], [0.12, -0.5], [0, -1]], (z, s) => (Math.abs(s) < 1 || Math.abs(s) > 6 ? 'patch' : Math.abs(s) < 3 ? 'accent' : 'dark'));
  },
};
