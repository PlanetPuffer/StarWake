// The base's shapes: a soup of triangles, each with a colour and a kind of skin (plates, windows, rock: skin.js draws it by
// the metre, so a seam costs no triangle), lofted, swept, turned and boxed in a frame of its own.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { inOneGo } from '../../core/steps.js';

export const TAU = Math.PI * 2;
export const KIND = { plain: 0, plate: 1, windows: 2, rock: 3, green: 4, deck: 5, fine: 6, room: 7, earth: 8, dark: 9, light: 10 };
/** The brightest a colour may be: a lamp's. */
export const INK_MOST = 2.5;
const STEP = 12000; // corners inked in one step
const known = new Map();
/** A paint as [r, g, b, kind]; the same one is made once. */
export function paint(hex, kind = 'plain', by = 1) {
  const key = `${hex},${kind},${by}`;
  if (!known.has(key)) { const c = new THREE.Color(hex).multiplyScalar(by); known.set(key, [c.r, c.g, c.b, KIND[kind]]); }
  return known.get(key);
}

/** Whole cross sections of a hull, [x, y] in half widths and half heights, anticlockwise from the right. */
const mirror = (half) => [...half, ...[...half].reverse().filter(([x]) => x > 1e-6).map(([x, y]) => [-x, y])];
export const SECTION = {
  hull: mirror([[0.5, -1], [1, -0.42], [1, 0.42], [0.5, 1]]),
  belt: mirror([[0.62, -1], [1, -0.35], [0.94, 0.3], [0.62, 0.92], [0.3, 1]]),
  hall: mirror([[1, 0], [1.02, 0.42], [0.86, 0.76], [0.46, 1]]), // stands on the ground: a hull's upper half
  round: Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * TAU), Math.sin((i / 16) * TAU)]),
};

export function createSoup() {
  const pos = [], col = [], uvs = [], kinds = [];
  let here = (p) => p;
  const add = (v, c, u) => { pos.push(...v); col.push(c[0], c[1], c[2]); uvs.push(...u); kinds.push(c[3] ?? 0); };
  /** A triangle; with no `u` its skin is laid by the metre along its own level and slope. */
  function tri(a, b, c, p, u = null) {
    const [A, B, C] = [here(a), here(b), here(c)];
    if (!u) {
      const [x, y, z] = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], [q, r, t] = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      let n = [y * t - z * r, z * q - x * t, x * r - y * q];
      const l = Math.hypot(...n) || 1;
      n = n.map((v) => v / l);
      const flat = Math.hypot(n[0], n[2]);
      u = [A, B, C].map((v) => (Math.abs(n[1]) > 0.8 ? [v[0], v[2]] : [(v[0] * n[2] - v[2] * n[0]) / flat, v[1] / flat]));
    }
    add(A, p, u[0]); add(B, p, u[1]); add(C, p, u[2]);
  }
  const quad = (a, b, c, d, p, u = null) => { tri(a, b, c, p, u && [u[0], u[1], u[2]]); tri(a, c, d, p, u && [u[0], u[2], u[3]]); };
  const fan = (list, p) => { for (let i = 1; i < list.length - 1; i++) tri(list[0], list[i], list[i + 1], p); };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  /** The skin between `rows` of points; `name(j, i)` the paint of the band after point j on step i (null: open). */
  function skin(rows, name) {
    const wide = rows.reduce((best, r) => { let at = 0; const list = r.map((p, j) => (at += j ? dist(p, r[j - 1]) : 0)); return !best || list.at(-1) > best.at(-1) ? list : best; }, null);
    let long = 0;
    for (let i = 0; i < rows.length - 1; i++) {
      const mid = Math.floor(rows[i].length / 2), next = long + Math.max(dist(rows[i][mid], rows[i + 1][mid]), dist(rows[i][0], rows[i + 1][0]));
      for (let j = 0; j < rows[i].length - 1; j++) {
        const p = name(j, i);
        if (p) quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j], p, [[long, wide[j]], [long, wide[j + 1]], [next, wide[j + 1]], [next, wide[j]]]);
      }
      long = next;
    }
  }
  const namer = (paints) => (typeof paints === 'function' ? paints : Array.isArray(paints[0]) || paints[0] === null ? (j) => paints[j] : () => paints);
  /** `profile` ([out, up]) carried along `at(t)` ({ x, y, z, nx, nz, wide, tall }); `ends`: a paint for its flat ends. */
  function sweep(at, profile, paints, { steps = 16, ends = null } = {}) {
    const rows = Array.from({ length: steps + 1 }, (_, i) => { const { x, y, z, nx, nz, wide = 1, tall = 1 } = at(i / steps); return profile.map(([u, v]) => [x + nx * u * wide, y + v * tall, z + nz * u * wide]); });
    skin(rows, namer(paints));
    if (ends) for (const r of [rows[0], rows[steps]]) cap(r, ends);
  }
  const cap = (r, p) => { const list = THREE.ShapeUtils.triangulateShape(r.map((v) => { const d = [r.at(-1)[0] - r[0][0], r.at(-1)[2] - r[0][2]], l = Math.hypot(...d) || 1; return new THREE.Vector2(((v[0] - r[0][0]) * d[0] + (v[2] - r[0][2]) * d[1]) / l, v[1]); }), []); for (const [a, b, c] of list) tri(r[a], r[b], r[c], p); };
  /** `profile` ([radius, up]) turned about the upright through (x, y, z). */
  function lathe([x, y, z], profile, paints, { seg = 24, turn = 0, sx = 1, sz = 1 } = {}) {
    const name = namer(paints);
    const rows = Array.from({ length: seg + 1 }, (_, i) => { const a = turn + (i / seg) * TAU; return profile.map(([r, v]) => [x + Math.cos(a) * r * sx, y + v, z + Math.sin(a) * r * sz]); });
    skin(rows, name);
  }
  /** A hull along z through `keys` ([z, half width, half height, x, y]) round `section`; `name(z, j)` its paint. Returns `at(z, station, off)`, a point on it. */
  function hull(keys, name, { section = SECTION.hull, ends = [null, null], open = false } = {}) {
    const n = section.length, paintOf = typeof name === 'function' ? name : () => name;
    const row = ([z, w, h, x = 0, y = 0]) => Array.from({ length: n + (open ? 0 : 1) }, (_, j) => { const [a, b] = section[j % n]; return [x + a * w, y + b * h, z]; });
    const rows = keys.map(row);
    const girth = [0]; const big = rows.reduce((m, r) => (dist(r[0], r[2]) > dist(m[0], m[2]) ? r : m)); for (let j = 1; j < big.length; j++) girth.push(girth[j - 1] + dist(big[j], big[j - 1]));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < rows[i].length - 1; j++) {
      const p = paintOf((keys[i][0] + keys[i + 1][0]) / 2, j);
      if (p) quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j], p, [[girth[j], keys[i][0]], [girth[j + 1], keys[i][0]], [girth[j + 1], keys[i + 1][0]], [girth[j], keys[i + 1][0]]]);
    }
    if (ends[0]) fan(rows[0], ends[0]);
    if (ends[1]) fan(rows.at(-1), ends[1]);
    return (z, s, off = 0) => {
      let i = 0; while (i < keys.length - 2 && keys[i + 1][0] < z) i++;
      const t = Math.min(1, Math.max(0, (z - keys[i][0]) / (keys[i + 1][0] - keys[i][0]))), [, w, h, x = 0, y = 0] = keys[i].map((v, k) => v + ((keys[i + 1][k] ?? 0) - v) * t);
      const q = ((s % n) + n) % n, j = Math.floor(q), f = q - j, a = section[j], b = section[(j + 1) % n], px = (a[0] + (b[0] - a[0]) * f) * w, py = (a[1] + (b[1] - a[1]) * f) * h, l = Math.hypot(px, py) || 1;
      return [x + px * (1 + off / l), y + py * (1 + off / l), z];
    };
  }
  /** A plate lying on the hull `at` from z0 to z1 and station s0 to s1, `rise` proud of it. */
  function plate(at, [z0, z1], [s0, s1], p, rise = 0.6) {
    const ss = [s0]; for (let s = Math.floor(s0) + 1; s < s1; s++) ss.push(s); ss.push(s1);
    const lift = (z, off) => ss.map((s) => at(z, s, off)), top = [lift(z0, rise), lift((z0 + z1) / 2, rise), lift(z1, rise)];
    for (const [a, b] of [[0, 1], [1, 2]]) for (let j = 0; j < ss.length - 1; j++) quad(top[a][j], top[a][j + 1], top[b][j + 1], top[b][j], p);
    for (const [r, z] of [[top[0], z0], [top[2], z1]]) { const low = lift(z, -0.1); for (let j = 0; j < ss.length - 1; j++) quad(low[j], low[j + 1], r[j + 1], r[j], p); }
    for (const j of [0, ss.length - 1]) { const [a, b] = [at(z0, ss[j], -0.1), at(z1, ss[j], -0.1)]; quad(a, top[0][j], top[2][j], b, p); }
  }
  /** A box [w, h, l] standing with its foot's middle at `at`; `top` [w, l] shares at its head, `cut` its corners, `cap` its lid's paint. */
  function box([w, h, l], [x, y, z], p, { top = [1, 1], cut = 0, cap: lid = p, shift = [0, 0] } = {}) {
    const ring = (kw, kl, yy, dx, dz) => { const a = (w / 2) * kw, b = (l / 2) * kl, c = Math.min(cut, a * 0.9, b * 0.9), o = c ? [[a, -b + c], [a, b - c], [a - c, b], [-a + c, b], [-a, b - c], [-a, -b + c], [-a + c, -b], [a - c, -b]] : [[a, -b], [a, b], [-a, b], [-a, -b]]; return [...o, o[0]].map(([u, v]) => [x + dx + u, yy, z + dz + v]); };
    const lo = ring(1, 1, y, 0, 0), hi = ring(top[0], top[1], y + h, ...shift);
    for (let j = 0; j < lo.length - 1; j++) quad(lo[j], lo[j + 1], hi[j + 1], hi[j], p);
    fan(hi.slice(0, -1), lid);
  }
  /** A rod from `a` to `b`. */
  function rod(a, b, r, p, r1 = r, seg = 6) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(), v = new THREE.Vector3().crossVectors(d, u);
    const ring = (c, q) => Array.from({ length: seg + 1 }, (_, i) => { const t = (i / seg) * TAU, k = Math.cos(t) * q, m = Math.sin(t) * q; return [c[0] + u.x * k + v.x * m, c[1] + u.y * k + v.y * m, c[2] + u.z * k + v.z * m]; });
    const [lo, hi] = [ring(a, r), ring(b, r1)];
    for (let i = 0; i < seg; i++) quad(lo[i], lo[i + 1], hi[i + 1], hi[i], p);
  }
  /** `draw()` with its origin at `at`, turned by `yaw` about the upright (its +z then points to [sin, cos]) and `size` as large. */
  function stand([x, y, z], yaw, draw, size = 1) {
    const c = Math.cos(yaw) * size, n = Math.sin(yaw) * size;
    turned(([a, b, d]) => [x + a * c + d * n, y + b * size, z - a * n + d * c], draw);
  }
  /** `draw()` with every point taken through `map` first. */
  function turned(map, draw) { const out = here; here = (p) => out(map(p)); draw(); here = out; }
  /** What was drawn since `from` (a `mark()`) broken off: nothing left above `cut(x, z)`, its torn edge burnt. */
  const mark = () => kinds.length / 3;
  function wreck(from, cut) {
    const old = { pos: pos.splice(from * 9), col: col.splice(from * 9), uvs: uvs.splice(from * 6), kinds: kinds.splice(from * 3) };
    const keep = (v, wears) => {
      let far = 4.2, at = -1;
      for (let k = 0; k < 3; k++) { const d = dist(v[k].p, v[(k + 1) % 3].p); if (d > far) { far = d; at = k; } }
      if (at >= 0) { const [a, b, c] = [v[at], v[(at + 1) % 3], v[(at + 2) % 3]], half = (q, r) => q.map((e, i) => (e + r[i]) / 2), m = { p: half(a.p, b.p), u: half(a.u, b.u) }; keep([a, m, c], wears); keep([m, b, c], wears); return; }
      const [x, y, z] = [0, 1, 2].map((i) => (v[0].p[i] + v[1].p[i] + v[2].p[i]) / 3), left = cut(x, z) - y;
      if (left < 0) return;
      const burnt = Math.min(1, 0.2 + left / 9);
      for (const { p, u } of v) add(p, [...wears.slice(0, 3).map((q) => q * burnt), wears[3]], u);
    };
    for (let t = 0; t < old.kinds.length / 3; t++) { const c = t * 9; keep([0, 1, 2].map((k) => ({ p: old.pos.slice(c + k * 3, c + k * 3 + 3), u: old.uvs.slice(t * 6 + k * 2, t * 6 + k * 2 + 2) })), [...old.col.slice(c, c + 3), old.kinds[t * 3]]); }
  }
  /** The lights out in every window and room `dark(x, y, z)` says. */
  function dim(dark) {
    for (let t = 0; t < kinds.length; t += 3) {
      if (kinds[t] !== KIND.windows && kinds[t] !== KIND.room) continue;
      const p = t * 3, [x, y, z] = [0, 1, 2].map((i) => (pos[p + i] + pos[p + 3 + i] + pos[p + 6 + i]) / 3);
      if (!dark(x, y, z)) continue;
      const room = kinds[t] === KIND.room;
      for (let k = 0; k < 3; k++) { kinds[t + k] = room ? KIND.plain : KIND.dark; if (room) for (let i = 0; i < 3; i++) col[(t + k) * 3 + i] = 0.02; }
    }
  }
  /**
   * All of it as one geometry, faces that meet at more than `crease` meeting in an edge. `ink`: its colour as a share of
   * INK_MOST, and its kind with, in the fraction, how much sky it sees (`open(x, y, z, nx, ny, nz)`, 0 to 1; all of it, untold). In steps.
   */
  function* finishing(crease = 0.5, open = null) {
    const g = toCreasedNormals(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), crease);
    const n = kinds.length, normals = g.attributes.normal.array, packed = new Int8Array(n * 4), ink = new Uint16Array(n * 4);
    for (let i = 0, p = 0, q = 0; i < n; i++, p += 3, q += 4) {
      if (i % STEP === 0) yield;
      for (let k = 0; k < 3; k++) { packed[q + k] = Math.round(normals[p + k] * 127); ink[q + k] = Math.min(65535, (col[p + k] / INK_MOST) * 65535); }
      const sky = open && kinds[i] !== KIND.light ? open(pos[p], pos[p + 1], pos[p + 2], normals[p], normals[p + 1], normals[p + 2]) : 1;
      ink[q + 3] = ((kinds[i] + 0.98 * sky) / 16) * 65535;
    }
    g.setAttribute('normal', new THREE.BufferAttribute(packed, 4, true)); // the fourth is for the GPU's sake: it reads by fours
    g.setAttribute('ink', new THREE.BufferAttribute(ink, 4, true));
    g.setAttribute('metre', new THREE.Float32BufferAttribute(uvs, 2));
    return g;
  }
  /** The same in one go. */
  const finish = (crease, open) => inOneGo(finishing(crease, open));
  /** All of it as one geometry in its plain colours, for a material of three's own. */
  const coloured = (crease) => toCreasedNormals(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), crease).setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  /** Everything in `other` put down here too, as it stands. */
  function join(other) {
    const from = other.parts;
    for (const [to, list] of [[pos, from.pos], [col, from.col], [uvs, from.uvs], [kinds, from.kinds]]) for (let i = 0; i < list.length; i++) to.push(list[i]);
  }
  /** Four soups of it, by the quarter round the middle each triangle lies in. */
  function quarters() {
    const out = Array.from({ length: 4 }, createSoup);
    for (let t = 0; t < kinds.length; t += 3) {
      const p = t * 3, x = pos[p] + pos[p + 3] + pos[p + 6], z = pos[p + 2] + pos[p + 5] + pos[p + 8], { parts } = out[(x < 0 ? 1 : 0) + (z < 0 ? 2 : 0)];
      for (let k = 0; k < 9; k++) { parts.pos.push(pos[p + k]); parts.col.push(col[p + k]); }
      for (let k = 0; k < 3; k++) { parts.uvs.push(uvs[(t + k) * 2], uvs[(t + k) * 2 + 1]); parts.kinds.push(kinds[t + k]); }
    }
    return out;
  }
  return { tri, quad, fan, sweep, lathe, hull, plate, box, rod, stand, turned, at: (p) => here(p), mark, wreck, dim, finish, finishing, coloured, join, quarters, pos, parts: { pos, col, uvs, kinds } };
}
/** A frame that stands a thing drawn along z on its tail: z up, y toward the viewer's side. */
export const upright = ([x, y, z]) => [x, z, y];
