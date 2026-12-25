// The solid pieces the ground defences are built of (ground.js), drawn into the kit (kit.js) with as few triangles as
// they can be: a convex solid through rings of points, raised armour on any of its faces, a pipe, and the things that say
// how big it is (a door, rungs, a hatch, a lamp). +y is up from the ground, -z ahead.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((c) => c / l); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
export const mean = (list) => [0, 1, 2].map((i) => list.reduce((s, p) => s + p[i], 0) / list.length);

const GRAIN = 3; // how big the panels drawn on its armour are

/** Faces (each three or four points, wound to face out) in one paint. */
export function faces(k, list, paint) {
  if (!list.length) return;
  const g = new THREE.BufferGeometry(), flat = [];
  for (const q of list) {
    const n = cross(sub(q[1], q[0]), sub(q[2], q[0])), up = Math.abs(n[1]) > 0.8 * Math.hypot(...n), l = Math.hypot(n[0], n[2]) || 1, uv = ([x, y, z]) => (up ? [x * GRAIN, z * GRAIN] : [((x * n[2] - z * n[0]) / l) * GRAIN, y * GRAIN]).map((v, i) => v + 0.37 * i);
    for (const i of q.length > 3 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) flat.push(...uv(q[i]));
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap(([a, b, c, d]) => (d ? [...a, ...b, ...c, ...a, ...c, ...d] : [...a, ...b, ...c])), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(flat, 2));
  k.other(g, paint);
}

/**
 * A convex solid through `rings` of points (as many in each). `paint(band, side)` names a side's colour, `ends` its two
 * flat ends' (null: open, for what is never seen), `bore` the bands that are a hole's wall and face into it (an end next
 * to one is its floor). `face(band, side)` gives a side back, wound to face out. `turned`: not convex but turned on a
 * lathe, its rings (going round as ngon's do) a profile from its foot up, over its lips and back down into any bore,
 * which is faced from inside it.
 */
export function solid(k, rings, { paint = 'body', ends = [null, 'body'], bore = [], turned = false } = {}) {
  const n = rings[0].length, all = mean(rings.flat()), by = {}, kept = [], name = typeof paint === 'function' ? paint : () => paint;
  // Turned to face out from `mid`; turned over, a side still runs the same way from ring to ring.
  const out = (q, mid = all) => { const m = mean(q), c = q.length > 3 ? cross(sub(q[2], q[0]), sub(q[3], q[1])) : cross(sub(q[1], q[0]), sub(q[2], q[0])), v = sub(m, mid), d = c[0] * v[0] + c[1] * v[1] + c[2] * v[2]; return d >= 0 ? q : q.length > 3 ? [q[1], q[0], q[3], q[2]] : [q[0], q[2], q[1]]; };
  const add = (q, p) => { if (p) (by[p] ??= []).push(q); };
  const midOf = (i) => mean([...rings[i], ...rings[i + 1]]);
  for (let i = 0; i < rings.length - 1; i++) {
    kept.push([]);
    const mid = midOf(i), level = Math.hypot(...sub(mean(rings[i]), mean(rings[i + 1]))) < 1e-6; // two rings in one plane: a flat lip
    for (let j = 0; j < n; j++) { const q = [rings[i][j], rings[i][(j + 1) % n], rings[i + 1][(j + 1) % n], rings[i + 1][j]]; kept[i].push(turned ? [q[0], q[3], q[2], q[1]] : bore.includes(i) ? out(q, mid).toReversed() : out(q, level ? all : mid)); add(kept[i][j], name(i, j)); }
  }
  [rings[0], rings.at(-1)].forEach((r, e) => {
    const band = e * (rings.length - 2), floor = bore.includes(band);
    if (ends[e]) for (let j = 1; j < n - 1; j += 2) { const q = j + 2 < n ? [r[0], r[j], r[j + 1], r[j + 2]] : [r[0], r[j], r[j + 1]]; add(turned ? (e ? q.toReversed() : q) : floor ? out(q, midOf(band)).toReversed() : out(q), ends[e]); }
  });
  for (const [p, list] of Object.entries(by)) faces(k, list, p);
  return { face: (i, j) => kept[i][j], rings };
}

/** An outline of `n` corners `r` round, a flat to the front; `sx`, `sz` stretch it. */
export const ngon = (n, r, sx = 1, sz = 1) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * TAU; return [Math.sin(a) * r * sx, -Math.cos(a) * r * sz]; });
/** A rectangle's outline, `w` by `d`, its corners cut by `c`. */
export const rect = (w, d, c = 0, x = 0, z = 0) => (c ? [[-w / 2 + c, -d / 2], [w / 2 - c, -d / 2], [w / 2, -d / 2 + c], [w / 2, d / 2 - c], [w / 2 - c, d / 2], [-w / 2 + c, d / 2], [-w / 2, d / 2 - c], [-w / 2, -d / 2 + c]] : [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]]).map(([a, b]) => [a + x, b + z]);
/** A solid standing up: `rows` of [y, outline]. */
export const stack = (k, rows, o) => solid(k, rows.map(([y, line]) => line.map(([x, z]) => [x, y, z])), o);
/** A solid lying along z: `rows` of [z, outline in x and y]. */
export const loft = (k, rows, o) => solid(k, rows.map(([z, line]) => line.map(([x, y]) => [x, y, z])), { ends: ['body', 'body'], ...o });

/** A block [w, h, l] standing on `at` (its foot's middle): its top `top` of its base each way, its upper edge cut by `cut`. */
export function block(k, [w, h, l], [x, y, z], { paint = 'body', top = [1, 1], cut = 0, cap = paint, shift = [0, 0] } = {}) {
  const [a, b] = [w * top[0], l * top[1]], rows = [[y, rect(w, l, 0, x, z)]], [u, v] = [x + shift[0], z + shift[1]];
  if (cut) rows.push([y + h - cut, rect(a + (w - a) * (cut / h), b + (l - b) * (cut / h), 0, u, v)], [y + h, rect(a - cut * 1.6, b - cut * 1.6, 0, u, v)]);
  else rows.push([y + h, rect(a, b, 0, u, v)]);
  return stack(k, rows, { paint, ends: [null, cap] });
}

/** A plate raised `rise` on face `q`, from u0 to u1 along its first edge and v0 to v1 across, its edges sloped. */
export function plate(k, q, [u0, u1] = [0.06, 0.94], [v0, v1] = [0.08, 0.92], { rise = 0.05, paint = 'body', slope = rise } = {}) {
  const n = unit(cross(sub(q[1], q[0]), sub(q[2], q[0]))), at = (u, v, off) => mix(mix(q[0], q[1], u), mix(q[3], q[2], u), v).map((c, i) => c + n[i] * off);
  const wide = Math.hypot(...sub(q[1], q[0])), tall = Math.hypot(...sub(q[3], q[0])) || 1, du = Math.min((u1 - u0) * 0.3, slope / wide), dv = Math.min((v1 - v0) * 0.3, slope / tall);
  const low = [at(u0, v0, 0), at(u1, v0, 0), at(u1, v1, 0), at(u0, v1, 0)], up = [at(u0 + du, v0 + dv, rise), at(u1 - du, v0 + dv, rise), at(u1 - du, v1 - dv, rise), at(u0 + du, v1 - dv, rise)];
  faces(k, [up, ...[0, 1, 2, 3].map((i) => [low[i], low[(i + 1) % 4], up[(i + 1) % 4], up[i]])], paint);
  return up;
}

/** A pipe from `a` to `b`, `r` thick (`r1` at b), `n` sided; `ends` which of its two ends are closed. */
export function pipe(k, a, b, r, { r1 = r, n = 6, paint = 'dark', ends = [false, true], cap = paint } = {}) {
  const d = unit(sub(b, a)), u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u);
  const ring = (c, q) => Array.from({ length: n }, (_, i) => { const t = ((i + 0.5) / n) * TAU; return [0, 1, 2].map((c2) => c[c2] + q * (Math.cos(t) * u[c2] + Math.sin(t) * v[c2])); });
  return solid(k, [ring(a, r), ring(b, r1)], { paint, ends: [ends[0] && cap, ends[1] && cap] });
}
/** A pipe through several points, of `r` all along. */
export const run = (k, pts, r, o = {}) => { for (let i = 0; i < pts.length - 1; i++) pipe(k, pts[i], pts[i + 1], r, { n: 5, ends: [false, false], ...o }); };

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** A four-sided beam through `pts`, [wide, deep] at each of them (or between, eased); `wide` lies across `side`. */
export function beam(k, pts, sizes, { paint = 'body', side = [0, 0, 1], ends = ['dark', 'dark'] } = {}) {
  return solid(k, pts.map((p, i) => {
    const d = unit(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), t = (i / (pts.length - 1)) * (sizes.length - 1), a = sizes[Math.floor(t)], b = sizes[Math.min(sizes.length - 1, Math.floor(t) + 1)];
    const [w, h] = mix(a, b, t - Math.floor(t)), u = unit(sub(side, d.map((v) => v * dot(side, d)))), v = cross(d, u);
    return [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([c, s]) => p.map((x, m) => x + (u[m] * c * w + v[m] * s * h) / 2));
  }), { paint, ends });
}

/** `draw()` stood at `at`, turned `yaw`, then `pitch`, then `roll`. */
export function stand(k, at, [pitch = 0, yaw = 0, roll = 0], draw) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')).setPosition(...at), v = new THREE.Vector3();
  k.turned((p) => v.set(...p).applyMatrix4(m).toArray(), draw);
}
/** `draw(i, angle)` `n` times round the upright axis, each facing out along its own -z. */
export const round = (k, n, draw, off = 0) => { for (let i = 0; i < n; i++) { const a = ((i + off) / n) * TAU; stand(k, [0, 0, 0], [0, -a, 0], () => draw(i, a)); } };

/** A slab through x0 to x1 of a side view, `line` of [z, y]. */
export const slab = (k, line, x0, x1, o = {}) => solid(k, [x0, x1].map((x) => line.map(([z, y]) => [x, y, z])), { ends: ['body', 'body'], ...o });
/** A ring lying flat: `r0` round outside and `r1` inside, from y0 to y1. */
export const hoop = (k, n, r0, r1, y0, y1, paint = 'metal') => stack(k, [[y0, ngon(n, r1)], [y0, ngon(n, r0)], [y1, ngon(n, r0)], [y1, ngon(n, r1)], [y0, ngon(n, r1)]], { paint, ends: [null, null], bore: [3] });
/** The outline of a round end for a loft, `r` about (x, y), `n` cornered. */
export const oct = (x, y, r, n = 6) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * TAU; return [x + Math.sin(a) * r, y - Math.cos(a) * r]; });

/** Rungs up from `a`, `n` of them `step` apart, `w` wide, standing off a wall that faces `yaw`. */
export function rungs(k, [x, y, z], n, step, w, yaw = 0, lean = 0) {
  const bar = (x0, x1, y0, y1, d) => [[x1, y0, d], [x0, y0, d], [x0, y1, d], [x1, y1, d]];
  k.detail(() => stand(k, [x, y, z], [lean, yaw, 0], () => faces(k, [...Array.from({ length: n }, (_, i) => bar(-w / 2, w / 2, i * step, (i + 0.32) * step, 0)), ...[-1, 1].map((s) => bar(s * w * 0.55 - step * 0.09, s * w * 0.55 + step * 0.09, -step * 0.5, (n - 0.4) * step, -0.01))], 'metal')));
}
/** A crew door in a wall that faces `yaw`: a dark frame, the door in it, and a small lamp over it if `lit`. `h` tall. */
export function door(k, [x, y, z], h, yaw = 0, { lit = false, lean = 0 } = {}) {
  stand(k, [x, y, z], [lean, yaw, 0], () => {
    block(k, [h * 0.66, h * 1.12, h * 0.1], [0, 0, 0], { paint: 'dark' });
    block(k, [h * 0.46, h * 0.94, h * 0.13], [0, 0, 0], { paint: 'patch' });
    if (lit) block(k, [h * 0.22, h * 0.1, h * 0.16], [0, h * 0.98, -h * 0.03], { paint: 'lamp' });
  });
}
/** A round hatch, `r` across its half, lying at `at`. */
export const hatch = (k, [x, y, z], r) => { stack(k, [[y, ngon(8, r)], [y + r * 0.34, ngon(8, r)], [y + r * 0.44, ngon(8, r * 0.7)]].map(([h, l]) => [h, l.map(([a, b]) => [a + x, b + z])]), { paint: (b) => (b ? 'dark' : 'metal'), ends: [null, 'dark'] }); };
/** A lit slit [w, h, l] at `at`. */
export const lamp = (k, size, at, paint = 'lamp') => block(k, size, at, { paint });
/** A poured footing under something, `n` sided, `r` round: it goes down past the ground, for a slope. */
export const footing = (k, n, r, h, { sx = 1, sz = 1, deep = 0.9 } = {}) => stack(k, [[-deep, ngon(n, r * 1.06, sx, sz)], [h - 0.07, ngon(n, r * 1.03, sx, sz)], [h, ngon(n, r * 0.98, sx, sz)]], { paint: 'flesh', ends: [null, 'flesh'] });
/** A buried cable's way out: a hump of pipe from the footing to a small box let into the ground. */
export function cable(k, a, r0, r1, { r = 0.07, h = 0.16 } = {}) {
  stand(k, [0, 0, 0], [0, -a, 0], () => { run(k, [[0, h, -r0], [0, h * 0.7, -(r0 + r1) / 2], [0, -0.05, -r1]], r); block(k, [r * 4.4, h * 1.2, r * 4.4], [0, -0.1, -r1], { paint: 'dark', top: [0.8, 0.8] }); });
}

// ---------- what moves ----------

/** `t` held from 0 to 1, eased at both ends. */
export const eased = (t) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };
export const ONE = [1, 1, 1];
/** `draw()` in a frame of its own: `size` times as big, its middle put at `to`. */
export const into = (k, [x, y, z], [sx, sy, sz], draw) => k.turned((p) => [x + p[0] * sx, y + p[1] * sy, z + p[2] * sz], draw);
/** What `draw` puts down, hinged at its own middle: a part that moves far off too. */
export const part = (k, pose, draw) => k.move([0, 0, 0], pose, draw, { far: true });
/** The one gun mount of a defence in its state `s`, and a house that turns with it. */
export const gun = (s) => s.turrets[0];
export const yawing = (s) => ({ turn: [0, gun(s).yaw, 0] });
/** Guns that lift as they are aimed (at `rest` where the game gives them no pitch of their own), sliding `back` as they fire. */
export const lifting = (back, rest = null) => (s) => ({ turn: [rest ?? gun(s).pitch, 0, 0], slide: [0, 0, back * gun(s).kick] });
