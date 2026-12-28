// When a sky fortress is heard: its sounds are the great walkers' (walker.js) and the diving warship's (diver.js), for the same kinds of gun and warning.
const YOURS = Object.freeze({ least: 0.35 }); // how loud, at the least, a warning of something meant for you is
const FALLS = 1.5; // seconds from its core's end till it comes apart (render/fortview.js BREAKS)

/** `heard` is createHearing's. `told(ev)`: a 'fort' event heard. */
export function createFortEar(audio, heard) {
  const warned = (ev) => heard(ev.pos, ev.mate ? undefined : YOURS);
  const FIRED = {
    guns: (ev) => audio.diverGuns(heard(ev.pos)),
    flak: (ev) => audio.walkerFlak(heard(ev.pos)),
    rockets: (ev) => audio.walkerRocket(heard(ev.pos)),
    missiles: (ev) => audio.walkerSends(heard(ev.pos)),
  };
  const HEARD = {
    woken: (ev) => audio.walkerWakes(heard(ev.pos, YOURS)),
    guns: (ev) => audio.diverTurns(warned(ev)),
    flak: (ev) => audio.walkerFinds(ev.warn, warned(ev)),
    rockets: (ev) => audio.walkerRacks(ev.warn, warned(ev)),
    missiles: (ev) => audio.walkerHatches(warned(ev)),
    beam: (ev) => audio.walkerCharges(ev.warn, warned(ev)),
    beamed: (ev) => audio.walkerSweeps(heard(ev.pos)),
    jaws: (ev) => audio.doorsOpen(heard(ev.pos)),
    fired: (ev) => FIRED[ev.gun](ev),
    gun: (ev) => audio.walkerGunOut(heard(ev.pos)),
    fan: (ev) => audio.diverHouse(heard(ev.pos)),
    falls: (ev) => { audio.diverHouse(heard(ev.pos)); audio.walkerOpens(heard(ev.pos)); },
    broken: (ev) => audio.walkerFalls(FALLS, heard(ev.pos, YOURS)),
  };
  return { told: (ev) => { HEARD[ev.what]?.(ev); } };
}
