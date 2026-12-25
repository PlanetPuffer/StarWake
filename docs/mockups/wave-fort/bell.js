// THE BELL: an armoured drum behind one great dish of twelve petals, the emitter horn held before it, two solar wings.

import { TAU, DEG, lerp, skinned, armoured, truss, solar, tank, antenna, dishlet, collar, gunBlock, v3 } from './common.js';

const HUB = 4.2, RIM = 11, CURVE = 0.042;
/** A petal's half width at radius r. */
const widths = [[HUB, 0.92], [5.4, 1.45], [7, 2.02], [8.6, 2.34], [9.9, 1.9], [10.6, 1.05], [11.05, 0.22]];
const lift = (r) => CURVE * (r * r - HUB * HUB);

/**
 * Petal at azimuth `a`, swung `theta` in toward the axis about its hinge, its two halves folded `phi` back along its
 * spine (shut, they make a ribbed bud).
 */
function petal(k, a, theta, phi, i) {
  const R = [Math.cos(a), Math.sin(a), 0], T = [-Math.sin(a), Math.cos(a), 0];
  const swing = (r, f) => { const [x, y] = [r - HUB, f], c = Math.cos(theta), s = Math.sin(theta); return [HUB + x * c - y * s, x * s + y * c]; };
  const place = (r, f, t) => [R[0] * r + T[0] * t, R[1] * r + T[1] * t, -f];
  /** Point at radius r of the spine, t across (-1..1 of the half width), n out of its face toward the emitter. */
  const at = (r, w, t, n) => {
    const slope = Math.atan(2 * CURVE * r), nr = -Math.sin(slope), nf = Math.cos(slope);
    const out = n - Math.abs(t) * w * Math.sin(phi);
    const [pr, pf] = swing(r + nr * out, lift(r) + nf * out);
    return place(pr, pf, t * w * Math.cos(phi));
  };
  const fine = widths.flatMap(([r, w], n) => (n ? [[lerp(widths[n - 1][0], r, 0.5), lerp(widths[n - 1][1], w, 0.5)], [r, w]] : [[r, w]]));
  const slab = (rows, t0, t1, n0, n1, paint, ends = 'dark') => {
    for (const [lo, hi] of [[t0, t1]]) skinned(k, rows.map(([r, w]) => [at(r, w, lo, n1), at(r, w, hi, n1), at(r, w, hi, n0), at(r, w, lo, n0)]), (j) => [paint, 'dark', 'body', 'dark'][j], [ends, ends]);
  };
  for (const s of [1, -1]) {
    const [t0, t1] = s > 0 ? [0.015, 1] : [-1, -0.015];
    slab(fine, t0, t1, -0.2, 0.1, 'patch');
    // Armour on its back: three plates, a seam between each.
    for (const [from, to] of [[1, 4], [4, 8], [8, 11]]) {
      const rows = fine.slice(from, to + 1).map(([r, w], n, all) => [r + (n === 0 ? 0.07 : n === all.length - 1 ? -0.07 : 0), w]);
      const [u0, u1] = s > 0 ? [0.14, 0.86] : [-0.86, -0.14];
      skinned(k, rows.map(([r, w]) => [at(r, w, u0, -0.16), at(r, w, u1, -0.16), at(r, w, u1, -0.42), at(r, w, u0, -0.42)]), (j) => ['dark', 'patch', (i + from) % 3 ? 'body' : 'patch', 'patch'][j]);
    }
    // The rim's lip, in the accent.
    slab(fine.slice(6, 13), s > 0 ? 0.86 : -0.98, s > 0 ? 0.98 : -0.86, 0.04, 0.22, 'accent', 'accent');
    // The sounding ribs across its face, pale ceramic.
    for (const [r, w] of [[5.6, 1.4], [6.7, 1.8], [7.8, 2.05], [8.9, 2.1], [9.8, 1.65]]) slab([[r, w], [r + 0.42, w * 0.99]], s > 0 ? 0.1 : -0.8, s > 0 ? 0.8 : -0.1, 0.02, 0.24, 'flesh', 'flesh');
  }
  // Its spine and hinge, and the ram that swings it from the drum's collar.
  for (let n = 0; n < fine.length - 3; n++) k.rod(at(fine[n][0], 1, 0, -0.34), at(fine[n + 1][0], 1, 0, -0.34), 0.26 - n * 0.015, { seg: 6, paint: 'metal' });
  const h = place(HUB, -0.3, 0), e = v3.mul(T, 0.95);
  k.rod(v3.sub(h, e), v3.add(h, e), 0.34, { seg: 8, paint: 'dark' });
  k.rod(h, at(HUB + 0.15, 1, 0, -0.25), 0.3, { seg: 6, paint: 'dark' });
  const foot = [R[0] * 4.7, R[1] * 4.7, 2.5], eye = at(6.4, 1, 0, -0.5), mid = foot.map((v, j) => lerp(v, eye[j], 0.55));
  k.rod(foot, mid, 0.3, { seg: 8, paint: 'patch' });
  k.rod(mid, eye, 0.17, { seg: 7, paint: 'metal' });
  k.rod(v3.sub(eye, v3.mul(T, 0.3)), v3.add(eye, v3.mul(T, 0.3)), 0.2, { seg: 6, paint: 'dark' });
}

/** The emitter horn before the dish, its wide mouth back toward it, on three struts from the hub. */
function horn(k) {
  k.drum([0, 0], [[-7.6, 0.01, 0.01, 'dark'], [-7.3, 0.75, 0.75, 'body'], [-6.7, 1.15, 1.15, 'body'], [-6.0, 1.15, 1.15, 'accent'], [-5.7, 0.9, 0.9, 'dark'], [-4.9, 0.75, 0.75, 'body'], [-4.2, 1.1, 1.1, 'body'], [-3.6, 1.85, 1.85, 'body'], [-3.15, 2.75, 2.75, 'metal'], [-2.95, 2.75, 2.75, 'accent'], [-2.95, 2.45, 2.45, 'dark'], [-4.0, 1.0, 1.0, 'soot'], [-4.0, 0.01, 0.01, 'soot']], { seg: 18, both: false });
  k.drum([0, 0], [[-4.05, 0.6, 0.6, 'lamp'], [-2.85, 0.6, 0.6, 'lamp'], [-2.6, 0.01, 0.01, 'lamp']], { seg: 10, both: false });
  k.rod([0, 0, -4.1], [0, 0, -3.2], 0.3, { seg: 6, paint: 'metal' });
  // Sounding ribs down its bell, and a ring of pale reeds round its neck.
  for (let i = 0; i < 9; i++) { const a = (i * TAU) / 9, c = Math.cos(a), s = Math.sin(a); k.rod([c * 0.95, s * 0.95, -4.5], [c * 2.7, s * 2.7, -3.1], 0.12, { seg: 4, paint: 'metal' }); k.rod([c * 1.3, s * 1.3, -6.9], [c * 1.3, s * 1.3, -5.6], 0.2, { seg: 6, paint: 'flesh' }); k.rod([c * 0.8, s * 0.8, -5.75], [c * 1.35, s * 1.35, -5.8], 0.09, { seg: 4, paint: 'dark' }); }
  for (let i = 0; i < 3; i++) {
    const a = i * (TAU / 3) + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), foot = [c * 3.5, s * 3.5, -0.3], top = [c * 0.95, s * 0.95, -6.4];
    const at = (t) => foot.map((v, j) => lerp(v, top[j], t));
    k.rod(foot, top, 0.3, { r1: 0.22, seg: 7, paint: 'body' });
    k.rod(at(0.4), at(0.62), 0.42, { seg: 7, paint: 'dark' });
    k.rod([c * 3.5, s * 3.5, -0.9], [c * 3.5, s * 3.5, 0.5], 0.5, { seg: 8, paint: 'dark' });
  }
}

/** The drum: the hub the petals hang from, a waist with tanks strapped round it, the gun belt, the stern. */
function drum(k) {
  armoured(k, [[-0.55, 3.6, 'metal'], [0.3, 4.6, 'dark'], [0.7, 4.9, 'patch'], [2.7, 4.9, 'dark'], [3.0, 3.7, 'soot'], [6.3, 3.7, 'dark'], [6.6, 4.9, 'patch'], [7.1, 6.3, 'body'], [9.6, 6.3, 'patch'], [10.3, 5.0, 'patch'], [12.2, 4.1, 'dark'], [13.0, 3.0]], { salt: 2, long: 1.3 });
  // The throat behind the horn: a ringed face in the hub.
  k.drum([0, 0], [[-0.95, 0.01, 0.01, 'soot'], [-0.95, 1.6, 1.6, 'metal'], [-0.95, 2.1, 2.1, 'accent'], [-0.75, 2.4, 2.4, 'patch'], [-0.75, 3.1, 3.1, 'dark'], [-0.5, 3.3, 3.3, 'dark']], { seg: 24, both: false });
  for (let i = 0; i < 12; i++) { const a = (i * TAU) / 12; k.box([0.3, 0.9, 0.3], [Math.cos(a) * 2.7, Math.sin(a) * 2.7, -0.85], { rot: [0, 0, a - Math.PI / 2], paint: 'body', both: false, cut: 0.05 }); }
  for (let i = 0; i < 6; i++) {
    const a = (i + 0.5) * (TAU / 6), c = Math.cos(a), s = Math.sin(a);
    tank(k, [c * 4.55, s * 4.55, 2.55], [c * 4.55, s * 4.55, 6.85], 1.15, i % 3 === 1 ? 'body' : 'flesh');
    k.box([0.5, 1.3, 0.5], [c * 3.9, s * 3.9, 4.6], { rot: [0, 0, a - Math.PI / 2], paint: 'dark', both: false });
  }
  for (let i = 0; i < 4; i++) {
    const a = 45 * DEG + i * 90 * DEG, c = Math.cos(a), s = Math.sin(a);
    gunBlock(k, [c * 6.05, s * 6.05, 8.3], [c, s, 0], [0, 0, -1], 1.15);
  }
  for (const a of [90, 270].map((d) => d * DEG)) {
    const c = Math.cos(a), s = Math.sin(a);
    for (const x of [-1.2, -0.6, 0, 0.6, 1.2]) k.box([0.14, 0.34, 1.9], [x, s * 6.25, 8.35], { paint: 'dark', both: false, cut: 0 });
  }
  // Lit ports on the belt, few.
  for (const a of [75, 105, 195, 345]) for (let j = 0; j < 4; j++) {
    const c = Math.cos(a * DEG), s = Math.sin(a * DEG), R = 6.3 * Math.cos(15 * DEG) + 0.12;
    k.box([0.1, 0.1, 0.22], [c * R, s * R, 7.6 + j * 0.45], { paint: 'vein', both: false, cut: 0, rot: [0, 0, a * DEG] });
  }
  collar(k, [0, 0, 13.0], [0, 0, 1], 2.6);
  // Over it the mast and two dishes; under it two radiator fins and a boom.
  antenna(k, [0, 5.9, 8.6], [0, 13.6, 8.6], { r: 0.16, wide: 1.5, bars: 4 });
  dishlet(k, [1.7, 5.7, 9.2], [0.4, 1, -0.5], 1.5);
  dishlet(k, [-1.9, 5.6, 7.9], [-0.5, 1, -0.3], 1.0);
  antenna(k, [0, -5.9, 9.0], [0, -11.0, 9.0], { r: 0.13, wide: 1.0 });
  for (const x of [-1, 1]) {
    k.sheet([[x * 2.0, 9.8], [x * 2.3, 14.2], [x * 2.9, 14.2], [x * 2.6, 9.8]], -4.6, 0.22, { paint: 'patch' });
    for (let i = 0; i < 5; i++) k.box([0.95, 0.14, 0.34], [x * 2.45, -4.6, 10.6 + i * 0.75], { paint: i % 2 ? 'metal' : 'dark', both: false, cut: 0 });
    k.rod([x * 2.2, -4.6, 10.4], [x * 1.9, -3.4, 10.4], 0.24, { seg: 6, paint: 'dark' });
  }
}

/** A wing: a lattice boom off the belt and two solar fields on it, over and under. */
function wing(k, x) {
  const z = 8.6;
  truss(k, [x * 5.6, 0, z], [x * 12.6, 0, z], 1.3, { r: 0.17 });
  truss(k, [x * 12.6, 0, z], [x * 22.0, 0, z], 0.55, { r: 0.1 });
  k.box([1.3, 1.8, 1.8], [x * 6.5, 0, z], { paint: 'patch', both: false });
  k.drum([x * 12.6, 0], [[z - 1, 0.6, 0.6, 'dark'], [z - 0.7, 1.0, 1.0, 'body'], [z + 0.7, 1.0, 1.0, 'dark'], [z + 1, 0.6, 0.6, 'dark']], { seg: 10, both: false });
  for (const y of [1, -1]) {
    const o = x > 0 ? [12.9, y > 0 ? 0.75 : -7.75, z] : [-21.9, y > 0 ? 0.75 : -7.75, z];
    solar(k, o, [1, 0, 0], [0, 1, 0], 9, 7, 4, 3, { salt: x + y * 3 });
    for (const at of [13.4, 21.4]) k.rod([x * at, y * 0.1, z], [x * at, y * 0.9, z], 0.18, { seg: 6, paint: 'dark' });
    k.rod([x * 6.6, y * 0.8, z], [x * 12.9, y * 4.2, z + 0.1], 0.09, { seg: 4, paint: 'metal' }); // a stay
  }
  dishlet(k, [x * 22.0, 0, z], [x, 0, 0], 0.75);
}

export function bell(k, open) {
  drum(k);
  horn(k);
  for (let i = 0; i < 12; i++) petal(k, (i + 0.5) * (TAU / 12), open ? 4 * DEG : 81 * DEG, open ? 3 * DEG : 57 * DEG, i);
  for (const x of [1, -1]) wing(k, x);
}
