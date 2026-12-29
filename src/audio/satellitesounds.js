// Your satellite over Cairn heard (sim/satellite.js), entries of sounds.js: it sees them come, a berth's jaws close on a ship, its great gun gathers and fires, and it breaks.

/** A bell at `f`, `loud`, that rings `dur` s. */
const bell = (k, f, t, dur, loud, out) => { k.clang(f, t, dur, 0.09 * loud, out); k.tone('triangle', f, f * 0.998, t, dur * 0.9, 0.09 * loud, out, { a: 0.004 }); };

export const SATELLITE_SOUNDS = Object.freeze({
  /** The alert: two low bells and one high. */
  satAlert: { bus: 'ships', takes: 0, dur: 2.6, play(k, t, out) {
    bell(k, 220, t, 1.1, 1, out);
    bell(k, 220, t + 0.42, 1.1, 0.9, out);
    bell(k, 440, t + 0.84, 1.7, 0.8, out); } },
  /** A berth's jaws close: a servo's run, and two clamps home. */
  jawsShut: { bus: 'ships', takes: 0, dur: 1.03, play(k, t, out) {
    k.tone('triangle', 150, 96, t, 0.5, 0.05, out, { a: 0.08 });
    for (const [at, f] of [[0.48, 190], [0.56, 164]]) { k.clang(f, t + at, 0.45, 0.07, out); k.burst(t + at, 0.05, 0.16, 'bandpass', 1500, 700, out, { q: 1.2 }); } } },
  /** The great gun: a long rise, and a deep blow. */
  greatGun: { bus: 'ships', takes: 0, dur: 3.44, play(k, t, out) {
    k.tone('sine', 120, 720, t, 0.62, 0.09, out, { a: 0.5 });
    k.burst(t, 0.62, 0.1, 'bandpass', 500, 3200, out, { a: 0.55, q: 0.8 });
    k.tone('thump', 96, 27, t + 0.62, 1.8, 0.62, out, { a: 0.006 });
    k.burst(t + 0.62, 2.8, 0.36, 'lowpass', 1900, 140, out, { a: 0.01 });
    k.clang(98, t + 0.64, 2.2, 0.06, out); } },
  /** It breaks: a groan through all of it, and three far booms. */
  satFalls: { bus: 'ships', takes: 0, dur: 4.22, play(k, t, out) {
    k.buzz('sawtooth', 92, 44, 1.41, 0.9, t, 2.6, 0.09, out, { a: 0.4 });
    k.clang(118, t + 0.1, 2.4, 0.07, out);
    for (const [at, loud] of [[0.35, 0.5], [1.35, 0.42], [2.3, 0.34]]) { k.tone('thump', 72, 26, t + at, 1.6, loud, out, { a: 0.01 }); k.burst(t + at, 1.9, 0.26 * loud * 2, 'lowpass', 700, 110, out, { a: 0.02 }); } } },
});
