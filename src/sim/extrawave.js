// The extra wave of a fleet battle: a capital that falls far behind calls in more of its side's ships, once a battle
// (docs/superpowers/specs/2026-12-21-fleet-war-design.md, "Built: the extra wave"). Pure: it reads the bars it is handed.

/** A capital calls once its bar is this far behind the other's (a share of a full one)… */
export const CALL_BEHIND = 0.2;
/** …no sooner than this into the battle (s)… */
export const CALL_AFTER = 60;
/** …with more than this of its own left: a ship nearly dead calls nobody. */
export const CALL_LEAST = 0.2;
/** A hit of the wave's heavy ships on the other capital takes this many times as much off its bar. */
export const PIERCE = 1;
/** Its ships' hull and shield are this many times a fleet ship's. */
export const WAVE_HULL = 1;
/** They jump in this far from their capital, on its side away from the other. */
export const WAVE_BEHIND = 300;
export const WAVE_SHIPS = [['gunboat', 'break'], ['frigate', 'bomb'], ['gunboat', 'break'], ['frigate', 'bomb'], ['gunboat', 'break'], ['strafer', 'hunt'], ['strafer', 'hunt'], ['strafer', 'hunt']];

/** Whether capital `cap` calls now, `since` seconds into its battle with `foe`. */
export function calls(cap, foe, since) {
  if (since < CALL_AFTER || !cap.alive || !foe.alive) return false;
  const mine = cap.hullBar.hp / cap.hullBar.max, theirs = foe.hullBar.hp / foe.hullBar.max;
  return mine > CALL_LEAST && theirs - mine >= CALL_BEHIND;
}
