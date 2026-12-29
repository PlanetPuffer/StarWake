// Each side's capital ship's parts by name, and the scars a campaign keeps of a rival's (capitalstate.js has the rest: what each
// is worth, broken or improved). Apart from it, as the campaign reads a save's scars and capitalstate.js reaches the campaign.
import { SIDE_IDS } from './sides.js';

/** A navy's ship's four parts, in the order its crews mend them. */
export const CAPITAL_PARTS = Object.freeze(['bays', 'defences', 'engines', 'decks']);
/** The Hive-ark's three, in the order it heals them. It is in no fleet battle: only a run that ends beside it breaks one. */
export const ARK_PARTS = Object.freeze(['sacs', 'bladders', 'gut']);
/** The parts of each side's ship. */
export const SHIP_PARTS = Object.freeze({ compact: CAPITAL_PARTS, hegemony: CAPITAL_PARTS, bloom: ARK_PARTS });
const EVERY_PART = Object.freeze([...CAPITAL_PARTS, ...ARK_PARTS]);

/** The parts in any of `lists`, once each, in the order they are mended. */
export const partsIn = (...lists) => EVERY_PART.filter((id) => lists.some((l) => l.includes(id)));

/** Those of side `side`'s ship's parts in `saved`, whatever that is, in the order they are mended. */
export const partsOf = (side, saved) => (Array.isArray(saved) ? SHIP_PARTS[side].filter((id) => saved.includes(id)) : []);

/** The scars saved, or null for none: a navy's, with a part or more there is. */
export function mergeScars(saved) {
  const broken = SIDE_IDS.includes(saved?.side) ? partsOf(saved.side, saved.broken) : [];
  return broken.length > 0 ? { side: saved.side, broken } : null;
}
