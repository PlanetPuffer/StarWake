// A capital ship's four parts by name, and the scars a campaign keeps of a rival's (capitalstate.js has the rest: what each
// is worth, broken or improved). Apart from it, as the campaign reads a save's scars and capitalstate.js reaches the campaign.
import { SIDE_IDS } from './sides.js';

/** The four parts, in the order its crews mend them. */
export const CAPITAL_PARTS = Object.freeze(['bays', 'defences', 'engines', 'decks']);

/** The parts in any of `lists`, once each, in CAPITAL_PARTS' order. */
export const partsIn = (...lists) => CAPITAL_PARTS.filter((id) => lists.some((l) => l.includes(id)));

/** The scars saved, or null for none: a navy's, with a part or more there is. */
export function mergeScars(saved) {
  const broken = SIDE_IDS.includes(saved?.side) && Array.isArray(saved.broken) ? partsIn(saved.broken) : [];
  return broken.length > 0 ? { side: saved.side, broken } : null;
}
