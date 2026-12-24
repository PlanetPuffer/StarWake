// What was silent in the game and is the game's now (src/audio/silent.js): the capitals' great guns, a section of one
// breaking, one of yours lost and the weather's warnings.
import { SILENT_SOUNDS } from '../../../../src/audio/silent.js';

const sounded = (sound, name, dur, ...asked) => ({ name, dur, bus: SILENT_SOUNDS[sound].bus, play: (k, t, out) => SILENT_SOUNDS[sound].play(k, t, out, ...asked) });

/** Seconds the weather warns ahead, on the page. */
export const WAIT = 1.5;

export const SILENT = Object.freeze({
  broadside: sounded('broadside', "A capital's broadside", 2),
  shells: sounded('broadsideHit', 'It lands', 1.5),
  section: sounded('section', 'A section breaks', 2.4),
  lost: sounded('lost', 'One of yours is lost', 1.2),
  gust: sounded('gustTell', 'A gust is coming', 1.7, WAIT),
  ground: sounded('groundTell', 'The ground is about to open', 1.7, WAIT),
});
