// The Bloom's sky guard's own sound (sim/skygun.js), of the acid green family: the light that gathers in its bore, over as its first shot leaves; and its two shots, told apart by weight.
import { SKYGUN } from '../sim/skygun.js';

export const SKYGUARD_SOUNDS = Object.freeze({
  /** The light gathers in its bore: a wet hum that climbs and tightens till the shot. */
  guardLights: { bus: 'ships', takes: 0, dur: SKYGUN.light + 0.05, play(k, t, out) {
    k.buzz('sawtooth', 92, 276, 1.5, 3, t, SKYGUN.light, 0.1, out, { a: 0.5, slide: SKYGUN.light });
    k.burst(t, SKYGUN.light, 0.12, 'bandpass', 420, 2100, out, { q: 3, a: 0.6 }); } },
  /** One of its four at who flies: a small hollow knock and a wet spit after it. */
  guardFlak: { bus: 'ships', takes: 0, dur: 0.26, play(k, t, out) {
    k.tone('thump', 230, 84, t, 0.1, 0.42, out);
    k.burst(t, 0.2, 0.26, 'bandpass', 1900, 620, out, { q: 1.4 }); } },
  /** Its one heavy slug at the base: a deep thump, the ground under it, and a wet tail. */
  guardSlug: { bus: 'ships', takes: 0, dur: 0.7, play(k, t, out) {
    k.tone('thump', 118, 32, t, 0.42, 0.62, out);
    k.burst(t, 0.16, 0.34, 'lowpass', 1500, 240, out, { q: 0.9 });
    k.burst(t + 0.05, 0.6, 0.12, 'bandpass', 900, 260, out, { q: 1.6, a: 0.06 }); } },
});
