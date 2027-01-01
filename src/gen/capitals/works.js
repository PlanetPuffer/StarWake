// What a navy's capital ship is drawn with besides the ship kit (../shipkit/kit.js): faces put down one by one, straps bent
// along a curve, hung armour, frames, trenches, masts, bays, and its main batteries. In the kit's units; forward -z, up +y.
import * as THREE from 'three';
import { heavy } from '../shipkit/guns.js';
import { hash } from '../warships/fittings.js';

export const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const SIDES = [1, -1];

const sub = (a, b) => a.map((v, i) => v - b[i]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Triangles by paint, put into kit `k` a paint at a time. */
export function soup() {
  const by = {};
  const quad = (a, b, c, d, paint, uv = [[0, 0], [1, 0], [1, 1], [0, 1]]) => {
    const t = (by[paint] ??= { p: [], uv: [] });
    t.p.push(...a, ...b, ...c, ...a, ...c, ...d);
    t.uv.push(...uv[0], ...uv[1], ...uv[2], ...uv[0], ...uv[2], ...uv[3]);
  };
  return {
    quad,
    /** The quad a b c d, turned so that it faces `way`. */
    facing: (way, a, b, c, d, paint) => {
      const n = cross(sub(b, a), sub(c, a)), l = (p, q) => Math.hypot(...sub(p, q)), w = l(a, b), h = l(b, c);
      if (dot(n, way) >= 0) quad(a, b, c, d, paint, [[0, 0], [w, 0], [w, h], [0, h]]); else quad(a, d, c, b, paint, [[0, 0], [0, h], [w, h], [w, 0]]);
    },
    into: (k) => { for (const [paint, { p, uv }] of Object.entries(by)) k.other(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)), paint); },
  };
}

/** A skin through closed `rows` of points, each faced out from its own row's middle, its ends shut. `paint(i, j)` (null: a hole). */
export function loft(k, rows, { paint = () => 'body', ends = [true, true] } = {}) {
  const s = soup(), mid = rows.map((r) => [0, 1, 2].map((c) => r.reduce((t, p) => t + p[c], 0) / r.length));
  const m = rows[0].length;
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m; j++) {
    const name = paint(i, j), q = [rows[i][j], rows[i][(j + 1) % m], rows[i + 1][(j + 1) % m], rows[i + 1][j]];
    if (!name) continue;
    const c = [0, 1, 2].map((d) => (q[0][d] + q[1][d] + q[2][d] + q[3][d]) / 4 - (mid[i][d] + mid[i + 1][d]) / 2);
    s.facing(c, ...q, name);
  }
  for (const [on, i, o] of [[ends[0], 0, 1], [ends[1], rows.length - 1, rows.length - 2]]) if (on) for (let j = 0; j < m; j++) s.facing(sub(mid[i], mid[o]), mid[i], rows[i][j], rows[i][(j + 1) % m], mid[i], paint(Math.min(i, rows.length - 2), j) ?? 'body');
  s.into(k);
}

const V = (p) => new THREE.Vector3(...p);
/**
 * A blade swept along any curve: `at(t)` gives `{ p, face, wide, thick }`: a point, the way its outer face looks, its width across
 * (along the curve's own side) and its thickness. `spot(t, c, off)`: a point on its outer (`off` >= 0) or inner face, `c` (-1 to 1) across it.
 */
export function strap(at, { section = [[-1, 0], [-0.82, 0.55], [-0.4, 0.95], [0.4, 0.95], [0.82, 0.55], [1, 0], [0.82, -0.55], [0.4, -0.95], [-0.4, -0.95], [-0.82, -0.55]] } = {}) {
  const frame = (t) => {
    const q = at(t), a = V(at(Math.max(0, t - 0.004)).p), way = V(at(Math.min(1, t + 0.004)).p).sub(a).normalize(), face = V(q.face), n = face.addScaledVector(way, -face.dot(way)).normalize(), side = new THREE.Vector3().crossVectors(way, n);
    return { ...q, n, side, way };
  };
  const high = (c) => { const x = Math.abs(c); return x < 0.4 ? 0.95 : x < 0.82 ? mix(0.95, 0.55, (x - 0.4) / 0.42) : mix(0.55, 0, (x - 0.82) / 0.18); };
  const put = ({ p, n, side }, a, b) => V(p).addScaledVector(side, a).addScaledVector(n, b).toArray();
  return {
    at, frame,
    spot: (t, c, off = 0) => { const f = frame(t); return put(f, (c * f.wide) / 2, Math.sign(off || 1) * (high(c) * f.thick) / 2 + off); },
    draw(k, { t0 = 0, t1 = 1, n = 16, paint = () => 'body', proud = 0, across = null, ends } = {}) {
      const sect = across ? [[across[0], high(across[0])], [across[1], high(across[1])], [across[1], -high(across[1])], [across[0], -high(across[0])]] : section;
      loft(k, Array.from({ length: n + 1 }, (_, i) => { const f = frame(mix(t0, t1, i / n)); return sect.map(([a, b]) => put(f, (a * f.wide) / 2 + Math.sign(a) * proud * 0.6, (b * f.thick) / 2 + Math.sign(b) * proud)); }), { paint, ends });
    },
  };
}

/** A smooth curve through `points`. */
export const curve = (points) => { const c = new THREE.CatmullRomCurve3(points.map(V), false, 'centripetal'); return (t) => c.getPointAt(clamp(t)).toArray(); };

/** `draw()` stood at `at`: its up along `up`, its forward (-z) `rest` radians round that from the bow, its unit `u` long. */
export function stand(k, at, up, rest, u, draw) {
  const Y = V(up).normalize(), Z = Math.abs(Y.z) > 0.999 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1); // (what faces astern has its own up for its aft)
  Z.addScaledVector(Y, -Z.dot(Y)).normalize().applyAxisAngle(Y, rest);
  const X = new THREE.Vector3().crossVectors(Y, Z);
  k.turned(([x, y, z]) => [0, 1, 2].map((c) => at[c] + u * (x * X.getComponent(c) + y * Y.getComponent(c) + z * Z.getComponent(c))), draw);
}
/** A plain brick, open underneath: ten triangles. */
export function brick(k, [w, h, l], [x, y, z], paint, both = false) {
  const p = Array.from(new THREE.BoxGeometry(w, h, l).toNonIndexed().attributes.position.array);
  p.splice(3 * 18, 18);
  for (const s of both ? SIDES : [1]) k.other(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(p, 3)).translate(s * x, y, z), paint);
}
/** A point of hull `h` on `side`; `twin`, of a hull drawn as a pair. */
export const spot = (h, side, z, s, off = 0, twin = false) => { if (!twin) return h.at(z, side * s, off); const q = h.at(z, s, off); return [side * q[0], q[1], q[2]]; };
/** Hatches, lockers, vents and housings scattered over `spot(a, b)` (a, b in [0, 1): a point of a deck), `n` of them, up `tall`. */
export function clutter(k, spot, n, salt, { tall = 0.3, big = 0.7, both = true, paints = ['body', 'patch', 'dark', 'metal', 'patch'] } = {}) {
  for (let i = 0; i < n; i++) {
    const w = 0.2 + big * hash(i, salt + 2) ** 2, h = 0.08 + tall * hash(i, salt + 3), p = spot(hash(i, salt), (i + hash(i, salt + 1)) / n);
    brick(k, [w, h, w * (0.5 + 1.8 * hash(i, salt + 4))], [p[0], p[1] + h * 0.4, p[2]], paints[i % paints.length], both);
  }
}
/** Pipes along `h` from z0 to z1 at `stations`, held down by collars. */
export function pipes(k, h, z0, z1, stations, { r = 0.13, off = 0.1, paint = 'metal', every = 2.4, n = 5, twin = false } = {}) {
  for (const s of stations) for (const side of SIDES) {
    for (let i = 0; i < n; i++) k.rod(spot(h, side, mix(z0, z1, i / n), s, off, twin), spot(h, side, mix(z0, z1, (i + 1) / n), s, off, twin), r, { seg: 5, paint });
    for (let z = z0 + 0.6; z < z1; z += every) { const p = spot(h, side, z, s, off, twin); k.rod([p[0], p[1], z - 0.16], [p[0], p[1], z + 0.16], r * 1.6, { seg: 6, paint: 'dark' }); }
  }
}
/**
 * A bay's walls and its mouth in the flank on `side`: the mouth at `x`, `[y, z]` its middle, `h` tall, `l` long, `deep`; a frame
 * in `frame` that stands proud of it, a hood over it, its sill. What is in it is drawn with every capital's (render/capitallife.js).
 */
export function bay(k, side, { x, y, z, h, l, deep }, { frame = 'patch' } = {}) {
  const q = soup(), X = (d) => side * (x - d), b = X(deep), [y0, y1, z0, z1] = [y - h / 2, y + h / 2, z - l / 2, z + l / 2], m = X(-0.02);
  q.facing([0, 1, 0], [m, y0, z0], [m, y0, z1], [b, y0, z1], [b, y0, z0], 'patch');
  q.facing([0, -1, 0], [m, y1, z0], [m, y1, z1], [b, y1, z1], [b, y1, z0], 'dark');
  q.facing([side, 0, 0], [b, y0, z0], [b, y0, z1], [b, y1, z1], [b, y1, z0], 'dark');
  for (const [e, w] of [[z0, 1], [z1, -1]]) for (const [f, g, paint] of [[y0, y0 + h * 0.34, 'patch'], [y0 + h * 0.34, y0 + h * 0.42, 'accent'], [y0 + h * 0.42, y1, 'metal']]) q.facing([0, 0, w], [m, f, e], [m, g, e], [b, g, e], [b, f, e], paint);
  q.into(k);
  const F = 0.62, out = 0.28, set = 0.05; // its frame's inner faces a little behind the walls', which end at it
  for (const e of [-1, 1]) k.box([out + 0.7, h + 2 * F, F], [X(0.35 - out / 2), y, z + e * (l / 2 + F / 2 + set)], { paint: frame, both: false, cut: 0.1 });
  k.box([out + 0.84, F, l + 2 * F], [X(0.3 - out / 2), y1 + F / 2 + set, z], { paint: frame, both: false, cut: 0.1 });
  k.box([out + 0.6, F * 0.8, l + 2 * F + 0.3], [X(0.3 - out / 2), y0 - F * 0.4 - set, z], { paint: 'patch', both: false, cut: 0.22 });
  brick(k, [0.1, 0.14, l - 0.2], [X(-out - 0.12), y1 + F * 0.5, z], 'accent'); // half a unit proud of the hood
  for (const e of [-1, 1]) brick(k, [0.12, 0.2, 0.2], [X(-out - 0.12), y0 - F * 0.3, z + e * (l / 2)], 'lamp');
}
/**
 * Hung armour: `n` great slabs along `h` from z0 to z1 over stations s0 to s1 of both flanks, each a little off the dark
 * frame it hangs on and no two dressed alike: a second plate bolted over it, a vent, a hatch, lugs along its upper edge.
 */
export function slabs(k, h, [z0, z1], n, [s0, s1], { rise = 0.34, gap = 0.34, salt = 0, paint = 'body', slant = 0, lap = 0, twin = false, dress = true, lugs = true, skip = null } = {}) {
  const long = (z1 - z0) / n, w = s1 - s0;
  for (let i = 0; i < n; i++) {
    const a = z0 + i * long + gap / 2, b = z0 + (i + 1) * long - gap / 2, r = rise * (0.9 + 0.3 * hash(i, salt)), pick = Math.floor(hash(i, salt + 5) * 5);
    if (skip?.(a, b)) continue;
    const own = typeof paint === 'function' ? paint(i) : paint === 'body' && hash(i, salt + 9) < 0.2 ? 'patch' : paint, s = (t) => s0 + w * t, z = (t) => a + (b - a) * t, over = (t0, t1, u0, u1, up, name) => k.plate(h, [z(t0), z(t1)], [s(u0), s(u1)], { both: true, slant, rise: r + lap + up, paint: name });
    k.plate(h, [a, b], [s0, s1], { both: true, slant, rise: r, lift: r + lap, paint: own });
    if (dress && pick === 0) over(0.1, 0.62, 0.14, 0.86, 0.13, own);
    if (dress && pick === 1) { over(0.52, 0.9, 0.12, 0.52, 0.12, own === 'body' ? 'patch' : 'body'); over(0.12, 0.44, 0.62, 0.7, 0.05, 'dark'); }
    if (dress && pick === 2) for (let j = 0; j < 4; j++) over(0.2 + j * 0.13, 0.27 + j * 0.13, 0.3, 0.72, 0.07, 'dark');
    if (dress && pick === 3) over(0.3, 0.94, 0.5, 0.9, 0.15, own);
    if (lugs) for (const side of SIDES) for (const [u, v] of [[0.05, 0.08], [0.95, 0.08]]) brick(k, [0.2, 0.2, 0.24], spot(h, side, z(u), s(v), r + lap * u + 0.04, twin), 'dark');
  }
}
/** Frames standing proud of `h` across stations s0 to s1 at each of `zs`: what the armour hangs from. */
export function frames(k, h, zs, [s0, s1], { wide = 0.4, rise = 0.5, paint = 'dark' } = {}) { for (const z of zs) k.plate(h, [z - wide / 2, z + wide / 2], [s0, s1], { rise, both: true, paint }); }
/** The works behind the armour, seen in a trench along station `s` of `h`: boxes, tanks and short pipes in soft tones, a warm light now and then. */
export function trench(k, h, [z0, z1], s, { every = 0.9, salt = 0, lights = 0.1, twin = false, big = 0.6, skip = null } = {}) {
  for (const side of SIDES) for (let z = z0, i = 0; z < z1 - every * 0.6; z += every, i++) {
    if (skip?.(z)) continue;
    const at = spot(h, side, z + every * 0.5, s, 0.1, twin), p = hash(i, salt + side);
    if (p < 0.72) brick(k, [0.3 + big * hash(i, salt + 1), 0.4 + big * hash(i, salt + 2), every * (0.4 + 0.5 * hash(i, salt + 3))], at, ['metal', 'patch', 'dark', 'patch'][Math.floor(hash(i, salt + 4) * 4)]);
    else if (p > 1 - lights) brick(k, [0.24, 0.16, every * 0.6], at, 'vein');
  }
}
/** A lattice mast: a raked spar on a back leg, crossed yards with whips, a lamp at its tip. */
export function lattice(k, [x, y, z], h, { rake = 0.12, yards = [[0.5, 0.1], [0.72, 0.08], [0.88, 0.05]], r = 0.14 } = {}) {
  const p = (t) => [x, y + h * t, z + h * rake * t];
  k.rod(p(0), p(1), r, { r1: r * 0.3, seg: 6, paint: 'metal' });
  k.rod([x, y, z + h * 0.22], p(0.62), r * 0.7, { r1: r * 0.4, seg: 5, paint: 'dark' });
  for (let i = 1; i < 4; i++) { const t = i * 0.15; k.rod(p(t), [x, y + h * t * 0.9, z + h * mix(0.22, rake * 0.62, t / 0.62)], r * 0.3, { seg: 4, paint: 'metal' }); }
  for (const [t, w] of yards) { const q = p(t); brick(k, [h * w * 2, r * 0.6, r * 0.8], q, 'metal'); for (const s of SIDES) k.rod([x + s * h * w, q[1], q[2]], [x + s * h * w, q[1] + h * 0.1, q[2]], r * 0.22, { seg: 4, paint: 'metal' }); }
  brick(k, [0.2, 0.2, 0.2], p(1.01), 'lamp');
}
/** A dish on a post, looking out along `yaw`, tipped up by `pitch`. */
export function dish(k, [x, y, z], r, { yaw = 0, pitch = 0.5 } = {}) {
  const c = Math.cos(yaw), n = Math.sin(yaw), at = ([a, b, d]) => { const [b1, d1] = [b * Math.cos(pitch) - d * Math.sin(pitch), b * Math.sin(pitch) + d * Math.cos(pitch)]; return [x + a * c + d1 * n, y + b1 + r * 0.8, z - a * n + d1 * c]; };
  k.rod([x, y, z], [x, y + r * 0.85, z], r * 0.16, { seg: 6, paint: 'metal' });
  k.rod(at([0, 0, 0]), at([0, 0, -r * 0.4]), r * 0.35, { r1: r, seg: 14, paint: 'body' });
  k.rod(at([0, 0, -r * 0.39]), at([0, 0, -r * 0.46]), r * 0.92, { seg: 14, paint: 'dark' });
  k.rod(at([0, 0, -r * 0.4]), at([0, 0, -r]), r * 0.06, { seg: 4, paint: 'metal' });
}
/** Bolt heads on `h`: `n` along station line from [z0, s0] to [z1, s1], `off` proud. */
export function bolts(k, h, [z0, s0], [z1, s1], n, off, { size = 0.34, paint = 'dark', twin = false } = {}) { for (const side of SIDES) for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; brick(k, [size, size, size], spot(h, side, mix(z0, z1, t), mix(s0, s1, t), off, twin), paint); } }
/** A gun no longer than a ship's boat, in its tub at `at`, its up along `up`, looking `yaw` round from the bow: what tells how big the hull under it is. */
export function tinyGun(k, at, up, yaw = 0, u = 0.42) {
  stand(k, at, up, yaw, u, () => {
    k.drum([0, 0], [[-0.5, 1.3, 1.3, 'patch'], [0.42, 1.3, 1.3, 'body'], [0.42, 1.08, 1.08, 'dark'], [0.1, 1.08, 1.08, 'dark'], [0.1, 0.02, 0.02, 'dark']], { stand: [0, 0], seg: 8, both: false });
    brick(k, [0.8, 0.7, 1.0], [0, 0.55, 0.1], 'patch');
    for (const x of [-0.2, 0.2]) k.rod([x, 0.62, -0.3], [x, 1.0, -2.1], 0.09, { seg: 4, paint: 'dark' });
  });
}
/** A handrail along the points of `way`, `h` high, a post every `every`. */
export function rail(k, way, { h = 0.42, every = 1.1, paint = 'metal' } = {}) {
  for (let i = 0; i < way.length - 1; i++) {
    const a = way[i], b = way[i + 1], l = Math.hypot(...a.map((v, c) => b[c] - v)), n = Math.max(1, Math.round(l / every)), p = (t, y) => a.map((v, c) => mix(v, b[c], t) + (c === 1 ? y : 0));
    k.rod(p(0, h), p(1, h), 0.035, { seg: 3, paint });
    for (let j = 0; j <= n; j++) k.rod(p(j / n, 0), p(j / n, h), 0.03, { seg: 3, paint });
  }
}

const quad = ([a, b, c, d]) => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
const STROKES = { 1: ['ru', 'rd'], 4: ['lu', 'm', 'ru', 'rd'], 7: ['t', 'ru', 'rd'], 2: ['t', 'ru', 'm', 'ld', 'b'], 3: ['t', 'ru', 'm', 'rd', 'b'] }; // each digit's bars: which side of it, which half
/** The ship's number `digits` in block figures on both flanks of `h`, read from outside, its middle at `z`, over stations s0 to s1 (s1 the lower), each figure `w` along the ship, `off` proud. */
export function number(k, h, digits, z, [s0, s1], w, off, { paint = 'mark', twin = false } = {}) {
  const t = w * 0.26, mid = (s0 + s1) / 2, bar = (t * (s1 - s0)) / (1.75 * w), all = digits.length * w * 1.35 - w * 0.35;
  for (const side of SIDES) digits.forEach((d, i) => {
    // read left to right, it runs aft on the ship's left flank and forward on its right
    const x0 = i * w * 1.35 - all / 2, put = (a, b, u, v) => { const [e, f] = [z - side * (x0 + a), z - side * (x0 + b)], q = [[Math.min(e, f), u], [Math.max(e, f), u], [Math.max(e, f), v], [Math.min(e, f), v]].map(([p, q]) => spot(h, side, p, q, off, twin)); k.other(quad(side > 0 ? q : [q[1], q[0], q[3], q[2]]), paint); };
    const make = { t: () => put(0, w, s0, s0 + bar), b: () => put(0, w, s1 - bar, s1), m: () => put(0, w, mid - bar / 2, mid + bar / 2), lu: () => put(0, t, s0, mid), ld: () => put(0, t, mid, s1), ru: () => put(w - t, w, s0, mid), rd: () => put(w - t, w, mid, s1) };
    for (const b of STROKES[d]) make[b]();
  });
}

/** `digits` in the same block figures on a flat plate: from its upper left corner `o`, along unit ways `u` (right) and `v` (up) as read, each `w` wide and `h` high. */
export function figures(k, digits, o, u, v, w, h, { paint = 'mark' } = {}) {
  const t = w * 0.26, p = (x, y) => o.map((c, i) => c + u[i] * x - v[i] * y);
  digits.forEach((d, i) => {
    const x = i * w * 1.35, put = (a, b, c, e) => k.other(quad([p(x + a, e), p(x + b, e), p(x + b, c), p(x + a, c)]), paint);
    const make = { t: [0, w, 0, t], b: [0, w, h - t, h], m: [0, w, (h - t) / 2, (h + t) / 2], lu: [0, t, 0, h / 2], ld: [0, t, h / 2, h], ru: [w - t, w, 0, h / 2], rd: [w - t, w, h / 2, h] };
    for (const b of STROKES[d]) put(...make[b]);
  });
}

const XS = [-0.56, 0, 0.56], TALL = 0.4, LONG = 3.5;
/**
 * A main battery of unit `u` as its plan stands it: its barrels' middles `aside` either way, the hinge they lift about
 * `rise` over its foot, `long` from there to their muzzles, its barbette `ring` wide, its house `house`, its roof `top` over it.
 */
export const batteryFit = (u) => ({ aside: XS[2] * u, rise: TALL * u, long: LONG * u, ring: 1.66 * u, house: 1.52 * u, top: 1.2 * u });
/** Kit `k` with its guns' orange kept to the strips on their roofs: their muzzles and sleeves in steel. */
const sober = (k) => ({ ...k, box: (size, at, o = {}) => k.box(size, at, o.paint === 'accent' && at[2] < -0.9 ? { ...o, paint: at[2] < -1.6 ? 'dark' : 'patch' } : o) });
/**
 * A main battery about its foot, its unit 1: the turret family's heavy gun on a barbette `foot` deep, its roof slotted for
 * its barrels to rise through (render/capitalguns.js builds it, and the hull's shader turns and lifts it).
 */
export function mainBattery(k, side, foot) {
  let depth = 0;
  const own = { ...sober(k), move(hinge, pose, draw, o) {
    const house = depth++ === 0;
    k.move(hinge, pose, (on) => { draw(on); if (house) slots(); else for (const x of XS) k.box([0.28, 0.28, 1.35], [x, TALL, -0.5], { paint: 'dark', both: false, cut: 0 }); }, o); // (each barrel's breech, on its trunnion: what shows under it when it is raised)
    depth--;
  } };
  const slots = () => {
    const roof = [[-1.03, 0.655], [-0.5, 0.955], [0.06, 0.965]];
    for (const x of XS) {
      for (let i = 0; i < 2; i++) { const [[z0, y0], [z1, y1]] = [roof[i], roof[i + 1]]; k.other(quad([[x - 0.2, y0, z0], [x - 0.2, y1, z1], [x + 0.2, y1, z1], [x + 0.2, y0, z0]]), 'soot'); }
      for (const s of SIDES) k.rod([x + s * 0.24, roof[1][1], roof[1][0] - 0.1], [x + s * 0.24, roof[2][1], roof[2][0]], 0.05, { seg: 4, paint: 'dark' });
    }
  };
  k.drum([0, 0], [[-foot, 1.78, 1.78, 'patch'], [-0.46, 1.62, 1.62, 'body'], [-0.34, 1.5, 1.5, 'dark'], [-0.22, 1.5, 1.5, 'body'], [-0.04, 1.42, 1.42, 'dark'], [-0.04, 0.02, 0.02, 'dark']], { stand: [0, 0], seg: 12, both: false });
  if (foot > 0.8) for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * Math.PI * 2; brick(k, [0.24, foot - 0.5, 0.24], [Math.sin(a) * 1.66, -0.46 - (foot - 0.5) / 2, Math.cos(a) * 1.66], 'dark'); }
  heavy(own, side, { axis: TALL, long: LONG, xs: XS, back: 0, masts: false });
}
/** How wide a collar's foot is, in its units, unless its place says. */
export const COLLAR_WIDE = 1.7;
/**
 * The collar a small gun stands in, about its foot at `at`, its unit `u`. Its own foot is `deep` under the gun's: on a slope
 * deep enough to be in the hull all round, and at an edge drawn in, `wide` and `inn` toward the ship's middle, as a bracket's is.
 */
export function collar(k, { at, up, u, deep, wide = COLLAR_WIDE, inn = 0 }) {
  const lean = (inn * -Math.sign(at[0]) * Math.sign(up[1])) / (deep - 0.1); // (across the ship, `stand`'s +x is to port of what hangs and to starboard of what stands)
  stand(k, at, up, 0, u, () => k.turned(([x, y, z]) => [x + lean * Math.max(0, -0.1 - y), y, z], () => {
    k.drum([0, 0], [[-deep, wide, wide, 'patch'], [-0.1, 1.45, 1.45, 'body'], [-0.02, 1.35, 1.35, 'dark'], [-0.02, 0.02, 0.02, 'dark']], { stand: [0, 0], seg: 8, both: false });
  }));
}
