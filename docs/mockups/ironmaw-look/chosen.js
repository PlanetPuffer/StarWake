// The Ironmaw the owner chose: a broad, low breaker's dock whose bow splits left and right (`s.act`, 0 shut to 1 open),
// with a blade launcher sunk into each flank: a rail that turns to lay its shot, a rack of small cutting blades in a bay
// behind it, and a shuttle that drops them into the rail. A unit is 10 of the world's, forward -z.
import * as THREE from 'three';
import { BOTH, bridge, cell, engine, frame, gear, hullOf, innards, lamp, loft, panel, plating, railgun, shear, skin, socket, TAU, throat, vent } from './parts.js';

/** A blade's radius: 7 of the world's across (the player's ship is 4.6), so its cutters read in flight. */
export const BLADE = 0.35;
/** A launcher (`s` 1 the right's, -1 the left's): the post its rail turns on, how far ahead of it the muzzle is, how far
 *  the rail toes out at rest, where its queue of blades lies along the rail, and the rack's blades, in the order taken. */
export const RAIL = { pivot: (s) => [s * 5.6, 0, 0.7], muzzle: -4.3, rest: 0.1, queue: [-2.6, -1.75, -0.9] };
export const RACK = [2.15, 3.0, 3.85].flatMap((z) => [0.86, 0, -0.86].map((y) => [y, z]));
export const rackAt = (s, i) => [s * 5.35, ...RACK[i]];

/** A plate, its outline in the y-z plane as [radius in blade radii, angle] about `c`, `thick` through. */
function slab(k, c, outline, thick, paint) {
  const shape = new THREE.Shape(outline.map(([r, a]) => new THREE.Vector2(Math.cos(a) * r * BLADE, Math.sin(a) * r * BLADE)));
  k.other(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2).rotateY(Math.PI / 2).translate(...c), paint);
}
const THIRD = TAU / 3;
/** The three cutting edges, apart, so a film can run them hot. */
export function bladeEdges(k, c, paint = 'patch') {
  for (let i = 0; i < 3; i++) slab(k, c, [[0.74, i * THIRD - 0.12], [1.15, i * THIRD + 0.86], [0.99, i * THIRD + 0.9], [0.6, i * THIRD + 0.02]], 0.19, paint);
}
/** A blade: three heavy hooked cutters on a thick hub, deep gaps between them, dark steel. */
export function blade(k, c, { edges = true, hub = true } = {}) {
  for (let i = 0; i < 3; i++) slab(k, c, [[0.28, i * THIRD - 0.45], [0.74, i * THIRD - 0.12], [1.13, i * THIRD + 0.85], [0.58, i * THIRD + 0.55], [0.28, i * THIRD + 0.75]], 0.14, 'dark');
  if (edges) bladeEdges(k, c);
  if (hub) bladeHub(k, c);
}
export function bladeHub(k, c) {
  k.rod([c[0] - 0.12, c[1], c[2]], [c[0] + 0.12, c[1], c[2]], 0.36 * BLADE, { seg: 6, paint: 'soot' });
}

/** The rail, pointing ahead of its post: two armoured guides the blade runs between, open outward, a yoke at the muzzle. */
export function rail(k, s) {
  const [x, y, z] = RAIL.pivot(s), ahead = z + RAIL.muzzle;
  for (const up of [1, -1]) k.rod([x, y + up * 0.48, z], [x, y + up * 1.38, z], 0.42, { seg: 10, paint: 'dark' }); // its post, clear of the blades
  for (const up of [1, -1]) {
    k.box([0.8, 0.44, 4.45], [x, y + up * 0.66, z - 1.93], { paint: 'dark', both: false, cut: 0.12 });
    k.box([0.44, 0.16, 4.1], [x + s * 0.12, y + up * 0.42, z - 2.05], { paint: 'soot', both: false, cut: 0 });
    k.box([1.0, 0.52, 0.6], [x, y + up * 0.7, ahead + 0.42], { paint: 'dark', both: false, cut: 0.14 });
    for (const d of [1.3, 2.4, 3.5]) k.box([0.98, 0.54, 0.3], [x, y + up * 0.66, ahead + d], { paint: 'soot', both: false, cut: 0.07 });
  }
  k.box([0.24, 1.05, 4.0], [x - s * 0.42, y, z - 1.8], { paint: 'dark', both: false, cut: 0.04 });
  lamp(k, [0.16, 0.1, 0.4], [x + s * 0.42, y + 0.86, z - 0.3]);
}
/** The shuttle: a small clawed carriage, about the blade it holds. */
export function shuttle(k, s) {
  k.box([0.2, 0.48, 0.56], [-s * 0.3, 0, 0], { paint: 'accent', both: false, cut: 0.07 });
  for (const up of [1, -1]) k.box([0.48, 0.12, 0.42], [-s * 0.11, up * 0.42, 0], { paint: 'metal', both: false, cut: 0.03 });
}

/** The launcher's bay, let into the flank: an armoured brow and sill that run back onto the deck and keel, so the bay
 *  is a swelling of the hull's own armour, with stout ends and the rack's cradle. */
function bay(k, s) {
  // `up` 1 the brow, -1 the sill: its mouth's edge, its outer face, a long chamfer, and its root on the hull.
  const lip = (z, out, up) => [z, [[4.6, 1.45], [out - 0.18, 1.45], [out, 1.63], [out, 1.92], [out - 0.55, 2.22], [3.7, 2.04]].map(([x, y]) => [s * x, up * y])];
  for (const up of [1, -1]) {
    const L = loft(k, [lip(-3.6, 5.35, up), lip(-1.5, 6.35, up), lip(4.6, 6.35, up), lip(5.6, 5.9, up)], { paint: () => 'patch' });
    panel(k, L, 2, [-1.3, 4.4], [0.12, 0.88], { rise: 0.08, paint: 'body' });
    for (const [a, b] of [[-1.3, 1.3], [1.5, 4.4]]) panel(k, L, 3, [a, b], [0.12, 0.88], { rise: 0.09, paint: 'patch' });
  }
  for (const up of [1, -1]) k.box([1.1, 0.92, 0.34], [s * 5.55, up * 1.01, 1.5], { paint: 'dark', both: false, cut: 0.1 }); // the feed's port between
  k.box([1.1, 2.92, 0.34], [s * 5.55, 0, 4.6], { paint: 'dark', both: false, cut: 0.1 });
  k.box([0.08, 2.9, 2.9], [s * 5.04, 0, 3.05], { paint: 'soot', both: false, cut: 0 }); // the magazine's dark, the stock's edges pale against it
  for (const z of [2.575, 3.425, 4.3]) k.box([0.46, 2.9, 0.09], [s * 5.22, 0, z], { paint: 'dark', both: false, cut: 0.02 }); // the magazine's dividers
  k.box([0.24, 0.18, 4.8], [s * 5.12, 1.33, 0.5], { paint: 'dark', both: false, cut: 0.02 }); // the shuttle's track
  for (let i = 0; i < 4; i++) lamp(k, [0.12, 0.08, 0.2], [s * 6.0, 1.45, 2.0 + i * 0.7]);
}

/** `loaded` false leaves off the rails and the racks' blades, for a film that works them itself. */
export function version2(k, { loaded = true } = {}) {
  const SHARE = [0.64, 0.66, 0.66, 0.72], G = 0.07;
  const H = hullOf(k, [[-3.6, 5.0, 1.7, 1.8], [1, 5.0, 1.8, 1.9], [9, 5.0, 1.8, 1.9], [12.8, 4.7, 1.5, 1.6]], SHARE, { paint: () => 'patch', ends: ['soot', 'dark'] });
  skin(k, H, [[-3.5, 2.6], [2.75, 7.8], [7.95, 12.7]], { salt: 5, faces: [0, 1, 3, 4], across: [3, 1, 1, 1, 3], long: 2.3 });
  for (const j of BOTH[2]) panel(k, H, j, [-3.5, 4.4], [0.04, 0.96], { rise: 0.03, paint: 'soot' }); // the launcher's bay
  for (const j of BOTH[1]) panel(k, H, j, [6.2, 11.4], [0.62, 0.84], { rise: 0.12, paint: 'accent' });
  throat(k, [0, 0, -3.6], 3.2, 1.15, { ring: 'slot' });

  // The two blades of the bow: each a long wedge of armour with the dock's wall inside it.
  for (const s of [1, -1]) {
    k.move([s * 4.3, 0, -3.6], (st) => ({ turn: [0, -s * 0.2 * st.act, 0], slide: [s * 1.5 * st.act, 0, 0] }), () => {
      const blade = (o, t, b) => [[G, t], [0.62 * o, t], [o, 0.6 * t], [o, -0.62 * b], [0.72 * o, -b], [G, -b]].map(([x, y]) => [s * x, y]);
      const B = loft(k, [[-13, blade(0.5, 0.6, 0.65)], [-10.8, blade(2.5, 1.2, 1.3)], [-7.6, blade(4.1, 1.55, 1.65)], [-3.7, blade(5.0, 1.7, 1.8)]], { paint: (j) => (j === 5 || j === 2 ? 'soot' : 'patch') });
      for (const [j, a] of [[0, 2], [1, 1], [3, 1], [4, 2]]) plating(k, B, j, [-12, -3.8], { across: a, salt: j + 60 + (s > 0 ? 0 : 1), long: 2.6 });
      // Its flank: two strakes of thick plate over a deep dark trench, strutted across.
      for (const [z0, z1] of [[-11.9, -9.3], [-9.15, -6.5], [-6.35, -3.8]]) for (const [u0, u1] of [[0.02, 0.3], [0.72, 0.98]]) panel(k, B, 2, [z0, z1], [u0, u1], { rise: 0.24, paint: 'patch' });
      for (const z of [-10.6, -8.2, -6.6, -5.0]) panel(k, B, 2, [z, z + 0.24], [0.3, 0.72], { rise: 0.15, paint: 'metal' });
      panel(k, B, 1, [-9.4, -4.4], [0.3, 0.7], { rise: 0.14, paint: 'accent' });
      panel(k, B, 0, [-10, -5.2], [0.54, 0.66], { rise: 0.15, paint: 'soot' });
      for (const y of [0.95, -1.05]) shear(k, [s * -0.12, y * 0.6, -12.7], [s * -0.12, y, -3.9], [0.3, 0.3], 2);
      innards(k, (u, z) => { const k2 = Math.min(1, 0.5 + (z + 13) / 11); return [s * G, (u - 0.5) * 2.6 * k2, z]; }, [-s, 0, 0], [-11.4, -3.8], { n: 3 });
    }, { far: true });
  }

  for (const s of [1, -1]) {
    bay(k, s);
    if (loaded) {
      const [px, , pz] = RAIL.pivot(s), c = Math.cos(RAIL.rest), n = Math.sin(RAIL.rest) * s;
      k.turned(([x, y, z]) => [px + (x - px) * c + (z - pz) * -n, y, pz + (x - px) * n + (z - pz) * c], () => { rail(k, s); blade(k, [px, 0, pz + RAIL.queue[0]]); });
      RACK.forEach((_, i) => blade(k, rackAt(s, i)));
    }

    // The flank aft of the launcher: a belt of thick armour; in its bays the gears and sockets, shuttered to a slot.
    const belt = (z0, z1, y0, y1, paint, out = 5.78, end = out) => loft(k, [[z0, rect(s, out, y0, y1)], [z1, rect(s, end, y0, y1)]], { paint: () => paint, ends: [paint, paint] });
    for (const [y0, y1] of [[1.08, 1.5], [-1.5, -1.08]]) { belt(5.7, 12.5, y0, y1, 'body'); belt(12.5, 13.5, y0, y1, 'patch', 5.78, 5.05); }
    for (const [z0, z1] of [[5.9, 8.6], [9.4, 10.9]]) k.box([0.08, 0.2, z1 - z0], [s * 5.8, 1.29, (z0 + z1) / 2], { paint: 'accent', both: false, cut: 0 });
    for (const [z0, z1] of [[5.7, 5.98], [8.02, 8.28], [10.32, 10.58], [12.4, 12.6]]) belt(z0, z1, -1.08, 1.08, 'body');
    for (const z of [7.0, 9.3, 11.5]) {
      k.box([0.06, 2.16, 2.04], [s * 5.02, 0, z], { paint: 'soot', both: false, cut: 0 });
      for (const [y0, y1] of [[0.11, 1.08], [-1.08, -0.11]]) belt(z - 1.02, z + 1.02, y0, y1, 'patch', 5.68);
    }
    gear(k, [s * 4.8, 0, 7.0], [s, 0, 0], 0.55);
    if (s > 0) { gear(k, [4.8, 0, 9.3], [1, 0, 0], 0.55); socket(k, [4.8, 0, 11.45], [1, 0, 0], 0.55); }
    else { socket(k, [-4.8, 0, 9.3], [-1, 0, 0], 0.55); for (let i = 0; i < 5; i++) k.box([0.5, 0.18, 1.7], [-5.2, -0.72 + i * 0.36, 11.45], { paint: i % 2 ? 'metal' : 'dark', both: false, cut: 0.03 }); }
  }

  // The deck: the shock machine aft in its own well, the gun on its barbette, the cells in coamed rows, the island.
  const well = frame([0, 1.78, 10.4], [0, 1, 0]);
  for (const [a, b, w, l] of [[1.35, 0, 0.4, 3.1], [-1.35, 0, 0.4, 3.1], [0, 1.35, 2.3, 0.4], [0, -1.35, 2.3, 0.4]]) k.box([w, 0.75, l], well.to(a, 0, 0.3).map((v, i) => (i === 2 ? v + b : v)), { paint: 'body', both: false, cut: 0.14 });
  socket(k, [0, 1.78, 10.4], [0, 1, 0], 0.75);
  k.hull([[-3.2, 0.9, 0.35, 0.2, 0, 1.75], [-2.2, 1.7, 0.75, 0.2, 0, 1.75], [0.6, 1.7, 0.75, 0.2, 0, 1.75], [1.4, 1.0, 0.35, 0.2, 0, 1.75]], { section: 'belt', paint: 'body' });
  // The gun, let down into an armoured barbette in the deck's own colour.
  railgun(k, [0, 1.55, -0.8], { long: 7, light: 'dark', mid: 'dark' });
  for (const s of [1, -1]) {
    const wall = loft(k, [[-3.2, rect(s, 2.0, 1.7, 1.95, 1.55)], [-2.2, rect(s, 2.35, 1.7, 2.75, 1.7)], [0.8, rect(s, 2.35, 1.7, 2.75, 1.7)], [1.8, rect(s, 2.1, 1.7, 2.0, 1.6)]], { paint: () => 'patch' });
    panel(k, wall, 0, [-2.0, 0.6], [0.1, 0.9], { rise: 0.08, paint: 'dark' });
  }
  for (const z of [2.7, 4.6, 6.5]) for (const x of [1.3, -1.3]) cell(k, [x, 1.82, z]);
  k.fin([[0, -1.9], [1.9, -0.6], [1.9, 1.5], [0, 2.1]], 0.9, [3.0, 1.5, 8.2], 0, { paint: 'patch', both: false });
  bridge(k, [3.0, 3.3, 8.3], { s: 1.0 });
  for (let i = 0; i < 6; i++) k.box([1.7, 0.16, 0.2], [-2.8, 1.82, 7.3 + i * 0.46], { paint: 'dark', both: false, cut: 0.03 });
  for (const s of [1, -1]) for (const x of [1.0, 2.85]) engine(k, [s * x, -0.1, 13.2], 0.8);
  for (const z of [0.5, 4.5]) vent(k, [z < 2 ? 1.6 : -1.6, -1.98, z], { w: 1.8, l: 2.2 });
}
const rect = (s, out, y0, y1, inn = 4.9) => [[inn, y0], [out - 0.14, y0], [out, y0 + 0.14], [out, y1 - 0.14], [out - 0.14, y1], [inn, y1]].map(([x, y]) => [s * x, y]);
