// The messages and the warnings: one cockpit's horn, reed and radio, at the notes and the moments the plain ones have (sounds.js), so that none
// has to be learnt again. Nothing of them is left out for a warning's sake (`gives`), as they are what the rest gives way to.
import { blank, boil, dies, drive, even, falls, filter, mix, noise, plate, put, RATE, ring, shape, strike, sub, times } from './dsp.js';
import { puff } from './layers.js';
import { FINDS, LOCKS } from './users.js';

const { max, min, PI, sin } = Math;
/** A note of `parts`, [times the note, loudness], from `f` (a number or a function of seconds); two of each a hair apart, so that it lives. */
function note(seconds, f, parts, apart = 0.003) {
  const x = blank(seconds), at = typeof f === 'function' ? f : () => f, p = parts.map(() => [0, 0]);
  for (let i = 0; i < x.length; i++) {
    const step = (2 * PI * at(i / RATE)) / RATE;
    for (const [k, [n, a]] of parts.entries()) { p[k][0] += step * n; p[k][1] += step * n * (1 + apart); if ((step * n * RATE) / (2 * PI) < 18000) x[i] += a * (sin(p[k][0]) + 0.6 * sin(p[k][1])); }
  }
  return even(x);
}
const REED = [[1, 1], [2, 0.55], [3, 0.5], [4, 0.22], [5, 0.25], [7, 0.1]], GLASS = [[1, 1], [2, 0.3], [3, 0.12], [4.02, 0.06]];
/** A horn of our own, its strength in the one partial `n`, over the heavy sounds' gap (1.3 to 2.4 kHz), its note under it and the rest a thin colour. */
const horn = (n, own = 0.3, thin = 0.12) => Array.from({ length: n + 2 }, (_, i) => [i + 1, i + 1 === n ? 1 : i ? thin : own]);
/** Up within `a` seconds, held, and down within `b` before `end`. */
const held = (a, end, b) => (t) => min(1, t / a) * min(1, max(0, (end - t) / b));
/** Something solid going home: a touch of metal, and the weight behind it. */
function seat(r, seconds, f, { touch = 0.0012, t60 = 0.07, low = [170, 95], weight = 0.6, top = 5000 } = {}) {
  return mix(seconds, [even(ring(seconds, strike(touch * r.about(0.1), r, 0.5), plate(r, f * r.about(0.02), { top, t60, most: 22, tilt: 0.7 }))), 0.8],
    [sub(seconds, low[0], low[1], 0.03, t60 * 1.1, 1.6), weight], [puff(r, seconds, 'band', f * 2.4, 0.8, 0.012, 0.0003), 0.35]);
}
/** What a small hard speaker lets by, pushed a little. */
const speaker = (x, hard = 1.8) => even(filter(filter(filter(drive(even(x), hard, 0.1), 'high', 330, 0.9), 'high', 240), 'low', 3100, 0.9));
/** A message: the relay closes, the air of the channel opens under `voice` and is cut as the key is let go at `end`. */
function channel(r, seconds, voice, end, hiss = 0.16) {
  const air = shape(times(even(filter(noise(seconds, r), 'band', 1700, 0.5)), boil(seconds, r, 34, 0.35)), held(0.012, end, 0.006)), key = (f) => even(filter(seat(r, 0.05, f, { t60: 0.03, weight: 0.2 }), 'low', 4200));
  return mix(seconds, [air, hiss], [speaker(voice), 1], [key(760), 0.4], [key(560), 0.3, end], [puff(r, 0.05, 'band', 1500, 0.6, 0.035, 0), 0.3, end + 0.004]);
}

/** A great horn blown over a field: its note and a fifth on that, the lips buzzing, brighter as the breath comes. */
function blown(r, seconds, f) {
  const swell = held(0.09, seconds, seconds * 0.35), tone = note(seconds, f, REED, 0.007), fifth = note(seconds, f * 1.5, REED.slice(0, 4), 0.007);
  return mix(seconds, [shape(filter(drive(mix(seconds, [tone, 1], [fifth, 0.4]), 1.6, 0.1), 'low', (t) => f * (4 + 8 * swell(t)), 0.7), swell), 1], [shape(even(filter(noise(seconds, r), 'band', f * 3, 1.2)), swell), 0.08]);
}

const late = (seconds, x, at) => put(blank(seconds), x, 1, at);

export const MESSAGES = {
  hailCompact: { takes: 2, room: 'cabin', gives: 0, wet: -17, low: 0.01, air: 0.3, tail: 0.2, make(r) { // two clean notes up, as today
    const s = 0.66, one = (f, at, end) => late(s, shape(note(end - at, f, GLASS, 0.006), held(0.008, end - at, 0.09)), at);
    return channel(r, s, mix(s, [one(392, 0.05, 0.27), 0.9], [one(523, 0.23, 0.56), 1]), 0.58, 0.11);
  } },
  hailHegemony: { takes: 2, room: 'cabin', gives: 0, wet: -15, low: 0.05, air: 0.16, tail: 0.25, make(r) { // iron struck twice, the second lower, as today
    const s = 0.62, one = (f, at, end) => late(s, mix(end - at, [shape(note(end - at, f, REED, 0.009), dies(0.5, 0.006)), 0.8], [even(ring(end - at, strike(0.002, r, 0.7), plate(r, f, { top: 3200, t60: 0.25, most: 18 }))), 0.7]), at);
    return channel(r, s, mix(s, [one(196, 0.045, 0.25), 1], [one(147, 0.245, 0.54), 1]), 0.55, 0.24);
  } },
  objective: { takes: 2, room: 'cabin', gives: 0, wet: -17, low: 0.02, air: 0.22, tail: 0.18, make(r) { // your own side's channel: two short level notes and one held
    const s = 0.56, one = (f, at, long) => late(s, shape(note(long, f, REED.slice(0, 4), 0.004), held(0.005, long, 0.03)), at);
    return channel(r, s, mix(s, [one(294, 0.045, 0.07), 0.9], [one(294, 0.145, 0.07), 0.9], [one(440, 0.245, 0.2), 1]), 0.47, 0.14);
  } },
  missileWarn: { takes: 1, room: 'cabin', gives: 0, wet: -22, low: 0.001, air: 0.97, tail: 0.05, rapid: true, make: () => // the same fall, 2400 to 1300 Hz in 0.08 s, off a hard edge
    even(shape(drive(note(0.085, (t) => 2400 * (1300 / 2400) ** min(1, t / 0.08), [[1, 1], [2, 0.12], [3, 0.05]], 0), 1.5), (t) => dies(0.1)(t) * held(0.0012, 0.085, 0.02)(t))) },
  shieldDown: { takes: 1, room: 'cabin', gives: 0, wet: -16, low: 0.1, air: 0.3, tail: 0.3, make(r) { // the same two notes at the same moments, over a field falling in
    const one = (f, long) => shape(speaker(note(long, (t) => f * (1 - 0.1 * t), REED, 0.005), 2.6), held(0.003, long, 0.025));
    return mix(0.42, [one(880, 0.12), 0.8], [one(440, 0.19), 1, 0.16], [puff(r, 0.42, 'band', falls(3800, 260, 0.3), 0.8, 0.4, 0.004), 0.16], [sub(0.3, 110, 48, 0.1, 0.25), 0.45, 0.16]);
  } },
  /** An enemy's lock on you, its two notes quicker and higher the nearer it is: made at four heights, `p` from 0 to 1. */
  ...Object.fromEntries(LOCKS.map(({ f, parts: [low, high] }, k) => [`lockWarn${k}`, { takes: 1, room: 'cabin', gives: 0, wet: -20, low: 0.01, air: 0.85, tail: 0.06, rapid: true, make() {
    const one = (hz, n) => shape(speaker(note(0.052, hz, horn(n), 0.002), 1), held(0.003, 0.052, 0.012));
    return mix(0.11, [one(f, low), 1], [one(f * 1.5, high), 0.85, 0.05]);
  } }])),
  lowHull: { takes: 1, room: 'cabin', gives: 0, wet: -17, low: 0.05, air: 0.75, tail: 0.2, make(r) { // three even calls of the same horn on one low note, the last let sink; the hull creaks under each
    const one = (long, sag) => shape(speaker(note(long, (t) => 311 * (1 - sag * t), horn(6), 0.002), 1), held(0.006, long, 0.03)), steel = () => even(ring(0.16, strike(0.0015, r, 0.6), plate(r, 210, { top: 2600, t60: 0.14, most: 16 })));
    return mix(0.7, ...[0, 0.2, 0.4].flatMap((at, i) => [[one(i < 2 ? 0.11 : 0.27, i < 2 ? 0 : 0.5), 1, at], [steel(), 0.35, at]]));
  } },
  recording: { takes: 1, room: 'cabin', gives: 0, wet: -17, low: 0.01, air: 0.1, tail: 0.2, make(r) { // the same soft low note, swelling and dying, on an old channel
    const s = 1.2, swell = (t) => min(1, t / 0.25) ** 2 * min(1, max(0, (1.1 - t) / 0.75));
    return channel(r, s, shape(note(s, (t) => 294 * (1 + 0.003 * sin(2 * PI * 5 * t)), GLASS, 0.005), swell), 1.1, 0.13);
  } },
  siren: { takes: 1, room: 'open', gives: 0, wet: -14, low: 0.01, air: 0.5, tail: 0.5, make() { // the same two climbs, an octave and a little each, off a hard horn
    const climb = shape(speaker(note(0.47, (t) => 420 * (880 / 420) ** min(1, t / 0.45), horn(3, 0.6, 0.25), 0.004), 1.4), held(0.02, 0.47, 0.05));
    return mix(1.05, [climb, 1], [climb, 1, 0.55]);
  } },
  townSiren: { takes: 1, room: 'open', gives: 0, wet: -12, low: 0.02, air: 0.25, tail: 0.9, make(r) { // the same two rotors, one behind the other: each winds up an octave, is let go and runs down, the air chopped at its note
    const rotor = (f) => shape(mix(4.25, [note(4.25, (t) => f * (t < 1.95 ? 1 + 1.05 * min(1, t / 1.5) ** 0.7 : 1.02 + 1.03 * (1 - min(1, (t - 1.95) / 2.1)) ** 1.4), REED, 0.004), 1],
      [even(filter(noise(4.25, r), 'band', f * 5, 1.5)), 0.12]), held(0.5, 4.25, 1.2));
    return mix(4.62, [rotor(176), 1], [rotor(220), 0.76, 0.35]);
  } },
  hornOurs: { takes: 1, room: 'open', gives: 0, wet: -11, low: 0.02, air: 0.25, tail: 0.9, make(r) { // the same two notes up, a fifth, the second held
    return mix(1.9, [blown(r, 0.6, 294), 0.9], [blown(r, 1.4, 440), 1, 0.5]);
  } },
  hornTheirs: { takes: 1, room: 'open', gives: 0, wet: -11, low: 0.25, air: 0.08, tail: 0.9, make: (r) => blown(r, 2.3, 98) }, // the same one low note
  ...Object.fromEntries(Object.entries(FINDS).map(([name, seconds]) => [name, { takes: 1, room: 'cabin', gives: 0, wet: -20, low: 0.01, air: 0.8, tail: 0.08, make() { // the same seven ticks, closer and closer, each a step higher
    const tick = (f) => shape(speaker(note(0.04, f, horn(2), 0.002), 1.2), held(0.0015, 0.038, 0.014));
    return mix(seconds, ...Array.from({ length: 7 }, (_, i) => [tick(880 + 70 * i), 1, seconds * (1 - (1 - i / 7) ** 1.7)]));
  } }])),
  wardenLamps: { takes: 1, room: 'open', gives: 0, wet: -15, low: 0.03, air: 0.35, tail: 0.4, make(r) { // the same: a lamp struck on, two notes a fifth apart swelling with the charge, and the tick it goes by
    const s = 0.54, one = (f) => shape(note(0.5, (t) => f * (1 + 0.24 * t), REED, 0.005), held(0.3, 0.5, 0.06));
    return mix(s, [seat(r, 0.14, 620, { t60: 0.09, weight: 0.3 }), 0.7], [one(220), 0.7, 0.03], [one(330), 0.7, 0.03], [shape(note(0.07, 1320, GLASS), held(0.0015, 0.07, 0.03)), 0.7, 0.41]);
  } },
  lockTone: { takes: 1, room: 'cabin', gives: 0, wet: -19, low: 0.001, air: 0.97, tail: 0.1, make: () => // the same clear fifth, 1760 and 2637 Hz, struck and let ring
    even(shape(mix(0.3, [note(0.3, 1760, GLASS, 0.0015), 1], [note(0.3, 2637, [[1, 1]], 0.0015), 0.44]), (t) => dies(0.5, 0.002)(t) * held(0.002, 0.3, 0.06)(t))) },
  paint: { takes: 1, room: 'cabin', gives: 0, wet: -21, low: 0.001, air: 0.95, tail: 0.05, rapid: true, make: () => // the same short chirp up
    shape(speaker(note(0.062, (t) => 1300 + 6700 * t, [[1, 1], [2, 0.2], [3, 0.1]], 0.002), 1.1), held(0.002, 0.062, 0.02)) },
};
