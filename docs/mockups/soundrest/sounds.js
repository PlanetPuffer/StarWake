// The menus, messages and abilities, made as the heavy weapons are (../soundweight/sounds.js says how, and what each field means).
// One family for the whole cockpit. Menus: switches and good metal. Messages: a warship's radio, keyed, with a little air.
// Warnings: today's notes at today's moments, in a better horn. Abilities: a breath in, the act, a tail.
import { blank, boil, cable, dies, drive, even, falls, filter, mix, noise, plate, put, RATE, ring, shape, shock, strike, sub, times } from '../soundweight/dsp.js';
import { HEAVY as WEAPONS, bolt, crack, debris, dense, fire, groan, puff } from '../soundweight/sounds.js';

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
/** Air drawn in: a band of noise rising from `f0` to `f1` and swelling until `end`, where it stops dead. */
const breath = (r, seconds, f0, f1, end, q = 1.1) => even(shape(filter(noise(seconds, r), 'band', (t) => f0 * (f1 / f0) ** min(1, t / end), q), (t) => (t < end ? (t / end) ** 2.2 : Math.exp(-(t - end) / 0.004))));
const late = (seconds, x, at) => put(blank(seconds), x, 1, at);

/** As `HEAVY` in ../soundweight/sounds.js. */
export const REST = {
  // ---- menus
  menuMove: { takes: 4, room: 'cabin', wet: -20, low: 0.03, air: 0.3, tail: 0.06, rapid: true, make: (r) => seat(r, 0.07, 620, { touch: 0.0008, t60: 0.035, low: [230, 180], weight: 0.35 }) },
  menuChoose: { takes: 4, room: 'cabin', wet: -17, low: 0.12, air: 0.22, tail: 0.1, make: (r) => mix(0.17, [seat(r, 0.06, 700, { touch: 0.0008, t60: 0.03, weight: 0.2 }), 0.45], [seat(r, 0.13, 430, { t60: 0.09, low: [205, 96], weight: 0.8 }), 1, 0.034]) },
  menuBack: { takes: 4, room: 'cabin', wet: -18, low: 0.14, air: 0.07, tail: 0.1, make: (r) => mix(0.17, [seat(r, 0.1, 200, { touch: 0.003, t60: 0.06, low: [130, 74], top: 1800 }), 1], [puff(r, 0.15, 'band', falls(1300, 380, 0.09), 0.9, 0.13, 0.02), 0.4, 0.01]) },
  levelUp: { takes: 3, room: 'cabin', wet: -15, low: 0.2, air: 0.2, tail: 0.14, make(r) { // a part drawn in on its rails and locked; the steel rings its level's note
    const f = 196 * 2 ** (3 / 12), bar = ring(0.28, strike(0.0015, r, 0.3), [[f, 1, 0.3], [f * 2, 0.5, 0.26], [f * 2.76, 0.35, 0.16], [f * 5.4, 0.2, 0.1]]);
    return dense(mix(0.3, [breath(r, 0.1, 500, 1900, 0.075, 1.4), 0.25], [seat(r, 0.2, 205, { touch: 0.0018, t60: 0.16, low: [135, 52], weight: 1 }), 1, 0.075], [even(bar), 0.4, 0.077], [seat(r, 0.06, 900, { touch: 0.0007, t60: 0.04, weight: 0 }), 0.22, 0.125]), 0.4, 2, 1.2);
  } },
  refused: { takes: 3, room: 'cabin', wet: -18, low: 0.2, air: 0.05, tail: 0.08, make(r) { // a bolt against its stop, twice: nothing rings
    const stop = () => filter(seat(r, 0.09, 190, { touch: 0.004, t60: 0.045, low: [128, 92], top: 1400, weight: 0.9 }), 'low', 1500);
    return mix(0.2, [stop(), 1], [stop(), 0.85, 0.1]);
  } },
  engineStart: { takes: 2, room: 'hall', wet: -8, low: 0.34, air: 0.1, tail: 1.3, make(r) { // the clamps let go, the engine catches and takes the weight
    const s = 2.3, turn = (t) => 34 + 44 * min(1, max(0, t - 0.25) / 1.3) ** 1.6, grow = (t) => min(1, max(0, t - 0.22) / 0.9) ** 1.4 * min(1, (s - t) / 0.7);
    const motor = shape(even(drive(mix(s, [note(s, turn, [[1, 1], [2, 0.8], [3, 0.6], [4.5, 0.3], [6, 0.3], [9, 0.15]], 0.011), 1], [filter(noise(s, r), 'low', 400), 0.5]), 3.2, 0.2)), grow);
    const jet = shape(times(even(filter(noise(s, r), 'band', (t) => 240 * 4.4 ** min(1, t / 1.5), 0.7)), boil(s, r, 26, 0.3)), grow);
    return dense(mix(s, [seat(r, 0.5, 92, { touch: 0.003, t60: 0.42, low: [95, 34], weight: 1 }), 0.95], [seat(r, 0.3, 140, { touch: 0.002, t60: 0.25, weight: 0.5 }), 0.6, 0.11], [puff(r, 0.5, 'high', 1800, 0.7, 0.4, 0.02), 0.16, 0.13], [fire(r, 0.7, { from: 2600, to: 180, t60: 0.6 }), 0.5, 0.3], [motor, 0.6], [jet, 0.5]), 0.3, 3, 1.4);
  } },
  // ---- messages
  hailCompact: { takes: 2, room: 'cabin', wet: -17, low: 0.01, air: 0.3, tail: 0.2, make(r) { // two clean notes up, as today
    const s = 0.66, one = (f, at, end) => late(s, shape(note(end - at, f, GLASS, 0.006), held(0.008, end - at, 0.09)), at);
    return channel(r, s, mix(s, [one(392, 0.05, 0.27), 0.9], [one(523, 0.23, 0.56), 1]), 0.58, 0.11);
  } },
  hailHegemony: { takes: 2, room: 'cabin', wet: -15, low: 0.05, air: 0.16, tail: 0.25, make(r) { // iron struck twice, the second lower, as today
    const s = 0.62, one = (f, at, end) => late(s, mix(end - at, [shape(note(end - at, f, REED, 0.009), dies(0.5, 0.006)), 0.8], [even(ring(end - at, strike(0.002, r, 0.7), plate(r, f, { top: 3200, t60: 0.25, most: 18 }))), 0.7]), at);
    return channel(r, s, mix(s, [one(196, 0.045, 0.25), 1], [one(147, 0.245, 0.54), 1]), 0.55, 0.24);
  } },
  objective: { takes: 2, room: 'cabin', wet: -17, low: 0.02, air: 0.22, tail: 0.18, make(r) { // your own side's channel: two short level notes and one held
    const s = 0.56, one = (f, at, long) => late(s, shape(note(long, f, REED.slice(0, 4), 0.004), held(0.005, long, 0.03)), at);
    return channel(r, s, mix(s, [one(294, 0.045, 0.07), 0.9], [one(294, 0.145, 0.07), 0.9], [one(440, 0.245, 0.2), 1]), 0.47, 0.14);
  } },
  missileWarn: { takes: 1, room: 'cabin', wet: -22, low: 0.001, air: 0.97, tail: 0.05, rapid: true, make: () => // the same fall, 2400 to 1300 Hz in 0.08 s, off a hard edge
    even(shape(drive(note(0.085, (t) => 2400 * (1300 / 2400) ** min(1, t / 0.08), [[1, 1], [2, 0.12], [3, 0.05]], 0), 1.5), (t) => dies(0.1)(t) * held(0.0012, 0.085, 0.02)(t))) },
  shieldDown: { takes: 1, room: 'cabin', wet: -16, low: 0.1, air: 0.3, tail: 0.3, make(r) { // the same two notes at the same moments, over a field falling in
    const one = (f, long) => shape(speaker(note(long, (t) => f * (1 - 0.1 * t), REED, 0.005), 2.6), held(0.003, long, 0.025));
    return mix(0.42, [one(880, 0.12), 0.8], [one(440, 0.19), 1, 0.16], [puff(r, 0.42, 'band', falls(3800, 260, 0.3), 0.8, 0.4, 0.004), 0.16], [sub(0.3, 110, 48, 0.1, 0.25), 0.45, 0.16]);
  } },
  // ---- abilities
  nova: { takes: 2, room: 'open', wet: -5, low: 0.34, air: 0.2, tail: 2.3, make(r) { // the field is pulled tight, lets go as one wall, and its skin comes down as glass
    const s = 1.5, at = 0.07, wall = shape(even(filter(noise(1.2, r), 'band', (t) => 320 * 8 ** min(1, t / 0.5), 0.6)), dies(0.75, 0.03));
    return dense(mix(s, [breath(r, 0.1, 300, 3800, at), 0.4], [even(shock(0.011)), 1, at], [crack(r, { t: 0.004, bright: 3800, n: 7, spread: 0.016 }), 0.9, at], [sub(1.3, 92, 27, 0.16, 1.2), 1, at], [wall, 0.6, at], [fire(r, 0.9, { from: 4200, to: 160, t60: 0.7 }), 0.45, at], [debris(r, 1.3, 26, { f: [1500, 4200], from: 0.06, t60: 0.14 }), 0.3, at]), 0.25, 3.5, 1.5);
  } },
  flares: { takes: 3, room: 'open', wet: -10, low: 0.14, air: 0.4, tail: 1.1, make(r) { // six tubes cough, one after another, and each star burns away
    const s = 1.1, x = blank(s);
    for (let i = 0; i < 6; i++) {
      const at = i * 0.07 + r.in(0, 0.006), burn = times(shape(even(filter(noise(0.62, r), 'high', r.in(2400, 3600), 0.8)), dies(0.55, 0.025)), boil(0.62, r, 90, 0.8));
      put(x, mix(0.16, [crack(r, { t: 0.002, bright: 2300, n: 2, spread: 0.003 }), 0.6], [sub(0.14, 210 * r.about(0.06), 84, 0.03, 0.11), 0.9], [puff(r, 0.14, 'band', 620 * r.about(0.1), 1, 0.09), 0.7]), 1 - i * 0.06, at);
      put(x, burn, 0.24, at + 0.015);
    }
    return dense(x, 0.35, 2.5, 1.3);
  } },
  cloak: { takes: 2, room: 'hall', wet: -12, low: 0.2, air: 0.14, tail: 0.5, make(r) { // the field closes over you: everything sinks, shuts and is gone
    const s = 1, close = falls(6500, 110, 0.7), wash = even(filter(filter(noise(s, r), 'low', close, 1.6), 'high', 90)), comb = wash.map((v, i) => v + 0.8 * (wash[i - Math.round(RATE * (0.0007 + 0.006 * (i / wash.length)))] ?? 0));
    return dense(mix(s, [breath(r, 0.08, 700, 2600, 0.05), 0.3], [seat(r, 0.2, 260, { t60: 0.1, weight: 0.5 }), 0.35, 0.05], [shape(even(comb), held(0.03, s, 0.6)), 0.8, 0.03], [shape(note(0.95, falls(294, 73, 0.6), GLASS, 0.012), held(0.04, 0.95, 0.6)), 0.4, 0.04], [sub(0.9, 74, 40, 0.5, 0.9), 0.5, 0.06]), 0.35, 2.5, 1.2);
  } },
  uncloak: { takes: 2, room: 'hall', wet: -10, low: 0.16, air: 0.32, tail: 0.7, make(r) { // drawn open, and a hard snap as you are there again
    const s = 0.75, at = 0.34;
    return dense(mix(s, [breath(r, s, 160, 5200, at, 0.8), 0.7], [shape(note(at, (t) => 73 * 4 ** (t / at), GLASS, 0.012), (t) => (t / at) ** 1.5 * min(1, (at - t) / 0.004)), 0.35], [crack(r, { t: 0.0025, bright: 5200, n: 4 }), 1, at], [seat(r, 0.35, 330, { touch: 0.0009, t60: 0.28, low: [150, 60], weight: 0.8, top: 8000 }), 0.7, at]), 0.3, 3, 1.3);
  } },
  phaseblink: { takes: 3, room: 'hall', wet: -8, low: 0.26, air: 0.24, tail: 0.9, make(r) { // sucked out of one place, nothing at all, and dropped into the next
    const s = 0.62, at = 0.17, wire = even(cable(0.42, strike(0.0008, r, 0.3), { trip: 0.06 * r.about(0.05), stiff: 380, back: 0.35, air: 5000 }));
    return dense(mix(s, [breath(r, 0.12, 420, 6000, 0.1, 0.9), 0.75], [shape(note(0.1, (t) => 180 * 8 ** (t / 0.1), GLASS), (t) => (t / 0.1) ** 2), 0.3], [crack(r, { t: 0.005, bright: 2600, n: 3 }), 0.9, at], [sub(0.42, 125, 38, 0.08, 0.36), 1, at], [drive(wire, 2.5), 0.45, at], [puff(r, 0.4, 'band', falls(2400, 300, 0.2), 0.7, 0.3), 0.4, at]), 0.3, 3, 1.4);
  } },
  starfall: { takes: 1, room: 'open', wet: -9, low: 0.28, air: 0.12, tail: 0.9, make(r) { // time slows: all the air is drawn in, and the blows under it come further and further apart
    const s = 1.5, x = blank(s), swell = (t) => (t / s) ** 1.3 * min(1, (s - t) / 0.02);
    for (const [at, loud] of [[0, 1], [0.17, 0.9], [0.42, 0.95], [0.82, 1]]) put(x, sub(0.6, 88, 36, 0.09, 0.5), loud * 0.8, at);
    put(x, shape(times(even(filter(noise(s, r), 'band', (t) => 220 * 13 ** (t / s), 0.9)), boil(s, r, 18, 0.35)), swell), 0.75);
    put(x, shape(even(drive(note(s, (t) => 73.4 * (1 + 0.5 * (t / s) ** 2), [[1, 1], [1.5, 0.7], [2, 0.6], [3, 0.4], [4, 0.2]], 0.008), 1.8)), swell), 0.45);
    return dense(x, 0.35, 2.5, 1.2);
  } },
  starfallGo: { takes: 1, room: 'open', wet: -4, low: 0.36, air: 0.2, tail: 2.4, make(r) { // and is let go, all at once, through the length of the hull
    const s = 1.6, wire = even(cable(s, mix(0.01, [strike(0.0012, r, 0.5), 1]), { trip: 0.16, stiff: 300, back: 0.6, trips: 5, air: 4200 }));
    return dense(mix(s, [even(shock(0.009)), 1], [crack(r, { t: 0.005, bright: 3000, n: 6, spread: 0.014 }), 0.8], [sub(1.5, 120, 28, 0.2, 1.4), 1], [puff(r, s, 'band', falls(5200, 170, 0.9), 0.7, 1.3, 0.004), 0.75], [drive(wire, 3), 0.45], [groan(r, 1.2, (t) => 46 - 20 * t, plate(r, 70, { top: 900, t60: 0.4, most: 24 }), (t) => max(0, 1 - t / 1.2)), 0.25, 0.1]), 0.25, 3.5, 1.6);
  } },
  repair: { takes: 2, room: 'hall', wet: -11, low: 0.16, air: 0.24, tail: 0.9, make(r) { // arms run out, three welds, a plate driven home and the hull answering
    const s = 2.95, x = blank(s), servo = (long, f0, f1) => shape(even(drive(mix(long, [note(long, (t) => f0 + (f1 - f0) * (t / long), [[1, 1], [2, 0.6], [5, 0.3], [11, 0.15]], 0.01), 1], [filter(noise(long, r), 'band', 900), 0.25]), 2)), held(0.03, long, 0.05));
    for (const [at, f] of [[0, 92], [0.8, 110], [1.6, 98]]) {
      put(x, servo(0.24, f, f * 1.5), 0.28, at);
      put(x, seat(r, 0.16, 240 * r.about(0.1), { t60: 0.12, weight: 0.7 }), 0.6, at + 0.24);
      const arc = times(even(filter(noise(0.42, r), 'band', r.in(2600, 3400), 0.6)), boil(0.42, r, 110, 1));
      put(x, shape(even(drive(arc, 3)), held(0.004, 0.42, 0.06)), 0.34, at + 0.3);
      put(x, debris(r, 0.5, 9, { f: [1800, 4200], from: 0.02, t60: 0.07 }), 0.14, at + 0.34);
    }
    put(x, seat(r, 0.5, 118, { touch: 0.0025, t60: 0.4, low: [115, 40], weight: 1 }), 1, 2.45);
    return dense(put(x, shape(note(0.5, 98, [[1, 1], [2, 0.5], [3, 0.3]], 0.008), held(0.05, 0.5, 0.35)), 0.25, 2.45), 0.32, 2.5, 1.2);
  } },
};
export const HEAVY = { ...WEAPONS, ...REST };
