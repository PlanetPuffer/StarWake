// The breach: a penetration missile's mark on an enemy or a breakable structure. While it holds, every hit the
// player deals the target is multiplied by its factor. On a small target it holds until the target dies; on a big
// one (`big` in its data) it runs out, and the target then shrugs off a new breach for as long as that one lasted.
// Breaches never stack. The player's missile also chains its breach to the ships near the one it hits, at a lesser
// factor (the weapons and Nightjar design, §1). Pure; the world reads it where the player's damage lands.
import { ROLE_STATS } from './ai.js';
import { STRUCTURES } from '../gen/sites.js';

/** No breach: `left` is the seconds it still holds (Infinity: for good), `shrug` the seconds a new one is refused. */
export function createBreach() {
  return { factor: 1, left: 0, shrug: 0, lasted: 0, link: false };
}

/**
 * Breach `b` by `factor` for `time` on a big target, for good on a small one; `link`: as a link of a chain. False, and
 * nothing changes, while it is breached or shrugging, but for a hit of its own on a link, which raises it to `factor`
 * with the time it has left.
 */
export function applyBreach(b, factor, time, big, link = false) {
  if (b.left > 0) {
    if (link || !b.link || factor <= b.factor) return false;
    b.factor = factor;
    b.link = false;
    return true;
  }
  if (b.shrug > 0) return false;
  b.link = link;
  b.factor = factor;
  b.left = big ? time : Infinity;
  b.lasted = time;
  return true;
}

/** A timed breach runs down, and at its end the shrug starts; a shrug runs down. A breach for good never ends. */
export function stepBreach(b, dt) {
  if (b.left > 0) {
    b.left -= dt;
    if (b.left > 0) return;
    b.left = 0;
    b.factor = 1;
    b.shrug = b.lasted;
    return;
  }
  if (b.shrug > 0) b.shrug = Math.max(0, b.shrug - dt);
}

/**
 * The ships a breach chains to from `first`: the nearest of `open` (those that may be a link) within `reach` of it,
 * then the nearest of that one, and so on, up to `count` of them; each gap is hull to hull, by their radii.
 */
export function chainLinks(first, open, count, reach) {
  const links = [];
  for (let from = first; links.length < count; from = links[links.length - 1]) {
    let next = null, near = reach;
    for (const e of open) {
      if (e === first || links.includes(e)) continue;
      const gap = e.flight.position.distanceTo(from.flight.position) - e.radius - from.radius;
      if (gap <= near) [next, near] = [e, gap];
    }
    if (!next) break;
    links.push(next);
  }
  return links;
}

/** Whether breach `b` holds now. */
export const breached = (b) => b.left > 0;

/** What the player's hits on the target are multiplied by. */
export const breachFactor = (b) => (b.left > 0 ? b.factor : 1);

/** Whether a breach on a ship of `role` (none for a wingman, who is small), or on a structure of `kind`, runs out. */
export const isBig = (role) => ROLE_STATS[role]?.big === true;
export const structureBig = (kind) => STRUCTURES[kind].big === true;
