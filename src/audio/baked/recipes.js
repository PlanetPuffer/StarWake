// The weapons and blows, each built in layers as film sound is: a crack (several, in different places of the spectrum, all over in
// some ms), a body (noise and struck things pushed into saturation, each band dying in its own time), a sub with the overtones
// a small speaker needs, and a tail from a made room (rooms.js), which alone is wide. `make(r, take)` gives the dry sound of one
// take; `take` bends what a player would notice: where a plate is struck, how long a cable is, how the fire boils.
import { blank, boil, cable, dies, drive, even, falls, filter, flyby, mix, noise, plate, press, put, RATE, ring, shape, shock, strike, sub, times, tube } from './dsp.js';
import { bolt, crack, dense, fire, groan, motor, puff } from './layers.js';

const { exp, max, min, PI, sin } = Math;

// The electric ones are notes, their edges rounded, and no splinters of noise: small ones a clean zap (the arc gun and its burst),
// great ones thunder (the EMP); see docs/superpowers/specs/2026-12-31-sound-weight-design.md.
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

/** From `f0` down to `f1` and round the corner into the coil's own note. */
const zap = (s, f0, f1, over, t60, r, a = 0.0025) => even(mix(s, [glide(s, falls(f0, f1, over), soft(a, t60), { k: 1, fm: (t) => 0.7 * exp(-t / over), phase: r() * 6 }), 1], [glide(s, falls(f0 * 1.5, f1 * 1.5, over), soft(a, t60 * 0.5), { phase: r() * 6 }), 0.45]));
/** A coil: its note and two over it, the pairs a few hertz apart so that it breathes. */
const coil = (r, s, f, t60, a, bend = () => 1) => even(mix(s, ...[[1, 1], [2, 0.55], [3, 0.3], [4, 0.14]].flatMap(([k, g]) => [-1, 1].map((side) => [glide(s, (t) => (f * k + side * 2.5) * bend(t), soft(a, t60 / k ** 0.4), { phase: r() * 6 }), g * 0.5]))));
/** Thunder: a round crack (pressure, its top taken off), softer ones behind it as a long bolt's far parts arrive, and a deep roll. */
const clap = (r, t, top) => even(mix(0.07, [even(filter(put(blank(0.07), shock(t), 1), 'low', top, 0.6)), 1], [even(shape(filter(filter(noise(0.07, r), 'low', falls(top, top * 0.12, 0.03), 0.6), 'low', falls(top * 1.5, top * 0.2, 0.03), 0.6), soft(0.001, 0.05))), 0.45]));
const roll = (r, s, from, to, over, t60, a, hz) => even(times(shape(filter(filter(noise(s, r), 'low', falls(from, to, over), 0.7), 'low', falls(from * 1.5, to * 1.5, over), 0.6), soft(a, t60)), boil(s, r, hz, 0.35)));
/** The charge in it: a low chord, a fifth and an octave, sagging as it dies. */
const hum = (r, s, f, t60, sag = 0.8, a = 0.006) => even(mix(s, ...[[1, 1], [1.5, 0.7], [2, 0.5], [3, 0.3]].map(([k, g]) => [glide(s, falls(f * k, f * k * sag, t60), soft(a, t60 / k ** 0.5), { phase: r() * 6 }), g])));

/**
 * Each: `takes`; `room` and how loud it answers (`wet`, dB beside the dry sound); `low` the share of its power under 110 Hz, `air` that over 1 kHz; `tail` seconds of that kept;
 * `rapid`: its tail is one for the whole burst, drawn back at each shot, never one a shot.
 */
export const RECIPES = {
  pulse: { takes: 5, room: 'hall', wet: -11, low: 0.18, air: 0.35, tail: 0.75, rapid: true, make: (r) => dense(bolt(r, 0.2, { trip: 0.046 * r.about(0.05), stiff: 520 * r.about(0.06), sub: [150, 62], blow: 0.6, t60: 0.17 }), 0.35, 2.5) },
  scatter: { takes: 4, room: 'hall', wet: -9, low: 0.32, air: 0.16, tail: 1.2, make(r) {
    const barrel = even(ring(0.5, strike(0.003, r, 0.9), tube(128 * r.about(0.03), 0.16)));
    const pellets = blank(0.5);
    for (let i = 0; i < 11; i++) put(pellets, puff(r, 0.016, 'band', r.in(1600, 4600), 1.3, 0.014, 0), r.in(0.3, 1), 0.006 + 0.075 * r() ** 1.5);
    const breech = (at, f) => [even(ring(0.14, strike(0.0012, r, 0.7), plate(r, f, { top: 6000, t60: 0.1, most: 24 }))), 0.2, at];
    return dense(mix(0.5, [crack(r, { t: 0.0045, bright: 3600, n: 6, spread: 0.009 }), 1], [fire(r, 0.5, { from: 5200, to: 240, close: 0.1, t60: 0.34, hard: 4 }), 0.85], [barrel, 0.45], [even(pellets), 0.3], [sub(0.5, 105, 41, 0.09, 0.42), 0.85], breech(0.21, 410), breech(0.285, 300)), 0.26, 3.5, 1.7);
  } },
  rail: { takes: 5, room: 'open', wet: -8, low: 0.2, air: 0.32, tail: 1.9, make(r) {
    const snap = even(cable(0.9, strike(0.0005, r, 0.5), { trip: 0.02, stiff: 1500, back: 0.6, trips: 5, air: 15000 }));
    const rails = even(ring(0.9, strike(0.0009, r, 0.6), [1, 2.756, 5.404, 8.933, 13.34].flatMap((k, i) => [[171 * k * r.about(0.01), 1 / (1 + i * 0.5), 0.75 / (1 + i * 0.5)], [187 * k * r.about(0.01), 0.8 / (1 + i * 0.5), 0.6 / (1 + i * 0.5)]])));
    const wake = even(times(puff(r, 0.9, 'band', falls(5200, 420, 0.3), 0.7, 0.62, 0.012), boil(0.9, r, 60, 0.5)));
    return dense(mix(0.9, [crack(r, { t: 0.003, bright: 6800, n: 7, spread: 0.007 }), 1.15], [even(drive(snap, 4)), 1], [even(drive(rails, 3)), 0.4], [wake, 0.3], [sub(0.9, 92, 34, 0.1, 0.4), 0.95]), 0.24, 3.5, 1.7, 0.12);
  } },
  needle: { takes: 8, room: 'hall', wet: -14, low: 0.15, air: 0.3, tail: 0.5, rapid: true, gives: 1, make(r) { // a stream with no gaps: it gives a warning all of its range
    const clack = even(ring(0.075, strike(0.0005, r, 0.5), plate(r, 620 * r.about(0.16), { top: 8000, t60: 0.045, damp: 0.75, most: 26 })));
    return dense(mix(0.075, [shock(0.0014), 0.9], [clack, 0.5], [puff(r, 0.075, 'band', falls(3600, 700, 0.02), 0.7, 0.045), 0.6], [sub(0.075, 190, 88, 0.02, 0.07), 0.6]), 0.4, 2.5, 1.6);
  } },
  launch: { takes: 3, room: 'open', wet: -10, low: 0.3, air: 0.12, tail: 1.6, make(r) {
    const clamp = even(ring(0.4, strike(0.002, r, 0.6), plate(r, 130, { top: 4000, t60: 0.22 })));
    const s = 1.5, roar = mix(s, [motor(r, s, 0.03), 1], [crack(r, { t: 0.005, bright: 2600, n: 5, spread: 0.012 }), 0.9]);
    return dense(mix(s, [clamp, 0.5], [shape(flyby(roar, (t) => 22 + 150 * max(0, t - 0.1) ** 1.6, 340, 20), dies(1.9)), 1.1, 0.055], [sub(0.7, 88, 36, 0.14, 0.6), 0.7, 0.055]), 0.24, 3, 1.5, 0.14);
  } },
  cannon: { takes: 4, room: 'hall', wet: -11, low: 0.24, air: 0.3, tail: 0.8, make(r) { // a hard crack, and the breech slammed
    const barrel = even(ring(0.28, strike(0.0012, r, 0.8), tube(236 * r.about(0.05), 0.07))), breech = even(ring(0.14, strike(0.0008, r, 0.7), plate(r, 520 * r.about(0.08), { top: 7000, t60: 0.08, most: 24 })));
    return dense(mix(0.28, [crack(r, { t: 0.0024, bright: 4800, n: 8, spread: 0.007 }), 1.3], [fire(r, 0.28, { from: 6000, to: 380, close: 0.03, t60: 0.11, hard: 5 }), 0.6], [barrel, 0.5], [sub(0.28, 148, 56, 0.03, 0.17), 0.85], [breech, 0.22, 0.075 * r.about(0.1)]), 0.24, 4, 2);
  } },
  mortar: { takes: 3, room: 'open', wet: -6, low: 0.34, air: 0.03, tail: 2.3, make(r) { // a lobbed thump, and the tube hollow after it
    const hollow = even(ring(1.1, mix(0.05, [strike(0.009, r, 0.9), 1], [puff(r, 0.05, 'low', 700, 0.8, 0.05, 0.008), 0.4]), tube(106 * r.about(0.05), 0.75, 5)));
    return dense(mix(1.1, [shape(crack(r, { t: 0.0085, bright: 900, n: 2, spread: 0.012 }), (t) => min(1, t / 0.006)), 0.6], [puff(r, 1.1, 'low', falls(800, 110, 0.12), 0.9, 0.45, 0.014), 0.75], [hollow, 1], [sub(1.1, 82, 30, 0.2, 0.9), 1]), 0.28, 2.6, 1.4, 0.16);
  } },
  lance: { takes: 3, room: 'open', wet: -10, low: 0.2, air: 0.2, tail: 1.3, make(r) {
    const s = 0.95, torn = even(times(puff(r, s, 'band', falls(4600, 800, 0.5), 0.6, 0.9, 0.004), boil(s, r, 110, 0.75))), hull = groan(r, s, (t) => 74 - 26 * t, plate(r, 150 * r.about(0.05), { top: 2400, t60: 0.3, most: 40 }));
    return dense(mix(s, [crack(r, { t: 0.0035, bright: 5200, n: 6, spread: 0.01 }), 1], [torn, 0.9], [shape(hull, dies(0.95, 0.02)), 0.75], [sub(s, 98, 42, 0.3, 0.9), 0.8]), 0.26, 3.2, 1.6, 0.12);
  } },
  arc: { takes: 6, room: 'hall', wet: -14, low: 0.16, air: 0.2, tail: 0.5, rapid: true, make(r) {
    const s = 0.2, n = r.about(0.05);
    return held(mix(s, [zap(s, 2300 * n, 440 * n, 0.075, 0.2, r), 1], [coil(r, s, 220 * n, 0.3, 0.02), 0.8], [sub(s, 120, 70, 0.04, 0.2, 1), 0.4]), 0.5);
  } },
  arcburst: { takes: 3, room: 'hall', wet: -11, low: 0.16, air: 0.14, tail: 1.1, make(r) {
    const s = 0.54, n = r.about(0.03), x = mix(s, [coil(r, s, 196 * n, 0.7, 0.02, (t) => 1 - 0.03 * t / s), 0.8], [sub(s, 110, 46, 0.1, 0.5, 1), 0.7]);
    for (const [at, loud, k] of [[0, 1, 1], [0.13, 0.65, 1.19], [0.26, 0.5, 1.42]]) put(x, zap(0.26, 1700 * n * k, 392 * n, 0.09, 0.24, r, 0.004), loud, at);
    return held(x, 0.5);
  } },
  emp: { takes: 2, room: 'open', wet: -8, low: 0.34, air: 0.04, tail: 2.4, make(r) {
    const s = EMP, rest = s - BLOW, pull = shape(mix(PULL + 0.02, [roll(r, PULL + 0.02, 300, 1100, 0.5, 9, 0.001, 9), 0.6], [glide(PULL + 0.02, (t) => 62 * 2 ** (1.3 * t / PULL), () => 1), 0.8], [glide(PULL + 0.02, (t) => 124 * 2 ** (1.3 * t / PULL), () => 1), 0.4]), swell(PULL));
    const out = mix(rest, [clap(r, 0.009, 2600), 0.8], [roll(r, rest, 700, 75, 0.4, 1.3, 0.02, 7), 0.7], [hum(r, rest, 110, 0.9, 0.35, 0.02), 0.35], [sub(rest, 88, 27, 0.35, 1.2, 1.4), 1.1]);
    return held(mix(s, [even(pull), 0.45], [out, 1, BLOW]), 0.5);
  } },
  wet: { takes: 4, room: 'hall', wet: -13, low: 0.3, air: 0.1, tail: 0.5, make(r) {
    const s = 0.34, drops = blank(s), slap = (at, loud) => [puff(r, 0.16, 'low', falls(1900, 260, 0.03), 1.1, 0.1, 0.002), loud, at];
    for (let i = 0; i < 9; i++) { const f = r.in(320, 1000), up = r.in(5, 14); put(drops, puff(r, 0.05, 'band', (t) => f * (1 + up * t), 7, 0.04, 0.003), r.in(0.3, 1), 0.02 + 0.22 * r() ** 1.3); }
    return dense(mix(s, slap(0, 1), slap(0.045 * r.about(0.25), 0.7), [even(drops), 0.55], [sub(s, 128, 52, 0.05, 0.22), 0.85]), 0.28, 3, 1.8);
  } },
};
