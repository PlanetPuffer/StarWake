// The kit ships are built with (docs/superpowers/specs/2026-12-23-ship-looks-design.md): a ship is a function that
// draws into it. Hulls lofted through
// stations with hard folds, wings with a real section, engine bells you can see into, armour plates that lie over a hull.
// Everything a ship is painted in goes into one geometry, each triangle carrying the number of its paint (SLOTS), so a
// whole hull is one draw call whatever its colours.
// Axes: forward = -Z, up = +Y, right = +X. `fine` false draws the same ship cheap, for far off and for crowds.
import * as THREE from 'three';
import { MAX_SECONDARY_SLOTS } from '../../sim/loadout.js';
import { createIds } from './ids.js';

/** The paints by number: hull, the side's colour, second paint, gunmetal, bare metal, glass, soot, an engine's fire, a lamp, a Bloom ship's flesh and its lit veins, a marking's paint, a kill bar's, the overdrive's fins, and the skin grown over the Starwake and the light that runs in it, and the Bastion's plates' iron, their ground edges and one's primer (boltplates.js). */
export const SLOTS = ['body', 'accent', 'patch', 'dark', 'metal', 'glass', 'soot', 'fire', 'lamp', 'flesh', 'vein', 'mark', 'bar', 'heat', 'skin', 'fibre', 'iron', 'keen', 'primer'];
export const PARTS = 29; // the most moving parts a ship has
export const DEEP = 5;   // the most parts that ride one on another, that one included: as far as render/kitmoves.js follows them
/** What a ship's rounds are counted by: its racks' slots, then one for each plate bolted on it (`load`, motion.js `stock`): plate i is the one round of slot BOLTED + i. */
export const BOLTED = MAX_SECONDARY_SLOTS;
export const STOCKS = BOLTED + 6;
const CREASE = 0.5; // faces that meet at more than this (radians) meet in an edge
const CHUNK = 2500; // the triangles creased between two of finishSteps's yields
const SLICE = 3 * 1500; // the corners shaded between two of finishSteps's yields, in numbers of `position`
const LAID = 15000; // the triangles written down, or marked on the grid they are shaded by, between two

/** Half sections from the top round the right side to the keel, [x, y] of the half width and of the height over or under the middle. */
const SECTIONS = {
  block: [[0, 1], [0.84, 1], [1, 0.76], [1, -0.76], [0.84, -1], [0, -1]],              // a slab with its corners cut
  belt: [[0, 1], [0.56, 1], [0.78, 0.86], [1, 0.12], [1, -0.4], [0.72, -1], [0, -1]],  // sloped armour over a belt
  fold: [[0, 1], [0.34, 0.95], [0.72, 0.6], [1, 0], [0.82, -0.42], [0.4, -1], [0, -1]], // a chine down each flank
  facet: [[0, 1], [0.26, 0.9], [1, 0], [0.5, -0.8], [0, -1]],                           // few, flat faces
  round: Array.from({ length: 9 }, (_, i) => [Math.sin((Math.PI * i) / 8), Math.cos((Math.PI * i) / 8)]),
};

/** `keys` ([z, ...values], z rising) at z: straight between them, or (`smooth`) a curve that never overshoots. */
function along(keys, z, smooth) {
  const last = keys.length - 1;
  if (z <= keys[0][0]) return keys[0].slice(1);
  if (z >= keys[last][0]) return keys[last].slice(1);
  let i = 0;
  while (z > keys[i + 1][0]) i++;
  const [a, b] = [keys[i], keys[i + 1]], d = b[0] - a[0], t = (z - a[0]) / d;
  if (!smooth) return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t);
  return a.slice(1).map((v, k) => {
    const slope = (j) => (keys[j + 1][k + 1] - keys[j][k + 1]) / (keys[j + 1][0] - keys[j][0]);
    const here = slope(i), at = (l, r) => (l * r <= 0 ? 0 : (2 * l * r) / (l + r));
    const m0 = i ? at(slope(i - 1), here) : here, m1 = i < last - 1 ? at(here, slope(i + 1)) : here, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v + (t3 - 2 * t2 + t) * d * m0 + (3 * t2 - 2 * t3) * b[k + 1] + (t3 - t2) * d * m1;
  });
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** A ship being put together. `finish()` gives its geometry; `engines` ([x, y, z, half width, half height, moving part]) where its fires burn; `parts` what moves. */
export function createKit({ fine = true } = {}) {
  const tris = []; // { p: 9 numbers, uv: 6, slot, hot, part, round }
  const cuts = []; // where each piece drawn ends, in triangles
  const engines = [], parts = [];
  let on = -1; // the moving part what is drawn now belongs to, -1 the hull's own (see `move`)
  let here = null; // where what is drawn now is put (see `place`)
  let even = false, grain = 1; // whether that keeps its two sides each other's mirror image, and how big its paint is laid on (see `measured`)
  let slides = null; // how much further what slides does than its pose says, along each axis (see `sized`)
  let hides = null; // what lies in something else, as `without` was told
  let sides = 1; // the share of a drum's sides drawn now (see `coarser`)
  let mirror = false; // whether that is a mirror image, its triangles wound the other way (see `mirrored`)
  let round = 0; // the round of a rack what is drawn now is, 0 none (see `load`)
  let renamed = null; // the paints what is drawn now has in place of those it names (see `repainted`)
  const slotOf = (name) => { const n = SLOTS.indexOf(renamed?.[name] ?? name); if (n < 0) throw new Error(`no paint "${name}"`); return n; };

  const tri = (a, b, c, slot, uv, hot = null, part = on) => {
    if (mirror) [b, c, uv, hot] = [c, b, [uv[0], uv[1], uv[4], uv[5], uv[2], uv[3]], hot && [hot[0], hot[2], hot[1]]];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-9) return;
    const [A, B, C] = here ? [here(a), here(b), here(c)] : [a, b, c], p = [A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2]];
    if (hides?.(p.slice(0, 3), p.slice(3, 6), p.slice(6))) return;
    const t = { p, uv: grain === 1 ? uv : uv.map((v) => v * grain), slot: slotOf(slot), hot, part, round };
    tris.push(t);
    return t;
  };
  /** A shape's triangles: `list` its skin, all wound one way, and `ends` its flat ends. Each is turned to face out (`wound` -1: the skin is wound the wrong way, whatever its shape); its mirror image too, if `both`. */
  const put = (list, both, map = (p) => p, ends = [], wound = 0) => {
    const mid = [0, 1, 2].map((k) => list.reduce((s, t) => s + t[0][k] + t[1][k] + t[2][k], 0) / (3 * list.length));
    const out = ([a, b, c]) => { const [u, v, w] = [sub(a, mid), sub(b, mid), sub(c, mid)], n = cross(v, w); return u[0] * n[0] + u[1] * n[1] + u[2] * n[2]; };
    const turned = ([a, b, c, slot, uv, hot]) => [a, c, b, slot, [uv[0], uv[1], uv[4], uv[5], uv[2], uv[3]], hot && [hot[0], hot[2], hot[1]]];
    const faced = (wound || list.reduce((s, t) => s + out(t), 0)) < 0 ? list.map(turned) : list;
    for (const [a, b, c, slot, uv, hot] of [...faced, ...ends.map((t) => (out(t) < 0 ? turned(t) : t))]) {
      const [A, B, C] = [map(a), map(b), map(c)];
      tri(A, B, C, slot, uv, hot);
      if (both) { const m = ([x, y, z]) => [-x, y, z]; tri(m(A), m(C), m(B), slot, [uv[0], uv[1], uv[4], uv[5], uv[2], uv[3]], hot && [hot[0], hot[2], hot[1]], here && !even ? on : twin(on)); }
    }
  };
  /** Quads between `rows` of points; `paint(i, j)` names each one's colour (null: a hole). */
  const skin = (rows, uvs, paint) => {
    const out = [];
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i].length - 1; j++) {
      const slot = paint(i, j);
      if (!slot) continue;
      const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].map(([r, s]) => [rows[r][s], uvs[r][s]]);
      const [A, B, C, D] = q;
      out.push([A[0], B[0], C[0], slot, [...A[1], ...B[1], ...C[1]]], [A[0], C[0], D[0], slot, [...A[1], ...C[1], ...D[1]]]);
    }
    return out;
  };
  const cap = (row, slot) => {
    const mid = [0, 1, 2].map((k) => row.reduce((s, p) => s + p[k], 0) / row.length), out = [];
    for (let j = 0; j < row.length - 1; j++) { const [a, b] = [row[j], row[j + 1]]; out.push([mid, a, b, slot, [mid[0], mid[1], a[0], a[1], b[0], b[1]]]); }
    return out;
  };

  /**
   * A hull through `keys` ([z, half width, top, bottom, x, y], z rising from the nose) round `section`. A point on it is
   * named by z and its station: 0 the top, then the section's own corners in turn down the right side (minus: the left).
   * `paint(z, station)` names a face's colour by its middle; `cuts` are further z's where the colour may change; `ends` the
   * colours of its flat front and back (null: open). Returns `{ at(z, station, off), z0, z1, n }`.
   */
  function hull(keys, { section = 'block', smooth = false, paint = 'body', cuts = [], ends, steps = 7, both = false, rot = null, pivot = [0, 0, 0] } = {}) {
    const half = Array.isArray(section) ? section : section === 'round' && (!fine || sides < 1) ? SECTIONS.round.filter((_, i) => i % (fine || sides === 1 ? 2 : 4) === 0) : SECTIONS[section], n = half.length - 1;
    const name = typeof paint === 'function' ? paint : () => paint;
    const [e0, e1] = ends ?? [name(keys[0][0], 0.5), name(keys.at(-1)[0], 0.5)];
    const point = (z, s, off = 0) => {
      const [w, t, b, x = 0, y = 0] = along(keys, z, smooth), side = s < 0 ? -1 : 1, k = Math.min(n, Math.abs(s)), i = Math.min(n - 1, Math.floor(k)), f = k - i;
      const [px, py] = [0, 1].map((c) => half[i][c] + (half[i + 1][c] - half[i][c]) * f);
      const q = [px * w, py * (py > 0 ? t : b)], g = 1e-6 + Math.hypot(px / (w + 1e-3), py / ((py > 0 ? t : b) + 1e-3));
      return [x + side * (q[0] + (off * px) / (w + 1e-3) / g), y + q[1] + (off * py) / ((py > 0 ? t : b) + 1e-3) / g, z];
    };
    const turn = rot && turner(rot, pivot), at = turn ? (...a) => turn(point(...a)) : point;
    const zs = new Set([...keys.map((k) => k[0]), ...cuts]);
    if (smooth) { const m = fine ? steps : 2; keys.slice(1).forEach((k, i) => { for (let j = 1; j < m; j++) zs.add(keys[i][0] + ((k[0] - keys[i][0]) * j) / m); }); }
    const at_ = [...zs].sort((a, b) => a - b), stations = [...Array.from({ length: n }, (_, i) => i), ...Array.from({ length: n + 1 }, (_, i) => -(n - i))];
    const girth = Math.max(...keys.map((k) => k[1] + (k[2] + k[3]) / 2)) * 2.6 / n;
    const rows = at_.map((z) => stations.map((s) => point(z, s))), uvs = at_.map((z) => stations.map((s, j) => [j * girth, z]));
    const mid = (j) => { const [a, b] = [stations[j], stations[j + 1]]; return j === n - 1 ? n - 0.5 : (a + b) / 2; };
    const list = skin(rows, uvs, (i, j) => name((at_[i] + at_[i + 1]) / 2, mid(j)));
    put(list, both, turn ?? undefined, [...(e0 ? cap(rows[0], e0) : []), ...(e1 ? cap(rows.at(-1), e1) : [])]);
    return { at, z0: at_[0], z1: at_.at(-1), n, keys, zs: at_ };
  }

  /** A plate lying on hull `h` from z0 to z1 and station s0 to s1, `rise` proud of it (its tail `lift`, if it laps like a tile). */
  function plate(h, [z0, z1], [s0, s1], { rise = 0.03, lift = rise, paint = 'body', both = false, slant = 0 } = {}) {
    const zs = [z0, ...h.zs.filter((z) => z > z0 + 1e-3 && z < z1 - 1e-3), z1], ss = [s0];
    for (let s = Math.floor(s0) + 1; s < s1; s++) ss.push(s);
    ss.push(s1);
    const rows = [], uvs = [];
    const row = (z, off, sink) => { // `slant` leans its front and back edges
      const lean = (s) => slant * ((s - s0) / (s1 - s0) - 0.5) * 2, r = [h.at(z + lean(s0), s0, -0.02), ...ss.map((s) => h.at(z + lean(s), s, off)), h.at(z + lean(s1), s1, -0.02)];
      rows.push(sink ? r.map((_, j) => h.at(z + lean(ss[Math.min(ss.length - 1, Math.max(0, j - 1))]), ss[Math.min(ss.length - 1, Math.max(0, j - 1))], -0.02)) : r);
      uvs.push(r.map((_, j) => [j * 0.4, z]));
    };
    row(z0, 0, true);
    for (const z of zs) row(z, rise + (lift - rise) * ((z - z0) / (z1 - z0)), false);
    row(z1, 0, true);
    put(skin(rows, uvs, () => paint), both);
  }

  /** A wing through `keys` ([x, y, lead z, trail z, thickness], x rising outward), sharp in front; `paint(span 0.., back 0 to 1)`. */
  function wing(keys, { paint = 'body', both = true, rot = null, pivot = [0, 0, 0], section = [[0, 0], [0.16, 0.7], [0.4, 1], [0.78, 0.8], [1, 0.18], [1, -0.18], [0.78, -0.6], [0.4, -0.8], [0.16, -0.55], [0, 0]], tip } = {}) {
    const name = typeof paint === 'function' ? paint : () => paint;
    const rows = keys.map(([x, y, lead, trail, thick]) => section.map(([c, t]) => [x, y + (t * thick) / 2, lead + (trail - lead) * c]));
    const uvs = rows.map((r) => r.map(([x, , z]) => [x, z]));
    const list = skin(rows, uvs, (i, j) => name(i, (section[j][0] + section[j + 1][0]) / 2, section[j][1] >= 0 && section[j + 1][1] >= -0.01));
    put(list, both, rot ? turner(rot, pivot) : undefined, [...cap(rows[0], name(0, 0.5, true)), ...cap(rows.at(-1), tip ?? name(keys.length - 2, 0.5, true))]);
    /** A point on its upper (`up` 1) or under (-1) face, `x` out and `c` of the way back. */
    return (x, c, up = 1, off = 0) => {
      const i = Math.max(0, Math.min(keys.length - 2, keys.findIndex((k) => k[0] >= x) - 1)), t = (x - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
      const [y, lead, trail, thick] = [1, 2, 3, 4].map((k) => keys[i][k] + (keys[i + 1][k] - keys[i][k]) * t);
      const s = up > 0 ? [[0, 0], [0.16, 0.7], [0.4, 1], [0.78, 0.8], [1, 0.18]] : [[0, 0], [0.16, -0.55], [0.4, -0.8], [0.78, -0.6], [1, -0.18]];
      let k = 0;
      while (k < 3 && s[k + 1][0] < c) k++;
      const f = (c - s[k][0]) / (s[k + 1][0] - s[k][0]);
      return [x, y + ((s[k][1] + (s[k + 1][1] - s[k][1]) * f) * thick) / 2 + up * off, lead + (trail - lead) * c];
    };
  }

  /** A box [w, h, l] about `pos`, its corners cut; `nose` [w, h] shares at its front, `tail` at its back. */
  function box([w, h, l], [x, y, z], { paint = 'body', nose = [1, 1], tail = [1, 1], cut = Math.min(w, h, l) * 0.16, rot = null, both = x > 0, section = 'block', drop = [0, 0], cuts, ends } = {}) {
    const c = Math.min(cut, l * 0.3), [a, b] = [-l / 2, l / 2], k = (t) => [nose[0] + (tail[0] - nose[0]) * t, nose[1] + (tail[1] - nose[1]) * t, drop[0] + (drop[1] - drop[0]) * t];
    const row = (zz, t, inset) => { const [kw, kh, dy] = k(t); const hw = Math.max(0.004, (w * kw) / 2 - inset), hh = Math.max(0.004, (h * kh) / 2 - inset); return [z + zz, hw, hh, hh, x, y + dy]; };
    return hull(fine && sides === 1 ? [row(a, 0, c), row(a + c, c / l, 0), row(b - c, 1 - c / l, 0), row(b, 1, c)] : [row(a, 0, 0), row(b, 1, 0)], { section, paint, both, rot, pivot: [x, y, z], cuts, ends });
  }

  /**
   * An open channel along Z, what a weapon is let into: a floor between two walls, their rims, and flanks that slope out
   * into whatever it stands in. `rows` ([z, half width inside, half width at the rim, half width at the foot, floor y, rim y,
   * foot y], z rising); `shut`: with a keel under it, for one that hangs free.
   */
  function channel(rows, { shut = false } = {}) {
    const ring = ([z, a, b, c, f, r, d]) => { const h = [...(shut ? [[0, d]] : []), [c, d], [b, r], [a, r], [a, f]]; return [...h.map(([px, py]) => [-px, py, z]), ...h.reverse().map(([px, py]) => [px, py, z])]; };
    const pts = rows.map(ring), m = pts[0].length - 1, k = shut ? 1 : 0;
    const name = (_, j) => { const i = Math.min(j, m - 1 - j) - k; return i < 0 || i === 0 || i === 1 ? 'body' : 'dark'; };
    const uvs = pts.map((r) => r.map((p, j) => [j * 0.3, p[2]]));
    // Its ends: a flank, and what lies under the floor, either side.
    const end = (r) => { const q = (a, b, c) => [r[a], r[b], r[c], 'body', [r[a], r[b], r[c]].flatMap((p) => [p[0], p[1]])]; return [[k, k + 1, k + 2], [k, k + 2, k + 3], [m - k, m - k - 2, m - k - 1], [m - k, m - k - 3, m - k - 2], [k, k + 3, m - k - 3], [k, m - k - 3, m - k]].map((t) => q(...t)); };
    put(skin(pts, uvs, name), false, undefined, [...end(pts[0]), ...end(pts.at(-1))], -1);
  }

  /** A flat outline of [x, z] points at height y, `thick`, its edges cut. */
  function sheet(outline, y, thick, { paint = 'body', edge = paint, both = false, rot = null, pivot = [0, 0, 0], cut = thick * 0.35 } = {}) {
    let area = 0;
    outline.forEach(([x, z], i) => { const [a, b] = outline[(i + 1) % outline.length]; area += x * b - a * z; });
    const pts = area > 0 ? outline : [...outline].reverse(), m = pts.length;
    const inset = pts.map(([x, z], i) => { // each corner drawn in by `cut`
      const [px, pz] = pts[(i + m - 1) % m], [nx, nz] = pts[(i + 1) % m], u = norm([x - px, z - pz, 0]), v = norm([nx - x, nz - z, 0]);
      const n1 = [-u[1], u[0]], n2 = [-v[1], v[0]], k = cut / Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
      return [x + (n1[0] + n2[0]) * k, z + (n1[1] + n2[1]) * k];
    });
    const h = thick / 2, faces = THREE.ShapeUtils.triangulateShape(inset.map(([x, z]) => new THREE.Vector2(x, z)), []).flatMap((f) => [1, -1].map((up) => {
      const T = f.map((i) => [inset[i][0], y + up * h, inset[i][1]]);
      return [...T, paint, T.flatMap((p) => [p[0], p[2]])];
    }));
    const ring = (p, yy) => [...p, p[0]].map(([x, z]) => [x, yy, z]), rows = [ring(inset, y + h), ring(pts, y + h - cut), ring(pts, y - h + cut), ring(inset, y - h)];
    put(skin(rows, rows.map((r, i) => r.map((p) => [p[0] + p[2], i * 0.05])), () => edge), both, rot ? turner(rot, pivot) : undefined, faces);
  }

  /** A fin standing on `root` [x, y, z], leaning out by `cant`: `outline` [height up it, z back from the root]. */
  const fin = (outline, thick, [x, y, z], cant, { both = x > 0, ...o } = {}) => sheet(outline.map(([h, d]) => [x + h, z + d]), y, thick, { ...o, both, rot: [0, 0, Math.PI / 2 - cant], pivot: [x, y, z] });

  /** An outline for `drum`: round, or a box with cut corners, half width 1 and half height 1. */
  const RINGS = {
    round: (n) => Array.from({ length: n }, (_, i) => [Math.sin((2 * Math.PI * i) / n), Math.cos((2 * Math.PI * i) / n)]),
    square: () => [[-0.72, 1], [0.72, 1], [1, 0.62], [1, -0.62], [0.72, -1], [-0.72, -1], [-1, -0.62], [-1, 0.62]],
    slot: () => [[-0.94, 1], [0.94, 1], [1, 0.5], [1, -0.5], [0.94, -1], [-0.94, -1], [-1, -0.5], [-1, 0.5]],
  };
  /** A shape turned about Z at [x, y]: `profile` rows [z, half width, half height, paint of the band that follows, heat]. Its outside is where z rises along the profile, its inside where it falls. `stand` [y, z]: upright there instead, its profile's z its height. */
  function drum([x, y], profile, { ring = 'round', seg = 20, both = x > 0, stand = null } = {}) {
    const n = fine ? Math.max(Math.min(seg, 6), Math.round(seg * sides)) : Math.max(sides < 1 ? 4 : 6, Math.round(seg * 0.45 * sides)), o = RINGS[ring](n);
    o.push(o[0]);
    const rows = profile.map(([z, w, h]) => o.map(([a, b]) => [x + a * w, y + b * h, z])), list = [];
    for (let i = 0; i < rows.length - 1; i++) {
      const uvs = [rows[i], rows[i + 1]].map((r, q) => r.map((_, j) => [(j / n) * 6 * profile[i][1], profile[i + q][0]]));
      const [ha, hb] = [profile[i][4] ?? 1, profile[i + 1][4] ?? 1];
      for (const t of skin([rows[i], rows[i + 1]], uvs, () => profile[i][3])) list.push(profile[i][3] === 'fire' ? [...t, t.slice(0, 3).map((p) => (rows[i].includes(p) ? ha : hb))] : t);
    }
    put(list, both, stand ? ([a, b, c]) => [a, stand[0] + c, stand[1] - b] : undefined, [], -1);
  }

  /**
   * An engine's bell whose mouth is at `z`: a collar, petals drawn in to a lip, and a throat you look down with its fire
   * at the bottom. `w`, `h` its half width and height; `ring` its shape. Its flame leaves from just inside the lip.
   * `still`: it neither leans nor opens, so it is no moving part (a warship's). `throat`: that alone, for a ship with a
   * nozzle of its own to put round it.
   */
  function bell([x, y, z], w, h = w, { ring = 'round', seg = 20, collar = 'dark', depth = 0.9, both = x > 0, petals = 'metal', long = 1.1, lean = 0.2, open = 0.16, still = false, throat = false } = {}) {
    const m = Math.min(w, h), l = m * long, lip = ring === 'round' ? 0.86 : 0.9, wall = m * 0.12;
    const at = (zz, k, paint, hot) => [zz, w * k, h * k, paint, hot], inn = (zz, k, paint, hot) => [zz, Math.max(0.001, w * k - wall), Math.max(0.001, h * k - wall), paint, hot];
    if (!throat) drum([x, y], [at(z - l * 1.25, 0.8, collar), at(z - l * 1.25, 1.04, collar), at(z - l * 0.78, 1.04, collar), at(z - l * 0.72, 0.9, collar)], { ring, seg, both });
    // In its collar the bell leans against the turn, and its petals open as it boosts and close on the brake, by the same
    // share of its mouth at whatever size it is put down.
    const reach = here ? l * Math.abs(here([0, 0, 1])[2] - here([0, 0, 0])[2]) : l;
    const hang = still ? (at, pose, draw) => draw(on) : move;
    hang([x, y, z - l * 0.85], (s) => ({ turn: [-lean * s.pitch, lean * s.yaw, 0], flare: (open * s.boost - 0.6 * open * s.brake) / reach }), (k) => {
      for (const side of both ? [1, -1] : [1]) {
        const mouth = [side * x, y, z - m * depth * 0.3], to = here ?? ((p) => p), mid = to(mouth);
        const half = (axis, size) => Math.abs(to(mouth.map((v, i) => (i === axis ? v + size : v)))[axis] - mid[axis]);
        engines.push([...mid, half(0, w * lip - wall), half(1, h * lip - wall), side > 0 || (here && !even) ? k : twin(k)]); // placed, both mouths are one part's (see `put`)
      }
      drum([x, y], [
        ...(throat ? [] : [at(z - l * 0.85, 0.97, petals), at(z, lip, 'dark')]),
        inn(z, lip, 'soot'), inn(z - m * depth * 0.45, lip * 1.02, 'fire', 0.03), inn(z - m * depth, lip * 0.98, 'fire', 0.3), inn(z - m * depth * 1.02, lip * 0.6, 'fire', 0.75), [z - m * depth * 1.02, 0.001, 0.001, 'fire', 1],
      ], { ring, seg, both });
      // The flame holder: a dark plug in the throat with vanes out to its wall, so the fire is seen past something.
      detail(() => {
        const f = z - m * depth * 0.62, pw = w * lip - wall, ph = h * lip - wall;
        if (ring !== 'round') for (const dy of [-0.34, 0.34]) box([pw * 1.96, m * 0.09, m * 0.24], [x, y + ph * dy, f], { paint: 'soot', both, cut: 0 }); // or slats, across a flat mouth
        else drum([x, y], [[f - m * 0.3, pw * 0.3, ph * 0.3, 'soot'], [f, pw * 0.3, ph * 0.3, 'soot'], [f + m * 0.16, 0.001, 0.001, 'soot']], { ring, seg: 10, both });
        for (const a of ring === 'round' ? [0.5, 2.59, 4.71] : []) box([pw * 0.72, m * 0.07, m * 0.1], [x + Math.cos(a) * pw * 0.62, y + Math.sin(a) * ph * 0.62, f], { paint: 'soot', rot: [0, 0, a], both, cut: 0 });
      });
    });
  }

  /** A rod from `a` to `b`, `r` thick (`r1` at its end); `ends` false: open at both, for one whose ends stand in something. */
  function rod(a, b, r, { r1 = r, seg = 8, paint = 'dark', both = false, ends = true } = {}) {
    const d = norm(sub(b, a)), u = norm(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u), n = fine ? seg : 5;
    const ring = (c, rr) => Array.from({ length: n + 1 }, (_, i) => { const t = (2 * Math.PI * i) / n; return [0, 1, 2].map((k) => c[k] + rr * (Math.cos(t) * u[k] + Math.sin(t) * v[k])); });
    const rows = [ring(a, r), ring(b, r1)], list = skin(rows, rows.map((q, i) => q.map((_, j) => [j * 0.1, i])), () => paint);
    put(list, both, undefined, ends ? [...cap(rows[0], paint), ...cap(rows[1], paint)] : []);
  }

  /**
   * A skin over `rows` of points, each as long as the next, in paint `paint(row, column)` (or one name): a shape of a
   * drawing's own. Closed on itself, it faces out; an open one faces `way` ([x, y, z]). `ends`: the paint of its first
   * and last rows' flat ends, if they have any.
   */
  function drape(rows, { paint = 'body', both = false, way = null, ends = [null, null] } = {}) {
    const name = typeof paint === 'function' ? paint : () => paint, list = skin(rows, rows.map((r, i) => r.map((p, j) => (way ? [p[0], p[2]] : [j * 0.3, i * 0.3]))), name);
    const faces = way ? list.reduce((s, [a, b, c]) => { const n = cross(sub(b, a), sub(c, a)); return s + n[0] * way[0] + n[1] * way[1] + n[2] * way[2]; }, 0) : 0;
    put(list, both, undefined, [...(ends[0] ? cap(rows[0], ends[0]) : []), ...(ends[1] ? cap(rows.at(-1), ends[1]) : [])], Math.sign(faces));
  }

  /** Any other geometry in one paint: the game's own parts (a shield's and a module's, gen/hardware.js). */
  function other(geometry, paint) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position.array, uv = g.attributes.uv?.array;
    for (let i = 0, j = 0; i < p.length; i += 9, j += 6) tri([p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]], paint, uv ? [uv[j], uv[j + 1], uv[j + 2], uv[j + 3], uv[j + 4], uv[j + 5]] : [0, 0, 0, 0, 0, 0]);
  }

  /** One face of a thing grown in shell (shellparts.js), its corners wound to face out: `laid` 4 numbers a corner, where it lies on its plate, and `flow` 2, where in the run of its light it is and how fine it is marked. */
  function grown([a, b, c], paint, laid, flow) {
    if (mirror) { laid = [...laid.slice(0, 4), ...laid.slice(8), ...laid.slice(4, 8)]; flow = [...flow.slice(0, 2), ...flow.slice(4), ...flow.slice(2, 4)]; }
    const t = tri(a, b, c, paint, [0, 0, 0, 0, 0, 0]);
    if (t) Object.assign(t, { laid, flow });
  }

  /** What is drawn so far as `spotsOn` (spots.js) reads it, its faces flat: to pick places on, not to draw. */
  function sketch() {
    const g = new THREE.BufferGeometry(), set = (name, size, of) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(tris.flatMap(of)), size));
    set('position', 3, (t) => t.p);
    set('slot', 1, (t) => [t.slot, t.slot, t.slot]);
    set('part', 1, (t) => [t.part, t.part, t.part]);
    g.computeVertexNormals();
    return g;
  }

  /** The whole ship as one geometry: normals creased, worn edges marked, corners shaded. */
  function finish(o) {
    const steps = finishSteps(o);
    for (;;) { const { done, value } = steps.next(); if (done) return value; }
  }
  /**
   * `finish` a slice at a time: a generator that yields between slices of a few milliseconds and returns the geometry. `flat`: each face
   * its own way, no edge of it worn, for scenery all of flat plates, made as a sector is: a tenth of the time.
   */
  function* finishSteps({ shade = fine, flat = false } = {}) {
    const n = tris.length, g = new THREE.BufferGeometry(), position = new Float32Array(n * 9), uv = new Float32Array(n * 6), slot = new Float32Array(n * 3), part = new Float32Array(n * 3), rounds = new Float32Array(n * 3), hot = new Float32Array(n * 3).fill(1);
    for (let i = 0; i < n; i++) {
      if (i && i % LAID === 0) yield;
      const t = tris[i];
      for (let j = 0; j < 9; j++) position[9 * i + j] = t.p[j];
      for (let j = 0; j < 6; j++) uv[6 * i + j] = t.uv[j];
      for (let j = 3 * i; j < 3 * i + 3; j++) { slot[j] = t.slot; part[j] = t.part; rounds[j] = t.round; }
      if (t.hot) hot.set(t.hot, i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('slot', new THREE.BufferAttribute(slot, 1));
    g.setAttribute('part', new THREE.BufferAttribute(part, 1));
    g.setAttribute('round', new THREE.BufferAttribute(rounds, 1));
    if (tris.some((t) => t.laid)) for (const [name, size] of [['laid', 4], ['flow', 2]]) { // what grew in shell: read by its own shader (render/shellcoat.js)
      const all = new Float32Array(n * 3 * size);
      tris.forEach((t, i) => { if (t[name]) all.set(t[name], i * 3 * size); });
      g.setAttribute(name, new THREE.BufferAttribute(all, size));
    }
    yield;
    // Creases and worn edges a few pieces at a time, cut where one piece ends and the next begins.
    const normals = new Float32Array(n * 9), worn = new Float32Array(n * 9);
    if (flat) { worn.fill(9); facing(position, normals); }
    for (let from = flat ? n : 0, c = 0; from < n;) {
      let to = from;
      for (; c < cuts.length && (to === from || cuts[c] - from <= CHUNK); c++) to = Math.max(to, cuts[c]);
      if (c === cuts.length) to = n;
      const piece = position.subarray(from * 9, to * 9);
      normals.set(creased(piece), from * 9);
      worn.set(edges(piece), from * 9);
      from = to;
      yield;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    g.setAttribute('edge', new THREE.BufferAttribute(worn, 3));
    const lit = shade ? yield* corners(position, normals) : new Float32Array(n * 3).fill(1);
    tris.forEach((t, i) => { if (t.hot) lit.set(hot.subarray(i * 3, i * 3 + 3), i * 3); }); // a fire's own brightness in place of its shade
    g.setAttribute('lit', new THREE.BufferAttribute(lit, 1));
    return g;
  }

  /** `draw()` with its origin put at `at`, its unit `u` long ([x, y, z]: a length for each axis, to press it flat), and stood on its head if `dir` is -1 (hung under a hull). */
  function place(at, u, draw, dir = 1) {
    const out = here, was = even, [ux, uy, uz] = Array.isArray(u) ? u : [u, u, u];
    even = false;
    here = ([x, y, z]) => { const p = [at[0] + dir * x * ux, at[1] + dir * y * uy, at[2] + z * uz]; return out ? out(p) : p; };
    draw();
    [here, even] = [out, was];
  }

  /** `draw()` with every point it puts down taken through `map`, a turn and a shift: a piece drawn one way and stood another. What moves in it moves about the ship's axes still, and its two sides as one. */
  function turned(map, draw) {
    const out = here, was = even;
    even = false;
    here = (p) => (out ? out(map(p)) : map(p));
    draw();
    [here, even] = [out, was];
  }
  /** `draw()` as its mirror image, left for right: a side piece that moves by itself, so it is no twin of the other side's (see `move`; nothing in it may be drawn on `both` sides). */
  function mirrored(draw) {
    mirror = !mirror;
    turned(([x, y, z]) => [-x, y, z], draw);
    mirror = !mirror;
  }
  /** `draw()`, a whole ship, in measures of its own: `unit` of them to one of the kit's, and `lift` of them the height the kit's own 0 is at. Its two sides stay each other's mirror image. */
  function measured(unit, lift, draw) {
    here = ([x, y, z]) => [x / unit, (y - lift) / unit, z / unit];
    [even, grain] = [true, 1 / unit];
    draw();
    [here, even, grain] = [null, false, 1];
  }

  /** `draw()` so many times as large, `by` ([x, y, z]) about the middle of the ground, and moved `to` ([y, z]): a mount on a hull it was not drawn for. Its two sides stay each other's mirror image, and what slides in it slides as much further. */
  function sized(by, [y, z], draw) {
    const was = [here, even, grain, slides], [out, , size, slid] = was;
    here = (p) => { const q = [p[0] * by[0], p[1] * by[1] + y, p[2] * by[2] + z]; return out ? out(q) : q; };
    [even, grain, slides] = [out ? even : true, size * Math.cbrt(by[0] * by[1] * by[2]), slid ? by.map((v, i) => v * slid[i]) : by];
    draw();
    [here, even, grain, slides] = was;
  }

  /** `draw()` with each paint `names` has in it put down as the one it says: what stands on a hull in paints of its own. */
  function repainted(names, draw) { const was = renamed; renamed = names; return until(draw(), () => { renamed = was; }); }

  /** `draw()` less every triangle that `hidden(a, b, c)`, its corners as they are put down, says lies out of sight in something else. */
  function without(hidden, draw) {
    const out = hides;
    hides = hidden;
    return until(draw(), () => { hides = out; });
  }
  /** `done()` once what `drawn` began is all drawn: now, or, where it is drawn a slice at a time (a generator), at its end (the slices to `yield*` in its place). */
  function until(drawn, done) {
    if (!drawn?.next) return done();
    return (function* () { const made = yield* drawn; done(); return made; })();
  }
  /** `draw()` drawn plainer, for a small thing on a big ship: its drums with `share` of their sides, its round hulls with half, its boxes' ends uncut. */
  function coarser(share, draw) {
    const out = sides;
    sides = share;
    draw();
    sides = out;
  }
  /** `draw()` with all it puts down carrying number `n` (from 1; 0 is none) in the geometry's `round`, for whoever draws the hull to read (gen/warships/fittings.js). */
  function tag(n, draw) {
    const over = round;
    round = n;
    draw();
    round = over;
  }
  /** `draw()` as round `n` (from 0) of the rack in slot `slot` (from 0): drawn while the rack holds more than `n` (motion.js `stock`). */
  const load = (slot, n, draw) => tag(slot * 16 + n + 1, draw);

  /**
   * What `draw` puts down is a moving part, hinged at `at`; what it draws on both sides makes a mirrored part of its own.
   * `pose(s)` says where it stands for the ship's state `s` (motion.js): `{ turn: [x, y, z], slide: [x, y, z], flare }`, a
   * turn about the hinge (radians about each axis), a slide along its own axes, and how much wider it stands for each
   * unit behind the hinge (petals opening). A part drawn inside another rides on it. Far off nothing moves but what is
   * `far`. With a `name` it can also come off: `hide(name)` (motion.js) takes it from the ship, and `pieceOf` gives it as a
   * geometry of its own to throw. Its mirror image is `name` with a `-left` on it.
   */
  function move(at, pose, draw, { far = false, name = null } = {}) {
    if (!fine && !far && !name) { draw(on); return; }
    const over = on;
    on = addPart(here ? here(at) : at, slides ? further(pose, slides) : pose, over, false, name);
    draw(on);
    on = over;
  }
  /** `pose` with what it slides `by` times as far. */
  function further(pose, by) {
    const slide = [0, 0, 0], out = { slide };
    return (s) => { const got = pose(s); out.turn = got.turn; out.size = got.size; out.flare = got.flare; for (let i = 0; i < 3; i++) slide[i] = got.slide ? got.slide[i] * by[i] : 0; return out; };
  }
  function addPart(at, pose, over, mirror, name) {
    if (parts.length >= PARTS) throw new Error('too many moving parts');
    let depth = 1;
    for (let i = over; i >= 0; i = parts[i].on) depth++;
    if (depth > DEEP) throw new Error('moving parts ride too deep');
    return parts.push({ at, pose, on: over, mirror, name, twin: null }) - 1;
  }
  /** The mirror image of part `k`, made when something is first drawn on it: the part itself if it hangs on the middle line. */
  function twin(k) {
    if (k < 0) return k;
    const p = parts[k];
    if (p.at[0] === 0 && twin(p.on) === p.on) return k;
    return (p.twin ??= addPart([-p.at[0], p.at[1], p.at[2]], p.pose, twin(p.on), true, p.name && `${p.name}-left`));
  }

  /** `draw()` on moving part `k` (what `move` handed its own), or on its mirror image. */
  function ride(k, left, draw) {
    const over = on;
    on = left ? twin(k) : k;
    draw();
    on = over;
  }

  /** `draw()` only on the fine ship: what is too small to see from far off. */
  const detail = (draw) => { if (fine) draw(); };
  const piece = (draw) => (...args) => { const got = draw(...args); cuts.push(tris.length); return got; };
  const grownPiece = piece((draw) => draw(grown)); // a whole plate, horn or stone of it, whose faces meet smoothly or in an edge
  const pieces = Object.fromEntries(Object.entries({ hull, plate, wing, box, channel, sheet, fin, drum, bell, rod, drape, other }).map(([name, draw]) => [name, piece(draw)]));
  return { fine, ...pieces, grown: grownPiece, place, turned, mirrored, measured, sized, repainted, coarser, tag, without, load, move, ride, detail, engines, parts, sketch, finish, finishSteps, size: () => tris.length };
}

/** Part `k` of a ship's `geometry`, with all that rides on it (`parts`: kit.parts), as a geometry about its hinge. */
export function pieceOf(geometry, parts, k) {
  const rides = (p) => { for (let i = p; i >= 0; i = parts[i].on) if (i === k) return true; return false; };
  const from = geometry.attributes, keep = [], out = new THREE.BufferGeometry();
  for (let v = 0; v < from.part.count; v += 3) if (rides(from.part.getX(v))) keep.push(v, v + 1, v + 2);
  for (const [name, a] of Object.entries(from)) {
    const array = new Float32Array(keep.length * a.itemSize);
    keep.forEach((v, i) => { for (let c = 0; c < a.itemSize; c++) array[i * a.itemSize + c] = name === 'part' ? -1 : a.array[v * a.itemSize + c]; });
    out.setAttribute(name, new THREE.BufferAttribute(array, a.itemSize));
  }
  return out.translate(...parts[k].at.map((v) => -v));
}

function turner([rx, ry, rz], [px, py, pz]) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)), v = new THREE.Vector3();
  return ([x, y, z]) => { v.set(x - px, y - py, z - pz).applyMatrix4(m); return [v.x + px, v.y + py, v.z + pz]; };
}

/** The way each triangle of `p` faces, at each of its corners, into `out`. */
function facing(p, out) {
  for (let t = 0; t < p.length; t += 9) {
    const ax = p[t + 3] - p[t], ay = p[t + 4] - p[t + 1], az = p[t + 5] - p[t + 2], bx = p[t + 6] - p[t], by = p[t + 7] - p[t + 1], bz = p[t + 8] - p[t + 2];
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1;
    for (let v = t; v < t + 9; v += 3) { out[v] = x / l; out[v + 1] = y / l; out[v + 2] = z / l; }
  }
}

/**
 * How far each point of a triangle is from its worn edges, one number an edge: an edge is worn where two faces meet
 * standing out at more than about 25 degrees (its other face's paint does not matter). Far (9) from any other.
 */
function edges(p) {
  const n = p.length / 9, corner = createIds(3), side = createIds(2), ways = new Float64Array(3 * n), out = new Float32Array(p.length).fill(9);
  const names = new Int32Array(3), first = new Int32Array(3 * n), second = new Int32Array(3 * n), many = new Int32Array(3 * n);
  for (let t = 0; t < n; t++) {
    const o = 9 * t, ux = p[o + 3] - p[o], uy = p[o + 4] - p[o + 1], uz = p[o + 5] - p[o + 2], vx = p[o + 6] - p[o], vy = p[o + 7] - p[o + 1], vz = p[o + 8] - p[o + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
    ways[3 * t] = x / l; ways[3 * t + 1] = y / l; ways[3 * t + 2] = z / l;
    for (let c = 0; c < 3; c++) names[c] = corner(Math.round(p[o + 3 * c] * 500), Math.round(p[o + 3 * c + 1] * 500), Math.round(p[o + 3 * c + 2] * 500));
    for (let e = 0; e < 3; e++) {
      const a = names[(e + 1) % 3], b = names[(e + 2) % 3], id = a < b ? side(a, b) : side(b, a);
      if (many[id]++ === 0) first[id] = 3 * t + e; else second[id] = 3 * t + e;
    }
  }
  for (let id = 0; id < side.size(); id++) {
    if (many[id] !== 2) continue;
    const t = Math.floor(first[id] / 3), e = first[id] % 3, u = Math.floor(second[id] / 3), f = second[id] % 3;
    const ax = ways[3 * t], ay = ways[3 * t + 1], az = ways[3 * t + 2];
    if (ax * ways[3 * u] + ay * ways[3 * u + 1] + az * ways[3 * u + 2] > 0.9) continue;
    const i = 9 * u + 3 * f, j = 9 * t + 3 * ((e + 1) % 3);
    if ((p[i] - p[j]) * ax + (p[i + 1] - p[j + 1]) * ay + (p[i + 2] - p[j + 2]) * az > 1e-4) continue; // a corner that stands in, not out
    for (let k = 0; k < 2; k++) {
      const T = k ? u : t, E = k ? f : e, q = 9 * T + 3 * E, r = 9 * T + 3 * ((E + 1) % 3), s = 9 * T + 3 * ((E + 2) % 3);
      const ux = p[s] - p[r], uy = p[s + 1] - p[r + 1], uz = p[s + 2] - p[r + 2], vx = p[q] - p[r], vy = p[q + 1] - p[r + 1], vz = p[q + 2] - p[r + 2];
      const h = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / Math.hypot(ux, uy, uz);
      for (let v = 0; v < 3; v++) out[T * 9 + v * 3 + E] = v === E ? h : 0;
    }
  }
  return out;
}

/** The way each corner of `p` faces: the faces that meet at it within CREASE of its own, smoothed into one. */
function creased(p) {
  const n = p.length / 9, corner = createIds(3), least = Math.cos(CREASE), near = (1 + 1e-10) * 1e2; // (corners a hundredth apart are one)
  const ways = new Float64Array(3 * n), at = new Int32Array(3 * n), head = new Int32Array(3 * n).fill(-1), tail = new Int32Array(3 * n), next = new Int32Array(3 * n).fill(-1), out = new Float32Array(p.length);
  for (let t = 0; t < n; t++) {
    const o = 9 * t, ux = p[o + 6] - p[o + 3], uy = p[o + 7] - p[o + 4], uz = p[o + 8] - p[o + 5], vx = p[o] - p[o + 3], vy = p[o + 1] - p[o + 4], vz = p[o + 2] - p[o + 5];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    ways[3 * t] = x * l; ways[3 * t + 1] = y * l; ways[3 * t + 2] = z * l;
    for (let c = 0; c < 3; c++) {
      const i = 3 * t + c, id = (at[i] = corner(~~(p[3 * i] * near), ~~(p[3 * i + 1] * near), ~~(p[3 * i + 2] * near)));
      if (head[id] < 0) head[id] = i; else next[tail[id]] = i;
      tail[id] = i;
    }
  }
  for (let i = 0; i < 3 * n; i++) {
    const t = 3 * Math.floor(i / 3), nx = ways[t], ny = ways[t + 1], nz = ways[t + 2];
    let x = 0, y = 0, z = 0;
    for (let j = head[at[i]]; j >= 0; j = next[j]) {
      const u = 3 * Math.floor(j / 3), a = ways[u], b = ways[u + 1], c = ways[u + 2];
      if (nx * a + ny * b + nz * c > least) { x += a; y += b; z += c; }
    }
    const l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    out[3 * i] = x * l; out[3 * i + 1] = y * l; out[3 * i + 2] = z * l;
  }
  return out;
}

/** How open each point is to the sky round it (1 open, less in a corner), from the ship's own shape on a coarse grid. */
function* corners(p, normals) {
  let r = 0;
  for (let i = 0; i < p.length; i++) r = Math.max(r, Math.abs(p[i]));
  const N = 72, cell = (2.1 * r) / N, half = N / 2, grid = new Uint8Array(N * N * N), id = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= N || y >= N || z >= N ? -1 : (x * N + y) * N + z);
  const mark = (x, y, z) => { const k = id(Math.floor(x / cell + half), Math.floor(y / cell + half), Math.floor(z / cell + half)); if (k >= 0) grid[k] = 1; };
  for (let t = 0; t < p.length; t += 9) {
    if (t && t % (9 * LAID) === 0) yield;
    const u = Math.ceil(Math.hypot(p[t + 3] - p[t], p[t + 4] - p[t + 1], p[t + 5] - p[t + 2]) / cell / 0.8), v = Math.ceil(Math.hypot(p[t + 6] - p[t], p[t + 7] - p[t + 1], p[t + 8] - p[t + 2]) / cell / 0.8), m = Math.max(1, u, v);
    for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const a = i / m, b = j / m, c = 1 - a - b; mark(p[t] * c + p[t + 3] * a + p[t + 6] * b, p[t + 1] * c + p[t + 4] * a + p[t + 7] * b, p[t + 2] * c + p[t + 5] * a + p[t + 8] * b); }
  }
  const DIRS = Array.from({ length: 22 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 22, a = i * 2.39996, s = Math.sqrt(1 - y * y); return [Math.cos(a) * s, y, Math.sin(a) * s]; });
  // Corners that lie and face alike are shaded once: `known` of them so far, each one's shade in `seen`.
  const out = new Float32Array(p.length / 3), nameOf = createIds(6), seen = new Float64Array(p.length / 3), dirs = new Float64Array(DIRS.flat());
  let known = 0;
  for (let i = 0; i < p.length; i += 3) {
    if (i && i % SLICE === 0) yield;
    const nx = normals[i], ny = normals[i + 1], nz = normals[i + 2];
    const which = nameOf(Math.round(p[i] * 60), Math.round(p[i + 1] * 60), Math.round(p[i + 2] * 60), Math.round(nx * 3), Math.round(ny * 3), Math.round(nz * 3));
    if (which === known) {
      known++;
      let shut = 0, sum = 0;
      const x = p[i] + nx * cell * 1.6, y = p[i + 1] + ny * cell * 1.6, z = p[i + 2] + nz * cell * 1.6;
      for (let d = 0; d < dirs.length; d += 3) {
        const dx = dirs[d], dy = dirs[d + 1], dz = dirs[d + 2], k = dx * nx + dy * ny + dz * nz;
        if (k < 0.15) continue;
        sum += k;
        for (let s = 1; s <= 7; s++) {
          const f = cell * (1 + s * 1.15);
          if (grid[id(Math.floor((x + dx * f) / cell + half), Math.floor((y + dy * f) / cell + half), Math.floor((z + dz * f) / cell + half))]) { shut += k * (1 - (s - 1) / 9); break; }
        }
      }
      seen[which] = 1 - 0.75 * (shut / sum);
    }
    out[i / 3] = seen[which];
  }
  return out;
}
