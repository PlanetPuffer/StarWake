// The Prism redesigned: three slim warships side by side, noses forward, round one great lance. Locked they are one
// spearhead with clean gaps, bridged only by the great locks. Each is drawn in the places it takes when locked, so the
// locked ship is the three of them at one transform. A unit is 10 of the world's, forward -z, up +y.
// - The Lancer, in the middle and longest: a needle, its bow forked into the two rails of the lance.
// - The Guard, to the right: a long wedge whose whole outer flank is polished steel. Its inner flank, which lies
//   against the lance, is bare: to cover another ship it turns its mirror to you, a shield wall.
// - The Splinter, to the left: the same wedge, short barrels banked along its bow and outer flank.
import * as THREE from 'three';
import { BOTH, engine, lamp, loft, panel, plating, quads, ring, skin } from '../ironmaw-look/parts.js';

export const LANCE_TIP = -20;
/** How far out the two side ships' middle lines lie, and the sides they take. */
export const BEAM = 5.3;
export const SIDE = { guard: 1, splinter: -1 };
/** Each ship's own middle, about which it turns once loose. */
export const PIVOT = { lancer: [0, 0, -3], guard: [BEAM + 0.4, 0, 1.5], splinter: [-BEAM - 0.4, 0, 1.5] };

export function lancer(k) {
  const SHARE = [0.45, 0.45, 0.45, 0.4];
  const H = loft(k, [[-8, 0.9, 0.7, 0.7], [-3, 1.45, 1.35, 1.3], [6, 1.7, 1.5, 1.4], [11, 1.55, 1.35, 1.25], [13, 1.15, 0.95, 0.9]].map(([z, w, t, b]) => [z, ring(w, t, b, SHARE)]), { paint: () => 'patch', ends: ['soot', 'dark'] });
  skin(k, H, [[-7.8, -2.6], [-2.45, 5], [5.15, 12.8]], { salt: 9, across: [1, 1, 1, 1, 1], long: 2.6 });
  for (const j of BOTH[2]) panel(k, H, j, [-6.5, 10], [0.36, 0.64], { rise: 0.13, paint: 'soot' });
  for (const j of BOTH[1]) panel(k, H, j, [-5.5, 0.5], [0.2, 0.55], { rise: 0.15, paint: 'accent' });
  // The lance: two long rails out of the bow, braced by coil collars, the emitter between their roots.
  for (const s of [1, -1]) {
    const rail = (x0, x1, h) => [[x0, -h], [x1, -h * 0.55], [x1, h * 0.55], [x0, h]].map(([x, y]) => [s * x, y]);
    const R = loft(k, [[LANCE_TIP, rail(0.34, 0.66, 0.2)], [-16, rail(0.42, 1.2, 0.55)], [-7.6, rail(0.48, 1.55, 0.95)]], { paint: (j) => (j === 3 ? 'soot' : 'body') });
    panel(k, R, 1, [-15.5, -8], [0.2, 0.8], { rise: 0.1, paint: 'dark' });
    panel(k, R, 0, [-13, -8], [0.25, 0.75], { rise: 0.08, paint: 'patch' });
  }
  for (const z of [-15.2, -11.6]) for (const s of [1, -1]) k.box([3.0, 0.3, 0.7], [0, s * (z < -13 ? 0.72 : 0.96), z], { paint: 'dark', both: false, cut: 0.07 });
  k.rod([0, 0, -8.9], [0, 0, -7.9], 0.42, { r1: 0.62, seg: 8, paint: 'metal' });
  k.fin([[0, -1.4], [2.1, 1.2], [2.1, 2.6], [0, 3.6]], 0.34, [0, 1.4, 8.6], 0, { paint: 'patch', both: false });
  k.fin([[0, -0.8], [1.1, 0.4], [1.1, 1.4], [0, 1.8]], 0.3, [0, 1.3, -1.6], 0, { paint: 'body', both: false });
  for (let i = 0; i < 6; i++) lamp(k, [0.06, 0.1, 0.22], [1.74, 0.5, 3 + i * 0.5]);
  for (const s of [1, -1]) engine(k, [s * 0.66, 0, 13], 0.62);
}

/** The side ships' one hull line, station by station: [z, half width inward, outward, top, keel]. */
const LINE = [[-13, 0.12, 0.16, 0.14, 0.14], [-7, 1.15, 1.35, 0.8, 0.75], [1, 1.75, 2.45, 1.4, 1.2], [9, 1.85, 2.85, 1.45, 1.2], [13.2, 1.65, 2.55, 1.15, 0.95]];
/** A side ship's section: a flat deck, an outer flank in two long facets meeting at a chine, a keel, a sheer inner
 *  flank. Edges: 0 deck, 1 upper outer flank, 2 lower outer flank, 3 keel, 4 inner flank. */
const section = (s, [, i, o, t, b]) => [[-i, t], [o * 0.45, t], [o, 0], [o * 0.45, -b], [-i, -b]].map(([u, y]) => [s * (BEAM + u), y]);
const wedge = (k, s, paint) => loft(k, LINE.map((st) => [st[0], section(s, st)]), { paint, ends: ['dark', 'soot'] });
/** What both side ships share: the deck's plating and spine, a low tower aft, the engines. */
function fittings(k, H, s, salt) {
  plating(k, H, 0, [-9, 13], { across: 2, salt, long: 2.8 });
  plating(k, H, 3, [-9, 13], { across: 1, salt: salt + 1, long: 2.8 });
  k.hull([[4, 0.5, 0.2, 0.1, s * BEAM, 1.55], [5.5, 0.95, 0.55, 0.1, s * BEAM, 1.55], [10, 0.95, 0.55, 0.1, s * BEAM, 1.55], [11, 0.6, 0.25, 0.1, s * BEAM, 1.55]], { section: 'belt', paint: 'body' });
  for (let i = 0; i < 5; i++) lamp(k, [0.5, 0.06, 0.2], [s * BEAM, 2.14, 6 + i * 0.8]);
  for (const u of [-0.75, 1.05]) engine(k, [s * (BEAM + u), 0, 13.2], 0.74);
}

export function guard(k) {
  const s = SIDE.guard, H = wedge(k, s, (j) => (j === 4 ? 'soot' : j === 1 || j === 2 ? 'dark' : 'patch'));
  fittings(k, H, s, 31);
  // Its bare inner flank: open frames, the pipes and tanks of the machine behind them.
  const inner = (z) => { let i = 0; while (i < LINE.length - 2 && z > LINE[i + 1][0]) i++; const [a, b] = [LINE[i], LINE[i + 1]], u = (z - a[0]) / (b[0] - a[0]); return [a[1] + (b[1] - a[1]) * u, a[3] + (b[3] - a[3]) * u, a[4] + (b[4] - a[4]) * u]; };
  for (let z = -7; z <= 12.4; z += 1.62) {
    const [w, t, b] = inner(z), x = s * (BEAM - w - 0.22);
    k.box([0.44, t + b + 0.1, 0.26], [x, (t - b) / 2, z], { paint: 'patch', both: false, cut: 0.05 });
  }
  const run = (z0, z1, y, r, paint, out) => { const at = (z) => [s * (BEAM - inner(z)[0] - out), y, z]; for (let z = z0; z < z1; z += 2) k.rod(at(z), at(Math.min(z1, z + 2)), r, { seg: 7, paint }); };
  run(-6.6, 12.4, 0.55, 0.13, 'patch', 0.3);
  run(-4, 12.4, -0.55, 0.2, 'dark', 0.3);
  run(-7, 12.4, -0.05, 0.07, 'accent', 0.42);
  for (const [z, r] of [[-1.6, 0.55], [1.6, 0.55], [9.3, 0.66]]) { const x = s * (BEAM - inner(z)[0] - 0.15); k.rod([x, -0.1, z - 0.8], [x, -0.1, z + 0.8], r, { seg: 10, paint: 'dark' }); }
  for (const z of [-4.5, 5, 11]) lamp(k, [0.08, 0.3, 0.45], [s * (BEAM - inner(z)[0] - 0.05), 0.2, z]);
}

/** The Guard's mirror: large plates of polished steel fitted flush to its outer flank's own two facets, each very
 *  slightly crowned, so the sky it carries bends across it. Returns the plates and their thin edges. */
export function mirrors() {
  const s = SIDE.guard, plates = [], edges = [], breaks = [-10.6, -6.6, -2.1, 3, 8.4, 13.1];
  const at = (z) => { let i = 0; while (i < LINE.length - 2 && z > LINE[i + 1][0]) i++; const a = section(s, LINE[i]), b = section(s, LINE[i + 1]), u = (z - LINE[i][0]) / (LINE[i + 1][0] - LINE[i][0]); return a.map((p, j) => new THREE.Vector3(p[0] + (b[j][0] - p[0]) * u, p[1] + (b[j][1] - p[1]) * u, z)); };
  for (const [from, to] of [[1, 2], [2, 3]]) {
    for (let n = 0; n < breaks.length - 1; n++) {
      const z0 = breaks[n] + 0.07, z1 = breaks[n + 1] - 0.07, NU = 8, NV = 5;
      const point = (u, v) => {
        const o = at(z0 + (z1 - z0) * u), p = o[from].clone().lerp(o[to], 0.03 + 0.94 * v);
        const across = o[to].clone().sub(o[from]).normalize(), out = new THREE.Vector3(0, 0, 1).cross(across).normalize();
        if (out.x * s < 0) out.negate();
        return p.addScaledVector(out, 0.07 + 0.09 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v));
      };
      const pos = [], index = [];
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) pos.push(...point(i / NU, j / NV).toArray());
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
        const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 2, d = a + NU + 1;
        index.push(a, b, c, a, c, d);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(index);
      g.computeVertexNormals();
      if (g.attributes.normal.getX(Math.floor(g.attributes.normal.count / 2)) * s < 0) {
        for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
        g.setIndex(index);
        g.computeVertexNormals();
      }
      plates.push(g);
      const corners = [point(0, 0), point(1, 0), point(1, 1), point(0, 1)];
      corners.forEach((a, i) => edges.push([a, corners[(i + 1) % 4]]));
    }
  }
  return { plates, edges };
}

/** One of the Splinter's short barrels from `p`, turned `yaw` outward: thick, stubby, a collar and a dark mouth. */
function stub(k, [x, y, z], yaw, long = 2.2, r = 0.26) {
  const at = (d) => [x + Math.sin(yaw) * d, y, z - Math.cos(yaw) * d];
  k.rod(at(0), at(long * 0.55), r * 1.5, { seg: 8, paint: 'dark' });
  k.rod(at(long * 0.55), at(long), r, { seg: 8, paint: 'metal' });
  k.rod(at(long - 0.28), at(long + 0.04), r * 1.35, { seg: 8, paint: 'patch' });
  k.rod(at(long + 0.04), at(long + 0.07), r * 0.7, { seg: 8, paint: 'soot' });
}

export function splinter(k) {
  const s = SIDE.splinter, H = wedge(k, s, () => 'patch');
  fittings(k, H, s, 17);
  for (const j of [1, 2]) plating(k, H, j, [-8, 13], { across: 1, salt: 40 + j, long: 2.6 });
  plating(k, H, 4, [-8, 13], { across: 2, salt: 44, long: 2.6 });
  panel(k, H, 0, [-5.5, 0], [0.08, 0.3], { rise: 0.14, paint: 'accent' });
  panel(k, H, 1, [1, 12], [0.02, 0.24], { rise: 0.16, paint: 'accent' });
  // The bow's bank: a low breech house on the deck, two rows of short barrels fanned from it.
  k.hull([[-4.4, 1.0, 0.35, 0.1, s * BEAM, 1.3], [-2.6, 1.55, 0.8, 0.3, s * BEAM, 1.4], [0.6, 1.55, 0.8, 0.3, s * BEAM, 1.4], [1.6, 1.0, 0.35, 0.1, s * BEAM, 1.4]], { section: 'belt', paint: 'dark' });
  for (let i = 0; i < 5; i++) stub(k, [s * (BEAM + (i - 2) * 0.68), 2.2, -3.6], (i - 2) * 0.15, 3.0, 0.24);
  for (let i = 0; i < 4; i++) stub(k, [s * (BEAM + (i - 1.5) * 0.7), 1.45, -4.4], (i - 1.5) * 0.12, 2.5, 0.22);
  // The flank's bank: barrels all along the chine, turned a little outward.
  [-6.4, -4.4, -2.4, -0.4, 1.6, 3.6, 5.6, 7.6, 9.6].forEach((z, i) => {
    let n = 0;
    while (n < LINE.length - 2 && z > LINE[n + 1][0]) n++;
    const [a, b] = [LINE[n], LINE[n + 1]], out = a[2] + ((b[2] - a[2]) * (z - a[0])) / (b[0] - a[0]);
    k.box([0.75, 0.75, 1.15], [s * (BEAM + out - 0.15), 0, z], { paint: 'dark', both: false, cut: 0.2 });
    stub(k, [s * (BEAM + out), 0, z], s * (0.4 + 0.015 * i), 1.95, 0.27);
  });
}

/** The great locks by which a side ship holds the Lancer, across the gap between them. */
export function lock(k, s) {
  for (const z of [-0.6, 7.6]) {
    k.box([2.7, 0.9, 1.5], [s * 2.55, 0, z], { paint: 'dark', both: false, cut: 0.22 });
    k.box([0.7, 2.1, 2.1], [s * 1.6, 0, z], { paint: 'metal', both: false, cut: 0.22 });
    k.box([0.5, 1.6, 2.1], [s * 3.55, 0, z], { paint: 'metal', both: false, cut: 0.18 });
    lamp(k, [1.0, 0.1, 0.3], [s * 2.6, 0.48, z]);
  }
}
