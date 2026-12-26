// What the second round's vehicles are put together from (breakers.js, lances.js, stalkers.js): plain blocks and beams with
// few triangles, vents that glow, hatches, lamps, coils that light one by one, barrels with a bore, hoses.
// Forward is -z, the ground 0. The state's own dials here: `act` (0 packed as in the dropship, 1 out), `charge` (0 to 1),
// `kick` (the recoil), `spin`, `feed` (shells run in), `time`, and `turrets[0]` its turret, `turrets[1]` its light gun.
import * as THREE from 'three';
import { pipe, solid, stand } from '../../../../src/gen/shipkit/groundparts.js';

export const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** How far on `v` is from `a` to `b`, eased at both ends. */
export const ease = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/** The kit with the moving part being drawn on remembered, so a plain piece can be put on both sides of it. */
export function bench(k, side) {
  const c = side === 'compact';
  let on = -1;
  const { fine } = k, SHOWS = new Set(['accent', 'lamp', 'vein']); // far off, what is too small to see is left out
  const box = (size, at, o = {}) => { if (!fine && Math.min(...size) < 0.5 && !SHOWS.has(o.paint)) return null; return k.box(size, at, (o.paint === 'dark' || o.paint === 'metal') && Math.min(...size) < 0.75 ? { ...o, cut: 0 } : o); };
  const hull = (keys, o = {}) => k.hull(keys, fine ? o : { ...o, smooth: false });
  const rod = (a, e, r, o = {}) => { if (fine || (r >= 0.5 && Math.hypot(...a.map((v, i) => v - e[i])) > 0.9)) k.rod(a, e, r, o); };
  const plate = (h, z, s, o = {}) => { if (fine || SHOWS.has(o.paint)) k.plate(h, z, s, o); };
  const move = (at, pose, draw, o = { far: true }) => k.move(at, pose, (id) => { const was = on; on = id; draw(id); on = was; }, o);
  /** `draw(s)` on the right (1) and, on the mirror image of the part being drawn on, the left (-1). */
  const pair = (draw) => { const id = on; draw(1); k.ride(id, true, () => draw(-1)); };
  /** A block [w, h, l] about `at`: twelve triangles, or with `cut` its top edges sloped; on both sides if it stands off the middle. */
  const bl = ([w, h, l], [x, y, z], { paint = 'dark', rot = null, both = x > 0, top = [1, 1], nose = 1, cut = 0 } = {}) => {
    if (!fine && w * h * l < (SHOWS.has(paint) ? 0.1 : 0.8)) return;
    const one = (s) => stand(k, [s * x, y, z], rot ? [rot[0], s * rot[1], s * rot[2]] : [0, 0, 0], () => {
      const ring = (yy, a, b, n) => [[-a * n, -b], [a * n, -b], [a, b], [-a, b]].map(([u, v]) => [u, yy, v]), [a, b] = [w / 2, l / 2], rows = [ring(-h / 2, a, b, nose)];
      if (cut) rows.push(ring(h / 2 - cut, a, b, nose), ring(h / 2, a - cut, b - cut, nose)); else rows.push(ring(h / 2, a * top[0], b * top[1], nose));
      solid(k, rows, { paint, ends: [paint, paint] });
    });
    if (both) pair(one); else one(1);
  };
  /** A round bar through `pts`, on both sides if it stands off the middle. */
  const hose = (pts, r, { paint = 'dark', n = 5, both = pts[0][0] > 0 } = {}) => { if (!fine) return; const one = (s) => { for (let i = 0; i < pts.length - 1; i++) pipe(k, [s * pts[i][0], pts[i][1], pts[i][2]], [s * pts[i + 1][0], pts[i + 1][1], pts[i + 1][2]], r, { n, paint, ends: [true, true] }); }; if (both) pair(one); else one(1); };
  /** One round bar from `a` to `e`, on whatever part is being drawn, `r1` thick at its end. */
  const stick = (a, e, r, paint = 'dark', r1 = r, n = 6) => pipe(k, a, e, r, { r1, n, paint, ends: [true, true] });
  /** A hole with something hot in it behind slats: `size` [w, h] of its face, looking the way `rot` turns -z. */
  const vent = ([w, h], at, { rot = [0, 0, 0], slats = 4, glow = 'lamp', deep = 0.2, frame = 'dark', both = at[0] > 0 } = {}) => {
    const one = (s) => stand(k, [s * at[0], at[1], at[2]], [rot[0], s * rot[1], s * rot[2]], () => {
      const put = ([a, b, l], [x, y, z], paint) => solid(k, [-l / 2, l / 2].map((q) => [[-a / 2, -b / 2], [a / 2, -b / 2], [a / 2, b / 2], [-a / 2, b / 2]].map(([u, v]) => [x + u, y + v, z + q])), { paint, ends: [paint, null] });
      put([w, h, 0.06], [0, 0, deep * 0.2], glow);
      const t = Math.min(w, h) * 0.13;
      if (fine) for (const e of [-1, 1]) { put([w + 2 * t, t, deep], [0, e * (h / 2 + t / 2), 0], frame); put([t, h, deep], [e * (w / 2 + t / 2), 0, 0], frame); }
      k.detail(() => { for (let i = 0; i < slats; i++) put([w, (h / slats) * 0.44, deep * 0.7], [0, h * ((i + 0.5) / slats - 0.5), -deep * 0.06], 'soot'); });
    });
    if (both) pair(one); else one(1);
  };
  /** Bolts, or lamps, in a row from `a` to `b`. */
  const row = (a, b, n, size, paint = 'metal', o = {}) => k.detail(() => { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; bl(size, a.map((v, j) => v + (b[j] - v) * t), { paint, ...o }); } });
  /** A round (or `square`) barrel lying along z about [x, y] from its muzzle `m` back to `z`: `rows` of [share of its length, radius, paint]; its bore `bore` wide, `glow` at its bottom. */
  const barrel = ([x, y], m, z, rows, bore, { ring = 'round', seg = 12, deep = 0.7, glow = 'soot', both = x > 0, flat = 1 } = {}) => {
    const at = (t) => m + (z - m) * t, p = [[m + deep, 0.001, 0.001, glow], [m + deep, bore, bore * flat, 'soot'], [m, bore, bore * flat, rows[0][2]]];
    const seen = fine ? rows : rows.filter(([, r, paint], i) => i === 0 || i === rows.length - 1 || SHOWS.has(paint) || Math.abs(r - rows[i - 1][1]) > 0.2);
    for (const [t, r, paint] of seen) p.push([at(t), r, r * flat, paint]);
    p.push([z, 0.001, 0.001, 'dark']);
    k.drum([x, y], p, { ring, seg, both });
  };
  /** Rows for `barrel` with a step at each [from, to, radius, paint], all shares of its length. */
  const steps = (list) => list.flatMap(([a, b, r, paint]) => [[a, r, paint], [b, r, list.length ? 'dark' : paint]]);
  /** A hull in this navy's make: the Compact's smooth and folded, the Hegemony's flat faced; `laps` armour plates over it. */
  const shell = (keys, { laps = [], ...o } = {}) => {
    const h = hull(keys, { section: c ? 'fold' : 'belt', smooth: c, steps: 2, ends: ['dark', 'dark'], ...o });
    for (const [z, s, q = {}] of laps) plate(h, z, s, { rise: 0.07, lift: c ? 0.07 : 0.14, both: true, ...q });
    return h;
  };
  /** `draw()` with its own x running up at `a` from `at`, in the plane of x and y. */
  const stand3 = ([x, y, z], a, draw) => { const [u, v] = [Math.cos(a), Math.sin(a)]; k.turned(([px, py, pz]) => [x + px * u - py * v, y + px * v + py * u, z + pz], draw); };
  /** `draw()` with what it draws along z laid along x. */
  const along = (draw) => k.turned(([px, py, pz]) => [pz, py, -px], draw);
  /** A claw: a bar from `a` over `m` to the point `e`. */
  const limb = (a, m, e, paint) => { if (!fine) { pipe(k, a, e, 0.3, { r1: 0.1, n: 3, paint }); return; } pipe(k, a, m, 0.3, { r1: 0.27, n: 4, paint, ends: [true, true] }); pipe(k, m, e, 0.27, { r1: 0.06, n: 4, paint: 'accent', ends: [true, true] }); };
  /** A straight arm of a square section from `a` to `e`, on both sides. */
  const limb3 = (a, e, r, paint) => pair((s) => { pipe(k, [s * a[0], a[1], a[2]], [s * e[0], e[1], e[2]], r, { n: 6, paint, ends: [true, true] }); });
  return { ...k, box, hull, rod, plate, stand3, along, limb, limb3, c, move, pair, bl, hose, stick, vent, row, barrel, steps, shell };
}

/** A dish of radius `r` looking along -z from `at`, on a stalk of its own, a lamp at its middle; it sweeps by `time`. */
export function dish(b, [x, y, z], r, foot = 0.9) {
  b.rod([x, y - foot, z + 0.1], [x, y, z + 0.1], r * 0.16, { paint: 'dark', seg: 6 });
  b.move([x, y, z], (s) => ({ turn: [0.22 * Math.sin(s.time * 1.1), Math.sin(s.time * 0.9) * 0.9, 0] }), () => {
    b.bl([r * 0.5, r * 0.5, r * 0.6], [x, y, z + 0.1], { paint: 'dark', both: false });
    b.drum([x, y], [[z - 0.12 * r, 0.001, 0.001, 'dark'], [z - 0.2 * r, r * 0.4, r * 0.4, b.c ? 'patch' : 'accent'], [z - 0.42 * r, r * 0.86, r * 0.86, 'accent'], [z - 0.5 * r, r, r, 'body'], [z - 0.4 * r, r, r, 'body'], [z - 0.02 * r, r * 0.4, r * 0.4, 'dark'], [z, 0.001, 0.001, 'dark']], { seg: 12, both: false });
    b.rod([x, y, z - 0.1 * r], [x, y, z - 0.85 * r], r * 0.05, { paint: 'metal', seg: 4 });
    b.bl([r * 0.22, r * 0.22, r * 0.22], [x, y, z - 0.9 * r], { paint: 'lamp', both: false });
  });
}
/** Shells on a belt that runs over an arch from behind, down into the gun: middle [x, y, z], `r` round, in a side view from `a0` to `a1` (0 straight back, a quarter turn up); it moves on by one shell as `feed` grows by 1. */
export function belt(b, [x, y, z], r, w, a0, a1, n) {
  const step = (a1 - a0) / n, at = (a, q) => [y + Math.sin(a) * q, z + Math.cos(a) * q];
  for (const q of [r - 0.34, r + 0.34]) for (let i = 0; i < 5; i++) { const u = a0 + ((a1 - a0) * i) / 5, v = a0 + ((a1 - a0) * (i + 1)) / 5, [ya, za] = at(u, q), [yb, zb] = at(v, q); for (const e of [-1, 1]) b.hose([[x + (e * (w + 0.12)) / 2, ya, za], [x + (e * (w + 0.12)) / 2, yb, zb]], 0.07, { paint: 'dark', n: 4, both: true }); }
  b.detail(() => b.move([x, y, z], (s) => ({ turn: [-step * ((s.feed ?? 0) % 1), 0, 0] }), () => { for (let i = 0; i < n; i++) { const a = a0 + (i + 0.02) * step, [yy, zz] = at(a, r); b.bl([w * 0.96, 0.3, 0.3], [x - w * 0.06, yy, zz], { paint: 'accent', rot: [-a, 0, 0] }); b.bl([w * 0.32, 0.22, 0.22], [x + w * 0.42, yy, zz], { paint: 'lamp', rot: [-a, 0, 0] }); } }, {}));
}

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
/** A turn about each of `list` [axis, angle] in order, as the turn vector the kit takes. */
export function turns(...list) {
  const q = new THREE.Quaternion(), one = new THREE.Quaternion();
  for (const [axis, angle] of list) q.premultiply(one.setFromAxisAngle(axis, angle));
  const w = clamp(q.w, -1, 1), a = 2 * Math.acos(w), s = Math.sqrt(1 - w * w);
  if (s < 1e-6) return [0, 0, 0];
  const f = (a > Math.PI ? a - TAU : a) / s;
  return [q.x * f, q.y * f, q.z * f];
}
export const AXES = { X, Y, Z };
