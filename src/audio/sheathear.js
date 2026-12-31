// When the rogues' cruiser is heard, by its events: its launch, its skin clacking open and home, the hiss of its fins' jets, by how hard
// they push, and its guns (rogueguns.js). One hiss at a time: a jet that flickers, or a second fin's, adds none.
const HISS = 1.1;       // s from one hiss to the next: as long as one lasts
const PUSHES = 0.45;    // the share of a hiss's loudness its hardest push adds to the rest
const FAINT = { opens: 0.15, launch: 0.3 }; // how loud, at the least, however far
const WARNING = { lamps: 'rogueLamps', lightning: 'rogueBolt', thorns: 'rogueThorns', spit: 'rogueSpit' };
const YOURS = { least: 1 };                   // what is at you: from however far
const UNDER = { least: 0.4, level: 0.7 };     // the spit it lets go under a rest, at whoever is nearest
const MATE = { level: 0.5 };                  // at a squadmate: only from where they are, and quieter

/**
 * `heard` is createHearing's. `told(ev, time)`: a 'sheath' event heard at the sim's `time`. `burns(ev)`: a 'lampBurn',
 * heard if the lamp is this cruiser's (a navy's sends the same).
 */
export function createSheathEar(audio, heard) {
  let hissed = -Infinity, hers = null;
  const clack = (ev) => audio.cageShuts(heard(ev.pos, { least: FAINT.opens }));
  const HEARD = {
    launch: (ev) => audio.jetLeap(heard(ev.pos, { least: FAINT.launch })),
    opens: clack,
    home: clack,
    jet: (ev, time) => {
      if (time >= hissed && time < hissed + HISS) return;
      hissed = time;
      audio.jetsCatch(heard(ev.pos, { level: 1 - PUSHES * (1 - Math.min(1, ev.push)) }));
    },
    warns: (ev) => audio[WARNING[ev.attack]](ev.time, heard(ev.pos, { ...(ev.mate !== undefined ? MATE : ev.under ? UNDER : YOURS), of: ev.id })),
    thorns: (ev) => audio.rogueThrown(heard(ev.pos, { least: ev.mate === undefined ? 0.5 : 0 })),
    spit: (ev) => audio.rogueSpits(ev.time, heard(ev.pos, { least: 0.3, of: ev.id })),
    shocks: (ev) => {
      audio.cut(ev.who); // a second hit starts its bites again
      audio.rogueShock(heard(ev.pos, { ...(ev.mate === undefined ? YOURS : MATE), of: ev.who }));
    },
  };
  return {
    told(ev, time) {
      hers = ev.id;
      HEARD[ev.what]?.(ev, time);
    },
    burns(ev) { if (ev.id === hers) audio.rogueBurn(heard(ev.from)); },
  };
}
