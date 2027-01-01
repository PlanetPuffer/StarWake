// The weapons and blows, each built in layers as film sound is: a crack (several, in different places of the spectrum, all over in
// some ms), a body (noise and struck things pushed into saturation, each band dying in its own time), a sub with the overtones
// a small speaker needs, and a tail from a made room (rooms.js), which alone is wide. `make(r, take)` gives the dry sound of one
// take; `take` bends what a player would notice: where a plate is struck, how long a cable is, how the fire boils.
import { bolt, dense } from './layers.js';

/**
 * Each: `takes`; `room` and how loud it answers (`wet`, dB beside the dry sound); `low` the share of its power under 110 Hz, `air` that over 1 kHz; `tail` seconds of that kept;
 * `rapid`: its tail is one for the whole burst, drawn back at each shot, never one a shot.
 */
export const RECIPES = {
  pulse: { takes: 5, room: 'hall', wet: -11, low: 0.18, air: 0.35, tail: 0.75, rapid: true, make: (r) => dense(bolt(r, 0.2, { trip: 0.046 * r.about(0.05), stiff: 520 * r.about(0.06), sub: [150, 62], blow: 0.6, t60: 0.17 }), 0.35, 2.5) },
};
