// Which enemy part a fleet battle marks NEXT (the fleet war design §2, "Reading the fight"): what to shoot, held steady.
// Advice only: the battle forces no order, and nothing here changes it. Pure: it draws nothing and writes nothing.
import { ENGINE, jobOf, open, sectionOf } from './capitalraid.js';

/** NEXT leaves what it is on only for a section this much nearer. */
export const NEXT_SWITCH = 600;

/** The nearest to `from` of capital `cap`'s open parts of `role` in section `s` (an engine's: null), or null. */
function nearest(cap, from, role, s) {
  let best = null, near = Infinity;
  for (const p of cap.parts) {
    if (!p.alive || p.role !== role || sectionOf(p) !== s || !open(p)) continue;
    const d = p.flight.position.distanceToSquared(from);
    if (d < near) [best, near] = [p, d];
  }
  return best;
}

/** What section `s` of `cap` offers: the nearest part of its step in hand, or null once it has fallen. */
function sectionPick(cap, from, s) {
  const job = jobOf(cap, s);
  return job && nearest(cap, from, job.role, s);
}

/**
 * The part of the enemy capital `cap` to mark for a player at `from` (a world point), `held` the one marked so far: the
 * next step of the section nearest them, or an engine when one is nearer than any section's step. The one held stays
 * while it lives, and after it its section carries on until it falls; either way only another section's step
 * NEXT_SWITCH nearer takes over, never an engine (the stern's are far enough from the bow that a lap of the ship would
 * trade the two back and forth). None before the capital has arrived, with its core exposed, or once it is crippled (its
 * guns are as low as they go, and no part left to break changes anything).
 */
export function nextPart(cap, from, held = null) {
  if (!cap.alive || cap.arrival > 0 || cap.core || cap.crippled) return null;
  let kept = null;
  if (held?.mount.host === cap) {
    const s = sectionOf(held);
    if (held.alive && open(held) && (s === null || jobOf(cap, s)?.role === held.role)) kept = held;
    else if (s !== null) kept = sectionPick(cap, from, s);
  }
  let best = null, bestD = Infinity;
  for (let s = 0; s < cap.plan.sections.length; s++) {
    const p = sectionPick(cap, from, s);
    const d = p ? p.flight.position.distanceTo(from) : Infinity;
    if (d < bestD) [best, bestD] = [p, d];
  }
  if (kept) return bestD < kept.flight.position.distanceTo(from) - NEXT_SWITCH ? best : kept;
  const engine = nearest(cap, from, ENGINE, null);
  return engine && engine.flight.position.distanceTo(from) < bestD ? engine : best;
}
