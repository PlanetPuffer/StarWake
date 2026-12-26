// Great shapes built of flat armoured faces, plated all over at one size whatever their outline: each face is laid with
// courses of plate in its own plane and every plate is cut to the face's edge. In the ship kit's units; forward -z, up +y.
import * as THREE from 'three';
import { hash, mix } from '../shapes.js';

export const sub = (a, b) => a.map((v, i) => v - b[i]);
export const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
export const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
export const mirror = ([x, y, z]) => [-x, y, z];

/** Triangles by paint, put into kit `k` a paint at a time: `face(points, paint)` a flat face wound to be seen from outside. */
export function faces() {
  const by = {};
  return {
    face(p, paint) { const t = (by[paint] ??= []); for (let i = 1; i < p.length - 1; i++) t.push(...p[0], ...p[i], ...p[i + 1]); },
    into(k) {
      for (const [paint, p] of Object.entries(by)) {
        const uv = []; for (let i = 0; i < p.length; i += 3) uv.push(p[i] + p[i + 1] * 0.7, p[i + 2] + p[i + 1] * 0.7);
        k.other(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)), paint);
      }
    },
  };
}

/** What is left of polygon `poly` ([x, y] points) on the inner side of each edge of convex `by` (both anticlockwise), `inset` in from it. */
function clip(poly, by, inset = 0) {
  let out = poly;
  for (let i = 0; i < by.length && out.length; i++) {
    const a = by[i], b = by[(i + 1) % by.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l < 1e-6) continue;
    const n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], side = (p) => (p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] - inset, was = out;
    out = [];
    was.forEach((p, j) => { const q = was[(j + 1) % was.length], s = side(p), t = side(q); if (s >= 0) out.push(p); if (s >= 0 !== t >= 0) out.push([mix(p[0], q[0], s / (s - t)), mix(p[1], q[1], s / (s - t))]); });
  }
  return out;
}
const area = (p) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;

/**
 * Lay flat convex face `corners` (3D, wound anticlockwise from outside) in `f` (`faces()`): a dark ground, and on it courses of
 * plate `size` [long, wide] running along `along`, broken joints, each a little off the one beside it. `edge`: how far in from the
 * face's edge they stop. `paint`: theirs. `dress`: how many wear a hatch, a vent or a second plate. `skip(p)`: none where it says.
 */
export function lay(f, corners, { along = [0, 0, 1], size = [5, 2.35], gap = 0.09, rise = 0.2, edge = 0.12, paint = 'body', ground = 'dark', salt = 0, dress = 0.34, other = 0.17, skip = null, plates = true } = {}) {
  const n = unit(corners.reduce((s, p, i) => add(s, cross(p, corners[(i + 1) % corners.length])), [0, 0, 0]));
  if (ground) f.face(corners, ground);
  if (!plates) return n;
  const way = add(along, n, -dot(along, n)), u = unit(Math.hypot(...way) > 0.15 ? way : add([1, 0, 0], n, -n[0])), v = cross(n, u), o = corners[0], flat = corners.map((p) => [dot(sub(p, o), u), dot(sub(p, o), v)]), to = ([x, y], h) => add(add(add(o, u, x), v, y), n, h);
  const xs = flat.map((p) => p[0]), ys = flat.map((p) => p[1]), [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const rows = Math.max(1, Math.round((y1 - y0) / size[1])), w = (y1 - y0) / rows;
  const plate = (q, low, high, name) => { q.forEach((a, i) => { const b = q[(i + 1) % q.length]; f.face([to(a, low), to(b, low), to(b, high), to(a, high)], name); }); f.face(q.map((p) => to(p, high)), name); };
  for (let j = 0; j < rows; j++) for (let x = x0 - size[0] * hash(j, salt), i = 0; x < x1; i++) {
    const l = size[0] * (0.7 + 0.6 * hash(i * 3 + j * 17, salt + 1)), a = [x + gap / 2, y0 + j * w + gap / 2], b = [x + l - gap / 2, y0 + (j + 1) * w - gap / 2], id = i * 7 + j * 31;
    x += l;
    const q = clip([a, [b[0], a[1]], b, [a[0], b[1]]], flat, edge);
    if (q.length < 3 || area(q) < 0.12) continue;
    const mid = q.reduce((s, p) => [s[0] + p[0] / q.length, s[1] + p[1] / q.length], [0, 0]);
    if (skip?.(to(mid, 0), q.map((p) => to(p, 0)))) continue;
    const h = rise * (0.72 + 0.56 * hash(id, salt + 2)), own = hash(id, salt + 3) < other && paint === 'body' ? 'patch' : paint;
    plate(q, 0, h, own);
    if (hash(id, salt + 4) > dress || area(q) < size[0] * size[1] * 0.45) continue;
    const pick = Math.floor(hash(id, salt + 5) * 4), box = (s0, s1, t0, t1, up, name) => { const r = clip([[mix(a[0], b[0], s0), mix(a[1], b[1], t0)], [mix(a[0], b[0], s1), mix(a[1], b[1], t0)], [mix(a[0], b[0], s1), mix(a[1], b[1], t1)], [mix(a[0], b[0], s0), mix(a[1], b[1], t1)]], flat, edge + 0.15); if (r.length > 2 && area(r) > 0.03) plate(r, h, h + up, name); };
    if (pick === 0) box(0.12, 0.66, 0.18, 0.82, 0.12, own);
    if (pick === 1) { box(0.5, 0.86, 0.16, 0.56, 0.1, own === 'body' ? 'patch' : 'body'); box(0.12, 0.4, 0.62, 0.72, 0.05, 'dark'); }
    if (pick === 2) for (let c = 0; c < 4; c++) box(0.22 + c * 0.12, 0.28 + c * 0.12, 0.24, 0.76, 0.06, 'dark');
    if (pick === 3) { box(0.7, 0.78, 0.1, 0.9, 0.08, 'patch'); box(0.1, 0.24, 0.3, 0.44, 0.16, 'dark'); }
  }
  return n;
}

/**
 * A body through `rows` of points (each a closed ring of as many, all wound the same way round), every quad between two rings a
 * face laid with plate. `on(i, j)`: `lay`'s options for the face between rings i and i + 1, points j and j + 1; null leaves it
 * open, false a bare dark one; `flip`: it looks inward, the inside of a shell. `ends`: the same for its two ends. `both`: and its mirror over the keel.
 */
export function body(k, rows, { on = () => ({}), ends = [{}, {}], both = false, salt = 0, ...own } = {}) {
  const all = both ? [rows, rows.map((r) => r.map(mirror))] : [rows];
  for (const [side, R] of all.entries()) {
    const f = faces(), m = R[0].length, mid = R.map((r) => r.reduce((s, p) => add(s, p, 1 / m), [0, 0, 0]));
    const put = (q, out, o, id) => {
      if (o === null) return;
      const c = q.filter((p, i) => Math.hypot(...sub(p, q[(i + 1) % q.length])) > 1e-4);
      if (c.length < 3) return;
      const n = c.reduce((s, p, i) => add(s, cross(p, c[(i + 1) % c.length])), [0, 0, 0]);
      const seen = dot(n, out) < 0 !== Boolean(o.flip) ? [...c].reverse() : c, how = o === false ? { plates: false } : { ...own, salt: salt + id, ...o }, m = unit(cross(sub(seen[1], seen[0]), sub(seen[2], seen[0])));
      if (seen.length === 4 && how.plates !== false && Math.abs(dot(sub(seen[3], seen[0]), m)) > 0.25) { lay(f, seen.slice(0, 3), how); lay(f, [seen[0], seen[2], seen[3]], how); } // one so far from flat is folded across
      else lay(f, seen, how);
    };
    for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < m; j++) {
      const q = [R[i][j], R[i][(j + 1) % m], R[i + 1][(j + 1) % m], R[i + 1][j]], c = q.reduce((s, p) => add(s, p, 0.25), [0, 0, 0]);
      put(q, sub(c, lerp(mid[i], mid[i + 1], 0.5)), on(i, j), i * 13 + j * 5);
    }
    if (ends[0] !== null) put(R[0], sub(mid[0], mid[1]), ends[0], 401);
    if (ends[1] !== null) put(R.at(-1), sub(mid.at(-1), mid.at(-2)), ends[1], 402);
    f.into(k);
  }
}

/** A bar from `a` to `b`, `w` across and `h` high at `a` (`w1`, `h1` at `b`), its top toward `up`. */
export function beam(k, a, b, up, w, h, paint, { w1 = w, h1 = h, both = false } = {}) {
  const d = unit(sub(b, a)), x = unit(cross(up, d)), y = cross(d, x), ring = (c, p, q) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => add(add(c, x, (s * p) / 2), y, (t * q) / 2)), R = [ring(a, w, h), ring(b, w1, h1)];
  for (const m of both ? [(p) => p, mirror] : [(p) => p]) {
    const f = faces(), put = (q) => { const c = lerp(a, b, 0.5), n = cross(sub(q[1], q[0]), sub(q[2], q[0])), out = sub(q.reduce((s, p) => add(s, p, 0.25), [0, 0, 0]), c), way = dot(n, out) > 0 === (m === mirror) ? [...q].reverse() : q; f.face(way.map(m), paint); };
    for (let j = 0; j < 4; j++) put([R[0][j], R[0][(j + 1) % 4], R[1][(j + 1) % 4], R[1][j]]);
    put(R[0]); put(R[1]);
    f.into(k);
  }
}
/** Lit ports in a line from `a` to `b` on a face looking `out`: runs of them, dark between, on both flanks. */
export function ports(k, a, b, out, { every = 0.42, on = 0.5, run = 6, salt = 0, tall = 0.24, wide = 0.22, off = 0.27, both = true } = {}) {
  const d = unit(sub(b, a)), l = Math.hypot(...sub(b, a)), n = unit(out), v = unit(cross(n, d)), f = faces();
  for (const m of both ? [1, -1] : [1]) for (let i = 0; i * every < l; i++) {
    if (hash(Math.floor(i / run), salt + m) > on || hash(i, salt + m * 0.3) > 0.82) continue;
    const c = add(add(a, d, i * every), n, off), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => add(add(c, d, (s * wide) / 2), v, (t * tall) / 2));
    f.face(m > 0 ? q : q.map(mirror).reverse(), 'vein');
  }
  f.into(k);
}
/** A solid panel whose outer face is the flat quad `q` (wound anticlockwise from outside), `thick`: plated outside (`outer`), ribbed within. */
export function panel(k, q, thick, { salt = 0, ribs = 4, ...outer } = {}) {
  const n = unit(cross(sub(q[1], q[0]), sub(q[3], q[0]))), low = q.map((p) => add(p, n, -thick)), f = faces();
  lay(f, q, { salt, ...outer });
  f.face([...low].reverse(), 'dark');
  q.forEach((p, i) => { const j = (i + 1) % 4; f.face([low[i], low[j], q[j], p], 'patch'); });
  f.into(k);
  for (let i = 0; i < ribs; i++) { const t = (i + 0.5) / ribs; beam(k, add(lerp(low[0], low[1], t), n, -0.12), add(lerp(low[3], low[2], t), n, -0.12), n, 0.4, 0.3, 'patch'); }
}
/**
 * A bow in lapped courses of plate, each standing proud of the one ahead: `line` ([z, half width, up, down, rake, y], z rising)
 * round half section `S`, cut into courses at `cuts`, `blue` the course with the one painted band across it. Its foremost face plain.
 */
export function bow(k, line, S, cuts, { blue = 1, lift = 0.32, salt = 90, tip = 'patch', skip = () => false } = {}) {
  const at = (z) => { let i = 0; while (i < line.length - 2 && z > line[i + 1][0]) i++; const [a, b] = [line[i], line[i + 1]], t = (z - a[0]) / (b[0] - a[0]); return a.map((v, c) => mix(v, b[c], t)); };
  const ring = (z, d) => { const [, w, t, b, r = 0, y0 = 0] = at(z); return S.map(([x, y]) => { const Y = y * (y > 0 ? t : b) + Math.sign(y) * d * Math.min(1, Math.abs(y) * 2); return [Math.max(0, x * (w + d)), y0 + Y, z + r * Y]; }); };
  for (let i = 0; i < cuts.length - 1; i++) {
    const z0 = cuts[i] - (i ? 0.9 : 0), z1 = cuts[i + 1], d = i * lift, mids = line.map((q) => q[0]).filter((z) => z > z0 + 2 && z < z1 - 1), band = i === blue ? [z0 + 0.7, z0 + 2.5] : [], zs = [z0, ...band, ...mids.filter((z) => !band.length || z > band[1] + 0.5), z1];
    body(k, zs.map((z) => ring(z, d)), { both: true, salt: salt + i * 9, ends: [i ? false : { paint: tip, dress: 0, size: [2.4, 1.6] }, false], on: (a, j) => (skip(j) ? null : band.length && a === 1 ? { paint: 'accent', dress: 0 } : band.length && a === 0 ? { dress: 0, paint: 'patch' } : {}) });
  }
  return { at: (z, j, t = 0.5, d = 0.3) => { const r = ring(z, d); return lerp(r[j], r[j + 1], t); } };
}
