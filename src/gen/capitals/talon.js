// The Talon as it is drawn (its shells and places: talonhull.js), a section at a time, into the ship kit: its gallery of bays, its
// raked prow, the three shells of armour and the hull they lie on, the shutters up over its emitters, the bridge and its solid
// stern. Its main batteries, its small guns, its emitters and what is in its bays are the capital's to draw (render/capitalguns.js,
// render/capitallife.js); here are what they stand on. In the ship kit's units.
import { hash } from '../warships/fittings.js';
import { add, beam, body, cross, dot, faces, lay, lerp, mirror, panel, ports, sub, unit } from './armour.js';
import { BAYS, ENGINES, HOOD, OPEN, OVER, PLINTH, POINTS, STERN, UNDER, WELL, coreRing, coreStations, crown, opening, plinthRing, prowAt, prowRing, sternRing, sternWall } from './talonhull.js';
import { SIDES, bay, brick, collar, dish, figures, lattice, mix, rail, slabs, soup, spot, tinyGun } from './works.js';

const MOUTH = BAYS.mouth, inBay = (z, w = 2.01) => BAYS.zs.some((b) => Math.abs(z - b) < w);
const facing = (q, out) => (dot(cross(sub(q[1], q[0]), sub(q[2], q[0])), out) < 0 ? [...q].reverse() : q);

// --- The shells ------------------------------------------------------------------------------------------------------

/** Shell `s`, the `i`th from the bow: plate outside, frames and stringers within, a thick edge fore and aft, and over the hull its shutters. */
function mantle(k, s, i) {
  const { rows, dir } = s, last = rows.length - 2, over = dir > 0, f = faces(k), W = over ? opening(s) : null;
  const low = W?.q.map((p) => add(p, W.n, -WELL)), axis = (q) => { const c = lerp(lerp(q[0], q[1], 0.5), lerp(q[2], q[3], 0.5), 0.5); return sub(c, [0, dir * 3, c[2]]); };
  rows.slice(0, -1).forEach((a, r) => {
    const b = rows[r + 1];
    for (let j = 0; j < 3; j++) {
      const q = [a.O[j], b.O[j], b.O[j + 1], a.O[j + 1]], band = over && r === last && j < 2;
      if (over && r === 1 && j === 1) { // round the shutter: a frame of plate
        W.whole.forEach((p, e) => { const n = (e + 1) % 4; lay(f, facing([p, W.whole[n], W.q[n], W.q[e]], W.n), { along: sub(W.whole[n], p), size: [3.2, 2], dress: 0, rise: 0.26, paint: e % 2 ? 'patch' : 'body', other: 0, edge: 0.05 }); });
        continue;
      }
      const how = { salt: 20 * i + (over ? 0 : 7) + r * 13 + j * 5, ...(j === 2 ? { paint: 'patch', dress: 0, size: [5, 2] } : band ? { paint: 'accent', dress: 0, size: [2.8, 2.6], along: [1, 0, 0] } : r === last ? { paint: 'patch', dress: 0.2 } : r === 0 ? { paint: 'patch', dress: 0.12 } : {}) };
      if (r === 0 && j === 1) for (const t of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]) lay(f, facing(t, axis(q)), how); // (it bends there: a crease)
      else lay(f, facing(q, axis(q)), how);
    }
    for (let j = 0; j < 3; j++) {
      const q = [a.I[j], b.I[j], b.I[j + 1], a.I[j + 1]], inward = axis(q).map((v) => -v);
      if (over && r === 1 && j === 1) { const turned = facing(q, inward) !== q; q.forEach((p, e) => { const n = (e + 1) % 4, wall = [p, q[n], low[n], low[e]]; f.face(turned ? wall.reverse() : wall, 'dark'); }); f.face(facing(low, inward), 'dark'); } // the well's back stands out into the gap
      else f.face(facing(q, inward), j === 2 ? 'patch' : 'dark');
    }
    f.face(facing([a.O[3], b.O[3], b.I[3], a.I[3]], [0, -dir, 0]), 'patch');
  });
  for (const [r, w] of [[rows[0], -1], [rows.at(-1), 1]]) for (let j = 0; j < 3; j++) f.face(facing([r.O[j], r.O[j + 1], r.I[j + 1], r.I[j]], [0, 0, w]), 'patch');
  if (over) { // the well under the shutter: its walls and its floor
    W.q.forEach((p, e) => { const n = (e + 1) % 4, c = lerp(p, W.q[n], 0.5); f.face(facing([p, W.q[n], low[n], low[e]], sub(W.mid, c)), 'patch'); });
    lay(f, facing(low, W.n), { size: [2.4, 1.3], rise: 0.1, paint: 'patch', ground: 'dark', dress: 0, other: 0 });
  }
  const own = createSides(); f.into(own); own.into(k);
  core(k, s, i);
  trim(k, s, i);
  const next = (over ? OVER : UNDER)[i + 1];
  if (next) gap(k, s, next);
  if (over) shutter(k, W, i);
}
/** Stands in for the kit to `faces().into`: keeps what it is given and puts it down on both flanks. */
function createSides() {
  const list = [];
  return { other: (g, paint) => list.push([g, paint]), into: (k) => { for (const [g, paint] of list) { k.other(g.clone(), paint); const m = g.clone(), p = m.attributes.position, uv = m.attributes.uv; for (let v = 0; v < p.count; v += 3) { for (const a of [p, uv]) for (let c = 0; c < a.itemSize; c++) { const o = a.getComponent(v + 1, c); a.setComponent(v + 1, c, a.getComponent(v + 2, c)); a.setComponent(v + 2, c, o); } } for (let v = 0; v < p.count; v++) p.setX(v, -p.getX(v)); k.other(m, paint); } } };
}

/** The light in the gap behind shell `a`'s after edge, lying on the shell that comes out from under it. */
function gap(k, a, b) {
  const s = a.rows.at(-1), on = (t) => { const p = t < 0.4 ? lerp(s.O[0], s.O[1], t / 0.4) : lerp(s.O[1], s.O[2], (t - 0.4) / 0.6), z = p[2] + 0.34; return [p[0], b.at(z, p[0]) + a.dir * 0.05, z]; };
  for (const [t, u] of [[0.02, 0.38], [0.43, 0.66], [0.7, 0.84]]) beam(k, on(t), on(u), [0, a.dir, 0], 0.26, 0.3, 'lamp', { both: true });
}
/** Lit ports along the upright brow of shell `s`, and under the ship ribs across it where its frames are. */
function trim(k, s, i) {
  const n = s.rows.length;
  for (let r = 1; r < n - 1; r++) { const [p, q] = [s.rows[r], s.rows[r + 1]].map((o) => lerp(o.O[2], o.O[3], 0.36)); ports(k, lerp(p, q, 0.04), lerp(p, q, 0.96), [1, 0, -0.1], { every: 0.46, on: s.dir > 0 ? 0.42 : 0.3, run: 7, off: 0.27, tall: 0.24, salt: 7 * i + r + s.dir }); }
  if (s.dir > 0) return;
  for (const d of [2.6, i === 2 ? 10 : 10.6, ...(i === 2 ? [16.6] : [])]) {
    const [p, q, e] = s.face(d).map((v) => add(v, [0, -0.2, 0]));
    beam(k, p, lerp(p, q, 0.97), [0, -1, 0], 0.7, 0.5, 'body', { both: true }); beam(k, q, lerp(q, e, 0.92), [0, -1, 0], 0.7, 0.5, 'body', { both: true });
  }
}
/** The hull itself where shell `s` lies on it: armour of its own under the shell on bearers, and from the shell's lip a slope of plate in to the gallery; in the step at the lip, lamps. */
function core(k, s, i) {
  const { dir, long } = s, over = dir > 0, last = i === 2, at = (d) => coreRing(s, d), ds = coreStations(s, i);
  body(k, ds.map(at), { both: true, salt: 200 + 9 * i + (over ? 0 : 40), ends: [{ plates: false, ground: 'patch' }, { plates: false }], on: (a, j) => (j === 5 || j === 4 ? null : j === 3 ? { dress: 0.16, paint: 'patch', other: 0 } : j === 2 ? { plates: false } : { size: [7, 3.6], dress: 0, paint: 'patch', gap: 0.3, edge: 0.3, rise: 0.12 }) });
  for (const d of [2.6, 7.4, ...(last ? [13, 18.6] : [12.2])]) { const [a, b, c] = at(d); beam(k, a, b, [0, 0, 1], 0.5, 0.5, 'metal', { both: true }); beam(k, b, c, [0, 0, 1], 0.5, 0.5, 'metal', { both: true }); } // the bearers
  const n = Math.round(long / 3.2); // the light in the step
  for (let e = 0; e < n; e++) if (e % 3 !== 2) { const [p, q] = [e + 0.12, e + 0.88].map((t) => { const v = at(mix(1.2, long - 1.6, t / n))[3]; return add(v, [-0.3, -dir * 0.3, 0]); }); beam(k, p, q, [0, 1, 0], 0.22, 0.3, 'lamp', { both: true }); }
  for (const [a, b] of last ? [[0.06, 0.46], [0.56, 0.94]] : []) { const [I1, I2] = [s.back(0.3)[1], s.back(0.3)[2]]; beam(k, add(lerp(I1, I2, a), [0, -0.14 * dir, 0]), add(lerp(I1, I2, b), [0, -0.14 * dir, 0]), [0, 0, 1], 0.34, 0.34, 'lamp', { both: true }); }
}

/** A shutter's rams, across from its hinge and down from its face: the foot `F` on the floor of its well, the head `U` under the shutter; `turn` how far each swings as the shutter goes up. */
const RAM = (() => { const F = [1.2, -1.2], U = [3.4, -0.4], way = (a) => [U[0] * Math.cos(a) - U[1] * Math.sin(a) - F[0], U[0] * Math.sin(a) + U[1] * Math.cos(a) - F[1]], [shut, open] = [way(0), way(OPEN)]; return { F, U, along: shut.map((v) => v / Math.hypot(...shut)), turn: Math.atan2(open[1], open[0]) - Math.atan2(shut[1], shut[0]) }; })();
/** `draw()` turned `by` radians about `axis` through `hinge`. */
function swung(k, hinge, axis, by, draw) {
  const u = unit(axis), c = Math.cos(by), s = Math.sin(by);
  k.turned((p) => { const v = sub(p, hinge), x = cross(u, v), a = dot(u, v) * (1 - c); return v.map((w, n) => hinge[n] + w * c + x[n] * s + u[n] * a); }, draw);
}
/** A shutter, up: a slab hung on barrels along its upper edge, ribbed within, two rams that hold it up, and the catches it drops on. */
function shutter(k, { q, n, axis, down }, i) {
  const len = Math.hypot(...sub(q[1], q[0])), wide = Math.hypot(...sub(q[3], q[0])), up = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([u, v], e) => add(add(add(q[e], axis, u * 0.07), down, v * 0.07), n, 0.06)), { F, U, along, turn } = RAM;
  for (const side of SIDES) {
    const m = side > 0 ? (p) => p : mirror, A = side > 0 ? axis : [axis[0], -axis[1], -axis[2]], Q = (side > 0 ? up : [up[1], up[0], up[3], up[2]]).map(m), on = (t, x, h) => m(add(add(add(up[0], axis, t * len), down, x), n, h)), act = (hinge, by, draw) => swung(k, hinge, A, by, draw);
    const pin = (t, x, h, r, l, paint) => k.rod(on(t - l / len, x, h), on(t + l / len, x, h), r, { seg: 7, paint });
    act(m(up[0]), OPEN, () => {
      panel(k, Q, 0.42, { salt: 71 + i, size: [5, 2.3], along: axis, dress: 0.4, ribs: 6 });
      for (const t of [0.12, 0.5, 0.86]) pin(t, 0, 0.05, 0.24, 0.6, 'metal');
      for (const t of [0.24, 0.74]) { k.rod(on(t, ...U), on(t, U[0] - along[0] * 2.15, U[1] - along[1] * 2.15), 0.17, { seg: 7, paint: 'metal' }); pin(t, U[0], U[1], 0.3, 0.3, 'dark'); }
    });
    for (const t of [0.24, 0.74]) {
      act(on(t, ...F), turn, () => k.rod(on(t, ...F), on(t, F[0] + along[0] * 2.1, F[1] + along[1] * 2.1), 0.32, { seg: 8, paint: 'body' }));
      pin(t, ...F, 0.36, 0.42, 'dark');
      k.rod(on(t, wide - 0.35, -1.25), on(t, wide - 0.35, -0.5), 0.2, { seg: 6, paint: 'metal' });
    }
  }
}

// --- The bow ---------------------------------------------------------------------------------------------------------

function prow(k) {
  const on = (o) => (a, j) => (j === 5 ? null : (o[a] ?? {})), plain = { plates: false }, band = { paint: 'accent', dress: 0, size: [2.8, 2.6], along: [1, 0, 0] }, R = prowRing;
  // three courses, each lapping the one ahead, their after edges raked as the shells' are; the second wears the blue band
  body(k, [R(-43.6, 0, 0.8, 1.6), R(-41, 0, 1.6, 0.8), R(-35, 0, 4.4)], { both: true, salt: 93, ends: [plain, null], on: on([{ dress: 0 }, { dress: 0.3 }]) });
  body(k, [R(-36.4, 0.34, 4.4), R(-31, 0.34, 6), R(-28.8, 0.34, 6)], { both: true, salt: 97, ends: [plain, plain], on: (a, j) => (j === 5 ? null : a ? (j < 2 ? band : { paint: 'patch', dress: 0 }) : { dress: j === 2 ? 0 : 0.3 }) });
  body(k, [R(-30, 0.12, 6), R(-21.9, 0.5, 2)], { both: true, salt: 105, ends: [plain, plain], on: (a, j) => (j === 5 ? null : { dress: j === 2 ? 0 : 0.34 }) });
  // the stem: one forged edge from deck to keel, its top ahead of its foot, held in a clasp
  const edge = (w, up, down, z) => [[0, up], [w * 0.5, up], [w, up * 0.42], [w, -down * 0.4], [w * 0.5, -down], [0, -down]].map(([x, y]) => [x, y, z + 0.2 * (up - y)]);
  body(k, [edge(0.8, 2.8, 3.5, -45), edge(1.5, 3.2, 3.9, -44.3), edge(1.75, 3.3, 4.0, -42.6)], { both: true, salt: 90, ends: [{ along: [0, 1, 0], size: [2.7, 1.1], rise: 0.12, dress: 0, other: 0, edge: 0.04, paint: 'patch' }, plain], on: (a, j) => (j === 5 ? null : { plates: false, ground: a ? 'body' : 'patch' }) });
  for (const y of [1.0, -0.2, -1.4]) k.rod([1.3, y, -43.7 + 0.2 * (3.4 - y)], [1.82, y, -43.7 + 0.2 * (3.4 - y)], 0.16, { seg: 6, paint: 'dark', both: true });
  const [a, b] = [-36.0, -32.4].map((z) => [prowAt(z)[1] + 0.42, -1.0, z]);
  beam(k, a, b, [0, 1, 0], 0.5, 0.62, 'soot', { both: true }); ports(k, a, b, [1, 0, -0.2], { every: 0.4, on: 0.8, run: 4, off: 0.27, tall: 0.26 });
}
// --- The hull ----------------------------------------------------------------------------------------------------------

/**
 * An open band in a hull: what `keys` was drawn with a hole in, its floor `deep` in, ribs across it, and machinery on the
 * floor. `inner` a hull drawn smaller; stations `s0` to `s1`.
 */
function gallery(k, outer, inner, [z0, z1], [s0, s1], { every = 1.7, salt = 0, rib = 'body', lights = 0.18, wide = 0.26, machines = true } = {}) {
  const q = soup(), at = (h, side, z, s, off = 0) => spot(h, side, z, s, off, true);
  for (const side of SIDES) {
    // its lips: the hull's thickness, over and under and at each end
    const lip = (a, b) => { const A = at(outer, side, a[0], a[1]), B = at(outer, side, b[0], b[1]), C = at(inner, side, b[0], b[1]), D = at(inner, side, a[0], a[1]); const mid = at(outer, side, (z0 + z1) / 2, (s0 + s1) / 2), e = [0, 1, 2].map((c) => mid[c] - (A[c] + B[c]) / 2); q.facing(e, A, B, C, D, 'dark'); };
    const cut = 8; for (let i = 0; i < cut; i++) { const a = mix(z0, z1, i / cut), b = mix(z0, z1, (i + 1) / cut); lip([a, s0], [b, s0]); lip([a, s1], [b, s1]); }
    lip([z0, s0], [z0, s1]); lip([z1, s0], [z1, s1]);
    for (let z = z0 + every, i = 0; z < z1 - 0.3; z += every, i++) {
      const a = at(outer, side, z, s0, -0.03), b = at(outer, side, z, s1, -0.03), c = at(outer, side, z + wide, s1, -0.03), d = at(outer, side, z + wide, s0, -0.03), A = at(inner, side, z, s0), B = at(inner, side, z, s1), C = at(inner, side, z + wide, s1), D = at(inner, side, z + wide, s0);
      const out = [0, 1, 2].map((n) => a[n] - A[n]);
      q.facing(out, a, b, c, d, rib); q.facing([0, 0, -1], a, b, B, A, 'patch'); q.facing([0, 0, 1], d, c, C, D, 'patch');
    }
    if (machines) for (let z = z0 + 0.3, i = 0; z < z1 - 0.8; z += 0.62, i++) {
      const s = mix(s0, s1, 0.12 + 0.76 * hash(i, salt + side)), p = at(inner, side, z, s, 0.12), w = 0.3 + 0.55 * hash(i, salt + 3);
      brick(k, [0.5 + 0.5 * hash(i, salt + 4), w, 0.3 + 0.5 * hash(i, salt + 5)], p, ['metal', 'dark', 'patch', 'dark'][i % 4]);
      if (hash(i, salt + 9) < lights) { const m = at(inner, side, z + 0.3, mix(s0, s1, hash(i, 2)), 0.5); brick(k, [0.12, 0.12, 0.4], m, 'lamp'); }
    }
  }
  q.into(k);
}


const FLANK = [[0, 1], [0.6, 1], [1, 0.52], [1, -0.52], [0.6, -1], [0, -1]];
/** Down each flank between the shells a gallery with four bays and an open machinery deck. */
function hull(k) {
  const keys = (d) => [[-25, 1.4, 2.4, 2.4, 5.0 - d, 0], [-21.6, 3.1 - d, 3.8 - d * 0.4, 3.8 - d * 0.4, 5.0, 0], [21.6, 3.1 - d, 3.8 - d * 0.4, 3.8 - d * 0.4, 5.0, 0], [29.5, 0.8, 1.6, 1.6, 5.6 - d, 0]];
  const cuts = [...BAYS.zs.flatMap((z) => [z - 2, z + 2]), -5.8, 5.8], hole = (z, s) => s > 2 && s < 3 && (inBay(z) || Math.abs(z) < 5.8);
  const G = k.hull(keys(0), { section: FLANK, both: true, cuts, paint: (z, s) => (hole(z, s) ? null : Math.abs(s) > 4 ? 'patch' : 'body') }), I = k.hull(keys(0.9), { section: FLANK, both: true, cuts, paint: (z, s) => (s > 1 && s < 4 && Math.abs(z) < 5.8 ? 'soot' : null), ends: [null, null] });
  gallery(k, G, I, [-5.8, 5.8], [2, 3], { salt: 3, every: 1.45 });
  for (const s of SIDES) for (const [i, z] of BAYS.zs.entries()) landing(k, s, z, i);
  const own = { twin: true, lugs: false };
  for (const [a, b] of [[-15.7, -11.8], [11.8, 15.2]]) slabs(k, G, [a, b], 1, [2.06, 2.94], { ...own, rise: 0.26, salt: a, dress: false });
}
/** A bay: its room, the tongue of deck a ship comes in over, lamps leading in along both its edges, a cradle's arms either side, its number. */
function landing(k, s, z, i) {
  bay(k, s, { x: MOUTH, y: 0, z, h: BAYS.tall, l: BAYS.long, deep: BAYS.deep }, { frame: 'body' });
  beam(k, [s * 9.2, -2.22, z - 1.85], [s * 9.2, -2.22, z + 1.85], [0, 1, 0], 1.9, 0.3, 'patch');
  for (const e of SIDES) {
    for (let j = 0; j < 4; j++) brick(k, [0.26, 0.08, 0.12], [s * (8.55 + j * 0.42), -2.05, z + e * 1.62], 'lamp');
    brick(k, [1.7, 0.03, 0.09], [s * 9.2, -2.055, z + e * 0.6], 'accent');
  }
  const [x, w] = [MOUTH + 0.29, 0.56], Z = z + (i % 2 ? 2.85 : -2.85); // beside it, on the plate between two bays
  if (i === 1 || i === 2) return;
  figures(k, [[1, 2, 3, 4][i]], [s * x, 0.7, Z + s * w * (0.5) + (i % 2 ? 0.25 : -0.05)], [0, 0, -s], [0, 1, 0], w, 1.0);
}

/** The bridge: a small shell like the great ones, over a plinth that rises out of the after one; in the gap between, all round its front, the glass. */
function bridge(k) {
  body(k, PLINTH.map(plinthRing), { both: true, salt: 140, ends: [{ dress: 0 }, { dress: 0 }], on: (a, j) => (j > 2 ? null : { dress: j === 2 ? 0.34 : 0, paint: a === 0 && j < 2 ? 'patch' : 'body' }) });
  // the glass: raked panes under the hood's edge, lit here and there
  const G = [[12.9, 1.5], [14.4, 2.9], [22.8, 3.0]], g = G.map(([z, w]) => [[0, 17.5, z - 0.7], [w - 0.1, 17.5, z - 0.7], [w, 15.8, z + 0.3], [0, 15.8, z + 0.3]]);
  body(k, g, { both: true, ends: [{ plates: false, ground: 'soot' }, { plates: false, ground: 'dark' }], on: (a, j) => (j === 1 ? { plates: false, ground: 'soot' } : null) });
  ports(k, [0.15, 16.35, 12.86], [1.4, 16.35, 12.86], [0, 0.5, -1], { every: 0.42, on: 1, off: 0.03, tall: 0.3 }); ports(k, [1.62, 16.35, 12.95], [2.9, 16.35, 14.4], [1.1, 0.3, -1], { every: 0.42, on: 1, off: 0.06, tall: 0.3 }); ports(k, [2.96, 16.35, 14.8], [3.06, 16.35, 22.4], [1, 0.05, 0], { every: 0.44, on: 0.6, off: 0.03, tall: 0.3, run: 4 });
  const f = faces(k), { rows } = HOOD; // the hood
  rows.slice(0, -1).forEach((a, r) => { const b = rows[r + 1], c = lerp(a.O[0], b.O[0], 0.5); for (let j = 0; j < 3; j++) { const q = [a.O[j], b.O[j], b.O[j + 1], a.O[j + 1]], p = [a.I[j], b.I[j], b.I[j + 1], a.I[j + 1]], out = sub(lerp(q[0], q[2], 0.5), [0, 15, c[2]]); lay(f, facing(q, out), { salt: 160 + r * 5 + j, dress: 0, size: [3.6, 1.9], rise: 0.12, paint: j === 2 ? 'patch' : r === 2 ? 'accent' : 'body', other: 0.1 }); f.face(facing(p, out.map((v) => -v)), 'dark'); } f.face(facing([a.O[3], b.O[3], b.I[3], a.I[3]], [0, -1, 0]), 'patch'); });
  for (const [r, w] of [[rows[0], -1], [rows.at(-1), 1]]) for (let j = 0; j < 3; j++) f.face(facing([r.O[j], r.O[j + 1], r.I[j + 1], r.I[j]], [0, 0, w]), 'patch');
  const own = createSides(); f.into(own); own.into(k);
  for (const z of [16.4, 19.4, 22.2]) brick(k, [0.34, 2.0, 0.5], [2.3, 17.2, z], 'patch', true); // the posts it stands on
  lattice(k, [0, 18.2, 19.6], 4.4, { rake: 0.55, r: 0.15 });
  dish(k, [1.5, 18.2, 17.4], 0.62, { yaw: 0.5, pitch: 0.35 });
  for (const s of SIDES) { k.rod([s * 2.4, 18.1, 20.2], [s * 2.6, 20.6, 21.6], 0.07, { seg: 4, paint: 'metal' }); rail(k, [[s * 1.9, 16.1, 22.9], [s * 1.6, 16.1, 27.4]], { every: 1.1 }); }
}

/** An engine whose mouth is `r` across its half at [x, 0, 45], set into the block in a deep collar: armoured petals round it, a blue ring, its bell within. */
function engine(k, x, r) {
  const R = r * 1.27, z = 40.6, N = k.hull([[z - 0.4, R, R, R, x, 0], [44.0, R * 0.97, R * 0.97, R * 0.97, x, 0]], { section: 'round', ends: [null, null], paint: 'dark' });
  k.drum([x, 0], [[44.0, R * 0.97, R * 0.97, 'patch'], [44.0, r * 1.06, r * 1.06, 'patch'], [41.8, r * 1.04, r * 1.04, 'soot']], { seg: 16, both: false });
  for (let i = 0; i < 8; i++) for (const e of SIDES) { const S = (a, b) => (e > 0 ? [i + a, i + b] : [-i - b, -i - a]); k.plate(N, [z, 42.9], S(0.07, 0.93), { rise: 0.2, paint: i % 3 === 1 ? 'patch' : 'body' }); k.plate(N, [43.05, 43.5], S(0, 1), { rise: 0.14, paint: 'accent' }); }
  k.bell([x, 0, 45], r, r, { both: false, still: true, seg: 16 });
}
/** The stern: an armoured block from shell to shell with the engines sunk in it, a raked wall above and below up to the shells' edges, buttresses down over all of it, vents, and one lit gallery. */
function stern(k) {
  body(k, STERN.map(sternRing), { both: true, salt: 260, ends: [{ plates: false }, { along: [1, 0, 0], dress: 0, rise: 0.16, other: 0.3 }], on: (a, j) => (j === 5 ? null : { paint: j === 2 && a < 2 ? 'body' : 'patch', dress: j === 2 ? 0.4 : 0, other: 0.1 }) });
  for (const s of [OVER[2], UNDER[2]]) {
    const { dir } = s, { top, low, on } = sternWall(s), f = faces(k);
    const out = [0, dir * 0.6, 1], wall = { along: [1, 0, 0], dress: 0.12, other: 0.25 };
    lay(f, facing([top[0], top[1], low[1], low[0]], out), { ...wall, salt: 270 }); for (const t of [[top[1], top[2], low[1]], [top[2], low[2], low[1]]]) lay(f, facing(t, out), { ...wall, salt: 274 });
    const own = createSides(); f.into(own); own.into(k);
    for (const x of [3.1]) { beam(k, on(x, 0.02, 0.3), on(x, 1, 0.3), [0, dir, 1], 1.3, 1.3, 'body', { both: true, w1: 1.7, h1: 1.9 }); beam(k, on(x, 1, 0.3), [x, dir * 3.1, 41.3], [0, dir, 1], 1.7, 1.9, 'body', { both: true, h1: 1.2 }); } // the buttresses, down onto the block
    for (let e = 0; e < 5; e++) { const t = 0.3 + e * 0.1; beam(k, on(4.4, t, 0.3), on(6.3, t, 0.3), [0, dir, 1], 0.42, 0.26, 'dark', { both: true }); if (e < 4) beam(k, on(4.5, t + 0.05, 0.12), on(6.2, t + 0.05, 0.12), [0, dir, 1], 0.16, 0.24, 'lamp', { both: true }); } // vents, the drives' light behind them
    if (dir > 0) { // the gallery: a glazed deck across the middle, under a brow
      const [a, b] = [on(-2.3, 0.46, 0.5), on(2.3, 0.46, 0.5)].map((p, n) => [n ? 2.4 : -2.4, p[1], p[2]]);
      beam(k, a, b, [0, 0, 1], 1.5, 1.1, 'soot'); beam(k, add(a, [0, 0.85, 0.1]), add(b, [0, 0.85, 0.1]), [0, 1, 0], 1.5, 0.3, 'body'); beam(k, add(a, [0, -0.85, 0.1]), add(b, [0, -0.85, 0.1]), [0, 1, 0], 1.5, 0.3, 'patch');
      ports(k, add(a, [0.2, 0.05, 0.55]), add(b, [-0.2, 0.05, 0.55]), [0, 0, 1], { every: 0.46, on: 0.9, off: 0.04, tall: 0.5, wide: 0.3, both: false });
    }
  }
  k.box([1.0, 6.2, 1.2], [3.1, -0.3, 41.5], { paint: 'body', cut: 0.2 }); // between the collars
  for (let e = 0; e < 4; e++) brick(k, [2.4, 0.3, 0.5], [11.0, -2.3 + e * 1.1, 41.2], 'dark', true);
  for (const y of [2.9, -3.5]) brick(k, [0.24, 0.24, 0.3], [12.4, y, 41.1], 'lamp', true);
}
/** The small things that give it its size: rails along the shells' crowns, tubs, lockers, lamps at its edges, its number. */
function small(k) {
  for (const s of SIDES) {
    for (const [i, a, b] of [[0, -23, -12.4], [1, -4.6, 6.6], [2, 11.6, 26]]) rail(k, Array.from({ length: 4 }, (_, j) => { const z = mix(a, b, j / 3), x = [4.1, 5.1, 6.3][i]; return add(crown(OVER[i], z, s * x), [0, 0.2, 0]); }), { every: 2.4 });
    for (const [i, z, x] of [[0, -12.6, 4.0], [1, 6.9, 4.9], [2, 22.4, 5.4], [2, 13.2, 4.6]]) tinyGun(k, add(crown(OVER[i], z, s * x), [0, 0.3, 0]), [0, 1, 0], -s, 0.32);
    for (const [i, z, x, l] of [[0, -21.5, 2.3, 1.4], [1, 4.9, 2.4, 1.0], [1, -6.6, 2.6, 1.1], [2, 9.6, 3.6, 1.2], [2, 24.0, 5.0, 1.5]]) { const p = add(crown(OVER[i], z, s * x), [0, 0.25, 0]); beam(k, add(p, [0, 0, -l / 2]), add(p, [0, 0, l / 2]), [0, 1, 0], 0.9, 0.6, 'patch'); }
    for (const sh of [...OVER, ...UNDER]) { const p = sh.rows.at(-1).O; brick(k, [0.2, 0.22, 0.4], [s * (p[3][0] + 0.02), p[3][1] + sh.dir * 0.3, p[3][2] - 0.5], 'lamp'); }
    const mid = -25.6, lean = (prowAt(mid + 1.5)[1] - prowAt(mid - 1.5)[1]) / 3, z0 = mid + s * 1.5; // its number, on the bow's flank, read from outside
    figures(k, [1, 7], [s * (prowAt(z0)[1] + 0.7), 1.35, z0], [-lean, 0, -s], [0, 1, 0], 1.5, 2.1);
  }
  for (const s of UNDER) for (const t of [0.3, 0.7]) { const [a, b] = [s.rows[1].O[0], s.rows[2].O[0]], p = lerp(a, b, t); k.box([1.2, 0.6, 2.6], [0, p[1] - 0.2, p[2]], { paint: 'patch', both: false, cut: 0.15 }); }
}

/** The whole ship, a section at a time, with nothing on its places but what they stand on: its guns and its parts are drawn apart. */
export function* talon(k) {
  hull(k);
  prow(k);
  yield;
  for (let i = 0; i < 3; i++) { mantle(k, OVER[i], i); yield; mantle(k, UNDER[i], i); yield; }
  bridge(k);
  k.detail(() => small(k)); // its rails, tiny guns and boxes, its number too
  yield;
  for (const { at, up } of POINTS) collar(k, at, up, 0.5);
  yield;
  for (const x of ENGINES.xs) engine(k, x, ENGINES.radius);
  stern(k);
}
