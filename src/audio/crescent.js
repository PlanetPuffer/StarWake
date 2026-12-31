// The Crescent's own sounds (sim/crescent.js; its fight, docs/mockups/bloom-cruiser/README.md): wet rope, shell and a
// throat. What matters most is the cradle's: its lids go by one after another, higher each time, for as long as you
// have to reach the gate before what it woke is out.
import { PASSAGE } from '../sim/crescent.js';
import { PACK } from '../sim/crescentbrood.js';
import { BURNS } from '../sim/crescentbeam.js';
import { THORN, THORN_TELL } from '../sim/crescentthorns.js';

const LIDS = 4, LIFT = 98; // its bays, and the first one's note, Hz
const THROUGH = PASSAGE.shut + PASSAGE.aft; // s from the cradle's shutting to a raider in the gate
const LET_GO = 0.15; // s the howl of its beam takes to go out, at the end of the burn

export const CRESCENT_SOUNDS = Object.freeze({
  /** It has come: a long low call out of the hull, answered from its other end. */
  crescentCalls: { bus: 'warn', takes: 0, dur: 3.1, duck: 'warn', play(k, t, out) {
    for (const [d, f] of [[0, 73.4], [1.25, 98]]) {
      k.buzz('sawtooth', f, f * 0.8, 1.5, 1.1, t + d, 1.8, 0.1, out, { a: 0.5 });
      k.tone('triangle', f * 2, f * 1.56, t + d, 1.8, 0.1, out, { a: 0.6 });
    }
    k.burst(t, 2.8, 0.09, 'lowpass', 240, 90, out, { deep: true, a: 0.8 }); } },
  /** It swings its bow round to fire: its whole frame groans, two notes bending down into one. */
  crescentTurns: { bus: 'warn', takes: 0, dur: 2.12, play(k, t, out) {
    k.buzz('sawtooth', 98, 65, 1.5, 1.2, t, 2.1, 0.11, out, { a: 0.35, slide: 1.4 });
    k.buzz('sawtooth', 131, 65, 1.5, 1, t + 0.2, 1.9, 0.08, out, { a: 0.35, slide: 1.4 });
    k.burst(t, 2, 0.1, 'lowpass', 320, 110, out, { deep: true, a: 0.6 }); } },
  /** Its horns feed the ball and its engines draw breath: air going in, and two notes that climb to one as the ball grows. */
  crescentWinds: { bus: 'warn', takes: 0, dur: BURNS.wind + 0.02, duck: 'warn', play(k, t, out) {
    const long = BURNS.wind;
    k.burst(t, long, 0.2, 'bandpass', 180, 2600, out, { q: 1.1, a: long * 0.8 });
    k.buzz('sawtooth', 110, 440, 1.5, 1, t, long, 0.1, out, { a: long * 0.5, slide: long });
    k.buzz('sawtooth', 73.4, 440, 1.5, 1, t, long, 0.09, out, { a: long * 0.5, slide: long });
    for (let i = 0; i < 7; i++) k.tone('triangle', 330 * 1.1 ** i, 345 * 1.1 ** i, t + (long * 0.92 * i) / 7, 0.16, 0.05 + 0.008 * i, out); } },
  /** Its beam burns out of the ball: a crack, then a howl held on the fifth for as long as it burns, its engines under it. Cut where the burn ends early (main.js). */
  crescentFires: { bus: 'warn', takes: 0, dur: BURNS.fire, duck: 'warn', play(k, t, out) {
    const till = BURNS.fire - LET_GO, held = { a: 0.04, rel: LET_GO };
    k.tone('thump', 140, 38, t, 0.55, 0.5, out);
    k.burst(t, 0.12, 0.3, 'highpass', 2200, 900, out);
    for (const [f, v] of [[220, 0.11], [330, 0.08]]) k.buzz('sawtooth', f, f * 0.97, 1.01, 0.8, t + 0.02, till - 0.02, v, out, held);
    k.burst(t + 0.05, till - 0.05, 0.2, 'lowpass', 700, 120, out, { ...held, deep: true, a: 0.4 });
    k.burst(t, till, 0.07, 'bandpass', 3200, 1900, out, { ...held, q: 2.5, a: 0.05 }); } },
  /** Spent: its fires choke, and its plates fall open one after another. */
  crescentSpent: { bus: 'ships', takes: 0, dur: 1.62, play(k, t, out) {
    k.burst(t, 1.5, 0.18, 'lowpass', 600, 70, out, { a: 0.05 });
    k.buzz('triangle', 147, 55, 2, 0.8, t, 1.6, 0.13, out, { slide: 1.4 });
    for (let i = 0; i < 4; i++) { k.burst(t + 0.5 + i * 0.28, 0.07, 0.13, 'bandpass', 1100 - i * 120, 500, out, { q: 4 }); k.tone('thump', 110, 60, t + 0.5 + i * 0.28, 0.14, 0.14, out); } } },
  /** Nothing to haul, and something moves inside it: wet knocks nearing the stern, a throat behind them, till the gate opens. */
  broodStirs: { bus: 'warn', takes: 0, dur: PACK.tell + 0.02, play(k, t, out) {
    for (let i = 0; i < 5; i++) { const at = t + (PACK.tell * i) / 5; k.tone('thump', 90 + i * 14, 50, at, 0.18, 0.2, out); k.burst(at, 0.09, 0.14, 'bandpass', 520 + i * 130, 260, out, { q: 3 }); }
    k.buzz('sawtooth', 73.4, 110, 1.5, 1.1, t + 0.3, PACK.tell - 0.3, 0.09, out, { a: 0.6, slide: 1 }); } },
  /** One of its own pushed out of the gate: a wet pop and a small shriek. */
  broodOut: { bus: 'ships', takes: 0, dur: 0.6, play(k, t, out) {
    k.tone('thump', 210, 80, t, 0.14, 0.24, out);
    k.burst(t, 0.16, 0.18, 'lowpass', 1500, 300, out);
    const f = 620 * k.about(0.12);
    k.buzz('sawtooth', f, f * 1.5, 1.41, 1, t + 0.08, 0.45, 0.07, out, { a: 0.03, slide: 0.15 }); } },
  /** A horn lights to throw its thorns: a rattle that climbs from its root to its tip, and holds there. */
  thornsLit: { bus: 'warn', takes: 0, dur: THORN_TELL + 0.02, play(k, t, out) {
    for (let i = 0; i < 9; i++) {
      const at = t + (THORN.light * i) / 9, f = 392 * 1.09 ** i;
      k.burst(at, 0.05, 0.16, 'bandpass', f * 4, f * 3, out, { q: 6 });
      k.tone('triangle', f, f * 1.06, at, 0.12, 0.07, out);
    }
    k.buzz('sawtooth', 185, 370, 1.5, 1, t, THORN_TELL, 0.07, out, { a: 0.5, slide: THORN.light }); } },
  /** Its thorns go: nine dry snaps run together, and the air they tear. */
  thornsThrown: { bus: 'ships', takes: 0, dur: 0.8, play(k, t, out) {
    for (let i = 0; i < 5; i++) k.burst(t + i * 0.018, 0.05, 0.2, 'highpass', 1900 + i * 240, 900, out);
    k.tone('thump', 150, 55, t, 0.22, 0.3, out);
    k.burst(t + 0.03, 0.7, 0.16, 'bandpass', 2400, 500, out, { q: 1.6, a: 0.02 }); } },
  /** A line thrown: a wet crack, and the length of it whipping out. */
  lineThrown: { bus: 'ships', takes: 0, dur: 0.75, play(k, t, out) {
    k.tone('thump', 170, 62, t, 0.2, 0.3, out);
    k.burst(t, 0.09, 0.16, 'bandpass', 900, 2600, out, { q: 1.4 });
    k.burst(t + 0.05, 0.65, 0.12, 'bandpass', 620 * k.about(0.1), 2400, out, { q: 3, a: 0.2 }); } },
  /** It has hold of a wreck: the line pulls taut and the cage closes, rib by rib. */
  lineHeld: { bus: 'ships', takes: 0, dur: 0.9, play(k, t, out) {
    k.buzz('triangle', 110, 220, 2.01, 0.6, t, 0.55, 0.12, out, { slide: 0.2, a: 0.02 });
    for (let i = 0; i < 4; i++) k.burst(t + 0.18 + i * 0.09, 0.06, 0.12, 'bandpass', 1500 - i * 180, 700, out, { q: 5 });
    k.clang(147, t + 0.5, 0.38, 0.05, out); } },
  /** A line cut: it parts with a snap, and its end goes slack. */
  lineLost: { bus: 'ships', takes: 0, dur: 0.72, play(k, t, out) {
    k.burst(t, 0.05, 0.26, 'highpass', 2600, 1200, out);
    k.buzz('triangle', 330, 82, 2.01, 0.7, t, 0.7, 0.13, out, { slide: 0.35 });
    k.tone('thump', 120, 45, t, 0.2, 0.22, out); } },
  /** The cradle shuts on one, and the lids lift one after another toward the stern, each higher than the last. */
  cradleShut: { bus: 'warn', takes: 0, dur: THROUGH + 0.2, play(k, t, out) {
    k.tone('thump', 96, 34, t + PASSAGE.shut * 0.8, 0.5, 0.36, out);
    k.burst(t + PASSAGE.shut * 0.8, 0.3, 0.18, 'lowpass', 900, 160, out);
    for (let i = 0; i < LIDS; i++) {
      const at = t + PASSAGE.shut + (PASSAGE.aft * (i + 0.6)) / LIDS, f = LIFT * 1.26 ** i;
      k.buzz('sawtooth', f, f * 1.35, 1.5, 0.9, at, 0.5, 0.09 + 0.015 * i, out, { a: 0.12 });
      k.burst(at, 0.08, 0.13, 'bandpass', 1300, 600, out, { q: 4 });
      k.tone('triangle', f * 2, f * 2.7, at, 0.45, 0.07, out, { a: 0.1 });
    } } },
  /** Its gate opens on one awake: the petals part, a breath out of the hull, and a shriek. */
  raiderOut: { bus: 'warn', takes: 0, dur: 1.5, play(k, t, out) {
    k.burst(t, 1.1, 0.2, 'lowpass', 1400, 140, out, { a: 0.05 });
    k.tone('thump', 130, 46, t, 0.4, 0.3, out);
    k.buzz('sawtooth', 294, 523, 1.41, 1.2, t + 0.15, 0.6, 0.1, out, { a: 0.1, slide: 0.3 });
    k.buzz('sawtooth', 440, 196, 1.41, 1, t + 0.7, 0.75, 0.08, out, { a: 0.04 }); } },
  /** It is clear, and flies: its fires catch. */
  raiderClear: { bus: 'ships', takes: 0, dur: 0.8, play(k, t, out) {
    k.buzz('sawtooth', 65, 175, 2, 0.8, t, 0.75, 0.12, out, { slide: 0.45, a: 0.08 });
    k.burst(t, 0.75, 0.12, 'bandpass', 300, 1500, out, { q: 1.2, a: 0.15 }); } },
});
