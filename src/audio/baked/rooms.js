// The places the heavy sounds are heard in, made and not recorded: an impulse for each ear. Early slaps first, then a
// long dark end whose high notes go first. Only the tail is wide: what hits you stays in the middle.
import { blank, dice, dies, filter, noise, put, ring, shape, strike, plate, even } from './dsp.js';

/** A tail in bands, each with its own length, one ear's; `bands`: [hertz, loudness, seconds to die, how slowly it gathers]. */
export function dark(seconds, r, bands) {
  const x = blank(seconds);
  for (const [f, loud, t60, a] of bands) put(x, shape(filter(noise(seconds, r), 'band', f, 0.8), dies(t60, a)), loud);
  return x;
}
/** Slaps from far walls, each one smeared and duller than the last; the ears hear them a little apart. */
function slaps(seconds, r, list) {
  const x = blank(seconds);
  for (const [at, loud, dull] of list) put(x, filter(shape(noise(0.03, r), dies(0.03, 0.002)), 'low', dull), loud * 2, at * r.about(0.06));
  return x;
}
export const ears = (seed, make) => [0, 1].map((ear) => {
  const x = make(dice(seed + ear * 977));
  let power = 0;
  for (const v of x) power += v * v;
  return x.map((v) => v / Math.sqrt(power)); // as loud as what goes in, whatever its length
});

export const ROOMS = {
  /** A great metal hall: thick with early echoes, its walls ringing a little. */
  hall: () => ears(11, (r) => {
    const x = dark(1.5, r, [[90, 0.6, 1.3, 0.02], [220, 1.1, 1.4, 0.012], [600, 0.9, 1.05, 0.008], [1700, 0.5, 0.6, 0.005], [4200, 0.22, 0.3, 0.003]]);
    put(x, slaps(1.5, r, [[0.011, 0.9, 5000], [0.019, 0.7, 4500], [0.031, 0.8, 4000], [0.047, 0.6, 3000], [0.068, 0.5, 2500]]));
    return put(x, even(ring(1.5, strike(0.004, r), plate(r, 140, { top: 2600, t60: 0.7, most: 70, tilt: 0 }))), 0.25);
  }),
  /** Open space, as a film has it: far walls of wreck answering, and a long low roll after them. */
  open: () => ears(23, (r) => {
    const x = dark(2.6, r, [[60, 1.5, 2.9, 0.09], [150, 1.5, 2.5, 0.07], [380, 0.9, 1.7, 0.05], [1000, 0.35, 0.9, 0.03]]);
    return put(x, slaps(2.6, r, [[0.085, 1.5, 2600], [0.15, 1.2, 1900], [0.235, 1.1, 1400], [0.36, 0.9, 950], [0.53, 0.7, 650]]), 1.6);
  }),
  /** The inside of your own hull: small, close, all ribs and plate. */
  cabin: () => ears(37, (r) => {
    const x = dark(0.55, r, [[110, 1.4, 0.5, 0.004], [260, 1.2, 0.4, 0.003], [700, 0.6, 0.25, 0.002]]);
    return put(x, even(ring(0.55, strike(0.003, r), plate(r, 62, { top: 1200, t60: 0.5, most: 40 }))), 0.9);
  }),
};
