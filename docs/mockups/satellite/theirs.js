// The navies' satellites, small, middling and great. The Hegemony's: a star fort of stepped iron, flat and heavy, its gun straight down through it. The Compact's:
// crescents and hoops hung round a lens, as the Vigil and its great ship have them.
import { TAU, beam, block, body, dish, dress, faces, ngon, pipe, plate, polar, rack, solid, stack, stand, turret } from './parts.js';

/** An iron terrace of `n` sides, `rows` of [y, radius]; row `lit` is a slot of windows. */
const terrace = (k, n, rows, o = {}) => body(k, rows, { n, nu: 2, tile: 1.8, ends: ['dark', 'body'], paints: ['body', 'body', 'body', 'patch', 'dark'], ...o });
/** A wedge of the star out at `a`: from `r0` to its blunt point at `r1`, `w` half across, `up` over the middle and `down` under it, a bronze edge along its flanks and a gun house on its back. */
function wedge(k, a, r0, r1, w, up, down, s) {
  stand(k, [0, 0, 0], [0, -a, 0], () => {
    const plan = (q, lean = 0) => [[-w * q, -r0], [-w * 0.92 * q, -(r0 + (r1 - r0) * 0.55)], [-w * 0.24 * q, -(r1 - lean)], [w * 0.24 * q, -(r1 - lean)], [w * 0.92 * q, -(r0 + (r1 - r0) * 0.55)], [w * q, -r0]];
    const at = (y, q, lean) => plan(q, lean).map(([x, z]) => [x, y, z]);
    const b = solid(k, [at(-down, 0.62, (r1 - r0) * 0.3), at(-0.42, 1, 0), at(0.42, 1, 0), at(up, 0.72, (r1 - r0) * 0.16)], { ends: ['dark', 'body'], paint: (q) => (q === 1 ? 'accent' : 'body') });
    for (const j of [0, 1, 3, 4]) { dress(k, b.face(2, j), 2, 1, { rise: 0.08, salt: j + r1, paints: ['body', 'body', 'patch'] }); dress(k, b.face(0, j), 2, 1, { rise: 0.08, salt: j * 3 + r1, paints: ['body', 'dark', 'patch'] }); }
    if (s) turret(k, [0, up + 0.05, -(r0 + (r1 - r0) * 0.5)], [0, 0, 0], s, { up: 0.22 });
  });
}
const star = (k, n, draw, off = 0) => { for (let i = 0; i < n; i++) draw(((i + off) / n) * TAU, i); };
/** The Hegemony's ear: one great slab of iron faced with listening cells in a bronze frame, `w` by `h`, on a stout post, leaning back. */
function ear(k, at, turn, w, h) {
  stand(k, at, turn, () => {
    block(k, [w * 0.3, h * 0.45 + 1, 1.0], [0, -1, 0.45], { paint: 'dark', top: [0.8, 0.8] });
    stand(k, [0, 0, 0], [-0.3, 0, 0], () => {
      solid(k, [[0.5, 0.88], [0.1, 1], [-0.14, 1]].map(([z, q]) => [[-0.5, 0.14], [-0.38, 0], [0.38, 0], [0.5, 0.14], [0.5, 0.86], [0.38, 1], [-0.38, 1], [-0.5, 0.86]].map(([x, y]) => [x * w * q, (y - 0.5) * h * q + h / 2, z])), { paint: (b) => (b ? 'accent' : 'body'), ends: ['dark', 'patch'] });
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const x = (i / 6 - 0.44) * w * 0.94, y = h * (0.1 + j * 0.205); faces(k, [[[x + w * 0.115, y, -0.17], [x, y, -0.17], [x, y + h * 0.16, -0.17], [x + w * 0.115, y + h * 0.16, -0.17]]], (i * 2 + j) % 7 ? 'dark' : 'lamp'); }
    });
  });
}
/** The gun down through it: a square casing, coils and a bronze mouth, `r` wide from `y0` down to `y1`. */
function shaft(k, y0, y1, r) {
  const long = y0 - y1;
  stack(k, [[y1 + long * 0.12, ngon(12, r * 0.72)], [y0, ngon(12, r * 0.8)]], { paint: 'dark', ends: ['dark', 'dark'] });
  for (const t of [0.26, 0.44, 0.62]) stack(k, [[y1 + long * t - 0.35, ngon(12, r * 0.8)], [y1 + long * t - 0.2, ngon(12, r)], [y1 + long * t + 0.2, ngon(12, r)], [y1 + long * t + 0.35, ngon(12, r * 0.8)]], { paint: (b) => (b === 1 ? 'accent' : 'dark'), ends: ['dark', 'dark'] });
  stack(k, [[y1 + 0.9, ngon(12, r * 0.62)], [y1, ngon(12, r * 0.6)], [y1, ngon(12, r * 0.95)], [y1 + long * 0.14, ngon(12, r)], [y1 + long * 0.17, ngon(12, r * 0.7)]], { turned: true, paint: (b) => (b === 0 ? 'soot' : 'accent'), ends: ['fire', 'dark'] });
}
export const hegemony = [
  (k) => { // a watch post: three wedges round a bunker
    terrace(k, 6, [[-2.4, 0.7], [-1.5, 1.5], [-0.4, 2.1], [0.9, 2.1], [1.4, 1.7]]);
    terrace(k, 6, [[1.3, 1.35], [1.85, 1.35], [2.4, 1.0]], { band: 0 });
    star(k, 3, (a) => wedge(k, a, 1.6, 5.0, 1.5, 0.95, 1.1, 0.72));
    ear(k, [0, 3.1, 0.2], [0, 0.45, 0], 4.2, 2.5);
  },
  (k) => { // an armed keep: a star of four, two terraces high
    terrace(k, 8, [[-4.4, 0.9], [-3.0, 2.0], [-0.6, 3.2], [1.2, 3.2], [1.8, 2.7]]);
    terrace(k, 8, [[1.7, 2.2], [2.4, 2.2], [3.9, 1.7], [4.3, 1.3]], { band: 0 });
    star(k, 4, (a) => wedge(k, a, 2.4, 8.0, 2.1, 1.3, 1.6, 1.05), 0.5);
    star(k, 4, (a) => rack(k, polar(a, 2.75, 1.75), [0, -a, 0], 0.8, 3));
    ear(k, [0, 5.0, 0.2], [0, 0.45, 0], 5.0, 3.0);
  },
  (k) => { // an iron fortress: a star of six, three terraces, and the gun down through it
    terrace(k, 12, [[-3.4, 3.0], [-1.0, 5.0], [1.6, 5.0], [2.4, 4.3]]);
    terrace(k, 12, [[2.3, 3.7], [3.2, 3.7], [5.2, 3.0], [5.7, 2.5]], { band: 0 });
    terrace(k, 8, [[5.6, 2.0], [6.4, 2.0], [8.0, 1.5], [8.4, 1.1]], { band: 0 });
    star(k, 6, (a) => wedge(k, a, 3.8, 12.6, 2.7, 1.8, 2.4, 1.45), 0.5);
    star(k, 6, (a) => { rack(k, polar(a, 4.35, 2.35), [0, -a, 0], 0.95, 3); stand(k, [0, 0, 0], [0, -a, 0], () => beam(k, [[0, -2.0, -2.6], [0, -4.4, -2.9], [0, -7.0, -1.9]], [[1.2, 1.2], [1.0, 1.1], [0.7, 0.6]], { paint: 'body', side: [1, 0, 0] })); });
    ear(k, [0, 9.1, 0.2], [0, 0.45, 0], 6.0, 3.6);
    shaft(k, -3.0, -14, 2.3);
  },
];

// ---------- the Compact ----------
/** A crescent standing round the lens in its own plane: `r` round, thick in the middle and drawn to blades at its horns; `open` how far each horn stops short. */
function crescent(k, r, open, w, h, turn, { n = 22 } = {}) {
  stand(k, [0, 0, 0], turn, () => {
    const at = (i) => open + ((TAU - 2 * open) * i) / n, rings = Array.from({ length: n + 1 }, (_, i) => {
      const q = 0.16 + 0.84 * Math.sin((Math.PI * i) / n) ** 0.7, W = w * q, H = h * (0.35 + 0.65 * q), a = at(i);
      return [[-W * 0.5, 0], [-W * 0.25, -H / 2], [W * 0.2, -H / 2], [W * 0.5, -H * 0.14], [W * 0.5, H * 0.14], [W * 0.2, H / 2], [-W * 0.25, H / 2]].map(([o, y]) => polar(a, r + o, y));
    });
    const b = solid(k, rings, { ends: ['accent', 'accent'], paint: 'body' });
    for (let i = 0; i < n; i++) {
      const end = i < 3 || i > n - 4;
      plate(k, b.face(i, 3), [0.03, 0.97], [0.05, 0.95], { rise: 0.06, paint: end || i % 6 < 2 ? 'accent' : 'patch' });
      if (!end) for (const j of [2, 4]) plate(k, b.face(i, j), [0.05, 0.95], [0.12, 0.9], { rise: 0.05, paint: 'body' });
      if (!end && i % 2) for (const j of [0, 6]) plate(k, b.face(i, j), [0.25, 0.75], [0.35, 0.65], { rise: 0.03, paint: 'lamp' });
    }
  });
}
/** The hull in the middle: a smooth, long-waisted lantern of a hull with its lens beneath. */
function vessel(k, s, { up = 3.2, down = 2.2 } = {}) {
  body(k, [[-down * s, 0.75 * s], [-down * 0.8 * s, 1.15 * s], [-0.7 * s, 1.5 * s], [-0.35 * s, 1.62 * s], [0.1 * s, 1.62 * s], [1.1 * s, 1.35 * s], [up * 0.75 * s, 0.8 * s], [up * s, 0.45 * s]], { n: 12, nu: 1, tile: 2.2, band: 3, paints: ['body', 'body', 'body', 'patch'], accent: (b, i) => (b === 4 && i % 7 === 0) || b === 1 });
  stack(k, [[-(down + 0.5) * s, ngon(12, 0.3 * s)], [-(down + 0.32) * s, ngon(12, 0.62 * s)], [-(down - 0.1) * s, ngon(12, 0.72 * s)]], { paint: 'lamp', ends: ['lamp', null] });
}
/** Blue-edged vanes that sweep up off the hull past its neck, as the Vigil's wings do: `n` of them, to `r` out and `y` up. */
const vanes = (k, n, s, r, y, off = 0) => { for (let i = 0; i < n; i++) { const a = ((i + off) / n) * TAU, side = [Math.cos(a), 0, Math.sin(a)]; const v = beam(k, [polar(a, 1.25 * s, -0.2 * s), polar(a, r * 0.72, y * 0.3), polar(a, r, y * 0.66), polar(a, r * 0.86, y)], [[0.5 * s, 1.5 * s], [0.42 * s, 1.3 * s], [0.3 * s, 0.9 * s], [0.12 * s, 0.2 * s]], { paint: 'body', side, ends: ['dark', 'accent'] }); for (const b of [0, 1, 2]) for (const j of [1, 3]) plate(k, v.face(b, j), [0.14, 0.86], [0.06, 0.94], { rise: 0.05, paint: b === 2 ? 'accent' : 'patch' }); } };
/** A lamp gun: a bead with a lens for a mouth on a blue collar. */
const bead = (k, at, turn, s) => stand(k, at, turn, () => { stack(k, [[-0.3 * s, ngon(10, 0.5 * s)], [0.1 * s, ngon(10, 0.85 * s)], [0.7 * s, ngon(10, 0.8 * s)], [1.0 * s, ngon(10, 0.45 * s)]], { paint: (b) => (b === 0 ? 'accent' : 'body'), ends: ['dark', 'accent'] }); stand(k, [0, 0.55 * s, 0], [0.3, 0, 0], () => { pipe(k, [0, 0, 0], [0, 0, -1.7 * s], 0.34 * s, { r1: 0.26 * s, n: 9, paint: 'metal' }); pipe(k, [0, 0, -1.6 * s], [0, 0, -2.0 * s], 0.36 * s, { n: 9, paint: 'accent', ends: [true, true], cap: 'lamp' }); }); });
const spokes = (k, n, r0, r1, y, off = 0, w = 0.9) => { for (let i = 0; i < n; i++) { const a = ((i + off) / n) * TAU; beam(k, [polar(a, r0, y), polar(a, (r0 + r1) / 2, y * 0.4), polar(a, r1 + 0.25, 0)], [[w * 1.3, 0.5], [w * 0.8, 0.4], [w, 0.5]], { paint: 'body', side: [Math.cos(a), 0, Math.sin(a)] }); } };
export const compact = [
  (k) => { vessel(k, 1.05); vanes(k, 3, 1.05, 3.0, 4.6, 0); crescent(k, 3.9, 0.55, 1.5, 0.9, [0, 0, 0]); spokes(k, 3, 1.4, 3.6, 0.1, 0.5); dish(k, [0, 4.0, 0], [-0.6, 0.35, 0], 1.7, { n: 12 }); for (const s of [1, -1]) bead(k, polar(s * 1.9, 3.95, 0.35), [0, -s * 1.9, 0], 0.7); },
  (k) => { vessel(k, 1.6); vanes(k, 3, 1.6, 4.4, 7.0, 0); crescent(k, 6.0, 0.45, 2.0, 1.2, [0, 0, 0]); crescent(k, 7.72, 0.75, 1.5, 1.0, [0, 0, Math.PI / 2 - 0.35]); spokes(k, 3, 2.0, 5.6, 0.1, 0.5, 1.2); dish(k, [0, 5.55, 0], [-0.6, 0.35, 0], 2.0, { n: 12 }); for (const a of [1.0, 2.2, -1.0, -2.2]) bead(k, polar(a, 6.0, 0.5), [0, -a, 0], 0.95); },
  (k) => { vessel(k, 2.3, { up: 3.6, down: 2.6 }); vanes(k, 5, 2.3, 6.6, 11.5, 0); crescent(k, 9.6, 0.4, 2.7, 1.6, [0, 0, 0]); crescent(k, 12.0, 0.7, 2.1, 1.4, [0.5, 0, Math.PI / 2 - 0.25]); crescent(k, 6.6, 0.5, 1.4, 1.0, [0.3, 1.0, -Math.PI / 2 + 0.7]); spokes(k, 5, 3.2, 9.0, 0.2, 0.5, 1.7); dish(k, [0, 9.0, 0], [-0.6, 0.35, 0], 2.6, { n: 12 }); for (const a of [0.8, 1.6, 2.4, -0.8, -1.6, -2.4]) bead(k, polar(a, 9.6, 0.7), [0, -a, 0], 1.25);
    // the lens it burns the ground with, in three claws
    for (let i = 0; i < 3; i++) { const a = ((i + 0.5) / 3) * TAU; beam(k, [polar(a, 2.6, -4.6), polar(a, 4.6, -7.2), polar(a, 3.0, -11.4)], [[1.2, 0.8], [1.0, 0.8], [0.5, 0.4]], { paint: 'body', side: [Math.cos(a), 0, Math.sin(a)] }); }
    stack(k, [[-10.4, ngon(14, 1.0)], [-9.6, ngon(14, 2.5)], [-8.8, ngon(14, 3.1)], [-8.2, ngon(14, 3.0)], [-7.5, ngon(14, 1.4)]], { paint: (b) => (b === 2 ? 'accent' : 'lamp'), ends: ['lamp', 'dark'] });
    pipe(k, [0, -7.8, 0], [0, -5.6, 0], 0.7, { n: 10, paint: 'metal' }); },
];
