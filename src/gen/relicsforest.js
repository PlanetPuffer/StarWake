// The forest world's own landmark (docs/superpowers/specs/2026-12-24-planet-fights-design.md): the elder, a tree ten times as tall as the wood
// round it, its top long broken off, with a lookout built round it by the people who work there. Drawn in gen/shipkit/relicsforest.js, in units
// of UNIT; whatever is drawn there has its solid here.
import { TAU, UNIT, ball, box, euler, layer, onRing, rod, round } from './relickit.js';

/** The trunk by height: how far up, how thick; and how far it leans off straight there. */
export const TRUNK = [[-2.4, 3.3], [0, 2.75], [1.6, 2.15], [4, 1.8], [9, 1.5], [14, 1.2], [18, 0.95], [21.5, 0.75]];
export const trunkAt = (y) => { const i = Math.max(1, TRUNK.findIndex((k) => k[0] >= y)), [a, b] = [TRUNK[i - 1], TRUNK[i]]; return a[1] + ((b[1] - a[1]) * (y - a[0])) / (b[0] - a[0]); };
export const lean = (y) => 0.75 * Math.sin(Math.max(0, y) / 7);
/** A point `at` drawn up along the trunk's own line. */
export const leant = ([x, y, z]) => [x + lean(y), y, z];

/** Its boughs: where each leaves the trunk, which way, how far out it goes and how far up by then, how thick, and the masses of leaf on it: [share of the way out, aside, over it, how wide]. */
export const BOUGHS = [
  { y: 8.2, way: 0.5, out: 8.6, up: 2.6, thick: 0.62, leaf: [[1, 0, 0.5, 3.5], [0.62, 1.5, 0.9, 2.5]] },
  { y: 9.6, way: 3.5, out: 9.4, up: 2.9, thick: 0.66, leaf: [[1, 0, 0.5, 3.7], [0.64, -1.8, 0.9, 2.6]] },
  { y: 11.6, way: 2.0, out: 7.6, up: 2.6, thick: 0.52, leaf: [[1, 0, 0.5, 3.1]] },
  { y: 12.6, way: 5.1, out: 8.2, up: 3.0, thick: 0.55, leaf: [[1, 0, 0.5, 3.3], [0.6, 1.3, 0.8, 2.2]] },
  { y: 15.2, way: 0.0, out: 6.2, up: 2.4, thick: 0.44, leaf: [[1, 0, 0.4, 2.8]] },
  { y: 16.4, way: 2.9, out: 5.8, up: 2.5, thick: 0.42, leaf: [[1, 0, 0.4, 2.7]] },
  { y: 18.4, way: 4.4, out: 4.2, up: 2.4, thick: 0.36, leaf: [[1, 0, 0.4, 2.2]] },
  { y: 6.2, way: 4.6, out: 4.6, up: 0.5, thick: 0.4, leaf: [] }, // dead, and broken short
  { y: 13.8, way: 1.2, out: 3.6, up: 1.5, thick: 0.3, leaf: [] },
];
export const LEAF_FLAT = 0.4; // a mass of leaf is this high, over and under its middle, by how wide
/** `t` of the way along a bough: out first, then up. */
export const boughAt = ({ y, way, out, up }, t) => { const [x, , z] = onRing(way, out * t, 0); return [x + lean(y), y + up * t ** 1.7, z]; };
export const leafAt = (bough, [t, aside, over]) => { const p = boughAt(bough, t), a = bough.way; return [p[0] - Math.sin(a) * aside, p[1] + over, p[2] + Math.cos(a) * aside]; };

/** Its roots: which way each runs; the line of one, [out, height, how thick]. */
export const ROOTS = [0.2, 1.3, 2.2, 3.3, 4.3, 5.3];
export const ROOT = [[1.2, 2.3, 0.95], [3.0, 0.9, 0.8], [5.2, 0.05, 0.6], [7.6, -1.3, 0.36]];
export const rootAt = (way, [out, y, r]) => [onRing(way, out, y), r];

/** The lookout: a deck round the trunk so high and wide, two huts on it, [which way, how large], and the ladder up. */
export const LOOKOUT = { y: 6.9, wide: 3.7, struts: 8, huts: [[1.2, [1.25, 1.1, 1.5]], [3.9, [1.1, 0.95, 1.2]]], ladder: 2.75, mast: 5.2 };
export const hutAt = ([way]) => { const [x, , z] = onRing(way, LOOKOUT.wide - 0.95, 0); return [x + lean(LOOKOUT.y), LOOKOUT.y, z]; };

const beside = ([x, y, z]) => [x + lean(LOOKOUT.y), y, z]; // round the trunk where the lookout is
export const struts = round(LOOKOUT.struts).map((a) => [onRing(a, 1.4, LOOKOUT.y - 2.2), onRing(a, LOOKOUT.wide - 0.4, LOOKOUT.y - 0.25)].map(beside));
export const MAST = [beside(onRing(2.5, LOOKOUT.wide - 0.5, LOOKOUT.y)), beside(onRing(2.5, LOOKOUT.wide - 0.5, LOOKOUT.y + LOOKOUT.mast))];
export const LADDER = [beside(onRing(0.1, LOOKOUT.ladder + 0.9, 0)), beside(onRing(0.1, LOOKOUT.wide - 0.2, LOOKOUT.y))];
const chain = (at, n) => Array.from({ length: n }, (_, i) => [at(i / n), at((i + 1) / n)]);
const elder = [
  ...chain((t) => -2.4 + 23.9 * t, 18).map(([a, b]) => rod(leant([0, a, 0]), leant([0, b, 0]), trunkAt(a) * 0.98, trunkAt(b) * 0.98)),
  rod(leant([0, 20.4, 0]), leant([0, 22.7, 0]), 0.82, 0.66), rod(leant([0.35, 22.4, 0]), leant([0.35, 23.4, 0.1]), 0.3, 0.12),
  ...BOUGHS.flatMap((b) => [
    ...chain((t) => t, 5).map(([s, t]) => rod(boughAt(b, s), boughAt(b, t), b.thick * (1.15 - 0.65 * s), b.thick * (1.15 - 0.65 * t))),
    ...b.leaf.flatMap((l) => { const [x, y, z] = leafAt(b, l), R = l[3]; return [ball([x, y, z], R * LEAF_FLAT), ...round(7).map((a) => ball([x + Math.cos(a) * R * 0.42, y, z + Math.sin(a) * R * 0.42], R * 0.36)), ...round(12).map((a) => ball([x + Math.cos(a) * R * 0.74, y, z + Math.sin(a) * R * 0.74], R * 0.24))]; }),
  ]),
  ...ROOTS.flatMap((way) => ROOT.slice(1).map((to, i) => { const [a, r0] = rootAt(way, ROOT[i]), [b, r1] = rootAt(way, to); return rod(a, b, r0, r1); })),
  ...[2.1, 3.15].flatMap((r) => round(Math.ceil((TAU * r) / 0.8)).map((a) => ball(beside(onRing(a, r, LOOKOUT.y - 0.12)), 0.55))),
  ...round(56).map((a) => ball(beside(onRing(a, LOOKOUT.wide - 0.2, LOOKOUT.y - 0.1)), 0.3)),
  ...struts.map(([a, b]) => rod(a, b, 0.13)), rod(...LADDER, 0.32), rod(...MAST, 0.1),
  ...LOOKOUT.huts.map((hut) => { const [x, y, z] = hutAt(hut), [w, h, d] = hut[1]; return box([x, y + h * 0.62, z], [w * 0.55, h * 0.62, d * 0.55], { turn: euler(0, -hut[0]) }); }),
];
export const FOREST = { elder };
const lay = layer(FOREST);

/** How each stands (see gen/relics.js). */
export const FOREST_RELICS = {
  /** The elder, where the ground is level enough for its roots to go into it all round. */
  elder(r, { P, floor, ground, leg, face }) {
    const ends = ROOTS.map((way) => onRing(way, ROOT[3][0] * UNIT, 0)), beds = ends.map(([u, , v]) => floor(u, v)), y = Math.min(ground, ...beds) + 5;
    if (Math.max(ground, ...beds) - y > 9) return null;
    const pieces = [{ shape: 'elder', at: P(0, y, 0), turn: face(euler(0)) }];
    return { pieces, legs: [leg(0, 0)], lay: () => lay(pieces), about: 130 };
  },
};
