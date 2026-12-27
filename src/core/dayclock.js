// The hour of the day at your home base (gen/homesystem.js), for drawing alone: nothing the sim steps reads it. It goes on
// while the game does, a run included, and stands still with it: paused, or in the hangar, whose still view so asks for no
// frame. So the light never jumps. A page opens at an hour of its own; the tools hold it (`set`) so their pictures and
// timings come out the same.
import { HOME, hourAt } from '../gen/homesystem.js';

/** A clock `seconds` after some midnight. */
export function createDayClock(seconds = Date.now() / 1000) {
  let at = seconds % HOME.day, goes = true;
  return {
    /** The hour, 0 to 24. */
    get hour() { return hourAt(at); },
    /** `dt` seconds of the game go by. */
    pass(dt) { if (goes) at = (at + dt) % HOME.day; },
    /** It is `hour`, and stays so unless it `runs` on. */
    set(hour, runs = false) { at = (hour / 24) * HOME.day; goes = runs; },
  };
}
