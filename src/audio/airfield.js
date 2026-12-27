// An airfield's own sounds (sim/airfield.js): entries of sounds.js. Its blasts are the game's own.

export const AIRFIELD_SOUNDS = Object.freeze({
  /** It scrambles: a hand-wound siren over the field, twice up, and the doors of its sheds thrown open. */
  airfieldScramble: { bus: 'warn', takes: 0, dur: 2.9, gap: 2, play(k, t, out) {
    for (const [at, top, long] of [[0, 610, 1.4], [1.15, 690, 1.7]]) {
      k.tone('sawtooth', 210, top, t + at, long, 0.05, out, { a: 0.25, slide: 0.8 });
      k.tone('triangle', 212, top * 1.006, t + at, long, 0.07, out, { a: 0.25, slide: 0.8 });
    }
    k.clang(180, t + 0.12, 0.3, 0.09, out);
    k.burst(t + 0.1, 0.7, 0.08, 'bandpass', 320, 700, out, { q: 1.2, a: 0.1 }); } },
  /** One of its fighters opens up down the strip: the rail lets go, and the run of it going by. */
  airfieldRun: { bus: 'ships', takes: 0, dur: 1.52, gap: 0.25, play(k, t, out) {
    k.tone('thump', 96, 44, t, 0.2, 0.22, out, { slide: 0.12 });
    k.burst(t, 1.5, 0.16, 'bandpass', 300, 1500, out, { q: 0.9, a: 0.35 });
    k.buzz('sawtooth', 88, 190, 1.01, 0.8, t, 1.3, 0.06, out, { a: 0.3, slide: 0.9 }); } },
});
