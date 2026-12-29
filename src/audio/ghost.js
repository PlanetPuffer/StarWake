// The Ghost's sounds (docs/superpowers/specs/2026-12-24-ghost-boss-design.md §7): entries of sounds.js. When each is
// heard is ghostear.js's.

/** Its engines catching after a stall, `n` coughs from `t` on. */
function coughs(k, t, n, peak, out) {
  for (let i = 0; i < n; i++) {
    k.burst(t + i * 0.16, 0.14, peak, 'lowpass', 900, 160, out);
    k.tone('thump', 74, 46, t + i * 0.16, 0.15, peak, out);
  }
}

export const GHOST_SOUNDS = Object.freeze({
  /** It fades: its four masts latch up, an electric breath climbs, and its three engines go out one after another. */
  ghostFades: { bus: 'warn', takes: 0, dur: 1.4, play(k, t, out) {
    for (let i = 0; i < 4; i++) {
      k.burst(t + i * 0.07, 0.03, 0.16, 'bandpass', 2100, 900, out, { q: 2 });
      k.clang(540 + 40 * i, t + i * 0.07, 0.12, 0.05, out);
    }
    k.burst(t + 0.1, 1.3, 0.12, 'bandpass', 500, 5200, out, { q: 2.4, a: 0.8 });
    for (let i = 0; i < 3; i++) k.buzz('sawtooth', 132 - 14 * i, 30, 1.01, 0.8, t + 0.3 + i * 0.28, 0.4, 0.07, out, { a: 0.02 }); } },
  /** In the dark: a second and a bit of a low, slow hum, each run into the next. The music is held down under it. */
  ghostHum: { bus: 'ships', takes: 0, dur: 1.5, duck: 'hush', hold: 1.3, play(k, t, out) {
    k.tone('thump', 58, 58, t, 1.2, 0.05, out, { a: 0.4, rel: 0.29 });
    k.tone('triangle', 233, 233, t, 1.2, 0.035, out, { a: 0.5, rel: 0.29 });
    k.tone('sine', 350.6, 350.6, t, 1.2, 0.02, out, { a: 0.5, rel: 0.29 }); } },
  /** A kick of its cold engines in the dark: one soft cough. */
  ghostCough: { bus: 'ships', takes: 0, dur: 0.45, play(k, t, out) {
    k.burst(t, 0.45, 0.16, 'lowpass', 620, 130, out, { a: 0.03 });
    k.tone('thump', 66, 40, t, 0.3, 0.12, out, { a: 0.02 }); } },
  /** About to strike: the hum climbing all the way to its shells, `seconds` off. */
  ghostRises: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 1, play(k, t, out, seconds) {
    k.buzz('sawtooth', 58, 348, 2, 0.6, t, seconds, 0.09, out, { a: seconds * 0.9 });
    k.tone('sine', 116, 696, t, seconds, 0.08, out, { a: seconds * 0.92 }); } },
  /** It gathers to jump: a thin breath and a note climbing to the jump, `seconds` off, from where it will come out. */
  ghostGathers: { bus: 'warn', takes: 1, dur: (seconds) => seconds, duck: 'warn', hold: 0.7, play(k, t, out, seconds) {
    k.tone('sine', 220, 1320, t, seconds, 0.1, out, { a: seconds * 0.9 });
    k.tone('triangle', 330, 1980, t, seconds, 0.04, out, { a: seconds * 0.95 });
    k.burst(t, seconds, 0.12, 'bandpass', 600, 5000, out, { a: seconds * 0.9, q: 1.6 }); } },
  /** Its wall of shells: one broad flat blow from its nose. */
  ghostWall: { bus: 'guns', takes: 0, dur: 0.9, play(k, t, out) {
    k.tone('thump', 128, 40, t, 0.5, 0.4, out, { slide: 0.16 });
    k.burst(t, 0.16, 0.34, 'bandpass', 1500, 400, out, { q: 0.7 });
    k.burst(t + 0.05, 0.85, 0.12, 'bandpass', 900, 260, out, { a: 0.08 }); } },
  /** A false ghost torn by a shot: cloth ripped, thin and quick, and nothing behind it. */
  ghostTears: { bus: 'ships', takes: 0, dur: 0.5, play(k, t, out) {
    k.burst(t, 0.12, 0.2, 'bandpass', 5200, 1800, out, { q: 1.4 });
    k.burst(t + 0.05, 0.42, 0.14, 'bandpass', 2600, 420, out, { q: 1.8, a: 0.02 });
    k.tone('sine', 610, 150, t, 0.4, 0.05, out, { a: 0.02 }); } },
  /** On your tail: half a second and a bit of its engines, close and hard, each run into the next. */
  ghostBehind: { bus: 'warn', takes: 0, dur: 0.8, play(k, t, out) {
    k.tone('sawtooth', 94, 94, t, 0.6, 0.06, out, { a: 0.1, rel: 0.19 });
    k.tone('sawtooth', 141.8, 141.8, t, 0.6, 0.045, out, { a: 0.1, rel: 0.19 });
    k.burst(t, 0.6, 0.16, 'bandpass', 760, 760, out, { q: 0.8, a: 0.1, rel: 0.19 }); } },
  /** Its nose guns warming at you: one thin tone, climbing. */
  ghostWarms: { bus: 'warn', takes: 0, dur: 0.5, play(k, t, out) {
    k.tone('sine', 1480, 1980, t, 0.5, 0.07, out, { a: 0.3 });
    k.tone('triangle', 740, 990, t, 0.5, 0.04, out, { a: 0.3 }); } },
  /** It overshoots you: a roar going by, and its brake plates banging open. */
  ghostPasses: { bus: 'ships', takes: 0, dur: 1.6, play(k, t, out) {
    k.burst(t, 1.6, 0.36, 'bandpass', 1500, 240, out, { q: 0.7, a: 0.18 });
    k.buzz('sawtooth', 190, 82, 1.01, 0.7, t, 1.3, 0.09, out, { a: 0.15, slide: 0.5 });
    for (const d of [0.3, 0.38]) k.clang(196, t + d, 0.4, 0.09, out); } },
  /** Forced out of the dark: its veil goes like glass, with static in it, and its engines cough back. */
  ghostForced: { bus: 'blasts', takes: 0, dur: 1.38, play(k, t, out) {
    for (const [d, f] of [[0, 1870], [0.05, 2630], [0.09, 1410], [0.16, 3120]]) k.clang(f, t + d, 0.5, 0.05, out);
    for (let i = 0; i < 9; i++) k.burst(t + 0.06 * i, 0.03, 0.2 * k.about(0.4), 'highpass', 2600, 1700, out);
    coughs(k, t + 0.7, 4, 0.22, out); } },
  /** Its end, over its fall: the hum tries to come up and fails, twice, then a hull tears off it. */
  ghostEnds: { bus: 'blasts', takes: 0, dur: 2.6, duck: 'big', hold: 2.4, play(k, t, out) {
    for (const [d, len] of [[0.15, 0.45], [0.8, 0.55]]) {
      k.buzz('sawtooth', 58, 180, 2, 0.8, t + d, len, 0.12, out, { a: len * 0.8 });
      k.burst(t + d + len * 0.9, 0.08, 0.16, 'highpass', 2400, 1500, out);
    }
    k.buzz('sawtooth', 210, 64, 1.41, 1.6, t + 1.5, 1, 0.12, out, { a: 0.06 });
    k.burst(t + 1.5, 0.9, 0.24, 'bandpass', 2300, 420, out, { q: 1.4, a: 0.04 });
    k.clang(118, t + 1.55, 1.04, 0.1, out); } },
});
