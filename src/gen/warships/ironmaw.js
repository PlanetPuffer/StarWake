// The Ironmaw: a broad, low breaker's dock whose bow splits left and right over a furnace, with a blade launcher sunk
// into each flank, its railgun on a barbette in its back and its island to starboard (docs/superpowers/specs/
// 2026-12-24-four-bosses-design.md, §3 and §7). It is drawn with the ships' kit and flown as a kit boss
// (shipkit/bosses.js), its parts ships of their own on its mounts. Lengths here are its own drawing's: forward -z,
// up +y, its middle MID aft of the drawing's origin, REACH from that middle to its furthest corner.
import * as THREE from 'three';
import { part } from '../parts.js';
import { TAU, lerp, lights, loft, panel, plating } from './ringwork.js';

const DEG = Math.PI / 180;
export const REACH = 14.2;
const MID = 0.7;
/** A thrown blade's radius: 7 of the world's across at the tips of its cutters (your ship is 4.6). */
const BLADE = 0.35;
/** A launcher (`s` 1 the right's, -1 the left's): the post its rail turns on, how far ahead of it the muzzle is, how far
 *  the rail toes out at rest, where its queue of blades lies along the rail, and its rack's nine, in the order taken. */
/** A launcher, on its own mount in the flank: where it turns, how it lies at rest, and its blade in the mouth. */
export const LAUNCHER = Object.freeze({ pivot: (s) => [s * 5.6, 0, 0.7], rest: 0.1, queue: -2.6 });
export const MUZZLE = 4.3;       // its mouth is this far down its rail from where it turns
export const LAUNCHER_REACH = 4.7; // the launcher's size as a part: how far it reaches from where it turns
export const LAUNCHER_OUT = 1.9; // swung astern, or far up or down, it runs out this far on its arm
/** How far out on its arm (0 to 1) a launcher stands aimed `out` radians from dead ahead round its side and `pitch` up: astern or steeply, clear of its bay. */
export const launcherOut = (out, pitch) => Math.min(1, Math.max(0, (out - 1.2) / 0.5, (Math.abs(pitch) - 0.25) / 0.35));
const RACK = Object.freeze([2.15, 3.0, 3.85].flatMap((z) => [0.86, 0, -0.86].map((y) => [y, z])));
/** Its railgun: the trunnion its barrel tips about and how long it is, and how low it can be laid: under a close pilot circling its nose, clear of the bow. */
const RAIL = Object.freeze({ at: [0, 3.5, -0.8], long: 7, pitch: [-30 * DEG, 90 * DEG] });
/** The hinge each half of the bow swings on, how far it swings and how far it slides out, open. */
const BOW = Object.freeze({ at: (s) => [s * 4.3, 0, -3.6], turn: 0.2, slide: 1.5 });
/** How its halves stand parted, for its hit boxes (sim/ironmawfight.js): their turn, their slide, and where they hinge, fore and aft about its middle. */
export const BOW_SWING = Object.freeze({ turn: BOW.turn, slide: BOW.slide, hinge: -3.6 - MID });
const DECK = 1.9;
const SIDES = [1, -1];
const BOTH = [[0, 9], [1, 8], [2, 7], [3, 6], [4, 5]]; // a face of the trunk's right and the left's that mirrors it

const lamp = (k, size, at) => k.box(size, at, { paint: 'lamp', both: false, cut: 0 });
const box = (k, size, at, paint, cut = 0) => k.box(size, at, { paint, both: false, cut });
/** A ten-cornered section: flat deck, a shoulder slope, a side, a slope to a flat keel. Edges: 0 deck, 1 shoulder, 2 side, 3 under slope, 4 keel, then the left's. */
const section = (w, t, b, [deck, up, down, keel]) => {
  const r = [[deck * w, t], [w, up * t], [w, -down * b], [keel * w, -b]];
  return [[0, t], ...r, [0, -b], ...r.toReversed().map(([x, y]) => [-x, y])];
};
/** A six-cornered section of a belt on flank `s`, from `inner` out to `out`, `y0` to `y1`. */
const strip = (s, out, y0, y1, inner = 4.9) => [[inner, y0], [out - 0.14, y0], [out, y0 + 0.14], [out, y1 - 0.14], [out - 0.14, y1], [inner, y1]].map(([x, y]) => [s * x, y]);

/** A straight shear edge from `a` to `b` along z, in short lengths. */
function shear(k, a, b, r, n) {
  for (let i = 0; i < n; i++) {
    const [p, q] = [0.04, 0.96].map((t) => a.map((v, c) => lerp(v, b[c], (i + t) / n)));
    k.rod(p, q, r, { seg: 4, paint: 'patch' });
  }
}

/** A bow half's inner face, `p(u, z)` a point on it: two long channels with the furnace's heat in them under dark ribs. */
function innards(k, p, out, [z0, z1], n = 3) {
  const raise = (v, h) => v.map((c, i) => c + out[i] * h);
  const slab = (a, b, c, d, h, paint) => {
    const low = [p(a, c), p(b, c), p(b, d), p(a, d)], top = low.map((v) => raise(v, h));
    const list = [top, ...[0, 1, 2, 3].map((i) => [low[i], low[(i + 1) % 4], top[(i + 1) % 4], top[i]])];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([q, r, s, t]) => [...q, ...r, ...s, ...q, ...s, ...t]), 3));
    k.other(g, paint);
  };
  const long = (z1 - z0) / (n * 2), at = (u) => 0.06 + 0.88 * u;
  for (let i = 0; i < n * 2; i++) {
    const [c, d] = [z0 + i * long, z0 + (i + 1) * long];
    for (const [a, b] of [[0.27, 0.32], [0.68, 0.73]]) slab(at(a), at(b), c, d, 0.04, 'vein');
    for (const [a, b, paint] of [[0, 0.25, 'dark'], [0.34, 0.66, 'patch'], [0.75, 1, 'dark']]) slab(at(a), at(b), c, d, 0.16, paint);
  }
  for (let i = 0; i < n; i++) { const z = z0 + ((i + 0.55) * (z1 - z0)) / n; slab(at(0), at(1), z, z + 0.34, 0.3, 'dark'); }
}

/** The furnace's throat on the trunk's front face: an armoured frame round a bed of fire, two ridged rollers across it. */
function throat(k, z, w, h) {
  const ring = { ring: 'slot', seg: 12, both: false };
  k.drum([0, 0], [[z - 0.02, w * 1.24, h * 1.24, 'patch'], [z - 0.62, w * 1.14, h * 1.16, 'metal'], [z - 0.62, w, h, 'dark'], [z - 0.05, w * 0.96, h * 0.95, 'dark']], ring);
  k.drum([0, 0], [[z - 0.1, w * 0.97, h * 0.96, 'vein'], [z - 0.13, 0.001, 0.001, 'vein']], ring);
  for (const s of SIDES) {
    const y = s * h * 0.55, r = h * 0.3;
    k.rod([-w * 0.93, y, z - 0.34], [w * 0.93, y, z - 0.34], r, { seg: 10, paint: 'dark' });
    for (const a of [-0.75, -0.25, 0.25, 0.75]) box(k, [w * 1.8, 0.09, 0.14], [0, y + r * a, z - 0.36 - r * Math.sqrt(1 - a * a * 0.8)], 'patch', 0.02);
  }
}

/** A plate, its outline in the y-z plane as [radius in blade radii, angle] about `c`, `thick` through. */
function slab(k, c, outline, thick, paint) {
  const shape = new THREE.Shape(outline.map(([r, a]) => new THREE.Vector2(Math.cos(a) * r * BLADE, Math.sin(a) * r * BLADE)));
  k.other(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2).rotateY(Math.PI / 2).translate(...c), paint);
}
/** One of a blade's three hooked cutters, the first's: its body and its edge, [radius in blade radii, angle]. */
export const CUTTER = Object.freeze([[0.28, -0.45], [0.74, -0.12], [1.13, 0.85], [0.58, 0.55], [0.28, 0.75]]);
export const EDGE = Object.freeze([[0.74, -0.12], [1.15, 0.86], [0.99, 0.9], [0.6, 0.02]]);

/** A blade at `c`, its axle across the ship: three heavy hooked cutters on a thick hub, dark steel. */
function blade(k, c) {
  const third = TAU / 3, turned = (outline, i) => outline.map(([r, a]) => [r, a + i * third]);
  for (let i = 0; i < 3; i++) {
    slab(k, c, turned(CUTTER, i), 0.14, 'dark');
    slab(k, c, turned(EDGE, i), 0.19, 'patch');
  }
  k.rod([c[0] - 0.12, c[1], c[2]], [c[0] + 0.12, c[1], c[2]], 0.36 * BLADE, { seg: 6, paint: 'soot' });
}

/** A launcher's rail, about where it turns, pointing ahead: two armoured guides the blade runs between, open outward
 *  (+x), a yoke at the muzzle. The left's is rolled over on its mount, so it opens outward too. */
function launchRail(k) {
  for (const up of SIDES) {
    box(k, [0.8, 0.44, 4.45], [0, up * 0.66, -1.93], 'patch', 0.12); // painted, as the flank it sits in: its hurt is laid on it
    box(k, [0.44, 0.16, 4.1], [0.12, up * 0.42, -2.05], 'soot');
    box(k, [1.0, 0.52, 0.6], [0, up * 0.7, 0.42 - MUZZLE], 'dark', 0.14);
    for (const d of [1.3, 2.4, 3.5]) box(k, [0.98, 0.54, 0.3], [0, up * 0.66, d - MUZZLE], 'soot', 0.07);
  }
  box(k, [0.24, 1.05, 4.0], [-0.42, 0, -1.8], 'dark', 0.04);
  lamp(k, [0.16, 0.1, 0.4], [0.42, 0.86, -0.3]);
  for (const up of SIDES) k.rod([0, up * 0.48, 0], [0, up * 1.38, 0], 0.42, { seg: 10, paint: 'dark' }); // its trunnion's drums
}

/** A launcher's bay, let into the flank: an armoured brow and sill running back onto deck and keel, stout ends, the rack's cradle. */
function bay(k, s) {
  const lip = (z, out, up) => [z, [[4.6, 1.45], [out - 0.18, 1.45], [out, 1.63], [out, 1.92], [out - 0.55, 2.22], [3.7, 2.04]].map(([x, y]) => [s * x, up * y])];
  for (const up of SIDES) {
    const L = loft(k, [lip(-3.6, 5.35, up), lip(-1.5, 6.35, up), lip(4.6, 6.35, up), lip(5.6, 5.9, up)], { paint: () => 'patch' });
    panel(k, L, 2, [-1.3, 4.4], [0.12, 0.88], { rise: 0.08, paint: 'body' });
    for (const span of [[-1.3, 1.3], [1.5, 4.4]]) panel(k, L, 3, span, [0.12, 0.88], { rise: 0.09, paint: 'patch' });
    box(k, [1.1, 0.92, 0.34], [s * 5.55, up * 1.01, 1.5], 'dark', 0.1); // the feed's port between them
  }
  box(k, [1.1, 2.92, 0.34], [s * 5.55, 0, 4.6], 'dark', 0.1);
  box(k, [0.08, 2.9, 2.9], [s * 5.04, 0, 3.05], 'soot');
  for (const z of [2.575, 3.425, 4.3]) box(k, [0.46, 2.9, 0.09], [s * 5.22, 0, z], 'dark', 0.02);
  box(k, [0.24, 0.18, 4.8], [s * 5.12, 1.33, 0.5], 'dark', 0.02); // the shuttle's track
  for (let i = 0; i < 4; i++) lamp(k, [0.12, 0.08, 0.2], [s * 6.0, 1.45, 2.0 + i * 0.7]);
}

/** The trunk and the throat in its face. */
function trunk(k) {
  const H = loft(k, [[-3.6, 5.0, 1.7, 1.8], [1, 5.0, 1.8, DECK], [9, 5.0, 1.8, DECK], [12.8, 4.7, 1.5, 1.6]].map(([z, w, t, b], i) => [z, section(w, i === 1 || i === 2 ? DECK : t, b, [0.64, 0.66, 0.66, 0.72])]), { ends: ['soot', 'dark'] });
  for (const face of [0, 1, 3, 4]) for (const j of BOTH[face]) for (const span of [[-3.5, 2.6], [2.75, 7.8], [7.95, 12.7]]) plating(k, H, j, span, { across: [3, 1, 1, 1, 3][face], long: 2.3, gap: 0.07, salt: 5 + face * 11, odd: 0.16 });
  for (const j of BOTH[2]) panel(k, H, j, [-3.5, 4.4], [0.04, 0.96], { rise: 0.03, paint: 'soot' });
  for (const j of BOTH[1]) panel(k, H, j, [6.2, 11.4], [0.62, 0.84], { rise: 0.12, paint: 'accent' });
  throat(k, -3.6, 3.2, 1.15);
}

/** A flank: its launcher and, aft, its belt. */
function flank(k, s) {
  bay(k, s);

  // The flank aft of the launcher: a belt of thick armour, its bays open on the gears and sockets.
  const belt = (z0, z1, y0, y1, paint, out = 5.78, end = out) => loft(k, [[z0, strip(s, out, y0, y1)], [z1, strip(s, end, y0, y1)]], { paint: () => paint, ends: [paint, paint] });
  for (const [y0, y1] of [[1.08, 1.5], [-1.5, -1.08]]) { belt(5.7, 12.5, y0, y1, 'body'); belt(12.5, 13.5, y0, y1, 'patch', 5.78, 5.05); }
  for (const [z0, z1] of [[5.9, 8.6], [9.4, 10.9]]) box(k, [0.08, 0.2, z1 - z0], [s * 5.8, 1.29, (z0 + z1) / 2], 'accent');
  for (const [z0, z1] of [[5.7, 5.98], [8.02, 8.28], [10.32, 10.58], [12.4, 12.6]]) belt(z0, z1, -1.08, 1.08, 'body');
  for (const z of [7.0, 9.3, 11.45]) box(k, [0.06, 2.16, 2.04], [s * 5.02, 0, z], 'soot');
}

/** What stands on its deck, its engines and its belly. */
function deck(k) {
  // The bay to port that holds no gear or machine: louvres.
  for (let i = 0; i < 5; i++) box(k, [0.5, 0.18, 1.7], [-5.2, -0.72 + i * 0.36, 11.45], i % 2 ? 'metal' : 'dark', 0.03);

  // The deck: the last shock machine's well, the gun's barbette, the banks' coamed wells, the island.
  for (const [dx, dz, w, l] of [[1.35, 0, 0.4, 3.1], [-1.35, 0, 0.4, 3.1], [0, 1.35, 2.3, 0.4], [0, -1.35, 2.3, 0.4]]) box(k, [w, 0.75, l], [dx, DECK + 0.18, 10.4 + dz], 'body', 0.14);
  k.hull([[-3.2, 0.9, 0.35, 0.2, 0, 1.75], [-2.2, 1.7, 0.75, 0.2, 0, 1.75], [0.6, 1.7, 0.75, 0.2, 0, 1.75], [1.4, 1.0, 0.35, 0.2, 0, 1.75]], { section: 'belt', paint: 'body' });
  k.drum([0, RAIL.at[2]], [[1.5, 1.62, 1.62, 'dark'], [2.68, 1.62, 1.62, 'dark'], [2.8, 1.45, 1.45, 'soot'], [2.8, 0.01, 0.01, 'soot']], { stand: [0, RAIL.at[2]], seg: 24, both: false });
  for (const s of SIDES) {
    const wall = loft(k, [[-3.2, strip(s, 2.0, 1.7, 1.95, 1.55)], [-2.2, strip(s, 2.35, 1.7, 2.6, 1.7)], [0.8, strip(s, 2.35, 1.7, 2.6, 1.7)], [1.8, strip(s, 2.1, 1.7, 2.0, 1.6)]], { paint: () => 'patch' });
    panel(k, wall, 0, [-2.0, 0.6], [0.1, 0.9], { rise: 0.08, paint: 'dark' });
  }
  for (const z of [2.7, 4.6, 6.5]) for (const x of [1.3, -1.3]) {
    box(k, [1.27, 0.1, 1.67], [x, DECK - 0.04, z], 'soot');
    for (const s of SIDES) { box(k, [0.16, 0.26, 1.97], [x + s * 0.71, DECK + 0.02, z], 'body', 0.05); box(k, [1.25, 0.26, 0.16], [x, DECK + 0.02, z + s * 0.9], 'body', 0.05); }
  }
  k.fin([[0, -1.9], [1.9, -0.6], [1.9, 1.5], [0, 2.1]], 0.9, [3.0, 1.5, 8.2], 0, { paint: 'patch', both: false });
  island(k, [3.0, 3.3, 8.3]);
  for (let i = 0; i < 6; i++) box(k, [1.7, 0.16, 0.2], [-2.8, DECK - 0.04, 7.3 + i * 0.46], 'dark', 0.03);
  for (const s of SIDES) for (const x of [1.0, 2.85]) engine(k, [s * x, -0.1, 13.2], 0.8);
  // The belly: a recess over each of the furnace's vents, its heat behind them.
  for (const [x, z] of [[1.6, 0.5], [-1.6, 4.5]]) { box(k, [1.8, 0.2, 2.2], [x, -1.9, z], 'soot'); box(k, [1.5, 0.06, 1.9], [x, -2.02, z], 'vein'); }
}

/** An engine: an armoured housing round a big bell. */
function engine(k, [x, y, z], r) {
  k.drum([x, y], [[z - r * 2.3, r * 1.12, r * 1.12, 'body'], [z - r * 0.7, r * 1.24, r * 1.24, 'patch'], [z - r * 0.5, r * 1.1, r * 1.1, 'dark']], { ring: 'square', both: false });
  k.bell([x, y, z + r * 0.35], r, r, { seg: 20, both: false, still: true, long: 1 });
}

/** The island, the ship's one measure of size: a small raked house on a narrow neck, a row of windows a face, two masts. */
function island(k, [x, y, z]) {
  const ring = (w, b, t) => [[x - w, y + b], [x + w, y + b], [x + w * 1.08, y + t * 0.62 + b * 0.38], [x + w * 0.7, y + t], [x - w * 0.7, y + t], [x - w * 1.08, y + t * 0.62 + b * 0.38]];
  loft(k, [[z - 1.0, ring(0.62, -0.3, 0.55)], [z + 1.6, ring(0.7, -0.3, 0.75)]]);
  const B = loft(k, [[z - 0.75, ring(0.8, 0.75, 0.95)], [z - 0.25, ring(1.15, 0.6, 1.55)], [z + 1.1, ring(1.05, 0.6, 1.55)], [z + 1.7, ring(0.7, 0.75, 1.25)]], { paint: () => 'body' });
  for (const j of [1, 5]) lights(k, B, j, 0.5, [z - 0.2, z + 0.95], { gap: 0.3, wide: 0.15, tall: 0.11, on: 1 });
  for (const a of [-0.45, -0.15, 0.15, 0.45]) lamp(k, [0.19, 0.11, 0.05], [x + a, y + 1.12, z - 0.57]);
  for (const [dx, h] of [[-0.45, 2.7], [0.35, 2.3]]) k.rod([x + dx, y + 1.4, z + 0.8], [x + dx * 1.3, y + h, z + 1.7], 0.06, { r1: 0.02, seg: 5, paint: 'metal' });
}

/** Half `s` of the bow: a long wedge of armour with the dock's wall inside it. */
function bowHalf(k, s) {
  const G = 0.07;
  const half = (o, t, b) => [[G, t], [0.62 * o, t], [o, 0.6 * t], [o, -0.62 * b], [0.72 * o, -b], [G, -b]].map(([x, y]) => [s * x, y]);
  const B = loft(k, [[-13, half(0.5, 0.6, 0.65)], [-10.8, half(2.5, 1.2, 1.3)], [-7.6, half(4.1, 1.55, 1.65)], [-3.7, half(5.0, 1.7, 1.8)]], { paint: (j) => (j === 5 || j === 2 ? 'soot' : 'patch') });
  for (const [j, across] of [[0, 2], [1, 1], [3, 1], [4, 2]]) plating(k, B, j, [-12, -3.8], { across, salt: j + 60 + (s > 0 ? 0 : 1), long: 2.6, gap: 0.07, odd: 0.16 });
  for (const span of [[-11.9, -9.3], [-9.15, -6.5], [-6.35, -3.8]]) for (const u of [[0.02, 0.3], [0.72, 0.98]]) panel(k, B, 2, span, u, { rise: 0.24, paint: 'patch' });
  for (const z of [-10.6, -8.2, -6.6, -5.0]) panel(k, B, 2, [z, z + 0.24], [0.3, 0.72], { rise: 0.15, paint: 'metal' });
  panel(k, B, 1, [-9.4, -4.4], [0.3, 0.7], { rise: 0.14, paint: 'accent' });
  panel(k, B, 0, [-10, -5.2], [0.54, 0.66], { rise: 0.15, paint: 'soot' });
  for (const y of [0.95, -1.05]) shear(k, [s * -0.12, y * 0.6, -12.7], [s * -0.12, y, -3.9], 0.15, 2);
  innards(k, (u, z) => [s * G, (u - 0.5) * 2.6 * Math.min(1, 0.5 + (z + 13) / 11), z], [-s, 0, 0], [-11.4, -3.8]);
}

/** The gun's turning house, its trunnion at RAIL.at. */
function gunHouse(k) {
  const [, y, z] = RAIL.at, base = y - 0.95;
  const house = (w, t) => [[-w, base + 0.15], [w, base + 0.15], [w, base + t * 0.6], [w * 0.55, base + t], [-w * 0.55, base + t], [-w, base + t * 0.6]];
  const H = loft(k, [[z - 1.3, house(0.75, 0.55)], [z - 0.4, house(1.25, 1.2)], [z + 1.2, house(1.2, 1.15)], [z + 2.0, house(0.8, 0.7)]], { paint: (j) => (j === 2 ? 'dark' : 'patch') });
  panel(k, H, 2, [z - 0.3, z + 1.1], [0.12, 0.88], { rise: 0.08 });
  for (const s of SIDES) box(k, [0.3, 0.45, 0.8], [s * 1.2, base + 0.75, z + 0.3], 'dark', 0.08);
  lamp(k, [0.5, 0.08, 0.06], [0, base + 0.98, z - 0.78]);
}
/** Its barrels: two long rails braced along their length, the shot's light between them. */
function gunRails(k) {
  const [, y, z] = RAIL.at, long = RAIL.long, tip = z - long;
  for (const s of SIDES) {
    box(k, [0.24, 0.5, long - 1], [s * 0.36, y, tip + (long - 1) / 2], 'patch', 0.07);
    box(k, [0.14, 0.14, long - 2], [s * 0.56, y - 0.2, tip + long / 2], 'dark');
  }
  lamp(k, [0.14, 0.1, long - 1.6], [0, y, tip + long / 2 - 0.6]);
  for (const s of SIDES) box(k, [0.3, 0.4, 1.3], [s * 0.36, y, z - 0.45], 'metal', 0.07); // the trunnion's arms, back to the house
  k.rod([-0.7, y, z], [0.7, y, z], 0.2, { seg: 8, paint: 'metal' });
  for (let d = 0.35; d < long - 1.5; d += 1.15) box(k, [1.36, 0.88, 0.36], [0, y - 0.05, tip + d], 'dark', 0.1);
  box(k, [1.5, 1.05, long * 0.42], [0, y - 0.02, z - 0.9 - long * 0.21], 'dark', 0.28);
  for (const s of SIDES) box(k, [0.1, 0.22, long * 0.3], [s * 0.77, y, z - 0.9 - long * 0.21], 'soot');
}

/**
 * Draw it into `k`, `unit` of the kit's to one of the drawing's, stopping between its parts (kitbuild.js builds it a
 * slice at a time). `state.act` parts its bow; `state.turrets[0]` lays its gun.
 */
export function* drawIronmaw(k, unit) {
  const at = (p) => [p[0] * unit, p[1] * unit, (p[2] - MID) * unit];
  const put = (draw) => k.place([0, 0, -MID * unit], unit, draw);
  put(() => trunk(k));
  yield;
  for (const s of SIDES) {
    put(() => flank(k, s));
    yield;
  }
  put(() => deck(k));
  yield;
  for (const s of SIDES) {
    k.move(at(BOW.at(s)), (st) => ({ turn: [0, -s * BOW.turn * st.act, 0], slide: [s * BOW.slide * unit * st.act, 0, 0] }), () => put(() => bowHalf(k, s)), { far: true });
    yield;
  }
  k.move(at(RAIL.at), (st) => ({ turn: [0, st.turrets[0].yaw, 0] }), () => {
    put(() => gunHouse(k));
    k.move(at(RAIL.at), (st) => ({ turn: [st.turrets[0].pitch, 0, 0], slide: [0, 0, unit * st.turrets[0].kick] }), () => put(() => gunRails(k)), { far: true });
  }, { far: true });
}

// ---------- as the sim has it, in the drawing's lengths about its middle ----------

const moved = ([x, y, z]) => [x, y, z - MID];
/** Its hull as shots and ships meet it: [x, y, z] and half as wide, tall and long. */
const BODY = [
  [0, 0, 4.6, 5.0, 1.9, 8.2], // the trunk
  // each launcher's bay: its brow, sill and ends (the launcher itself, between them, is its own target)
  ...SIDES.flatMap((x) => [
    [x * 5.5, 1.83, 1.0, 0.85, 0.39, 4.6], [x * 5.5, -1.83, 1.0, 0.85, 0.39, 4.6], [x * 5.5, 0, -3.2, 0.85, 1.45, 0.4], [x * 5.55, 0, 4.9, 0.6, 1.45, 0.5],
    [x * 5.4, 1.29, 9.1, 0.42, 0.21, 3.4], [x * 5.4, -1.29, 9.1, 0.42, 0.21, 3.4], // the aft belt's two strips
    [x * 5.2, 1.29, 13.0, 0.4, 0.21, 0.5], [x * 5.2, -1.29, 13.0, 0.4, 0.21, 0.5], // and their ends, drawn in
    ...[5.84, 8.15, 10.45, 12.5].flatMap((z) => [1, -1].map((up) => [x * 5.4, up * 0.75, z, 0.42, 0.75, 0.17])), // and its posts
  ]),
  ...SIDES.flatMap((x) => [[x * 2.3, 0, -5.6, 2.3, 1.7, 2.0], [x * 1.65, 0, -9.2, 1.65, 1.4, 1.6], [x * 0.7, 0, -11.9, 0.7, 0.9, 1.1]]), // the bow, a half a side
  [0, 2.3, -0.8, 2.3, 0.7, 2.5], // the barbette
  [3.0, 3.2, 8.6, 1.1, 1.5, 1.7], // the island
  [1.92, -0.1, 12.9, 1.8, 0.9, 0.9], [-1.92, -0.1, 12.9, 1.8, 0.9, 0.9], // the engines
];

/** What it is planned from, for shipplan.js to finish. */
export function ironmawPlan() {
  const mount = (kind, pos, normal, more) => ({ kind, pos: moved(pos), normal, ...more });
  const banks = [6.5, 4.6, 2.7].flatMap((z, i) => SIDES.map((s) => mount('capacitor', [s * 1.3, DECK, z], [0, 1, 0], { order: i * 2 + (s > 0 ? 0 : 1) })));
  const mounts = [
    mount('vent', [1.6, -2.0, 0.5], [0, -1, 0]), mount('vent', [-1.6, -2.0, 4.5], [0, -1, 0]),
    ...banks,
    mount('pulser', [5.1, 0, 11.45], [1, 0, 0], { detach: true }),
    mount('pulser', [-5.1, 0, 9.3], [-1, 0, 0], { detach: true }),
    mount('pulser', [0, DECK, 10.4], [0, 1, 0], { detach: true }),
  ];
  const launchers = mounts.length;
  for (const x of SIDES) mounts.push(mount('launcher', LAUNCHER.pivot(x), [0, 0, -1], { size: LAUNCHER_REACH / REACH, roll: x < 0 ? Math.PI : 0 }));
  mounts.push(
    mount('gear', [5.3, 0, 7.0], [1, 0, 0], { drives: launchers }),
    mount('gear', [-5.3, 0, 7.0], [-1, 0, 0], { drives: launchers + 1 }),
    mount('gear', [5.3, 0, 9.3], [1, 0, 0], { drives: 'slam' }),
  );
  const pivot = moved(RAIL.at), muzzle = moved([0, RAIL.at[1], RAIL.at[2] - RAIL.long - 0.1]);
  return {
    design: 'breaker', reach: REACH,
    parts: [
      ...BODY.map(([x, y, z, w, h, l]) => part('hull', 'box', [2 * w, 2 * h, 2 * l], moved([x, y, z]))),
      part('furnace', 'box', [6.4, 2.3, 0.1], moved([0, 0, -3.7]), { material: 'heat' }),
      part('gun', 'chamfer', [0.9, 0.9, RAIL.long], moved([0, RAIL.at[1], RAIL.at[2] - RAIL.long / 2]), { pivot: 0, elevates: true, material: 'dark' }),
    ],
    boxes: BODY.map(([x, y, z, ...half]) => [...moved([x, y, z]), ...half]),
    mounts, engines: [], guns: [muzzle],
    pivots: [{ yaw: null, pitch: RAIL.pitch, rate: [0.8, 0.6], kick: 0.4, at: pivot, guns: [0] }],
    maw: moved([0, 0, -13.2]),
  };
}
/** Where its gun's trunnion is in what drawIronmaw draws, `unit` to the drawing's: the kit's mount for its pivot. */
export const gunMount = (unit) => moved(RAIL.at).map((v) => v * unit);

/** Where it is blackened and worn (render/worn.js), on its right side, `unit` of the kit's to one of the drawing's. */
export const ironmawSoot = (unit) => [
  { at: [5.6, 0.9, -3.6], r: 1.1, along: [0, 0, 1], long: 4, dark: 0.9 }, // back from the launcher's mouth
  { at: [0.4, 3.1, -7.7], r: 0.9, along: [0, 0, 1], long: 3, dark: 0.9 }, // the gun's
  { at: [3.0, 0.4, -3.6], r: 1.6, along: [0.1, 0, -1], long: 5, dark: 0.85 }, // out of the throat
  { at: [1.6, -2.0, 1.6], r: 1.2, along: [0, 0, 1], long: 4, dark: 0.9 }, // aft of the vents
  { at: [4.6, -1.0, 12.4], r: 1.4, along: [0, 0, -1], long: 5, dark: 0.8 },
  { at: [5.8, 0, 9.3], r: 1.6, scuff: 1 }, { at: [1.3, DECK, 4.6], r: 2.4, scuff: 0.8 }, { at: [5.9, 1.9, 1.0], r: 1.8, scuff: 1 }, { at: [3.2, 1.6, -7], r: 2.0, scuff: 0.7 },
].map(({ at: p, r, long, ...o }) => ({ ...o, at: moved(p).map((v) => v * unit), r: r * unit, ...(long && { long: long * unit }) }));

/**
 * A blade launcher, drawn about where it turns into `k`, `unit` of the kit's to one of the drawing's: its rail (turned by
 * `state.turrets[0]`), the blade in its mouth (spun by `state.spin`) and the rack of nine behind it (the mesh's stock 0
 * says how many it holds). `state.act` is how far out it stands on its arm, signed by its side.
 */
export function drawLauncher(k, unit) {
  const put = (draw) => k.place([0, 0, 0], unit, draw), mouth = [0, 0, LAUNCHER.queue * unit];
  put(() => box(k, [0.4, 0.9, 0.9], [-0.6, 0, 0.6], 'patch', 0.08)); // the seat its ram runs in, fast to the hull: its hurt is laid on it
  const out = (st) => [LAUNCHER_OUT * unit * st.act, 0, 0];
  // Its rail: turned about its post, then tipped, run out with the arm.
  // A part's slide is turned with it (kitmoves.js), so the slide is given turned back: it runs out along the arm, wherever it looks.
  const swung = (st) => { const yaw = st.turrets[0].yaw, [x] = out(st); return { slide: [x * Math.cos(yaw), 0, x * Math.sin(yaw)], turn: [0, yaw, 0] }; };
  k.move([0, 0, 0], swung, () => {
    put(() => { // the pin its rail turns about upright, and across it the trunnion it tips on
      k.rod([0, -0.56, 0], [0, 0.56, 0], 0.17, { seg: 8, paint: 'metal' });
      k.rod([-0.55, 0, 0], [0.2, 0, 0], 0.17, { seg: 8, paint: 'metal' });
    });
    k.move([0, 0, 0], (st) => ({ turn: [st.turrets[0].pitch, 0, 0] }), () => {
      put(() => launchRail(k));
      k.move(mouth, (st) => ({ turn: [-st.spin, 0, 0] }), () => put(() => k.load(1, 0, () => blade(k, [0, 0, LAUNCHER.queue]))), { far: true }); // the mesh's stock 1: whether one is in its mouth
    }, { far: true });
  }, { far: true });
  k.move([0, 0, 0], (st) => ({ slide: out(st) }), () => {
    put(() => {
      box(k, [0.4, 0.3, 1.8], [0, 0, 0.45], 'metal', 0.08); // the arm it runs out on, from a ram that stays seated in the bay
      box(k, [LAUNCHER_OUT + 0.8, 0.26, 0.26], [-(LAUNCHER_OUT + 0.6) / 2, 0, 0.9], 'dark', 0.05);
      box(k, [0.14, 0.14, 2.6], [-0.25, 0, 2.3], 'dark', 0.03); // the rack's spine, and a shelf under each row of blades
      for (const y of [0.86, 0, -0.86]) box(k, [0.14, 0.1, 2.3], [-0.25, y - 0.12, 2.3], 'dark', 0.02);
      box(k, [0.12, 1.9, 0.14], [-0.25, -0.06, 3.5], 'dark', 0.02);
      const [px, , pz] = LAUNCHER.pivot(1);
      RACK.forEach(([y, z], i) => k.load(0, i, () => blade(k, [5.35 - px, y, z - pz])));
    });
  }, { far: true });
}

/** A launcher as shipplan.js plans it: its hit box about its rail and rack, and the mount its rail turns on. */
export function launcherPlan() {
  return {
    design: 'breaker', reach: LAUNCHER_REACH,
    parts: [part('hull', 'box', [1.8, 3.1, 7.9], [0, 0, -0.4]), part('hull', 'box', [2.7, 0.4, 0.4], [-1.2, 0, 0.9])],
    boxes: [[0, 0, -0.4, 0.9, 1.55, 3.95], [-1.2, 0, 0.9, 1.35, 0.2, 0.2]], // its rail and rack, and the ram it runs out on
    mounts: [], engines: [], guns: [[0, 0, -MUZZLE]],
    pivots: [{ yaw: null, pitch: [-80 * DEG, 80 * DEG], rate: [2.5, 2.5], kick: 0.25, at: [0, 0, 0], guns: [0] }],
  };
}
