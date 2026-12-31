// The Bloom's digger's own sound (sim/digger.js; when each is heard: diggerear.js): a ring of bone blades that knocks over heavy and unevenly as it rolls, earth torn as it
// saws itself down, a muffled grinding under the ground, the ground breaking open as it comes out, a hard rising sawing as it drills, thrown out by a blast and landing, and
// its blades coming apart. All of it but the throw and the end is short and made again while it goes on, so that it stops when its cause does.
export const DIGGER_SOUNDS = Object.freeze({
  /** A blade comes down as it rolls, `weight` 0 to 1 how heavily: a dull knock, the grit under it, and the slow creak of the ring going over. */
  diggerRolls: { bus: 'ships', takes: 1, dur: 0.46, play(k, t, out, weight = 1) {
    k.tone('thump', 92 - 26 * weight, 40, t, 0.26, 0.24 + 0.2 * weight, out);
    k.burst(t + 0.01, 0.2, 0.12 + 0.1 * weight, 'lowpass', 700, 180, out, { q: 1.1 });
    k.buzz('sawtooth', 64 + 18 * weight, 46, 1.41, 1.6, t + 0.06, 0.38, 0.03, out, { a: 0.08 }); } },
  /** Its blades in the earth, on top: a rip, and the stones it throws. */
  diggerTears: { bus: 'ships', takes: 0, dur: 0.42, play(k, t, out) {
    k.burst(t, 0.36, 0.26, 'bandpass', 1300, 260, out, { q: 1.4, a: 0.03 });
    k.tone('thump', 82, 44, t, 0.2, 0.26, out);
    k.buzz('sawtooth', 58, 78, 2.7, 2.4, t, 0.4, 0.06, out, { a: 0.05 });
    for (let i = 0; i < 3; i++) k.burst(t + 0.08 + 0.11 * i, 0.05, 0.08, 'bandpass', 1900 - 340 * i, 800, out, { q: 5 }); } },
  /** Under the ground: low, and all its top taken off by the earth over it. One runs into the next. */
  diggerGrinds: { bus: 'ships', takes: 0, dur: 0.8, play(k, t, out) {
    k.buzz('sawtooth', 52, 47, 1.34, 3.2, t, 0.78, 0.13, out, { a: 0.14 });
    k.burst(t, 0.78, 0.32, 'lowpass', 340, 230, out, { q: 2.2, a: 0.14 });
    for (const [at, f] of [[0.1, 118], [0.33, 92], [0.52, 104]]) k.tone('thump', f, 0.5 * f, t + at, 0.14, 0.2, out); } },
  /** It breaks out through the ground: a heave, and the sods coming down. */
  diggerBreaks: { bus: 'ships', takes: 0, dur: 1.16, play(k, t, out) {
    k.tone('thump', 96, 30, t, 0.55, 0.6, out);
    k.burst(t, 0.6, 0.36, 'lowpass', 1500, 150, out, { q: 0.8 });
    k.burst(t + 0.05, 0.5, 0.14, 'bandpass', 600, 2100, out, { q: 1.6, a: 0.12 });
    for (let i = 0; i < 5; i++) k.tone('thump', 130 - 12 * i, 50, t + 0.5 + 0.13 * i, 0.12, 0.17 - 0.02 * i, out); } },
  /** One bite into a wall, `heat` 0 to 1 how long it has been at it: a hammer of its hub and a hard saw, both higher and fuller the hotter. */
  diggerDrills: { bus: 'ships', takes: 1, dur: 0.6, play(k, t, out, heat = 0) {
    const f = 132 + 150 * heat;
    k.tone('thump', 118 + 40 * heat, 52, t, 0.18, 0.42, out);
    k.buzz('sawtooth', f, f * 1.12, 1.52, 2.6 + 1.4 * heat, t, 0.58, 0.11 + 0.05 * heat, out, { a: 0.02 });
    k.burst(t, 0.52, 0.2 + 0.08 * heat, 'bandpass', 900 + 800 * heat, 1150 + 1000 * heat, out, { q: 2.4, a: 0.02 });
    for (let i = 0; i < 4; i++) k.burst(t + 0.04 + 0.12 * i, 0.04, 0.13, 'bandpass', 2300, 1100, out, { q: 4 }); } },
  /** A blast throws it out of the ground: the earth goes with it, and its ring turns over in the air. */
  diggerThrown: { bus: 'ships', takes: 0, dur: 0.9, play(k, t, out) {
    k.burst(t, 0.4, 0.34, 'lowpass', 1200, 180, out, { q: 0.9 });
    k.tone('thump', 150, 46, t, 0.3, 0.45, out);
    for (let i = 0; i < 3; i++) k.burst(t + 0.16 + 0.25 * i, 0.22, 0.13, 'bandpass', 420, 1100, out, { q: 2.6, a: 0.1 }); } },
  /** …and lands on its side. */
  diggerLands: { bus: 'ships', takes: 0, dur: 0.53, play(k, t, out) {
    k.tone('thump', 80, 28, t, 0.5, 0.6, out);
    k.burst(t, 0.3, 0.28, 'lowpass', 500, 90, out, { q: 0.8 });
    k.burst(t + 0.06, 0.45, 0.09, 'bandpass', 900, 350, out, { q: 1.5, a: 0.04 });
    k.tone('thump', 140, 70, t + 0.3, 0.14, 0.18, out); } },
  /** Broken: its light gives out, its five blades come apart, and each knocks on the ground as it lands. */
  diggerDies: { bus: 'ships', takes: 0, dur: 1.4, play(k, t, out) {
    k.buzz('sawtooth', 190, 38, 1.5, 3, t, 0.75, 0.12, out, { a: 0.01 });
    k.burst(t, 0.14, 0.22, 'bandpass', 900, 350, out, { q: 3 });
    [0.8, 0.9, 0.97, 1.06, 1.2].forEach((at, i) => {
      k.tone('thump', 150 - 17 * i, 60, t + at, 0.18, 0.3, out);
      k.burst(t + at, 0.08, 0.16, 'bandpass', 1500 - 160 * i, 600, out, { q: 3.5 });
    }); } },
});
