// The Bloom's landing on your base, heard (sim/basepods.js): entries of sounds.js. What it is made of is heard in it, shell: hard, hollow, dry; no engine, no iron.

export const BLOOM_ARMY_SOUNDS = Object.freeze({
  /** A pod in reach, falling: air torn over a shell, lower as it comes, for the `seconds` it has left. */
  podFalls: { bus: 'ships', takes: 1, dur: (seconds) => seconds + 0.05, gap: 0.4, play(k, t, out, seconds) {
    k.burst(t, seconds, 0.2, 'bandpass', 1500, 260, out, { q: 1.4, a: seconds * 0.75 });
    k.tone('triangle', 560, 118, t, seconds, 0.05, out, { a: seconds * 0.7, slide: seconds }); } },
  /** It strikes, and drills: the weight of it in the ground, then shell grinding on stone, slower and slower. */
  podLands: { bus: 'blasts', takes: 0, dur: 3, gap: 0.3, play(k, t, out) {
    k.tone('thump', 78, 27, t, 0.8, 0.5, out, { slide: 0.3 });
    k.burst(t, 0.9, 0.3, 'lowpass', 900, 90, out, { deep: true });
    for (let i = 0, at = 0.35; i < 9; i++, at += 0.15 + 0.035 * i) k.burst(t + at, 0.2, 0.12 * (1 - i / 12), 'bandpass', 420 - 24 * i, 190, out, { q: 2.2, a: 0.05 }); } },
  /** It opens: a row of cracks run up it, a breath let out, and five great leaves of it come down one after another. */
  podOpens: { bus: 'ships', takes: 0, dur: 1.39, gap: 0.3, play(k, t, out) {
    for (const [at, f] of [[0, 1900], [0.05, 1450], [0.12, 2300]]) k.burst(t + at, 0.05, 0.26, 'bandpass', f, f * 0.5, out, { q: 3 });
    k.burst(t + 0.1, 0.9, 0.1, 'bandpass', 900, 300, out, { q: 0.9, a: 0.25 });
    for (let i = 0; i < 5; i++) { const at = t + 0.75 + 0.1 * ((i * 2) % 5); k.tone('thump', 120 - 8 * i, 48, at, 0.22, 0.2, out); k.burst(at, 0.12, 0.1, 'lowpass', 1300, 260, out); } } },
  /** A soldier over the lip of its shell. */
  podOut: { bus: 'ships', takes: 0, dur: 0.34, gap: 0.2, play(k, t, out) {
    k.tone('sine', 150, 260, t, 0.3, 0.09, out, { a: 0.12 });
    k.burst(t + 0.02, 0.2, 0.05, 'bandpass', 700, 1500, out, { q: 1.5, a: 0.08 }); } },
});
