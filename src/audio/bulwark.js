// The Bloom's shield walker's own sound (sim/bulwark.js): its lids lift, and six flares go up from under them, one after another, each a note higher, of the acid green family: a wet snap and a rising hiss. Its small missiles, each a quick whoosh as it goes and a short dull burst where it lands. And its walls as it walks (treadear.js).
import { RACKS_OF } from '../sim/bulwark.js';

export const BULWARK_SOUNDS = Object.freeze({
  /** One of its walls comes down: a great dull weight set on earth, and the grit it presses out. */
  wallTreads: { bus: 'ships', takes: 0, dur: 0.52, play(k, t, out) {
    k.tone('thump', 74, 30, t, 0.5, 0.5, out);
    k.burst(t, 0.22, 0.3, 'lowpass', 260, 70, out, { q: 0.8 });
    k.burst(t + 0.03, 0.4, 0.05, 'bandpass', 520, 240, out, { q: 1.2, a: 0.03 }); } },
  /** One of its small missiles goes up out of its cell: a small wet pop and a quick whoosh. */
  bulwarkMissile: { bus: 'ships', takes: 0, dur: 0.42, play(k, t, out) {
    k.tone('thump', 190, 90, t, 0.07, 0.22, out);
    k.burst(t + 0.01, 0.34, 0.2, 'bandpass', 700, 2300, out, { q: 1.6, a: 0.05 }); } },
  /** One lands: a short dull burst, wet. */
  bulwarkHit: { bus: 'ships', takes: 0, dur: 0.32, play(k, t, out) {
    k.tone('thump', 105, 42, t, 0.24, 0.45, out);
    k.burst(t, 0.3, 0.26, 'lowpass', 900, 160, out, { q: 0.9 }); } },
  bulwarkFlares: { bus: 'ships', takes: 0, dur: 1.5, play(k, t, out) {
    k.tone('thump', 128, 58, t, 0.2, 0.3, out);
    k.burst(t, 0.1, 0.13, 'bandpass', 640, 300, out, { q: 3 });
    for (let i = 0; i < RACKS_OF.count; i++) {
      const at = t + 0.05 + i * 0.055, f = 294 * 1.122 ** i;
      k.burst(at, 0.05, 0.15, 'bandpass', 1500 + 190 * i, 900, out, { q: 4 });
      k.buzz('sawtooth', f, f * 1.7, 1.5, 0.9, at, 0.55, 0.035, out, { a: 0.02, slide: 0.5 });
    }
    k.burst(t + 0.08, 1.35, 0.15, 'bandpass', 900, 3400, out, { q: 1.3, a: 0.12 }); } },
});
