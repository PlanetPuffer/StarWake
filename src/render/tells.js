// What every drawn ship shares, however it is drawn (ships.js, playership.js).
import { Color } from 'three';

export const GLOW_BOOST = 2.4;  // HDR multiplier so glow parts catch the bloom

// An elite's or ace's tell: white wingtip strobes (an elite wingman's in the ally colour), and its rim pulsing brighter
// (or flickering, a nova about to burst).
export const STROBE_EVERY = 1;     // each strobe flashes once this often (s), the right half a beat after the left…
export const STROBE_ON = 0.08;     // …for this long
export const STROBE_SIZE = 0.45;   // a strobe's glow, as a share of the ship's radius
export const RIM_PULSE = 0.8;      // the rim pulses up to this much over its own…
export const RIM_RATE = 0.6;       // …this many times a second
export const FLICKER_RATE = 7;     // a flickering rim drops out this many times a second…
export const FLICKER_LOW = 0.2;    // …to this share of its own
export const HARD_GLOW = new Color(1.5, 0.62, 0.16); // a boss's seams as its hull hardens: hot metal…
export const SEAL_GLOW = new Color(1.3, 1.7, 2.1);   // …and white-hot while it is sealed
