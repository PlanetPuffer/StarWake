// The floating works of a gas giant, drawn into a kit: a deck on a keel, slung between four gas cells, and a pipe that goes
// down into the cloud; on the deck one of three tops. ../gasworks.js has what of it is flat and solid. A unit is ten of the world's.
import { CELL, DECK, PAD, PIPE, RACK } from '../gasworks.js';
import { TAU, ngon, rect, stack } from './groundparts.js';

export const each = (n, f) => { for (let i = 0; i < n; i++) f(i); };
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const [HW, HL] = DECK.half;

/** An upright drum at (x, z): `rows` [height, radius, the paint of the band over it]. */
export const upright = (k, x, z, rows, seg = 24) => k.drum([x, 0], rows.map(([y, r, paint]) => [y, r, r, paint]), { both: false, seg, stand: [0, z] });
/** A square beam from `a` to `b`. */
export function beam(k, a, b, w, h = w, o = {}) {
  const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d);
  k.box([w, h, l], mix(a, b, 0.5), { rot: [Math.atan2(-d[1], d[2]), Math.asin(d[0] / l), 0], both: false, paint: 'body', cut: 0, ...o });
}
/** A lattice tower at (0, 0) from y0 to y1, its legs `w0` and then `w1` from the middle: `n` bays. */
export function lattice(k, y0, y1, w0, w1, n, r, paint = 'accent') {
  const at = (i, t) => { const w = w0 + (w1 - w0) * t, s = [[1, 1], [-1, 1], [-1, -1], [1, -1]][i % 4]; return [s[0] * w, y0 + (y1 - y0) * t, s[1] * w]; };
  each(4, (i) => {
    k.rod(at(i, 0), at(i, 1), r, { seg: 6, paint });
    each(n, (j) => { k.rod(at(i, j / n), at(i + 1, (j + 1) / n), r * 0.5, { seg: 4, paint: 'dark' }); k.rod(at(i, (j + 1) / n), at(i + 1, (j + 1) / n), r * 0.6, { seg: 4, paint: 'dark' }); });
  });
}
/** A rail round `pts`. */
export function rail(k, pts, both = false) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [a, b] = [pts[i], pts[i + 1]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.1));
    for (const y of [0.42, 0.22]) k.rod([a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], 0.035, { seg: 4, paint: 'metal', both });
    each(n + 1, (j) => { const p = mix(a, b, j / n); k.rod([p[0], p[1] - 0.05, p[2]], [p[0], p[1] + 0.44, p[2]], 0.035, { seg: 4, paint: 'metal', both }); });
  }
}
/** A row of lit windows from `a` to `b`, facing out along x (`side` 1 or -1) or along z. */
export const windows = (k, a, b, n, along) => each(n, (i) => { const p = mix(a, b, n > 1 ? i / (n - 1) : 0.5); k.box(along === 'z' ? [0.08, 0.26, 0.34] : [0.34, 0.26, 0.08], p, { paint: 'lamp', cut: 0, both: false }); });

/** Its deck on a keel, the four cells in their cradles, the pad out in front, the pipe: every works' own. */
function frame(k) {
  const deck = rect(HW * 2, HL * 2, DECK.cut), { keel: [kx, kz], deep } = DECK;
  // The keel narrows from the deck to the pipe's collar, in two slopes.
  stack(k, [[-0.34, rect(HW * 1.9, HL * 1.9, 2.0)], [-1.15, rect(HW * 1.72, HL * 1.68, 1.9)], [-deep + 0.35, rect(kx * 2.1, kz * 2.1, 0.8)], [-deep, rect(kx * 1.7, kz * 1.7, 0.7)]], { paint: 'dark', ends: ['dark', 'dark'] });
  k.sheet(deck.map(([x, z]) => [x, z]), -DECK.thick / 2, DECK.thick, { paint: 'body', edge: 'accent', cut: 0.14 });
  each(6, (i) => { const x = 1.5 + i * 1.1; if (x < 6.8) k.box([0.12, 0.05, HL * 2 - 1.6 - Math.max(0, x - 5) * 1.6], [x, 0.02, 0], { paint: 'dark', cut: 0, both: true }); }); // its planking
  for (const z of [-3.2, 0, 3.2]) beam(k, [-6.6, -0.7, z], [6.6, -0.7, z], 0.4, 1.0, { paint: 'metal' });
  // The cells: fat bags with blunt noses, a belt of colour, held by two hoops each.
  const [cx, cy, cz] = CELL.at, { r, half } = CELL;
  for (const s of [-1, 1]) {
    const z = s * cz, prof = [[-half, 0.2], [-half + 0.22, 0.52], [-half + 0.8, 0.82], [-half + 2.1, 1], [half - 2.1, 1], [half - 0.8, 0.82], [half - 0.22, 0.52], [half, 0.2]];
    k.hull(prof.map(([d, w]) => [z + d, r * w, r * w, r * w, cx, cy]), { section: 'round', smooth: true, both: true, steps: 3, paint: (q) => (Math.abs(q - z) < 0.72 ? 'accent' : Math.abs(q - z) > half - 0.36 ? 'dark' : 'patch'), cuts: [z - 0.72, z + 0.72, z - half + 0.36, z + half - 0.36] });
    for (const d of [-1.55, 1.55]) {
      k.drum([cx, cy], [[z + d - 0.17, r * 0.9, r * 0.9, 'dark'], [z + d - 0.17, r + 0.16, r + 0.16, 'dark'], [z + d + 0.17, r + 0.16, r + 0.16, 'dark'], [z + d + 0.17, r * 0.9, r * 0.9, 'dark']], { seg: 24, both: true });
      const inner = Math.min(HL - 1.2, Math.abs(z + d)) * Math.sign(z + d);
      k.rod([HW - 0.5, -0.3, inner], [cx - 0.5, cy - r - 0.02, z + d], 0.2, { seg: 6, paint: 'body', both: true });
      k.rod([HW - 0.5, 0.0, inner], [cx - r - 0.05, cy - 0.1, z + d], 0.13, { seg: 6, paint: 'metal', both: true });
    }
    // Its filler along the back, and a vent at the top with a lamp.
    k.box([0.5, 0.3, half * 1.35], [cx, cy + r + 0.02, z], { paint: 'dark', both: true, cut: 0.1 });
    k.drum([cx, 0], [[cy + r, 0.3, 0.3, 'metal'], [cy + r + 0.55, 0.3, 0.3, 'metal'], [cy + r + 0.55, 0.42, 0.42, 'accent'], [cy + r + 0.75, 0.42, 0.42, 'dark'], [cy + r + 0.75, 0.01, 0.01, 'dark']], { both: true, seg: 12, stand: [0, z] });
    k.box([0.2, 0.16, 0.2], [cx, cy + r + 0.22, z + 2.0], { paint: 'lamp', cut: 0, both: true });
  }
  // A girder ties each side's two together.
  for (const y of [cy + 0.7, cy - 0.7]) k.rod([cx, y, -1.2], [cx, y, 1.2], 0.12, { seg: 6, paint: 'metal', both: true });
  // The pad, out over the front edge on two struts, ringed and lit.
  const [px, , pz] = PAD.at;
  upright(k, px, pz, [[-0.42, 0.01, 'dark'], [-0.42, PAD.r - 0.3, 'dark'], [-0.12, PAD.r, 'accent'], [0.06, PAD.r, 'dark'], [0.06, PAD.r - 0.3, 'body'], [0.06, 0.01, 'body']], 28);
  each(8, (i) => { const a = (i / 8) * TAU; k.box([0.18, 0.12, 0.18], [px + Math.sin(a) * (PAD.r - 0.15), 0.1, pz + Math.cos(a) * (PAD.r - 0.15)], { paint: 'lamp', cut: 0, both: false }); });
  for (const x of [-1, 1]) k.rod([x * 1.1, -1.1, -HL + 1], [x * 0.9, -0.3, pz + 0.4], 0.16, { seg: 6, paint: 'metal' });
  k.box([2.2, 0.3, 2.0], [0, -0.16, -HL - 0.5], { paint: 'dark', both: false, cut: 0 });
  // Rails round what is open of its edge, and lamps along the front and the back.
  const e = HW - 0.16, f = HL - 0.16, c = DECK.cut;
  rail(k, [[e, 0, HL - c], [HW - c, 0, f], [0, 0, f]], true);
  rail(k, [[1.4, 0, -f], [HW - c, 0, -f], [e, 0, -HL + c]], true);
  for (const x of [1.6, 5.0]) for (const z of [-1, 1]) k.box([0.2, 0.2, 0.1], [x, -0.34, z * (HL + 0.02)], { paint: 'lamp', cut: 0, both: true });
  // The pipe: its collar under the keel, braced, then down and down, a joint every four.
  const pr = PIPE.r;
  k.rod([0, -deep + 0.4, 0], [0, PIPE.to, 0], pr, { seg: 14, paint: 'metal' });
  upright(k, 0, 0, [[-deep - 0.9, 0.5, 'dark'], [-deep - 0.9, 1.1, 'accent'], [-deep - 0.3, 1.5, 'dark'], [-deep + 0.1, 1.5, 'dark'], [-deep + 0.1, 0.5, 'dark']], 18);
  each(8, (i) => { const y = -7.5 - i * 4; upright(k, 0, 0, [[y - 0.35, pr - 0.05, 'dark'], [y - 0.35, pr + 0.32, 'dark'], [y + 0.35, pr + 0.32, 'dark'], [y + 0.35, pr - 0.05, 'dark']], 14); if (i % 2 === 0) for (const s of [-1, 1]) k.box([0.2, 0.2, 0.2], [s * (pr + 0.36), y, 0], { paint: 'lamp', cut: 0, both: false }); });
  for (const s of [-1, 1]) k.rod([s * 1.25, -deep - 0.5, 0], [s * 0.42, -15.5, 0], 0.09, { seg: 5, paint: 'dark' }); // the stays that keep it straight
}

/** The house on every deck: two floors, a roof, lit windows. */
function house(k, x, z, high = 1.5) {
  k.box([2.7, high + 0.1, 3.0], [x, high / 2, z], { paint: 'body', both: false, cut: 0.16 });
  k.box([2.1, 1.0, 2.1], [x - 0.1, high + 0.45, z - 0.2], { paint: 'patch', both: false, cut: 0.14 });
  k.box([2.5, 0.16, 2.5], [x - 0.1, high + 1.0, z - 0.2], { paint: 'accent', both: false, cut: 0.05 });
  for (const s of [-1, 1]) windows(k, [x + s * 1.36, high * 0.55, z - 1.0], [x + s * 1.36, high * 0.55, z + 1.0], 4, 'z');
  windows(k, [x - 0.8, high + 0.5, z - 1.26], [x + 0.6, high + 0.5, z - 1.26], 3, 'x');
}
/** A tank on its foot, belted. */
const tank = (k, x, z, r, h) => upright(k, x, z, [[-0.05, r * 0.9, 'dark'], [0.25, r * 0.9, 'dark'], [0.25, r, 'patch'], [h * 0.62, r, 'accent'], [h * 0.8, r, 'patch'], [h, r, 'dark'], [h + r * 0.32, r * 0.6, 'dark'], [h + r * 0.36, 0.01, 'dark']], 20);
/** A burnt-off gas stack leaning out over the edge; where it burns, for the view: FLARE. */
export const FLARE = Object.freeze([-6.6, 6.6, 7.6]);
function flareStack(k) {
  const foot = [-5.9, -0.1, 1.9], top = [FLARE[0], FLARE[1] - 0.4, FLARE[2]];
  k.rod(foot, top, 0.17, { seg: 8, paint: 'metal' });
  k.rod(mix(foot, top, 0.93), top, 0.27, { seg: 8, paint: 'soot' });
  k.rod([-6.6, -0.1, 0.4], mix(foot, top, 0.5), 0.08, { seg: 5, paint: 'dark' });
}

const TOP = {
  /** A well: a tall derrick over the pipe, tanks along one side, pipes run to them. */
  well(k) {
    k.box([4.0, 0.5, 4.0], [0, 0.2, 0], { paint: 'dark', both: false, cut: 0.1 });
    lattice(k, 0.4, 10.2, 1.7, 0.5, 6, 0.16);
    k.box([1.7, 0.9, 1.7], [0, 10.5, 0], { paint: 'body', both: false, cut: 0.2 });
    k.rod([0, 10.9, 0], [0, 13.2, 0], 0.08, { seg: 6, paint: 'metal' });
    k.box([0.26, 0.26, 0.26], [0, 13.2, 0], { paint: 'lamp', cut: 0, both: false });
    k.rod([0, 0.4, 0], [0, 10.2, 0], 0.22, { seg: 8, paint: 'metal' });
    k.box([1.5, 1.2, 1.5], [0, 4.6, 0], { paint: 'accent', both: false, cut: 0.2 }); // the travelling block
    for (const z of [-1.3, 1.1]) tank(k, -4.7, z, 1.0, 2.6);
    k.rod([-3.9, 0.6, 0], [-1.6, 0.6, 0], 0.2, { seg: 8, paint: 'metal' });
    house(k, 4.7, 3.6);
    k.box([2.0, 1.2, 1.9], [4.6, 0.5, 0], { paint: 'dark', both: false, cut: 0.2 }); // the pumps
    for (const z of [-0.5, 0.5]) k.rod([1.4, 0.9, z], [4.4, 0.9, z], 0.18, { seg: 8, paint: 'metal' });
  },
  /** A still: three tall columns with galleries, two round tanks, the pipes between. */
  still(k) {
    k.box([5.0, 0.5, 3.6], [0, 0.2, 0], { paint: 'dark', both: false, cut: 0.1 });
    for (const [x, z, r, h, at] of [[-1.3, 0.4, 0.95, 9.4, [3.6, 7.2]], [1.1, -0.5, 0.75, 7.2, [2.9, 5.4]], [1.4, 1.2, 0.5, 11.2, [5.6]]]) {
      upright(k, x, z, [[0.3, r * 1.25, 'dark'], [0.9, r * 1.25, 'dark'], [1.1, r, 'patch'], [h * 0.55, r, 'accent'], [h * 0.62, r, 'patch'], [h - 0.5, r, 'dark'], [h, r * 0.55, 'dark'], [h + 0.7, r * 0.3, 'metal'], [h + 0.7, 0.01, 'dark']]);
      for (const y of at) upright(k, x, z, [[y - 0.12, r - 0.05, 'dark'], [y - 0.12, r + 0.5, 'dark'], [y + 0.06, r + 0.5, 'dark'], [y + 0.06, r - 0.05, 'dark']], 16);
      k.box([0.2, 0.2, 0.2], [x, h + 0.76, z], { paint: 'lamp', cut: 0, both: false });
    }
    k.rod([-1.3, 8.4, 0.4], [1.4, 8.4, 1.2], 0.17, { seg: 8, paint: 'metal' });
    k.rod([1.1, 6.2, -0.5], [-1.3, 6.2, 0.4], 0.17, { seg: 8, paint: 'metal' });
    for (const z of [-1.4, 1.3]) {
      upright(k, -4.8, z, [[0.35, 0.3, 'patch'], ...[0.35, 0.7, 1.05, 1.4].map((a) => [1.45 - Math.cos(a) * 1.15, Math.sin(a) * 1.15, 'patch']), [1.62, 1.16, 'accent'], ...[1.05, 0.7, 0.35].map((a) => [1.7 + Math.cos(a) * 1.15, Math.sin(a) * 1.15, 'patch']), [2.86, 0.01, 'patch']], 20);
      upright(k, -4.8, z, [[-0.05, 0.8, 'dark'], [0.7, 0.7, 'dark'], [0.7, 0.01, 'dark']], 14);
      k.rod([-3.9, 0.9, z], [-1.6, 0.9, z * 0.4], 0.17, { seg: 8, paint: 'metal' });
    }
    house(k, 4.7, 3.6);
    k.box([1.8, 0.9, 2.6], [4.8, 0.4, 0.2], { paint: 'body', both: false, cut: 0.2 });
    each(3, (i) => upright(k, 4.8, -0.6 + i * 0.8, [[0.8, 0.28, 'metal'], [1.25, 0.28, 'metal'], [1.25, 0.01, 'soot']], 10));
  },
  /** A quay: a tower with a lit room at its head looking out over the pad, a dish, and rows of tanks waiting to go. */
  quay(k) {
    stack(k, [[-0.1, rect(3.6, 3.6, 0.7)], [0.9, rect(3.3, 3.3, 0.7)], [5.6, rect(2.0, 2.0, 0.45)]], { paint: 'body', ends: [null, 'dark'] });
    stack(k, [[5.4, rect(2.4, 2.4, 0.5)], [6.1, rect(4.2, 4.2, 1.0)], [6.4, rect(4.3, 4.3, 1.0)]], { paint: 'accent', ends: ['dark', 'dark'] });
    stack(k, [[6.35, rect(3.9, 3.9, 0.95)], [7.4, rect(4.3, 4.3, 1.05)]], { paint: 'glass', ends: ['dark', 'dark'] });
    for (const s of [-1, 1]) { windows(k, [-1.1, 6.86, s * 2.07], [1.1, 6.86, s * 2.07], 4, 'x'); windows(k, [s * 2.07, 6.86, -1.1], [s * 2.07, 6.86, 1.1], 4, 'z'); }
    stack(k, [[7.36, rect(4.6, 4.6, 1.1)], [7.62, rect(4.5, 4.5, 1.1)], [8.1, rect(2.6, 2.6, 0.7)]], { paint: 'body', ends: ['dark', 'accent'] });
    k.rod([0.6, 8.0, 0.6], [0.6, 12.0, 0.6], 0.1, { seg: 6, paint: 'metal' });
    k.box([0.26, 0.26, 0.26], [0.6, 12.0, 0.6], { paint: 'lamp', cut: 0, both: false });
    k.rod([-0.5, 8.0, -0.3], [-0.5, 8.9, -0.3], 0.14, { seg: 6, paint: 'dark' });
    k.drum([-0.5, 0], [[0, 0.01, 0.01, 'patch'], [0.1, 0.5, 0.5, 'patch'], [0.42, 1.05, 1.05, 'dark'], [0.3, 1.05, 1.05, 'dark'], [-0.12, 0.3, 0.3, 'dark'], [-0.12, 0.01, 0.01, 'dark']], { both: false, seg: 18, stand: [8.9, -0.3] });
    for (const z of [-1.5, 0.1, 1.7]) { k.hull([[z - 0.62, 0.62, 0.62, 0.62, -4.7, 0.9], [z + 0.62, 0.62, 0.62, 0.62, -4.7, 0.9]], { section: 'round', paint: 'patch', ends: ['accent', 'accent'] }); }
    k.box([2.4, 0.4, 5.0], [-4.7, 0.18, 0.1], { paint: 'dark', both: false, cut: 0.1 });
    house(k, 4.7, 3.6);
    // A crane for them, its arm out over the pad.
    k.rod([2.9, -0.05, -2.4], [2.9, 3.6, -2.4], 0.24, { seg: 8, paint: 'accent' });
    beam(k, [2.9, 3.5, -1.2], [1.4, 4.3, -7.6], 0.3, 0.42, { paint: 'accent' });
    k.rod([1.45, 4.1, -7.4], [1.45, 2.3, -7.4], 0.05, { seg: 5, paint: 'dark' });
    k.box([0.5, 0.4, 0.5], [1.45, 2.2, -7.4], { paint: 'dark', both: false });
  },
};

/** The rack its guards hang in, out over the stern: a gantry with a hook to each and a pair of rails down behind it, braced to the keel, its feet lit. */
function guardRack(k) {
  const { half, z: [z0, z1], y: [y0, y1] } = RACK.gantry, foot = RACK.hooks[0].at[1] - RACK.down - 0.3, zr = RACK.rail;
  for (const z of [z0 + 0.25, zr, z1 - 0.14]) k.box([half * 2, y1 - y0, 0.28], [0, (y0 + y1) / 2, z], { paint: z === z1 - 0.14 ? 'accent' : 'body', both: false, cut: 0.05 });
  for (const s of [-1, 1]) for (const x of [half - 0.14, half * 0.5]) k.box([0.28, (y1 - y0) * 0.8, z1 - z0], [s * x, (y0 + y1) / 2, (z0 + z1) / 2], { paint: 'body', both: false, cut: 0 });
  k.box([half * 2 - 0.3, 0.08, z1 - z0 - 0.3], [0, y1 - 0.02, (z0 + z1) / 2], { paint: 'dark', both: false, cut: 0 });
  for (const { at: [x, y, z] } of RACK.hooks) {
    k.box([0.62, 0.3, 1.0], [x, y0 - 0.08, z], { paint: 'dark', both: false, cut: 0.06 }); // its hook's housing
    k.rod([x, y0 - 0.1, z], [x, y + 0.5, z], 0.09, { seg: 6, paint: 'metal' });
    for (const s of [-1, 1]) {
      k.rod([x + s * 0.42, y0 + 0.1, zr], [x + s * 0.42, foot, zr], 0.085, { seg: 5, paint: 'metal' });
      k.box([0.26, 0.26, 0.3], [x + s * 0.42, foot, zr], { paint: 'accent', both: false, cut: 0 });
      k.box([0.2, 0.2, 0.14], [x + s * 0.42, foot, zr + 0.2], { paint: 'lamp', both: false, cut: 0 });
    }
    each(6, (i) => k.rod([x - 0.42, foot + 0.2 + i * 0.9, zr], [x + 0.42, foot + 0.2 + i * 0.9, zr], 0.05, { seg: 4, paint: 'dark' }));
    k.rod([x, -3.4, zr], [x * 0.55, -1.3, 4.7], 0.1, { seg: 5, paint: 'body' });
    k.rod([x - 0.42, -3.4, zr], [x + 0.42, -3.4, zr], 0.09, { seg: 5, paint: 'body' });
  }
  for (const s of [-1, 1]) lampAt(k, s * (half - 0.1), y0 - 0.1, z1 - 0.1);
}
const lampAt = (k, x, y, z) => k.box([0.2, 0.2, 0.2], [x, y, z], { paint: 'lamp', cut: 0, both: false });

/** The works with top `top` (one of ../gasworks.js TOPS). */
export function drawWorks(k, top) {
  frame(k);
  TOP[top](k);
  flareStack(k);
  guardRack(k);
}

/** A lighter: the squat barge that carries the works' gas from pad to pad, three round tanks in a row on a keel, a cab in front. */
export function drawLighter(k) {
  k.hull([[-1.7, 0.42, 0.2, 0.22, 0, 0], [-1.2, 0.62, 0.3, 0.34, 0, 0], [1.2, 0.62, 0.3, 0.34, 0, 0], [1.6, 0.46, 0.24, 0.26, 0, 0]], { section: 'block', paint: (z) => (z < -1.1 ? 'accent' : 'body'), ends: ['dark', 'dark'] });
  k.hull([[-1.5, 0.3, 0.16, 0.2, 0, 0.42], [-1.2, 0.42, 0.34, 0.2, 0, 0.42], [-0.72, 0.42, 0.34, 0.2, 0, 0.42]], { section: 'block', paint: 'body', ends: ['glass', 'dark'] });
  each(3, (i) => upright(k, 0, -0.32 + i * 0.66, [[0.24, 0.31, 'dark'], [0.4, 0.34, 'patch'], [0.66, 0.34, 'accent'], [0.8, 0.34, 'patch'], [1.0, 0.2, 'dark'], [1.02, 0.01, 'dark']], 14));
  k.box([0.5, 0.16, 0.7], [0.58, 0.02, 1.0], { paint: 'dark', cut: 0 });
  k.drum([0.86, 0.1], [[0.5, 0.01, 0.01, 'dark'], [0.5, 0.2, 0.2, 'dark'], [0.72, 0.27, 0.27, 'body'], [1.4, 0.27, 0.27, 'dark'], [1.7, 0.2, 0.2, 'dark'], [1.7, 0.15, 0.15, 'soot'], [1.5, 0.12, 0.12, 'fire'], [1.5, 0.01, 0.01, 'fire']], { seg: 14 });
  k.box([0.1, 0.1, 0.1], [0, 0.8, -0.95], { paint: 'lamp', cut: 0, both: false });
}
