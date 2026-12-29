// The Storm Fort's sounds (docs/superpowers/specs/2026-12-25-storm-fort-design.md §4): entries of sounds.js. When each is
// heard is stormear.js's.
import { crackle } from './weapons.js';

export const STORM_SOUNDS = Object.freeze({
  /** Gas laid, `seconds` of it: a jet's hiss, thinning and climbing as the lightning gathers behind it. */
  gasLaid: { bus: 'warn', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.2, 'bandpass', 1700, 4200, out, { q: 1.1, a: 0.12 });
    k.burst(t, seconds * 0.5, 0.14, 'lowpass', 900, 260, out, { deep: true, a: 0.03 });
    k.tone('triangle', 160, 420, t + seconds * 0.5, seconds * 0.5, 0.035, out, { a: seconds * 0.45 }); } },
  /** Gas that feels its way on, `seconds` of it: the hiss, and from halfway small ticks that find one after another, each higher. */
  gasFeels: { bus: 'warn', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.17, 'bandpass', 1500, 3600, out, { q: 1.4, a: 0.12 });
    k.burst(t, seconds * 0.5, 0.12, 'lowpass', 900, 260, out, { deep: true, a: 0.03 });
    for (let i = 0; i < 6; i++) {
      const at = t + seconds * (0.4 + 0.09 * i);
      k.burst(at, 0.03, 0.15, 'bandpass', 2200 + 420 * i, 1600, out, { q: 2.5 });
      k.tone('triangle', 300 + 70 * i, 340 + 80 * i, at, 0.09, 0.05, out, { a: 0.01 });
    } } },
  /** A chain running: a crack for each it takes, one on the next's heels, and one low knock under them all. */
  chainRuns: { bus: 'blasts', takes: 0, dur: 0.95, play(k, t, out) {
    for (let i = 0; i < 4; i++) k.burst(t + 0.055 * i, 0.05, 0.42 - 0.06 * i, 'bandpass', 2700 + 450 * i, 1000, out, { q: 0.8 });
    crackle(k, t + 0.04, 0.5, 14, 0.15, out, 3300);
    k.burst(t, 0.9, 0.18, 'lowpass', 1200, 90, out, { deep: true });
    k.tone('thump', 94, 36, t, 0.45, 0.28, out, { slide: 0.2 }); } },
  /** Lightning down the gas: one hard crack with a low knock under it; an arc's (`small`) is the crack alone. */
  boltStrikes: { bus: 'blasts', takes: 1, dur: (small) => (small ? 0.35 : 0.9), play(k, t, out, small) {
    k.burst(t, 0.06, small ? 0.4 : 0.5, 'bandpass', 3000, 900, out, { q: 0.7 });
    crackle(k, t + 0.03, small ? 0.2 : 0.4, small ? 6 : 12, small ? 0.12 : 0.17, out, 3000);
    k.burst(t, small ? 0.35 : 0.9, small ? 0.1 : 0.2, 'lowpass', small ? 1400 : 1100, 90, out, { deep: true });
    if (!small) k.tone('thump', 88, 34, t, 0.5, 0.3, out, { slide: 0.2 }); } },
  /** A spear gun on you: its glint, a hard bright tick, and its reel cocking under it. */
  gunGlints: { bus: 'warn', takes: 0, dur: 0.62, play(k, t, out) {
    k.tone('square', 2090, 2090, t, 0.05, 0.05, out);
    k.tone('sine', 3130, 3130, t, 0.5, 0.05, out);
    for (let i = 0; i < 6; i++) k.burst(t + 0.12 + i * 0.09, 0.025, 0.1, 'bandpass', 1300 + 130 * i, 700, out, { q: 3 }); } },
  /** The dart away: a flat bang, and its wire running out after it. */
  dartFlies: { bus: 'guns', takes: 0, dur: 0.8, play(k, t, out) {
    k.tone('thump', 150, 48, t, 0.2, 0.3, out, { slide: 0.09 });
    k.burst(t, 0.07, 0.24, 'bandpass', 2200, 700, out);
    k.burst(t + 0.05, 0.75, 0.09, 'bandpass', 3400, 1500, out, { q: 5, a: 0.06 }); } },
  /** A dart in a hull: iron through plate, then the wire taking the strain. */
  dartIn: { bus: 'hits', takes: 0, dur: 0.76, play(k, t, out) {
    k.burst(t, 0.09, 0.3, 'lowpass', 2600, 300, out);
    k.clang(236, t, 0.5, 0.09, out);
    k.buzz('sawtooth', 100, 124, 2, 1.6, t + 0.06, 0.7, 0.06, out, { a: 0.1 }); } },
  /** Current going into a hull: down a wire's dart, or off a wall's wires. */
  zapped: { bus: 'hits', takes: 0, dur: 0.26, gap: 0.1, play(k, t, out) {
    k.buzz('square', 100, 100, 2.02, 2.4, t, 0.25, 0.07, out, { a: 0.01 });
    crackle(k, t, 0.16, 5, 0.12, out, 3300); } },
  /** A wire parting: a low string let go, whipping back. */
  wireSnaps: { bus: 'hits', takes: 0, dur: 0.75, play(k, t, out) {
    k.burst(t, 0.03, 0.26, 'highpass', 3000, 1800, out);
    k.buzz('triangle', 330, 92, 1.5, 1.8, t, 0.75, 0.13, out, { slide: 0.3 });
    k.burst(t + 0.05, 0.3, 0.08, 'bandpass', 2600, 700, out, { q: 3 }); } },
  /** Balls of lightning let go: two soft whumps, each with a fizz. */
  ballsOut: { bus: 'guns', takes: 0, dur: 0.72, play(k, t, out) {
    for (const d of [0, 0.16]) {
      k.tone('thump', 120, 190, t + d, 0.32, 0.2, out);
      k.burst(t + d, 0.55, 0.09, 'bandpass', 3000, 1900, out, { q: 1.6, a: 0.08 });
    } } },
  /** A ball of lightning near you: one short spit of it. They come quicker as it nears (stormear.js). */
  ballCrackle: { bus: 'warn', takes: 0, dur: 0.2, play(k, t, out) {
    crackle(k, t, 0.13, 5, 0.15, out, 2700);
    k.buzz('square', 74, 74, 2, 2, t, 0.2, 0.035, out, { a: 0.02 }); } },
  /** A wall's four rods leaving their cradles one after another: a latch and a kick each, their motors together after. */
  rodsOut: { bus: 'guns', takes: 0, dur: 2.53, play(k, t, out) {
    for (let i = 0; i < 4; i++) {
      const at = t + i * 0.32;
      k.clang(310 * k.about(0.04), at, 0.18, 0.08, out);
      k.tone('thump', 108, 44, at + 0.04, 0.26, 0.26, out, { slide: 0.1 });
      k.burst(at + 0.05, 1.5, 0.08, 'lowpass', 1500, 300, out, { a: 0.1 });
    } } },
  /** Its current coming on: a contactor closing, and the hum of the wires climbing to their pitch. */
  wallLive: { bus: 'warn', takes: 0, dur: 1, play(k, t, out) {
    k.burst(t, 0.05, 0.3, 'lowpass', 2400, 300, out);
    k.tone('thump', 96, 50, t, 0.24, 0.26, out);
    k.buzz('sawtooth', 50, 100, 2, 2, t + 0.04, 0.95, 0.09, out, { a: 0.4, slide: 0.4 }); } },
  /** A live wall near you: the steady buzz of its wires, a second and a bit of it at a time, each run into the next. */
  wallBuzz: { bus: 'ships', takes: 0, dur: 1.3, play(k, t, out) {
    k.tone('sawtooth', 100, 100, t, 1, 0.04, out, { a: 0.25, rel: 0.29 });
    k.tone('sawtooth', 200.6, 200.6, t, 1, 0.022, out, { a: 0.25, rel: 0.29 }); } },
  /** A rod shot out of a wall: it rings, and the wires past it go dead. */
  rodBreaks: { bus: 'blasts', takes: 0, dur: 0.72, play(k, t, out) {
    k.clang(172, t, 0.6, 0.12, out);
    k.burst(t, 0.12, 0.2, 'lowpass', 1800, 240, out);
    k.buzz('sawtooth', 100, 40, 2, 1.6, t + 0.05, 0.65, 0.07, out); } },
  /** The ring running up, `seconds` of it: a dynamo's whine climbing all the way to the surge, over the weight of it turning. */
  ringSpins: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 1, play(k, t, out, seconds) {
    k.buzz('sawtooth', 62, 370, 2, 0.8, t, seconds, 0.08, out, { a: seconds * 0.9 });
    k.tone('sine', 124, 740, t, seconds, 0.06, out, { a: seconds * 0.92 });
    k.burst(t, seconds, 0.24, 'lowpass', 120, 520, out, { deep: true, a: seconds * 0.9 }); } },
  /** The surge off its rim: a great flat whoosh going out over you, with lightning in its front. */
  surgeGoes: { bus: 'blasts', takes: 0, dur: 2, play(k, t, out) {
    k.tone('thump', 74, 30, t, 0.7, 0.36, out, { slide: 0.3 });
    k.burst(t, 2, 0.3, 'bandpass', 2400, 240, out, { q: 0.8, a: 0.08 });
    crackle(k, t + 0.04, 1.1, 14, 0.13, out, 2600); } },
  /** Its furnace swelling for `seconds`, you inside with it: a deep note opening out, till the pulse. */
  furnaceSwells: { bus: 'warn', takes: 1, dur: (seconds) => seconds, play(k, t, out, seconds) {
    k.tone('thump', 46, 92, t, seconds, 0.24, out, { a: seconds * 0.9 });
    k.burst(t, seconds, 0.2, 'lowpass', 200, 1300, out, { a: seconds * 0.9 }); } },
  /** The pulse: one blow of air and heat through you. */
  pulseGoes: { bus: 'blasts', takes: 0, dur: 1, play(k, t, out) {
    k.tone('thump', 110, 30, t, 0.7, 0.42, out, { slide: 0.25 });
    k.burst(t, 1, 0.3, 'lowpass', 1500, 110, out); } },
  /** All its gas let go: the ring's note running down, and a long roar of gas opening out into a rumble. */
  gasVents: { bus: 'warn', takes: 0, dur: 4.6, duck: 'warn', hold: 1, play(k, t, out) {
    k.buzz('sawtooth', 210, 34, 2, 0.8, t, 1.8, 0.08, out, { a: 0.05 });
    k.burst(t + 0.2, 3.2, 0.34, 'bandpass', 700, 2600, out, { q: 0.6, a: 0.7 });
    k.burst(t + 0.6, 4, 0.34, 'lowpass', 240, 70, out, { deep: true, a: 1.2 });
    k.tone('thump', 60, 26, t, 1.4, 0.3, out, { slide: 0.6 }); } },
  /** A strike in the cloud: the crack of it, and thunder rolling off after. */
  thunderClaps: { bus: 'blasts', takes: 0, dur: 2.2, play(k, t, out) {
    k.burst(t, 0.07, 0.5, 'bandpass', 3400, 800, out, { q: 0.6 });
    crackle(k, t + 0.02, 0.35, 11, 0.16, out, 3200);
    k.tone('thump', 80, 28, t + 0.02, 0.7, 0.34, out, { slide: 0.25 });
    k.burst(t + 0.08, 2.1, 0.26, 'lowpass', 520, 60, out, { deep: true });
    k.burst(t + 0.5, 1.2, 0.14, 'lowpass', 260, 70, out, { deep: true, a: 0.3 }); } },
  /** The great strike coming, `seconds` of it: every coil and the keep climbing together out of the rumble. */
  stormGathers: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 1, play(k, t, out, seconds) {
    k.buzz('sawtooth', 48, 192, 2, 1.4, t, seconds, 0.1, out, { a: seconds * 0.85 });
    k.tone('sine', 96, 1150, t, seconds, 0.06, out, { a: seconds * 0.9 });
    k.burst(t, seconds, 0.32, 'bandpass', 500, 4600, out, { q: 1, a: seconds * 0.9 });
    crackle(k, t + seconds * 0.45, seconds * 0.5, 14, 0.09, out, 3600); } },
  /** The great strike: the whole cloud at once, then thunder for seconds. */
  greatStrike: { bus: 'blasts', takes: 0, dur: 4.66, duck: 'big', hold: 1.5, play(k, t, out) {
    k.burst(t, 0.1, 0.6, 'bandpass', 4200, 700, out, { q: 0.5 });
    crackle(k, t + 0.02, 0.9, 26, 0.18, out, 3000);
    k.tone('thump', 96, 22, t, 1.3, 0.5, out, { slide: 0.4 });
    k.burst(t + 0.04, 4.6, 0.42, 'lowpass', 900, 45, out, { deep: true });
    k.burst(t + 0.9, 2.4, 0.22, 'lowpass', 300, 60, out, { deep: true, a: 0.5 }); } },
  /** It is spent: everything on it running down together, and a last few ticks of hot iron. */
  fortSpent: { bus: 'ships', takes: 0, dur: 1.62, play(k, t, out) {
    k.buzz('sawtooth', 260, 24, 2, 1.1, t, 1.6, 0.1, out, { a: 0.03, slide: 1.3 });
    k.tone('sine', 520, 60, t, 1.4, 0.06, out, { slide: 1.2 });
    for (let i = 0; i < 5; i++) k.clang(720 - 60 * i, t + 0.5 + i * 0.2, 0.12, 0.03, out); } },
  /** …and coming up again, `seconds` of it: its coils lit one after another, each a note higher, and the hum of its bubble closing over them. */
  fortWakes: { bus: 'warn', takes: 1, dur: (seconds) => seconds + 0.35, play(k, t, out, seconds) {
    for (let i = 0; i < 6; i++) {
      const at = t + (seconds * (i + 1)) / 7;
      k.tone('sine', 300 + 90 * i, 330 + 100 * i, at, 0.3, 0.09, out, { a: 0.01 });
      k.burst(at, 0.05, 0.14, 'bandpass', 3000 + 200 * i, 1400, out, { q: 1 });
    }
    k.buzz('sawtooth', 40, 170, 2, 1, t, seconds + 0.3, 0.08, out, { a: seconds * 0.8 }); } },
  /** A great coil gone: its hum running down to nothing under its own blast. */
  coilFalls: { bus: 'ships', takes: 0, dur: 1.5, play(k, t, out) {
    k.buzz('sawtooth', 220, 38, 2, 1.2, t + 0.1, 1.4, 0.09, out, { a: 0.03 });
    crackle(k, t + 0.1, 0.8, 10, 0.12, out, 2400); } },
  /** The bubble bursting, with the last of them: a sheet tearing from top to bottom, and the ring of what is left. */
  bubbleBursts: { bus: 'blasts', takes: 0, dur: 2.4, duck: 'big', hold: 1, play(k, t, out) {
    k.burst(t, 0.6, 0.4, 'bandpass', 4200, 600, out, { q: 0.6 });
    k.tone('thump', 92, 30, t + 0.08, 0.9, 0.4, out, { slide: 0.3 });
    crackle(k, t + 0.1, 1.2, 16, 0.14, out, 3200);
    k.buzz('sine', 620, 150, 1.41, 1.2, t + 0.1, 2.3, 0.07, out, { a: 0.05 }); } },
});
