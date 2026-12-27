// A warden's own sounds (sim/warden.js): entries of sounds.js. A shot its plough stops is heard as any the armour stops is.

export const WARDEN_SOUNDS = Object.freeze({
  /** It comes up off the ground: its four lift fans winding up under it, and the weight leaving the ground. */
  wardenRises: { bus: 'ships', takes: 0, dur: 1.82, gap: 0.3, play(k, t, out) {
    k.tone('thump', 74, 40, t, 0.5, 0.3, out, { slide: 0.3 });
    for (const [f, at] of [[62, 0], [93, 0.09]]) k.buzz('sawtooth', f, f * 2, 1.012, 0.8, t + at, 1.7 - at, 0.09, out, { a: 0.7, slide: 1.2 });
    k.burst(t, 1.8, 0.14, 'bandpass', 240, 980, out, { q: 1.6, a: 0.9 }); } },
  /** Its lamps lit, a burst coming in `seconds`: a relay thrown, and two horns a fifth apart leaning up to it. */
  wardenLamps: { bus: 'warn', takes: 1, dur: (seconds) => seconds + 0.04, play(k, t, out, seconds) {
    k.clang(620, t, 0.09, 0.05, out);
    for (const f of [220, 330]) k.tone('sawtooth', f, f * 1.12, t + 0.03, seconds, 0.045, out, { a: seconds * 0.6 });
    k.tone('square', 1320, 1320, t + seconds - 0.09, 0.07, 0.03, out); } },
});
