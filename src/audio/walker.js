// A planet's great walker's sounds (docs/superpowers/specs/2026-12-24-planet-fights-design.md): entries of sounds.js. When
// each is heard is walkerear.js's. Every warning climbs or ticks through the `seconds` of its tell and ends as the attack comes.

export const WALKER_SOUNDS = Object.freeze({
  /** One of its feet coming down: a low knock through the ground, and the leg taking the weight. */
  walkerStep: { bus: 'ships', takes: 0, dur: 0.9, gap: 0.12, play(k, t, out) {
    k.tone('thump', 62, 30, t, 0.5, 0.4, out, { slide: 0.2 });
    k.burst(t, 0.35, 0.16, 'lowpass', 420, 90, out);
    k.burst(t + 0.12, 0.7, 0.03, 'bandpass', 300, 190, out, { q: 5, a: 0.2 }); } },
  /** It turns on you: its whole body swinging round on its motors, and a low horn. */
  walkerWakes: { bus: 'warn', takes: 0, dur: 1.82, duck: 'warn', hold: 1, play(k, t, out) {
    k.buzz('sawtooth', 58, 58, 1.01, 0.6, t, 1.3, 0.12, out, { a: 0.12 });
    k.buzz('sawtooth', 87, 87, 1.01, 0.6, t + 0.1, 1.2, 0.07, out, { a: 0.12 });
    k.burst(t + 0.2, 1.6, 0.1, 'bandpass', 260, 620, out, { q: 3, a: 0.7 }); } },
  /** Its great gun following you: a motor's whine climbing, with a tick to every lamp along the barrel. */
  walkerLays: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.8, play(k, t, out, seconds) {
    k.tone('sawtooth', 120, 480, t, seconds, 0.05, out, { a: seconds * 0.8 });
    k.tone('sine', 240, 960, t, seconds, 0.06, out, { a: seconds * 0.8 });
    for (let i = 0; i < 6; i++) k.tone('square', 700, 700, t + (seconds * i) / 6, 0.04, 0.03, out); } },
  /** It has stopped following: two hard pips, the time to be out of its line. */
  walkerStops: { bus: 'warn', takes: 0, dur: 0.24, play(k, t, out) {
    for (const at of [0, 0.12]) { k.tone('square', 1250, 1250, t + at, 0.08, 0.05, out); k.tone('sine', 2500, 2500, t + at, 0.08, 0.03, out); } } },
  /** The great gun: a blow in the chest, the crack over it, and the roar going away over the ground. */
  walkerShot: { bus: 'guns', takes: 0, dur: 2.4, play(k, t, out) {
    k.tone('thump', 96, 26, t, 0.9, 0.6, out, { slide: 0.3 });
    k.burst(t, 0.12, 0.42, 'bandpass', 2200, 700, out, { q: 0.6 });
    k.burst(t + 0.03, 2.3, 0.24, 'lowpass', 900, 90, out, { a: 0.02 }); } },
  /** The shutters over its great gun's mouth clattering open, and what is behind them heating. */
  walkerShutters: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.5, play(k, t, out, seconds) {
    for (let i = 0; i < 5; i++) k.clang(360 + 60 * i, t + i * 0.07, 0.12, 0.06, out);
    k.burst(t, seconds, 0.12, 'bandpass', 400, 3200, out, { q: 2, a: seconds * 0.85 }); } },
  /** Its cone of small rounds: one wide tearing blast. */
  walkerCone: { bus: 'guns', takes: 0, dur: 1, play(k, t, out) {
    k.tone('thump', 140, 44, t, 0.4, 0.4, out, { slide: 0.14 });
    for (let i = 0; i < 6; i++) k.burst(t + i * 0.018, 0.1, 0.2, 'bandpass', 2600 - 220 * i, 700, out, { q: 0.8 });
    k.burst(t + 0.08, 0.9, 0.12, 'bandpass', 1100, 260, out, { a: 0.05 }); } },
  /** Two of its turrets firing together. */
  walkerGuns: { bus: 'guns', takes: 0, dur: 0.18, gap: 0.05, play(k, t, out) {
    k.tone('thump', 190, 70, t, 0.16, 0.22, out, { slide: 0.07 });
    k.burst(t, 0.12, 0.16, 'bandpass', 1700, 600, out, { q: 0.9 }); } },
  /** A foot drawn up to stamp: the leg's metal straining, higher and higher. */
  walkerLifts: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.6, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.24, 'bandpass', 170, 640, out, { q: 7, a: seconds * 0.7 });
    k.buzz('sawtooth', 46, 104, 1.02, 0.8, t, seconds, 0.09, out, { a: seconds * 0.7 }); } },
  /** It stamps: the ground struck, and the stones it throws out all round. */
  walkerStamps: { bus: 'blasts', takes: 0, dur: 1.9, play(k, t, out) {
    k.tone('thump', 74, 22, t, 1.1, 0.65, out, { slide: 0.3 });
    k.burst(t, 0.3, 0.4, 'lowpass', 900, 120, out);
    k.burst(t + 0.08, 1.8, 0.18, 'bandpass', 520, 1500, out, { q: 0.6, a: 0.25 }); } },
  /** Two hatches on its back thrown open. */
  walkerHatches: { bus: 'warn', takes: 0, dur: 0.48, play(k, t, out) {
    for (const at of [0, 0.16]) { k.clang(250, t + at, 0.3, 0.12, out); k.burst(t + at, 0.08, 0.18, 'bandpass', 900, 400, out, { q: 2 }); } } },
  /** Its open core about to let its fire out: a hiss climbing to a scream. */
  walkerSwells: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.8, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.2, 'bandpass', 500, 5200, out, { q: 3, a: seconds * 0.9 });
    k.tone('sine', 180, 1080, t, seconds, 0.07, out, { a: seconds * 0.9 }); } },
  /** And out it comes. */
  walkerVents: { bus: 'blasts', takes: 0, dur: 1.5, play(k, t, out) {
    k.tone('thump', 110, 36, t, 0.6, 0.4, out, { slide: 0.2 });
    k.burst(t, 1.5, 0.36, 'bandpass', 1300, 260, out, { q: 0.5, a: 0.03 }); } },
  /** A knee shot out: the joint cracks, and the leg folds under it. */
  walkerKnee: { bus: 'blasts', takes: 0, dur: 1.58, play(k, t, out) {
    k.burst(t, 0.1, 0.4, 'bandpass', 2400, 800, out, { q: 0.8 });
    k.clang(176, t, 0.7, 0.18, out);
    k.clang(262, t + 0.05, 0.5, 0.1, out);
    k.burst(t + 0.15, 1.4, 0.18, 'bandpass', 520, 120, out, { q: 5, a: 0.2 });
    k.tone('thump', 80, 32, t + 0.55, 0.5, 0.34, out, { slide: 0.2 }); } },
  /** Its house falling open: plates sliding, and the core's hum let out. */
  walkerOpens: { bus: 'blasts', takes: 0, dur: 2.12, duck: 'warn', hold: 1, play(k, t, out) {
    for (let i = 0; i < 3; i++) k.clang(210 - 24 * i, t + 0.3 * i, 0.5, 0.12, out);
    k.burst(t, 1.4, 0.14, 'bandpass', 240, 520, out, { q: 4, a: 0.5 });
    k.tone('triangle', 110, 165, t + 0.5, 1.6, 0.12, out, { a: 0.6 });
    k.tone('sine', 330, 495, t + 0.5, 1.6, 0.07, out, { a: 0.6 }); } },
  /** It falls, `seconds` from its core going to the ground: every joint groaning, then all of it coming down. */
  walkerFalls: { bus: 'blasts', takes: 1, dur: (seconds) => seconds + 2.53, duck: 'warn', hold: 1.5, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.3, 'bandpass', 640, 110, out, { q: 6, a: 0.3 });
    k.buzz('sawtooth', 92, 34, 1.02, 0.9, t, seconds, 0.13, out, { a: 0.3 });
    k.tone('thump', 84, 20, t + seconds, 1.4, 0.7, out, { slide: 0.4 });
    k.burst(t + seconds, 2.5, 0.42, 'lowpass', 1100, 70, out);
    for (let i = 0; i < 4; i++) k.clang(150 + 38 * i, t + seconds + 0.1 + 0.21 * i, 0.5, 0.1, out); } },
});
