// Side abilities' runtime (the sides design, docs/superpowers/specs/2026-11-26-sides-design.md, §5). An ability runs
// as a module does (modules.js: a press starts it, its effect runs its `duration`, then it cools down; an instant one
// cools down from the press) in a slot of its own, on its own key (input.js ABILITY_KEY). Its numbers are its item's
// at its level (arsenal.js): the ship's module perks (Relay, Workshop, Steady supply, Spare parts) are a module's,
// not an ability's. Each ability's rules are here, pure; the world applies them (world.js stepAbility).
import { ROLE_STATS } from './ai.js';
import { createModule } from './modules.js';

/** The slot an ability's state says it is in (a module's is its key's index). */
const ABILITY_SLOT = 'ability';

/** The abilities that strike at a ship (a ring, a shelling, a clamp's jam): each breaks a cloak as it starts, as firing does. */
export const ATTACKS = new Set(['arcburst', 'mortarstrike', 'tractorclamp']);

/**
 * Ability `id` at `level`, ready: a module's state (see modules.js createModule), and what its effect holds while it
 * runs: the ship a clamp holds (`held`), and a mortar strike's mark (`strike`: `{ at, t, sent, spots }`, its spot, the
 * seconds since it was marked, the shells sent and where each lands), which outlives the press.
 */
export const createAbility = (id, level) => ({ ...createModule(id, level, ABILITY_SLOT), held: null, strike: null });

const running = (a, id) => a !== null && a.id === id && a.active > 0;

/** What damage to the ship is multiplied by: armour surge's `cut` off it while it runs, else 1. */
export const takenMul = (a) => (running(a, 'armoursurge') ? 1 - a.stats.cut : 1);

/** Whether the ship is out of phase (a blink's window, its `duration` after the jump): no hit lands on it. */
export const phased = (a) => running(a, 'phaseblink');

/** The ships added to what a shot of damage kind `kind` pierces: beam surge's `pierce` on energy shots while it runs. */
export const surgePierce = (a, kind) => (running(a, 'beamsurge') && kind === 'energy' ? a.stats.pierce : 0);

/** How far beyond the two hulls a clamped ship is held before the nose. */
export const CLAMP_GAP = 14;

/**
 * Why a clamp can't take `target` at `distance` (null when it can): `'none'` with no target, `'big'` for a boss, a
 * part, an emplacement or anything else big (ROLE_STATS `big`), or a ship that fights only you (`fenced`: a boss's
 * add, a site's pack), `'fast'` for one the world holds in place (`anchored`: a ground site, a latched leech, a
 * dormant mimic, a perched barbshell), and `'far'` beyond its `reach`.
 */
export function clampRefusal(a, target, distance, anchored = false) {
  if (!target) return 'none';
  if (ROLE_STATS[target.role]?.big || target.fenced || target.mount) return 'big';
  if (anchored) return 'fast';
  return distance > a.stats.reach ? 'far' : null;
}

/** The share of the way to its hold point a clamped ship is reeled this step: about all of it over the clamp's `reel`. */
export const reelShare = (dt, reel) => 1 - Math.exp((-4 * dt) / reel);

/** A mortar strike's shells: how high above their spots they start, how long they fall, and the gap between them. */
export const STRIKE_HEIGHT = 240;
export const STRIKE_FALL = 0.6;
export const STRIKE_GAP = 0.12;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/**
 * Where each of `n` shells lands about a strike's mark, as `[x, z]` offsets on the level: a golden-angle spiral filling
 * a disc of `radius`, evenly, the first nearest the middle. No draws: a strike falls the same way every time.
 */
export function strikePattern(n, radius) {
  return Array.from({ length: n }, (_, k) => {
    const r = radius * Math.sqrt((k + 0.5) / n), a = k * GOLDEN;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
}

/** The seconds after the mark at which shell `k` of a strike with `delay` is sent, to land at `delay` + k gaps. */
export const shellLeaves = (delay, k) => delay - STRIKE_FALL + k * STRIKE_GAP;
