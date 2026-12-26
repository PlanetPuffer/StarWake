// The damaged parts of both capitals in a fleet battle heal, slowly (the fleet war design, "Built: the parts heal"): one
// that has gone HEAL_WAIT unhit gets its hull back at HEAL_RATE until it is as whole as it came into the battle, or as a
// repair gave it back (`sound`, below). Any hit that hurts it stops it, and it waits again. A part destroyed stays so (only your bought crews
// and your drones raise one: battlerepairs.js, menddrones.js), and one under repair is theirs until they are done.
import { works } from './capitalraid.js';

/** A part waits this many seconds after a hit before it heals… */
export const HEAL_WAIT = 20;
/** …this share of its full hull a second. */
export const HEAL_RATE = 1 / 480;

/** Battle capital `cap`'s parts as they stand now are `sound`: what each heals back to, and no further. */
export function soundAsIs(cap) {
  for (const p of cap.parts) p.sound = p.dmg.hull;
}

/**
 * `cap`'s parts a step of `dt` on, at sim time `now`, while the capitals `fight`: each is `healing` or not, for the view.
 * Returns one that is, or null.
 */
export function healParts(cap, now, dt, fight) {
  let one = null;
  for (const p of cap.parts) {
    p.healing = fight && p.dmg.hull < p.sound && now - p.hurtAt >= HEAL_WAIT && works(p);
    if (!p.healing) continue;
    p.dmg.hull = Math.min(p.sound, p.dmg.hull + HEAL_RATE * dt * p.dmg.hullMax);
    one = p;
  }
  return one;
}
