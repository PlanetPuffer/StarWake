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
  for (const [z, x, h] of [[-15.2, 1.38, 1.7], [-11.6, 1.55, 2.2]]) for (const s of [1, -1]) k.box([0.24, h, 0.7], [s * x, 0, z], { paint: 'dark', both: false, cut: 0.05 }); // the collars closed round
  k.rod([0, 0, -8.9], [0, 0, -7.9], 0.42, { r1: 0.62, seg: 8, paint: 'metal' });
  k.fin([[0, -1.4], [2.1, 1.2], [2.1, 2.6], [0, 3.6]], 0.34, [0, 1.4, 8.6], 0, { paint: 'patch', both: false });
  k.fin([[0, -0.8], [1.1, 0.4], [1.1, 1.4], [0, 1.8]], 0.3, [0, 1.3, -1.6], 0, { paint: 'body', both: false });
  for (let i = 0; i < 6; i++) lamp(k, [0.06, 0.1, 0.22], [1.74, 0.5, 3 + i * 0.5]);
  for (const s of [1, -1]) {
    for (let i = 0; i < 7; i++) k.box([0.34, 0.2 + (i % 2) * 0.1, 0.55], [s * 0.85, 1.45, -4 + i * 0.85], { paint: i % 2 ? 'body' : 'dark', both: false, cut: 0.05 });
    k.rod([s * 0.5, 1.55, -5], [s * 0.5, 1.6, 1.4], 0.07, { seg: 6, paint: 'metal' });
  }
  for (const s of [1, -1]) engine(k, [s * 0.66, 0, 13], 0.62);
  // The lance's recoil gear and its feed: pistons above and below each rail's root, power lines from the hull into them.
  for (const s of [1, -1]) for (const up of [1, -1]) {
    k.rod([s * 0.85, up * 1.08, -9.4], [s * 0.85, up * 1.08, -7.2], 0.2, { seg: 8, paint: 'dark' });
    k.rod([s * 0.85, up * 1.08, -7.2], [s * 0.85, up * 1.0, -5.6], 0.11, { seg: 6, paint: 'metal' });
    for (const [a, b] of [[[0.55, 1.2, -5.6], [0.7, 1.55, -3.4]], [[0.7, 1.55, -3.4], [0.6, 1.6, -0.6]]]) k.rod([s * a[0], up * a[1], a[2]], [s * b[0], up * b[1], b[2]], 0.1, { seg: 6, paint: 'metal' });
    for (const z of [-4.8, -3.2, -1.6]) k.box([0.42, 0.24, 0.3], [s * 0.66, up * 1.5, z], { paint: 'dark', both: false, cut: 0.05 });
  }
  // The bays the engine pods come out of.
  for (const s of [1, -1]) k.box([0.1, 1.5, 5.4], [s * 1.68, -0.05, 8.2], { paint: 'soot', both: false, cut: 0 });
}

// What the Lancer carries folded away while locked, and puts out once it is free.
/** A radiator's hinge line, along the flank's lower edge. */
export const RADIATOR = { x: 1.76, y: -1.1 };
/** A radiator (`s` its side), drawn folded flat up the flank: a ribbed panel on two hinges, its pipes and hot tip. */
export function radiator(k, s) {
  const x = s * RADIATOR.x, y = RADIATOR.y;
  k.rod([x, y, -3.4], [x, y, 3.8], 0.13, { seg: 8, paint: 'metal' });
  for (const z of [-2.7, 3.0]) k.box([0.34, 0.34, 0.5], [x - s * 0.08, y, z], { paint: 'dark', both: false, cut: 0.06 });
  k.fin([[0.15, -3.2], [3.3, -1.6], [3.3, 2.6], [0.15, 3.6]], 0.11, [x, y, 0], 0, { paint: 'dark', both: false });
  for (let z = -1.3; z <= 2.5; z += 0.63) k.rod([x, y + 0.3, z], [x, y + 3.05, z], 0.09, { seg: 6, paint: 'metal' });
  k.box([0.24, 0.24, 4.3], [x, y + 3.3, 0.5], { paint: 'accent', both: false, cut: 0.06 });
}
/** Where an engine pod lies stowed inside the hull, and how far out it goes (`s` its side). */
export const POD = { stowed: 0.75, out: 3.5, y: -0.1 };
/** An engine pod, about its own middle line: an armoured nacelle with an intake ahead and a bell astern. */
export function pod(k) {
  const SHARE = [0.45, 0.45, 0.45, 0.4];
  const H = loft(k, [[5.2, 0.45, 0.45, 0.45], [6.4, 0.82, 0.8, 0.8], [9.8, 0.85, 0.82, 0.82], [11.3, 0.66, 0.64, 0.64]].map(([z, w, t, b]) => [z, ring(w, t, b, SHARE)]), { paint: () => 'patch', ends: ['soot', 'dark'] });
  skin(k, H, [[6.5, 9.7]], { salt: 23, across: [1, 1, 1, 1, 1], long: 1.6 });
  for (const j of BOTH[2]) panel(k, H, j, [6.6, 9.6], [0.3, 0.7], { rise: 0.12, paint: 'soot' });
  panel(k, H, 0, [7, 9.2], [0.2, 0.8], { rise: 0.14, paint: 'accent' });
  k.rod([0, 0, 4.7], [0, 0, 5.3], 0.56, { seg: 8, paint: 'metal' });
  k.fin([[0, 8.6], [1.1, 9.9], [1.1, 10.9], [0, 10.9]], 0.18, [0, 0.75, 0], 0, { paint: 'body', both: false });
  engine(k, [0, 0, 11.3], 0.6);
}
/** One unit of a pod's strut, from the middle line outward along +x: stretched to reach. */
export function strut(k) {
  for (const z of [6.9, 9.3]) k.box([1, 0.3, 0.8], [0.5, 0, z], { paint: 'dark', both: false, cut: 0 });
  k.rod([0, 0.24, 8.1], [1, 0.24, 8.1], 0.13, { seg: 6, paint: 'metal' });
}
/** The bridge, on its lift: a stepped tower with its ports and masts, drawn standing. */
export function tower(k) {
  const SHARE = [0.3, 0.3, 0.3, 0.3];
  const step = (y, z0, z1, w, h, paint) => loft(k, [[z0, ring(w * 0.7, h, h, SHARE)], [z0 + 0.6, ring(w, h, h, SHARE)], [z1, ring(w, h, h, SHARE)]].map(([z, r]) => [z, r.map(([px, py]) => [px, py + y])]), { paint: () => paint, ends: ['dark', 'dark'] });
  step(1.55, 2.4, 5.6, 1.0, 0.35, 'patch');
  step(2.15, 2.9, 5.0, 0.7, 0.3, 'dark');
  step(2.75, 2.6, 4.7, 1.05, 0.3, 'patch');
  for (let i = 0; i < 6; i++) lamp(k, [0.18, 0.1, 0.06], [(i - 2.5) * 0.25, 2.82, 2.6]);
  for (const [x, h] of [[-0.5, 1.5], [0.4, 1.0]]) k.rod([x, 3.0, 4.2], [x, 3.0 + h, 4.5], 0.06, { seg: 5, paint: 'metal' });
  k.box([1.5, 0.14, 0.3], [0, 3.6, 4.35], { paint: 'metal', both: false, cut: 0 });
}

/** The Guard's cheek, `s` its side: the plan of its mirrored face runs from its point out to its shoulder. */
export const CHEEK = { point: [1.7, -10], shoulder: [7.3, -2.8] };
/** The cheek's sections, bow to stern: z, inner and outer x, height above and below. */
const SECTIONS = [[CHEEK.point[1], CHEEK.point[0], CHEEK.point[0] + 0.35, 0.7, 0.8], [-6, 1.85, 4.45, 1.75, 1.95],
  [CHEEK.shoulder[1], 2.0, CHEEK.shoulder[0] - 0.1, 2.0, 2.2], [3.2, 2.0, 6.6, 1.75, 1.95]];
const section = (s, [z, x0, x1, t, b]) => [[x0, t], [x1 - 0.35, t], [x1, t * 0.5], [x1, -b * 0.5], [x1 - 0.35, -b], [x0, -b]].map(([x, y]) => [s * x, y]);
export function guard(k) {
  for (const s of [1, -1]) {
    const C = loft(k, SECTIONS.map((c) => [c[0], section(s, c)]), { paint: (j) => (j === 2 ? 'dark' : 'patch'), ends: ['dark', 'soot'] });
    plating(k, C, s > 0 ? 0 : 4, [-6, 3], { across: 2, salt: 31, long: 2.4 });
    plating(k, C, 2, [-2.6, 3], { across: 1, salt: 33, long: 2 });
    plating(k, C, s > 0 ? 4 : 0, [-6, 3], { across: 2, salt: 35, long: 2 });
    panel(k, C, 0, [-2.4, 1.6], [0.62, 0.86], { rise: 0.18, paint: 'accent' });
    // Deck work on its back: armoured casings, hatches, two small gun houses, a mast, a row of ports and a pipe run.
    for (let i = 0; i < 9; i++) {
      const z = -5.4 + i * 0.95, x = 2.4 + (i % 3) * 0.55 + (z > -2.8 ? 0.5 : 0), y = z < -4 ? 1.75 : 2.0;
      k.box([0.5 + (i % 2) * 0.35, 0.22 + (i % 3) * 0.1, 0.6], [s * x, y, z], { paint: i % 3 ? 'dark' : 'body', both: false, cut: 0.05 });
    }
    for (const [x, z] of s > 0 ? [[4.6, -1.9]] : [[4.6, -1.9], [5.0, 1.4]]) {
      k.drum([s * x, z], [[1.85, 0.55, 0.55, 'dark'], [2.25, 0.48, 0.48, 'body'], [2.3, 0.01, 0.01, 'body']], { seg: 10, both: false });
      for (const d of [-0.16, 0.16]) k.rod([s * x + d, 2.18, z], [s * x + d, 2.18, z - 1.3], 0.08, { seg: 6, paint: 'metal' });
    }
    k.rod([s * 2.5, 1.9, 2.4], [s * 2.5, 3.5, 2.7], 0.06, { seg: 5, paint: 'metal' });
    // The inner wall, which faces the Lancer's berth: ribs, two conduit runs, cooling grilles and marker lamps, all
    // shallow enough to clear the Lancer locked in it.
    const wall = (z) => { let i = 0; while (i < SECTIONS.length - 2 && z > SECTIONS[i + 1][0]) i++; const [a, b] = [SECTIONS[i], SECTIONS[i + 1]]; return a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]); };
    for (let z = -5.6; z < 2.8; z += 1.2) k.box([0.1, 3.0, 0.22], [s * (wall(z) - 0.04), -0.05, z], { paint: 'body', both: false, cut: 0 });
    for (const y of [1.05, -0.75]) k.rod([s * (wall(-5.5) - 0.02), y, -5.5], [s * (wall(2.8) - 0.04), y, 2.8], 0.07, { seg: 6, paint: 'metal' });
    for (const z of [-3.8, -1.4, 1.0]) for (let i = 0; i < 5; i++) k.box([0.08, 0.09, 0.7], [s * (wall(z) - 0.03), -0.15 + i * 0.18, z], { paint: 'soot', both: false, cut: 0 });
    for (let i = 0; i < 7; i++) lamp(k, [0.05, 0.08, 0.14], [s * (wall(-4.4 + i) - 0.06), 0.85, -4.4 + i]);
    // Cooling grilles sunk in frames, and hatches with their rims.
    for (const [x, z, w, l] of [[3.2, -4.2, 0.9, 1.1], [5.6, -0.4, 1.0, 1.4]]) {
      const y = z < -4 ? 1.78 : 2.02;
      k.box([w + 0.24, 0.16, l + 0.24], [s * x, y, z], { paint: 'body', both: false, cut: 0.04 });
      k.box([w, 0.2, l], [s * x, y + 0.02, z], { paint: 'soot', both: false, cut: 0 });
      for (let i = 0; i < 6; i++) k.box([w, 0.1, 0.07], [s * x, y + 0.14, z - l / 2 + 0.1 + i * (l - 0.2) / 5], { paint: 'metal', both: false, cut: 0 });
    }
    for (const [x, z] of [[2.7, -1.1], [3.0, 1.7], [5.9, -2.2]]) {
      k.box([0.62, 0.14, 0.62], [s * x, 2.05, z], { paint: 'body', both: false, cut: 0.05 });
      k.box([0.44, 0.18, 0.44], [s * x, 2.07, z], { paint: 'dark', both: false, cut: 0.05 });
      k.box([0.22, 0.06, 0.08], [s * x, 2.19, z], { paint: 'metal', both: false, cut: 0 });
    }
    // The hydraulic arms by which the keel carries the cheek.
    for (const z of [-4.2, -0.9, 2.0]) {
      const foot = [s * 2.45, -3.05, z], head = [s * 4.5, -2.0, z], mid = foot.map((v, i) => v + (head[i] - v) * 0.58);
      k.rod(foot, mid, 0.27, { seg: 8, paint: 'dark' });
      k.rod(mid, head, 0.15, { seg: 8, paint: 'metal' });
      for (const [p, r] of [[foot, 0.34], [head, 0.28]]) k.rod([p[0], p[1], p[2] - 0.32], [p[0], p[1], p[2] + 0.32], r, { seg: 8, paint: 'body' });
    }
    // The core, bare at the back: what a shot from behind is for.
    k.rod([s * 4.45, -0.1, 2.9], [s * 4.45, -0.1, 4.45], 0.66, { seg: 12, paint: 'dark' });
    for (const [z, r] of [[3.95, 0.72]]) k.rod([s * 4.45, -0.1, z], [s * 4.45, -0.1, z + 0.1], r, { seg: 12, paint: 'fire' });
    k.rod([s * 4.45, -0.1, 4.45], [s * 4.45, -0.1, 4.52], 0.24, { seg: 12, paint: 'fire' });
    for (let i = 0; i < 6; i++) k.box([0.14, 0.14, 0.2], [s * 4.45 + Math.cos(i * Math.PI / 3) * 0.55, -0.1 + Math.sin(i * Math.PI / 3) * 0.55, 4.52], { paint: 'metal', both: false, cut: 0 });
    k.rod([s * 3.6, 2.12, -3.8], [s * 3.6, 2.12, 2.6], 0.09, { seg: 6, paint: 'metal' });
    for (let z = -3.4; z < 2.6; z += 1.2) k.box([0.3, 0.2, 0.18], [s * 3.6, 2.05, z], { paint: 'dark', both: false, cut: 0 });
    // Its flank: two thick strakes over a dark trench. Its back: a raised armoured spine.
    for (const [u0, u1, paint, rise] of [[0.06, 0.34, 'body', 0.28], [0.38, 0.62, 'soot', 0.1], [0.66, 0.94, 'body', 0.28]]) panel(k, C, 2, [-2.5, 3], [u0, u1], { rise, paint });
    for (const [z0, z1] of [[-5.4, -3.4], [-3.2, -0.4], [-0.2, 2.8]]) panel(k, C, s > 0 ? 0 : 4, [z0, z1], [0.3, 0.55], { rise: 0.35, paint: 'dark' });
    // Its bare back: an open frame, its tanks, pipes and core to be seen.
    for (const x of [2.3, 3.7, 5.1, 6.4]) k.box([0.22, 3.5, 0.5], [s * x, -0.1, 3.45], { paint: 'metal', both: false, cut: 0.05 });
    for (const y of [1.45, -1.65]) k.box([4.5, 0.26, 0.5], [s * 4.35, y, 3.45], { paint: 'dark', both: false, cut: 0.05 });
    for (const [x, y, r] of [[3.0, 0.55, 0.52], [3.0, -0.75, 0.52], [5.75, -0.2, 0.62]]) { k.rod([s * x, y, 2.9], [s * x, y, 4.3], r, { seg: 10, paint: 'patch' }); k.rod([s * x, y, 4.3], [s * x, y, 4.6], r * 0.55, { seg: 8, paint: 'metal' }); }
    for (const [a, b] of [[[3.0, 1.1, 3.9], [5.75, 0.45, 3.9]], [[3.0, -1.3, 3.9], [5.75, -0.85, 3.9]], [[3.6, 0.55, 3.8], [4.4, -0.1, 3.8]]]) k.rod([s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], 0.13, { seg: 6, paint: 'metal' });
    for (const y of [0.8, -0.95]) engine(k, [s * 4.45, y, 3.6], 0.4);
  }
  // A low bridge on the right cheek's back: two stepped decks, a band of lit ports, its masts.
  k.box([2.2, 0.55, 3.0], [4.9, 2.2, 0.9], { paint: 'patch', both: false, cut: 0.18 });
  k.box([1.7, 0.5, 2.1], [4.9, 2.68, 0.8], { paint: 'dark', both: false, cut: 0.14 });
  k.box([1.95, 0.18, 2.35], [4.9, 3.0, 0.8], { paint: 'body', both: false, cut: 0.06 });
  for (let i = 0; i < 5; i++) lamp(k, [0.2, 0.14, 0.06], [4.3 + i * 0.3, 2.7, -0.27]);
  for (let i = 0; i < 4; i++) lamp(k, [0.06, 0.12, 0.22], [5.77, 2.7, 0.1 + i * 0.45]);
  for (const [x, h] of [[4.4, 1.1], [5.4, 0.7]]) k.rod([x, 3.05, 1.5], [x, 3.05 + h, 1.7], 0.05, { seg: 5, paint: 'metal' });
  // The keel: one deep hull under the Lancer's berth, running from a chin ahead to the stern, that both cheeks grow from.
  const K = slung(k, -2.45, [[-8.6, 0.5, 0.25, 0.3], [-6, 2.1, 0.8, 0.85], [-2, 2.6, 0.8, 1.25], [3, 2.6, 0.8, 1.2], [5, 1.6, 0.6, 0.7]], { paint: () => 'patch', ends: ['dark', 'soot'] });
  skin(k, K, [[-6, -2.1], [-1.9, 3]], { salt: 41, across: [1, 1, 1, 1, 1], long: 2 });
  for (const j of BOTH[2]) panel(k, K, j, [-5, 3], [0.25, 0.75], { rise: 0.12, paint: 'soot' });
  k.fin([[0, -3.2], [-1.3, -0.6], [-1.3, 0.8], [0, 2.2]], 0.4, [0, -3.6, 0], 0, { paint: 'dark', both: false });
  for (const z of [-4.5, -1.5, 1.5]) for (const s of [1, -1]) k.box([0.5, 1.3, 0.9], [s * 2.15, -1.7, z], { paint: 'dark', both: false, cut: 0.12 }); // the frames into the cheeks
  for (let i = 0; i < 8; i++) for (const s of [1, -1]) lamp(k, [0.05, 0.07, 0.16], [s * 2.62, -2.3, -3 + i * 0.6]);
  for (const s of [1, -1]) for (const z of [-2.6, 0.4]) { // grilles in the keel's flanks
    k.box([0.14, 0.85, 1.7], [s * 2.58, -2.9, z], { paint: 'soot', both: false, cut: 0 });
    for (let i = 0; i < 6; i++) k.box([0.2, 0.85, 0.09], [s * 2.6, -2.9, z - 0.7 + i * 0.28], { paint: 'metal', both: false, cut: 0 });
  }
  for (const s of [1, -1]) engine(k, [s * 0.9, -2.5, 4.9], 0.5);
}

/** The Guard's mirrors: plates of polished steel fitted to the facets of each cheek's forward face, edge to edge with
 *  them, each very slightly crowned. A plate's `uv` is how far along the ship it lies and how high up its cheek's face (0
 *  its foot, 1 its head), so one reflection runs down the whole face. Returns the plates, their edges, and where their
 *  bolts go. */
export function mirrors() {
  const plates = [], edges = [], bolts = [];
  for (const s of [1, -1]) {
    for (let n = 0; n < 2; n++) {
      const a = section(s, SECTIONS[n]), b = section(s, SECTIONS[n + 1]), z0 = SECTIONS[n][0], z1 = SECTIONS[n + 1][0];
      for (let j = 1; j <= 3; j++) {
        {
          const u0 = 0.012, u1 = 0.988;
          const corner = (p, u) => new THREE.Vector3(a[p][0] + (b[p][0] - a[p][0]) * u, a[p][1] + (b[p][1] - a[p][1]) * u, z0 + (z1 - z0) * u);
          const out = corner(j + 1, 0.5).sub(corner(j, 0.5)).cross(corner(j, 1).sub(corner(j, 0))).normalize();
          const flip = out.x * s - out.z < 0;
          if (flip) out.negate();
          const NU = 6, NV = 4, point = (u, v) => {
            const at = u0 + (u1 - u0) * u;
            return corner(j, at).lerp(corner(j + 1, at), 0.03 + 0.94 * v).addScaledVector(out, 0.11 + 0.08 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v));
          };
          const pos = [], index = [], uv = [];
          for (let y = 0; y <= NV; y++) for (let x = 0; x <= NU; x++) {
            const p = point(x / NU, y / NV), at = u0 + (u1 - u0) * (x / NU), head = corner(1, at).y, foot = corner(4, at).y;
            pos.push(...p.toArray());
            uv.push(p.z, (p.y - foot) / (head - foot));
          }
          for (let y = 0; y < NV; y++) for (let x = 0; x < NU; x++) {
            const i = y * (NU + 1) + x, q = [i, i + 1, i + NU + 2, i, i + NU + 2, i + NU + 1];
            index.push(...q);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
          g.setIndex(index);
          g.computeVertexNormals();
          const mid = new THREE.Vector3().fromBufferAttribute(g.attributes.normal, Math.floor(pos.length / 6));
          if (mid.dot(out) < 0) {
            for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
            g.setIndex(index);
            g.computeVertexNormals();
          }
          plates.push(g);
          const corners = [point(0, 0), point(1, 0), point(1, 1), point(0, 1)];
          corners.forEach((c, i) => edges.push([c, corners[(i + 1) % 4]]));
          for (const v of [0.13, 0.87]) for (let u = 0.07, long = corners[0].distanceTo(corners[1]); u < 0.95; u += 0.55 / long) bolts.push(point(u, v).addScaledVector(out, 0.03));
        }
      }
    }
  }
  return { plates, edges, bolts };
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
  for (const s of [1, -1]) {
    for (let i = 0; i < 5; i++) k.box([0.5 + (i % 2) * 0.2, 0.22, 0.55], [s * 1.5, 3.5, 4 + i * 0.95], { paint: i % 2 ? 'dark' : 'patch', both: false, cut: 0.05 });
    for (let i = 0; i < 4; i++) k.box([0.6, 0.2, 0.45], [s * (3.4 + i * 1.0), 1.1, 5.7 + (i % 2) * 0.5], { paint: 'dark', both: false, cut: 0.04 });
    k.rod([s * 3.0, 1.15, 9.6], [s * 6.6, 1.0, 9.6], 0.08, { seg: 6, paint: 'metal' });
  }
  k.rod([0, 3.4, 11.6], [0, 5.0, 12], 0.07, { seg: 5, paint: 'metal' });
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
