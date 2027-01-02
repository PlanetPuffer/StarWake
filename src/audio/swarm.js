// The Swarm's sounds (docs/superpowers/specs/2026-12-24-swarm-design.md §8): entries of sounds.js. When each is heard is
// swarmear.js's. A machine, flat and electric: its hum has no flutter in it, or a few hundred drones would be insects.
import { HYPERSPACE_TIME } from '../sim/hyperspace.js';
import { drop, leave } from './arrivals.js';

const LOW = 60;      // Hz, the hum's note
const RUN = 0.3;     // s a piece of a held sound lets go over, as long as the next takes to come up
const TICK = 0.075;  // s from one radio tick to the next

// Each piece of a held sound goes on where the last one is in its wave, as two out of step would cancel while they cross: all of
// one note are in step with the clock.
/** When a note of `f` hertz begins, at `t` or just after. */
const inStep = (f, t) => Math.ceil(t * f - 1e-6) / f;
/** How long a glide from `from` hertz to `to` takes, begun at `t`: the longest in `seconds` that ends in step. */
function glide(from, to, t, seconds) {
  if (from === to) return seconds;
  const drifts = (to - from) / Math.log(to / from) - to; // waves a second it gains on a steady `to`
  const step = 1 / Math.abs(drifts), out = to * t - drifts * seconds; // out of step by so many waves, were it the whole of `seconds`
  const less = (((drifts > 0 ? -out : out) % 1) + 1) % 1 * step;
  return less < seconds ? seconds - less : seconds; // too short a one to put right
}
const RUNS_ON = Object.freeze({ a: RUN, rel: RUN });
/** One note of a held sound, `seconds` of it and its letting go. */
function held(k, type, from, to, t, seconds, peak, out) {
  const at = inStep(from, t);
  k.tone(type, from, to, at, seconds, peak, out, { ...RUNS_ON, slide: glide(from, to, at, seconds) });
}

export const SWARM_SOUNDS = Object.freeze({
  /** The mass, one voice for all of it: `piece` is `{ seconds, share, from, to }`, how much of it there still is and its pitch as it begins and ends, times its own note. Its weight goes first as it dies; what is left is a thin line. */
  swarmHum: { bus: 'ships', takes: 1, dur: ({ seconds }) => seconds + RUN, play(k, t, out, { seconds, share, from, to }) {
    held(k, 'thump', LOW * from, LOW * to, t, seconds, 0.075 * share, out);
    held(k, 'square', 2 * LOW * from, 2 * LOW * to, t, seconds, 0.014 * Math.sqrt(share), out);
    held(k, 'triangle', 5 * LOW * from, 5 * LOW * to, t, seconds, 0.03 * Math.sqrt(share), out); } },
  /** A command drone gives the order: three short radio ticks. */
  swarmOrders: { bus: 'warn', takes: 0, sure: true, dur: 0.24, message: true, play(k, t, out) {
    for (let i = 0; i < 3; i++) {
      k.tone('square', 1480, 1480, t + i * TICK, 0.022, 0.07, out);
      k.burst(t + i * TICK, 0.018, 0.12, 'bandpass', 3100, 2600, out, { q: 1.5 });
    } } },
  /** The wall's guns lighting, `seconds` of it: a whine rising all the way to the shot. */
  wallLights: { bus: 'warn', takes: 1, sure: true, dur: (seconds) => seconds, duck: 'warn', play(k, t, out, seconds) {
    k.tone('triangle', 330, 1320, t, seconds, 0.09, out, { a: seconds * 0.9 });
    k.tone('sawtooth', 332, 1328, t, seconds, 0.022, out, { a: seconds * 0.9 });
    k.burst(t, seconds, 0.05, 'bandpass', 900, 3600, out, { q: 4, a: seconds * 0.9 }); } },
  /** All of them at once: one flat crack. */
  wallCracks: { bus: 'blasts', takes: 0, sure: true, dur: 0.24, play(k, t, out) {
    k.burst(t, 0.07, 0.5, 'bandpass', 1500, 1100, out, { q: 0.6 });
    k.tone('square', 210, 150, t, 0.11, 0.16, out);
    k.tone('thump', 118, 66, t, 0.22, 0.26, out); } },
  /** A drone's gun lighting: one dry tap, from where it is. A ring of them is a run of taps going round you. */
  droneTap: { bus: 'warn', takes: 0, dur: 0.05, play(k, t, out) {
    const f = 900 * k.about(0.04);
    k.tone('triangle', f, f * 0.72, t, 0.045, 0.16, out);
    k.burst(t, 0.012, 0.16, 'bandpass', 2300, 1700, out, { q: 1.4 }); } },
  /** And its bolt away, half a second after: small, low and soft beside the tap. */
  droneShot: { bus: 'guns', takes: 0, dur: 0.1, gap: 0.04, play(k, t, out) {
    k.buzz('sawtooth', 310 * k.about(0.06), 120, 0.13, 2.4, t, 0.09, 0.06, out, { a: 0.004 }); } },
  /** A stream straightening into its dive: an engine note falling as it comes. */
  streamDives: { bus: 'warn', takes: 0, sure: true, dur: 1.7, duck: 'warn', hold: 0.7, play(k, t, out) {
    k.buzz('sawtooth', 520, 116, 0.5, 0.7, t, 1.7, 0.1, out, { a: 0.1, hold: 0.9 });
    k.tone('triangle', 780, 174, t, 1.7, 0.06, out, { a: 0.1, hold: 0.9 });
    k.burst(t, 1.7, 0.1, 'bandpass', 2400, 420, out, { q: 1.2, a: 0.3 }); } },
  /** A missile let go of its rack: a clunk. */
  rackDrops: { bus: 'blasts', takes: 0, dur: 0.2, play(k, t, out) {
    k.clang(172, t, 0.18, 0.12, out);
    k.tone('thump', 132, 62, t, 0.13, 0.24, out);
    k.burst(t + 0.05, 0.02, 0.12, 'bandpass', 1300, 800, out, { q: 2 }); } },
  /** The spear drawing back, `seconds` till it charges: the hum falls out from under everything, and then nothing. */
  spearDraws: { bus: 'warn', takes: 1, sure: true, dur: (seconds) => seconds - 0.5, duck: (seconds) => ({ kind: 'alarm', wait: 0, hold: seconds }), play(k, t, out, seconds) {
    const falls = seconds - 0.5;
    k.tone('thump', LOW, LOW * 0.42, t, falls, 0.17, out, { a: 0.03, hold: 0.25 });
    k.tone('square', 4 * LOW, 1.6 * LOW, t, falls, 0.04, out, { a: 0.03 });
    k.tone('triangle', 10 * LOW, 4 * LOW, t, falls, 0.09, out, { a: 0.03, hold: 0.25 }); } },
  /** Its charge, half a second and a bit of one long roar, each run into the next; `opens`, the first of it, which comes out of the silence at once. */
  spearRoars: { bus: 'warn', takes: 1, sure: true, dur: 0.5 + RUN, duck: 'warn', play(k, t, out, opens) {
    const shape = opens ? { a: 0.05, rel: RUN } : RUNS_ON;
    k.tone('sawtooth', 72, 72, inStep(72, t), 0.5, 0.1, out, shape);
    k.tone('thump', 48, 48, inStep(48, t), 0.5, 0.2, out, shape);
    k.burst(t, 0.5, 0.3, 'bandpass', 620, 620, out, { ...shape, q: 0.6 });
    k.burst(t, 0.5, 0.1, 'bandpass', 2300, 2300, out, { ...shape, q: 0.8 }); } },
  /** The cage closing, one side's half second and a bit of it: `shut` is how far it has, 0 to 1. The hum climbs an octave and a half, and once every gun is lit (`lit`) it beats. */
  cageCloses: { bus: 'ships', takes: 2, dur: 0.5 + RUN, duck: 'warn', play(k, t, out, shut, lit) {
    const f = LOW * 2.8 ** shut, loud = 0.6 + 0.8 * shut;
    held(k, 'thump', f, f, t, 0.5, 0.08 * loud, out);
    held(k, 'square', 2 * f, 2 * f, t, 0.5, 0.02 * loud, out);
    held(k, 'triangle', 4 * f, 4 * f, t, 0.5, 0.04 * loud, out);
    if (lit) for (const d of [0, 0.25]) k.tone('square', 6 * f, 6 * f, t + d, 0.09, 0.035, out, { a: 0.01 }); } },
  /** It shuts on you. */
  cageShuts: { bus: 'blasts', takes: 0, sure: true, dur: 0.62, play(k, t, out) {
    k.burst(t, 0.06, 0.4, 'bandpass', 1900, 700, out, { q: 0.7 });
    k.clang(148, t, 0.6, 0.14, out);
    k.tone('thump', 120, 40, t, 0.4, 0.34, out); } },
  /** The drill winding up, `seconds` till it comes: a motor running up through its gears. */
  drillWinds: { bus: 'warn', takes: 1, sure: true, dur: (seconds) => seconds, duck: 'warn', play(k, t, out, seconds) {
    k.buzz('sawtooth', 52, 156, 0.6, 1.4, t, seconds, 0.12, out, { a: 0.05, slide: seconds });
    k.tone('triangle', 7 * LOW, 21 * LOW, t, seconds, 0.05, out, { a: 0.1, slide: seconds });
    for (let i = 0; i < 6; i++) k.burst(t + seconds * (1 - 0.72 ** i), 0.05, 0.14, 'bandpass', 1500 + 200 * i, 1100, out, { q: 2 }); } },
  /** Its warship's drones coming together into a gun, for `seconds`: they lock on to each other one after another, each lower and heavier than the last, and the breech shuts. */
  cannonDraws: { bus: 'warn', takes: 1, sure: true, dur: (seconds) => seconds + 0.5, duck: 'warn', play(k, t, out, seconds) {
    for (let i = 0; i < 9; i++) {
      const at = t + seconds * (1 - 0.8 ** i) * 1.1, f = 620 - 48 * i;
      k.burst(at, 0.03, 0.24 + 0.015 * i, 'bandpass', 2100 - 120 * i, 900, out, { q: 1.4 });
      k.tone('triangle', f, f * 0.9, at, 0.09, 0.1, out);
    }
    k.buzz('sawtooth', 48, 96, 0.6, 1.4, t, seconds, 0.09, out, { a: seconds * 0.6, slide: seconds });
    k.clang(147, t + seconds, 0.5, 0.13, out);
    k.tone('thump', 96, 44, t + seconds, 0.4, 0.34, out); } },
  /** It throws one of them: a heavy catapult, and the drone's engines away after it. */
  cannonThrows: { bus: 'blasts', takes: 0, sure: true, dur: 0.5, gap: 0.2, play(k, t, out) {
    k.tone('thump', 150, 40, t, 0.34, 0.5, out);
    k.burst(t, 0.09, 0.42, 'bandpass', 900, 260, out, { q: 0.7 });
    k.clang(196, t, 0.26, 0.1, out);
    k.tone('sawtooth', 190, 620, t + 0.05, 0.42, 0.05, out, { a: 0.05 }); } },
  /** One bursts: a flat electric slap and a ring of it going out. */
  shockBursts: { bus: 'blasts', takes: 0, sure: true, dur: 0.8, gap: 0.12, play(k, t, out) {
    k.tone('thump', 118, 34, t, 0.5, 0.46, out);
    k.burst(t, 0.05, 0.36, 'highpass', 3600, 1500, out);
    k.buzz('sawtooth', 540, 60, 0.4, 1.6, t, 0.55, 0.13, out);
    k.burst(t + 0.04, 0.7, 0.18, 'bandpass', 2600, 240, out, { q: 1.6 }); } },
  /** It turning, half a second and a bit, each run into the next: a flat whine with a beat in it; through a rock (`chews`), stone under it. */
  drillTurns: { bus: 'warn', takes: 1, sure: true, dur: 0.5 + RUN, duck: 'warn', play(k, t, out, chews) {
    held(k, 'sawtooth', chews ? 117 : 156, chews ? 117 : 156, t, 0.5, 0.07, out);
    held(k, 'triangle', 21 * LOW, 21 * LOW, t, 0.5, 0.05, out);
    for (let i = 0; i < 4; i++) k.burst(t + i * 0.125, 0.07, chews ? 0.34 : 0.14, 'bandpass', chews ? 340 : 1500, chews ? 180 : 1200, out, { q: chews ? 0.6 : 1.6 }); } },
  /** The few that mean to clamp on, blinking: two quick low notes, twice. */
  clampsBlink: { bus: 'warn', takes: 0, sure: true, dur: 0.58, gap: 0.4, play(k, t, out) {
    for (const d of [0, 0.36]) for (const e of [0, 0.12]) k.tone('square', e ? 440 : 587, e ? 440 : 587, t + d + e, 0.08, 0.08, out, { a: 0.004 }); } },
  /** One taking hold of your hull: a magnet's thud and its latch. */
  clampTakes: { bus: 'hits', takes: 0, sure: true, dur: 0.3, gap: 0.08, play(k, t, out) {
    k.tone('thump', 150, 70, t, 0.12, 0.3, out);
    k.clang(310, t + 0.05, 0.22, 0.1, out); } },
  /** They let go all at once. */
  clampsOff: { bus: 'hits', takes: 0, sure: true, dur: 0.32, play(k, t, out) {
    k.burst(t, 0.3, 0.28, 'bandpass', 700, 2400, out, { q: 0.9 });
    k.clang(420, t, 0.3, 0.08, out); } },
  /** The rest called back to one that is hurt: one sharp alarm chirp, then their rush. */
  swarmRallies: { bus: 'warn', takes: 0, sure: true, dur: 1.1, duck: 'warn', play(k, t, out) {
    k.tone('square', 1175, 2350, t, 0.13, 0.09, out, { slide: 0.05, hold: 0.07 });
    k.tone('sine', 2350, 4700, t, 0.13, 0.05, out, { slide: 0.05, hold: 0.07 });
    k.burst(t + 0.2, 0.9, 0.3, 'bandpass', 420, 2700, out, { q: 0.8, a: 0.55 });
    k.tone('thump', LOW, 2 * LOW, t + 0.2, 0.9, 0.14, out, { a: 0.55 }); } },
  /** A drone hit: a snap of thin tin. */
  droneSnap: { bus: 'hits', takes: 0, dur: 0.07, play(k, t, out) {
    const f = 1500 * k.about(0.12);
    k.burst(t, 0.03, 0.2, 'bandpass', 2700 * k.about(0.1), 1500, out, { q: 1.1 });
    k.tone('triangle', f, f * 0.8, t, 0.06, 0.06, out);
    k.tone('triangle', f * 1.47, f * 1.2, t, 0.04, 0.035, out); } },
  /** A hole torn in them: sheet metal ripping. */
  droneRip: { bus: 'hits', takes: 0, dur: 0.34, gap: 0.12, play(k, t, out) {
    for (let i = 0; i < 6; i++) k.burst(t + 0.02 + 0.045 * i * k.about(0.15), 0.04, 0.2 - 0.02 * i, 'bandpass', 2500 - 260 * i, 1100, out, { q: 1.6 });
    k.burst(t, 0.33, 0.12, 'bandpass', 1500, 420, out, { q: 0.9 }); } },
  /** A burst of a fallen command drone's drones lighting up to ram you: their engines cough alight one after another, faster and faster, low and rough where the missile warning is high and clean. */
  burstLights: { bus: 'warn', takes: 0, sure: true, dur: 0.8, gap: 0.4, play(k, t, out) {
    [0, 0.22, 0.4, 0.54, 0.65, 0.73].forEach((at, i) => {
      const loud = 0.6 + 0.08 * i, long = i === 5 ? 0.07 : 0.1;
      k.burst(t + at, long, 0.3 * loud, 'bandpass', 520 + 90 * i, 380, out, { q: 0.9 });
      k.buzz('sawtooth', 96 + 16 * i, 80 + 16 * i, 0.5, 1.2, t + at, long, 0.17 * loud, out, { a: 0.006 });
    }); } },
  /** The burst going by you, a rush that falls as it passes; or, `struck`, breaking on your hull. */
  burstDives: { bus: 'blasts', takes: 1, dur: (struck) => (struck ? 0.34 : 0.5), gap: (struck) => (struck ? 0.1 : 0.35), play(k, t, out, struck) {
    if (struck) {
      k.burst(t, 0.08, 0.42, 'bandpass', 1250, 480, out, { q: 0.7 });
      k.clang(233, t, 0.32, 0.12, out);
      k.tone('thump', 128, 48, t, 0.24, 0.3, out);
    } else {
      k.burst(t, 0.5, 0.3, 'bandpass', 1700, 300, out, { q: 1, a: 0.14 });
      k.tone('sawtooth', 210, 92, t, 0.5, 0.07, out, { a: 0.14 });
    } } },
  /** A command drone falls, and its drones' lights go out: the hum sags. The `last` of them, and it winds all the way down and stops. */
  swarmStops: { bus: 'ships', takes: 1, sure: true, dur: (last) => (last ? 2.9 : 1.1), gap: (last) => (last ? 0 : 0.3), play(k, t, out, last) {
    if (last) {
      k.tone('thump', LOW, LOW * 0.3, t, 2.9, 0.2, out, { hold: 1.2 });
      k.tone('square', 4 * LOW, LOW, t, 2.4, 0.035, out, { hold: 0.8 });
      k.tone('triangle', 10 * LOW, 2 * LOW, t, 2, 0.08, out, { hold: 0.6 });
    } else {
      k.tone('thump', 1.5 * LOW, 0.75 * LOW, t, 1.1, 0.18, out, { hold: 0.35 });
      k.tone('triangle', 8 * LOW, 3 * LOW, t, 0.9, 0.08, out, { hold: 0.25 });
    } } },
  /** The launch ship in from hyperspace: a long flat slab, and its racks unlatching down its side. */
  launchShipIn: { bus: 'ships', takes: 0, sure: true, dur: HYPERSPACE_TIME + 1.62, duck: () => ({ kind: 'big', wait: HYPERSPACE_TIME * 0.6, hold: 1 }), play(k, t, out) {
    const there = drop(k, t, out, { time: HYPERSPACE_TIME, size: 0.85 });
    k.clang(98, there, 1.6, 0.09, out);
    k.clang(147, there + 0.03, 1.1, 0.05, out);
    for (let i = 0; i < 5; i++) k.burst(there + 0.45 + i * 0.09, 0.03, 0.14, 'bandpass', 1500 - 90 * i, 800, out, { q: 2 }); } },
  /** A rack of it emptying, for so many `seconds`: a run of hard clacks, bolts thrown one after another. */
  rackEmpties: { bus: 'blasts', takes: 1, sure: true, dur: (seconds) => seconds, play(k, t, out, seconds) {
    const run = Math.round((seconds - 0.16) / 0.105), step = (seconds - 0.16) / run;
    for (let i = 0; i <= run; i++) {
      const at = t + i * step, f = 392 * k.about(0.03);
      k.burst(at, 0.022, 0.34, 'bandpass', 1900 * k.about(0.05), 900, out, { q: 1.3 });
      k.tone('triangle', f, f, at, 0.1, 0.09, out);
      k.tone('triangle', 2.31 * f, 2.31 * f, at, 0.06, 0.05, out);
      k.tone('thump', 150, 70, at, 0.09, 0.24, out);
    } } },
  /** Empty, it turns to its engines: two locks shot home, and it is gone. */
  launchShipOut: { bus: 'ships', takes: 0, sure: true, dur: 2, play(k, t, out) {
    for (const d of [0, 0.16]) k.clang(196, t + d, 0.3, 0.09, out);
    leave(k, t + 0.5, out, 'capital'); } },
});
