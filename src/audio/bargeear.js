// When a prison barge is heard, by its events: its holding beam's line, the beam, being held and coming loose, and its scrap guns. Its
// sounds are ones the game has.
import { HOLD_BEAM, SCRAP } from '../sim/bargefight.js';

const YOURS = Object.freeze({ least: 0.5 }), { tell, stands } = HOLD_BEAM; // how loud, at the least, what is meant for you is

/** `heard` is createHearing's. `told(ev)`: a 'barge' event heard. */
export function createBargeEar(audio, heard) {
  const mine = (ev) => heard(ev.pos, ev.mate ? undefined : YOURS);
  const HEARD = {
    finds: (ev) => audio.glassNote(tell - stands, false, mine(ev)),
    stands: (ev) => audio.glassNote(stands, true, mine(ev)), // it is laid: an octave down
    held: (ev) => { audio.glassShot(true, mine(ev)); audio.lineHeld(mine(ev)); },
    lost: (ev) => { if (ev.why === 'miss') audio.glassShot(true, mine(ev)); },
    free: (ev) => audio.wireSnaps(mine(ev)),
    winds: (ev) => audio.boostTell(SCRAP.tell, mine(ev)),
    scrap: (ev) => { audio.explosion(14, heard(ev.pos, YOURS)); audio.doorsJam(heard(ev.pos)); },
  };
  return { told: (ev) => { HEARD[ev.what]?.(ev); } };
}
