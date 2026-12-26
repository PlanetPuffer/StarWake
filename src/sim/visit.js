// A visit to your base between two sectors of a run (the home-planet design's §3). It is no sector: nothing here draws,
// counts or pays. You are still in the warp out of the sector you left, whose sim (`left`) the run goes on being read by
// (its wallet, its hull, its end); what is bought is the run's, paid from its one wallet on the warp shop's terms, and
// banks with it (run.js endRun). Pure: nothing passed in is changed.
import { landingFactor, repairQuote } from './landing.js';
import { spendable } from './warpshop.js';
import { tryAct } from './base.js';

/** Your base as the run has it: as it has changed it, or as it was saved. */
export const baseOf = (run, progress) => run.base ?? progress.base;

/** `run` with `cost` paid at your base (below 0: what it gave back). */
const paid = (run, cost) => ({ ...run, baseSpent: (run.baseSpent ?? 0) + cost });

/** `act` (see base.js) done on the run's base: `{ ok: true, run, cost }`, or why not (see tryAct). */
export function visitAct(run, left, progress, act) {
  const r = tryAct(baseOf(run, progress), act, spendable(run, left, progress));
  return r.ok ? { ok: true, run: { ...paid(run, r.cost), base: r.base }, cost: r.cost } : r;
}

/** Mending the hull there: a second landing's price aboard your capital, however often you come, less your rank's share, whatever state your capital is in. */
export const hullQuote = (run, left, progress) => repairQuote(run, left, progress, landingFactor(left.sector ?? 1, 2) * (1 - left.ship.perks.aboard));

/** The hull mended there, as far as the wallet goes: `{ ok: true, run, hull }`, or `{ ok: false, reason }` ('full', 'credits'). */
export function mendAtBase(run, left, progress) {
  const { missing, points, price } = hullQuote(run, left, progress), { hull, hullMax } = left.player.dmg;
  if (missing === 0) return { ok: false, reason: 'full' };
  if (points === 0) return { ok: false, reason: 'credits' };
  return { ok: true, run: paid(run, price), hull: Math.min(hullMax, hull + points) };
}
