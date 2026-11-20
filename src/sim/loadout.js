// The loadout: which secondaries sit in which slots, at what level, and how many
// slots are open. A saved loadout may come from an older build or be garbage, so
// mergeLoadout repairs it slot by slot rather than throwing it all away.
import { MAX_LEVEL, MIN_LEVEL, SECONDARY_IDS } from './arsenal.js';

export const MAX_SECONDARY_SLOTS = 3;

const DEFAULT_SECONDARY = Object.freeze({ id: 'seeker', level: MIN_LEVEL });

export const DEFAULT_LOADOUT = Object.freeze({
  secondarySlots: 1,
  secondaries: Object.freeze([DEFAULT_SECONDARY, null, null]),
});

/** A level is a number, floored and clamped to 1–5; anything else is level 1. */
function cleanLevel(level) {
  if (typeof level !== 'number' || !Number.isFinite(level)) return MIN_LEVEL;
  return Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.floor(level)));
}

/**
 * A fresh, valid loadout from whatever was saved. Each slot is a known secondary at a clean level, or empty;
 * slot 0 is never empty (it falls back to the seeker). An item already in an earlier slot leaves later ones
 * empty. The slot count is a whole number from 1 to 3, else 1.
 */
export function mergeLoadout(saved) {
  const src = saved !== null && typeof saved === 'object' && !Array.isArray(saved) ? saved : {};
  const n = src.secondarySlots;
  const secondarySlots = Number.isInteger(n) && n >= 1 && n <= MAX_SECONDARY_SLOTS ? n : DEFAULT_LOADOUT.secondarySlots;
  const entries = Array.isArray(src.secondaries) ? src.secondaries : [];
  const used = new Set();
  const secondaries = [];
  for (let i = 0; i < MAX_SECONDARY_SLOTS; i++) {
    const e = entries[i];
    let slot = e !== null && typeof e === 'object' && SECONDARY_IDS.includes(e.id) ? { id: e.id, level: cleanLevel(e.level) } : null;
    if (!slot && i === 0) slot = { ...DEFAULT_SECONDARY };
    if (slot && used.has(slot.id)) slot = null;
    if (slot) used.add(slot.id);
    secondaries.push(slot);
  }
  return { secondarySlots, secondaries };
}
