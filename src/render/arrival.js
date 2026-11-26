// How a hyperspace arrival is drawn (see sim/hyperspace.js and docs/superpowers/specs/2026-11-25-hyperspace-arrival-design.md):
// the ship slides in along its heading from far behind its spot, braking hard into it, a streak of light laid along
// the way it came; as it arrives, a flash and a ripple. The sim's ship sits at its spot throughout: only its drawing
// slides, and a boss's parts slide with it, by its offset along its heading.
import { HYPERSPACE_TIME } from '../sim/hyperspace.js';

const STREAK_RADII = 24; // it starts this many of its radii behind its spot…
const STREAK_BASE = 60;  // …and this much more
export const RIPPLE_RADII = 4;  // its ripple runs out this many of its radii as it arrives

/** The share of its slide an arrival `time` long still has to go with `left` seconds of it to go: (1 − p)⁴. */
export const slideShare = (left, time) => (left > 0 ? Math.min(1, left / time) ** 4 : 0);

/** How far behind its spot a ship of `radius` is drawn with `left` seconds of its arrival to go: (1 − p)⁴ of the way. */
export const slideOffset = (left, radius) => (STREAK_RADII * radius + STREAK_BASE) * slideShare(left, HYPERSPACE_TIME);
