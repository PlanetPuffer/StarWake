// How a hyperspace arrival is drawn (see sim/hyperspace.js and docs/superpowers/specs/2026-11-25-hyperspace-arrival-design.md):
// the ship slides in along its heading from far behind its spot, braking hard into it, a streak of light laid along
// the way it came; as it arrives, a flash and a ripple. The sim's ship sits at its spot throughout: only its drawing
// slides, and a boss's parts slide with it, by its offset along its heading.
import { HYPERSPACE_TIME } from '../sim/hyperspace.js';

export const STREAK_RADII = 24; // it starts this many of its radii behind its spot…
export const STREAK_BASE = 60;  // …and this much more
export const RIPPLE_RADII = 4;  // its ripple runs out this many of its radii as it arrives

/** How far behind its spot a ship of `radius` is drawn with `left` seconds of its arrival to go: (1 − p)⁴ of the way. */
export const slideOffset = (left, radius) => (left > 0 ? (STREAK_RADII * radius + STREAK_BASE) * Math.min(1, left / HYPERSPACE_TIME) ** 4 : 0);
