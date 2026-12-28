// What the Organ is built of (organ.js), drawn into the ship kit: armour laid cell by cell on flat slanted faces, its
// turrets, its flared horns, its satellites as they lie docked, their berths and blast doors, and its side jets' housings.
// Kit units; forward is -z, up +y. Flat faces only: nothing of it is round but its tanks and its bells.
import { face, hash } from './fittings.js';
import { BAY, NOZZLE, PIVOT, SATGUN, SHAPES } from './organlayout.js';
import { lerp, loft, plating, quads } from './ringwork.js';

const sub = (a, b) => a.map((v, i) => v - b[i]);
const add = (a, b) => a.map((v, i) => v + b[i]);
const mul = (a, s) => a.map((v) => v * s);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(...a);
const unit = (a) => mul(a, 1 / (len(a) || 1));
export const v3 = { sub, add, mul, cross, unit };
export const mid = (list) => mul(list.reduce(add, [0, 0, 0]), 1 / list.length);
const flatMap = (q) => q.map(([x, y, z]) => [x + z, y + z]); // where a face lies on the panel map

/** A closed solid through `rows`, each the same loop of points; `paint(edge, row)` names a face; ends capped. Turned to face out by its volume. */
export function skinned(k, rows, paint, ends = ['dark', 'dark']) {
  const n = rows[0].length, faces = [];
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n; j++) faces.push({ q: [rows[i][j], rows[i][(j + 1) % n], rows[i + 1][(j + 1) % n], rows[i + 1][j]], paint: paint(j, i) });
  [rows[0], rows.at(-1)].forEach((row, e) => {
    const mid = mul(row.reduce(add), 1 / n);
    for (let j = 0; j < n; j++) { const a = row[j], b = row[(j + 1) % n]; faces.push({ q: e ? [mid, a, b] : [mid, b, a], paint: ends[e] }); }
  });
  let volume = 0;
  for (const { q } of faces) for (let i = 1; i < q.length - 1; i++) { const c = cross(q[i], q[i + 1]); volume += q[0][0] * c[0] + q[0][1] * c[1] + q[0][2] * c[2]; }
  const by = {};
  for (const { q, paint: p } of faces) (by[p] ??= []).push(volume < 0 ? q.toReversed() : q);
  for (const [p, list] of Object.entries(by)) quads(k, list, p, list.map(flatMap));
}

/** A solar panel: a field `W` by `H` from corner `o`, `u` across and `v` up it, `cols` by `rows` of panes in one metal frame; it faces u×v. */
function solar(k, o, u, v, W, H, cols, rows, { salt = 0 } = {}) {
  const f = face(o, u, v);
  f.box(k, [-0.09, W + 0.09], [-0.09, H + 0.09], [-0.12, 0.1], 'metal');
  const lists = {}, q = [[0, 0], [W, 0], [W, H], [0, H]].map(([a, b]) => f.at(a, b, 0.1));
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) plate(lists, q, [(i + 0.05) / cols, (i + 0.95) / cols], [(j + 0.05) / rows, (j + 0.95) / rows], hash(i * 7 + j, salt) > 0.88 ? 'patch' : 'mark', 0.07);
  lay(k, lists);
}

/** A pressure tank from `a` to `b`, domed, with two straps. */
export function tank(k, a, b, r, paint = 'flesh') {
  const at = (t) => a.map((v, i) => lerp(v, b[i], t)), o = { seg: 6 };
  k.rod(at(0), at(0.08), r * 0.45, { r1: r * 0.85, paint: 'dark', ...o });
  k.rod(at(0.08), at(0.18), r * 0.85, { r1: r, paint, ...o });
  k.rod(at(0.18), at(0.82), r, { paint, ...o });
  k.rod(at(0.82), at(0.92), r, { r1: r * 0.85, paint, ...o });
  k.rod(at(0.92), at(1), r * 0.85, { r1: r * 0.45, paint: 'dark', ...o });
  for (const t of [0.3, 0.66]) k.rod(at(t), at(t + 0.06), r * 1.08, { paint: 'dark', ...o });
}

/** An antenna mast from `a` to `b` with `bars` cross elements and a bead at its tip. */
export function antenna(k, a, b, { r = 0.11, bars = 3, wide = 0.8, across = [1, 0, 0] } = {}) {
  const at = (t) => a.map((v, i) => lerp(v, b[i], t));
  k.rod(a, at(0.55), r * 1.5, { r1: r, seg: 6, paint: 'patch' });
  k.rod(at(0.5), b, r, { r1: r * 0.5, seg: 5, paint: 'metal' });
  for (let i = 0; i < bars; i++) { const t = 0.6 + (i * 0.34) / Math.max(1, bars - 1), w = wide * (1 - i * 0.18); k.rod(add(at(t), mul(across, -w)), add(at(t), mul(across, w)), r * 0.55, { seg: 4, paint: 'metal' }); }
  k.rod(at(0.98), at(1.03), r * 1.3, { seg: 6, paint: 'accent' });
}

/** A crystal of eight flat faces about `p`, `r` across and `l` long along z. */
export function crystal(k, [x, y, z], r, l, paint = 'lamp') {
  const ring = (dz, q) => [[x + q, y, z + dz], [x, y + q, z + dz], [x - q, y, z + dz], [x, y - q, z + dz]];
  skinned(k, [ring(-l, 0.03), ring(0, r), ring(l, 0.03)], () => paint, [paint, paint]);
}

/** A plate on the flat face `[a, b, c, d]` (in order round it, seen from out of it): the part of it between u0..u1 and v0..v1, `rise` proud, its foot sunk in it. Into `lists`, by paint. */
function plate(lists, [a, b, c, d], [u0, u1], [v0, v1], paint, rise, sink = 0.05) {
  const at = (u, v) => [0, 1, 2].map((i) => lerp(lerp(a[i], b[i], u), lerp(d[i], c[i], u), v)), n = unit(cross(sub(c, a), sub(d, b)));
  const [lo, hi] = [-sink, rise].map((h) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)].map((p) => add(p, mul(n, h))));
  (lists[paint] ??= []).push(hi, ...lo.map((p, j) => [p, lo[(j + 1) % 4], hi[(j + 1) % 4], hi[j]]));
}
const lay = (k, lists) => { for (const [paint, list] of Object.entries(lists)) quads(k, list, paint, list.map(flatMap)); };
/** One such plate on `q`, on the side of it that looks along `out`. */
export function slabOn(k, q, u, v, paint, rise, out) {
  const lists = {}, n = cross(sub(q[2], q[0]), sub(q[3], q[1]));
  plate(lists, n.reduce((s, x, i) => s + x * out[i], 0) < 0 ? [q[1], q[0], q[3], q[2]] : q, u, v, paint, rise);
  lay(k, lists);
}

/** Armour on the flat face `q` (four corners, in order round it), facing away from `inside`: plates cell by cell, with hatches, vents, ports and pipes. */
export function armour(k, q, inside, salt = 0, { cell = 3, rise = 0.24, stripe = false, hidden = () => false } = {}) {
  const mid = mul(q.reduce((a, b) => add(a, b), [0, 0, 0]), 0.25);
  let f = q;
  if (cross(sub(f[2], f[0]), sub(f[3], f[1])).reduce((s, v, i) => s + v * (mid[i] - inside[i]), 0) < 0) f = [q[1], q[0], q[3], q[2]];
  const U = (len(sub(f[1], f[0])) + len(sub(f[2], f[3]))) / 2, V = (len(sub(f[3], f[0])) + len(sub(f[2], f[1]))) / 2;
  if (U < 0.9 || V < 0.9) return;
  const lists = {}, nu = Math.max(1, Math.round(U / cell)), nv = Math.max(1, Math.round(V / cell)), gu = 0.09 / U, gv = 0.09 / V;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const u = [i / nu + gu, (i + 1) / nu - gu], v = [j / nv + gv, (j + 1) / nv - gv], h = hash(i * 13 + j * 5, salt), g = hash(i * 7 + j * 11, salt + 3);
    const at = (a, b) => [lerp(u[0], u[1], a), lerp(u[0], u[1], b)], up = (a, b) => [lerp(v[0], v[1], a), lerp(v[0], v[1], b)];
    const high = rise * (g > 0.82 ? 1.6 : 1), corner = (a, b) => [0, 1, 2].map((n) => lerp(lerp(f[0][n], f[1][n], a), lerp(f[3][n], f[2][n], a), b));
    if (u.every((a) => v.every((b) => hidden(corner(a, b))))) continue; // nothing of it is ever seen
    plate(lists, f, u, v, h > 0.72 ? 'patch' : 'body', high);
    if (g < 0.14) { plate(lists, f, at(0.22, 0.72), up(0.2, 0.75), 'dark', high + 0.08); plate(lists, f, at(0.28, 0.66), up(0.27, 0.68), 'patch', high + 0.14); }
    else if (g < 0.26) for (let n = 0; n < 4; n++) plate(lists, f, at(0.18, 0.82), up(0.2 + n * 0.17, 0.28 + n * 0.17), 'soot', high + 0.05);
    else if (g < 0.36) for (let n = 0; n < 4; n++) plate(lists, f, at(0.14 + n * 0.2, 0.25 + n * 0.2), up(0.6, 0.74), 'vein', high + 0.04);
    else if (g < 0.44) for (const a of [0.2, 0.34]) plate(lists, f, at(a, a + 0.07), up(0.02, 0.98), 'metal', high + 0.16);
  }
  if (stripe) plate(lists, f, [0.01, 0.99], [0.82, 0.93], 'accent', rise + 0.2);
  lay(k, lists);
}

/** The board about `c`, `s` as big, singing toward -z: its leaves, their pale reeds, the rim, and the horn before it; a small one has no reeds. */
export function board(k, c, s = 1, { reeds = true } = {}) {
  const at = ([x, y, z]) => [c[0] + x * s, c[1] + y * s, c[2] + z * s];
  const mid = [0, 0, 0.5], tips = [[0, 3.1, -0.9], [2.75, 0.2, -0.45], [0, -2.5, -0.55], [-2.75, 0.2, -0.45]];
  for (let i = 0; i < 4; i++) {
    const a = tips[i], b = tips[(i + 1) % 4], centre = [0, 1, 2].map((j) => (mid[j] + a[j] + b[j]) / 3);
    const P = [mid, a, b].map((p) => at(p.map((v, j) => v + (centre[j] - v) * 0.09)));
    // Its normal toward the front (-z), so the plate has a face and a back.
    let n = unit(cross(sub(P[1], P[0]), sub(P[2], P[0])));
    if (n[2] > 0) n = mul(n, -1);
    const loop = (h) => P.map((p) => add(p, mul(n, h * s)));
    skinned(k, [loop(-0.22), loop(0.06)], () => 'dark', ['patch', 'patch']);
    // Reeds across the leaf, parallel to its outer edge, the longest outermost.
    const on = (t, u) => [0, 1, 2].map((j) => P[0][j] + (P[1][j] - P[0][j]) * t * (1 - u) + (P[2][j] - P[0][j]) * t * u + n[j] * 0.13 * s);
    if (reeds) for (const [t, paint] of [[0.34, 'flesh'], [0.55, 'flesh'], [0.76, 'flesh']]) k.rod(on(t, 0.14), on(t, 0.86), 0.12 * s, { seg: 4, paint });
    // The rim in the accent, the back plate and its rib.
    k.rod(at(a), at(b), 0.2 * s, { seg: 4, paint: 'accent' });
    const B = loop(-0.22);
    slabOn(k, [B[0], mul(add(B[0], B[2]), 0.5), B[2], mul(add(B[0], B[1]), 0.5)], [0.1, 0.9], [0.1, 0.9], 'body', 0.14 * s, [0, 0, 1]);
    k.rod(at(mid), at(a), 0.14 * s, { r1: 0.09 * s, seg: 4, paint: 'metal' });
  }
  // The horn: a long point held out on three legs from the leaves' tips.
  const nose = at([0, 0.15, -2.3]);
  for (const i of [0, 1, 3]) k.rod(at(tips[i]), nose, 0.09 * s, { seg: 4, paint: 'dark' });
  k.rod(at(mid), nose, 0.3 * s, { r1: 0.09 * s, seg: 4, paint: 'body' });
  crystal(k, nose, 0.42 * s, 0.7 * s);
  crystal(k, at([0, 0.08, -0.55]), 0.6 * s, 0.6 * s, 'accent');
}

/** A sound satellite, singing toward -z: an angular hull behind a diamond sounding board, and the arm its cannon stands on (organlayout.js SATGUN). Its two panels: satPanel. */
export function satellite(k) {
  // The body: an angular hull drawn to a stern.
  const hex = (w, h, z) => [z, [[0, h * 1.15], [w, h * 0.4], [w * 0.8, -h * 0.75], [0, -h], [-w * 0.8, -h * 0.75], [-w, h * 0.4]]];
  const H = loft(k, [hex(0.8, 0.9, 0.35), hex(1.35, 1.35, 1.0), hex(1.2, 1.2, 2.5), hex(0.6, 0.65, 3.7)], { paint: () => 'patch' });
  for (let j = 0; j < 6; j++) plating(k, H, j, [1.05, 3.6], { across: 1, long: 0.95, salt: j, rise: 0.09, paint: j === 0 || j === 5 ? 'accent' : 'body', other: 'flesh', cut: 0.04 });
  board(k, [0, 0, -0.1], 1);
  for (const x of [-0.5, 0.5]) {
    k.box([0.5, 0.5, 0.7], [x, -0.25, 3.8], { paint: 'dark', both: false, cut: 0 });
    k.box([0.32, 0.32, 0.2], [x, -0.25, 4.2], { paint: 'lamp', both: false, cut: 0 });
  }
  antenna(k, [0.3, 1.2, 2.2], [0.9, 3.6, 3.4], { r: 0.08, wide: 0.45, bars: 2 });
  k.box([0.6, 0.45, 1.0], [-0.35, 1.45, 1.7], { paint: 'dark', both: false, cut: 0 });
  for (const x of [1, -1]) {
    k.box([0.5, 0.9, 0.9], [x * 1.35, 0, 1.4], { paint: 'dark', both: false, cut: 0 });
  }
  const { at } = SATGUN, elbow = [at[0] + 0.1, at[1] - 0.1, 0.7];
  k.rod([1.15, 0.3, 1.5], elbow, 0.24, { seg: 5, paint: 'patch' });
  k.rod(elbow, [at[0], at[1] - 0.15, at[2] - 0.2], 0.24, { seg: 5, paint: 'accent' });
}
/** One of a satellite's panels, on its right side (`s` 1) or its left (-1), laid back along it: it swings out about its fore edge. */
export function satPanel(k, s) {
  solar(k, s > 0 ? [1.68, -1.25, 3.9] : [-1.68, -1.25, 1.0], [0, 0, s > 0 ? -1 : 1], [0, 1, 0], 2.9, 2.5, 3, 2, { salt: s });
  k.rod([1.68 * s, -0.5, 1], [1.68 * s, 0.5, 1], 0.2, { seg: 5, paint: 'metal' });
}

const hex = (y, r) => Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r, y, Math.sin((i * Math.PI) / 3) * r]);

/** One of the fort's turrets, in its own frame, +y out of what it stands on: its fixed ring; */
export function turretRing(k) {
  skinned(k, [hex(-0.6, 2.1), hex(0.15, 2.0), hex(0.35, 1.5)], () => 'metal', ['metal', 'patch']);
}

/** what turns: the turning floor and two kite-shaped cheeks with their trunnions. */
export function turretYoke(k) {
  skinned(k, [hex(0.3, 1.45), hex(0.75, 1.1)], (j) => (j % 2 ? 'patch' : 'body'), ['dark', 'patch']);
  for (const side of [-1, 1]) {
    const kite = [[0.95, 0.5], [0.65, 2.45], [0, 2.75], [-0.7, 2.1], [-1.15, 0.5]];
    skinned(k, [0.85, 1.25].map((x) => kite.map(([z, y]) => [side * x, y, z])), (j, i) => (i === 1 || i === 2 ? 'accent' : 'body'), ['patch', 'body']);
    k.rod([side * 0.6, 1.9, 0], [side * 1.45, 1.9, 0], 0.34, { seg: 6, paint: 'metal' });
  }
}

/** and what lifts, about its trunnions: a faceted head with two long barrels one over the other, a crystal in the fork. */
export function turretHead(k) {
  const ring = (z, w, h) => [[0, h, z], [w, h * 0.25, z], [w * 0.7, -h * 0.8, z], [-w * 0.7, -h * 0.8, z], [-w, h * 0.25, z]];
  skinned(k, [ring(1.2, 0.45, 0.55), ring(0.4, 0.8, 0.95), ring(-0.65, 0.68, 0.85), ring(-1.35, 0.38, 0.68)], (j, i) => (i === 1 && (j === 0 || j === 4) ? 'body' : j === 2 ? 'dark' : 'patch'), ['dark', 'dark']);
  for (const y of [0.5, -0.5]) {
    k.rod([0, y, -1.0], [0, y, -2.5], 0.32, { seg: 6, paint: 'body' });
    k.rod([0, y, -2.4], [0, y, -4.4], 0.19, { seg: 6, paint: 'metal' });
    k.box([0.55, 0.38, 0.4], [0, y, -4.35], { paint: 'dark', both: false, cut: 0 });
  }
  k.rod([0, -0.5, -3.2], [0, 0.5, -3.2], 0.1, { seg: 4, paint: 'dark' });
  crystal(k, [0, 0, -2.1], 0.27, 0.62);
  k.box([0.7, 0.16, 0.9], [0, 0.98, 0.1], { paint: 'accent', both: false, cut: 0 });
}

const DEEP = 0.5; // a plate this far inside another solid, all of it, is left out
/** Whether point `p` is `deep` inside the solid through `loops`, each of them square across the same axis. */
export function within(loops, p, deep = DEEP) {
  const axis = [0, 1, 2].find((a) => loops[0].every((q) => Math.abs(q[a] - loops[0][0][a]) < 1e-9)), [u, v] = [0, 1, 2].filter((a) => a !== axis), at = loops.map((l) => l[0][axis]);
  const i = at.findIndex((from, n) => n < at.length - 1 && (p[axis] - from) * (p[axis] - at[n + 1]) <= 0);
  if (i < 0 || Math.min(Math.abs(p[axis] - at[0]), Math.abs(p[axis] - at.at(-1))) < deep) return false;
  const t = (p[axis] - at[i]) / (at[i + 1] - at[i]), o = loops[i].map((q, j) => [lerp(q[u], loops[i + 1][j][u], t), lerp(q[v], loops[i + 1][j][v], t)]);
  let inside = false;
  for (let j = 0; j < o.length; j++) {
    const [a, b] = [o[j], o[(j + 1) % o.length]], d = [b[0] - a[0], b[1] - a[1]], w = [p[u] - a[0], p[v] - a[1]];
    const along = Math.min(1, Math.max(0, (w[0] * d[0] + w[1] * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)));
    if (Math.hypot(w[0] - along * d[0], w[1] - along * d[1]) < deep) return false;
    if ((a[1] > p[v]) !== (b[1] > p[v]) && p[u] < a[0] + ((p[v] - a[1]) / (b[1] - a[1])) * (b[0] - a[0])) inside = !inside;
  }
  return inside;
}

/** Of the `solids` (each as `within` has one): `(p, deep)`, whether `p` lies in one of them; those whose box it is not in are not looked at. */
export function insideAny(solids) {
  const boxes = boxesOf(solids);
  return (p, deep) => solids.some((s, i) => boxed(boxes[i], p) && within(s, p, deep));
}
const boxesOf = (solids) => solids.map((loops) => [0, 1, 2].map((a) => { const v = loops.flatMap((l) => l.map((q) => q[a])); return [Math.min(...v), Math.max(...v)]; }));
const boxed = (box, p) => p[0] > box[0][0] && p[0] < box[0][1] && p[1] > box[1][0] && p[1] < box[1][1] && p[2] > box[2][0] && p[2] < box[2][1];

const SKIN = 0.04; // …and a triangle this far
/** Of the `solids` (each as `within` has one): `hidden(a, b, c)`, whether a triangle lies whole inside one of them, where nobody sees it. */
export function buriedIn(solids) {
  const boxes = boxesOf(solids);
  return (a, b, c) => solids.some((s, i) => boxed(boxes[i], a) && boxed(boxes[i], b) && boxed(boxes[i], c) && within(s, a, SKIN) && within(s, b, SKIN) && within(s, c, SKIN));
}

/** A faceted solid through `loops`, every face of it armoured. */
export function faceted(k, loops, { salt = 0, cell = 3.4, stripe = () => false, rise = 0.26, hidden } = {}) {
  skinned(k, loops, () => 'dark', ['patch', 'patch']);
  const inside = mid(loops.flat()), n = loops[0].length;
  for (let i = 0; i < loops.length - 1; i++) for (let j = 0; j < n; j++) {
    armour(k, [loops[i][j], loops[i][(j + 1) % n], loops[i + 1][(j + 1) % n], loops[i + 1][j]], inside, salt + i * 17 + j * 3, { cell, rise, stripe: stripe(j, i), hidden });
  }
}

/** The loops of a horn's pipe, solid from its throat back: in its own frame, as `horn` draws it. */
export const pipe = ({ shape, w, h, deep }) => [[0.66, deep], [0.56, deep + 9]].map(([s, z]) => SHAPES[shape].map(([x, y]) => [(x * s * w) / 2, (y * s * h) / 2, z]));

/** One horn, its mouth at the origin facing -z: flaring walls pale inside, a green lip, ribs round and along, reeds, the emitter in its throat, and the pipe that runs back from it. */
export function horn(k, own) {
  const { shape, w, h, deep } = own, P = SHAPES[shape], ring = (s, z) => P.map(([x, y]) => [(x * s * w) / 2, (y * s * h) / 2, z]);
  const mouth = ring(1, 0), lip = ring(0.84, 0), throat = ring(0.34, deep), [neck, back] = pipe(own);
  const n = P.length, t = Math.min(w, h);
  for (let j = 0; j < n; j++) {
    const m = (j + 1) % n;
    skinned(k, [[mouth[j], mouth[m], lip[m], lip[j]], [neck[j], neck[m], throat[m], throat[j]]], (e) => (e === 2 ? (j % 2 ? 'flesh' : 'body') : 'dark'), ['body', 'dark']);
    armour(k, [mouth[j], mouth[m], neck[m], neck[j]], [0, 0, deep / 2], j + Math.round(w), { cell: 3.2, rise: 0.16 });
    // The lip; a rib along the corner and one round the middle of the flare.
    k.rod(mid([mouth[j], lip[j]]), mid([mouth[m], lip[m]]), t * 0.042, { seg: 4, paint: 'accent' });
    k.rod(mouth[j], neck[j], 0.3, { seg: 4, paint: 'metal' });
    const at = (u) => [j, m].map((i) => add(mouth[i], mul(sub(neck[i], mouth[i]), u)));
    k.rod(...at(0.5), 0.28, { seg: 4, paint: 'patch', ends: false });
    // Down the inside: a reed, and a shadow line where two walls meet.
    k.rod(mid([lip[j], lip[m]]), mid([throat[j], throat[m]]), t * 0.012, { seg: 4, paint: 'metal', ends: false });
    k.rod(lip[j], throat[j], t * 0.009, { seg: 4, paint: 'dark', ends: false });
    // The pipe behind, banded.
    armour(k, [neck[j], neck[m], back[m], back[j]], [0, 0, deep + 4], j + 31, { cell: 3, rise: 0.14 });
    for (const u of [0.04, 0.55]) k.rod(add(neck[j], mul(sub(back[j], neck[j]), u)), add(neck[m], mul(sub(back[m], neck[m]), u)), 0.32, { seg: 4, paint: u < 0.1 ? 'metal' : 'accent', ends: false });
  }
  skinned(k, [neck, back], () => 'dark', ['soot', 'dark']);
  // The driver's mount: a housing in the throat on struts from the walls.
  k.rod([0, 0, deep - 1.3], [0, 0, deep + 0.3], t * 0.1, { seg: 6, paint: 'metal' });
  for (let j = 0; j < n; j += 2) k.rod(throat[j], [0, 0, deep - 0.6], t * 0.026, { seg: 4, paint: 'patch', ends: false });
}

/** A horn's driver, for a mouth ten across (scaled to each): a ringed cone of eight petals round a dome, the part that moves when the horn sounds. Its root at the origin, facing -z. */
export function driver(k) {
  const at = (i, r, z) => { const a = (i / 8) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z]; };
  k.rod([0, 0, 1.8], [0, 0, -1.1], 0.55, { seg: 8, paint: 'metal' });
  for (let i = 0; i < 8; i++) {
    const petal = (z) => [at(i, 0.45, -0.9 + z), at(i, 1.85, -2.3 + z), at(i + 0.93, 1.85, -2.3 + z), at(i + 0.93, 0.45, -0.9 + z)];
    skinned(k, [petal(0), petal(0.28)], () => 'dark', [i % 2 ? 'patch' : 'body', 'dark']);
    k.rod(at(i, 1.85, -2.2), at(i + 1, 1.85, -2.2), 0.17, { seg: 4, paint: 'metal' });
    k.rod(at(i, 1.1, -1.5), at(i + 1, 1.1, -1.5), 0.08, { seg: 4, paint: 'accent' });
  }
  k.rod([0, 0, -0.9], [0, 0, -1.9], 0.55, { r1: 0.72, seg: 8, paint: 'patch' });
  k.rod([0, 0, -1.9], [0, 0, -2.45], 0.72, { r1: 0.25, seg: 8, paint: 'body' });
  k.rod([0, 0, -2.4], [0, 0, -2.75], 0.22, { seg: 6, paint: 'lamp' });
}

/** One of a bank's nozzles at `x` along it: a flared bell, dark inside, its mouth at NOZZLE.out. It burns by the game's thrusters (render/organview.js), so it has no fire of its own. */
const nozzle = (k, x) => k.drum([x, 0], [[1.3, 0.62, 0.62, 'dark'], [1.9, 0.62, 0.62, 'metal'], [NOZZLE.out, NOZZLE.half, NOZZLE.half, 'dark'], [NOZZLE.out, 0.8, 0.8, 'soot'], [2.2, 0.45, 0.45, 'soot'], [2.2, 0.01, 0.01, 'glass']], { seg: 8, both: false });

/** A bank of thrusters: a wedge housing set into the face, a row of the kit's engine bells out of it. */
export function bank(k, { count }) {
  const half = (count * NOZZLE.apart) / 2;
  const frame = (z, w, h) => [[-w, -h * 0.5, z], [-w + 0.5, -h, z], [w - 0.5, -h, z], [w, -h * 0.5, z], [w, h * 0.5, z], [w - 0.5, h, z], [-w + 0.5, h, z], [-w, h * 0.5, z]];
  skinned(k, [frame(-2.6, half + 1, 2.3), frame(0.4, half + 0.55, 1.75), frame(1.5, half + 0.2, 1.35)], (j, i) => (i ? 'dark' : j === 5 ? 'body' : 'patch'), ['dark', 'dark']);
  k.box([count * NOZZLE.apart, 0.25, 0.9], [0, 1.72, -0.5], { paint: 'accent', both: false, cut: 0 });
  for (let i = 0; i < count; i++) nozzle(k, (i - (count - 1) / 2) * NOZZLE.apart);
}

/** A berth's inside, its mouth at the origin facing -z: a six-cornered lit well with clamps, deep enough to take a satellite. */
export function berthFrame(k) {
  const hex = (r, z) => Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3) * r, Math.sin((i * Math.PI) / 3) * r, z]);
  for (let j = 0; j < 6; j++) {
    const m = (j + 1) % 6, a = [hex(6.3, -0.4)[j], hex(6.3, -0.4)[m], hex(5.15, -0.4)[m], hex(5.15, -0.4)[j]], c = [hex(6.3, 5.6)[j], hex(6.3, 5.6)[m], hex(5.15, 5.6)[m], hex(5.15, 5.6)[j]];
    skinned(k, [a, c], (e) => (e === 2 ? 'patch' : e === 0 ? 'body' : 'dark'), [j % 3 ? 'body' : 'patch', 'dark']);
    slabOn(k, a, [0.2, 0.8], [0.25, 0.75], 'accent', 0.3, [0, 0, -1]);
    // A lamp strip down the middle of each inner wall.
    const u = mul(add(a[2], a[3]), 0.5), v = mul(add(c[2], c[3]), 0.5);
    k.rod([u[0] * 0.98, u[1] * 0.98, 1.2], [v[0] * 0.98, v[1] * 0.98, 4.4], 0.16, { seg: 4, paint: 'lamp' });
  }
  skinned(k, [hex(5.4, 5.2), hex(5.4, 5.8)], () => 'dark', ['dark', 'dark']);
  for (const y of [-2, 0, 2]) k.box([4.6, 0.35, 0.3], [0, y, 5.05], { paint: 'lamp', both: false, cut: 0 });
  // The clamps: two arms in from the lower corners.
  for (const s of [-1, 1]) {
    k.rod([s * 3.4, -4, 4.6], [s * 2.4, -2.8, 2.6], 0.42, { seg: 4, paint: 'patch', ends: false });
    k.rod([s * 2.4, -2.8, 2.6], [s * 1.9, -1.4, 2.2], 0.32, { seg: 4, paint: 'accent' });
  }
}

/** A leaf of a berth's blast door, shut: hinged at the origin along y, reaching toward -s x to the middle. */
export function berthLeaf(k, s) {
  const x = (u) => -s * u;
  const outline = [[0, -4.2], [2.3, -4.55], [4.66, -4.55], [4.66, 4.55], [2.3, 4.55], [0, 4.2]];
  skinned(k, [-0.3, 0.3].map((z) => outline.map(([u, y]) => [x(u), y, z])), () => 'dark', ['patch', 'patch']);
  for (let j = 0; j < 3; j++) k.box([3.6, 2.5, 0.34], [x(2.35), -2.75 + j * 2.75, -0.38], { paint: j === 1 ? 'body' : 'patch', both: false, cut: 0 });
  for (let n = 0; n < 6; n++) k.box([0.62, 0.62, 0.2], [x(4.25), -3.4 + n * 1.36, -0.55], { paint: n % 2 ? 'accent' : 'soot', both: false, cut: 0 });
  k.rod([0, -3.6, 0], [0, 3.6, 0], 0.4, { seg: 6, paint: 'metal' });
}

/** A door of the bay, its hinge along z through the origin, shut: it reaches to -s x. */
export function bayDoor(k, s) {
  const { half: X, fore, aft } = BAY, x = (u) => -s * u * X, z0 = fore - (fore + aft) / 2, z1 = -z0;
  const face = (y) => [[x(0.02), y, z0], [x(0.99), y, z0], [x(0.99), y, z1], [x(0.02), y, z1]];
  skinned(k, [face(-0.55), face(0.1)], () => 'patch', ['body', 'patch']);
  armour(k, face(-0.55), [x(0.5), 1, 0], 7 + s, { cell: 3.4, rise: 0.2 });
  for (let n = 0; n < 7; n++) k.box([0.7, 0.2, 1.1], [x(0.93), -0.85, z0 + 1.1 + n * 2.2], { paint: n % 2 ? 'soot' : 'accent', both: false, cut: 0 });
  for (let n = 0; n < 5; n++) k.box([X * 0.9, 0.45, 0.45], [x(0.5), 0.28, z0 + 0.9 + (n * (z1 - z0 - 1.8)) / 4], { paint: 'metal', both: false, cut: 0 });
  for (let n = 0; n < 4; n++) k.rod([0, -0.1, z0 + 1 + n * 3.9], [0, -0.1, z0 + 3 + n * 3.9], 0.55, { seg: 8, paint: 'metal' });
}
