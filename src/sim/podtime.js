// The clock of the Bloom's shell pods over your base (basepods.js, podsboth.js), and how many of its soldiers there may be.
/** A pod's life in seconds: a spark far up and out of reach, in reach as it falls, drilling itself in, standing, and between two soldiers out of it; then its shell stands empty. */
export const POD_TIME = Object.freeze({ far: 9, falls: 5, drills: 3, stands: 1, out: 0.6, shell: 25 });
/**
 * …and in space (spacepods.js): from the dark so many s from end to end, at a raid's pace; off its ship's seat it falls after `held` s at `pace` u/s, gained in `gains` s, down a usual `lane` of so many units (its ship lets go 800 to 1000 off the way down, which makes 730 to 1120 of lane).
 */
export const POD_FLIGHT = Object.freeze({ dark: 26, held: 2.4, gains: 3, pace: 48, lane: 920 });
/** s a pod off the ship takes over a lane so `long`. */
export const offSeat = (long) => POD_FLIGHT.held + POD_FLIGHT.gains / 2 + long / POD_FLIGHT.pace;
/** The most soldiers on the ground at once: a pod whose own would be more waits. */
export const BELLS_MOST = 36;
