// What Cairn itself is heard to do (render/base/life.js `hear`): entries of sounds.js.

export const TOWN_SOUNDS = Object.freeze({
  /** An attack on your base begins: the town's sirens wound up by hand, low and far off, two horns a third apart, up once and down again. */
  townSiren: { bus: 'warn', takes: 0, dur: 4.62, gap: 6, play(k, t, out) {
    for (const [at, f, loud] of [[0, 176, 0.05], [0.35, 220, 0.038]]) {
      k.tone('sawtooth', f, f * 2.05, t + at, 2.2, loud, out, { a: 0.5, slide: 1.5 });
      k.tone('triangle', f * 2.05, f * 1.02, t + at + 1.95, 2.3, loud * 1.5, out, { a: 0.3, slide: 2.1 });
    } } },
  /** A rocket of the town's feast bursts, far over you: a dull thud, then its sparks. */
  rocket: { bus: 'blasts', takes: 0, dur: 0.95, gap: 0.12, play(k, t, out) {
    k.tone('thump', 104, 48, t, 0.24, 0.16, out, { slide: 0.14 });
    k.burst(t, 0.3, 0.07, 'lowpass', 900, 240, out);
    k.burst(t + 0.22, 0.7, 0.022, 'bandpass', 3600, 2200, out, { q: 0.8, a: 0.12 }); } },
});
