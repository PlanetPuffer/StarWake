// The beats of the jump between sectors: jump.js draws it to them and src/audio/arrivals.js sounds it to them.

/** The jump's timings, in seconds: a sound that goes with it is fitted to these. */
export const JUMP = Object.freeze({
  enter: 0.5,  // from the gate until the tunnel has closed round the ship
  leave: 0.45, // from the choice of a card until the light is whole and the next sector takes the screen
  launch: 0.45, // the same from the dock, with no tunnel between
  drop: 0.8,   // from then until the ship has settled at its spot, the light gone in the first LIGHT_GONE of it
  torn: 2,     // a jump trap (see sim/snare.js): from the card until you are dragged out of the tunnel (see TORN)
  through: 1.2, // after one, the tunnel on to the sector you picked, long enough to be seen, before it leaves
});
/** When in 'torn' (seconds) the tunnel leans, then cracks; near silence; and you are pulled through the rent. */
export const TORN = Object.freeze({ crack: 1.1, rip: 1.6 });
/** When the light starts to take the screen, in shares of the phase it comes in: the jump's sound is gone by then. */
export const LIGHT = Object.freeze({ leave: 0.65, launch: 0.5 });
