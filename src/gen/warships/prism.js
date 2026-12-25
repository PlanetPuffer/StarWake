// The Prism: three warships locked round one great lance (docs/superpowers/specs/2026-12-24-four-bosses-design.md, §5
// and §7), and each of the three on its own, for the fight in which they come apart.
// - The Lancer: a warship behind a long lance, its bow forked into the lance's two rails. Free, it unfolds: radiators
//   swing out of its flanks, engine pods run out on arms, its bridge rises.
// - The Guard: two cheeks of thick armour in a V, faced with polished steel, on one deep keel under the Lancer; its back
//   is bare. A yoke over the Lancer holds it.
// - The Splinter: a flat gunship over the Lancer's stern, a drum of short barrels at its face; its wings shut the
//   Guard's bare back.
// All three are drawn in the places they take when locked, so the locked ship is the three drawn at once, and each alone
// is the same drawing about its own middle. They are drawn as warships (render/warship.js), in the ship kit's units; a
// unit is UNIT of the world's, forward -z, up +y.
import * as THREE from 'three';
import { part } from '../parts.js';
import { hash } from './fittings.js';
import { lerp, loft, panel, plating, quads } from './ringwork.js';

const UNIT = 10;
const world = (p) => p.map((v) => v * UNIT);
/** How far the locked ship, then the Lancer, the Guard and the Splinter, reach from their middles, in the world's units. */
export const PRISM_REACH = 201, SHIP_REACH = Object.freeze({ lancer: 171, guard: 98, splinter: 101 });
/** Each ship's middle, where it lies in the locked ship: in its own hull (the Guard's in its keel), so what is aimed at it meets it. */
const MIDDLE = { lancer: [0, 0, -3], guard: [0, -2.5, -2.2], splinter: [0, 1.6, 6] };
const SHIPS = Object.keys(MIDDLE);
const SIDES = [1, -1];

// ---------- the pieces they are all built of ----------

/** A ten-cornered section, `w` half wide, `t` over its middle and `b` under: a flat deck, a shoulder, a side, a slope to a flat keel. Its edges: 0 the deck, 1 the shoulder, 2 the side, 3 the slope, 4 the keel, then the left's. */
const ring = (w, t, b, [deck, up, down, keel] = [0.45, 0.45, 0.45, 0.4]) => {
  const half = [[deck * w, t], [w, up * t], [w, -down * b], [keel * w, -b]];
  return [[0, t], ...half, [0, -b], ...half.toReversed().map(([x, y]) => [-x, y])];
};
const TOWER = [0.3, 0.3, 0.3, 0.3];
/** A solid of such sections ([z, half width, top, bottom]) with its middle at height `y`. */
const ringed = (k, y, stations, o, share) => loft(k, stations.map(([z, w, t, b]) => [z, ring(w, t, b, share).map(([px, py]) => [px, py + y])]), o);
/** Which edge on the left is the right's edge i. */
const BOTH = [[0, 9], [1, 8], [2, 7], [3, 6], [4, 5]];
/** Armour plates over `faces` of `h` along each of `spans`, both sides alike. */
function skin(k, h, spans, { salt = 0, faces = [0, 1, 2, 3, 4], across = [1, 1, 1, 1, 1], ...o } = {}) {
  for (const f of faces) for (const j of BOTH[f]) for (const span of spans) plating(k, h, j, span, { across: across[f], salt: salt + f * 11, ...o });
}
/** A box on the hull's middle or on one side, not both. */
const slab = (k, size, at, paint, cut = 0) => k.box(size, at, { paint, both: false, cut });
/** A lit window. */
const port = (k, size, at) => slab(k, size, at, 'vein');
/** An engine: an armoured eight-sided housing round a big bell. */
function engine(k, [x, y, z], r) {
  k.drum([x, y], [[z - r * 2.3, r * 1.12, r * 1.12, 'body'], [z - r * 0.7, r * 1.24, r * 1.24, 'patch'], [z - r * 0.5, r * 1.1, r * 1.1, 'dark']], { ring: 'square', both: false });
  k.bell([x, y, z + r * 0.35], r, r, { seg: 16, both: false, still: true, long: 1 });
}
/** The dark inside of a break: a ragged slab `w` by `h` about [x, y] at `z`, broken pipes standing out of it both ways. */
function torn(k, [x, y, z], [w, h], salt) {
  const at = [[1, 0.2], [0.6, 0.95], [-0.1, 1], [-0.7, 0.85], [-1, 0.1], [-0.65, -0.9], [0.05, -1], [0.7, -0.75]].map(([a, b], i) => [x + a * w * (0.8 + 0.2 * hash(i, salt)), y + b * h * (0.8 + 0.2 * hash(salt, i))]);
  loft(k, [[z - 0.05, at], [z + 0.05, at]], { paint: () => 'soot', ends: ['soot', 'soot'] });
  for (let i = 0; i < 6; i++) {
    const [a, b] = [x + (hash(i, salt + 2) - 0.5) * 1.5 * w, y + (hash(i, salt + 5) - 0.5) * 1.5 * h], d = i % 2 ? 1 : -1;
    k.rod([a, b, z], [a + (hash(i, salt + 7) - 0.5) * 0.5, b, z + d * (0.35 + 0.6 * hash(i, salt + 9))], 0.07 + 0.07 * hash(i, 3), { seg: 5, paint: i % 3 ? 'metal' : 'dark' });
  }
}

// ---------- the Lancer ----------

const LANCE_TIP = -20;
/** A radiator's hinge line along the flank's lower edge; how far an engine pod runs out from where it lies stowed. */
const RADIATOR = { x: 1.76, y: -1.1, turn: 1.75 }, POD = { stowed: 0.75, out: 3.5, y: -0.1 }, TOWER_UP = 2.4;

function* lancer(k, rig) {
  const H = ringed(k, 0, [[-8, 0.9, 0.7, 0.7], [-3, 1.45, 1.35, 1.3], [6, 1.7, 1.5, 1.4], [11, 1.55, 1.35, 1.25], [13, 1.15, 0.95, 0.9]], { paint: () => 'patch', ends: ['soot', 'dark'] });
  skin(k, H, [[-7.8, -2.6], [-2.45, 5], [5.15, 12.8]], { salt: 9, long: 2.6 });
  for (const j of BOTH[2]) panel(k, H, j, [-6.5, 10], [0.36, 0.64], { rise: 0.13, paint: 'soot' });
  for (const j of BOTH[1]) panel(k, H, j, [-5.5, 0.5], [0.2, 0.55], { rise: 0.15, paint: 'accent' });
  // The lance: two long rails out of the bow, braced by coil collars, its light between them.
  for (const s of SIDES) {
    const rail = (x0, x1, h) => [[x0, -h], [x1, -h * 0.55], [x1, h * 0.55], [x0, h]].map(([x, y]) => [s * x, y]);
    const R = loft(k, [[LANCE_TIP, rail(0.34, 0.66, 0.2)], [-16, rail(0.42, 1.2, 0.55)], [-7.6, rail(0.48, 1.55, 0.95)]], { paint: (j) => (j === 3 ? 'soot' : 'body') });
    panel(k, R, 1, [-15.5, -8], [0.2, 0.8], { rise: 0.1, paint: 'dark' });
    panel(k, R, 0, [-13, -8], [0.25, 0.75], { rise: 0.08, paint: 'patch' });
  }
  for (const [z, x, y, h] of [[-15.2, 1.38, 0.72, 1.7], [-11.6, 1.55, 0.96, 2.2]]) for (const s of SIDES) {
    slab(k, [3.0, 0.3, 0.7], [0, s * y, z], 'dark', 0.07);
    slab(k, [0.24, h, 0.7], [s * x, 0, z], 'dark', 0.05);
  }
  k.rod([0, 0, -8.9], [0, 0, -7.9], 0.42, { r1: 0.62, seg: 8, paint: 'metal' });
  rig.act('lance', { when: 'always' }, () => k.rod([0, 0, LANCE_TIP + 0.4], [0, 0, -8], 0.17, { seg: 8, paint: 'lamp' }));
  k.fin([[0, -1.4], [2.1, 1.2], [2.1, 2.6], [0, 3.6]], 0.34, [0, 1.4, 8.6], 0, { paint: 'patch', both: false });
  k.fin([[0, -0.8], [1.1, 0.4], [1.1, 1.4], [0, 1.8]], 0.3, [0, 1.3, -1.6], 0, { paint: 'body', both: false });
  yield;
  for (const s of SIDES) {
    for (let i = 0; i < 6; i++) port(k, [0.06, 0.1, 0.22], [s * 1.74, 0.5, 3 + i * 0.5]);
    for (let i = 0; i < 7; i++) slab(k, [0.34, 0.2 + (i % 2) * 0.1, 0.55], [s * 0.85, 1.45, -4 + i * 0.85], i % 2 ? 'body' : 'dark', 0.05);
    k.rod([s * 0.5, 1.55, -5], [s * 0.5, 1.6, 1.4], 0.07, { seg: 6, paint: 'metal' });
    engine(k, [s * 0.66, 0, 13], 0.62);
    for (const z of [-2.0, 2.3]) slab(k, [0.8, 0.26, 0.5], [s * 1.4, RADIATOR.y, z], 'dark', 0.06); // the lugs its radiator hangs on
    slab(k, [0.1, 1.5, 5.4], [s * 1.68, -0.05, 8.2], 'soot'); // the bay its engine pod comes out of
    // The lance's recoil gear and its feed: pistons over and under each rail's root, power lines from the hull into them.
    for (const up of SIDES) {
      k.rod([s * 0.85, up * 1.08, -9.4], [s * 0.85, up * 1.08, -7.2], 0.2, { seg: 8, paint: 'dark' });
      k.rod([s * 0.85, up * 1.08, -7.2], [s * 0.85, up * 1.0, -5.6], 0.11, { seg: 6, paint: 'metal' });
      for (const [a, b] of [[[0.55, 1.2, -5.6], [0.7, 1.55, -3.4]], [[0.7, 1.55, -3.4], [0.6, 1.6, -0.6]]]) k.rod([s * a[0], up * a[1], a[2]], [s * b[0], up * b[1], b[2]], 0.1, { seg: 6, paint: 'metal' });
      for (const z of [-4.8, -3.2, -1.6]) slab(k, [0.42, 0.24, 0.3], [s * 0.66, up * 1.5, z], 'dark', 0.05);
    }
  }
  yield;
  // What it carries folded away while locked.
  for (const s of SIDES) {
    rig.act('radiators', { how: 'turn', hinge: [s * RADIATOR.x, RADIATOR.y, 0], axis: [0, 0, 1], turn: -s * RADIATOR.turn }, () => radiator(k, s));
    // An engine pod burns, so it is one of the kit's moving parts, which its flame goes with.
    k.move([s * POD.stowed, POD.y, 0], ({ fittings }) => ({ slide: [s * (POD.out - POD.stowed) * fittings.pods.open, 0, 0] }), () => pod(k, s), { far: true });
  }
  slab(k, [1.9, 0.12, 3.6], [0, 1.5, 4], 'dark', 0.04); // the hatch its bridge comes up through
  rig.act('bridge', { how: 'slide', way: [0, TOWER_UP, 0] }, () => k.turned(([x, y, z]) => [x, y - TOWER_UP, z], () => tower(k)));
}
/** A radiator (`s` its side), folded flat up the flank: a ribbed panel on two hinges, its pipes and a painted tip. */
function radiator(k, s) {
  const x = s * RADIATOR.x, { y } = RADIATOR;
  k.rod([x, y, -3.4], [x, y, 3.8], 0.13, { seg: 8, paint: 'metal' });
  for (const z of [-2.7, 3.0]) slab(k, [0.34, 0.34, 0.5], [x - s * 0.08, y, z], 'dark', 0.06);
  k.fin([[0.1, -3.2], [3.3, -1.6], [3.3, 2.6], [0.1, 3.6]], 0.11, [x, y, 0], 0, { paint: 'dark', both: false });
  for (let z = -1.3; z <= 2.5; z += 0.63) k.rod([x, y + 0.3, z], [x, y + 3.05, z], 0.09, { seg: 6, paint: 'metal' });
  slab(k, [0.24, 0.24, 4.3], [x, y + 3.3, 0.5], 'accent', 0.06);
}
/** An engine pod where it lies stowed (`s` its side): an armoured nacelle with an intake ahead and a bell astern, on the two arms it runs out on. */
function pod(k, s) {
  k.turned(([x, y, z]) => [x + s * POD.stowed, y + POD.y, z], () => {
    const H = ringed(k, 0, [[5.2, 0.45, 0.45, 0.45], [6.4, 0.82, 0.8, 0.8], [9.8, 0.85, 0.82, 0.82], [11.3, 0.66, 0.64, 0.64]], { paint: () => 'patch', ends: ['soot', 'dark'] });
    skin(k, H, [[6.5, 9.7]], { salt: 23, long: 1.6 });
    for (const j of BOTH[2]) panel(k, H, j, [6.6, 9.6], [0.3, 0.7], { rise: 0.12, paint: 'soot' });
    panel(k, H, 0, [7, 9.2], [0.2, 0.8], { rise: 0.14, paint: 'accent' });
    k.rod([0, 0, 4.7], [0, 0, 5.3], 0.56, { seg: 8, paint: 'metal' });
    k.fin([[0, 8.6], [0.5, 9.7], [0.5, 10.7], [0, 10.7]], 0.18, [0, 0.75, 0], 0, { paint: 'body', both: false });
    engine(k, [0, 0, 11.3], 0.6);
    for (const z of [6.9, 9.3]) slab(k, [2.0, 0.3, 0.8], [-s * 1.2, 0, z], 'dark', 0.05);
    k.rod([-s * 0.3, 0.24, 8.1], [-s * 2.2, 0.24, 8.1], 0.13, { seg: 6, paint: 'metal' });
  });
}
/** The bridge standing: stepped decks, its ports and its masts, short enough to go down inside the hull. */
function tower(k) {
  const step = (y, z0, z1, w, h, paint) => ringed(k, y, [[z0, w * 0.7, h, h], [z0 + 0.6, w, h, h], [z1, w, h, h]], { paint: () => paint, ends: ['dark', 'dark'] }, TOWER);
  step(1.55, 2.4, 5.6, 1.0, 0.35, 'patch');
  step(2.15, 2.9, 5.0, 0.7, 0.3, 'dark');
  step(2.75, 2.6, 4.7, 1.05, 0.3, 'patch');
  for (let i = 0; i < 6; i++) port(k, [0.18, 0.1, 0.06], [(i - 2.5) * 0.25, 2.82, 2.6]);
  for (const [x, h] of [[-0.5, 0.8], [0.4, 0.7]]) k.rod([x, 3.0, 4.2], [x, 3.0 + h, 4.4], 0.06, { seg: 5, paint: 'metal' });
  slab(k, [1.5, 0.12, 0.26], [0, 3.55, 4.35], 'metal');
}

// ---------- the Guard ----------

/** A cheek's sections, bow to stern: z, inner and outer x, height above and below: its forward face runs from its point out to its shoulder. */
const CHEEK = [[-10, 1.7, 2.05, 0.7, 0.8], [-6, 1.85, 4.45, 1.75, 1.95], [-2.8, 2.0, 7.2, 2.0, 2.2], [3.2, 2.0, 6.6, 1.75, 1.95]];
const cheekRing = (s, [, x0, x1, t, b]) => [[x0, t], [x1 - 0.35, t], [x1, t * 0.5], [x1, -b * 0.5], [x1 - 0.35, -b], [x0, -b]].map(([x, y]) => [s * x, y]);
/** How far out a cheek's inner wall is at `z`. */
function wall(z) {
  let i = 0;
  while (i < CHEEK.length - 2 && z > CHEEK[i + 1][0]) i++;
  const [a, b] = [CHEEK[i], CHEEK[i + 1]];
  return lerp(a[1], b[1], (z - a[0]) / (b[0] - a[0]));
}
const CORE = [4.45, -0.1]; // its fire's middle, bare at the back
const YOKE = { x: 2.9, y: 2.0, turn: 1.75 }; // the hinge line of each half of the yoke, and how far it swings up
const LENS = [0, -2.45, -8.95]; // the lamp under its chin

function* guard(k, rig) {
  for (const s of SIDES) {
    const C = loft(k, CHEEK.map((c) => [c[0], cheekRing(s, c)]), { paint: (j) => (j === 2 ? 'dark' : 'patch'), ends: ['dark', 'soot'] }), [deck, belly] = [0, 4];
    plating(k, C, deck, [-6, 3], { across: 2, salt: 31, long: 2.4 });
    plating(k, C, 2, [-2.6, 3], { across: 1, salt: 33, long: 2 });
    plating(k, C, belly, [-6, 3], { across: 2, salt: 35, long: 2 });
    panel(k, C, deck, [-2.4, 1.6], [0.62, 0.86], { rise: 0.18, paint: 'accent' });
    // Deck work: armoured casings, hatches, small gun houses, a mast and a pipe run.
    for (let i = 0; i < 9; i++) {
      const z = -5.4 + i * 0.95, x = 2.4 + (i % 3) * 0.55 + (z > -2.8 ? 0.5 : 0);
      slab(k, [0.5 + (i % 2) * 0.35, 0.22 + (i % 3) * 0.1, 0.6], [s * x, z < -4 ? 1.75 : 2.0, z], i % 3 ? 'dark' : 'body', 0.05);
    }
    for (const [x, z] of s > 0 ? [[4.6, -1.9]] : [[4.6, -1.9], [5.0, 1.4]]) {
      k.drum([s * x, 0], [[1.85, 0.55, 0.55, 'dark'], [2.25, 0.48, 0.48, 'body'], [2.3, 0.01, 0.01, 'body']], { stand: [0, z], seg: 10, both: false });
      for (const d of [-0.16, 0.16]) k.rod([s * x + d, 2.18, z], [s * x + d, 2.18, z - 1.3], 0.08, { seg: 6, paint: 'metal' });
    }
    k.rod([s * 2.5, 1.9, 2.4], [s * 2.5, 3.5, 2.7], 0.06, { seg: 5, paint: 'metal' });
    // The inner wall, which faces the Lancer's berth: ribs, conduits, cooling grilles and marker lamps, all shallow enough to clear the Lancer in it.
    for (let z = -5.6; z < 2.8; z += 1.2) slab(k, [0.1, 3.0, 0.22], [s * (wall(z) - 0.04), -0.05, z], 'body');
    for (const y of [1.05, -0.75]) k.rod([s * (wall(-5.5) - 0.02), y, -5.5], [s * (wall(2.8) - 0.04), y, 2.8], 0.07, { seg: 6, paint: 'metal' });
    for (const z of [-3.8, -1.4, 1.0]) for (let i = 0; i < 5; i++) slab(k, [0.08, 0.09, 0.7], [s * (wall(z) - 0.03), -0.15 + i * 0.18, z], 'soot');
    for (let i = 0; i < 7; i++) port(k, [0.05, 0.08, 0.14], [s * (wall(-4.4 + i) - 0.06), 0.85, -4.4 + i]);
    yield;
    for (const [x, z, w, l] of [[3.2, -4.2, 0.9, 1.1], [5.6, -0.4, 1.0, 1.4]]) { // cooling grilles in their frames…
      const y = z < -4 ? 1.78 : 2.02;
      slab(k, [w + 0.24, 0.16, l + 0.24], [s * x, y, z], 'body', 0.04);
      slab(k, [w, 0.2, l], [s * x, y + 0.02, z], 'soot');
      for (let i = 0; i < 6; i++) slab(k, [w, 0.1, 0.07], [s * x, y + 0.14, z - l / 2 + 0.1 + (i * (l - 0.2)) / 5], 'metal');
    }
    for (const [x, z] of [[2.7, -1.1], [3.0, 1.7], [5.9, -2.2]]) { // …and hatches with their rims
      slab(k, [0.62, 0.14, 0.62], [s * x, 2.05, z], 'body', 0.05);
      slab(k, [0.44, 0.18, 0.44], [s * x, 2.07, z], 'dark', 0.05);
      slab(k, [0.22, 0.06, 0.08], [s * x, 2.19, z], 'metal');
    }
    for (const z of [-4.2, -0.9, 2.0]) { // the hydraulic arms by which the keel carries the cheek
      const foot = [s * 2.45, -3.05, z], head = [s * 4.5, -2.0, z], mid = foot.map((v, i) => lerp(v, head[i], 0.58));
      k.rod(foot, mid, 0.27, { seg: 8, paint: 'dark' });
      k.rod(mid, head, 0.15, { seg: 8, paint: 'metal' });
      for (const [p, r] of [[foot, 0.34], [head, 0.28]]) k.rod([p[0], p[1], z - 0.32], [p[0], p[1], z + 0.32], r, { seg: 8, paint: 'body' });
    }
    // Its flank: two thick strakes over a dark trench. Its back: a raised armoured spine.
    for (const [u0, u1, paint, rise] of [[0.06, 0.34, 'body', 0.28], [0.38, 0.62, 'soot', 0.1], [0.66, 0.94, 'body', 0.28]]) panel(k, C, 2, [-2.5, 3], [u0, u1], { rise, paint });
    for (const span of [[-5.4, -3.4], [-3.2, -0.4], [-0.2, 2.8]]) panel(k, C, deck, span, [0.3, 0.55], { rise: 0.35, paint: 'dark' });
    k.rod([s * 3.6, 2.12, -3.8], [s * 3.6, 2.12, 2.6], 0.09, { seg: 6, paint: 'metal' });
    for (let z = -3.4; z < 2.6; z += 1.2) slab(k, [0.3, 0.2, 0.18], [s * 3.6, 2.05, z], 'dark');
    yield;
    // Its bare back, which a shot from behind is for: an open frame, its tanks and pipes, and its core's fire.
    const [cx, cy] = CORE;
    k.rod([s * cx, cy, 2.9], [s * cx, cy, 4.45], 0.66, { seg: 12, paint: 'dark' });
    k.rod([s * cx, cy, 3.95], [s * cx, cy, 4.05], 0.72, { seg: 12, paint: 'fire' });
    k.rod([s * cx, cy, 4.45], [s * cx, cy, 4.52], 0.24, { seg: 12, paint: 'fire' });
    for (let i = 0; i < 6; i++) slab(k, [0.14, 0.14, 0.2], [s * cx + Math.cos((i * Math.PI) / 3) * 0.55, cy + Math.sin((i * Math.PI) / 3) * 0.55, 4.52], 'metal');
    for (const x of [2.3, 3.7, 5.1, 6.4]) slab(k, [0.22, 3.5, 0.5], [s * x, -0.1, 3.45], 'metal', 0.05);
    for (const y of [1.45, -1.65]) slab(k, [4.5, 0.26, 0.5], [s * 4.35, y, 3.45], 'dark', 0.05);
    for (const [x, y, r] of [[3.0, 0.55, 0.52], [3.0, -0.75, 0.52], [5.75, -0.2, 0.62]]) {
      k.rod([s * x, y, 2.9], [s * x, y, 4.3], r, { seg: 10, paint: 'patch' });
      k.rod([s * x, y, 4.3], [s * x, y, 4.6], r * 0.55, { seg: 8, paint: 'metal' });
    }
    for (const [a, b] of [[[3.0, 1.1, 3.9], [5.75, 0.45, 3.9]], [[3.0, -1.3, 3.9], [5.75, -0.85, 3.9]], [[3.6, 0.55, 3.8], [4.4, -0.1, 3.8]]]) k.rod([s * a[0], a[1], a[2]], [s * b[0], b[1], b[2]], 0.13, { seg: 6, paint: 'metal' });
    for (const y of [0.8, -0.95]) engine(k, [s * cx, y, 3.6], 0.4);
    yield;
  }
  // A low bridge on the right cheek's back: two stepped decks, a band of lit ports, its masts.
  slab(k, [2.2, 0.55, 3.0], [4.9, 2.2, 0.9], 'patch', 0.18);
  slab(k, [1.7, 0.5, 2.1], [4.9, 2.68, 0.8], 'dark', 0.14);
  slab(k, [1.95, 0.18, 2.35], [4.9, 3.0, 0.8], 'body', 0.06);
  for (let i = 0; i < 5; i++) port(k, [0.2, 0.14, 0.06], [4.3 + i * 0.3, 2.7, -0.27]);
  for (let i = 0; i < 4; i++) port(k, [0.06, 0.12, 0.22], [5.77, 2.7, 0.1 + i * 0.45]);
  for (const [x, h] of [[4.4, 1.1], [5.4, 0.7]]) k.rod([x, 3.05, 1.5], [x, 3.05 + h, 1.7], 0.05, { seg: 5, paint: 'metal' });
  // The keel: one deep hull under the Lancer's berth, from a chin ahead to the stern, that both cheeks grow from.
  const K = ringed(k, -2.45, [[-8.6, 0.5, 0.25, 0.3], [-6, 2.1, 0.8, 0.85], [-2, 2.6, 0.8, 1.25], [3, 2.6, 0.8, 1.2], [5, 1.6, 0.6, 0.7]], { paint: () => 'patch', ends: ['dark', 'soot'] });
  skin(k, K, [[-6, -2.1], [-1.9, 3]], { salt: 41, long: 2 });
  for (const j of BOTH[2]) panel(k, K, j, [-5, 3], [0.25, 0.75], { rise: 0.12, paint: 'soot' });
  k.fin([[0, -3.2], [-1.3, -0.6], [-1.3, 0.8], [0, 2.2]], 0.4, [0, -3.6, 0], 0, { paint: 'dark', both: false });
  for (const s of SIDES) {
    for (const z of [-4.5, -1.5, 1.5]) slab(k, [0.5, 1.3, 0.9], [s * 2.15, -1.7, z], 'dark', 0.12); // the frames into the cheeks
    for (let i = 0; i < 8; i++) port(k, [0.05, 0.07, 0.16], [s * 2.62, -2.3, -3 + i * 0.6]);
    for (const z of [-2.6, 0.4]) { // grilles in the keel's flanks
      slab(k, [0.14, 0.85, 1.7], [s * 2.58, -2.9, z], 'soot');
      for (let i = 0; i < 6; i++) slab(k, [0.2, 0.85, 0.09], [s * 2.6, -2.9, z - 0.7 + i * 0.28], 'metal');
    }
    engine(k, [s * 0.9, -2.5, 4.9], 0.5);
  }
  k.drum([0, LENS[1]], [[-8.4, 0.36, 0.36, 'dark'], [-8.9, 0.34, 0.34, 'metal'], [-8.95, 0.26, 0.26, 'dark'], [-8.85, 0.24, 0.24, 'dark']], { seg: 10, both: false });
  rig.act('lens', { when: 'always' }, () => k.rod([0, LENS[1], -8.6], [0, LENS[1], -8.9], 0.23, { r1: 0.16, seg: 10, paint: 'lamp' }));
  yield;
  SIDES.forEach((s, i) => {
    rig.act(`mirror-${i + 1}`, {}, () => mirror(k, s));
    rig.act(`mirror-${i + 1}`, { when: 'gone' }, () => bed(k, s));
    // Half of the yoke by which it locks over the Lancer: it swings up on its hinge to let go.
    rig.act(`yoke-${i + 1}`, { how: 'turn', hinge: [s * YOKE.x, YOKE.y, 0], axis: [0, 0, 1], turn: -s * YOKE.turn }, () => {
      slab(k, [2.9, 0.75, 3.8], [s * 1.45, 2.2, -2.4], 'patch', 0.22);
      for (const z of [-3.7, -2.4, -1.1]) slab(k, [2.2, 0.2, 0.7], [s * 1.5, 2.62, z], 'dark', 0.06);
      k.rod([s * YOKE.x, YOKE.y, -4.5], [s * YOKE.x, YOKE.y, -0.3], 0.56, { seg: 12, paint: 'dark' }); // its knuckle, round, so it turns in its seat
      port(k, [0.5, 0.12, 0.6], [s * YOKE.x, 2.45, -2.4]);
    });
  });
}

/** The facets of cheek `s`'s forward face, three high by two along: each its corners' `at(u, v, out)`, u along the ship and v from its head down, `out` off it along its outward `n`. */
function facets(s) {
  const list = [];
  for (const n of [0, 1]) {
    const [a, b, z0, z1] = [cheekRing(s, CHEEK[n]), cheekRing(s, CHEEK[n + 1]), CHEEK[n][0], CHEEK[n + 1][0]];
    const corner = (p, u) => [lerp(a[p][0], b[p][0], u), lerp(a[p][1], b[p][1], u), lerp(z0, z1, u)];
    for (const j of [1, 2, 3]) {
      const v = [new THREE.Vector3(...corner(j + 1, 0.5)).sub(new THREE.Vector3(...corner(j, 0.5))), new THREE.Vector3(...corner(j, 1)).sub(new THREE.Vector3(...corner(j, 0)))];
      const N = v[0].cross(v[1]).normalize();
      if (N.x * s - N.z < 0) N.negate();
      const at = (u, w, out = 0) => { const [p, q] = [corner(j, u), corner(j + 1, u)]; return [0, 1, 2].map((i) => lerp(p[i], q[i], w) + N.getComponent(i) * out); };
      list.push({ at, n: N.toArray(), head: (u) => corner(1, u)[1], foot: (u) => corner(4, u)[1] });
    }
  }
  return list;
}
const FACE_OUT = 0.11, CROWN = 0.08; // a plate stands this far off the cheek at its edges, and its middle this much farther
/** The mirrors of cheek `s`: a plate of polished steel to each facet, very slightly crowned, in a rim bolted down. A plate's place on the paint map is how far along the ship it lies and how high up the face, so one reflection runs down the whole of it (render/warship.js). */
function mirror(k, s) {
  const [NU, NV] = [6, 4];
  for (const { at, head, foot } of facets(s)) {
    const place = (u) => lerp(0.012, 0.988, u), point = (u, v, off = 0) => at(place(u), 0.03 + 0.94 * v, FACE_OUT + CROWN * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) + off);
    const list = [], uvs = [], uv = (p, u) => [p[2], (p[1] - foot(place(u))) / (head(place(u)) - foot(place(u)))];
    for (let y = 0; y < NV; y++) for (let x = 0; x < NU; x++) {
      const spots = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map(([a, b]) => [a / NU, b / NV]), q = spots.map(([a, b]) => point(a, b)), t = spots.map(([a], i) => uv(q[i], a));
      list.push(s > 0 ? q : q.toReversed());
      uvs.push(s > 0 ? t : t.toReversed());
    }
    quads(k, list, 'glass', uvs);
    const corners = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => point(u, v, -0.01)), back = corners.map((_, i) => point([0, 1, 1, 0][i], [0, 0, 1, 1][i], -0.04));
    quads(k, [s > 0 ? back.toReversed() : back], 'dark'); // its back, seen once it is thrown off
    corners.forEach((c, i) => k.rod(c, corners[(i + 1) % 4], 0.085, { seg: 4, paint: 'metal' }));
    const long = Math.hypot(...corners[0].map((v, i) => v - corners[1][i]));
    k.detail(() => { for (const v of [0.13, 0.87]) for (let u = 0.07; u < 0.95; u += 0.55 / long) k.rod(point(u, v, -0.02), point(u, v, 0.06), 0.06, { seg: 4, paint: 'metal' }); });
  }
}
/** What is left of them: the bed they were bolted to, its frames bare, and a rim of torn steel. */
function bed(k, s) {
  facets(s).forEach(({ at }, n) => {
    for (let i = 0; i < 4; i++) k.rod(at(0.12 + i * 0.25, 0.06, 0.03), at(0.12 + i * 0.25, 0.94, 0.03), 0.07, { seg: 4, paint: 'metal' });
    for (const v of [0.05, 0.95]) for (let i = 0; i < 5; i++) {
      const u = 0.03 + 0.19 * i, w = 0.05 + 0.1 * hash(i, n + v), d = v < 0.5 ? 1 : -1;
      if (hash(i + n, v) < 0.35) continue;
      const [low, top] = [-0.02, 0.09].map((off) => [at(u, v, off), at(u + w * 0.5, v + d * (0.08 + 0.16 * hash(n, i)), off + 0.06), at(u + w, v, off)]);
      const list = [top, low.toReversed(), ...[0, 1, 2].map((c) => [low[c], low[(c + 1) % 3], top[(c + 1) % 3], top[c]])];
      quads(k, (d > 0) === (s > 0) ? list.map((q) => q.toReversed()) : list, 'metal');
    }
  });
}

// ---------- the Splinter ----------

const MUZZLE = [0, 2.4, -2.05]; // the long barrel through its drum's middle: its lance's
const WING_ROOT = 3;            // its wings break off here

/** One of its short barrels from [x, y, z], turned `yaw` outward: thick, stubby, a collar and a dark mouth. */
function stub(k, [x, y, z], yaw, long = 2.2, r = 0.26) {
  const at = (d) => [x + Math.sin(yaw) * d, y, z - Math.cos(yaw) * d];
  k.rod(at(0), at(long * 0.55), r * 1.5, { seg: 8, paint: 'dark' });
  k.rod(at(long * 0.55), at(long), r, { seg: 8, paint: 'metal' });
  k.rod(at(long - 0.28), at(long + 0.04), r * 1.35, { seg: 8, paint: 'patch' });
  k.rod(at(long + 0.04), at(long + 0.07), r * 0.7, { seg: 8, paint: 'soot' });
}

function* splinter(k, rig) {
  // Its spine, over the Lancer's stern, and on the spine's face the drum: nine short barrels in two rows, a longer one through the middle.
  const H = ringed(k, 2.35, [[1.4, 2.3, 0.75, 0.55], [3.6, 2.6, 1.1, 0.65], [10.4, 2.6, 1.1, 0.65], [13, 1.8, 0.75, 0.5]], { paint: () => 'patch', ends: ['soot', 'dark'] });
  skin(k, H, [[1.6, 6.2], [6.35, 10.3]], { salt: 17, across: [2, 1, 1, 1, 1], long: 2.2, faces: [0, 1, 2] });
  for (const j of BOTH[1]) panel(k, H, j, [3.8, 10], [0.25, 0.75], { rise: 0.15, paint: 'accent' });
  slab(k, [4.2, 1.5, 1.0], [0, 2.4, 1.1], 'dark', 0.3);
  for (let i = 0; i < 5; i++) stub(k, [(i - 2) * 0.85, 2.85, 0.8], (i - 2) * 0.17, 2.4);
  for (let i = 0; i < 4; i++) stub(k, [(i - 1.5) * 0.9, 1.95, 0.8], (i - 1.5) * 0.14, 1.9, 0.22);
  k.drum([0, MUZZLE[1]], [[0.7, 0.24, 0.24, 'dark'], [-0.4, 0.24, 0.24, 'metal'], [-1.7, 0.2, 0.2, 'dark'], [-1.7, 0.27, 0.27, 'dark'], [-2.05, 0.27, 0.27, 'dark'], [-2.05, 0.19, 0.19, 'dark'], [-1.95, 0.18, 0.18, 'dark']], { seg: 10, both: false });
  rig.act('drum', { when: 'always' }, () => {
    k.rod([0, MUZZLE[1], -1.7], [0, MUZZLE[1], -1.98], 0.17, { r1: 0.1, seg: 10, paint: 'lamp' });
    for (const [a, b] of [[-0.55, -0.75], [-1.05, -1.25]]) k.rod([0, MUZZLE[1], a], [0, MUZZLE[1], b], 0.245, { seg: 10, paint: 'lamp' }); // the bands that light as it charges
  });
  yield;
  for (const s of SIDES) {
    // A wing out past the Guard's shoulder: it shuts the Guard's back, and carries three barrels. It breaks off at WING_ROOT.
    const sec = (x, z0, z1, t, b) => ({ x, z0, z1, t, b }), root = sec(1.6, 4.9, 11.2, 1.1, -0.35), mid = sec(6.6, 4.9, 10.2, 0.85, -0.35), tip = sec(9.2, 6.2, 9.0, 0.5, -0.05);
    const at = (WING_ROOT - root.x) / (mid.x - root.x), snap = Object.fromEntries(Object.keys(root).map((n) => [n, lerp(root[n], mid[n], at)]));
    const p = (c, z, y) => [s * c.x, y, z], out = (list) => (s > 0 ? list : list.map((q) => q.toReversed()));
    const skinOf = (a, b) => out([[p(a, a.z0, a.t), p(a, a.z1, a.t), p(b, b.z1, b.t), p(b, b.z0, b.t)], [p(a, a.z0, a.b), p(b, b.z0, b.b), p(b, b.z1, b.b), p(a, a.z1, a.b)],
      [p(a, a.z0, a.b), p(a, a.z0, a.t), p(b, b.z0, b.t), p(b, b.z0, b.b)], [p(a, a.z1, a.b), p(b, b.z1, b.b), p(b, b.z1, b.t), p(a, a.z1, a.t)]]);
    const end = (c, x, face) => { const q = [[s * x, c.b, c.z0], [s * x, c.b, c.z1], [s * x, c.t, c.z1], [s * x, c.t, c.z0]]; return (s > 0) === (face > 0) ? q.toReversed() : q; };
    const flat = (list) => list.map((q) => q.map(([x, y, z]) => [x + y, z]));
    const skins = [...skinOf(root, snap), ...skinOf(snap, mid), ...skinOf(mid, tip)], cap = [end(tip, tip.x, 1)];
    quads(k, skins, 'patch', flat(skins));
    quads(k, cap, 'dark', flat(cap));
    rig.act(`wing-${s > 0 ? 1 : 2}`, { when: 'gone' }, () => { // the dark inside of the wing and of its root
      for (const [x, face] of [[WING_ROOT - 0.04, 1], [WING_ROOT + 0.04, -1]]) quads(k, [end(snap, x, face)], 'soot');
      for (let i = 0; i < 7; i++) { const z = 5.3 + i * 0.85, d = i % 2 ? 1 : -1; k.rod([s * (WING_ROOT + d * 0.05), 0.35 + 0.4 * (hash(i, 4) - 0.5), z], [s * (WING_ROOT + d * (0.4 + 0.5 * hash(i, 6))), 0.35, z + 0.2], 0.09, { seg: 5, paint: i % 3 ? 'metal' : 'dark' }); }
    });
    for (const [x0, x1] of [[3.1, 4.7], [4.9, 6.4]]) slab(k, [x1 - x0, 0.18, 3.6], [(s * (x0 + x1)) / 2, 1.03, 7.6], x0 > 4 ? 'body' : 'dark', 0.05);
    slab(k, [1.3, 0.3, 2.2], [s * 7.4, 0.86, 7.6], 'accent', 0.05);
    for (const [x, z, yaw] of [[7.0, 5.4, 0.06], [7.95, 5.9, 0.14], [8.8, 6.5, 0.24]]) stub(k, [s * x, 0.35, z], s * yaw, 2.6, 0.24);
    slab(k, [1.2, 1.3, 5.6], [s * 2.3, 1.35, 8], 'patch', 0.25);
    slab(k, [1.5, 0.9, 3.2], [s * 3.85, -0.75, 8.6], 'dark', 0.25); // a pod of rounds under each wing's root
    engine(k, [s * 2.3, 2.35, 12.4], 0.6);
    engine(k, [s * 5.2, 0.35, 10.6], 0.66);
    slab(k, [1.2, 0.6, 2.2], [s * 5.2, 1.2, 4.4], 'dark', 0.18); // the hooks by which it holds the Guard's back
    slab(k, [1.5, 1.0, 0.8], [s * 5.2, 1.2, 3.2], 'metal', 0.2);
    for (let i = 0; i < 6; i++) port(k, [0.08, 0.14, 0.26], [s * 2.62, 2.5, 5 + i * 0.55]);
    for (let i = 0; i < 5; i++) slab(k, [0.5 + (i % 2) * 0.2, 0.22, 0.55], [s * 1.5, 3.5, 4 + i * 0.95], i % 2 ? 'dark' : 'patch', 0.05);
    for (let i = 0; i < 4; i++) slab(k, [0.6, 0.2, 0.45], [s * (3.5 + i), 1.05, 5.7 + (i % 2) * 0.5], 'dark', 0.04);
    k.rod([s * 3.1, 1.1, 9.6], [s * 6.6, 0.95, 9.6], 0.08, { seg: 6, paint: 'metal' });
    yield;
  }
  slab(k, [4.4, 0.5, 6.2], [0, 1.75, 8], 'dark', 0.12);
  k.rod([0, 3.1, 11.5], [0, 5.0, 12], 0.07, { seg: 5, paint: 'metal' });
  slab(k, [2.2, 0.16, 2.4], [0, 3.48, 8.8], 'soot'); // a grille over its magazine
  for (let i = 0; i < 6; i++) slab(k, [2.2, 0.12, 0.12], [0, 3.55, 7.75 + i * 0.42], 'metal');
}

// ---------- the four designs ----------

const DRAW = { lancer, guard, splinter };
const from = (at, middle) => at.map((v, i) => v - middle[i]);

/** Ships `names` drawn about `middle` in the places they take when locked, a section at a time, then `more`; what they do that `fittings` does not list (a break of a ship's own, on the locked one) is left out. */
const drawing = (names, middle, fittings, more) => function* draw(k, rig) {
  const about = (lay) => k.turned((p) => from(p, middle), lay);
  const own = { act(name, o, lay) { if (fittings.some((f) => f.name === name)) rig.act(name, { ...o, hinge: from(o.hinge ?? [0, 0, 0], middle) }, lay); } };
  for (const name of names) {
    const run = DRAW[name](k, own);
    for (let done = false; !done;) { about(() => { done = run.next().done; }); yield; }
  }
  about(() => more?.(own, k));
};

/** What burns at `at` (kit units, in the locked ship): `r` the reach of the wound in the plate, its flames `long`, its smoke `smoke`. */
const burns = (at, out, r, long, smoke = 0) => ({ at, out, r, long, smoke });
const BREAK = [16, 24, 180];
const mid = (list) => list.reduce((s, p) => s.map((v, i) => v + p[i] / list.length), [0, 0, 0]);
/** The way each mirrored face looks, and its middle. */
const FACES = SIDES.map((s) => {
  const [[z0, , x0], , [z1, , x1]] = CHEEK, l = Math.hypot(x1 - x0, z1 - z0);
  return { s, n: [(s * (z1 - z0)) / l, 0, -(x1 - x0) / l], at: mid(facets(s).map((f) => f.at(0.5, 0.5, FACE_OUT))) };
});
/** A mirror as the sim has it: its radius, and how far out along its face's way it is seated of that (sim/boss.js SEAT). */
export const MIRROR_R = 50;
const MIRROR_SEAT = 0.05;

/** Each ship's fittings, in the order of the sim's parts, then what only works or shows; places in the locked ship. */
const FITTED = {
  guard: [
    ...FACES.map(({ at, n }, i) => ({ name: `mirror-${i + 1}`, kind: 'mirror', at, normal: n, size: [4, 9], wound: burns(at, n, 5, 14, 90) })),
    ...SIDES.map((s, i) => ({ name: `yoke-${i + 1}`, kind: 'yoke', at: [s * YOKE.x, YOKE.y, -2.4], normal: [0, 1, 0], size: [3, 4], wound: null })),
    { name: 'lens', kind: 'lens', at: LENS, normal: [0, 0, -1], size: [0.7, 0.7], wound: null },
  ],
  lancer: [
    { name: 'lance', kind: 'lance', at: [0, 0, LANCE_TIP], normal: [0, 0, -1], size: [1, 1], wound: null },
    { name: 'radiators', kind: 'radiators', at: [0, 0, 0.5], normal: [0, 1, 0], size: [4, 7], wound: null },
    { name: 'pods', kind: 'pods', at: [0, POD.y, 8.2], normal: [0, 0, 1], size: [7, 7], wound: null },
    { name: 'bridge', kind: 'bridge', at: [0, 2, 4], normal: [0, 1, 0], size: [2, 3], wound: null },
  ],
  splinter: [{ name: 'drum', kind: 'drum', at: MUZZLE, normal: [0, 0, -1], size: [4, 2], wound: null }],
};
/** Where each ship's hull itself opens as it is worn down, on its right and on its left. */
const SCARRED = {
  guard: { shoulder: burns([7.0, 0.6, -0.4], [0.85, 0.5, 0], 7, 16, 120) },
  lancer: { flank: burns([1.6, 0.6, 1.5], [0.9, 0.45, 0], 5, 12, 60), root: burns([1.1, 0.9, -6.2], [0.6, 0.8, 0], 5, 10) },
  splinter: { wing: burns([6.0, 0.9, 7.6], [0.1, 1, 0], 8, 16, 100), spine: burns([1.7, 3.2, 6.4], [0.5, 0.85, 0], 6, 12, 70) },
};
const scarsOf = (names) => names.flatMap((ship) => Object.entries(SCARRED[ship]).flatMap(([name, { at: [x, y, z], out: [a, b, c], ...w }]) => SIDES.map((s) => ({ name: s > 0 ? name : `${name}-left`, wound: { ...w, at: [s * x, y, z], out: [s * a, b, c] } }))));
/** Hull boxes, places in the locked ship: [x, y, z] and half as wide, tall and long. */
const both = (list) => list.flatMap(([x, ...b]) => SIDES.map((s) => [s * x, ...b]));
const BODY = {
  lancer: [[0, 0, -18, 0.8, 0.4, 2.0], [0, 0, -12, 1.5, 0.85, 4.0], [0, 0, -5.4, 1.35, 1.3, 2.8], [0, 0, 1.8, 1.75, 1.5, 4.6], [0, 0, 8.6, 1.7, 1.45, 2.6], [0, 0, 12.4, 1.45, 1.1, 1.4], [0, 2.4, 10.3, 0.25, 1.2, 1.3]],
  guard: [
    ...both([[2.1, -0.05, -8.3, 0.4, 0.95, 0.8], [2.6, -0.05, -6.75, 0.85, 1.4, 0.75], [3.05, -0.1, -5.2, 1.25, 1.75, 0.8], [3.75, -0.1, -3.6, 1.85, 1.95, 0.8], [4.4, -0.05, 0.2, 2.5, 2.15, 3.0], [4.35, -0.1, 3.9, 2.25, 1.8, 0.75]]),
    [4.9, 2.6, 0.9, 1.1, 0.6, 1.5], [0, 2.25, -2.4, 3.2, 0.5, 2.0], // its bridge and its yoke
    [0, -2.45, -7.3, 1.1, 0.55, 1.6], [0, -2.65, -3.9, 2.3, 1.0, 1.8], [0, -2.7, 0.5, 2.65, 1.1, 2.6], [0, -2.6, 4.2, 1.8, 0.7, 1.1], [0, -4.3, -0.4, 0.25, 0.7, 1.6],
  ],
  splinter: [
    [0, 2.4, -0.4, 2.2, 0.9, 1.4], [0, 2.4, 6.9, 2.6, 1.15, 5.9], [0, 2.4, 12.9, 2.9, 0.75, 0.6],
    ...both([[4.4, 0.4, 7.8, 2.2, 0.75, 3.1], [7.8, 0.35, 7.6, 1.3, 0.5, 1.6], [7.9, 0.35, 4.6, 1.2, 0.4, 1.6], [5.2, 0.4, 10.6, 0.85, 0.85, 1.0], [2.35, 1.0, 8, 0.85, 0.9, 2.9], [3.85, -0.75, 8.6, 0.75, 0.45, 1.6], [5.2, 1.25, 3.9, 0.75, 0.55, 1.3]]),
  ],
};
/** What the Lancer puts out once it is free: its radiators, its pods and its bridge. */
const UNFOLDED = [...both([[3.4, -1.45, 0.1, 1.7, 0.4, 3.3], [3.5, -0.1, 8.2, 0.9, 0.9, 3.6]]), [0, 2.4, 3.9, 1.1, 1.2, 1.6]];

/** Where the locked ship breaks, along it, and the Lancer. */
const CUTS = [-6.8, 3.9], LANCER_CUTS = [-7.3, 5.8];
const cutFittings = (cuts) => cuts.map((z, i) => ({ name: `break-${i + 1}`, kind: 'break', at: [0, 0, z], normal: [0, 1, 0], size: [4, 4], wound: burns([0, 1.2, z], [0, 1, 0], ...BREAK) }));

// ---------- as the sim and the picture have them, in the world's units about their own middles ----------

const freeze = (o) => { if (o && typeof o === 'object') { Object.values(o).forEach(freeze); Object.freeze(o); } return o; };
const LOOK = { // cold grey steel over dark works, faded rust-orange stripes, warm ports; the lance and its lamps a pale blue
  paints: { body: 0x8d96a1, patch: 0x7d8691, dark: 0x5b636d, metal: 0x838b95, accent: 0xa6522a, glass: 0x0a1118, soot: 0x0c0d10, vein: 0xffe2a8, lamp: 0x8cd9ff, fire: 0xff8a2c },
  fill: 0.46, window: 0.6, lamp: 1.15, worn: 1, steel: true, flame: { color: 0xffb060, long: 30, radius: 150, burn: 0.45 },
};
/** Where hands and fire have marked them (render/worn.js), on the right side, by ship; its engines' fans are their own. */
const SOOT = {
  lancer: [{ at: [0.7, 0, -19], r: 0.9, along: [0, 0, 1], long: 5, dark: 0.8 }, { at: [0.9, 1.1, -7.4], r: 0.9, along: [0.1, 0.1, 1], long: 4, dark: 0.75 }, { at: [0.9, 1.5, 2.5], r: 1.1, scuff: 1 }],
  guard: [{ at: [4.45, 1.9, 3.4], r: 1.6, along: [0, 0.1, -1], long: 3.5, dark: 0.8 }, { at: [4.6, 2.2, -3.0], r: 1.1, along: [0.1, 0, -1], long: 2.6, dark: 0.7 }, { at: [3.0, 2.1, 1.2], r: 1.3, scuff: 1 }, { at: [0, -2.4, -8.6], r: 0.9, along: [0, 0, 1], long: 3, dark: 0.75 }],
  splinter: [{ at: [1.2, 3.0, 0.8], r: 1.6, along: [0, 0.15, 1], long: 5, dark: 0.85 }, { at: [7.9, 0.6, 5.0], r: 1.2, along: [0, 0, 1], long: 4, dark: 0.8 }, { at: [1.4, 3.5, 9], r: 1.3, scuff: 1 }],
};
/** A design of ships `names` about `middle`. */
function design({ id, name, names, middle, length, fittings, more, ...rest }) {
  const local = (p) => world(from(p, middle)), wound = (w) => w && { ...w, at: local(w.at), r: w.r };
  return freeze({
    id, name, unit: UNIT, length, draw: drawing(names, middle, fittings, more), look: LOOK,
    fittings: fittings.map((f) => ({ ...f, at: local(f.at), size: world(f.size), wound: wound(f.wound) })),
    scars: scarsOf(names).map((f) => ({ ...f, wound: wound(f.wound) })),
    soot: names.flatMap((n) => SOOT[n]).map((s) => ({ ...s, at: local(s.at), r: s.r * UNIT, ...(s.long && { long: s.long * UNIT }) })),
    ...rest,
  });
}
const cutsAbout = (cuts, middle) => cuts.map((z) => (z - middle[2]) * UNIT);

const LOCKED = ['guard', 'lancer', 'splinter'], CENTRE = [0, 0, 0];
/** The three locked together. */
export const PRISM = design({
  id: 'prism', name: 'Prism', names: LOCKED, middle: CENTRE, length: 335, fittings: [...LOCKED.flatMap((n) => FITTED[n]), ...cutFittings(CUTS)], cuts: cutsAbout(CUTS, CENTRE),
  more(rig, k) {
    rig.act('break-1', { when: 'gone' }, () => { torn(k, [0, 0, CUTS[0]], [1.0, 0.9], 1); for (const s of SIDES) torn(k, [s * 2.9, -0.1, CUTS[0]], [0.95, 1.4], 3 + s); torn(k, [0, -2.45, CUTS[0]], [1.4, 0.6], 7); });
    rig.act('break-2', { when: 'gone' }, () => { torn(k, [0, 0, CUTS[1]], [1.5, 1.3], 11); torn(k, [0, 2.4, CUTS[1]], [2.4, 0.9], 12); });
  },
});
/** Each of the three on its own: the Lancer, the Guard, the Splinter. */
export const PRISM_SHIPS = freeze({
  lancer: design({
    id: 'lancer', name: 'Lancer', names: ['lancer'], middle: MIDDLE.lancer, length: 335, fittings: [...FITTED.lancer, ...cutFittings(LANCER_CUTS)], cuts: cutsAbout(LANCER_CUTS, MIDDLE.lancer),
    more(rig, k) { LANCER_CUTS.forEach((z, i) => rig.act(`break-${i + 1}`, { when: 'gone' }, () => torn(k, [0, 0, z], [i ? 1.6 : 0.95, i ? 1.4 : 0.85], 21 + i))); },
  }),
  guard: design({
    id: 'guard', name: 'Guard', names: ['guard'], middle: MIDDLE.guard, length: 152, pieces: 3,
    fittings: [...FITTED.guard, ...SIDES.map((s, i) => ({ name: `cheek-${i + 1}`, kind: 'break', at: [s * 2.4, -1.4, -1], normal: [0, -1, 0], size: [2, 6], wound: burns([s * 2.6, -1.6, -1], [s * 0.7, 0.7, 0], ...BREAK) }))],
    /** Its two cheeks come off its keel: 0 the right one, 1 the keel, 2 the left. */
    pieceOf([x, y]) { const [a, b] = [Math.abs(x) / UNIT, y / UNIT + MIDDLE.guard[1]]; return b > -1.6 || (a > 2.9 && b > -2.4) ? (x > 0 ? 0 : 2) : 1; },
    more(rig, k) { SIDES.forEach((s, i) => rig.act(`cheek-${i + 1}`, { when: 'gone' }, () => { for (let n = 0; n < 7; n++) { const z = -4.8 + n * 1.15, x = 2.2 + hash(n, 7); k.rod([s * x, -1.45, z], [s * (x + 0.4 * (hash(n, 3) - 0.5)), -2.0 - 0.6 * hash(n, 5), z + 0.3], 0.13, { seg: 5, paint: n % 3 ? 'metal' : 'soot' }); } })); },
  }),
  splinter: design({
    id: 'splinter', name: 'Splinter', names: ['splinter'], middle: MIDDLE.splinter, length: 155, pieces: 3,
    fittings: [...FITTED.splinter, ...SIDES.map((s, i) => ({ name: `wing-${i + 1}`, kind: 'break', at: [s * WING_ROOT, 0.35, 8], normal: [s, 0, 0], size: [2, 6], wound: burns([s * WING_ROOT, 0.7, 8], [0, 1, 0], ...BREAK) }))],
    /** Its two wings snap off its spine: 0 the right one, 1 the spine, 2 the left. */
    pieceOf: ([x]) => (Math.abs(x) > WING_ROOT * UNIT ? (x > 0 ? 0 : 2) : 1),
  }),
});

const boxed = (list, middle) => list.map(([x, y, z, ...half]) => [...world(from([x, y, z], middle)), ...world(half)]);
const hullParts = (boxes) => boxes.map(([x, y, z, w, h, l]) => part('hull', 'box', [2 * w, 2 * h, 2 * l], [x, y, z]));
/** Pieces a ship breaks into (sim/breakup.js): each `[its middle, the spheres that stand for it, which way it goes]`. */
const pieces = (list, middle) => list.map(([center, spheres, out]) => ({ center: world(from(center, middle)), spheres: spheres.map(([x, y, z, r]) => [...world(from([x, y, z], middle)), r * UNIT]), ...(out && { out }) }));
/** An end: blasts run over it ([when, where, how big]), then a greater one at each of `at`. */
const falls = (runs, at, large, middle) => ({ runs: runs.map(([when, p, size]) => [when, world(from(p, middle)), size]), at: at.map((p) => world(from(p, middle))), large });

/** What the locked ship is planned from, for shipplan.js to finish: its mirrors its mounts; `apart`, where each of the three lies in it and which way it goes as they part. */
export function prismPlan() {
  const boxes = boxed(LOCKED.flatMap((n) => BODY[n]), CENTRE);
  return {
    design: 'prism', reach: PRISM_REACH, warship: 1, boxes, parts: hullParts(boxes), guns: [world([0, 0, LANCE_TIP])], engines: [], emitter: world([0, 0, LANCE_TIP]),
    mounts: FACES.map(({ s, n, at }) => ({ kind: 'reflector', variant: s > 0 ? 'warship' : 'leftmirror', pos: world(at).map((v, i) => v - n[i] * MIRROR_R * MIRROR_SEAT), normal: n, size: MIRROR_R / PRISM_REACH })),
    apart: Object.fromEntries(SHIPS.map((ship, i) => [ship, { at: world(MIDDLE[ship]), out: [[0, 0, -1], [0, -1, 0], [0, 0.8, 0.6]][i] }])),
    breaks: pieces([
      [[0, 0, -12], [[0, 0, -16, 1], [0, 0, -11, 1.5], [2.2, 0, -8, 0.9], [-2.2, 0, -8, 0.9]]],
      [[0, 0, -1.4], [[0, 0, -1.4, 2.2], [4.4, 0, -2.2, 2.2], [-4.4, 0, -2.2, 2.2], [4.4, 0, 1.4, 2.2], [-4.4, 0, 1.4, 2.2]]],
      [[0, 1.2, 8.4], [[0, 1.4, 6.5, 2.4], [0, 1.2, 11, 2.2], [5.5, 0.4, 7.8, 1.6], [-5.5, 0.4, 7.8, 1.6]]],
    ], CENTRE),
    falls: falls([[0.2, [0, 0, -14], 12], [0.7, [4.5, 1.6, -3], 14], [1.2, [-5, 1, 6], 14], [1.7, [-3.5, -1.5, -4], 14], [2.1, [1.5, 3, 9], 16]], CUTS.map((z) => [0, 0, z]), 34, CENTRE),
  };
}

/** Each of the three's own: where its lance leaves it, its boxes, and how it breaks up. */
const SHIP_PLANS = {
  lancer: {
    mouth: [0, 0, LANCE_TIP], boxes: [...BODY.lancer, ...UNFOLDED],
    breaks: [[[0, 0, -13], [[0, 0, -16.5, 1], [0, 0, -11, 1.5]]], [[0, 0, -0.8], [[0, 0, -4, 1.6], [0, 0, 0, 1.8], [0, 0.4, 3.6, 1.9]]], [[0, 0, 9.5], [[0, 0, 7.6, 1.8], [0, 0, 11, 1.7]]]],
    falls: [[[0.2, [0, 0.6, -14], 9], [0.8, [1.5, 0, -4], 10], [1.4, [-1.5, 0.5, 3], 11], [2.0, [0.5, 1, 10], 12]], LANCER_CUTS.map((z) => [0, 0, z]), 22],
  },
  guard: {
    mouth: LENS, boxes: BODY.guard,
    breaks: [[[4.2, 0, -1.6], [[3.6, 0, -4.4, 1.9], [4.5, 0, 0.8, 2.3]], [1, 0.25, 0]], [[0, -2.6, -1], [[0, -2.6, -4, 1.3], [0, -2.7, 1.4, 1.7]], [0, -0.7, 0.3]], [[-4.2, 0, -1.6], [[-3.6, 0, -4.4, 1.9], [-4.5, 0, 0.8, 2.3]], [-1, 0.25, 0]]],
    falls: [[[0.2, [5, 1.5, -2], 10], [0.8, [-4, 1.5, 2], 11], [1.4, [0, -2.8, -5], 11], [2.0, [4.4, 0, 3.8], 13]], SIDES.map((s) => [s * 2.6, -1.6, -1]), 22],
  },
  splinter: {
    mouth: MUZZLE, boxes: BODY.splinter,
    breaks: [[[5.8, 0.4, 7.6], [[4.4, 0.4, 8, 1.7], [7.6, 0.3, 7.2, 1.3]], [1, 0.3, 0.2]], [[0, 2.3, 6.4], [[0, 2.4, 2, 1.8], [0, 2.3, 7, 2.1], [0, 2.3, 11, 1.9]], [0, 0.4, -0.6]], [[-5.8, 0.4, 7.6], [[-4.4, 0.4, 8, 1.7], [-7.6, 0.3, 7.2, 1.3]], [-1, 0.3, 0.2]]],
    falls: [[[0.2, [0, 2.6, 0.5], 10], [0.8, [6, 0.8, 7], 10], [1.4, [-6.5, 0.8, 6.5], 11], [2.0, [0, 2.6, 11], 12]], SIDES.map((s) => [s * WING_ROOT, 0.5, 8]), 20],
  },
};
/** What `ship` of the three ('lancer', 'guard' or 'splinter') is planned from. */
export function prismShipPlan(ship) {
  const middle = MIDDLE[ship], own = SHIP_PLANS[ship], boxes = boxed(own.boxes, middle), mouth = world(from(own.mouth, middle));
  return { design: ship, reach: SHIP_REACH[ship], size: SHIP_REACH[ship], warship: 1, boxes, parts: hullParts(boxes), guns: [mouth], engines: [], emitter: mouth, breaks: pieces(own.breaks, middle), falls: falls(...own.falls, middle) };
}

const UP = new THREE.Vector3(0, 1, 0), STRIPS = 3, THICK = 0.15;
/** The mirror on the right side (`s` 1) or the left (-1) as a shot meets it, in its own frame (its top out along its face's way): a thin box to each third of each of its plates. */
export function mirrorSolids(s) {
  const { n, at: middle } = FACES[s > 0 ? 0 : 1], back = new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(...n)).invert();
  const v3 = (p) => new THREE.Vector3(...p);
  return facets(s).flatMap((f) => Array.from({ length: STRIPS }, (_, i) => {
    const u = (i + 0.5) / STRIPS, center = v3(f.at(u, 0.5, FACE_OUT + CROWN - THICK)), out = v3(f.n);
    const along = v3(f.at(1, 0.5)).sub(v3(f.at(0, 0.5))), long = along.length() / STRIPS / 2, tall = v3(f.at(u, 1)).distanceTo(v3(f.at(u, 0))) / 2;
    along.addScaledVector(out, -along.dot(out)).normalize();
    const turn = back.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(along, out, new THREE.Vector3().crossVectors(along, out))));
    return { type: 'box', center: center.sub(v3(middle)).multiplyScalar(UNIT).applyQuaternion(back).toArray(), half: world([long, THICK, tall]), turn };
  }));
}
