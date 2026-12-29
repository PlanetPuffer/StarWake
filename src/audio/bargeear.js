// When a prison barge is heard, by its events: its holding beam's line, the beam, being held and coming loose, its scrap guns, and its
// rocket drums: a rocket gone, a drum empty, one spinning up for a corkscrew, its line laid. Its sounds are ones the game has.
import { HOLD_BEAM, SCRAP } from '../sim/bargefight.js';
import { CORKSCREW } from '../sim/bargerockets.js';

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
    rocket: (ev) => audio.foe('explosive', mine(ev)),
    uncoils: (ev) => audio.foe('explosive', mine(ev)),
    empty: (ev) => audio.doorsJam(heard(ev.pos)),
    spins: (ev) => audio.torpedoRun(mine(ev)),
    laid: (ev) => audio.boostTell(CORKSCREW.stands, mine(ev)),
    winds: (ev) => audio.boostTell(SCRAP.tell, mine(ev)),
    scrap: (ev) => { audio.explosion(14, heard(ev.pos, YOURS)); audio.doorsJam(heard(ev.pos)); },
  };
  return { told: (ev) => { HEARD[ev.what]?.(ev); } };
}
