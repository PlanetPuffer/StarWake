// What the attackers' vehicles are put together from (breakers.js, lances.js, stalkers.js): plain blocks and beams with few
// triangles, vents that glow, lamps, barrels with a bore, hoses, a dish, a belt of shells, a light gun. Forward is -z, the
// ground 0. Beside what any ship's state holds (motion.js), theirs has `act` (0 packed as in the dropship, 1 out), `walk` (units driven),
// `spin` (a flak gun's barrels), `feed` (shells run in) and `jab` (by barrel, its kick); `turrets[0]` is the main gun, `[1]` the light one.
import { pipe, solid, stand } from './groundparts.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** How far on `v` is from `a` to `b`, eased at both ends. */
export const ease = (v, a = 0, b = 1) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** A part's pose (kit.js `move`): `set(turn, slide, s)` writes the two it is always given, so nothing is made a frame. */
export const posed = (set) => { const o = { turn: [0, 0, 0], slide: [0, 0, 0] }; return (s) => { set(o.turn, o.slide, s); return o; }; };
/** Turret `n`'s turn about its foot, and its barrels' lift. */
export const yaws = (n) => posed((turn, _, s) => { turn[1] = s.turrets[n].yaw; });
export const lifts = (n, kick = 0) => posed((turn, slide, s) => { turn[0] = s.turrets[n].pitch; slide[2] = kick * s.turrets[n].kick; });

const SHOWS = new Set(['accent', 'lamp', 'vein']); // the paints that are drawn far off however small they are

/** The kit with the moving part being drawn on remembered, so a plain piece can be put on both sides of it; far off, what is too small to see is left out. */
export function bench(k) {
  const { fine } = k;
  let on = -1;
  const box = (size, at, o = {}) => { if (!fine && Math.min(...size) < 0.5 && !SHOWS.has(o.paint)) return; k.box(size, at, (o.paint === 'dark' || o.paint === 'metal') && Math.min(...size) < 0.75 ? { ...o, cut: 0 } : o); };
  const hull = (keys, o = {}) => k.hull(keys, fine ? o : { ...o, smooth: false });
  const rod = (a, e, r, o = {}) => { if (fine || (r >= 0.5 && Math.hypot(...a.map((v, i) => v - e[i])) > 0.9)) k.rod(a, e, r, o); };
  const plate = (h, z, s, o = {}) => { if (fine || SHOWS.has(o.paint)) k.plate(h, z, s, o); };
  const move = (at, pose, draw, o = { far: true }) => k.move(at, pose, (id) => { const was = on; on = id; draw(id); on = was; }, o);
  /** `draw(s)` on the right (1) and, on the mirror image of the part being drawn on, the left (-1). */
  const pair = (draw) => { const id = on; draw(1); k.ride(id, true, () => draw(-1)); };
  const sided = (both, draw) => { if (both) pair(draw); else draw(1); };
  /** A block [w, h, l] about `at`: twelve triangles, or with `cut` its top edges sloped; on both sides if it stands off the middle. */
  const bl = ([w, h, l], [x, y, z], { paint = 'dark', rot = null, both = x > 0, top = [1, 1], nose = 1, cut = 0 } = {}) => {
    if (!fine && w * h * l < (SHOWS.has(paint) ? 0.1 : 0.8)) return;
    sided(both, (s) => stand(k, [s * x, y, z], rot ? [rot[0], s * rot[1], s * rot[2]] : [0, 0, 0], () => {
      const ring = (yy, a, b) => [[-a * nose, -b], [a * nose, -b], [a, b], [-a, b]].map(([u, v]) => [u, yy, v]), [a, b] = [w / 2, l / 2], rows = [ring(-h / 2, a, b)];
      if (cut) rows.push(ring(h / 2 - cut, a, b), ring(h / 2, a - cut, b - cut)); else rows.push(ring(h / 2, a * top[0], b * top[1]));
      solid(k, rows, { paint, ends: [paint, paint] });
    }));
  };
  /** A round bar through `pts`, on both sides if it stands off the middle. */
  const hose = (pts, r, { paint = 'dark', n = 5, both = pts[0][0] > 0 } = {}) => {
    if (fine) sided(both, (s) => { for (let i = 0; i < pts.length - 1; i++) pipe(k, [s * pts[i][0], pts[i][1], pts[i][2]], [s * pts[i + 1][0], pts[i + 1][1], pts[i + 1][2]], r, { n, paint, ends: [true, true] }); });
  };
  /** One round bar from `a` to `e`, on whatever part is being drawn, `r1` thick at its end. */
  const stick = (a, e, r, paint = 'dark', r1 = r, n = 6) => pipe(k, a, e, r, { r1, n, paint, ends: [true, true] });
  /** A hole with something hot in it behind slats: `size` [w, h] of its face, looking the way `rot` turns -z. */
  const vent = ([w, h], at, { rot = [0, 0, 0], slats = 4, glow = 'lamp', deep = 0.2, frame = 'dark', both = at[0] > 0 } = {}) => sided(both, (s) => stand(k, [s * at[0], at[1], at[2]], [rot[0], s * rot[1], s * rot[2]], () => {
    const put = ([a, b, l], [x, y, z], paint) => solid(k, [-l / 2, l / 2].map((q) => [[-a / 2, -b / 2], [a / 2, -b / 2], [a / 2, b / 2], [-a / 2, b / 2]].map(([u, v]) => [x + u, y + v, z + q])), { paint, ends: [paint, null] });
    put([w, h, 0.06], [0, 0, deep * 0.2], glow);
    if (!fine) return;
    const t = Math.min(w, h) * 0.13;
    for (const e of [-1, 1]) { put([w + 2 * t, t, deep], [0, e * (h / 2 + t / 2), 0], frame); put([t, h, deep], [e * (w / 2 + t / 2), 0, 0], frame); }
    for (let i = 0; i < slats; i++) put([w, (h / slats) * 0.44, deep * 0.7], [0, h * ((i + 0.5) / slats - 0.5), -deep * 0.06], 'soot');
  }));
  /** `n` blocks of `size` in a row from `a` to `b`: lamps, or bolts. */
  const row = (a, b, n, size, paint = 'metal', o = {}) => k.detail(() => { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5; bl(size, a.map((v, j) => v + (b[j] - v) * t), { paint, ...o }); } });
  /** A round (or `square`) barrel lying along z about [x, y] from its muzzle `m` back to `z`: `rows` of [share of its length, radius, paint]; its bore `bore` wide, `glow` at its bottom. */
  const barrel = ([x, y], m, z, rows, bore, { ring = 'round', seg = 12, deep = 0.7, glow = 'soot', both = x > 0, flat = 1 } = {}) => {
    const p = [[m + deep, 0.001, 0.001, glow], [m + deep, bore, bore * flat, 'soot'], [m, bore, bore * flat, rows[0][2]]];
    const seen = fine ? rows : rows.filter(([, r, paint], i) => i === 0 || i === rows.length - 1 || SHOWS.has(paint) || Math.abs(r - rows[i - 1][1]) > 0.2);
    for (const [t, r, paint] of seen) p.push([m + (z - m) * t, r, r * flat, paint]);
    p.push([z, 0.001, 0.001, 'dark']);
    k.drum([x, y], p, { ring, seg, both });
  };
  /** `draw()` with its own x running up at `a` from `at`, in the plane of x and y. */
  const leaning = ([x, y, z], a, draw) => { const [u, v] = [Math.cos(a), Math.sin(a)]; k.turned(([px, py, pz]) => [x + px * u - py * v, y + px * v + py * u, z + pz], draw); };
  /** `draw()` with what it draws along z laid along x. */
  const along = (draw) => k.turned(([px, py, pz]) => [pz, py, -px], draw);
  /** A claw: a bar from `a` over `m` to the point `e`. */
  const claw = (a, m, e, paint) => { if (!fine) { pipe(k, a, e, 0.3, { r1: 0.1, n: 3, paint }); return; } pipe(k, a, m, 0.3, { r1: 0.27, n: 4, paint, ends: [true, true] }); pipe(k, m, e, 0.27, { r1: 0.06, n: 4, paint: 'accent', ends: [true, true] }); };
  return { ...k, box, hull, rod, plate, move, pair, bl, hose, stick, vent, row, barrel, leaning, along, claw };
}

/** A dish of radius `r` looking along -z from `at`, on a stalk of its own, a lamp at its middle; it sweeps by `time`. */
export function dish(b, [x, y, z], r, foot) {
  b.rod([x, y - foot, z + 0.1], [x, y, z + 0.1], r * 0.16, { paint: 'dark', seg: 6 });
  b.move([x, y, z], posed((turn, _, s) => { turn[0] = 0.22 * Math.sin(s.time * 1.1); turn[1] = Math.sin(s.time * 0.9) * 0.9; }), () => {
    b.bl([r * 0.5, r * 0.5, r * 0.6], [x, y, z + 0.1], { paint: 'dark', both: false });
    b.drum([x, y], [[z - 0.12 * r, 0.001, 0.001, 'dark'], [z - 0.2 * r, r * 0.4, r * 0.4, 'accent'], [z - 0.42 * r, r * 0.86, r * 0.86, 'accent'], [z - 0.5 * r, r, r, 'body'], [z - 0.4 * r, r, r, 'body'], [z - 0.02 * r, r * 0.4, r * 0.4, 'dark'], [z, 0.001, 0.001, 'dark']], { seg: 12, both: false });
    b.rod([x, y, z - 0.1 * r], [x, y, z - 0.85 * r], r * 0.05, { paint: 'metal', seg: 4 });
    b.bl([r * 0.22, r * 0.22, r * 0.22], [x, y, z - 0.9 * r], { paint: 'lamp', both: false });
  });
}

/** Shells on a belt that runs over an arch from behind, down into the gun: middle [x, y, z], `r` round, `w` wide, in a side view from `a0` to `a1` (0 straight back, a quarter turn up); it moves on by one shell as `feed` grows by 1. */
export function belt(b, [x, y, z], r, w, a0, a1, n) {
  const step = (a1 - a0) / n, at = (a, q) => [y + Math.sin(a) * q, z + Math.cos(a) * q];
  for (const q of [r - 0.34, r + 0.34]) for (let i = 0; i < 3; i++) {
    const [ya, za] = at(a0 + ((a1 - a0) * i) / 3, q), [yb, zb] = at(a0 + ((a1 - a0) * (i + 1)) / 3, q);
    for (const e of [-1, 1]) b.hose([[x + (e * (w + 0.12)) / 2, ya, za], [x + (e * (w + 0.12)) / 2, yb, zb]], 0.07, { n: 4, both: true });
  }
  b.detail(() => b.move([x, y, z], posed((turn, _, s) => { turn[0] = -step * (s.feed % 1); }), () => {
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + 0.02) * step, [yy, zz] = at(a, r);
      b.bl([w * 0.96, 0.3, 0.3], [x - w * 0.06, yy, zz], { paint: 'accent', rot: [-a, 0, 0] });
      b.bl([w * 0.32, 0.22, 0.22], [x + w * 0.42, yy, zz], { paint: 'lamp', rot: [-a, 0, 0] });
    }
  }, {}));
}

/** Where the light gun drawn by `tracker` at `at`, `u` big, hinges and fires from. */
export const trackerAt = ([x, y, z], u) => ({ at: [x, y + 0.42 * u, z], hinge: 0.2 * u, muzzles: [-0.62, 0.62].map((q) => [x + q * u, y + 0.46 * u, z - 2.1 * u]) });
/** The light gun that follows ships: a small house and two barrels on a ring of its own at `at`; it turns by `turrets[n]`, its nose narrowed by `nose`; with a `name` it can come off. */
export function tracker(b, at, u, nose = [0.9, 0.55], n = 1, name = null) {
  const { box, bl, barrel, move, rod } = b, [x, y, z] = at;
  rod([x, y - 0.5, z], [x, y + 0.2, z], 0.62 * u, { paint: 'dark', seg: 10 });
  move([x, y, z], yaws(n), () => {
    box([0.95 * u, 0.62 * u, 1.25 * u], [x, y + 0.42 * u, z + 0.12 * u], { both: false, nose, tail: [0.8, 0.8], cut: 0.12 * u, paint: 'patch' });
    bl([0.5 * u, 0.1 * u, 0.06], [x, y + 0.62 * u, z - 0.46 * u], { paint: 'lamp', both: false });
    move([x, y + 0.42 * u, z - 0.2 * u], lifts(n, 0.16), () => {
      for (const q of [-0.62, 0.62]) {
        box([0.24 * u, 0.36 * u, 1.0 * u], [x + q * u, y + 0.42 * u, z - 0.2 * u], { both: false, paint: 'dark', cut: 0.05 });
        barrel([x + q * u, y + 0.46 * u], z - 2.1 * u, z - 0.6 * u, [[0, 0.1 * u, 'accent'], [0.18, 0.1 * u, 'metal'], [0.2, 0.07 * u, 'metal'], [1, 0.08 * u, 'dark']], 0.045 * u, { seg: 6, deep: 0.2, both: false });
      }
      bl([1.3 * u, 0.2 * u, 0.24 * u], [x, y + 0.42 * u, z - 0.1 * u], { both: false });
    });
  }, { far: name !== null, name });
}

/** A rocket rack's twelve tubes as rocketsalvo.js counts them: the four of its left pod, of the middle one and of the right, each [column (-1.5 to 1.5), row (0 lowest)]. */
export const TUBES = [[-1.5, 0], [-1.5, 1], [-1.5, 2], [-0.5, 1], [-0.5, 0], [0.5, 2], [0.5, 0], [-0.5, 2], [1.5, 0], [1.5, 1], [1.5, 2], [0.5, 1]];
/** The order they fire in, by tube: each goes from the slab as it leaves (`load`), so the first to go is the last to be loaded. */
const LEAVES = TUBES.map((_, i) => TUBES.length - 1 - (3 * (i % 4) + [1, 0, 2][Math.floor(i / 4)]));
/** What stands in each tube that is loaded: `draw(column, row)`. */
export const loaded = ({ load }, draw) => TUBES.forEach(([c, r], i) => load(0, LEAVES[i], () => draw(c, r)));
/** A rack's slab about its hinge: as steep as its mount is laid, for as much as it is up. */
export const stoodUp = () => posed((turn, _, s) => { turn[0] = s.turrets[0].pitch * ease(s.act); });

/** An arc gun's four coils, which stand open on the back of its house from `y` up, `x` to either side of its middle and at each of `at` along it: three rings on a post, lit one after another as it fills (`load`), a cap over them. */
export function openCoils({ rod, drum, load }, y, at, x, { ring = 'round', r = 1.15 } = {}) {
  for (const q of at) {
    rod([x, y - 0.4, q], [x, y + 3.4, q], 0.46, { both: true, seg: 8, paint: 'dark' });
    for (let i = 0; i < 3; i++) { const h = y + 0.7 + i * 0.85; load(0, i, () => drum([x, 0], [[h, 0.44, 0.44, 'vein'], [h, r, r, 'vein'], [h + 0.42, r, r, 'vein'], [h + 0.42, 0.44, 0.44, 'vein']], { ring, seg: 12, both: true, stand: [0, q] })); }
    drum([x, 0], [[y + 3.3, 0.4, 0.4, 'accent'], [y + 3.5, 0.95, 0.95, 'accent'], [y + 4.0, 0.75, 0.75, 'accent'], [y + 4.0, 0.001, 0.001, 'accent']], { ring, seg: 12, both: true, stand: [0, q] });
  }
}
