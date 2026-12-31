// The clock of the Bloom's shell pods over your base (basepods.js, podsboth.js), and how many of its soldiers there may be.
/** A pod's life in seconds: a spark far up and out of reach, in reach as it falls, drilling itself in, standing, and between two soldiers out of it; then its shell stands empty. */
export const POD_TIME = Object.freeze({ far: 9, falls: 5, drills: 3, stands: 1, out: 0.6, shell: 25 });
/** The most soldiers on the ground at once: a pod whose own would be more waits. */
export const BELLS_MOST = 36;
