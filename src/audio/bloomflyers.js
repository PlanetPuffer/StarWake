// The Bloom's middle-sized flyers' own sounds (sim/bloomflyers.js): entries of sounds.js. All three are throats and shell: a wet, low body, and a clean note where one warns.

export const BLOOM_FLYER_SOUNDS = Object.freeze({
  /** A striker shows its line, its shot due in `seconds`: a throat drawing breath, a note climbing with it, and a click as the line is held. */
  strikeLine: { bus: 'warn', takes: 1, dur: (seconds) => seconds + 0.04, play(k, t, out, seconds) {
    k.tone('sawtooth', 165, 495, t, seconds, 0.05, out, { a: seconds * 0.5, slide: seconds });
    k.burst(t, seconds, 0.05, 'bandpass', 500, 2200, out, { q: 2, a: seconds * 0.7 });
    k.tone('square', 990, 990, t + seconds - 0.4, 0.07, 0.03, out); } },
  /** …and fires: a cough, and the shell clapping shut behind it. */
  strikeShot: { bus: 'enemy', takes: 0, dur: 0.42, gap: 0.05, play(k, t, out) {
    k.tone('thump', 150, 46, t, 0.28, 0.26, out, { slide: 0.16 });
    k.burst(t, 0.22, 0.12, 'bandpass', 1500, 380, out, { q: 1.2 });
    k.clang(410, t + 0.05, 0.3, 0.04, out); } },
  /** A gunner lights its lamps, its fire due in `seconds`: three throats opening, one after another, each higher. */
  gunnerLamps: { bus: 'warn', takes: 1, dur: (seconds) => seconds + 0.12, play(k, t, out, seconds) {
    for (const [i, f] of [196, 262, 330].entries()) k.tone('sawtooth', f, f * 1.06, t + (i * seconds) / 3, seconds / 3 + 0.1, 0.05, out, { a: 0.04 }); } },
  /** A shutter is fuller by a step, `load` (0 to 1) of the way: the same note, higher each time. */
  shutterFills: { bus: 'ships', takes: 1, dur: 0.4, gap: 0.1, play(k, t, out, load) {
    const f = 220 * 2 ** load;
    k.tone('sine', f, f * 1.03, t, 0.38, 0.09, out, { a: 0.03 });
    k.tone('triangle', f * 2, f * 2, t, 0.22, 0.035, out, { a: 0.02 }); } },
  /** Full, it comes at you: the top of those notes held high, begun again before it has died away for as long as it comes. */
  shutterRuns: { bus: 'warn', takes: 1, dur: 1.4, gap: 0.5, play(k, t, out) {
    for (const f of [440, 446]) k.tone('triangle', f, f, t, 1.36, 0.06, out, { a: 0.12 });
    k.tone('sine', 880, 880, t, 1.2, 0.025, out, { a: 0.2 }); } },
  /** A shutter opens, its throw due in `seconds`: the last of those notes held and swelling, its plates grinding back. */
  shutterOpens: { bus: 'warn', takes: 1, dur: (seconds) => seconds + 0.04, play(k, t, out, seconds) {
    for (const f of [440, 660]) k.tone('sawtooth', f, f * 1.12, t, seconds, 0.05, out, { a: seconds * 0.6 });
    k.burst(t, seconds, 0.08, 'bandpass', 300, 900, out, { q: 1.4, a: 0.05 }); } },
  /** …and throws it all back. */
  shutterThrows: { bus: 'enemy', takes: 0, dur: 0.62, gap: 0.1, play(k, t, out) {
    k.tone('thump', 120, 38, t, 0.4, 0.3, out, { slide: 0.25 });
    for (let i = 0; i < 6; i++) k.burst(t + i * 0.035, 0.12, 0.08, 'bandpass', 2100 - i * 190, 600, out, { q: 1.5 });
    k.clang(300, t + 0.06, 0.5, 0.05, out); } },
});
