// Three ways to sound electric without scratching: each `{ recipes, users, blow }`, in the shape of the game's own
// (src/audio/baked/recipes.js and users.js), to be moved there as they are once one is picked (notes.md).
import { blank, boil, dies, even, falls, filter, mix, noise, press, put, RATE, shape, shock, sub, times } from '../../../src/audio/baked/dsp.js';
import { puff } from '../../../src/audio/baked/layers.js';

const { exp, max, min, PI, sin, tanh } = Math;
/** A gun's entry: as in users.js. */
const use = (recipe, rate = 1, sink = 0, run = null) => ({ recipe, rate, sink, run });
/** One recipe a sound; the EMP's stronger one is longer, as today's is, and so lower. */
const USERS = { arc: use('arc', 1, 0.08), arcburst: use('arcburst'), emp: use('emp', 1, 0.3) };

/** A note that glides: `f` hertz by the second, `fm` how much of a second note, `k` times as high, bends it (by the second too). No noise in it. */
const glide = (seconds, f, loud, { k = 1, fm = () => 0, phase = 0 } = {}) => {
  const x = blank(seconds);
  for (let i = 0, p = phase, q = 0; i < x.length; i++) { const t = i / RATE, hz = f(t); p += (2 * PI * hz) / RATE; q += (2 * PI * hz * k) / RATE; x[i] = sin(p + fm(t) * sin(q)) * loud(t); }
  return x;
};
/** Up over `a` s without a corner, then dying by 60 dB in `t60`. */
const soft = (a, t60) => (t) => (t < a ? sin((PI / 2) * (t / a)) ** 2 : exp((-6.908 * (t - a)) / t60));
/** Pressed together a little and nothing bent: what `dense` is without its drive. */
const held = (x, above = 0.45, ratio = 2) => even(press(even(x), above, ratio, 0.006, 0.12));
/** A swell that is cut short: nothing at 0, full at `to`, gone 12 ms later. */
const swell = (to, power = 2) => (t) => (t < to ? (t / to) ** power : max(0, 1 - (t - to) / 0.012) ** 2);
const PULL = 0.2, BEAT = 0.06, BLOW = PULL + BEAT, EMP = 1.05; // s: the EMP's pull, its beat of nothing, and all of it

// 1. THUNDER: a round crack (pressure, its top taken off), a few softer ones behind it as a long bolt's far parts arrive, and a deep roll.
const clap = (r, t, top) => even(mix(0.07, [even(filter(put(blank(0.07), shock(t), 1), 'low', top, 0.6)), 1], [even(shape(filter(filter(noise(0.07, r), 'low', falls(top, top * 0.12, 0.03), 0.6), 'low', falls(top * 1.5, top * 0.2, 0.03), 0.6), soft(0.001, 0.05))), 0.45]));
const roll = (r, s, from, to, over, t60, a, hz) => even(times(shape(filter(filter(noise(s, r), 'low', falls(from, to, over), 0.7), 'low', falls(from * 1.5, to * 1.5, over), 0.6), soft(a, t60)), boil(s, r, hz, 0.35)));
/** The charge in it: a low chord, a fifth and an octave, sagging as it dies. */
const hum = (r, s, f, t60, sag = 0.8, a = 0.006) => even(mix(s, ...[[1, 1], [1.5, 0.7], [2, 0.5], [3, 0.3]].map(([k, g]) => [glide(s, falls(f * k, f * k * sag, t60), soft(a, t60 / k ** 0.5), { phase: r() * 6 }), g])));
const THUNDER = {
  arc: { takes: 6, room: 'hall', wet: -13, low: 0.22, air: 0.08, tail: 0.6, rapid: true, make(r) {
    const s = 0.2;
    return held(mix(s, [clap(r, 0.0021 * r.about(0.1), 6500), 1], [clap(r, 0.0036, 1100), 0.18, 0.024 * r.about(0.25)], [roll(r, s, 1100, 170, 0.08, 0.3, 0.02, 14), 0.5], [hum(r, s, 233 * r.about(0.04), 0.3), 0.75], [sub(s, 110, 48, 0.06, 0.26, 1.2), 0.6]));
  } },
  arcburst: { takes: 3, room: 'open', wet: -9, low: 0.28, air: 0.06, tail: 1.5, make(r) {
    const s = 0.54, x = mix(s, [roll(r, s, 800, 100, 0.2, 0.8, 0.02, 9), 0.9], [hum(r, s, 147, 0.5), 0.3], [sub(s, 105, 38, 0.12, 0.55, 1.3), 0.95]);
    for (const [at, loud, t] of [[0, 1, 0.0042], [0.13, 0.62, 0.0036], [0.26, 0.45, 0.0036]]) { put(x, clap(r, t * r.about(0.1), at ? 3000 : 5500), loud, at); put(x, sub(0.16, 150, 60, 0.04, 0.14, 1.2), loud * 0.5, at); }
    return held(x);
  } },
  emp: { takes: 2, room: 'open', wet: -8, low: 0.34, air: 0.04, tail: 2.4, make(r) {
    const s = EMP, rest = s - BLOW, pull = shape(mix(PULL + 0.02, [roll(r, PULL + 0.02, 300, 1100, 0.5, 9, 0.001, 9), 0.6], [glide(PULL + 0.02, (t) => 62 * 2 ** (1.3 * t / PULL), () => 1), 0.8], [glide(PULL + 0.02, (t) => 124 * 2 ** (1.3 * t / PULL), () => 1), 0.4]), swell(PULL));
    const out = mix(rest, [clap(r, 0.009, 2600), 0.8], [roll(r, rest, 700, 75, 0.4, 1.3, 0.02, 7), 0.7], [hum(r, rest, 110, 0.9, 0.35, 0.02), 0.35], [sub(rest, 88, 27, 0.35, 1.2, 1.4), 1.1]);
    return held(mix(s, [even(pull), 0.45], [out, 1, BLOW]), 0.5);
  } },
};

// 2. CLEAN ZAP: notes alone. A fast glide down, a fifth over it, into the hum of the coil; its edges rounded.
/** From `f0` down to `f1` and round the corner into the coil's own note. */
const zap = (s, f0, f1, over, t60, r, a = 0.0025) => even(mix(s, [glide(s, falls(f0, f1, over), soft(a, t60), { k: 1, fm: (t) => 0.7 * exp(-t / over), phase: r() * 6 }), 1], [glide(s, falls(f0 * 1.5, f1 * 1.5, over), soft(a, t60 * 0.5), { phase: r() * 6 }), 0.45]));
/** A coil: its note and two over it, the pairs a few hertz apart so that it breathes. */
const coil = (r, s, f, t60, a, bend = () => 1) => even(mix(s, ...[[1, 1], [2, 0.55], [3, 0.3], [4, 0.14]].flatMap(([k, g]) => [-1, 1].map((side) => [glide(s, (t) => (f * k + side * 2.5) * bend(t), soft(a, t60 / k ** 0.4), { phase: r() * 6 }), g * 0.5]))));
const CLEAN = {
  arc: { takes: 6, room: 'hall', wet: -14, low: 0.16, air: 0.2, tail: 0.5, rapid: true, make(r) {
    const s = 0.2, n = r.about(0.05);
    return held(mix(s, [zap(s, 2300 * n, 440 * n, 0.075, 0.2, r), 1], [coil(r, s, 220 * n, 0.3, 0.02), 0.8], [sub(s, 120, 70, 0.04, 0.2, 1), 0.4]), 0.5);
  } },
  arcburst: { takes: 3, room: 'hall', wet: -11, low: 0.16, air: 0.14, tail: 1.1, make(r) {
    const s = 0.54, n = r.about(0.03), x = mix(s, [coil(r, s, 196 * n, 0.7, 0.02, (t) => 1 - 0.03 * t / s), 0.8], [sub(s, 110, 46, 0.1, 0.5, 1), 0.7]);
    for (const [at, loud, k] of [[0, 1, 1], [0.13, 0.65, 1.19], [0.26, 0.5, 1.42]]) put(x, zap(0.26, 1700 * n * k, 392 * n, 0.09, 0.24, r, 0.004), loud, at);
    return held(x, 0.5);
  } },
  emp: { takes: 2, room: 'open', wet: -9, low: 0.28, air: 0.06, tail: 2.2, make(r) {
    const s = EMP, rest = s - BLOW, l = PULL + 0.02, up = (k) => glide(l, (t) => 110 * k * 2 ** (1.6 * (t / PULL) ** 1.5), () => 1, { phase: r() * 6 });
    const pull = shape(mix(l, [up(1), 1], [up(1.5), 0.6], [up(3), 0.3]), swell(PULL));
    const down = (t) => 2 ** (-2.3 * min(1, t / 0.75)); // everything running down
    const out = mix(rest, [zap(rest, 1300, 110, 0.13, 0.5, r, 0.004), 0.6], [coil(r, rest, 220, 1.1, 0.015, down), 0.6], [sub(rest, 92, 29, 0.35, 1.2, 1.1), 1]);
    return held(mix(s, [even(pull), 0.45], [out, 1, BLOW]), 0.5);
  } },
};

// 3. PLASMA: a soft heavy whoomp, and a cloud of near notes over it that bends down and swims.
const whoomp = (r, s, top, to, a, t60) => even(shape(filter(filter(noise(s, r), 'low', (t) => to + (top - to) * soft(a, t60 * 0.5)(t), 0.9), 'low', top * 1.3, 0.6), soft(a, t60)));
/** Notes a fifth apart from `f` up (nearer ones would grate once bent low), each two a few hertz from each other so that it swims; all bend down to `to` of their pitch by the end. */
const shimmer = (r, s, f, to, a, t60, n = 5) => even(mix(s, ...Array.from({ length: 2 * n }, (_, i) => { const k = i >> 1, at = f * 1.5 ** k * r.about(0.01), by = (i % 2 ? 1 : -1) * r.in(1.5, 3.5), die = soft(a * (1 + 0.3 * k), t60 * 0.88 ** k); return [glide(s, (t) => at * (1 - (1 - to) * min(1, t / s) ** 0.7) + by, die, { phase: r() * 6 }), 0.5 * 0.78 ** k]; })));
const PLASMA = {
  arc: { takes: 6, room: 'hall', wet: -9, low: 0.24, air: 0.17, tail: 0.7, rapid: true, make(r) {
    const s = 0.2, n = r.about(0.06);
    return held(mix(s, [whoomp(r, s, 1000, 200, 0.016, 0.2), 0.6], [shimmer(r, s, 760 * n, 0.5, 0.008, 0.32), 0.8], [sub(s, 130 * n, 62, 0.07, 0.3, 1), 0.8]), 0.5);
  } },
  arcburst: { takes: 3, room: 'open', wet: -7, low: 0.3, air: 0.06, tail: 1.5, make(r) {
    const s = 0.54, x = mix(s, [shimmer(r, s, 560, 0.45, 0.015, 0.6), 0.5], [sub(s, 120, 40, 0.14, 0.55, 1.1), 0.9]);
    for (const [at, loud] of [[0, 1], [0.13, 0.65], [0.26, 0.5]]) { put(x, whoomp(r, 0.28, 900, 130, 0.016, 0.26), loud, at); put(x, sub(0.2, 170, 66, 0.05, 0.18, 1), loud * 0.5, at + 0.004); }
    return held(x, 0.5);
  } },
  emp: { takes: 2, room: 'open', wet: -6, low: 0.36, air: 0.04, tail: 2.6, make(r) {
    const s = EMP, rest = s - BLOW, l = PULL + 0.02;
    const pull = shape(mix(l, [even(filter(filter(noise(l, r), 'low', (t) => 200 + 900 * (t / PULL) ** 2, 1.1), 'low', 1500, 0.6)), 0.6], [shimmer(r, l, 420, 1.5, 0.001, 9), 0.6], [glide(l, (t) => 70 * 2 ** (t / PULL), () => 1), 0.8]), swell(PULL));
    const out = mix(rest, [whoomp(r, rest, 800, 70, 0.03, 1), 0.8], [shimmer(r, rest, 480, 0.28, 0.03, 1), 0.45], [sub(rest, 86, 27, 0.35, 1.25, 1.2), 1.1]);
    return held(mix(s, [even(pull), 0.45], [out, 1, BLOW]), 0.6, 1.3);
  } },
};

/** Where a sound's blow is when not at 0, and where it strikes again, s. */
const blow = { emp: BLOW }, strikes = { arcburst: [0.13, 0.26] };
export const WAYS = {
  thunder: { title: 'THUNDER', recipes: THUNDER, users: USERS, blow, strikes },
  clean: { title: 'CLEAN ZAP', recipes: CLEAN, users: USERS, blow, strikes },
  plasma: { title: 'PLASMA', recipes: PLASMA, users: USERS, blow, strikes },
};
