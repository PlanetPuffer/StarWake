// The Talon's shape, the Compact's capital ship (docs/superpowers/specs/2026-12-24-capital-look-design.md, "The Compact ship"): its
// three shells of armour, their fellows under the hull, its raked prow, and the places its parts and guns stand, in the ship
// kit's units (loft.js UNIT of the world's to one), for its plan (../talonplan.js) to put solids to and for its drawing
// (talon.js) to draw. A slim keeled hull with a gallery of bays down each flank; each shell wider than the one ahead, lapping
// the next, and filled by the hull it lies on; in each shoulder a shield emitter in a well, under a shutter that draws back forward. Forward -z, up +y.
import { add, cross, dot, lerp, sub, unit } from './armour.js';
import { UNIT } from './loft.js';
import { mix } from './works.js';

/** How far a shell's ridge leads its lower edges. */
export const LEAD = 7;
/**
 * Shell `rows` ([z, half width, height]) over the hull (`dir` 1) or under it (-1), its lower edge at height `lip`, its ridge `lead`
 * ahead of its edges, `wall` thick: at each row the points of its outer face `O` and its inner `I` (ridge, shoulder, brow, lip);
 * `at(z, x, inner)` its height there, or null off its ends; `wide(z)` its half width where its edge is at `z`; `face(d)` its outer and `back(d)` its inner points `d` ahead of its after edge.
 */
function shell(rows, dir, lip, { lead = LEAD, wall = 1.5, brow = 1.7 } = {}) {
  const put = (w, z) => ([x, y]) => [x, y * dir, z - lead * (1 - x / w)];
  const all = rows.map(([z, w, h]) => ({ O: [[0, h], [w * 0.4, h - 0.5], [w, lip + brow], [w, lip]].map(put(w, z)), I: [[0, h - wall], [w * 0.4 - 0.4, h - 0.5 - wall], [w - wall * 0.8, lip + brow - 0.2], [w - wall * 0.8, lip]].map(put(w, z)) }));
  const row = (z) => { let i = 0; while (i < rows.length - 2 && z > rows[i + 1][0]) i++; const [a, b] = [rows[i], rows[i + 1]], t = (z - a[0]) / (b[0] - a[0]); return a.map((v, c) => mix(v, b[c], t)); };
  const high = (z, x, inner = false) => {
    let s = z + lead; for (let i = 0; i < 4; i++) s = z + lead * (1 - Math.abs(x) / row(s)[1]);
    if (s < rows[0][0] || s > rows.at(-1)[0]) return null;
    const [, w, h] = row(s), X = Math.abs(x), d = inner ? wall : 0;
    return X > w ? null : dir * (X < w * 0.4 ? h - 0.5 * (X / w / 0.4) - d : mix(h - 0.5 - d, lip + brow - (inner ? 0.2 : 0), (X / w - 0.4) / 0.6));
  };
  const face = (d) => { const s = rows.at(-1)[0] - d, [, w, h] = row(s); return [[0, h], [w * 0.4, h - 0.5], [w, lip + brow]].map(put(w, s)); };
  const back = (d) => { const s = rows.at(-1)[0] - d, [, w, h] = row(s); return [[0, h - wall], [w * 0.4 - 0.4, h - 0.5 - wall], [w - wall * 0.8, lip + brow - 0.2], [w - wall * 0.8, lip]].map(put(w, s)); };
  return { rows: all, dir, lip, at: high, wide: (s) => row(Math.min(rows.at(-1)[0], Math.max(rows[0][0], s)))[1], face, back, long: rows.at(-1)[0] - rows[0][0] };
}

/** The shells over the hull, bow to stern, and their fellows under it. */
export const OVER = [
  shell([[-24, 8.6, 6.8], [-19, 10.4, 8.2], [-7, 11.7, 9.3], [-4.4, 11.9, 9.5]], 1, 3.6),
  shell([[-6, 10.6, 7.9], [-1, 13.0, 10.4], [12, 14.8, 12.0], [14.6, 15.0, 12.2]], 1, 3.6),
  shell([[13, 13.6, 10.6], [18.5, 16.4, 13.2], [33.4, 18.6, 14.8], [36.4, 18.7, 14.8]], 1, 3.6),
];
export const UNDER = [
  shell([[-22, 7.4, 8.2], [-17, 9.0, 9.2], [-3, 10.2, 10.2]], -1, 4.3),
  shell([[-5, 9.0, 8.8], [0, 11.4, 11.0], [16, 13.0, 12.4]], -1, 4.3),
  shell([[14, 11.8, 11.0], [19.5, 14.2, 13.2], [35, 15.8, 14.0]], -1, 4.3),
];

/** How deep an emitter's well is let into its shell; its walls lean out as they rise, so that nothing that comes into it is held there. */
export const WELL = 1.3;
/** The opening in a shell's shoulder: its corners `q` (upper fore, upper aft, lower aft, lower fore), its floor's `low`, its way out `n`, along it `axis`, down its face `down`, its middle. */
export function opening(s) {
  const [a, b] = [s.rows[1].O, s.rows[2].O], g = (r, u) => lerp(r[1], r[2], u), [A, B, C, D] = [g(a, 0), g(b, 0), g(b, 1), g(a, 1)], t = 0.09, r = 0.055;
  const q = [[r, t], [1 - r, t], [1 - r, 1 - t], [r, 1 - t]].map(([u, v]) => lerp(lerp(A, B, u), lerp(D, C, u), v)), n = unit(cross(sub(q[1], q[0]), sub(q[3], q[0]))), axis = unit(sub(q[1], q[0])), down = unit(cross(n, axis));
  const low = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v], e) => add(add(add(q[e], axis, u * WELL), down, v * WELL), n, -WELL));
  return { whole: [A, B, C, D], q, low, n, axis, down, mid: q.reduce((p, v) => add(p, v, 0.25), [0, 0, 0]) };
}
const seat = (s) => { const { mid, n } = opening(s); return { at: add(mid, n, -WELL + 0.25), up: n }; };

/** A shutter over each well: its `count` leaves, each `thick`; how far off the plate they lie drawn back, and from one to the next. */
export const LEAVES = { count: 3, thick: 0.2, seat: 0.4, pitch: 0.32 };
/**
 * The leaves of shell `s`'s starboard shutter: each its corners `shut` (as opening's), flush in the shoulder, `raised` on its rams, and
 * `open`, run forward and stacked on the shell's first stretch, which every one of them clears; there nothing stands over the well,
 * and no gun's line is cut.
 */
export function leavesOf(s) {
  const { q, n } = opening(s), [a, b] = [s.rows[0].O, s.rows[1].O], bed = [a[1], b[1], b[2], a[2]], way = unit(cross(sub(bed[2], bed[0]), sub(bed[3], bed[1]))), up = dot(way, n) < 0 ? way.map((v) => -v) : way;
  const top = Math.max(...bed.map((p) => dot(p, up))), flat = bed.map((p) => add(p, up, top - dot(p, up))), on = (c, u, v) => lerp(lerp(c[0], c[1], u), lerp(c[3], c[2], u), v);
  const { count, seat: rest, pitch } = LEAVES, long = Math.hypot(...sub(q[1], q[0])) / count, share = long / Math.hypot(...sub(flat[1], flat[0])), end = 1.06;
  return Array.from({ length: count }, (_, i) => {
    const gap = 0.06 / long / count, u = [i / count + gap, (i + 1) / count - gap], h = rest + i * pitch, at = [[0, 0], [1, 0], [1, 1], [0, 1]];
    const shut = at.map(([x, y]) => add(on(q, u[x], y ? 0.985 : 0.015), n, -0.02));
    return { n, up, shut, raised: shut.map((p) => add(p, n, h)), open: at.map(([x, y]) => add(on(flat, end - share + x * share, y ? 0.95 : 0.05), up, h)) };
  });
}
/** A point of shell `s`'s crown, `x` out from its ridge, at `z`. */
export const crown = (s, z, x) => [x, s.at(z, x), z];
/** A raked prow: the shells' faces carried forward, its deck running down and its keel up to a short upright stem. [z, half width, up, down] */
export const PROW = [[-44.4, 1.4, 2.8, 3.5], [-40.6, 4.3, 3.6, 4.3], [-36, 6.6, 4.5, 5.1], [-30, 7.6, 5.3, 5.7], [-21.9, 8.0, 5.6, 5.8]];
export const prowAt = (z) => { let i = 0; while (i < PROW.length - 2 && z > PROW[i + 1][0]) i++; const [a, b] = [PROW[i], PROW[i + 1]], t = Math.max(0, (z - a[0]) / (b[0] - a[0])); return a.map((v, c) => mix(v, b[c], t)); };
/** Half its outline, ridge to keel, `d` proud, its flank at `z` and its ridge `lead` ahead of that, its keel `foot` behind. */
export function prowRing(z, d, lead = 0, foot = 0) {
  return [[0, 1], [0.42, 1], [1, 0.42], [1, -0.4], [0.42, -1], [0, -1]].map(([u, v]) => { const Z = z - (1 - u) * (v > 0 ? lead : -foot), [, w, t, b] = prowAt(Z); return [u * w + (u ? d : 0), v > 0 ? v * t + (v === 1 ? d : 0) : v * b - (v === -1 ? d : 0), Z]; });
}

/** The bridge's roof: a small shell like the great ones, over the after one. */
export const HOOD = shell([[15.2, 2.5, 17.5], [17.4, 3.5, 18.3], [21.6, 3.8, 18.7], [24.2, 3.7, 18.4]], 1, 16.5, { lead: 3.6, wall: 0.45, brow: 0.6 });
/** How far under a shell's inner face the hull lies; where its slopes meet the gallery, over the bays and under. */
export const CORE = 0.9, SILLS = [2.4, -2.55];
/** The hull under shell `s`, the `i`th, `d` ahead of its after edge: ridge, shoulder, brow, lip, and in to the gallery's sill, starboard. */
export function coreRing(s, d) {
  const { dir } = s, y0 = Math.abs(SILLS[dir > 0 ? 0 : 1]), I = s.back(d), z = I[2][2], w = I[2][0] + 1.2, Z = (x) => z - LEAD * (1 - x / w);
  return [[0, I[0][1] - dir * CORE, I[0][2]], [I[1][0] - 0.3, I[1][1] - dir * CORE, I[1][2]], [w - 1.9, dir * (s.lip + 1.0), Z(w - 1.9)], [w - 1.9, dir * (s.lip + 0.45), Z(w - 1.9)], [7.9, dir * y0, Z(7.9)], [0, dir * y0, Z(0)]];
}
/** The stations of that hull, each its distance ahead of the shell's after edge. */
export const coreStations = ({ long }, i) => [long - (i ? 0.8 : 2.2), long - 5.2, ...(i === 2 ? [long * 0.42, 1] : [0.8])];

/** Its stern: an armoured block from shell to shell, `[z, half width, top, bottom]`, its corners cut; and the raked walls from it up, and down, to the shells' edges. */
export const STERN = [[22.6, 8.0, 3.0, -3.0], [28.6, 13.6, 4.3, -5.0], [38.4, 14.6, 4.3, -5.0], [41.0, 13.4, 3.7, -4.3]];
export const sternRing = ([z, w, t, b]) => [[0, t], [w - 2.2, t], [w, t - 2.4], [w, b + 2.4], [w - 2.2, b], [0, b]].map(([x, y]) => [x, y, z]);
/** The raked wall behind shell `s`, the last over (or under) the hull: its upper edge `top` from the ridge out, its foot `low`, and `on(x, t, h)`, a point of its flat middle, `t` down it, `h` off it. */
export function sternWall(s) {
  const { dir } = s, I = s.back(0.9), y = dir > 0 ? 4.0 : -4.7;
  const top = [[0, I[1][1] - dir * CORE, I[0][2] + 0.6], [I[1][0] - 0.3, I[1][1] - dir * CORE, I[0][2] + 0.6], [I[2][0] - 0.8, dir * (s.lip + 1.0), I[2][2]]], low = [[0, y, 37.6], [6.4, y, 37.6], [12.6, y, 37.6]];
  const n = unit([0, dir * (low[0][2] - top[0][2]), Math.abs(top[0][1] - low[0][1])]);
  return { top, low, on: (x, t, h) => add([x, mix(top[0][1], low[0][1], t), mix(top[0][2], low[0][2], t)], n, h) };
}
/** The bridge's plinth: [z, half width, roof]. */
export const PLINTH = [[8.4, 1.7, 13.2], [12.6, 2.9, 15.9], [22.4, 3.3, 16.1], [26.4, 2.6, 16.1], [27.3, 2.2, 15.4]];
export const plinthRing = ([z, w, y]) => [[0, y], [w * 0.62, y], [w, y - 1.0], [w * 1.16, 11.2], [0, 11.2]].map(([X, Y]) => [X, Y, z + (Y - y) * -0.3]);

/** The hull behind the gallery's walls and between its bays: how far out it goes, and where its bays, the gallery's middle and its ends are not. */
export const FLANK = { out: 8.1, high: 1.8, over: SILLS[0], under: SILLS[1], from: -22.5, to: 23, deck: 7.9 };

/** Its bays: their middles along the ship and up it, their mouths' distance from its keel line, and their size, the same as every capital's. */
export const BAYS = { zs: [-18.4, -9.1, 9.1, 17.9], y: 0, mouth: 8.1, tall: 3.6, long: 4, deep: 3.2 };
/** Its engines' middles across it, how high they lie, where their mouths are, and how wide. */
export const ENGINES = { xs: [-6.2, 0, 6.2], y: 0, mouth: 45, radius: 2.35 };

const SIDES = [1, -1];
const both = (list) => list.flatMap(({ at: [x, y, z], up: [a, b, c], on = 0, foot }) => SIDES.map((s) => ({ at: [s * x, y, z], up: [s * a + 0, b, c], on, foot })));
const main = (name, s, x, z, rest, unit, off = 0.75, foot = 1.4) => ({ name, at: [x, s.at(z, x) + s.dir * off, z], up: [0, s.dir, 0], unit, rest, foot, spare: 1.5 });
/**
 * Its main batteries (as the Bastion's, bastionhull.js GUNS), one on the crown of each of its fore shells, a pair on the after one,
 * two under its keel. The fore one of those stands on the first shell under the hull, not at the drawing's (0, -8.4), where no
 * shell is and it was sunk in the hull.
 */
export const GUNS = [
  main('main-fore', OVER[0], 0, -15.5, 0, 2.05), main('main-waist', OVER[1], 0, 0.4, 0, 2.05),
  main('main-keel-1', UNDER[0], 0, -16.4, 0, 2.05), main('main-keel-2', UNDER[2], 0, 21.6, Math.PI, 2.05, 1.15),
  ...SIDES.map((s) => main(`main-aft-${s > 0 ? 'starboard' : 'port'}`, OVER[2], s * 5.8, 29.2, Math.PI, 1.72, 0.75, 3.6)),
];

const prowGun = (z, j, d) => { const q = prowRing(z, d); return lerp(q[j], q[j + 1], 0.4); };
/**
 * A small gun on a shell's lip or its fellow's belly, `t` of the way along: leaning down, so that one going for the emitters
 * above does not have every lip's guns on it, and standing so far off the plate that its shots start clear of it: its collar
 * is a bracket, drawn in up to the plate.
 */
const lipGun = (s, t) => { const a = s.rows[1].O, b = s.rows.at(-1).O; return { at: add(lerp(lerp(a[2], b[2], t), lerp(a[3], b[3], t), 0.72), [1, 0, 0], 0.8), up: unit([1, -2, 0]), on: OVER.indexOf(s) + 1, foot: { deep: 2.2, wide: 1, inn: 1.2 } }; };
const belly = (s, t) => { const [a, b] = [s.rows[1].O, s.rows[2].O], up = unit([0.6, -1, 0]); return { at: add(lerp(lerp(a[1], b[1], t), lerp(a[2], b[2], t), 0.62), up, 0.3), up }; };
/** Its small guns (`on`: the shell it stands on, from 1, or 0), six a section: on the prow, the shells' lips and their fellows' bellies. */
export const POINTS = both([
  { at: add(prowGun(-30.5, 1, 0.2), [0.7, 0.8, 0], 0.3), up: unit([0.75, 1, 0]) }, { at: add(prowGun(-27.9, 3, 0.2), [0.4, -0.8, 0], 0.3), up: unit([0.75, -1, 0]) }, lipGun(OVER[0], 0.3),
  lipGun(OVER[1], 0.12), lipGun(OVER[1], 0.9), belly(UNDER[1], 0.45), lipGun(OVER[2], 0.12), lipGun(OVER[2], 0.9), belly(UNDER[2], 0.72),
]);
/** The collars (works.js) they stand in. */
export const COLLARS = POINTS.map(({ at, up, on, foot }) => ({ at, up, on, u: 0.6, deep: 0.9, ...foot }));
/** Its shield emitters, a pair a section, each at the bottom of its well, under its shutter. */
export const EMITTERS = OVER.map((s) => both([seat(s)]));
/** Its fire control, a section's each. */
export const NODES = [{ at: [0, 7.9, -27.3], up: [0, 1, 0] }, { at: crown(UNDER[1], 6, 0), up: [0, -1, 0] }, { at: [0, 16.4, 25.2], up: [0, 1, 0] }];
/** The couplings its finisher breaks, one under the starboard lip of each shell, at these places along it. */
const COUPLED = [-17.5, 5.5, 27];
/** Each shell's run for the finisher: its `coupling`, and its `edge`, the way the arcs crawl: along the starboard lip, up over the hull along the after edge and down to port. */
export const RUNS = OVER.map((s, i) => {
  const lip = s.rows.map((r) => r.O[3]), aft = s.rows.at(-1).O, x = s.wide(COUPLED[i]);
  return { coupling: { at: [x - 0.35, s.lip - 0.1, COUPLED[i]], up: unit([0.6, -0.8, 0]) }, edge: [...lip, aft[2], aft[1], aft[0], ...[aft[1], aft[2], aft[3]].map(([a, b, c]) => [-a, b, c])] };
});
/** The lane past the three, down the starboard flank between the shells' lips and their fellows': its points, bow to stern. */
export const LANE = [[14.4, -0.4, -42], [14.6, -0.4, -28], [15.2, -0.4, -17.5], [16.4, -0.4, 5.5], [17, -0.4, 27], [17, -0.4, 42]];

/** How far out the upright edge of the shell over `z` (the world's units along it) stands there, its plates' faces, and how far that is turned from abeam (radians, toward the bow). */
export function browAt(z) {
  const { rows } = OVER.findLast((s) => z >= UNIT * s.rows[0].O[3][2]) ?? OVER[0], edge = rows.map((r) => r.O[3]);
  const k = Math.min(edge.length - 2, Math.max(0, edge.findIndex((p) => UNIT * p[2] > z) - 1)), [a, b] = [edge[k], edge[k + 1]], slope = (b[0] - a[0]) / (b[2] - a[2]);
  return [UNIT * a[0] + slope * (z - UNIT * a[2]) + 2.6, Math.atan(slope)];
}
/** The height of the back of its shells at `x` out and `z` along (the world's units). */
export const backAt = (x, z) => UNIT * Math.max(...OVER.map((s) => s.at(z / UNIT, x / UNIT) ?? -Infinity));
