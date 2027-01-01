// The weapons and blows, each built in layers as film sound is: a crack (several, in different places of the spectrum, all over in
// some ms), a body (noise and struck things pushed into saturation, each band dying in its own time), a sub with the overtones
// a small speaker needs, and a tail from a made room (rooms.js), which alone is wide. `make(r, take)` gives the dry sound of one
// take; `take` bends what a player would notice: where a plate is struck, how long a cable is, how the fire boils.
import { blank, boil, cable, dies, drive, even, falls, filter, flyby, mix, noise, plate, press, put, RATE, ring, shape, shock, strike, sub, times, tube } from './dsp.js';

const { max, min, PI, sin } = Math;
/** Noise through a filter, dying: the plainest body there is. */
const puff = (r, seconds, kind, f, q, t60, a = 0.0005) => even(shape(filter(noise(seconds, r), kind, f, q), dies(t60, a)));
/** A crack: a shock in the low, then splinters of it higher up, some thousandths apart. */
function crack(r, { t = 0.0022, bright = 5200, n = 4, spread = 0.006 } = {}) {
  const x = put(blank(0.03 + spread), shock(t), 1);
  for (let i = 0; i < n; i++) put(x, puff(r, 0.012, 'band', bright * r.in(0.45, 1.5), 1.1, r.in(0.004, 0.012), 0), r.in(0.35, 0.8), i === 0 ? 0 : r.in(0.0006, spread));
  return even(x);
}
/** Fire: a wide noise whose top closes as it cools, boiling, pushed hard, with the low of it longer than the high. */
function fire(r, seconds, { from = 7000, to = 220, close = 0.25, t60 = 0.9, hard = 3, boils = 22, deep = 0.45 } = {}) {
  const high = times(shape(filter(noise(seconds, r), 'low', falls(from, to, close), 0.6), dies(t60 * 0.55, 0.0015)), boil(seconds, r, boils * 2, deep));
  const low = times(shape(filter(filter(noise(seconds, r), 'low', falls(900, 90, close * 2), 0.8), 'high', 38), dies(t60, 0.004)), boil(seconds, r, boils * 0.6, deep * 1.2));
  return even(drive(mix(seconds, [even(high), 0.8], [even(low), 1]), hard, 0.15));
}
/** What is thrown off: struck scraps, many at first and then few. */
function debris(r, seconds, n, { f = [350, 2600], from = 0.05, t60 = 0.16 } = {}) {
  const x = blank(seconds);
  for (let i = 0; i < n; i++) {
    const at = from + (seconds - from - 0.1) * r() ** 2.1, size = r.in(...f);
    put(x, even(ring(0.2, strike(r.in(0.0004, 0.002), r, 0.8), plate(r, size, { top: 9000, t60: t60 * r.in(0.5, 1.3), most: 14 }))), r.in(0.25, 1) * (1 - 0.6 * at / seconds), at);
  }
  return even(x);
}
/** Metal under too much load: it sticks and slips, `rate(t)` times a second, and the hull (its `modes`) cries out at each. */
function groan(r, seconds, rate, modes, loud = () => 1) {
  const slips = blank(seconds);
  for (let p = 0, i = 0; i < slips.length; i++) { p += (rate(i / RATE) * r.about(0.35)) / RATE; if (p >= 1) { p -= 1; slips[i] = r.in(0.5, 1) * loud(i / RATE); } }
  return even(drive(even(ring(seconds, filter(slips, 'low', 2400), modes)), 2.4));
}
/** A bolt let go: two cables struck as one, pushed till they growl, over a short blow. */
function bolt(r, seconds, { trip, stiff, blow, sub: [f0, f1], air = 8000, back = 0.45, t60 = 0.2 }) {
  const hit = mix(0.006, [strike(0.0006, r, 0.2), 1], [puff(r, 0.006, 'high', 900, 0.7, 0.006, 0), 0.9]);
  const one = even(cable(seconds, hit, { trip, stiff, air, back })), two = even(cable(seconds, hit, { trip: trip * 1.09, stiff: stiff * 0.93, air: air * 0.8, back: back * 1.1 }));
  const wire = shape(even(drive(mix(seconds, [one, 1], [two, 0.75]), 5, 0.25)), dies(t60 * 1.6, 0));
  return mix(seconds, [wire, 0.75], [crack(r, { t: 0.0016, bright: 4200, n: 3, spread: 0.004 }), 0.6], [puff(r, seconds, 'band', falls(1700, 260, 0.06), 0.6, t60 * 0.7), 0.5], [sub(seconds, f0, f1, 0.05, t60), blow]);
}
/** The whole pressed together and its peaks bent: what makes it dense. */
const dense = (x, above = 0.3, ratio = 3, hard = 1.3, release = 0.09) => even(drive(even(press(even(x), above, ratio, 0.003, release)), hard));

/**
 * Each: `takes`; `room` and how loud it answers (`wet`, dB beside the dry sound); `low` the share of its power under 110 Hz, `air` that over 1 kHz; `tail` seconds of that kept;
 * `rapid`: its tail is one for the whole burst, drawn back at each shot, never one a shot.
 */
export const HEAVY = {
  pulse: { takes: 5, room: 'hall', wet: -11, low: 0.18, air: 0.35, tail: 0.75, rapid: true, make: (r) => dense(bolt(r, 0.2, { trip: 0.046 * r.about(0.05), stiff: 520 * r.about(0.06), sub: [150, 62], blow: 0.6, t60: 0.17 }), 0.35, 2.5) },
  scatter: { takes: 4, room: 'hall', wet: -9, low: 0.32, air: 0.16, tail: 1.2, make(r) {
    const barrel = even(ring(0.5, strike(0.003, r, 0.9), tube(128 * r.about(0.03), 0.16)));
    const pellets = blank(0.5);
    for (let i = 0; i < 11; i++) put(pellets, puff(r, 0.016, 'band', r.in(1600, 4600), 1.3, 0.014, 0), r.in(0.3, 1), 0.006 + 0.075 * r() ** 1.5);
    const breech = (at, f) => [even(ring(0.14, strike(0.0012, r, 0.7), plate(r, f, { top: 6000, t60: 0.1, most: 24 }))), 0.2, at];
    return dense(mix(0.5, [crack(r, { t: 0.0045, bright: 3600, n: 6, spread: 0.009 }), 1], [fire(r, 0.5, { from: 5200, to: 240, close: 0.1, t60: 0.34, hard: 4 }), 0.85], [barrel, 0.45], [even(pellets), 0.3], [sub(0.5, 105, 41, 0.09, 0.42), 0.85], breech(0.21, 410), breech(0.285, 300)), 0.26, 3.5, 1.7);
  } },
  rail: { takes: 3, room: 'open', wet: -8, low: 0.3, air: 0.2, tail: 1.9, make(r) {
    const snap = even(cable(0.9, strike(0.0005, r, 0.5), { trip: 0.02, stiff: 1500, back: 0.6, trips: 5, air: 15000 }));
    const rails = even(ring(0.9, strike(0.0009, r, 0.6), [1, 2.756, 5.404, 8.933, 13.34].flatMap((k, i) => [[171 * k * r.about(0.01), 1 / (1 + i * 0.5), 0.75 / (1 + i * 0.5)], [187 * k * r.about(0.01), 0.8 / (1 + i * 0.5), 0.6 / (1 + i * 0.5)]])));
    const wake = even(times(puff(r, 0.9, 'band', falls(5200, 420, 0.3), 0.7, 0.62, 0.012), boil(0.9, r, 60, 0.5)));
    return dense(mix(0.9, [crack(r, { t: 0.003, bright: 6800, n: 7, spread: 0.007 }), 1.15], [even(drive(snap, 4)), 1], [even(drive(rails, 3)), 0.65], [wake, 0.65], [fire(r, 0.9, { from: 9000, to: 160, close: 0.05, t60: 0.3, hard: 4 }), 0.35], [sub(0.9, 92, 34, 0.12, 0.75), 0.95]), 0.24, 3.5, 1.7, 0.12);
  } },
  needle: { takes: 5, room: 'hall', wet: -14, low: 0.15, air: 0.3, tail: 0.5, rapid: true, make(r) {
    const clack = even(ring(0.075, strike(0.0005, r, 0.5), plate(r, 620 * r.about(0.16), { top: 8000, t60: 0.045, damp: 0.75, most: 26 })));
    return dense(mix(0.075, [shock(0.0014), 0.9], [clack, 0.5], [puff(r, 0.075, 'band', falls(3600, 700, 0.02), 0.7, 0.045), 0.6], [sub(0.075, 190, 88, 0.02, 0.07), 0.6]), 0.4, 2.5, 1.6);
  } },
  launch: { takes: 3, room: 'open', wet: -10, low: 0.3, air: 0.12, tail: 1.6, make(r) {
    const clamp = even(ring(0.4, strike(0.002, r, 0.6), plate(r, 130, { top: 4000, t60: 0.22 })));
    const s = 1.5, roar = mix(s, [motor(r, s, 0.03), 1], [crack(r, { t: 0.005, bright: 2600, n: 5, spread: 0.012 }), 0.9]);
    return dense(mix(s, [clamp, 0.5], [shape(flyby(roar, (t) => 22 + 150 * max(0, t - 0.1) ** 1.6, 340, 20), dies(1.9)), 1.1, 0.055], [sub(0.7, 88, 36, 0.14, 0.6), 0.7, 0.055]), 0.24, 3, 1.5, 0.14);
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
  hullLight: { takes: 5, room: 'hall', wet: -12, low: 0.22, air: 0.22, tail: 0.6, make: (r) => dense(mix(0.28, [crack(r, { t: 0.0014, bright: 4800, n: 4, spread: 0.005 }), 0.9],
    [even(drive(even(ring(0.28, strike(0.0007, r, 0.7), plate(r, 265 * r.about(0.1), { top: 7500, t60: 0.15, damp: 0.7, most: 45 }))), 2.5)), 0.75], [puff(r, 0.28, 'band', falls(2600, 420, 0.04), 0.6, 0.11), 0.5], [sub(0.28, 145, 70, 0.04, 0.15), 0.5]), 0.32, 2.8, 1.5) },
  hullHeavy: { takes: 4, room: 'hall', wet: -9, low: 0.35, air: 0.14, tail: 1.2, make(r) {
    const s = 0.75, hull = plate(r, 66 * r.about(0.07), { top: 4200, t60: 0.5, damp: 0.6, most: 70 });
    return dense(mix(s, [crack(r, { t: 0.004, bright: 3300, n: 6, spread: 0.009 }), 1], [even(drive(even(ring(s, strike(0.0019, r, 0.7), hull)), 3.5)), 0.9], [fire(r, s, { from: 4200, to: 200, close: 0.07, t60: 0.34, hard: 4 }), 0.6], [groan(r, s, falls(70, 24, 0.5), hull.map(([f, a, t]) => [f * 2.1, a, t * 0.5]), dies(0.7, 0.07)), 0.16], [sub(s, 92, 37, 0.1, 0.55), 0.85]), 0.24, 3.5, 1.7, 0.12);
  } },
  youHull: { takes: 4, room: 'cabin', wet: -8, low: 0.4, air: 0.08, tail: 0.5, make(r) {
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
  greatCharge: { takes: 1, room: 'hall', wet: -11, low: 0.35, air: 0.08, tail: 0.9, make(r) {
    const s = 2, to = s - 0.1, up = (t) => min(1, t / to), hull = plate(r, 58, { top: 2200, t60: 0.5, most: 50 }), x = blank(s);
    for (let i = 0, a = 0, b = 0, c = 0; i < x.length; i++) { const u = up(i / RATE), f = 41 * 2 ** (1.25 * u ** 1.6); a += f / RATE; b += (f * 1.506) / RATE; c += (f * 2.013) / RATE; x[i] = (a % 1) + 0.7 * (b % 1) + 0.6 * (c % 1) - 1.15; } // three great coils, beating
    const coils = even(drive(shape(filter(x, 'low', (t) => 130 + 2600 * up(t) ** 2.6, 1.6), (t) => 0.12 + 0.88 * up(t) ** 1.7), 3, 0.2));
    const air = shape(filter(noise(s, r), 'band', (t) => 260 + 3000 * up(t) ** 2.4, 1.3), (t) => up(t) ** 2.6);
    const body = mix(s, [coils, 0.75], [times(even(air), boil(s, r, 45, 0.6)), 0.5], [groan(r, s, (t) => 7 + 46 * up(t) ** 2, hull, (t) => 0.35 + 0.65 * up(t)), 0.55], [even(ring(s, strike(0.004, r), hull)), 0.5]);
    return dense(shape(body, (t) => min(1, t / 0.05) * (t < to ? 1 : dies(0.06)(t - to))), 0.3, 3, 1.4, 0.15); // and holds its breath
  } },
  greatShot: { takes: 2, room: 'open', wet: -7, low: 0.45, air: 0.14, tail: 2.6, make(r) {
    const s = 2.2, barrel = even(drive(even(ring(s, strike(0.006, r, 0.8), [...tube(47, 0.9), ...plate(r, 88, { top: 2400, t60: 0.7, most: 50 })])), 4));
    const wire = even(drive(even(cable(s, strike(0.002, r, 0.9), { trip: 0.16, stiff: 130, back: 0.55, trips: 4, air: 4200, low: 50 })), 5, 0.2));
    return dense(mix(s, [crack(r, { t: 0.013, bright: 3200, n: 10, spread: 0.02 }), 1.1], [wire, 0.6], [barrel, 0.6], [fire(r, s, { from: 7500, to: 140, close: 0.28, t60: 1.5, hard: 5, boils: 17 }), 1], [sub(s, 82, 29, 0.25, 1.6), 1.2]), 0.17, 4.5, 2, 0.2);
  } },
  boom: { takes: 2, room: 'open', wet: -6, low: 0.5, air: 0.03, tail: 2.6, make(r) {
    const s = 2.2, roll = times(even(filter(noise(s, r), 'low', falls(520, 85, 0.9), 0.8)), boil(s, r, 11, 0.75));
    return dense(mix(s, [filter(crack(r, { t: 0.016, bright: 900, n: 5, spread: 0.03 }), 'low', 1500), 1], [even(drive(shape(even(roll), dies(1.9, 0.02)), 4)), 1], [fire(r, s, { from: 1500, to: 110, close: 0.3, t60: 1.1, hard: 4, boils: 12 }), 0.6, 0.02], [sub(s, 62, 27, 0.4, 1.7, 3), 1.1]), 0.18, 4, 1.8, 0.22);
  } },
  /** Everyone else's guns, for the fight: a bolt lower and rougher than yours, and a dull autocannon. */
  foeBolt: { takes: 4, room: 'hall', wet: -10, low: 0.2, air: 0.3, tail: 0.6, rapid: true, make: (r) => dense(filter(bolt(r, 0.24, { trip: 0.085 * r.about(0.06), stiff: 170, air: 2600, back: 0.55, sub: [120, 55], blow: 0.5, t60: 0.2 }), 'low', 2300), 0.3, 3, 1.8) },
  foeSlug: { takes: 4, room: 'hall', wet: -10, low: 0.3, air: 0.14, tail: 0.6, rapid: true, make: (r) => dense(filter(mix(0.18, [crack(r, { t: 0.0035, bright: 1500, n: 3, spread: 0.005 }), 1], [even(ring(0.18, strike(0.002, r, 0.7), tube(165 * r.about(0.05), 0.1))), 0.6], [puff(r, 0.18, 'low', falls(1800, 260, 0.05), 0.7, 0.12), 0.7], [sub(0.18, 120, 58, 0.05, 0.14), 0.6]), 'low', 1900), 0.3, 3, 1.6) },
};

/** A rocket's motor: a roar with a hard core of low thrust, and the crackle of its flame tearing. `up` seconds to catch. */
function motor(r, s, up) {
  const torn = blank(s);
  for (let i = 0; i < torn.length; i++) if (r() < 260 / RATE) put(torn, shock(r.in(0.0006, 0.002)), r.in(0.3, 1), i / RATE);
  const roar = times(filter(noise(s, r), 'low', 1700, 0.6), boil(s, r, 70, 0.4)), low = times(filter(filter(noise(s, r), 'low', 190, 1.4), 'high', 45), boil(s, r, 24, 0.4));
  return shape(even(drive(mix(s, [even(roar), 0.75], [even(low), 1], [even(torn), 0.7]), 3.2, 0.25)), (t) => min(1, 0.15 + t / up));
}

export { bolt, crack, debris, dense, fire, groan, puff }; // for the rest of the game's sounds (../soundrest)
