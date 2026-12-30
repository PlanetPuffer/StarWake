// The Bloom's shield walker's own sound (sim/bulwark.js): its lids lift, and six flares go up from under them, one after another, each a note higher, of the acid green family: a wet snap and a rising hiss.
import { RACKS_OF } from '../sim/bulwark.js';

export const BULWARK_SOUNDS = Object.freeze({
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
