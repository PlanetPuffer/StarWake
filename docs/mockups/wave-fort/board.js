// A satellite's sounding board: a faceted kite of four leaves about a pointed emitter. Flat faces only.
import { skinned, slabOn, crystal, v3 } from './common.js';

/** The board about `c`, `s` as big, singing toward -z: its leaves, their pale reeds, the rim, and the horn before it. */
export function board(k, c, s = 1) {
  const at = ([x, y, z]) => [c[0] + x * s, c[1] + y * s, c[2] + z * s];
  const mid = [0, 0, 0.5], tips = [[0, 3.1, -0.9], [2.75, 0.2, -0.45], [0, -2.5, -0.55], [-2.75, 0.2, -0.45]];
  for (let i = 0; i < 4; i++) {
    const a = tips[i], b = tips[(i + 1) % 4], centre = [0, 1, 2].map((j) => (mid[j] + a[j] + b[j]) / 3);
    const P = [mid, a, b].map((p) => at(p.map((v, j) => v + (centre[j] - v) * 0.09)));
    // Its normal toward the front (-z), so the plate has a face and a back.
    let n = v3.unit(v3.cross(v3.sub(P[1], P[0]), v3.sub(P[2], P[0])));
    if (n[2] > 0) n = v3.mul(n, -1);
    const loop = (h) => P.map((p) => v3.add(p, v3.mul(n, h * s)));
    skinned(k, [loop(-0.22), loop(0.06)], () => 'dark', ['patch', 'patch']);
    // Reeds across the leaf, parallel to its outer edge, the longest outermost.
    const on = (t, u) => [0, 1, 2].map((j) => P[0][j] + (P[1][j] - P[0][j]) * t * (1 - u) + (P[2][j] - P[0][j]) * t * u + n[j] * 0.13 * s);
    for (const [t, paint] of [[0.34, 'flesh'], [0.55, 'flesh'], [0.76, 'flesh']]) k.rod(on(t, 0.14), on(t, 0.86), 0.12 * s, { seg: 4, paint });
    // The rim in the accent, the back plate and its rib.
    k.rod(at(a), at(b), 0.2 * s, { seg: 4, paint: 'accent' });
    const B = loop(-0.22);
    slabOn(k, [B[0], v3.mul(v3.add(B[0], B[2]), 0.5), B[2], v3.mul(v3.add(B[0], B[1]), 0.5)], [0.1, 0.9], [0.1, 0.9], 'body', 0.14 * s);
    k.rod(at(mid), at(a), 0.14 * s, { r1: 0.09 * s, seg: 4, paint: 'metal' });
  }
  // The horn: a long point held out on three legs from the leaves' tips.
  const nose = at([0, 0.15, -2.3]);
  for (const i of [0, 1, 3]) k.rod(at(tips[i]), nose, 0.09 * s, { seg: 4, paint: 'dark' });
  k.rod(at(mid), nose, 0.3 * s, { r1: 0.09 * s, seg: 4, paint: 'body' });
  crystal(k, nose, 0.42 * s, 0.7 * s);
  crystal(k, at([0, 0.08, -0.55]), 0.6 * s, 0.6 * s, 'accent');
}
