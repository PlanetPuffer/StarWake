// When the rogues' cruiser is heard, by its events: its launch, its skin clacking open and home, and the hiss of its fins' jets, by how hard
// they push. One hiss at a time: a jet that flickers, or a second fin's, adds none. Its sounds are ones the game has.
const HISS = 1.1;       // s from one hiss to the next: as long as one lasts
const PUSHES = 0.45;    // the share of a hiss's loudness its hardest push adds to the rest
const FAINT = { opens: 0.15, launch: 0.3 }; // how loud, at the least, however far

/** `heard` is createHearing's. `told(ev, time)`: a 'sheath' event heard at the sim's `time`. */
export function createSheathEar(audio, heard) {
  let hissed = -Infinity;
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
  };
  return { told(ev, time) { HEARD[ev.what]?.(ev, time); } };
}
