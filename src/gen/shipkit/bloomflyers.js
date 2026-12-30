// The Bloom's middle-sized flyers (sim/bloomflyers.js says what each does), after the drawing the owner chose (docs/mockups/bloom-army/sky.js):
// each is grown, not built: a few great parts that hang a little apart, held by the light between them, their thick plates lapping to pointed
// lips and hooked down their edges, acid light burning out from under every one; dark cords within, and an eye. None has a head, a limb, a wing or a tail.
// Each is drawn about its own middle in the drawing's own measures (-z ahead) and stood at its true size by FIT: 11.3 long, 1.2 times a gunboat.
// `state.act` (0 to 1): what it is about to do; `state.kick`: how far its shot has thrown it back; `state.turrets`: the gunner's guns; `state.time`: its shells rise and settle.
import { Matrix4, Vector3 } from 'three';
import { BONE, DARK, HORN, IVORY, LIGHT, PLUM, TAU, hash, mix, shellwork, unit } from './shellparts.js';
import { restOf } from '../../sim/pivots.js';

const { sin, cos, PI, max, min } = Math, DEG = PI / 180, MAGENTA = 'flesh';
/** How large each stands, of what it is drawn at here, and its middling plate's width there: what its bone's lines are measured by. */
const FIT = Object.freeze({ striker: 0.1333, gunner: 0.1241, shutter: 0.157 }), PLATE = Object.freeze({ striker: 7.2, gunner: 7.6, shutter: 8 }); // (a shutter is round, so it is shorter than the others: to the eye it is as big)
/** The middling plate's width of each at its true size (render/raiderlook.js). */
export const FLYER_PLATE = Object.freeze(Object.fromEntries(Object.keys(FIT).map((id) => [id, FIT[id] * PLATE[id]])));

/** Where a striker's shot leaves it. */
export const STRIKER_MOUTH = Object.freeze([0, 0, -4.9]);
/**
 * A gunner's three twin guns: `at` the ball each turns on, how far out its muzzles are (`out`), how far off its middle each barrel (`apart`), and its arc:
 * one on its back that goes most of the way round, one in the bow of its longer hull, one that looks out of its right flank. So nothing covers its belly or its left side.
 */
export const GUNNER_GUNS = Object.freeze([
  { at: [0.31, 2.16, 0.25], out: 2.7, apart: 0.45, yaw: [-105 * DEG, 105 * DEG], pitch: [-8 * DEG, 80 * DEG] },
  { at: [-1.55, -0.06, -3.85], out: 2.32, apart: 0.39, yaw: [-40 * DEG, 72 * DEG], pitch: [-25 * DEG, 50 * DEG] },
  { at: [3.15, -0.25, 0.43], out: 2.32, apart: 0.39, face: [0.8, 0, -0.6], yaw: [-80 * DEG, 80 * DEG], pitch: [-25 * DEG, 50 * DEG] },
].map(Object.freeze));

const add = (a, b, q = 1) => a.map((v, i) => v + b[i] * q), list = (n, f) => Array.from({ length: n }, (_, i) => f(i));
const breath = (s, k = 0) => sin((s.time ?? 0) * 1.3 + k);
/** `draw(s)`, a flyer in the drawing's measures, into a kit whose unit is the world's; `s.slides`, `s.moving`'s slide in those measures; `s.fire`, a drive's mouth. */
const flyer = (id, draw) => (k) => {
  const q = FIT[id], s = shellwork(k, { size: PLATE[id], unit: 1 / q });
  const slides = (by, inside, name) => s.moving([0, 0, 0], [0, 1, 0], (state) => ({ slide: by(state).map((v) => v * q) }), inside, name && { name });
  const fire = (at, r) => k.engines.push([...at.map((v) => v * q), r * q, r * q, -1]);
  s.within(new Matrix4().makeScale(q, q, q), () => draw({ ...s, slides, fire, q }));
};

/** Part of a tube about [`x`, `y`]: `r(v)` its radius, from angle `a0` to `a1` (degrees, 0 its right, 90 its top), from `z0` to `z1`, its two ends cut aslant by `skew`, wound round it by `twist`; `tall`: how much higher than wide. */
const tube = ([x, y], r, [a0, a1], [z0, z1], { skew = 0, tall = 1, twist = 0 } = {}) => (u, v, up) => { const a = (mix(a0, a1, u) + twist * v) * DEG, q = r(min(1, max(0, v))) + up; return [x + cos(a) * q, y + sin(a) * q * tall, mix(z0, z1, v) + skew * (u - 0.5)]; };
/** A sliver of light along `pts`, `w` wide at its middle and nothing at its ends. */
const sliver = (s, pts, w, side, flow) => s.horn(pts, [[0.02, 0.02], [w, 0.28], [w * 0.8, 0.28], [0.02, 0.02]], { side, n: 3, rows: 2, paint: LIGHT, tip: null, flow });

/**
 * One great piece of shell, grown: `S(u, v, lift)` where it lies. Under it burns a light; over that lap thick plates, each lifting to a pointed lip that
 * stands over the next, a plum leaf under some of them, and here and there a hook at an edge. `runs` ([[from v, to v, how many]]): which way they lap, `hook` how long a hook
 * is, `lift` how far a lip stands off, `plum` which plates have a leaf, `salt` what makes it unlike the next; `t` thick; `rows` the steps along a plate, `lit` those of the light under it; `tips` (false): no hooks on the last plate of a run. `flow`: its place in the run of light.
 */
function shell(s, S, { t = 1.6, nu = 4, rows = 2, runs = [[0, 1, 3]], hook = 3, lift = 1.5, plum = [0, 2], salt = 1, flow = [0, 1], tips = true, lit = 2 } = {}) {
  const way = (P, u = 0.5, v = 0.5) => add(P(u, v, 1), P(u, v, 0), -1), h = (i, j = 0) => hash(i * 7.3 + salt, j + salt * 3.1);
  s.plate((u, v) => S(mix(0.05, 0.95, u), mix(0.03, 0.97, v), -0.7), { thin: true, nu, nv: lit, out: way(S), flow, paint: LIGHT });
  let n = 0;
  for (const [v0, v1, count] of runs) for (let i = 0; i < count; i++, n++) {
    const a = mix(v0, v1, i / count), step = (v1 - v0) / count, last = i === count - 1, lean = 0.5 * (h(n, 5) - 0.5), thin = [0.05 * h(n, 6), 1 - 0.05 * h(n, 7)], tall = lift * (0.75 + 0.5 * h(n, 8)), from = i ? 0.24 : 0, leaf = plum.includes(n);
    const P = (u, w, up = 0) => { const x = 2 * u - 1, tip = 1 - min(1, Math.abs(x - lean) / (1 + Math.abs(lean))) ** 1.4; return S(mix(...thin, u), a + step * (from + w * ((last ? 0.92 : 0.84) - from + (last ? 0.18 : 0.5) * tip)), tall * w ** 1.6 + 0.8 * max(0, 1 - Math.abs(x)) ** 1.5 * (0.4 + 0.6 * w) + up); }, face = way(P);
    s.plate((u, w) => P(u, w), { t: t * 0.8, nu, nv: rows, bevel: 0.08, out: face, flow: [mix(...flow, a), mix(...flow, a + step)], paint: (u, w) => (leaf && w > 0.7 ? MAGENTA : (n + salt) % 2 ? BONE : IVORY) });
    if (leaf) s.plate((u, w) => P(mix(0.09, 0.93, u), mix(0.62, 1.22 + 0.1 * h(n, 9), w), -t * 0.75 - 0.5 * w), { thin: true, nu: 3, nv: 1, out: face, flow: mix(...flow, a + step), paint: PLUM });
    if (hook && (tips || !last)) for (const k of [0, 1]) if (h(n, k + 11) < 0.42) {
      const w = 0.55 + 0.4 * h(n, k + 14), q = hook * (1.15 + 0.7 * h(n, k + 17)), p = P(k, w, -0.5), far = unit(way(P, k, w)), on = unit(add(P(k, 1), P(k, 0.7), -1)), side = unit(add(P(k, w), P(k ? 0.8 : 0.2, w), -1)), go = (x, y, z) => p.map((o, m) => o + q * (side[m] * x + far[m] * y + on[m] * z));
      s.horn([go(-0.7, -0.05, -0.7), go(0.08, 0.3, 0.05), go(0.4, 0.4, 0.8), go(0.26, 0.16, 1.7)], [[0.42 * q, 0.2 * q], [0.5 * q, 0.32 * q], [0.28 * q, 0.2 * q], [0.01, 0.01]], { side: far, n: 4, rows: 3, flow: mix(...flow, a) });
    }
  }
}
/** What is within: a thick dark cord from `a` to `b`, `r0` thick there and `r1` here; `lit` slivers of light break out of it, winding along it. */
function trunk(s, a, b, r0, r1 = r0, { lit = 4, n = 8, salt = r0 } = {}) {
  const w = add(b, a, -1), L = Math.hypot(...w), k = w.map((x) => x / L), side = Math.abs(k[1]) > 0.9 ? [1, 0, 0] : unit([k[2], 0, -k[0]]), up = [k[1] * side[2] - k[2] * side[1], k[2] * side[0] - k[0] * side[2], k[0] * side[1] - k[1] * side[0]];
  s.horn([a, b], [[r0, r0], [r1, r1]], { side, n, rows: 1, tip: null, paint: DARK });
  if (s.fine) for (let i = 0; i < lit; i++) { // (far off they are finer than a pixel, as every other spur of a growth is)
    const g = ((i + 0.6 * hash(i, salt)) / lit) * TAU, v0 = 0.45 * hash(i + 2, salt), v1 = min(0.98, v0 + 0.4 + 0.3 * hash(i + 5, salt));
    const P = (q) => { const v = mix(v0, v1, q), c = g + 1.1 * q, r = mix(r0, r1, v) * 0.94; return a.map((x, m) => x + k[m] * L * v + (side[m] * cos(c) + up[m] * sin(c)) * r); };
    sliver(s, [P(0), P(0.33), P(0.66), P(1)], min(r0, r1) * 0.42, side.map((x, m) => -x * sin(g + 0.5) + up[m] * cos(g + 0.5)), 0.4 + 0.1 * i);
  }
}
/** Growth where two parts meet: short stout spurs of horn about `at`, `r` wide, leaning out along `way`. */
function growth(s, at, way, r, n = 6, salt = r) {
  const side = Math.abs(way[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0], o = [way[1] * side[2] - way[2] * side[1], way[2] * side[0] - way[0] * side[2], way[0] * side[1] - way[1] * side[0]];
  for (let i = 0; i < n; i += s.fine ? 1 : 2) {
    const g = ((i + 0.6 * hash(i, salt)) / n) * TAU, k = 0.75 + 0.6 * hash(i + 3, salt), p = (q, d) => at.map((x, m) => x + (side[m] * cos(g) + o[m] * sin(g)) * q * r + way[m] * d * r * k);
    s.horn([p(0.25, -0.6), p(1.22, 0.25), p(0.98, 1.0)], [[0.42 * r, 0.3 * r], [0.32 * r, 0.24 * r], [0.02, 0.02]], { side: way, n: 4, rows: 2, paint: i % 3 === 1 ? PLUM : HORN, tip: null });
  }
}
/** An eye at `at`, `r` wide, looking -z: a ball of light in two heavy lids and a cowl of shell behind, a dark thread down it. */
function eye(s, at, r) {
  const on = (a, e, g) => [at[0] + sin(a) * cos(e) * g, at[1] + sin(e) * g, at[2] - cos(a) * cos(e) * g];
  s.plate((u, v) => on(PI + (2 * u - 1) * 1.5, mix(-1.15, 1.25, v), r * (1.2 + 0.1 * (1 - Math.abs(2 * u - 1)))), { t: r * 0.12, nu: 4, nv: 2, out: [0, 0, 1] });
  s.core(at, [r, r, r], { nu: 10, nv: 6, flow: 0.6 });
  s.horn([[0.1, -0.62, -0.82], [0, 0, -1.03], [-0.08, 0.6, -0.84]].map((p) => add(at, p, r)), [[0.02, 0.02], [0.17 * r, 0.05 * r], [0.02, 0.02]], { n: 4, rows: 4, paint: DARK, tip: null });
  for (const [k, q, wide] of [[1, 1.16, 1.0], [-1, 1.12, 0.9]]) for (const [e0, e1, up] of [[0.2, 0.95, 0], [0.62, 1.5, 0.12]]) s.plate((u, v) => { const a = (2 * u - 1) * 1.75 * wide, e = k * (mix(e0, e1, v) + 0.16 * (1 - v) * Math.abs(2 * u - 1) ** 2 * (up ? 0 : -1)); return on(a, e, r * (q + up * (1 - v))); }, { t: r * 0.09, nu: 4, nv: 1, out: [0, k, -1] });
}
/** What drives it: a lit throat `r` wide shut by `n` curved blades of shell, the fire out between them, at `at` and facing astern (+z). */
function iris(s, at, r, n) {
  s.core(add(at, [0, 0, -2.2]), [r * 0.9, r * 0.9, 1.4], { nu: 10, nv: 4, flow: 0.1 });
  for (let i = 0; i < n; i++) s.plate((u, v) => { const a = ((i + mix(0, 0.86, u)) / n) * TAU + 1.15 * v, q = r * mix(1.0, 0.16, v); return [at[0] + cos(a) * q, at[1] + sin(a) * q, at[2] + 0.2 + 1.5 * u + r * 0.16 * v]; }, { t: 0.4, nu: 2, nv: 2, out: [0, 0, 1], paint: i % 3 === 1 ? PLUM : BONE });
  growth(s, add(at, [0, 0, -1]), [0, 0, 1], r * 0.98, n + 1);
  s.fire(add(at, [0, 0, 1]), r * 0.7);
}
/** A muzzle's collar of metal about `at`, facing -z, `r` wide and `long`, light in its throat. */
function mouth(s, [x, y, z], r, long, n) {
  s.horn([[x, y, z + long], [x, y, z]], [[r * 0.86, r * 0.86], [r, r]], { n, rows: 1, paint: HORN, tip: null });
  s.core([x, y, z + 0.2 * long], [r * 0.92, r * 0.92, 0.12 * long], { nu: n, nv: 4, flow: 1 });
}

// ---------- the striker: three unlike collars of shell in line round one bore, and a long blade that binds them ----------
const collar = (s, r, z, spans, { skew = 5, salt, plum = [0, 1], ...more }) => spans.forEach(([a0, a1, dz = 0], i) => shell(s, tube([0, 0], r, [a0, a1], [z[0] + dz, z[1] + dz], { skew }), { nu: max(3, Math.round((a1 - a0) / 40)), t: 2.0, ...more, salt: salt + i * 5, plum: i ? [0] : plum }));
const EYE = [-6.4, 8.9, -15];
/** Its three collars and its bore move, all along the one line: `act` draws the collars apart as it fills, and they clap shut as it fires; `kick` runs the bore back. */
function strikerParts(s) {
  s.slides((t) => [0, 0, 3.4 * t.act + 0.3 * breath(t)], () => {
    collar(s, (v) => 11.4 + 1.6 * sin(PI * v) - 2.4 * v, [27, 8], [[-20, 176], [190, 326, -2.4]], { runs: [[1, 0, 2]], flow: [0, 0.3], salt: 11 });
    iris(s, [0, 0, 24.6], 8.6, 5);
    trunk(s, [0, 0, 8], [0, 0, 20], 5.4, 7.2);
  });
  s.slides((t) => [0, 0, 0.4 * t.act], () => {
    collar(s, (v) => 8.6 + 1.2 * sin(PI * v), [6, -8], [[36, 250], [264, 384, 1.8]], { skew: -6, runs: [[1, 0, 1]], salt: 17, plum: [0], flow: [0.35, 0.6] });
    growth(s, [cos(4.45) * 9, sin(4.45) * 9, -1], [cos(4.45), sin(4.45), 0], 2.4, 4);
  });
  s.slides((t) => [0, 0, -4.2 * t.act - 0.35 * breath(t)], () => {
    collar(s, (v) => 8.4 + 3.4 * v ** 1.7, [-11.5, -33], [[-52, 128, -2.5], [142, 294]], { skew: 6, runs: [[0, 1, 2]], hook: 3.4, flow: [0.65, 1], salt: 19 });
    growth(s, add(EYE, [0, -1.4, 0.6]), [-0.4, 0.9, 0], 3.7, 6);
    s.moving(EYE, [0, 1, 0], (t) => ({ turn: 0.5 * t.yaw }), () => eye(s, EYE, 3.8)); // it looks where it is turning
  });
  s.slides((t) => [0, 0, 5 * t.kick], () => { // the bore: a dark cord, light breaking out of it in every gap, three long horns closing on its mouth
    trunk(s, [0, 0, 14], [0, 0, -27], 4.3, 3.2, { lit: 5 });
    for (let i = 0; i < 4; i++) { const a = (i / 4 + 0.1) * TAU, p = (z, q) => [cos(a + z * 0.02) * q, sin(a + z * 0.02) * q, z]; s.horn([p(12, 5), p(0, 6.4), p(-16, 5.4)], [[0.3, 0.3], [0.7, 0.6], [0.2, 0.2]], { side: [0, 1, 0], n: 4, rows: 4, paint: i % 2 ? HORN : LIGHT, tip: null }); }
    for (let i = 0; i < 3; i++) { const a = (i / 3 + 0.16) * TAU, p = (q, z) => [cos(a) * q, sin(a) * q, z]; s.horn([p(3.2, -18), p(5.4, -24), p(4.9, -29), p(3.0, -33.5)], [[1.2, 0.9], [1.5, 1.0], [0.9, 0.7], [0.02, 0.02]], { side: [-sin(a), cos(a), 0], n: 5, rows: 4, flow: 1 }); }
    mouth(s, [0, 0, -29.4], 4.6, 3, 12);
  });
  // The blade: one long curve from astern of the drive to beyond the muzzle, under and to one side.
  shell(s, (u, v, up) => { const a = (232 + mix(-25, 25, u) * (1 - 0.45 * v) - 14 * v) * DEG, r = 15.6 + up + 1.8 * sin(PI * v) - 1.2 * v; return [cos(a) * r, sin(a) * r, mix(33, -40, v) + 9 * (u - 0.5)]; }, { t: 2.0, nu: 4, runs: [[1, 0, 4]], plum: [1, 3], hook: 3.0, salt: 23 });
}

// ---------- the gunner: two unlike hulls side by side, a broad back of shell over both, three great guns that swing ----------
/** Its guns, in the drawing's measures: how large each is. One stands on its back, one fills the bow of the longer hull, one looks out of the flank of the other. */
const SIZES = [1.4, 1.2, 1.2];
/** Gun `i` about its own turning point, looking -z: an eye between heavy lids, a barrel either side of its slit, each a dark cord held in claws of horn. */
function gun(s) {
  s.core([0, 0, 0], [4.2, 4.2, 4.2], { nu: 10, nv: 6 });
  for (const [a0, a1, q, salt] of [[10, 170, 5.4, 31], [198, 342, 5.0, 32]]) shell(s, (u, v, up) => { const a = mix(a0, a1, u) * DEG, e = mix(-0.8, 0.95, v) * PI * 0.5, r = q + up * 0.7; return [cos(a) * cos(e) * r * 1.14, sin(a) * cos(e) * r, sin(e) * r * 1.1]; }, { t: 0.7, nu: 3, runs: [[0, 1, 1]], plum: [salt - 32], hook: 1.7, lift: 0.9, salt, flow: [0.5, 0.5] });
  for (const k of [-1, 1]) {
    const p = (z, x = 0, y = 0) => [k * 2.7 + x, y, z];
    trunk(s, p(-2.5), p(-13.6), 2.2, 1.8, { n: 6, lit: 2, salt: k + 4 });
    mouth(s, p(-15.6), 2.6, 3.2, 8);
    for (const [a, far, w] of [[1.5, -13.2, 1.4], [3.7, -10.6, 1.2], [5.6, -11.8, 1.2]]) { const g = k > 0 ? a : PI - a, x = cos(g), y = sin(g); s.horn([p(-2.2, x * 1.9, y * 1.9), p(-6, x * 2.7, y * 2.7), p(mix(-6, far, 0.6), x * 2.35, y * 2.35), p(far, x * 1.9, y * 1.9)], [[w, 0.7], [w * 1.1, 0.75], [w * 0.7, 0.5], [0.02, 0.02]], { side: [-y, x, 0], n: 3, rows: 3 }); }
  }
}
const LEFT = [-12.5, -0.5], RIGHT = [12.5, -2.5];
const hull = (s, mid, r, spans, z, { skew = 5, ...more }) => spans.forEach(([a0, a1, dz], i) => shell(s, tube(mid, r, [a0, a1], [z[0] + dz, z[1] + dz], { tall: 0.86, skew }), { t: 1.7, nu: max(3, Math.round((a1 - a0) / 45)), ...more, salt: more.salt + 3 * i, plum: [0] }));
function gunnerParts(s) {
  // Within, and what its guns turn in: dark cords, the light between the two hulls, the fires it flies by.
  trunk(s, [...LEFT, 22], [...LEFT, -28], 7.8, 6.2, { lit: 4 }); iris(s, [...LEFT, 25], 7.0, 4); growth(s, [...LEFT, -25.5], [0, 0, -1], 5.8, 6, 3);
  trunk(s, [...RIGHT, 28], [...RIGHT, -21], 8.8, 5.4, { lit: 4 }); iris(s, [...RIGHT, 31], 8.8, 5);
  for (const [z, r] of [[-9, 1.2], [-1, 0.8], [12, 1.3], [20, 0.9]]) s.horn([[-7, -0.8, z], [6, -2.5, z + 1.6]], [[r, r], [r, r]], { side: [0, 0, 1], n: 6, rows: 1, paint: LIGHT, tip: null, flow: 0.5 });
  trunk(s, [2.5, 9.5, 2], [2.5, 14.6, 2], 7.0, 4.9, { lit: 3 }); growth(s, [2.5, 12.8, 2], [0, 1, 0], 6.0, 7, 5); trunk(s, [17, -2.3, 2.6], [23.4, -2.1, 3.2], 6.0, 4.0, { lit: 3 }); growth(s, [21.6, -2.2, 3], [1, 0, 0], 4.6, 5, 7);
  s.slides((t) => [-0.3 * breath(t), 0, 0.3 * breath(t)], () => { // the longer hull's shell: three collars, the first a socket for its gun
    hull(s, LEFT, (v) => 11.8 + 0.9 * sin(PI * v) - 2.6 * v * v, [[-30, 166, 0], [178, 322, -2]], [-14, -33], { runs: [[0, 1, 2]], hook: 3.2, salt: 41, flow: [0.6, 1] });
    hull(s, LEFT, (v) => 11.9 + 0.8 * sin(PI * v), [[52, 236, 0], [248, 330, 2]], [8, -13], { runs: [[1, 0, 1]], skew: -6, salt: 47, flow: [0.3, 0.6] });
    hull(s, LEFT, (v) => 8.6 + 3.2 * v ** 0.7, [[40, 210, 0], [222, 400, 2]], [28, 9], { runs: [[1, 0, 2]], salt: 53, flow: [0, 0.3] });
  });
  s.slides((t) => [0.35 * breath(t, 2), 0, 0], () => { // the other's: shorter, thicker, set further astern, closing ahead in hooks
    hull(s, RIGHT, (v) => 13.2 * (1 - 0.46 * v ** 2.4), [[-128, 24, 0], [38, 168, 3]], [-2, -23], { runs: [[0, 1, 2]], hook: 3.2, salt: 59, flow: [0.6, 1] });
    hull(s, RIGHT, (v) => 10.2 + 3.2 * sin(PI * (0.1 + 0.6 * v)), [[14, 172, 0], [186, 352, -3]], [34, 7], { runs: [[1, 0, 2]], salt: 61, flow: [0, 0.5] });
  });
  s.slides((t) => [0, 0.4 * breath(t, 4), 0], () => shell(s, (u, v, up) => { const x = mix(-25, 27, u), z = mix(-13, 19, v) + 5 * (2 * u - 1) + 5 * (2 * u - 1) ** 2; return [x + up * x * 0.02, 13.8 - 0.0145 * (x - 1.5) ** 2 - 0.0095 * (z - 3) ** 2 + up, z]; }, { t: 1.9, nu: 6, runs: [[0, 1, 2]], hook: 4.0, salt: 67, flow: [1, 0] })); // one broad back over both, lower on its left
  GUNNER_GUNS.forEach((pivot, i) => {
    const at = pivot.at.map((v) => v / s.q), size = SIZES[i], stand = new Matrix4().compose(new Vector3(...at), restOf(pivot), new Vector3(size, size, size));
    s.within(stand, () => s.moving([0, 0, 0], [0, 1, 0], (t) => ({ turn: t.turrets[i].yaw }), () => s.moving([0, 0, 0], [1, 0, 0], (t) => ({ turn: t.turrets[i].pitch, slide: back(pivot, t.turrets[i].kick * 1.8 * s.q) }), () => gun(s))));
  });
}
/** How far a gun runs back along the way it looks at rest. */
const back = ({ face = [0, 0, -1] }, by) => face.map((v) => -v * by);

// ---------- the shutter: three unlike blades nested about a lit eye, each hung at its two ends, laid over each other on the side it faces ----------
/** Blade `i`: how far out it hangs, how it is rolled about the way it faces, how far its two ends run astern, half its width there (degrees), how far it swings open. */
const BLADES = [{ r: 25, roll: -26, tails: [14, 5], wide: 24, opens: 86 }, { r: 19.6, roll: 98, tails: [5, 8.5], wide: 28, opens: 78 }, { r: 14.8, roll: 222, tails: [6, 3], wide: 36, opens: 74 }];
const WEAR = [{ hook: 2.5, lift: 2.0, salt: 2, tips: false }, { hook: 2.2, lift: 1.4, salt: 3, runs: [[0.51, 0, 2], [0.53, 1, 2]], plum: [0, 3] }, { hook: 2.0, lift: 1.2, salt: 4, runs: [[0.49, 0, 1], [0.51, 1, 2]], plum: [1] }];
/** A blade in its own frame: a band from astern on its left (v 0), round ahead of the core, to astern on its right; its plates lap from its middle toward either end. */
function blade(s, { r, tails: [ta, tb], wide }, more) {
  const arc = PI * r, L = ta + arc + tb, mid = (ta + arc * 0.52) / L;
  shell(s, (u, v, up) => {
    const d = v * L - ta, on = max(0, -d, d - arc), side = d < arc / 2 ? -1 : 1, a = (min(arc, max(0, d)) / arc - 0.5) * PI, end = on / (side < 0 ? ta : tb), q = r + up;
    const w = wide * DEG * (0.52 + 0.48 * max(0, cos(a)) ** 1.5) * max(0.12, 1 - 0.82 * end ** 1.4), f = w * (2 * u - 1) + 0.22 * sin(a * 1.6) + (side < 0 ? 0.24 : -0.1) * end;
    return on ? [side * cos(f) * (q + on * 0.1), sin(f) * q, on] : [sin(a) * cos(f) * q, sin(f) * q, -cos(a) * cos(f) * q];
  }, { nu: 5, rows: 4, lit: 8, runs: [[mid - 0.02, 0, 2], [mid + 0.02, 1, 3]], plum: [1, 3], ...more });
}
/** Its three blades swing, each about the line through its own two ends, and as each is nested in the next none can touch another: laid over each other ahead, or (`state.kick`, how far it is open) up, aside and under, the eye bare. `state.act`: how full it is. */
function shutterParts(s) {
  // Its back, grown round the fire it flies by, and the strands of light its blades hang by.
  for (const [a0, a1, z0, z1, q, salt] of [[24, 150, 3, 25, 11.4, 5], [168, 262, 2, 20, 10.6, 6], [278, 376, 4, 29, 11.0, 7]]) shell(s, tube([0, 0], (v) => q * (0.86 + 0.3 * sin(PI * (0.2 + 0.6 * v))), [a0, a1], [z0, z1], { skew: 5, twist: 26 }), { t: 1.2, nu: 4, runs: [[0, 1, 2]], plum: [salt === 6 ? 0 : 9], hook: 2.4, salt, flow: [0.6, 0] });
  trunk(s, [0, 0, 5.5], [0, 0, 17], 4.6, 8.0, { lit: 5 }); iris(s, [0, 0, 19], 8.4, 5);
  for (const { r, roll } of BLADES) for (const k of [-1, 1]) { const c = cos(roll * DEG) * k, n = sin(roll * DEG) * k; s.horn([[c * 6, n * 6, 6], [c * (r - 1), n * (r - 1), 0]], [[0.9, 0.9], [0.9, 0.9]], { side: [0, 0, 1], n: 6, rows: 1, paint: LIGHT, tip: null, flow: 0.5 }); growth(s, [c * (r - 3.4), n * (r - 3.4), 0.5], [c, n, 0], 1.9, 4); }
  s.moving([0, 0, 0], [0, 1, 0], (t) => ({ turn: 0.6 * t.yaw }), () => eye(s, [0, 0, 0], 7.8)); // it looks where it is turning
  BLADES.forEach((b, i) => s.within(new Matrix4().makeRotationZ(b.roll * DEG), () => s.moving([0, 0, 0], [1, 0, 0], (t) => ({ turn: (b.opens * t.kick + 2.2 * breath(t) * (1 - t.kick) * (i - 1.4)) * DEG }), () => blade(s, b, WEAR[i]))));
}

/** What each is drawn by, into a kit whose unit is the world's. */
export const FLYERS = Object.freeze({ striker: flyer('striker', strikerParts), gunner: flyer('gunner', gunnerParts), shutter: flyer('shutter', shutterParts) });
