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
  /** One of the Garage's vehicles wakes: its engine turns over twice and catches, deeper for a `heavy` one. */
  motorWakes: { bus: 'guns', takes: 1, dur: 1.42, gap: 0.3, play(k, t, out, heavy = false) {
    const f = heavy ? 38 : 56;
    for (const at of [0, 0.16]) k.burst(t + at, 0.12, 0.1, 'bandpass', 420, 260, out, { q: 1.4 });
    k.buzz('sawtooth', f * 0.7, f * 1.9, 1.015, 0.5, t + 0.3, 1.1, 0.12, out, { a: 0.12 });
    k.burst(t + 0.3, 1.1, 0.08, 'lowpass', 300, 700, out, { a: 0.2 }); } },
  /** …and drives: its engine under load and its tracks or fans over the stone, long enough to run on into the next of these. */
  motorRolls: { bus: 'guns', takes: 1, dur: 2.92, gap: 0.45, play(k, t, out, heavy = false) {
    const f = heavy ? 41 : 62;
    k.buzz('sawtooth', f, f * 1.06, 1.012, 0.5, t, 2.9, 0.075, out, { a: 0.8 });
    k.burst(t, 2.9, 0.06, 'lowpass', heavy ? 180 : 260, heavy ? 220 : 340, out, { a: 0.9, deep: true });
    k.burst(t, 2.8, 0.022, 'bandpass', 1500, 1700, out, { a: 0.9, q: 1.6 }); } },
  /** The Garage's lift going down or up: a pump taking the load, and a soft knock as it seats. */
  garageLift: { bus: 'guns', takes: 0, dur: 3.17, play(k, t, out) {
    k.tone('triangle', 96, 128, t, 2.8, 0.09, out, { a: 0.3 });
    k.burst(t, 2.8, 0.03, 'bandpass', 900, 1200, out, { a: 0.4, q: 2 });
    k.tone('thump', 90, 46, t + 2.85, 0.3, 0.16, out, { slide: 0.15 }); } },
  /** The gate's two leaves drawn open or shut: heavy stone and steel on rails, and the blow as they stop. */
  garageGate: { bus: 'guns', takes: 0, dur: 2.97, play(k, t, out) {
    k.burst(t, 2.5, 0.17, 'lowpass', 150, 240, out, { a: 0.35, deep: true });
    k.tone('sawtooth', 47, 40, t, 2.5, 0.06, out, { a: 0.3 });
    k.burst(t + 0.1, 2.3, 0.02, 'bandpass', 1900, 1500, out, { a: 0.4, q: 5 });
    k.tone('thump', 74, 34, t + 2.45, 0.5, 0.3, out, { slide: 0.2 }); } },
});
