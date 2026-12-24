// What was silent in the game: the capitals' great guns, a section of one breaking and one of yours lost, which are the
// game's now (src/audio/silent.js), and the weather's warnings, still proposed (PR 6 of the design).
import { SILENT_SOUNDS } from '../../../../src/audio/silent.js';

const sounded = (sound, name, dur) => ({ name, dur, bus: SILENT_SOUNDS[sound].bus, play: SILENT_SOUNDS[sound].play });

export const SILENT = Object.freeze({
  broadside: sounded('broadside', "A capital's broadside", 2),
  shells: sounded('broadsideHit', 'It lands', 1.5),
  section: sounded('section', 'A section breaks', 2.4),
  lost: sounded('lost', 'One of yours is lost', 1.2),
  /** A gust coming: air climbing, `seconds` ahead of it. */
  gust: { name: 'A gust is coming', dur: 1.7, bus: 'warn', play(k, t, out, seconds = 1.5) {
    k.burst(t, seconds, 0.26, 'bandpass', 260, 1500, out, { q: 2.2, a: seconds * 0.9 });
    k.burst(t, seconds, 0.1, 'bandpass', 520, 2900, out, { q: 5, a: seconds * 0.85 }); } },
  /** The ground about to open: a rumble with stones in it. */
  ground: { name: 'The ground is about to open', dur: 1.7, bus: 'warn', play(k, t, out, seconds = 1.5) {
    k.burst(t, seconds, 0.5, 'lowpass', 180, 420, out, { deep: true, a: seconds * 0.9 });
    k.tone('thump', 41, 62, t, seconds, 0.2, out, { a: seconds * 0.9 });
    for (let i = 0; i < 7; i++) k.burst(t + seconds * (0.2 + 0.75 * (i / 7) ** 0.8), 0.03, 0.05 + 0.02 * i, 'bandpass', 700 + 900 * k.rnd(), 500, out, { q: 3 }); } },
});
