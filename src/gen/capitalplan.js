// The capital ships' plans (see docs/superpowers/specs/2026-11-26-capital-ships-design.md): each a fixed layout of simple
// solids (see sim/solids.js) in the ship's own frame (its nose along -Z, its top +Y), the shape it is drawn to and collides as,
// so what you see is what you hit, and every gap you see you can fly through. Each side that flies one has its own (see
// sim/capitalraid.js CAPITALS): the Compact the Meridian (see talonplan.js), the Hegemony the Bastion (see bastionplan.js), and
// the Bloom the Hive-ark (see hiveplan.js).
import { BASTION } from './bastionplan.js';
import { HIVE } from './hiveplan.js';
import { MERIDIAN } from './talonplan.js';

/** Every capital ship's plan by its design. */
export const CAPITAL_PLANS = Object.freeze({ meridian: MERIDIAN, bastion: BASTION, hiveark: HIVE });
export { BASTION, MERIDIAN };
export { DEAD_CONE, PD_SIZE, basis } from './capitalkit.js';
