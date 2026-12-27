// When a Devilfish is heard, by its events (sim/devilfishattacks.js). Stand-ins all, sounds the game has: its own are to come.
import { RAY } from '../sim/devilfishattacks.js';

const YOURS = Object.freeze({ least: 0.35 }); // how loud, at the least, a warning of something meant for you is

/** `heard` is createHearing's. `told(ev)`: a 'ray' event heard. */
export function createDevilfishEar(audio, heard) {
  const at = (ev) => heard(ev.pos, ev.mate ? undefined : YOURS);
  const warning = (ev) => { if (!ev.mate) audio.tell(RAY[ev.what].tell, at(ev)); };
  const HEARD = {
    ripple: warning, drill: warning, horns: warning, whip: warning, cross: warning, noose: warning,
    lance: (ev) => audio.beamLines(false, at(ev)),
    shears: (ev) => audio.beamLines(true, at(ev)),
    breach: (ev) => audio.lockingUp(RAY.breach.tell, at(ev)),
    wrap: (ev) => audio.lockingUp(RAY.wrap.tell, at(ev)),
    gun: (ev) => audio.foe('bolt', heard(ev.pos)),
    walls: (ev) => audio.foe('shell', heard(ev.pos)),
    beam: (ev) => audio.beamsHum(at(ev)),
    cut: (ev) => audio.beamsHum(at(ev)),
    snap: (ev) => audio.bladeClack(at(ev)),
    shut: (ev) => audio.explosion(1, heard(ev.pos)),
    tight: (ev) => audio.explosion(0.6, heard(ev.pos)),
    closed: (ev) => audio.heatRoar(at(ev)),
  };
  return { told: (ev) => { HEARD[ev.what]?.(ev); } };
}
