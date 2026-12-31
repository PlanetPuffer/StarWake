// The Bloom's sky guard, drawn into the kit in shell (shellparts.js; drawn first, and chosen, in docs/mockups/bloom-army/otherworld.js, 'A sky guard'): one thick gun, wound of unlike shells about a light and
// pointing where it fires, on an axle between two unlike half rings, over a drum it rolls on whose three shells lie round a lit core.
//
// Drawn as the bodies it moves as, each about what it turns on: the `drum` and its shells, `rind 0` to `rind 2`, about the drum's own axis, GUARD_DRUM over the ground; the `cradle` (the ring its gun turns on), the
// half rings on that, `half 1` and `half -1`, and the `gun` about the gun's axle, GUARD_AXLE over the ground, straight above that; and the `light` that bears the cradle, from 0 to 1 up, stretched between it and the drum. y up, -z ahead, the axles along x, in the world's units.
import { Matrix4 } from 'three';
import { BONE, DARK, HORN, IVORY, LIGHT, PLUM, mix, shellwork } from './shellparts.js';

const { PI, sin, cos } = Math, DEG = PI / 180, SCALE = 1, AXLE = 9.6, DRUM = 2.7, WIDE = 4.3; // the drawing's units to the world's; how high the gun's axle is in it; how far round its drum is out, and half as wide as that is
/** How wide a middling plate of it is, by which its marks are measured (shellcoat.js); how high its gun's axle is and its drum's, which is as far out as it rolls; half as wide as that is. */
export const GUARD_SHELL = 4.6, GUARD_AXLE = AXLE * SCALE, GUARD_DRUM = DRUM * SCALE, GUARD_WIDE = WIDE * SCALE;
/** How far out the drum's core is, on which it stands with its shells off. */
export const GUARD_CORE = (DRUM - 0.85) * SCALE;
/** How far ahead of its axle its gun's mouth is, and how far out its bore is there: no shot of it is wider. */
export const GUARD_MOUTH = 13.2 * SCALE, GUARD_BORE = 1.15 * SCALE;
const inUnits = (draw, far) => (k) => { const s = shellwork(k, { size: GUARD_SHELL }); s.within(new Matrix4().makeScale(SCALE, SCALE, SCALE), () => draw(s, far)); };
const AHEAD = new Matrix4().makeRotationY(PI / 2); // from along x to along the gun

/** Turned about x: `rows` ([[how far out, how far along], ...]) from its left end round its outside to its right one, or on into a bore there; `n` faces round; `paint` one, or one a row, from `j0` to `j1` of its `n` faces round. */
function turned(s, rows, { n = 12, j0 = 0, j1 = n, paint = HORN, flow = 0.5 } = {}) {
  const P = ([r, x], j) => { const a = (j / n) * 2 * PI; return [x, sin(a) * r, -cos(a) * r]; };
  for (let i = 0; i < rows.length - 1; i++) s.faces(Array.from({ length: j1 - j0 }, (_, k) => [P(rows[i], j0 + k), P(rows[i], j0 + k + 1), P(rows[i + 1], j0 + k + 1), P(rows[i + 1], j0 + k)]), Array.isArray(paint) ? paint[i] : paint, flow);
}
/** Of a roller about x at `at`: from `a0` to `a1` round it (degrees, 0 ahead, 90 its top), `R(v)` out, `W(v)` half as wide, its ends aslant by `skew`, its edges lower than its middle by `crown`. */
const rolled = ([x, y, z], [a0, a1], R, W, { skew = 0, crown = 0.25 } = {}) => (u, v, deep = 0) => { const e = 2 * u - 1, a = (mix(a0, a1, v) + skew * e) * DEG, r = R(v) - deep - crown * e * e; return [x + e * W(v), y + sin(a) * r, z - cos(a) * r]; };
/** Of a tube along the gun: from `a0` to `a1` round it (degrees, 0 its right, 90 its top), from `z0` to `z1`. */
const tube = (r, [a0, a1], [z0, z1], skew = 0, y = 0) => (u, v) => { const a = mix(a0, a1, u) * DEG, q = r(v); return [cos(a) * q, y + sin(a) * q, mix(z0, z1, v) + skew * (u - 0.5)]; };

/** Its drum's shells: from where to where round it, how much of its width; how it is painted. */
const RINDS = [[60, 202, 1, 0.4, (u, v) => (v > 0.78 ? PLUM : BONE)], [212, 308, 0.94, 0.4, () => IVORY], [318, 410, 0.98, 0.4, (u, v) => (v < 0.3 ? PLUM : BONE)]];
// `far`: as it is drawn for a distance, its plates without their thickness, fewer faces, the same outline and paint.
const body = (t, far, rest) => ({ ...rest, ...(far ? { thin: true } : { t, bevel: 0.05 }) });
const rind = ([a0, a1, wide, crown, paint]) => (s, far) => {
  const a = ((a0 + a1) / 2) * DEG;
  s.plate(rolled([0, 0, 0], [a0, a1], () => DRUM, () => WIDE * wide, { skew: 5, crown }), body(0.55, far, { nu: far ? 2 : 3, nv: Math.round((a1 - a0) / (far ? 34 : 24)), out: [0, sin(a), -cos(a)], paint }));
};
function drum(s, far) { // its core: dark, three bands of light round it that show between its shells; a deep dark drive in either end, a third of its rim plum, by which it is seen to turn from beside it
  const w = WIDE - 0.3, n = far ? 8 : 10, r = GUARD_CORE / SCALE;
  turned(s, [[r, -w], [r, -2.6], [r, -1.8], [r, -0.4], [r, 0.4], [r, 1.8], [r, 2.6], [r, w]], { n, paint: [DARK, LIGHT, DARK, LIGHT, DARK, LIGHT, DARK] });
  const end = far ? [[r, w], [1.65, w + 0.62], [1.2, w + 0.62], [0.02, w - 0.2]] : [[r, w], [1.78, w], [1.62, w + 0.62], [1.2, w + 0.62], [1.0, w - 0.4], [0.02, w - 0.4]], paint = far ? [HORN, IVORY, DARK] : [DARK, HORN, IVORY, DARK, DARK], third = far ? 3 : 4;
  for (const k of [0, 1]) s.within(new Matrix4().makeRotationY(k * PI), () => { turned(s, end, { n, j1: n - third, paint, flow: 0.8 }); turned(s, end, { n, j0: n - third, paint: paint.map((p) => (p === DARK ? DARK : PLUM)), flow: 0.8 }); });
}
/** One of the two half rings either side of its gun, seen from both sides: light and dark by turns within, as it was drawn. */
function half(s, far, x, [a0, a1], R, W, paint, nv) {
  const P = rolled([x, 0, 0], [a0, a1], R, W, { crown: 0.3 }), a = (a0 + a1) / 2 * DEG, bands = Math.round((2 * nv) / 3);
  s.plate(P, body(0.6, far, { nu: far ? 1 : 3, nv, out: [0, sin(a), -cos(a)], paint }));
  // Within: a band of light to every two of dark, at the same places near and far; far off its lining goes out to the edges, or the shell's own inside would shine past it.
  const lines = (v) => { const i = Math.min(2 * bands - 1, Math.floor(v * 2 * bands + 1e-6)), k = v * 2 * bands - i; return (Math.floor(i / 2) + (i % 2 ? 2 / 3 + k / 3 : (2 / 3) * k)) / bands; }, [u0, v0] = far ? [0, 0] : [0.08, 0.02];
  s.plate((u, v) => P(mix(u0, 1 - u0, u), mix(v0, 1 - v0, lines(v)), far ? 0.12 : 0.66), { nu: 1, nv: 2 * bands, thin: true, out: [0, -sin(a), cos(a)], paint: (u, v) => (Math.floor(v * 2 * bands) % 2 ? LIGHT : DARK) });
}
const side = (k) => (s, far) => { // a half ring, the boss its gun's axle turns in, closed (open, it was taken for a mouth), and the light between them
  if (k > 0) half(s, far, 4.7, [-150, 62], (v) => 4.8 - 0.7 * v ** 3, (v) => mix(1.35, 1.0, v), (u, v) => (v > 0.4 && v < 0.52 ? PLUM : BONE), 9);
  else half(s, far, -4.7, [-52, -232], (v) => 4.8 + 0.9 * v ** 2, (v) => mix(1.2, 1.5, v), (u, v) => (v < 0.16 ? PLUM : BONE), 8);
  const boss = far ? [[1.95, 3.5], [2.1, 5.1], [1.35, 5.6], [0.02, 5.8]] : [[1.95, 3.5], [2.12, 4.2], [2.12, 5.0], [1.75, 5.6], [0.95, 5.65], [0.8, 5.85], [0.02, 5.85]];
  s.within(new Matrix4().makeRotationY(k > 0 ? 0 : PI), () => turned(s, boss, { n: far ? 6 : 10, paint: far ? [HORN, IVORY, BONE] : [DARK, HORN, HORN, BONE, PLUM, IVORY], flow: 0.7 }));
  for (const a of [-1.3, -2.2, 0.4 * k - 0.4]) s.horn([[k * 4.6, sin(a) * 1.7, -cos(a) * 1.7], [k * 4.7, sin(a) * 4.6, -cos(a) * 4.6]], [[0.36, 0.36], [0.36, 0.36]], { n: far ? 3 : 4, rows: 1, paint: LIGHT, tip: null, flow: 0.7 });
};
/** How far under the gun's axle the light that bears the cradle leaves it. */
export const GUARD_BORNE = 3.75 * SCALE;
function cradle(s, far) { // the ring its gun turns on, broken; the dark foot under that, and its arms
  s.plate((u, v) => { const g = mix(-2.9, 0.8, v), r = mix(3.6, 2.7, u); return [sin(g) * r, -3.05, -cos(g) * r]; }, body(0.5, far, { nu: 1, nv: far ? 6 : 10, out: [0, 1, 0], paint: (u, v) => (v > 0.36 && v < 0.5 ? PLUM : BONE) }));
  s.within(new Matrix4().makeRotationZ(PI / 2), () => turned(s, [[0.02, -GUARD_BORNE / SCALE], [2.3, -GUARD_BORNE / SCALE], [2.75, -3.3], [0.02, -3.2]].slice(0, far ? 3 : 4), { n: far ? 6 : 10, paint: DARK, flow: 0.6 }));
  if (!far) for (const k of [1, -1]) s.horn([[k * 2.2, -3.45, 0], [k * 4.5, -4.3, 0]], [[0.34, 0.55], [0.34, 0.55]], { n: 3, rows: 1, paint: DARK, tip: null, flow: 0.6 }); // its arms to the half rings, that bear those
}
const light = (s, far) => s.within(new Matrix4().makeRotationZ(PI / 2), () => turned(s, [[1.5, 0], [1.2, 0.45], [2.1, 1]], { n: far ? 5 : 7, paint: LIGHT, flow: 0.6 }));
function gun(s, far) {
  s.within(AHEAD, () => { // what its shells are wound about, dark, its collars of light; its back end, closed: a stepped cap of bone, a plum band round it, less than its mouth; its bore; the binding at its mouth
    if (far) turned(s, [[0.02, -6.3], [1.15, -5.6], [1.8, -5.2], [1.0, -3.5], [0.95, 2.9], [2.12, 3.25], [0.95, 3.6], [0.95, 7.1], [1.85, 7.45], [0.9, 7.8], [0.85, 9.2]], { n: 6, paint: [BONE, PLUM, LIGHT, DARK, LIGHT, LIGHT, DARK, LIGHT, LIGHT, DARK], flow: 0.4 });
    else turned(s, [[0.02, -6.3], [0.65, -6.2], [1.1, -5.85], [1.2, -5.3], [1.78, -5.2], [1.75, -3.7], [1.0, -3.5], [0.95, 2.9], [2.12, 3.0], [2.12, 3.5], [0.95, 3.6], [0.95, 7.1], [1.85, 7.45], [0.9, 7.8], [0.85, 9.2]], { n: 8, paint: [BONE, BONE, PLUM, BONE, LIGHT, LIGHT, DARK, LIGHT, LIGHT, LIGHT, DARK, LIGHT, LIGHT, DARK], flow: 0.4 });
    turned(s, [[1.62, 12.3], [1.2, 12.3], [1.12, 9.6], [0.42, 9.4], [0.02, 9.2]], { n: far ? 5 : 7, paint: [DARK, DARK, DARK, LIGHT], flow: 1 }); // its bore, dark, and the small light deep in that
    turned(s, [[1.6, 11.2], [2.5, 11.2], [2.5, 11.9], [1.6, 11.9]], { n: far ? 7 : 11, paint: [DARK, HORN, HORN] });
  });
  turned(s, [[1.2, -4.62], [1.2, 4.62]], { n: far ? 5 : 8, paint: DARK });
  const shell = (P, t, nu, nv, rest) => s.plate(P, body(t, far, { nu: far ? Math.ceil(nu / 2) : nu, nv: far ? nv - 1 : nv, ...rest }));
  shell(tube((v) => mix(1.95, 2.6, v), [38, 246], [4.9, 1.6], 0.6), 0.6, 5, 2, { out: [-1, 0.4, 0], flow: [0, 0.3], paint: (u) => (u < 0.18 ? PLUM : BONE) });
  shell(tube((v) => mix(1.85, 2.45, v), [-104, 28], [5.0, 2.0], 0.5), 0.6, 4, 2, { out: [1, -0.7, 0], flow: [0, 0.3], paint: IVORY });
  shell(tube((v) => mix(2.6, 2.2, v), [-28, 208], [-1.9, -6.0], 1.6), 0.6, 7, 3, { out: [0, 1, 0], flow: [0.4, 0.7], paint: (u, v) => (v > 0.7 ? PLUM : BONE) });
  shell(tube((v) => 2.05 - 0.35 * v, [84, 226], [-6.6, -13.2], 1.4, 0.1), 0.5, 5, 2, { out: [-1, 0.4, 0], flow: [0.7, 1], paint: BONE });
  shell(tube((v) => 2.2 - 0.3 * v, [246, 404], [-6.6, -12.6], -1.4, -0.1), 0.5, 5, 3, { out: [0.9, -0.6, 0], flow: [0.6, 1], paint: (u, v) => (v > 0.34 && v < 0.66 ? PLUM : BONE) });
}
const drawn = (far) => Object.freeze({ drum: inUnits(drum, far), ...Object.fromEntries(RINDS.map((a, i) => [`rind ${i}`, inUnits(rind(a), far)])), cradle: inUnits(cradle, far), 'half 1': inUnits(side(1), far), 'half -1': inUnits(side(-1), far), light: inUnits(light, far), gun: inUnits(gun, far) });
/** The bodies it is drawn as, near by and far off. */
export const SKYGUARD = drawn(false), SKYGUARD_FAR = drawn(true);
