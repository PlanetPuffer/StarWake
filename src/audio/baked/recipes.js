// The weapons and blows, each built in layers as film sound is: a crack (several, in different places of the spectrum, all over in
// some ms), a body (noise and struck things pushed into saturation, each band dying in its own time), a sub with the overtones
// a small speaker needs, and a tail from a made room (rooms.js), which alone is wide. `make(r, take)` gives the dry sound of one
// take; `take` bends what a player would notice: where a plate is struck, how long a cable is, how the fire boils.
import { blank, boil, cable, dies, drive, even, falls, filter, flyby, mix, noise, plate, press, put, RATE, ring, shape, shock, strike, sub, times, tube } from './dsp.js';
import { bolt, crack, debris, dense, fire, groan, motor, puff } from './layers.js';
import { MESSAGES } from './messages.js';
import { ratchet } from './rates.js';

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
/** Two great blades meeting, struck at `at` Hz: both rung, the second a moment on the first, and the two ground together as they stop. */
const blades = (r, at = 88) => {
  const s = 0.95, f = at * r.about(0.05), blade = (k, hard) => even(drive(even(ring(s, strike(hard, r, 0.7), plate(r, f * k, { top: 2300, t60: 0.5, damp: 0.7, most: 60 }))), 3));
  const ground = groan(r, 0.4, (t) => 70 - 90 * t, plate(r, f * 2.1, { top: 1600, t60: 0.12, most: 30 }), dies(0.3, 0.02));
  return dense(filter(mix(s, [crack(r, { t: 0.006, bright: 1900, n: 5, spread: 0.01 }), 1], [blade(1, 0.0028), 0.9], [blade(1.47, 0.0022), 0.7, 0.026 * r.about(0.2)], [even(ground), 0.35, 0.05], [fire(r, s, { from: 2000, to: 150, close: 0.07, t60: 0.4, hard: 4 }), 0.6], [sub(s, 88, 34, 0.12, 0.7), 1]), 'low', 2600), 0.28, 3, 1.7, 0.1);
};

/** s: how long a rogue cruiser's great gun takes to lay itself (sim: `GREAT`), and how long your satellite's gun does. */
export const LAID = 2.8, SAT = 0.62;
const LOCK = 1.9; // s into it: its aim is laid (sim: `GREAT.follow`)
const CLICKS = ratchet(LOCK).map((at, i) => ({ at, to: 0.34 * (1 - i / 9.2) ** 1.4 })), CATCH = { before: 0.03, for: 0.075, back: 0.04 };
/** The strain lets go as each click takes the weight, further each time, down `to` a share of itself, and comes on again behind it: what is heard there is the click. */
const catches = (t) => CLICKS.reduce((least, { at, to }) => min(least, 1 - (1 - to) * (t < at ? max(0, 1 - (at - t) / CATCH.before) : exp(-max(0, t - at - CATCH.for) / CATCH.back))), 1);
/** A great gun's coils rising for `s` seconds, and its breath held for the last tenth. */
const charged = (r, s, loud = () => 1) => {
  const to = s - 0.1, up = (t) => min(1, t / to), hull = plate(r, 58, { top: 2200, t60: 0.5, most: 50 }), x = blank(s);
  for (let i = 0, a = 0, b = 0, c = 0; i < x.length; i++) { const u = up(i / RATE), f = 41 * 2 ** (1.25 * u ** 1.6); a += f / RATE; b += (f * 1.506) / RATE; c += (f * 2.013) / RATE; x[i] = (a % 1) + 0.7 * (b % 1) + 0.6 * (c % 1) - 1.15; } // three great coils, beating
  const coils = even(drive(shape(filter(x, 'low', (t) => 130 + 2600 * up(t) ** 2.6, 1.6), (t) => 0.12 + 0.88 * up(t) ** 1.7), 3, 0.2));
  const air = shape(filter(noise(s, r), 'band', (t) => 260 + 3000 * up(t) ** 2.4, 1.3), (t) => up(t) ** 2.6);
  const body = mix(s, [coils, 0.75], [times(even(air), boil(s, r, 45, 0.6)), 0.5], [groan(r, s, (t) => 7 + 46 * up(t) ** 2, hull, (t) => 0.35 + 0.65 * up(t)), 0.55], [even(ring(s, strike(0.004, r), hull)), 0.5]);
  return shape(dense(shape(body, (t) => min(1, t / 0.05) * (t < to ? 1 : dies(0.06)(t - to))), 0.3, 3, 1.4, 0.15), loud); // and holds its breath
};
/** A cruiser's breath from its lock on: it steps back, so that the lock is heard as the moment to move, and is gone before the shot: the ring stands alone. */
const stepsBack = (t) => catches(t) * (t < LOCK ? 1 : (0.14 + 0.86 * exp(-(t - LOCK) / 0.09)) * min(1, max(0, (LAID - 0.25 - t) / 0.3)));
/** A great gun let go. */
const great = (r) => {
  const s = 2.2, barrel = even(drive(even(ring(s, strike(0.006, r, 0.8), [...tube(47, 0.9), ...plate(r, 88, { top: 2400, t60: 0.7, most: 50 })])), 4));
  const wire = even(drive(even(cable(s, strike(0.002, r, 0.9), { trip: 0.16, stiff: 130, back: 0.55, trips: 4, air: 4200, low: 50 })), 5, 0.2));
  return dense(mix(s, [crack(r, { t: 0.013, bright: 3200, n: 10, spread: 0.02 }), 1.1], [wire, 0.6], [barrel, 0.6], [fire(r, s, { from: 7500, to: 140, close: 0.28, t60: 1.5, hard: 5, boils: 17 }), 1], [sub(s, 82, 29, 0.25, 1.6), 1.2]), 0.17, 4.5, 2, 0.2);
};

/** s into a ship's death (`wreckSteel`, `wreckLiving`, `wreckScrap`): it splits. One that splits sooner is heard from as much nearer to it (voice.js `after`). */
export const SPLIT = 5; // its level (sheet.js) is up to 2 dB over the loudest great gun, not the plain one's: what is more of it is under 150 Hz, and its length
const ENDS = 9, BREATH = 0.4; // s: all of it, and the breath drawn before the split
/** A great ship's death: `strain` till it splits, louder as it goes, and a drawn breath; `blast`; then `falling`, all over by its end. Each is as long as it likes, from where it begins. */
const death = (r, strain, blast, falling) => {
  const air = even(shape(filter(noise(BREATH, r), 'band', (t) => 180 + 900 * (t / BREATH) ** 2, 0.9), swell(BREATH - 0.03)));
  const gives = shape(even(strain), (t) => (0.45 + 0.55 * (t / SPLIT) ** 2) * min(1, t / 0.3) * min(1, max(0, (SPLIT - BREATH * 0.6 - t) / 0.25)));
  const x = mix(ENDS, [gives, 0.2], [air, 0.2, SPLIT - BREATH], [blast, 1, SPLIT], [even(falling), 0.46, SPLIT + 0.35]);
  return shape(x, (t) => min(1, max(0, (ENDS - t) / 1.2)) ** 2);
};
/** `n` pieces of `f` hertz and up struck in `s` seconds, the most at first where `early` is over 1, each of a plate its own, none louder than the ones before for long. */
const pieces = (r, s, n, f, { top = 2600, t60 = 0.6, early = 1, hard = 0.003 } = {}) => {
  const x = blank(s);
  for (let i = 0; i < n; i++) { const at = (s - 1.1) * r() ** early; put(x, even(ring(1.1, strike(hard * r.about(0.4), r, 0.7), plate(r, f * 2 ** r.in(0, 1.8), { top, t60: t60 * r.about(0.3), most: 26 }))), r.in(0.35, 1) * (1 - 0.7 * (at / s)), at); }
  return x;
};
const BURST = 3.6; // s a great blast lasts
/** …and rolls on at its loudest for half a second and more, where a gun's is over. */
const rolls = (x, by) => shape(x, (t) => 1 + by * min(1, t / 0.45) * min(1, max(0, (1.9 - t) / 0.9)));
const torn = (r, { top, f, close = 0.5, cracks = 9, deep = 64, roll = 2.4 }) => rolls(dense(mix(BURST, [crack(r, { t: 0.016, bright: top, n: cracks, spread: 0.035 }), 1], [fire(r, BURST, { from: top * 1.8, to: 80, close, t60: 2.6, hard: 5, boils: 13 }), 0.95], [even(drive(even(ring(2.4, strike(0.007, r, 0.8), plate(r, f, { top: 1800, t60: 1.1, most: 40 }))), 3)), 0.4], [sub(BURST, deep, 25, 0.5, 2.8), 1.35]), 0.17, 4.5, 2, 0.25), roll);
/** A hull's note, `f` hertz and its fifth, sagging as it gives. */
const sags = (r, s, f, to) => mix(s, ...[[1, 1], [1.49, 0.6], [2.02, 0.45]].map(([k, g]) => [glide(s, (t) => f * k * to ** ((t / s) ** 1.6), () => 1, { fm: (t) => 0.9 * sin(2 * PI * 0.7 * t), phase: r() * 6 }), g]));
/** What a great beast calls as it goes: a deep throat, falling. */
const calls = (r, s, f, to, loud) => even(shape(filter(drive(mix(s, ...[1, 2, 3, 4, 5].map((k) => [glide(s, (t) => f * k * to ** (t / s) * (1 + 0.012 * sin(2 * PI * 4.3 * t)), () => 1, { fm: () => 0.5, phase: r() * 6 }), 1 / k])), 1.6), 'low', (t) => 620 - 400 * (t / s), 0.9), loud));

/**
 * Each: `takes`; `room` and how loud it answers (`wet`, dB beside the dry sound); `low` the share of its power under 110 Hz, `air` that over 1 kHz; `tail` seconds of that kept;
 * `rapid`: its tail is one for the whole burst, drawn back at each shot, never one a shot.
 */
export const RECIPES = {
  pulse: { gun: true, takes: 5, room: 'hall', wet: -11, low: 0.18, air: 0.35, tail: 0.75, rapid: true, make: (r) => dense(bolt(r, 0.2, { trip: 0.046 * r.about(0.05), stiff: 520 * r.about(0.06), sub: [150, 62], blow: 0.6, t60: 0.17 }), 0.35, 2.5) },
  scatter: { gun: true, takes: 4, room: 'hall', wet: -9, low: 0.32, air: 0.16, tail: 1.2, make(r) {
    const barrel = even(ring(0.5, strike(0.003, r, 0.9), tube(128 * r.about(0.03), 0.16)));
    const pellets = blank(0.5);
    for (let i = 0; i < 11; i++) put(pellets, puff(r, 0.016, 'band', r.in(1600, 4600), 1.3, 0.014, 0), r.in(0.3, 1), 0.006 + 0.075 * r() ** 1.5);
    const breech = (at, f) => [even(ring(0.14, strike(0.0012, r, 0.7), plate(r, f, { top: 6000, t60: 0.1, most: 24 }))), 0.2, at];
    return dense(mix(0.5, [crack(r, { t: 0.0045, bright: 3600, n: 6, spread: 0.009 }), 1], [fire(r, 0.5, { from: 5200, to: 240, close: 0.1, t60: 0.34, hard: 4 }), 0.85], [barrel, 0.45], [even(pellets), 0.3], [sub(0.5, 105, 41, 0.09, 0.42), 0.85], breech(0.21, 410), breech(0.285, 300)), 0.26, 3.5, 1.7);
  } },
  rail: { gun: true, takes: 5, room: 'open', wet: -8, low: 0.2, air: 0.32, tail: 1.9, make(r) {
    const snap = even(cable(0.9, strike(0.0005, r, 0.5), { trip: 0.02, stiff: 1500, back: 0.6, trips: 5, air: 15000 }));
    const rails = even(ring(0.9, strike(0.0009, r, 0.6), [1, 2.756, 5.404, 8.933, 13.34].flatMap((k, i) => [[171 * k * r.about(0.01), 1 / (1 + i * 0.5), 0.75 / (1 + i * 0.5)], [187 * k * r.about(0.01), 0.8 / (1 + i * 0.5), 0.6 / (1 + i * 0.5)]])));
    const wake = even(times(puff(r, 0.9, 'band', falls(5200, 420, 0.3), 0.7, 0.62, 0.012), boil(0.9, r, 60, 0.5)));
    return dense(mix(0.9, [crack(r, { t: 0.003, bright: 6800, n: 7, spread: 0.007 }), 1.15], [even(drive(snap, 4)), 1], [even(drive(rails, 3)), 0.4], [wake, 0.3], [sub(0.9, 92, 34, 0.1, 0.4), 0.95]), 0.24, 3.5, 1.7, 0.12);
  } },
  needle: { gun: true, takes: 8, room: 'hall', wet: -14, low: 0.15, air: 0.3, tail: 0.5, rapid: true, gives: 1, make(r) { // a stream with no gaps: it gives a warning all of its range
    const clack = even(ring(0.075, strike(0.0005, r, 0.5), plate(r, 620 * r.about(0.16), { top: 8000, t60: 0.045, damp: 0.75, most: 26 })));
    return dense(mix(0.075, [shock(0.0014), 0.9], [clack, 0.5], [puff(r, 0.075, 'band', falls(3600, 700, 0.02), 0.7, 0.045), 0.6], [sub(0.075, 190, 88, 0.02, 0.07), 0.6]), 0.4, 2.5, 1.6);
  } },
  launch: { gun: true, takes: 3, room: 'open', wet: -10, low: 0.3, air: 0.12, tail: 1.6, make(r) {
    const clamp = even(ring(0.4, strike(0.002, r, 0.6), plate(r, 130, { top: 4000, t60: 0.22 })));
    const s = 1.5, roar = mix(s, [motor(r, s, 0.03), 1], [crack(r, { t: 0.005, bright: 2600, n: 5, spread: 0.012 }), 0.9]);
    return dense(mix(s, [clamp, 0.5], [shape(flyby(roar, (t) => 22 + 150 * max(0, t - 0.1) ** 1.6, 340, 20), dies(1.9)), 1.1, 0.055], [sub(0.7, 88, 36, 0.14, 0.6), 0.7, 0.055]), 0.24, 3, 1.5, 0.14);
  } },
  cannon: { gun: true, takes: 4, room: 'hall', wet: -11, low: 0.24, air: 0.3, tail: 0.8, make(r) { // a hard crack, and the breech slammed
    const barrel = even(ring(0.28, strike(0.0012, r, 0.8), tube(236 * r.about(0.05), 0.07))), breech = even(ring(0.14, strike(0.0008, r, 0.7), plate(r, 520 * r.about(0.08), { top: 7000, t60: 0.08, most: 24 })));
    return dense(mix(0.28, [crack(r, { t: 0.0024, bright: 4800, n: 8, spread: 0.007 }), 1.3], [fire(r, 0.28, { from: 6000, to: 380, close: 0.03, t60: 0.11, hard: 5 }), 0.6], [barrel, 0.5], [sub(0.28, 148, 56, 0.03, 0.17), 0.85], [breech, 0.22, 0.075 * r.about(0.1)]), 0.24, 4, 2);
  } },
  mortar: { gun: true, takes: 3, room: 'open', wet: -6, low: 0.34, air: 0.03, tail: 2.3, make(r) { // a lobbed thump, and the tube hollow after it
    const hollow = even(ring(1.1, mix(0.05, [strike(0.009, r, 0.9), 1], [puff(r, 0.05, 'low', 700, 0.8, 0.05, 0.008), 0.4]), tube(106 * r.about(0.05), 0.75, 5)));
    return dense(mix(1.1, [shape(crack(r, { t: 0.0085, bright: 900, n: 2, spread: 0.012 }), (t) => min(1, t / 0.006)), 0.6], [puff(r, 1.1, 'low', falls(800, 110, 0.12), 0.9, 0.45, 0.014), 0.75], [hollow, 1], [sub(1.1, 82, 30, 0.2, 0.9), 1]), 0.28, 2.6, 1.4, 0.16);
  } },
  lance: { gun: true, takes: 3, room: 'open', wet: -10, low: 0.2, air: 0.2, tail: 1.3, make(r) {
    const s = 0.95, torn = even(times(puff(r, s, 'band', falls(4600, 800, 0.5), 0.6, 0.9, 0.004), boil(s, r, 110, 0.75))), hull = groan(r, s, (t) => 74 - 26 * t, plate(r, 150 * r.about(0.05), { top: 2400, t60: 0.3, most: 40 }));
    return dense(mix(s, [crack(r, { t: 0.0035, bright: 5200, n: 6, spread: 0.01 }), 1], [torn, 0.9], [shape(hull, dies(0.95, 0.02)), 0.75], [sub(s, 98, 42, 0.3, 0.9), 0.8]), 0.26, 3.2, 1.6, 0.12);
  } },
  arc: { gun: true, takes: 6, room: 'hall', wet: -14, low: 0.16, air: 0.2, tail: 0.5, rapid: true, make(r) {
    const s = 0.2, n = r.about(0.05);
    return held(mix(s, [zap(s, 2300 * n, 440 * n, 0.075, 0.2, r), 1], [coil(r, s, 220 * n, 0.3, 0.02), 0.8], [sub(s, 120, 70, 0.04, 0.2, 1), 0.4]), 0.5);
  } },
  arcburst: { gun: true, takes: 3, room: 'hall', wet: -11, low: 0.16, air: 0.14, tail: 1.1, make(r) {
    const s = 0.54, n = r.about(0.03), x = mix(s, [coil(r, s, 196 * n, 0.7, 0.02, (t) => 1 - 0.03 * t / s), 0.8], [sub(s, 110, 46, 0.1, 0.5, 1), 0.7]);
    for (const [at, loud, k] of [[0, 1, 1], [0.13, 0.65, 1.19], [0.26, 0.5, 1.42]]) put(x, zap(0.26, 1700 * n * k, 392 * n, 0.09, 0.24, r, 0.004), loud, at);
    return held(x, 0.5);
  } },
  emp: { gun: true, takes: 2, room: 'open', wet: -8, low: 0.34, air: 0.04, tail: 2.4, make(r) {
    const s = EMP, rest = s - BLOW, pull = shape(mix(PULL + 0.02, [roll(r, PULL + 0.02, 300, 1100, 0.5, 9, 0.001, 9), 0.6], [glide(PULL + 0.02, (t) => 62 * 2 ** (1.3 * t / PULL), () => 1), 0.8], [glide(PULL + 0.02, (t) => 124 * 2 ** (1.3 * t / PULL), () => 1), 0.4]), swell(PULL));
    const out = mix(rest, [clap(r, 0.009, 2600), 0.8], [roll(r, rest, 700, 75, 0.4, 1.3, 0.02, 7), 0.7], [hum(r, rest, 110, 0.9, 0.35, 0.02), 0.35], [sub(rest, 88, 27, 0.35, 1.2, 1.4), 1.1]);
    return held(mix(s, [even(pull), 0.45], [out, 1, BLOW]), 0.5);
  } },
  wet: { gun: true, takes: 4, room: 'hall', wet: -13, low: 0.3, air: 0.1, tail: 0.5, make(r) {
    const s = 0.34, drops = blank(s), slap = (at, loud) => [puff(r, 0.16, 'low', falls(1900, 260, 0.03), 1.1, 0.1, 0.002), loud, at];
    for (let i = 0; i < 9; i++) { const f = r.in(320, 1000), up = r.in(5, 14); put(drops, puff(r, 0.05, 'band', (t) => f * (1 + up * t), 7, 0.04, 0.003), r.in(0.3, 1), 0.02 + 0.22 * r() ** 1.3); }
    return dense(mix(s, slap(0, 1), slap(0.045 * r.about(0.25), 0.7), [even(drops), 0.55], [sub(s, 128, 52, 0.05, 0.22), 0.85]), 0.28, 3, 1.8);
  } },
  passing: { takes: 3, room: 'open', wet: -12, low: 0.25, air: 0.14, tail: 1, make(r) {
    const s = 1.5, v = 210 * r.about(0.1), miss = 11 * r.about(0.2);
    return dense(shape(flyby(motor(r, s, 0.3), (t) => Math.hypot(miss, v * (t - 0.32)), 340, 14), (t) => min(1, t / 0.16) * min(1, (s - t) / 0.5)), 0.3, 2.5, 1.5, 0.12);
  } },
  missileHit: { takes: 4, room: 'open', wet: -8, low: 0.38, air: 0.16, tail: 1.8, make(r) {
    const struck = even(drive(even(ring(0.9, strike(0.0025, r, 0.7), plate(r, 74 * r.about(0.06), { top: 3200, t60: 0.34, most: 60 }))), 2.5));
    return dense(mix(1, [crack(r, { t: 0.006, bright: 3400, n: 7, spread: 0.012 }), 1.1], [fire(r, 1, { from: 7000, to: 190, close: 0.16, t60: 0.75, hard: 4.5 }), 0.95], [struck, 0.5], [debris(r, 1, 9), 0.2], [sub(1, 84, 33, 0.14, 0.75), 0.9]), 0.22, 4, 1.8, 0.13);
  } },
  shield: { takes: 4, room: 'hall', wet: -11, low: 0.2, air: 0.2, tail: 0.7, make(r) {
    const skin = [1, 1.594, 2.136, 2.296, 2.653, 2.918, 3.156, 3.501, 3.6, 4.06, 4.6, 5.13].map((k, i) => [168 * k * r.about(0.015), r.in(0.4, 1) / (1 + i * 0.16), 0.26 / (1 + i * 0.11)]); // a drum's head, not a bell
    const s = 0.4, spit = filter(noise(s, r), 'band', falls(5200, 1500, 0.25), 0.9), gate = boil(s, r, 190, 1);
    for (let i = 0; i < spit.length; i++) spit[i] *= max(0, gate[i] - 0.9) ** 1.5; // it crawls out in sparks
    return dense(mix(s, [even(drive(even(ring(s, strike(0.0028, r, 0.9), skin)), 3.5, 0.3)), 1], [shape(even(spit), dies(0.34, 0.006)), 0.9], [even(cable(s, strike(0.0008, r), { trip: 0.03, stiff: 260, back: 0.5, trips: 3, air: 5000 })), 0.65], [shock(0.002), 0.25], [sub(s, 118, 54, 0.07, 0.26), 0.6]), 0.3, 2.8, 1.4);
  } },
  hullLight: { takes: 5, room: 'hall', wet: -12, low: 0.22, air: 0.22, tail: 0.6, lift: 0.6, make: (r) => dense(mix(0.28, [crack(r, { t: 0.0014, bright: 4800, n: 4, spread: 0.005 }), 0.9],
    [even(drive(even(ring(0.28, strike(0.0007, r, 0.7), plate(r, 265 * r.about(0.1), { top: 7500, t60: 0.15, damp: 0.7, most: 45 }))), 2.5)), 0.75], [puff(r, 0.28, 'band', falls(2600, 420, 0.04), 0.6, 0.11), 0.5], [sub(0.28, 145, 70, 0.04, 0.15), 0.5]), 0.32, 2.8, 1.5) },
  hullHeavy: { takes: 4, room: 'hall', wet: -9, low: 0.35, air: 0.14, tail: 1.2, make(r) {
    const s = 0.75, hull = plate(r, 66 * r.about(0.07), { top: 4200, t60: 0.5, damp: 0.6, most: 70 });
    return dense(mix(s, [crack(r, { t: 0.004, bright: 3300, n: 6, spread: 0.009 }), 1], [even(drive(even(ring(s, strike(0.0019, r, 0.7), hull)), 3.5)), 0.9], [fire(r, s, { from: 4200, to: 200, close: 0.07, t60: 0.34, hard: 4 }), 0.6], [groan(r, s, falls(70, 24, 0.5), hull.map(([f, a, t]) => [f * 2.1, a, t * 0.5]), dies(0.7, 0.07)), 0.16], [sub(s, 92, 37, 0.1, 0.55), 0.85]), 0.24, 3.5, 1.7, 0.12);
  } },
  youHull: { takes: 4, room: 'cabin', wet: -8, low: 0.4, air: 0.08, tail: 0.5, lift: 2.2, make(r) {
    const s = 0.7, rib = plate(r, 52 * r.about(0.06), { top: 1800, t60: 0.36, damp: 0.55, most: 60 }), loose = blank(s);
    for (let i = 0, at = 0.05; i < 7; i++, at += r.in(0.018, 0.05)) put(loose, even(ring(0.06, strike(0.0012, r, 0.6), plate(r, 820 * r.about(0.1), { top: 5000, t60: 0.04, most: 14 }))), 0.8 ** i, at);
    return dense(mix(s, [filter(crack(r, { t: 0.0055, bright: 1900, n: 5, spread: 0.008 }), 'low', 3200), 1], [even(drive(even(ring(s, strike(0.0035, r, 0.6), rib)), 4, 0.2)), 1], [loose, 0.2], [fire(r, s, { from: 1800, to: 130, close: 0.08, t60: 0.34, hard: 4 }), 0.55], [sub(s, 78, 33, 0.12, 0.6, 3), 1.1]), 0.22, 4, 1.9, 0.12);
  } },
  smallBlast: { takes: 4, room: 'open', wet: -8, low: 0.35, air: 0.15, tail: 1.7, make(r) {
    const s = 1.2;
    return dense(mix(s, [crack(r, { t: 0.005, bright: 4200, n: 6, spread: 0.014 }), 1], [fire(r, s, { from: 8500, to: 210, close: 0.22, t60: 0.95, hard: 4 }), 1], [fire(r, s * 0.7, { from: 3000, to: 200, close: 0.15, t60: 0.5 }), 0.5, r.in(0.07, 0.11)], [debris(r, s, 16, { f: [480, 3000] }), 0.28], [sub(s, 96, 38, 0.13, 0.7), 0.8]), 0.22, 3.5, 1.7, 0.14);
  } },
  bigBlast: { takes: 3, room: 'open', wet: -7, low: 0.45, air: 0.12, tail: 2.6, make(r) {
    const s = 3, hull = plate(r, 41, { top: 1500, t60: 0.9, damp: 0.6, most: 60 }), blows = [[0, 1], [r.in(0.13, 0.17), 0.7], [r.in(0.42, 0.5), 0.85], [r.in(0.85, 1), 0.55]];
    const x = blank(s);
    for (const [at, loud] of blows) { put(x, crack(r, { t: 0.011, bright: 2700, n: 8, spread: 0.022 }), loud, at); put(x, fire(r, s - at, { from: 6500, to: 130, close: 0.5, t60: 2.2 * loud, hard: 5, boils: 15, deep: 0.6 }), loud * 0.9, at); }
    return dense(mix(s, [x, 1], [sub(s, 74, 27, 0.35, 2), 1.1], [groan(r, s, (t) => 16 + 40 * max(0, sin(PI * t / s)), hull.map(([f, a, t]) => [f * 1.9, a, t * 0.6]), (t) => min(1, t / 0.4) * dies(3.2)(t)), 0.4], [debris(r, s, 34, { f: [160, 1700], from: 0.25, t60: 0.4 }), 0.3]), 0.17, 4.5, 2, 0.22);
  } },
  boom: { takes: 2, room: 'open', wet: -6, low: 0.5, air: 0.03, tail: 2.6, make(r) {
    const s = 2.2, roll = times(even(filter(noise(s, r), 'low', falls(520, 85, 0.9), 0.8)), boil(s, r, 11, 0.75));
    return dense(mix(s, [filter(crack(r, { t: 0.016, bright: 900, n: 5, spread: 0.03 }), 'low', 1500), 1], [even(drive(shape(even(roll), dies(1.9, 0.02)), 4)), 1], [fire(r, s, { from: 1500, to: 110, close: 0.3, t60: 1.1, hard: 4, boils: 12 }), 0.6, 0.02], [sub(s, 62, 27, 0.4, 1.7, 3), 1.1]), 0.18, 4, 1.8, 0.22);
  } },
  // Others' guns: the lower, the duller and the shorter beside yours, so that one is never taken for the other (tests/foeguns.test.js).
  foeBolt: { takes: 4, room: 'hall', wet: -10, low: 0.2, air: 0.3, tail: 0.6, rapid: true, make: (r) => dense(filter(bolt(r, 0.24, { trip: 0.085 * r.about(0.06), stiff: 170, air: 2600, back: 0.55, sub: [120, 55], blow: 0.5, t60: 0.2 }), 'low', 2300), 0.3, 3, 1.8) },
  foeSlug: { takes: 4, room: 'hall', wet: -10, low: 0.3, air: 0.14, tail: 0.6, rapid: true, lift: 2.3, make: (r) => dense(filter(mix(0.18, [crack(r, { t: 0.0035, bright: 1500, n: 3, spread: 0.005 }), 1], [even(ring(0.18, strike(0.002, r, 0.7), tube(165 * r.about(0.05), 0.1))), 0.6], [puff(r, 0.18, 'low', falls(1800, 260, 0.05), 0.7, 0.12), 0.7], [sub(0.18, 120, 58, 0.05, 0.14), 0.6]), 'low', 1900), 0.3, 3, 1.6) },
  foeCannon: { takes: 4, room: 'hall', wet: -10, low: 0.4, air: 0.06, tail: 1.1, make(r) { // your cannon, its barrel longer, its top taken off, no breech behind it; and a ship's weight under it
    const s = 0.8, barrel = even(ring(s, strike(0.0026, r, 0.8), tube(128 * r.about(0.05), 0.3)));
    return dense(filter(mix(s, [crack(r, { t: 0.0055, bright: 1700, n: 4, spread: 0.008 }), 1.1], [fire(r, s, { from: 2400, to: 170, close: 0.08, t60: 0.5, hard: 4 }), 0.75], [barrel, 0.5], [sub(s, 92, 36, 0.12, 0.65), 1]), 'low', 1900), 0.2, 3.5, 1.8, 0.14);
  } },
  // The electric ones of everyone else: the small a zap as your arc gun's, lower and rounder; the great the EMP's thunder, without its pull.
  zap: { takes: 4, room: 'hall', wet: -13, low: 0.2, air: 0.12, tail: 0.5, make(r) {
    const s = 0.26, n = r.about(0.05);
    return held(mix(s, [zap(s, 1500 * n, 290 * n, 0.08, 0.24, r, 0.008), 1], [coil(r, s, 145 * n, 0.34, 0.02), 0.8], [sub(s, 104, 56, 0.05, 0.24, 1), 0.5]), 0.5);
  } },
  lightning: { takes: 3, room: 'open', wet: -8, low: 0.34, air: 0.05, tail: 2.4, make(r) { // split air, its far parts after it, and the roll
    const s = 1.3, x = mix(s, [filter(roll(r, s, 420, 70, 0.3, 1.6, 0.03, 7), 'low', 150, 0.7), 0.5], [hum(r, s, 180 * r.about(0.04), 1, 0.4, 0.02), 1], [sub(s, 88, 27, 0.35, 1.4, 1), 0.8]);
    put(x, clap(r, 0.009, 2600), 0.8);
    for (const [at, loud, top] of [[r.in(0.06, 0.1), 0.45, 900], [r.in(0.24, 0.34), 0.35, 600]]) put(x, filter(roll(r, 0.6, top, 90, 0.2, 0.5, 0.05, 9), 'low', 150, 0.7), loud, at);
    return held(x, 0.5);
  } },
  // Great blows and shots of others' bodies: two blades of a boss or a cage meeting, a lance that tears, and weight come down on the ground.
  jaws: { takes: 3, room: 'hall', wet: -8, low: 0.33, air: 0.06, tail: 1.3, make: (r) => blades(r) },
  // Your satellite's jaws on a ship: a motor that labours down for half a second, and two pairs of them home.
  berth: { takes: 3, room: 'hall', wet: -8, low: 0.33, air: 0.06, tail: 1.3, make(r) {
    const s = 1.5, run = 0.5, turn = r.about(0.03), hz = falls(150 * turn, 96 * turn, run);
    const servo = times(even(drive(mix(run, ...[[1, 1], [2, 0.6], [3, 0.4], [5, 0.2]].map(([k, g]) => [glide(run, (t) => hz(t) * k, () => 1, { phase: r() * 6 }), g])), 2)), boil(run, r, 24, 0.4));
    const motion = shape(even(mix(run, [servo, 1], [even(motor(r, run, 0.08)), 0.3])), (t) => soft(0.08, 1.1)(t) * min(1, (run - t) / 0.03));
    return mix(s, [motion, 0.44], [blades(r, 83), 1, 0.48], [blades(r, 83), 0.9, 0.56]);
  } },
  foeLance: { takes: 3, room: 'open', wet: -9, low: 0.34, air: 0.05, tail: 1.5, make(r) { // your lance torn slower, its top taken off, a longer hull behind it
    const s = 1, torn = even(times(puff(r, s, 'band', falls(2100, 330, 0.55), 0.6, 0.95, 0.008), boil(s, r, 70, 0.75))), hull = groan(r, s, (t) => 52 - 20 * t, plate(r, 94 * r.about(0.05), { top: 1500, t60: 0.34, most: 40 }));
    return dense(filter(mix(s, [crack(r, { t: 0.006, bright: 1900, n: 6, spread: 0.014 }), 1], [torn, 0.9], [shape(hull, dies(1, 0.03)), 0.75], [sub(s, 80, 32, 0.34, 0.95), 0.45]), 'low', 2200), 0.28, 3.2, 1.6, 0.12);
  } },
  quake: { takes: 3, room: 'open', wet: -8, low: 0.5, air: 0.02, tail: 1.8, make(r) { // the blow, the ground under it rolling away, and nothing small in it
    const s = 1.5, earth = times(even(filter(noise(s, r), 'low', falls(620, 90, 0.5), 0.8)), boil(s, r, 14, 0.7));
    return dense(filter(mix(s, [crack(r, { t: 0.013, bright: 900, n: 4, spread: 0.02 }), 1], [even(drive(shape(even(earth), dies(1.3, 0.012)), 4)), 0.9], [fire(r, s, { from: 1100, to: 100, close: 0.14, t60: 0.6, hard: 4 }), 0.6], [sub(s, 70, 24, 0.2, 1.3), 1.2]), 'low', 1500), 0.3, 3, 1.6, 0.15);
  } },
  // The great ones: a gun's charge and its shot as the owner approved them, and a wall of air.
  greatCharge: { takes: 3, room: 'hall', wet: -17, low: 0.35, air: 0.08, tail: 0.9, marks: [430, 520, 640, 780], make: (r) => charged(r, LAID, stepsBack) }, // (its ticks, lock and ring are played over it: rogueguns.js),
  greatShot: { takes: 3, room: 'open', wet: -7, low: 0.45, air: 0.14, tail: 2.6, make: (r) => great(r) },
  satGun: { takes: 2, room: 'open', wet: -7, low: 0.45, air: 0.1, tail: 2.6, make: (r) => mix(SAT + 2.2, [charged(r, SAT), 0.4], [great(r), 1, SAT]) },
  // A navy's great gun: shut iron, its crack short and its breech running home behind it. The Bloom's: no iron in it, a skin that gives and what it held thrown out.
  shipGun: { takes: 3, room: 'open', wet: -9, low: 0.42, air: 0.07, tail: 1.9, make(r) {
    const s = 1.25, home = r.in(0.15, 0.18), barrel = even(drive(even(ring(s, strike(0.004, r, 0.8), [...tube(66 * r.about(0.04), 0.5), ...plate(r, 124, { top: 1900, t60: 0.4, most: 36 })])), 3));
    return dense(filter(mix(s, [crack(r, { t: 0.008, bright: 2300, n: 6, spread: 0.01 }), 1.1], [barrel, 0.6], [fire(r, s, { from: 3600, to: 130, close: 0.15, t60: 0.9, hard: 4, boils: 15 }), 0.9], [even(ring(0.5, strike(0.005, r, 0.6), plate(r, 92, { top: 1300, t60: 0.25, most: 24 }))), 0.28, home], [sub(s, 88, 30, 0.18, 1, 2), 1.15]), 'low', 2600), 0.18, 4, 2, 0.18);
  } },
  bloomGun: { lift: 3.2, takes: 3, room: 'hall', wet: -8, low: 0.42, air: 0.05, tail: 1.5, make(r) {
    const s = 0.95, skin = even(drive(mix(s, [glide(s, falls(210 * r.about(0.06), 52, 0.16), soft(0.008, 0.5), { k: 0.5, fm: (t) => 1.6 * exp(-t / 0.08) }), 1]), 2.5)), gush = times(even(shape(filter(noise(s, r), 'low', falls(1700, 190, 0.3), 1.6), soft(0.03, 0.8))), boil(s, r, 24, 0.75));
    return dense(filter(mix(s, [skin, 0.9], [even(gush), 0.8], [groan(r, s, falls(38, 15, 0.4), plate(r, 130, { top: 900, t60: 0.12, most: 14 }), soft(0.02, 0.7)), 0.3], [sub(s, 84, 30, 0.2, 0.8, 2), 1]), 'low', 1800), 0.2, 3.5, 1.8, 0.16);
  } },
  gateBlow: { takes: 2, room: 'open', wet: -6, low: 0.42, air: 0.08, tail: 2.6, make(r) { // a ring of old iron as wide as a city, struck, and the breath behind it
    const s = 2.3, iron = even(drive(even(ring(s, strike(0.009, r, 0.7), [...tube(36.7, 1.6), ...plate(r, 73.4, { top: 1500, t60: 1.5, most: 40 })])), 2.5));
    return dense(filter(mix(s, [crack(r, { t: 0.014, bright: 1900, n: 7, spread: 0.03 }), 0.8], [iron, 0.95], [fire(r, s, { from: 3000, to: 120, close: 0.4, t60: 1.5, hard: 4, boils: 11 }), 0.8], [sub(s, 74, 26, 0.3, 1.6), 1.1]), 'low', 2400), 0.18, 4, 2, 0.2);
  } },
  wave: { takes: 2, room: 'open', wet: -6, low: 0.48, air: 0.04, tail: 2.4, make(r) { // the air drawn in, the front of it through you, and what it drags behind
    const s = 1.7, hit = 0.07, drawn = even(shape(filter(noise(s, r), 'low', (t) => 200 + 9000 * t, 0.7), swell(hit, 2)));
    const front = even(drive(even(times(shape(filter(filter(noise(s, r), 'low', falls(1700, 110, 0.5), 0.8), 'high', 34), soft(0.012, 1.3)), boil(s, r, 9, 0.5))), 3));
    return dense(filter(mix(s, [drawn, 0.3], [filter(put(blank(0.2), shock(0.018), 1), 'low', 1400), 1, hit], [front, 0.95, hit], [sub(s, 66, 23, 0.45, 1.5, 2), 1.15, hit]), 'low', 2100), 0.25, 3, 1.5, 0.2);
  } },
  // The deaths of great ships, told from the steel, the flesh or the scrap they are of. Warnings are played right over them: `marks`.
  wreckSteel: { takes: 1, marks: [1950], room: 'open', wet: -9, low: 0.66, air: 0.08, tail: 3, make(r) {
    const hull = plate(r, 46, { top: 1500, t60: 0.7, most: 44 });
    const strain = mix(SPLIT, [even(groan(r, SPLIT, (t) => 34 - 4.6 * t, hull, (t) => 0.5 + 0.1 * t)), 1], [even(sags(r, SPLIT, 92, 0.55)), 0.5], [pieces(r, SPLIT, 7, 70, { top: 1900 }), 0.6]);
    const falling = mix(3.6, [pieces(r, 3.6, 13, 62, { t60: 0.9, early: 1.5 }), 1], [even(groan(r, 3, (t) => 24 - 5 * t, hull, dies(3, 0.2))), 0.6]);
    return death(r, strain, torn(r, { top: 3400, f: 41 }), falling);
  } },
  wreckLiving: { takes: 1, marks: [1950], room: 'open', wet: -8, low: 0.62, air: 0.03, tail: 3, make(r) {
    const flesh = even(times(filter(noise(SPLIT, r), 'low', 240, 0.8), boil(SPLIT, r, 5, 0.8)));
    const strain = mix(SPLIT, [calls(r, SPLIT, 84, 0.62, (t) => 0.55 + 0.45 * sin(1.9 * t) ** 2), 1], [flesh, 0.5]);
    const falling = mix(3.6, [calls(r, 3.6, 128, 0.3, dies(3.4, 0.35)), 1], [even(shape(filter(noise(3.6, r), 'low', falls(420, 90, 1.6), 0.8), dies(3, 0.2))), 0.4]);
    return death(r, strain, torn(r, { top: 1500, f: 36, close: 0.7, cracks: 5, deep: 58, roll: 0.4 }), falling);
  } },
  wreckScrap: { takes: 1, marks: [1950], room: 'hall', wet: -8, low: 0.62, air: 0.07, tail: 3, make(r) {
    const hull = plate(r, 71, { top: 2400, t60: 0.5, most: 44 }), chain = (s, n, early) => pieces(r, s, n, 340, { top: 5200, t60: 0.14, hard: 0.0012, early });
    const strain = mix(SPLIT, [even(groan(r, SPLIT, (t) => 46 - 5 * t, hull, (t) => 0.5 + 0.1 * t)), 1], [chain(SPLIT, 46, 0.7), 0.35], [pieces(r, SPLIT, 9, 110), 0.6]);
    const falling = mix(3.6, [pieces(r, 3.6, 26, 84, { t60: 0.6, early: 1.3 }), 1], [chain(3.6, 40, 1.4), 0.35], [even(shape(filter(noise(3.6, r), 'low', falls(900, 110, 1.4), 0.8), dies(3, 0.15))), 0.5]);
    return death(r, strain, torn(r, { top: 4200, f: 58, cracks: 13, roll: 2 }), falling);
  } },
  ...MESSAGES,
};
