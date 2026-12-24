// The rocky, the ice and the lava planet's landmarks, drawn into a kit as relics.js draws the desert's and the ocean's.
// gen/relicsland.js says where each stands and what it is solid with: whatever is drawn here has its solid there.
import { DAM, DIGGER, DISH, DRILL, HATCHES, HULL, POSTS, TORN_WALL, TOWERS, WALL_WIDE, bowlAt, mastOf, radiusOf, towerAt, webOf } from '../relicsland.js';

const TAU = Math.PI * 2;
const SNOW = 'bar'; // the one paint that shows no panels: a relic has no kill bars, and render/relics.js gives it the snow's white
const each = (n, f) => { for (let i = 0; i < n; i++) f(i); };
const onRing = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
const PLAIN = { cut: 0, section: [[0, 1], [1, 1], [1, -1], [0, -1]] }; // a box with nothing cut from it, for what there are many of
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** A square beam from `a` to `b`, `w` across and `h` deep. */
function beam(k, a, b, w, h = w, o = {}) {
  const d = b.map((v, i) => v - a[i]), l = Math.hypot(...d), rx = Math.atan2(-d[1], d[2]), ry = Math.asin(d[0] / l);
  k.box([w, h, l], mix(a, b, 0.5), { rot: [rx, ry, 0], both: false, paint: 'body', ...PLAIN, ...o });
}
/** A truss's beams, `r` round. */
function web(k, a, b, n, r, o = {}) {
  for (const [p, q] of webOf(a, b, n)) k.rod(p, q, r, { seg: 4, paint: 'dark', ...o });
}
/** A gallery round a tower: a floor and a rail on posts. */
function gallery(k, y, r) {
  k.drum([0, 0], [[y - 0.16, r - 0.5, r - 0.5, 'dark'], [y - 0.16, r + 0.28, r + 0.28, 'dark'], [y, r + 0.28, r + 0.28, 'accent'], [y, r - 0.5, r - 0.5, 'dark']], { both: false, seg: 24, stand: [0, 0] });
  k.drum([0, 0], [[y + 0.42, r + 0.18, r + 0.18, 'metal'], [y + 0.42, r + 0.26, r + 0.26, 'metal'], [y + 0.5, r + 0.26, r + 0.26, 'metal'], [y + 0.5, r + 0.18, r + 0.18, 'metal']], { both: false, seg: 24, stand: [0, 0] });
  each(12, (i) => { const a = (i / 12) * TAU; k.rod(onRing(a, r + 0.22, y), onRing(a, r + 0.22, y + 0.5), 0.05, { seg: 4, paint: 'metal' }); });
}
/** An upright drum: `rows` [height, radius, the paint of the band over it]. */
const upright = (k, rows, o = {}) => k.drum([0, 0], rows.map(([y, r, paint]) => [y, r, r, paint]), { both: false, seg: 24, stand: [0, 0], ...o });
/** A round tower as wide as its `rows` are (see TOWERS): `bands` [height, the paint over it] up its face, then its mouth's own [height, radius, paint]. */
const round = (k, rows, bands, mouth) => upright(k, [...bands.map(([y, paint]) => [y, radiusOf(rows, y), paint]), ...mouth]);
/** Dark window slits, `n` along from `a` to `b`, facing out along `yaw`. */
const slits = (k, a, b, n, w, h, yaw, both = false) => each(n, (i) => k.box([0.08, h, w], mix(a, b, n > 1 ? i / (n - 1) : 0.5), { paint: 'soot', cut: 0, both, rot: [0, yaw, 0] }));

/** A length of the dam's wall up to `top`, `wide` across, its two faces sloped, the courses it was poured in showing. */
function wall(k, top, yaw = 0) {
  const rows = [-DAM.deep, -2, 2.2, 6.2, top - 0.9, top].filter((y, i, all) => i === 0 || y > all[i - 1]);
  for (let i = 1; i < rows.length; i++) {
    const [y0, y1] = [rows[i - 1], rows[i]], cap = i === rows.length - 1, out = cap ? 0.12 : 0, [h0, h1] = [DAM.half(y0) + out, DAM.half(y1) + out], hw = Math.max(h0, h1), w = WALL_WIDE * 1.06;
    k.hull([[-w / 2, hw, (y1 - y0) / 2, (y1 - y0) / 2, 0, (y0 + y1) / 2], [w / 2, hw, (y1 - y0) / 2, (y1 - y0) / 2, 0, (y0 + y1) / 2]],
      { section: [[0, 1], [h1 / hw, 1], [h0 / hw, -1], [0, -1]], paint: cap ? 'accent' : i % 2 ? 'body' : 'patch', rot: [0, Math.PI / 2 + yaw, 0], pivot: [0, 0, 0] });
  }
}

export const LAND_SHAPES = {
  /** A listening dish: its bowl in rings of plate, some gone dark, a thick rim, ribs under it, and three masts that carry its ear. */
  dish(k) {
    const { A, D, thick, F, masts } = DISH, rings = [0.6, 2.2, 3.8, 5.4, 7, 8.6, 9.9, A - 0.25], paint = ['dark', 'body', 'body', 'patch', 'body', 'body', 'patch'];
    k.drum([0, 0], [
      ...rings.map((r, i) => [bowlAt(r), r, r, paint[i - 1] ?? 'dark']).reverse(),
      [0, 0.01, 0.01, 'dark'], [-thick, 0.01, 0.01, 'dark'], ...[3, 6, 9].map((r) => [bowlAt(r) - thick, r, r, 'dark']), [D - 0.8, A, A, 'dark'],
    ], { both: false, seg: 40, stand: [0, 0] });
    upright(k, [[D - 0.75, A - 0.3, 'dark'], [D - 0.75, A + 0.3, 'accent'], [D + 0.12, A + 0.3, 'accent'], [D + 0.12, A - 0.3, 'dark'], [D - 0.75, A - 0.3, 'dark']], { seg: 40 });
    each(20, (i) => { const a = (i / 20) * TAU; for (const [p, q] of [[1.2, 6], [6, A - 0.4]]) k.rod(onRing(a, p, bowlAt(p) - thick - 0.1), onRing(a, q, bowlAt(q) - thick - 0.1), 0.16, { seg: 4, paint: 'metal' }); });
    each(20, (i) => { const a = ((i + 0.5) / 20) * TAU; for (const [p, q] of [[1.5, 5.4], [5.4, 8.6], [8.6, A - 0.4]]) k.rod(onRing(a, p, bowlAt(p) + 0.02), onRing(a, q, bowlAt(q) + 0.02), 0.05, { seg: 4, paint: 'dark' }); }); // the joints of its plates
    for (const [a, r, w] of [[0.7, 6.2, 1.5], [2.6, 7.8, 1.6], [4.4, 4.6, 1.4], [5.5, 8.4, 1.5]]) k.box([w, 0.1, 1.5], onRing(a, r, bowlAt(r) + 0.06), { paint: 'soot', both: false, cut: 0, rot: [0, -a, Math.atan((2 * D * r) / A / A)] }); // plates fallen out
    for (const a of masts) {
      const foot = onRing(a, A - 0.2, D), head = onRing(a, 0.8, F), side = [-Math.sin(a) * 0.34, 0, Math.cos(a) * 0.34], add = (p, q, s) => p.map((v, i) => v + q[i] * s);
      for (const s of [-1, 1]) k.rod(add(foot, side, s), add(head, side, s * 0.6), 0.12, { seg: 6, paint: 'body' });
      web(k, [add(foot, side, 1), add(head, side, 0.6)], [add(foot, side, -1), add(head, side, -0.6)], 14, 0.05);
      k.box([0.9, 0.7, 0.9], add(foot, [0, 1, 0], 0.1), { paint: 'dark', both: false, rot: [0, -a, 0] });
    }
    upright(k, [[F - 0.4, 0.01, 'dark'], [F - 0.4, 1.2, 'dark'], [F, 1.4, 'accent'], [F + 0.5, 1.4, 'body'], [F + 1.5, 1.2, 'dark'], [F + 1.9, 0.8, 'dark'], [F + 1.9, 0.01, 'dark']]);
    upright(k, [[F - 2.7, 0.01, 'metal'], [F - 2.7, 0.18, 'metal'], [F - 1.4, 0.34, 'metal'], [F - 0.4, 0.34, 'metal']], { seg: 10 });
    k.rod([0, F + 1.8, 0], [0, F + 4, 0], 0.09, { seg: 6, paint: 'metal' });
  },
  /** A concrete pier under its low side. */
  pier(k) {
    k.rod([0, 0.3, 0], [0, -DISH.pier, 0], 0.6, { seg: 10, paint: 'body' });
    k.rod([0, 0.35, 0], [0, -0.5, 0], 0.8, { seg: 10, paint: 'dark' });
  },

  /** One of the digging wheel's tracks. */
  track(k) {
    k.hull([[-4.2, 1.3, 0.35, 0.3, 0, 1.15], [-3.3, 1.35, 1.0, 1.1, 0, 1.05], [3.3, 1.35, 1.0, 1.1, 0, 1.05], [4.2, 1.3, 0.35, 0.3, 0, 1.15]], { section: 'block', paint: 'dark' });
    each(15, (i) => k.box([2.8, 0.14, 0.32], [0, 2.08, -3.3 + i * 0.47], { paint: 'metal', both: false, ...PLAIN }));
    each(5, (i) => k.rod([-1.42, 0.95, -2.8 + i * 1.4], [1.42, 0.95, -2.8 + i * 1.4], 0.5, { seg: 10, paint: 'metal' }));
    k.box([1.5, 2.2, 1.7], [0, 2.9, 0], { paint: 'body', both: false });
  },
  /** The digging wheel's body: a frame, a turntable, a house, the mast its stays hang from, the weight behind, the belt out to its side. */
  digger(k) {
    k.box([9, 1.1, 2.2], [0, 3.5, -1.2], { paint: 'body', both: false });
    k.box([9, 1.1, 2.2], [0, 3.5, 4.4], { paint: 'body', both: false });
    k.box([3.4, 1.0, 9.4], [0, 3.45, 3.0], { paint: 'dark', both: false });
    for (const z of [0.6, 2.6]) k.box([8.4, 0.5, 0.4], [0, 3.5, z], { paint: 'dark', both: false });
    k.drum([0, 0], [[4.0, 2.7, 2.7, 'dark'], [4.4, 2.7, 2.7, 'metal'], [4.9, 2.6, 2.6, 'dark'], [4.9, 0.01, 0.01, 'dark']], { both: false, seg: 24, stand: [0, 0.6] });
    const h = k.hull([[-1.6, 1.9, 1.0, 1.3, 0, 6.3], [-1.1, 2.2, 1.3, 1.3, 0, 6.3], [8.2, 2.2, 1.3, 1.3, 0, 6.3], [8.8, 1.9, 1.0, 1.3, 0, 6.3]], { section: 'block', paint: 'body', ends: ['dark', 'dark'] });
    for (const s of [-1, 1]) k.box([0.4, 1.2, 1.7], [s, 6.4, -2.05], { paint: 'dark', both: false }); // the lugs its boom hangs from
    k.plate(h, [1.2, 3.4], [1.2, 2.6], { rise: 0.08, paint: 'accent', both: true });
    k.plate(h, [5.6, 7.8], [0.1, 0.8], { rise: 0.14, paint: 'patch', both: true });
    slits(k, [2.22, 6.7, 4.0], [2.22, 6.7, 7.8], 6, 0.4, 0.34, 0, true);
    k.box([1.3, 1.3, 2.1], [1.5, 8.35, 0.6], { paint: 'accent', both: false });
    k.box([1.1, 0.6, 0.1], [1.5, 8.5, -0.48], { paint: 'glass', both: false, cut: 0 });
    // The mast.
    for (const s of [-1, 1]) {
      beam(k, ...mastOf(s)[0], 0.44, 0.5);
      beam(k, ...mastOf(s)[1], 0.34, 0.34, { paint: 'dark' });
      web(k, ...mastOf(s), 6, 0.07);
      k.rod([s * 0.7, 18.2, 2.6], [s * 1.2, 10.4, 16.6], 0.1, { seg: 5, paint: 'metal' });
      beam(k, [s * 1.4, 7.0, 8.4], [s * 1.2, 9, 16.6], 0.5, 0.66);
    }
    for (const y of [10.4, 13.4, 16]) { const t = (y - 7.4) / 10.8, x = 2.1 - t * 1.4; k.rod([-x, y, 0.2 + t * 2], [x, y, 0.2 + t * 2], 0.14, { seg: 6, paint: 'dark' }); }
    k.box([2.0, 0.7, 1.2], [0, 18.2, 2.4], { paint: 'accent', both: false });
    k.rod([0, 18.4, 2.4], [0, 20.6, 2.4], 0.07, { seg: 5, paint: 'metal' });
    for (const z of [10.5, 13.5]) { const y = 7 + ((z - 8.4) / 8.2) * 2; k.rod([-1.3, y, z], [1.3, y, z], 0.22, { seg: 6, paint: 'dark' }); }
    k.box([4.8, 3.2, 3.0], [0, 8.9, DIGGER.back], { paint: 'body', both: false });
    for (const x of [-1.5, 0, 1.5]) k.box([0.5, 3.36, 3.16], [x, 8.9, DIGGER.back], { paint: x ? 'dark' : 'accent', both: false });
    // The belt.
    const a = [1.8, 5.6, 5.4], b = [11.6, 5.0, 10.8];
    beam(k, a, b, 1.0, 0.7);
    each(9, (i) => { const p = mix(a, b, (i + 0.5) / 9); k.box([1.2, 0.16, 0.24], [p[0], p[1] + 0.4, p[2]], { paint: 'metal', both: false, cut: 0, rot: [0, Math.atan2(b[0] - a[0], b[2] - a[2]), 0] }); });
    k.box([1.4, 2.0, 1.4], [11.9, 4.2, 11], { paint: 'dark', both: false, rot: [0, 1.06, 0] });
  },
  /** Its boom, from the pivot out along -Z, and the wheel at its end with its buckets. */
  boom(k) {
    const { reach, R, buckets } = DIGGER;
    k.rod([-1.9, 0, 0], [1.9, 0, 0], 0.55, { seg: 14, paint: 'metal' });
    for (const s of [-1, 1]) {
      const x = s * 1.55;
      beam(k, [x, -0.25, 0.4], [x, -0.25, -reach - 0.5], 0.5, 0.42);
      beam(k, [x, 0.95, -0.2], [x, 0.95, -reach + 1.4], 0.4, 0.36);
      beam(k, [x, 0.95, -reach + 1.4], [x, -0.1, -reach - 0.4], 0.4, 0.36);
      web(k, [[x, 0.95, -0.4], [x, 0.95, -reach + 1.4]], [[x, -0.25, -0.4], [x, -0.25, -reach + 1.4]], 11, 0.1);
      k.box([0.62, 1.0, 1.4], [x, 0.0, -reach], { paint: 'accent', both: false });
    }
    for (const z of [-2.8, -5.6, -8.4]) k.box([2.8, 0.5, 0.4], [0, 0.7, z], { paint: 'dark', both: false });
    const at = (a, r, x = 0) => [x, Math.sin(a) * r, -reach + Math.cos(a) * r];
    each(26, (i) => { // the rim: two hoops and the drum between them
      const a = ((i + 0.5) / 26) * TAU, l = (TAU * R) / 26 * 1.04, rot = [Math.PI / 2 - a, 0, 0];
      k.box([1.1, 0.6, l], at(a, R - 0.4), { paint: 'dark', both: false, ...PLAIN, rot });
      for (const s of [-1, 1]) k.box([0.24, 1.0, l], at(a, R - 0.35, s * 0.62), { paint: i % 13 === 4 ? 'patch' : 'accent', both: false, ...PLAIN, rot });
    });
    each(buckets, (i) => {
      const a = 0.2 + (i / buckets) * TAU, rot = [Math.PI / 2 - a, 0, 0];
      k.box([1.5, 1.2, 1.5], at(a, R + 0.47), { paint: 'metal', both: false, rot, tail: [1, 0.55] });
      k.box([1.0, 0.8, 0.1], at(a + 0.135, R + 0.51), { paint: 'soot', both: false, cut: 0, rot });
      for (const x of [-0.5, 0, 0.5]) k.box([0.2, 0.3, 0.6], at(a + 0.13, R + 1.03, x), { paint: 'dark', both: false, ...PLAIN, rot });
    });
    each(8, (i) => { const a = (i / 8) * TAU; for (const x of [-0.4, 0.4]) k.rod(at(a, 0.7, x), at(a, R - 0.7, x), 0.13, { seg: 6, paint: 'body' }); });
    k.rod([-1.95, 0, -reach], [1.95, 0, -reach], 0.55, { seg: 14, paint: 'metal' });
    k.rod([-0.62, 0, -reach], [0.62, 0, -reach], 0.95, { seg: 16, paint: 'dark' });
  },
  /** One of the stays its boom hangs by, a unit long along -Z. */
  stay(k) { k.rod([0, 0, 0], [0, 0, -1], 0.1, { seg: 5, paint: 'metal' }); },

  /** The freighter: snow on her deck, her holds, her posts and house; what lies under the ice is there to see where it falls away. */
  freighter(k) {
    const h = k.hull(HULL.map(([z, w, top, deep]) => [z, w, top, deep, 0, 0]), { section: [[0, 1], [0.93, 1], [1, 0.9], [0.98, 0], [0.9, -0.6], [0.5, -1], [0, -1]], cuts: [-14, -12, -6, 0, 6, 11], paint: (_, st) => { const s = Math.abs(st); return s < 1 ? SNOW : s < 3 ? 'accent' : 'dark'; } });
    for (const [a, b] of [[-14.6, -11.2], [-7.4, -4.4], [1.2, 4.6], [10, 12.6]]) k.plate(h, [a, b], [2.05, 2.7], { rise: 0.05, paint: 'dark', both: true }); // plates off her side
    for (const s of [-1, 1]) for (let i = 1; i < HULL.length - 2; i++) { // the bulwark along her edge
      const [[z0, w0, t0], [z1, w1, t1]] = [HULL[i], HULL[i + 1]];
      beam(k, [s * (w0 - 0.12), t0 + 0.18, z0], [s * (w1 - 0.12), t1 + 0.18, z1], 0.14, 0.5, { paint: 'accent' });
    }
    const deck = (z) => { const i = HULL.findIndex((q) => q[0] >= z), [a, b] = [HULL[i - 1], HULL[i]]; return a[2] + ((b[2] - a[2]) * (z - a[0])) / (b[0] - a[0]); };
    const capped = (size, [x, y, z], paint, snow = 0.22) => { k.box(size, [x, y, z], { paint, both: false }); k.box([size[0] * 1.02, snow, size[2] * 1.02], [x, y + size[1] / 2 + snow * 0.4, z], { paint: SNOW, both: false, cut: 0.08 }); };
    HATCHES.forEach((z, i) => { capped([4.3, 0.75, 2.7], [0, deck(z) + 0.4, z], i === 2 ? 'dark' : 'body'); });
    for (const z of POSTS) {
      for (const s of [-1, 1]) { k.rod([s * 1.9, 0, z], [s * 1.9, 7, z], 0.24, { r1: 0.18, seg: 8, paint: 'body' }); k.box([0.5, 0.16, 0.5], [s * 1.9, 7.04, z], { paint: SNOW, both: false, cut: 0.04 }); }
      k.box([4.2, 0.34, 0.34], [0, 6.6, z], { paint: 'body', both: false });
      k.box([4.0, 0.12, 0.3], [0, 6.82, z], { paint: SNOW, both: false, cut: 0.03 });
    }
    k.rod([1.9, 1.6, -6.7], [0.8, 6.9, -11.5], 0.13, { seg: 6, paint: 'metal' });
    k.rod([1.9, 6.8, -6.4], [0.8, 6.9, -11.5], 0.05, { seg: 4, paint: 'metal' });
    k.rod([-1.9, 1.5, 2.1], [-3.4, 0.9, -3.6], 0.13, { seg: 6, paint: 'metal' });
    // Her house, floor on floor, the bridge across its top.
    capped([5.8, 2.3, 5.8], [0, 1.7, 9.9], 'body');
    capped([4.9, 1.4, 4.8], [0, 3.6, 9.7], 'body');
    capped([4.2, 1.3, 3.8], [0, 5.0, 9.4], 'body');
    capped([6.6, 1.3, 2.2], [0, 6.35, 8.9], 'body', 0.26);
    for (const [y, w, z0, z1, n] of [[1.9, 2.92, 7.6, 12.2, 8], [3.7, 2.47, 7.8, 11.6, 7], [5.1, 2.12, 8, 10.9, 5]]) slits(k, [w, y, z0], [w, y, z1], n, 0.32, 0.34, 0, true);
    for (const [y, w, z, n] of [[3.7, 1.9, 7.28, 6], [5.1, 1.6, 7.48, 5]]) slits(k, [-w, y, z], [w, y, z], n, 0.36, 0.34, Math.PI / 2);
    k.box([6.0, 0.5, 0.1], [0, 6.5, 7.78], { paint: 'glass', both: false, cut: 0 });
    k.hull([[11.1, 0.7, 2.3, 2.4, 0, 5.6], [11.6, 0.95, 2.4, 2.4, 0, 5.6], [12.6, 0.95, 2.2, 2.4, 0, 5.6], [13, 0.7, 2.0, 2.4, 0, 5.6]], { section: 'block', paint: (_, st) => (Math.abs(st) < 1 ? 'soot' : 'accent') });
    k.box([1.96, 0.5, 1.9], [0, 7.0, 12.05], { paint: 'dark', both: false });
    k.rod([0, 6.9, 9.6], [0, 12, 9.9], 0.16, { r1: 0.1, seg: 6, paint: 'body' });
    k.rod([-1.4, 10.2, 9.8], [1.4, 10.2, 9.8], 0.08, { seg: 5, paint: 'metal' });
    for (const s of [-1, 1]) k.rod([s * 1.3, 10.2, 9.8], [0, 11.8, 9.9], 0.04, { seg: 4, paint: 'metal' });
    k.box([1.7, 0.9, 1.3], [0, 2.6, -14.6], { paint: 'dark', both: false }); // her winch
  },
  /** A slab of the ice she broke, stood on end. */
  floe(k) {
    k.sheet([[-2.0, -0.5], [-0.5, -1.4], [1.0, -1.0], [2.1, 0.3], [0.9, 1.2], [-1.3, 1.0]], 0, 0.4, { paint: SNOW, cut: 0.05 });
  },

  /** The drill tower: a six-sided deck with its huts, the tower clad but for a tier where the wind had it, the wheel at its top, the pipe under it. */
  drill(k) {
    const { deck } = DRILL, hex = Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + (i / 6) * TAU; return [Math.cos(a) * deck, Math.sin(a) * deck]; });
    k.sheet(hex, 0, 1.0, { paint: 'dark', edge: 'accent', cut: 0.1 });
    k.sheet(hex.map(([x, z]) => [x * 0.95, z * 0.95]), 0.56, 0.18, { paint: SNOW, cut: 0.06 });
    each(6, (i) => { const [a, b] = [hex[i], hex[(i + 1) % 6]].map(([x, z]) => [x * 0.97, 1.25, z * 0.97]); k.rod(a, b, 0.05, { seg: 4, paint: 'metal' }); each(4, (j) => { const p = mix(a, b, j / 4); k.rod(p, [p[0], 0.5, p[2]], 0.05, { seg: 4, paint: 'metal' }); }); });
    const four = (y, w = towerAt(y)) => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, z]) => [x * w * 0.86, y, z * w * 0.86]);
    const clad = (rows) => k.drum([0, 0], rows.map(([y, paint, out = 0]) => { const w = towerAt(y) + out; return [y, w, w, paint]; }), { ring: 'square', both: false, stand: [0, 0] });
    clad([[0.6, 'dark'], [1.2, 'body'], [3.6, 'patch'], [4, 'body'], [6.4, 'dark'], [6.4, 'dark', -2]]);
    clad([[9.6, 'dark', -1.6], [9.6, 'accent'], [10.4, 'body'], [14.2, 'dark']]);
    const [low, high] = [four(6.2), four(9.8)];
    each(4, (i) => { // the tier the wind had: its bare frame
      const j = (i + 1) % 4;
      beam(k, low[i], high[i], 0.36, 0.36, { paint: 'dark' });
      web(k, [low[i], high[i]], [low[j], high[j]], 3, 0.1, { paint: 'metal' });
      k.rod(mix(low[i], high[i], 0.5), mix(low[j], high[j], 0.5), 0.1, { seg: 5, paint: 'metal' });
    });
    k.rod([0, 6, 0], [0, 10, 0], 0.4, { seg: 10, paint: 'metal' });
    slits(k, [-1.2, 5.1, towerAt(5.1) + 0.02], [1.2, 5.1, towerAt(5.1) + 0.02], 4, 0.4, 0.5, Math.PI / 2);
    slits(k, [towerAt(12) + 0.03, 12, -0.8], [towerAt(12) + 0.03, 12, 0.8], 3, 0.34, 0.5, 0, true);
    k.box([1.6, 2.0, 0.12], [0, 1.6, -towerAt(1.6) - 0.02], { paint: 'soot', both: false, cut: 0 }); // its door
    k.box([3.4, 0.4, 3.4], [0, 14.35, 0], { paint: 'dark', both: false });
    k.box([3.2, 0.16, 3.2], [0, 14.6, 0], { paint: SNOW, both: false, cut: 0.05 });
    k.rod([-0.3, 15.9, 0], [0.3, 15.9, 0], 1.0, { seg: 18, paint: 'accent' });
    k.rod([-0.34, 15.9, 0], [0.34, 15.9, 0], 0.5, { seg: 12, paint: 'dark' });
    k.rod([-0.95, 15.9, 0], [0.95, 15.9, 0], 0.16, { seg: 8, paint: 'metal' });
    for (const s of [-1, 1]) k.box([0.3, 1.7, 0.7], [s * 0.75, 15.3, 0], { paint: 'body', both: false });
    k.rod([-1.2, 14.6, 1.2], [-1.2, 18.6, 1.2], 0.08, { seg: 5, paint: 'metal' });
    for (const [size, at, paint] of [[[2.0, 1.8, 3.4], [3.9, 1.5, 1.6], 'accent'], [[2.0, 1.4, 2.6], [-3.8, 1.3, 1.9], 'body']]) {
      k.box(size, at, { paint, both: false });
      k.box([size[0] * 1.06, 0.24, size[2] * 1.04], [at[0], at[1] + size[1] / 2 + 0.08, at[2]], { paint: SNOW, both: false, cut: 0.08 });
    }
    slits(k, [4.92, 1.7, 0.6], [4.92, 1.7, 2.6], 3, 0.4, 0.4, 0);
    k.rod([-3.9, 1.35, -3.4], [-3.9, 1.35, -0.4], 0.75, { seg: 14, paint: 'body' });
    k.rod([2.6, 0.5, -3.8], [2.6, 4.2, -3.8], 0.26, { seg: 8, paint: 'dark' });
    beam(k, [2.6, 4.1, -3.8], [6.6, 5.6, -6.8], 0.3, 0.34, { paint: 'accent' });
    k.rod([0, -0.4, 0], [0, -DRILL.stilt, 0], 0.36, { seg: 10, paint: 'metal' });
    k.rod([0, -0.4, 0], [0, -1.9, 0], 1.0, { r1: 0.7, seg: 14, paint: 'dark' });
    each(18, (i) => { const j = Math.floor(i / 3), t = ((i % 3) + 0.6) / 3, [x, z] = mix(hex[j], hex[(j + 1) % 6], t); k.rod([x * 0.97, -0.4, z * 0.97], [x * 0.97, -0.7 - ((i * 7) % 5) * 0.09, z * 0.97], 0.12, { r1: 0.01, seg: 5, paint: SNOW }); }); // icicles
  },
  /** One of its stilts, down from the deck. */
  stilt(k) {
    k.rod([0, 0.3, 0], [0, -DRILL.stilt, 0], 0.46, { r1: 0.38, seg: 10, paint: 'body' });
    for (const y of [-0.5, -2.6]) k.rod([0, y, 0], [0, y - 0.3, 0], 0.56, { seg: 10, paint: 'accent' });
    k.rod([0, 0.35, 0], [0, -0.3, 0], 0.62, { seg: 10, paint: 'dark' });
  },

  /** The foundry's tallest tower: a furnace, a pipe down its side, two galleries, its mouth cold. */
  furnace(k) {
    round(k, TOWERS.furnace, [[-7, 'dark'], [0.6, 'dark'], [1.0, 'body'], [5, 'accent'], [5.6, 'body'], [9, 'patch'], [9.6, 'body'], [12, 'body'], [15.6, 'accent'], [16.2, 'body'], [18.5, 'dark'], [20.5, 'dark']], [[20.5, 1.95, 'soot'], [20.3, 1.9, 'soot'], [20.3, 0.01, 'soot']]);
    each(12, (i) => { const a = (i / 12) * TAU; k.rod(onRing(a, 3.68, 0.8), onRing(a, 3.0, 5), 0.13, { seg: 4, paint: 'dark' }); }); // its staves
    for (const a of [0.9, 2.2, 4.1, 5.3]) k.box([0.9, 1.1, 0.12], onRing(a, 3.46, 2.4), { paint: 'soot', both: false, cut: 0, rot: [0, Math.PI / 2 - a, 0] });
    for (const y of [6.2, 13.2]) gallery(k, y, radiusOf(TOWERS.furnace, y) + 0.3);
    k.rod([3.4, 1, 1.4], [2.6, 14.6, 1.1], 0.46, { seg: 10, paint: 'metal' });
    k.rod([2.6, 14.4, 1.1], [1.6, 15.6, 0.7], 0.46, { seg: 10, paint: 'metal' });
    for (const y of [3.6, 8.2, 11.4]) { const x = 3.4 - ((y - 1) / 13.6) * 0.8; k.rod([x, y, 1.33], [x, y + 0.3, 1.32], 0.58, { seg: 10, paint: 'dark' }); }
    each(5, (i) => { const a = 0.3 + i * 1.26, y = 7.4 + (i % 3) * 3.3, r = y > 12 ? 2.2 : 2.75 - (y - 7.4) * 0.1; k.box([0.5, 0.8, 0.1], onRing(a, r, y), { paint: 'soot', both: false, cut: 0, rot: [0, Math.PI / 2 - a, 0] }); });
  },
  /** The kiln beside it, a wide head on a waist. */
  kiln(k) {
    round(k, TOWERS.kiln, [[-7, 'dark'], [0.8, 'body'], [3, 'accent'], [3.5, 'body'], [9.5, 'dark'], [12, 'body'], [13, 'accent'], [13.5, 'body'], [14.6, 'dark'], [16, 'dark']], [[16, 1.35, 'soot'], [15.2, 1.2, 'soot'], [15.2, 0.01, 'soot']]);
    each(10, (i) => { const a = (i / 10) * TAU; k.rod(onRing(a, 2.24, 9.6), onRing(a, 3.02, 12), 0.12, { seg: 4, paint: 'metal' }); });
    each(8, (i) => { const a = (i / 8) * TAU + 0.2; k.box([0.7, 0.55, 0.1], onRing(a, 3.0, 12.5), { paint: 'soot', both: false, cut: 0, rot: [0, Math.PI / 2 - a, 0] }); });
    gallery(k, 6.4, radiusOf(TOWERS.kiln, 6.4) + 0.27);
    k.rod([-2.1, 1, -2.1], [-1.7, 10.2, -1.7], 0.4, { seg: 10, paint: 'metal' });
  },
  /** What is left of a third: its wall torn off in steps. */
  stump(k) {
    round(k, TOWERS.stump, [[-7, 'dark'], [0.7, 'body'], [2, 'accent'], [2.5, 'body'], [4.6, 'body']], [[4.6, 1.5, 'soot'], [4.2, 1.5, 'soot'], [4.2, 0.01, 'soot']]);
    TORN_WALL.forEach((h, i) => { const a = (i / 9) * TAU; k.box([1.45, h, 0.5], onRing(a, 1.76, 4.6 + h / 2), { paint: i % 4 ? 'body' : 'patch', both: false, rot: [0, Math.PI / 2 - a, 0] }); });
  },
  /** A length of the chain bridge along -Z, a unit long before it is stretched: a link flat and a link on edge either side, the deck hung under them. */
  span(k) {
    chains(k);
    for (const s of [-1, 1]) k.rod([s * 1.25, 0, -0.5], [s * 1.15, -1.6, -0.5], 0.06, { seg: 5, paint: 'metal' });
    k.box([2.3, 0.2, 0.96], [0, -1.7, -0.5], { paint: 'body', both: false, cut: 0.03 });
    for (const s of [-1, 1]) k.box([0.22, 0.34, 0.98], [s * 1.1, -1.66, -0.5], { paint: 'accent', both: false, cut: 0.03 });
  },
  /** One whose deck has fallen. */
  bare(k) { chains(k); },

  wall(k) {
    wall(k, DAM.H);
    for (const s of [-1, 1]) k.box([WALL_WIDE, 0.45, 0.16], [0, DAM.H + 0.2, s * 0.76], { paint: 'body', both: false, cut: 0.03 }); // the walk along its top
    k.box([0.5, 0.7, 0.2], [0, 9.6, -DAM.half(9.6) - 0.02], { paint: 'soot', both: false, cut: 0 }); // a drain
  },
  /** The lengths under the gate, as far up as the sill the lava runs over. */
  sluice(k) {
    for (const i of [-1, 0, 1]) k.place([Math.sin(i * DAM.step) * DAM.R, 0, DAM.R - Math.cos(i * DAM.step) * DAM.R], 1, () => wall(k, DAM.sill, -i * DAM.step));
  },
  /** A buttress against its face. */
  buttress(k) {
    const face = (y) => -DAM.half(y), rows = [[-7, 3.2], [-2.5, 2.5], [2, 1.7], [6.5, 1.0], [10.2, 0.45]];
    for (let i = 1; i < rows.length; i++) {
      const [[y0, o0], [y1, o1]] = [rows[i - 1], rows[i]], z = (y, o) => face(y) - o;
      k.sheet([[y0, 0.3], [y0, z(y0, o0)], [y1, z(y1, o1)], [y1, 0.3]], 0, 1.2, { paint: i % 2 ? 'patch' : 'body', edge: i % 2 ? 'patch' : 'body', cut: 0.06, rot: [0, 0, Math.PI / 2] });
    }
  },
  /** One of the two houses its gate was worked from. */
  gatehouse(k) {
    k.box([2.0, 6.4, 2.5], [0, 12.6, 0], { paint: 'body', both: false });
    k.box([2.12, 0.5, 2.62], [0, 13.4, 0], { paint: 'accent', both: false });
    k.box([2.6, 0.9, 3.2], [0, 16.3, 0], { paint: 'dark', both: false });
    slits(k, [-0.5, 14.8, -1.27], [0.5, 14.8, -1.27], 2, 0.4, 0.8, Math.PI / 2);
    slits(k, [1.02, 14.8, -0.6], [1.02, 14.8, 0.6], 2, 0.4, 0.8, 0, true);
  },
  /** The beam the gate hung from, and the gate jammed crooked under it. */
  gate(k) {
    k.box([6.8, 0.9, 1.2], [0, 16.2, 0], { paint: 'body', both: false });
    k.box([1.6, 0.8, 1.5], [0, 16.4, 0], { paint: 'accent', both: false });
    const o = { both: false, rot: [0, 0, 0.12] };
    k.box([4.4, 3.4, 0.36], [0, 12.8, -0.3], { paint: 'accent', ...o });
    each(4, (i) => k.box([4.5, 0.24, 0.5], [0.12 * (1.4 - i * 0.95) * -1, 12.8 - 1.4 + i * 0.95, -0.34], { paint: 'dark', ...o }));
    k.rod([-1.5, 14.2, -0.3], [-1.5, 16.2, -0.1], 0.08, { seg: 5, paint: 'metal' });
    k.rod([1.5, 14.6, -0.3], [1.5, 16.2, -0.1], 0.08, { seg: 5, paint: 'metal' });
  },
};

function chains(k) {
  for (const s of [-1, 1]) for (const [z, flat] of [[-0.25, true], [-0.75, false]]) {
    const w = 0.24, [dx, dy] = flat ? [w, 0] : [0, w], x = s * 1.25;
    for (const q of [-1, 1]) k.box([0.16, 0.16, 0.5], [x + dx * q, dy * q, z], { paint: 'metal', both: false, ...PLAIN });
    for (const q of [-0.26, 0.26]) k.box(flat ? [0.62, 0.16, 0.1] : [0.16, 0.62, 0.1], [x, 0, z + q], { paint: 'dark', both: false, ...PLAIN });
  }
}
