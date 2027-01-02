// When a prison barge is heard, by its events: its holding beam's line, the beam, being held and coming loose, its scrap guns, the
// ports that throw scrap at who stays by it, and its rocket drums: a rocket gone, a drum empty, one spinning up for a corkscrew, its line laid; her riot line and her elites: the alarm as her hatch opens, each row
// away, the plates closing up, a plate broken off, the line broken up; her broadside: her windows lighting, a tap as it is laid, its shots; her fire
// drums: the rack, and each one gone. (One going off is the world's own burst); a cell block tearing off her, and each arm of the storm it makes as it comes at you. Its sounds are ones the game has.
import { BREAKS } from '../sim/bargebreak.js';
import { BROADSIDE } from '../sim/bargebroadside.js';
import { HOLD_BEAM, SCRAP } from '../sim/bargefight.js';
import { FLAK } from '../sim/bargeflak.js';
import { STORM } from '../sim/bargestorm.js';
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
    ports: (ev) => audio.boostTell(FLAK.tell, mine(ev)), // as her scrap guns heat
    flak: (ev) => { audio.explosion(8, mine(ev)); audio.bladeClack(mine(ev)); },
    riot: (ev) => audio.siren(mine(ev)),
    elites: (ev) => audio.siren(mine(ev)),
    launch: (ev) => audio.foe('explosive', heard(ev.pos)),
    wall: (ev) => audio.cageShuts(mine(ev)),
    plate: (ev) => audio.plateOff(heard(ev.pos)),
    breaks: (ev) => audio.doorsJam(heard(ev.pos)),
    lights: (ev) => audio.wallLights(BROADSIDE.tell, mine(ev)),
    aimed: (ev) => audio.droneTap(mine(ev)),
    window: (ev) => audio.foe('kinetic', mine(ev)),
    tears: (ev) => audio.railsRise(BREAKS.tears, mine(ev)),
    tornOff: (ev) => { audio.explosion(30, heard(ev.pos, YOURS)); audio.doorsJam(heard(ev.pos, YOURS)); },
    storm: (ev) => audio.plateOff(heard(ev.pos)),
    sweeps: (ev) => audio.gustTell(STORM.warns, mine(ev)),
    rattles: (ev) => audio.burstLights(mine(ev)),
    rolls: (ev) => { audio.bladeClack(mine(ev)); audio.foe('explosive', mine(ev)); },
  };
  return { told: (ev) => { HEARD[ev.what]?.(ev); } };
}
