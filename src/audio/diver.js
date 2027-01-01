// An ocean's diving warship's sounds (docs/superpowers/specs/2026-12-24-planet-fights-design.md): entries of sounds.js. When
// each is heard is diverear.js's. Every warning climbs or ticks through the `seconds` of its tell and ends as the attack comes.
// What comes from under the sea is low and dull, what is up in the air is sharp: with your eyes shut you know which it is.

export const DIVER_SOUNDS = Object.freeze({
  /** It hunts you from under the sea: one far, ringing ping. */
  diverPings: { bus: 'ships', takes: 0, dur: 1.5, gap: 0.5, play(k, t, out) {
    k.tone('sine', 742, 734, t, 0.16, 0.11, out);
    k.tone('sine', 740, 731, t + 0.04, 1.4, 0.05, out);
    k.tone('sine', 736, 728, t + 0.42, 1.08, 0.025, out, { a: 0.03 }); } },
  /** It turns on you: a ping close by, and the low double horn of a ship going to its guns. */
  diverWakes: { bus: 'warn', takes: 0, dur: 1.9, duck: 'warn', hold: 1, play(k, t, out) {
    k.tone('sine', 742, 734, t, 0.9, 0.1, out);
    for (const at of [0.3, 0.98]) {
      k.buzz('sawtooth', 82, 78, 1.01, 0.7, t + at, 0.62, 0.12, out, { a: 0.05 });
      k.buzz('sawtooth', 123, 117, 1.01, 0.7, t + at, 0.62, 0.07, out, { a: 0.05 });
    }
    k.burst(t + 0.3, 1.6, 0.07, 'lowpass', 300, 140, out, { a: 0.3 }); } },
  /** It goes down: its tanks blown, and the sea closing over it. */
  diverDives: { bus: 'ships', takes: 0, dur: 2.4, play(k, t, out) {
    k.burst(t, 0.9, 0.16, 'bandpass', 2600, 700, out, { q: 0.8, a: 0.05 });
    k.burst(t + 0.3, 2.1, 0.24, 'lowpass', 900, 110, out, { a: 0.5 });
    k.tone('sine', 120, 44, t + 0.3, 1.6, 0.14, out, { a: 0.3 }); } },
  /** The sea boiling where it will come up: a rumble that rises, and the air breaking out in it faster and faster. */
  diverBoils: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.8, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.32, 'lowpass', 180, 1300, out, { a: seconds * 0.85 });
    k.tone('sine', 52, 130, t, seconds, 0.13, out, { a: seconds * 0.8 });
    for (let i = 0; i < 12; i++) k.tone('sine', 190 + 34 * (i % 5), 420 + 50 * (i % 4), t + seconds * (1 - (1 - i / 12.5) ** 1.7), 0.09, 0.1, out); } },
  /** And up it comes: the sea thrown aside, and running off its plates. */
  diverRises: { bus: 'blasts', takes: 0, dur: 2.9, play(k, t, out) {
    k.tone('thump', 78, 26, t, 0.9, 0.45, out, { slide: 0.3 });
    k.burst(t, 1.1, 0.34, 'lowpass', 1700, 260, out, { a: 0.04 });
    k.burst(t + 0.35, 2.5, 0.14, 'bandpass', 3400, 1500, out, { q: 0.5, a: 0.4 }); } },
  /** Its lids thrown up off its vents, both rows, and the heat under them let out. */
  diverOpens: { bus: 'blasts', takes: 0, dur: 1.9, duck: 'blow', hold: 0.6, play(k, t, out) {
    for (let i = 0; i < 4; i++) k.clang(168 + 22 * i, t + 0.09 * i, 0.5, 0.11, out);
    k.burst(t + 0.1, 0.8, 0.14, 'bandpass', 260, 700, out, { q: 5, a: 0.4 });
    k.tone('triangle', 98, 147, t + 0.4, 1.5, 0.13, out, { a: 0.4 });
    k.burst(t + 0.4, 1.5, 0.1, 'bandpass', 1500, 2300, out, { q: 1, a: 0.5 }); } },
  /** Its missile doors sliding back, one after another, and a tone for each. */
  diverDoors: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.6, play(k, t, out, seconds) {
    for (let i = 0; i < 5; i++) {
      k.clang(230 + 24 * i, t + i * seconds * 0.15, 0.2, 0.08, out);
      k.tone('triangle', 330 * 1.122 ** i, 330 * 1.122 ** i, t + i * seconds * 0.15, 0.14, 0.09, out);
    }
    k.burst(t + seconds * 0.6, seconds * 0.4, 0.14, 'bandpass', 500, 2400, out, { q: 2, a: seconds * 0.35 }); } },
  /** A missile up out of it, and out of the sea with it. */
  diverSends: { bus: 'guns', takes: 0, dur: 0.95, gap: 0.06, play(k, t, out) {
    k.tone('thump', 104, 46, t, 0.24, 0.26, out, { slide: 0.12 });
    k.burst(t, 0.3, 0.2, 'lowpass', 700, 1800, out, { a: 0.03 });
    k.burst(t + 0.12, 0.83, 0.15, 'bandpass', 800, 3000, out, { q: 1.1, a: 0.06 }); } },
  /** The sea swelling under you before it goes up: a gulp that climbs. */
  diverSwells: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.6, play(k, t, out, seconds) {
    k.buzz('sine', 70, 330, 0.5, 1.4, t, seconds, 0.16, out, { a: seconds * 0.85 });
    k.burst(t, seconds, 0.24, 'lowpass', 180, 1500, out, { a: seconds * 0.9 }); } },
  /** The spout: a column of water going up like a shell. */
  diverSpouts: { bus: 'blasts', takes: 0, dur: 1.7, gap: 0.05, play(k, t, out) {
    k.tone('thump', 92, 28, t, 0.6, 0.45, out, { slide: 0.2 });
    k.burst(t, 0.7, 0.34, 'bandpass', 900, 2600, out, { q: 0.5, a: 0.03 });
    k.burst(t + 0.5, 1.2, 0.14, 'bandpass', 2800, 900, out, { q: 0.5, a: 0.3 }); } },
  /** Its two gun houses coming round on you: their turning gear grinding up, and a pip to every ring that closes. */
  diverLays: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.6, play(k, t, out, seconds) {
    k.buzz('sawtooth', 64, 152, 1.015, 0.8, t, seconds, 0.1, out, { a: seconds * 0.7 });
    k.burst(t, seconds, 0.1, 'bandpass', 380, 980, out, { q: 5, a: seconds * 0.7 });
    for (let i = 0; i < 4; i++) k.tone('square', 620 + 60 * i, 620 + 60 * i, t + (seconds * i) / 4, 0.05, 0.035, out); } },
  /** One of its heavy shells: a naval gun over open water. */
  diverShot: { bus: 'guns', takes: 0, dur: 1.5, gap: 0.05, play(k, t, out) {
    k.tone('thump', 112, 32, t, 0.6, 0.48, out, { slide: 0.2 });
    k.burst(t, 0.1, 0.34, 'bandpass', 1900, 700, out, { q: 0.7 });
    k.burst(t + 0.03, 1.45, 0.17, 'lowpass', 1000, 110, out, { a: 0.02 }); } },
  /** Its small guns finding you: two quick ratchets. */
  diverTurns: { bus: 'warn', takes: 0, dur: 0.33, play(k, t, out) {
    for (let i = 0; i < 4; i++) k.burst(t + i * 0.08, 0.05, 0.12, 'bandpass', 1500 + 180 * i, 1100, out, { q: 3 });
    k.tone('square', 980, 980, t + 0.25, 0.08, 0.035, out); } },
  /** …and firing, two together. */
  diverGuns: { bus: 'guns', takes: 0, dur: 0.17, gap: 0.05, play(k, t, out) {
    k.tone('thump', 215, 84, t, 0.15, 0.2, out, { slide: 0.06 });
    k.burst(t, 0.12, 0.15, 'bandpass', 2100, 800, out, { q: 0.9 }); } },
  /** Its lids coming down on the fire under them: the arms groaning, and steam shut in climbing to a scream. */
  diverShuts: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.8, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.2, 'bandpass', 700, 5600, out, { q: 3, a: seconds * 0.9 });
    k.buzz('sawtooth', 110, 58, 1.02, 0.8, t, seconds, 0.09, out, { a: seconds * 0.4 });
    k.tone('sine', 210, 1180, t, seconds, 0.06, out, { a: seconds * 0.9 }); } },
  /** And out from under them it comes. */
  diverSteams: { bus: 'blasts', takes: 0, dur: 1.7, play(k, t, out) {
    for (const at of [0, 0.06]) k.clang(140, t + at, 0.45, 0.12, out);
    k.tone('thump', 100, 38, t, 0.5, 0.36, out, { slide: 0.18 });
    k.burst(t, 1.7, 0.36, 'bandpass', 3600, 900, out, { q: 0.5, a: 0.04 }); } },
  /** A gun house shot out: its shells going up inside it. */
  diverHouse: { bus: 'blasts', takes: 0, dur: 1.42, play(k, t, out) {
    k.tone('thump', 104, 30, t, 0.8, 0.5, out, { slide: 0.24 });
    k.burst(t, 1.4, 0.3, 'bandpass', 1300, 200, out, { q: 0.6 });
    for (let i = 0; i < 5; i++) k.burst(t + 0.16 + 0.11 * i, 0.07, 0.15, 'bandpass', 2500 - 260 * i, 1000, out, { q: 1.3 });
    k.clang(196, t + 0.04, 0.7, 0.12, out); } },
  /** It is sunk: its back breaks, the two halves groan as they stand up, and the sea takes them with the last of their air. */
  diverSinks: { bus: 'blasts', takes: 0, dur: 7.2, duck: 'blow', hold: 1.5, play(k, t, out) {
    k.tone('thump', 88, 22, t, 1.3, 0.65, out, { slide: 0.35 });
    k.burst(t, 1.6, 0.4, 'lowpass', 1500, 120, out);
    k.burst(t + 0.85, 0.14, 0.4, 'bandpass', 2300, 700, out, { q: 0.8 });
    for (let i = 0; i < 3; i++) k.clang(132 + 27 * i, t + 0.85 + 0.12 * i, 0.9, 0.12, out);
    k.burst(t + 1.1, 2.8, 0.26, 'bandpass', 560, 120, out, { q: 7, a: 0.5 });
    k.buzz('sawtooth', 84, 31, 1.02, 0.9, t + 1.1, 3.4, 0.12, out, { a: 0.5 });
    k.burst(t + 2.6, 4.6, 0.26, 'lowpass', 1100, 90, out, { a: 1.6 });
    for (let i = 0; i < 8; i++) k.tone('sine', 210 - 12 * i, 330 - 14 * i, t + 4 + 0.36 * i, 0.12, 0.06, out); } },
});
