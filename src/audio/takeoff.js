// The start of a run heard (sim/takeoff.js), entries of sounds.js: your engines lighting on your base's strip, the deck falling
// away under you, and the clouds closing round you. What goes on (the engine, the wind, Boost, the jump) is the game's own.
import { TAKEOFF } from '../sim/takeoff.js';

export const TAKEOFF_SOUNDS = Object.freeze({
  /** Your engines light: pumps spinning up, two clicks of the igniters, and the fire catching. */
  engineStart: { bus: 'ships', takes: 0, dur: 2.6, play(k, t, out) {
    const { light } = TAKEOFF;
    k.tone('sine', 190, 640, t, light + 0.5, 0.05, out, { a: light * 0.8 });
    k.tone('triangle', 95, 318, t, light + 0.5, 0.04, out, { a: light * 0.8 });
    for (const at of [0.42, 0.6]) k.burst(t + light * at, 0.03, 0.12, 'highpass', 3800, 2600, out);
    k.tone('thump', 74, 38, t + light * 0.86, 0.9, 0.42, out, { a: 0.03 });
    k.burst(t + light * 0.86, 1.7, 0.24, 'lowpass', 240, 900, out, { a: 0.18 }); } },
  /** Off the end of the strip: the deck's rumble stops, a push of air under the wings. */
  liftOff: { bus: 'ships', takes: 0, dur: 2.12, play(k, t, out) {
    k.tone('thump', 60, 30, t, 0.5, 0.3, out, { a: 0.01 });
    k.burst(t, 2.1, 0.22, 'bandpass', 320, 1300, out, { a: 0.5, q: 0.7 });
    k.tone('sine', 110, 165, t, 1.6, 0.06, out, { a: 0.4 }); } },
  /** Into the clouds: the air goes thick and soft, and all below is gone. */
  intoCloud: { bus: 'ships', takes: 0, dur: 2.92, play(k, t, out) {
    k.burst(t, 2.9, 0.24, 'lowpass', 1500, 260, out, { a: 0.7 });
    k.tone('sine', 92, 61, t, 2.6, 0.08, out, { a: 0.9 }); } },
});
