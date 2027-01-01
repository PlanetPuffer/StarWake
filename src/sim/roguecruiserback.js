// What the rogues' cruiser remembers between its meetings with you (docs/superpowers/specs/2026-12-30-rogue-cruiser-design.md, section 8): how often it
// has got away since one was last destroyed, and the kind of weapon that hurt it most as it last did. It is the save's `sheath`; a run carries it
// (run.js), its sector is handed it, and the cruiser that comes is stood by it (roguecruiser.js). Pure
import { WEAPON_KINDS } from './matchups.js';

/** One never met, or after one is destroyed: `escapes`, 0 to MOST, and `plated`, the kind its plates are against, or null. */
export const FRESH = Object.freeze({ escapes: 0, plated: null });
/** Its hull by its escapes, of a fresh one's: the last is for good, till it is destroyed. */
export const HULLS = Object.freeze([1, 0.7, 1, 1.5]);
const MOST = HULLS.length - 1;
/** What its plates let through of the kind they are against, hull and parts alike; and how much more its engines take in their cages (less than the neck's share an engine takes of a hit, so that they are still worth it). */
export const PLATED = 0.75, CAGED = 1.4;
/** The sectors till it may come again, in the run it got away in. */
export const SOONEST = 2;
/** What each escape adds to its bounty, of a fresh one's. */
const RISE = 0.5;

/** The stage it opens in, of STAGES: fresh the first; back, never that one; at its most the last from the start, nothing alone while it has any two to go together. */
export const opensIn = (back) => (back.escapes === 0 ? 0 : back.escapes < MOST ? 1 : 2);
/** The bounty on one with the memory `back`, a fresh one's being `base`. */
export const bountyOf = (base, back) => base * (1 + RISE * back.escapes);

/** The kind that did most of `harm` ({ player, wing }, each by kind): yours, or your mates' when you did none; null with neither. */
export function worstOf({ player, wing }) {
  const most = (by) => WEAPON_KINDS.reduce((best, kind) => ((by[kind] ?? 0) > (by[best] ?? 0) ? kind : best), null);
  return most(player) ?? most(wing);
}

/** `back` after sector `sim`: an escape counts once the sector is cleared with you alive; destroyed, it is forgotten however the sector ends. */
export function afterMeeting(back, sim) {
  const end = sim.rogueCruiserEnd;
  if (!end || (end.fled && !(sim.cleared && sim.player.alive))) return back;
  return end.fled ? { escapes: Math.min(MOST, back.escapes + 1), plated: end.by ?? back.plated } : FRESH;
}

/** The sector of its run from which one may come after `sim`, sector `sector`, `from` before it: two on from one it got away in, never again after one it did not. */
export const nextFrom = (from, sim, sector) => (sim.rogueCruiserMet ? (sim.rogueCruiserEnd?.fled ? sector + SOONEST : Infinity) : from);

/** A saved memory made good: FRESH for none (a save from before it) or a spoiled one. */
export function mergeSheath(saved) {
  const escapes = Math.min(MOST, Math.floor(Number(saved?.escapes)));
  return escapes > 0 ? { escapes, plated: WEAPON_KINDS.includes(saved.plated) ? saved.plated : null } : FRESH;
}
