// The Prism redesigned: three warships locked round one great lance. Each is drawn in the places it takes when locked, so
// the locked ship is the three of them at one transform. A unit is 10 of the world's, forward -z, up +y.
// - The Lancer: a long needle, its bow forked into the two rails of the lance.
// - The Guard: broad, two cheeks of thick mirror armour in a V, joined under the Lancer; its back is bare.
// - The Splinter: a flat gunship clamped over the Lancer's stern, short barrels all along it; its wings shut the Guard's
//   bare back.
import * as THREE from 'three';
import { BOTH, engine, hullOf, lamp, loft, panel, plating, quads, ring, skin, vent } from '../ironmaw-look/parts.js';

export const LANCE_TIP = -20;
const SHARE = [0.45, 0.45, 0.45, 0.4];
/** A hull of `ring` sections ([z, half width, top, bottom]) with its middle at height `y`. */
const slung = (k, y, stations, o) => loft(k, stations.map(([z, w, t, b]) => [z, ring(w, t, b, SHARE).map(([px, py]) => [px, py + y])]), o);

export function lancer(k) {
  const H = hullOf(k, [[-8, 0.9, 0.7, 0.7], [-3, 1.45, 1.35, 1.3], [6, 1.7, 1.5, 1.4], [11, 1.55, 1.35, 1.25], [13, 1.15, 0.95, 0.9]], SHARE, { paint: () => 'patch', ends: ['soot', 'dark'] });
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

/** The Guard's cheek, `s` its side: the plan of its mirrored face runs from its point out to its shoulder. */
export const CHEEK = { point: [1.7, -10], shoulder: [7.3, -2.8] };
export function guard(k) {
  const [px, pz] = CHEEK.point, [qx, qz] = CHEEK.shoulder;
  for (const s of [1, -1]) {
    const sec = (z, x0, x1, t, b) => [z, [[x0, t], [x1 - 0.35, t], [x1, t * 0.5], [x1, -b * 0.5], [x1 - 0.35, -b], [x0, -b]].map(([x, y]) => [s * x, y])];
    const C = loft(k, [sec(pz, px, px + 0.35, 0.7, 0.8), sec(-6, 1.85, 4.45, 1.75, 1.95), sec(qz, 2.0, qx - 0.1, 2.0, 2.2), sec(3.2, 2.0, 6.6, 1.75, 1.95)], { paint: (j) => (j === 2 ? 'dark' : 'patch'), ends: ['dark', 'soot'] });
    plating(k, C, s > 0 ? 0 : 4, [-6, 3], { across: 2, salt: 31, long: 2.4 });
    plating(k, C, s > 0 ? 2 : 2, [-2.6, 3], { across: 1, salt: 33, long: 2 });
    panel(k, C, 0, [-2.4, 1.6], [0.62, 0.86], { rise: 0.18, paint: 'accent' });
    // Its flank: two thick strakes over a dark trench. Its back: a raised armoured spine.
    for (const [u0, u1, paint, rise] of [[0.06, 0.34, 'body', 0.28], [0.38, 0.62, 'soot', 0.1], [0.66, 0.94, 'body', 0.28]]) panel(k, C, 2, [-2.5, 3], [u0, u1], { rise, paint });
    for (const [z0, z1] of [[-5.4, -3.4], [-3.2, -0.4], [-0.2, 2.8]]) panel(k, C, s > 0 ? 0 : 4, [z0, z1], [0.3, 0.55], { rise: 0.35, paint: 'dark' });
    // The frame the mirrors hang on, standing proud of the face.
    const along = [qx - px, qz - pz], long = Math.hypot(...along);
    for (const u of [0.18, 0.5, 0.82]) {
      const at = (out) => [s * (px + along[0] * u + (along[1] / long) * out), -0.1, pz + along[1] * u - (along[0] / long) * out];
      k.rod(at(-0.4), at(0.5), 0.34, { seg: 8, paint: 'dark' });
    }
    // Its bare back: an open frame, its tanks, pipes and core to be seen.
    for (const x of [2.3, 3.7, 5.1, 6.4]) k.box([0.22, 3.5, 0.5], [s * x, -0.1, 3.45], { paint: 'metal', both: false, cut: 0.05 });
    for (const y of [1.45, -1.65]) k.box([4.5, 0.26, 0.5], [s * 4.35, y, 3.45], { paint: 'dark', both: false, cut: 0.05 });
    for (const [x, y, r] of [[3.0, 0.55, 0.52], [3.0, -0.75, 0.52], [5.75, -0.2, 0.62]]) { k.rod([s * x, y, 2.9], [s * x, y, 4.3], r, { seg: 10, paint: 'patch' }); k.rod([s * x, y, 4.3], [s * x, y, 4.6], r * 0.55, { seg: 8, paint: 'metal' }); }
    for (const [a, b] of [[[3.0, 1.1, 3.9], [5.75, 0.45, 3.9]], [[3.0, -1.3, 3.9], [5.75, -0.85, 3.9]], [[3.6, 0.55, 3.8], [4.4, -0.1, 3.8]]]) k.rod([s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], 0.13, { seg: 6, paint: 'metal' });
    lamp(k, [0.5, 0.5, 0.1], [s * 4.4, -0.2, 3.5]);
    for (const y of [0.8, -0.95]) engine(k, [s * 4.45, y, 3.6], 0.4);
  }
  // The yoke: the two cheeks' one keel, under the Lancer, with its struts.
  slung(k, -2.2, [[-5.5, 1.5, 0.3, 0.35], [-3.5, 2.2, 0.55, 0.65], [2, 2.2, 0.55, 0.65], [3.2, 1.6, 0.3, 0.4]], { paint: (j) => (j === 4 || j === 5 ? 'dark' : 'patch'), ends: ['dark', 'soot'] });
  for (const z of [-3, 1.2]) k.box([4.4, 0.45, 0.8], [0, -2.0, z], { paint: 'dark', both: false, cut: 0.1 });
}

/** The Guard's mirrors: thick silver slabs on the cheeks' faces, each tilted a little from the next. */
export function mirrors() {
  const out = [], [px, pz] = CHEEK.point, [qx, qz] = CHEEK.shoulder;
  const along = new THREE.Vector2(qx - px, qz - pz), long = along.length();
  along.divideScalar(long);
  for (const s of [1, -1]) {
    // Each slab: where it sits along the face, how long and tall, and its own small tilt.
    for (const [u, w, h, yaw, pitch] of [[0.17, 0.3, 2.5, 0.06, 0.05], [0.49, 0.32, 4.1, -0.02, -0.07], [0.83, 0.32, 4.7, -0.07, 0.04]]) {
      const half = (w * long) / 2 - 0.07, y = h / 2, c = 0.55;
      const shape = new THREE.Shape([[-half + c, -y], [half - c, -y], [half, -y + c], [half, y - c], [half - c, y], [-half + c, y], [-half, y - c], [-half, -y + c]].map(([a, b]) => new THREE.Vector2(a, b)));
      const g = new THREE.ExtrudeGeometry(shape, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.14, bevelSegments: 1 }).translate(0, 0, -0.11);
      // The face's outward way, forward and out; the slab's own x runs along the face.
      const n = new THREE.Vector3(s * along.y, 0, -along.x), t = new THREE.Vector3(0, 1, 0).cross(n);
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw * s, 0)));
      g.applyMatrix4(new THREE.Matrix4().makeBasis(t, new THREE.Vector3(0, 1, 0), n));
      g.translate(s * (px + along.x * long * u) + n.x * 0.55, -0.1, pz + along.y * long * u + n.z * 0.55);
      out.push(g);
    }
  }
  return out;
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
  // Its spine, over the Lancer's stern, and on the spine's face the drum: a fan of nine short barrels in two rows.
  const H = slung(k, 2.35, [[1.4, 2.3, 0.75, 0.55], [3.6, 2.6, 1.1, 0.65], [10.4, 2.6, 1.1, 0.65], [13, 1.8, 0.75, 0.5]], { paint: () => 'patch', ends: ['soot', 'dark'] });
  skin(k, H, [[1.6, 6.2], [6.35, 10.3]], { salt: 17, across: [2, 1, 1, 1, 1], long: 2.2, faces: [0, 1, 2] });
  for (const j of BOTH[1]) panel(k, H, j, [3.8, 10], [0.25, 0.75], { rise: 0.15, paint: 'accent' });
  k.box([4.2, 1.5, 1.0], [0, 2.4, 1.1], { paint: 'dark', both: false, cut: 0.3 });
  for (let i = 0; i < 5; i++) stub(k, [(i - 2) * 0.85, 2.85, 0.8], (i - 2) * 0.17, 2.4);
  for (let i = 0; i < 4; i++) stub(k, [(i - 1.5) * 0.9, 1.95, 0.8], (i - 1.5) * 0.14, 1.9, 0.22);
  // Its wings, out past the Guard's shoulders: they shut the Guard's back, and carry three barrels each.
  for (const s of [1, -1]) {
    const sec = (x, z0, z1, t, b) => ({ x, z0, z1, t, b });
    const root = sec(1.6, 4.9, 11.2, 1.1, -0.35), mid = sec(6.6, 4.9, 10.2, 0.85, -0.35), tip = sec(9.2, 6.2, 9.0, 0.5, -0.05);
    const face = [root, mid, tip], quad = (a, b) => {
      const p = (c, z, y) => [s * c.x, y, z];
      const v = [[p(a, a.z0, a.t), p(a, a.z1, a.t), p(b, b.z1, b.t), p(b, b.z0, b.t)], [p(a, a.z0, a.b), p(b, b.z0, b.b), p(b, b.z1, b.b), p(a, a.z1, a.b)],
        [p(a, a.z0, a.b), p(a, a.z0, a.t), p(b, b.z0, b.t), p(b, b.z0, b.b)], [p(a, a.z1, a.b), p(b, b.z1, b.b), p(b, b.z1, b.t), p(a, a.z1, a.t)]];
      return s > 0 ? v : v.map((q) => [...q].reverse());
    };
    quads(k, [...quad(face[0], face[1]), ...quad(face[1], face[2])], 'patch');
    const end = [[s * tip.x, tip.b, tip.z0], [s * tip.x, tip.t, tip.z0], [s * tip.x, tip.t, tip.z1], [s * tip.x, tip.b, tip.z1]];
    quads(k, [s > 0 ? end.reverse() : end], 'dark');
    for (const [x0, x1] of [[2.6, 4.4], [4.6, 6.4]]) k.box([x1 - x0, 0.18, 3.6], [s * (x0 + x1) / 2, 1.08, 7.6], { paint: x0 > 3 ? 'body' : 'dark', both: false, cut: 0.05 });
    k.box([1.3, 0.3, 2.2], [s * 7.4, 0.9, 7.6], { paint: 'accent', both: false, cut: 0.05 });
    for (const [x, z, yaw] of [[7.0, 5.4, 0.06], [7.95, 5.9, 0.14], [8.8, 6.5, 0.24]]) stub(k, [s * x, 0.35, z], s * yaw, 2.6, 0.24);
    k.box([1.7, 1.3, 5.6], [s * 2.35, 1.35, 8], { paint: 'patch', both: false, cut: 0.25 });
    // A gun pod under each wing's root, short-barrelled like the rest.
    k.box([1.5, 0.9, 3.2], [s * 3.2, -0.85, 8.6], { paint: 'dark', both: false, cut: 0.25 });
    engine(k, [s * 2.3, 2.35, 12.4], 0.6);
    engine(k, [s * 5.2, 0.35, 10.6], 0.66);
    // The hooks by which it holds the Guard's back.
    k.box([1.2, 0.6, 2.2], [s * 5.2, 1.4, 4.4], { paint: 'dark', both: false, cut: 0.18 });
    k.box([1.5, 1.0, 0.8], [s * 5.2, 1.2, 3.2], { paint: 'metal', both: false, cut: 0.2 });
  }
  k.box([4.4, 0.5, 6.2], [0, 1.75, 8], { paint: 'dark', both: false, cut: 0.12 });
  for (let i = 0; i < 6; i++) lamp(k, [0.08, 0.14, 0.26], [2.62, 2.5, 5 + i * 0.55]);
  vent(k, [0, 3.48, 8.8], { w: 2.2, l: 2.4 });
}

/** Half of the yoke (`side` 1 the right's) by which the Guard locks over the Lancer: it swings up on its hinge to let go. */
export const HINGE = [2.9, 2.0];
export function clamp(k, side) {
  k.box([3.1, 0.75, 3.8], [side * 1.55, 2.2, -2.4], { paint: 'patch', both: false, cut: 0.22 });
  for (const z of [-3.7, -2.4, -1.1]) k.box([2.2, 0.2, 0.7], [side * 1.5, 2.62, z], { paint: 'dark', both: false, cut: 0.06 });
  k.box([1.1, 1.0, 4.2], [side * HINGE[0], HINGE[1] - 0.1, -2.4], { paint: 'dark', both: false, cut: 0.22 });
  lamp(k, [0.5, 0.12, 0.6], [side * HINGE[0], 2.45, -2.4]);
}
