// The forest world's own landmark, drawn into a kit as relics.js draws the desert's and the ocean's: the elder, a tree that was old before
// anyone came, its boughs hung with flat masses of leaf, and the lookout built round it. gen/relicsforest.js says where it stands and what it is
// solid with: whatever is drawn here has its solid there.
import * as THREE from 'three';
import { onRing } from '../relickit.js';
import { BOUGHS, LADDER, LEAF_FLAT, LOOKOUT, MAST, ROOT, ROOTS, boughAt, hutAt, lean, leafAt, leant, rootAt, struts, trunkAt } from '../relicsforest.js';

const TAU = Math.PI * 2;
const each = (n, f) => { for (let i = 0; i < n; i++) f(i); };

/** A mass of leaf: a flat heap of clumps, ragged round its edge, its underside in shade. */
function leaves(k, [x, y, z], R, turn) {
  const clump = (cx, cy, cz, r, flat, paint) => {
    const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)], q = 0.9 + 0.1 * Math.sin(5.3 * a + cx) * Math.sin(4.7 * b + cy) * Math.sin(5.9 * c + cz) - 0.07 * Math.max(0, Math.sin(8 * (a + b - c)));
      p.setXYZ(i, a * r * q, b * r * q * flat, c * r * q);
    }
    k.other(g.translate(cx, cy, cz), paint);
  };
  clump(x, y - 0.03 * R, z, R * 0.8, LEAF_FLAT * 0.95, 'flesh');
  each(8, (i) => { const a = turn + (i / 8) * TAU, d = i % 2 ? 0.64 : 0.52, r = i % 2 ? 0.34 : 0.4; clump(x + Math.cos(a) * R * d, y + R * (i % 2 ? 0 : 0.08), z + Math.sin(a) * R * d, R * r, 0.62, i % 2 ? 'flesh' : 'bar'); });
  clump(x, y + R * 0.13, z, R * 0.46, 0.55, 'bar');
}

export const FOREST_SHAPES = {
  elder(k) {
    // The trunk in long flutes, drawn along Z and stood up; its broken top, and what is left of the heartwood in it.
    const star = Array.from({ length: 15 }, (_, i) => { const a = (i / 14) * Math.PI, q = i % 2 ? 0.8 : 1.05; return [Math.sin(a) * q, Math.cos(a) * q]; });
    const keys = Array.from({ length: 30 }, (_, i) => { const y = -2.4 + (23.9 * i) / 29, r = trunkAt(y); return [y, r, r, r]; });
    k.turned(([x, y, z]) => leant([x, z + 0.35 * Math.max(0, z - 20.6) * Math.sin(3 * Math.atan2(y, x)), -y]), () => k.hull(keys, { section: star, paint: (z, s) => (Math.floor(Math.abs(s)) % 2 ? 'body' : 'patch') }));
    k.rod(leant([0.35, 21, 0]), leant([0.35, 23.4, 0.1]), 0.4, { r1: 0.05, seg: 5, paint: 'accent' });
    each(5, (i) => { const [x, , z] = onRing(i * 1.26, 0.55, 0); k.rod(leant([x, 20.9, z]), leant([x * 1.15, 21.8 + 0.5 * (i % 3), z * 1.15]), 0.2, { r1: 0.03, seg: 4, paint: 'patch' }); });
    for (const way of ROOTS) each(3, (i) => { const [a, r0] = rootAt(way, ROOT[i]), [b, r1] = rootAt(way, ROOT[i + 1]); k.rod(a, b, r0, { r1, seg: 9, paint: 'body' }); });
    for (const b of BOUGHS) {
      each(5, (i) => k.rod(boughAt(b, i / 5), boughAt(b, (i + 1) / 5), b.thick * (1.15 - 0.13 * i), { r1: b.thick * (1.02 - 0.13 * i), seg: 8, paint: i % 2 ? 'body' : 'patch' }));
      for (const l of b.leaf) leaves(k, leafAt(b, l), l[3], b.way);
    }
    // The lookout: planks round the trunk on struts, a rail, two huts with their lamps lit, a mast, and the ladder.
    const { y, wide, huts } = LOOKOUT, at = (p) => [p[0] + lean(y), p[1], p[2]];
    k.turned(at, () => {
      k.drum([0, 0], [[y - 0.22, 1.5, 1.5, 'dark'], [y - 0.22, wide, wide, 'accent'], [y, wide, wide, 'accent'], [y, 1.5, 1.5, 'accent']], { both: false, seg: 24, stand: [0, 0] });
      each(16, (i) => { const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU; k.rod(onRing(a, wide - 0.08, y), onRing(a, wide - 0.08, y + 0.42), 0.05, { seg: 4, paint: 'metal' }); k.rod(onRing(a, wide - 0.08, y + 0.42), onRing(b, wide - 0.08, y + 0.42), 0.05, { seg: 4, paint: 'metal' }); });
    });
    for (const [a, b] of struts) k.rod(a, b, 0.13, { seg: 5, paint: 'dark' });
    for (const hut of huts) {
      const [way, [w, h, d]] = hut, [x, , z] = hutAt(hut);
      k.turned(([a, b, c]) => { const s = Math.sin(way), q = Math.cos(way); return [x + a * q - c * s, y + b, z + a * s + c * q]; }, () => {
        k.box([w, h, d], [0, h / 2, 0], { paint: 'patch', both: false, cut: 0.03 });
        k.box([w * 1.16, 0.12, d * 1.14], [0, h + 0.05, 0], { paint: 'dark', both: false, cut: 0.02 });
        k.box([0.05, h * 0.34, d * 0.6], [w / 2 + 0.01, h * 0.56, 0], { paint: 'vein', both: false, cut: 0 });
      });
    }
    k.rod(...MAST, 0.08, { r1: 0.04, seg: 5, paint: 'metal' });
    const [foot, top] = LADDER;
    for (const s of [-0.22, 0.22]) k.rod([foot[0], foot[1] - 1, foot[2] + s], [top[0], top[1], top[2] + s], 0.05, { seg: 4, paint: 'metal' });
    each(16, (i) => { const p = foot.map((v, j) => v + (top[j] - v) * ((i + 0.5) / 16)); k.rod([p[0], p[1], p[2] - 0.22], [p[0], p[1], p[2] + 0.22], 0.04, { seg: 4, paint: 'metal' }); });
  },
};
