// What makes a boss last (the boss presence design, §3): its hull hardens under heavy fire, and seals at each of its
// phase marks. A boss's damage state carries one of these records (`dmg.staying`; null on every other ship but the parts and hulls of parthold.js), which
// damage.js reads where damage reaches the hull: past the shield, and before the hit's matchup against the hull.
//
// Hardening: damage up to its `free` share of the full hull a second lands in full (what goes unused is kept, up to a
// second's worth, or its own `keeps` seconds'). Past that each further point counts for less, the more the harder it was hit of late: with `heat`
// its recent damage past the free part (fading over FADE), a further `a` passes as K·ln((K + heat + a) / (K + heat)), K
// being FADE × the boss's knee (its role's `knee`, a share of its full hull a second) × its
// full hull. However hard it is hit, no more than about its knee and its free share a second passes, before the weapon's
// matchup against the hull. A hull that hardens only in part (its `weight`, 0 to 1: a ship's parts in the early sectors, see
// parthold.js) lies that share of the way from none to all in the SHOTS it stands, not in what each does: the damage passes as their harmonic blend.
//
// Sealing: nothing takes the hull past the next of its `marks` (the shares its phases change at) below where it stands.
// It stops there, the world begins its next phase, and for SEAL_TIME the hull takes nothing (its shield and its parts
// still do). What a guard tears off meanwhile (`torn`, points) comes off as the seal ends.

/** The share of a boss's full hull a second that lands in full, unless its role gives its own (`free`). */
export const FREE = 0.01;
/** Seconds its recent damage fades over (to 1/e). */
export const FADE = 2;
/** Seconds a phase mark seals the hull for. */
export const SEAL_TIME = 5;
/** Its hull reads as hardened (`hard`) from this share of a hit refused… */
const HARD_AT = 0.5;
/** …down to this one, so the reading does not flicker between shots. */
const SOFT_AT = 0.35;

/**
 * What keeps a boss of full hull `hullMax` up: its `knee` and `free` shares of that a second, and the `marks` its hull
 * stops at (shares, highest first); `keeps`: how many seconds' worth of its free part it keeps unused.
 */
export function createStaying(hullMax, knee, marks, free = FREE, keeps = 1) {
  return { full: hullMax, knee, marks, free, keeps, spare: keeps * free * hullMax, heat: 0, hard: false, seal: 0, torn: 0, weight: 1 };
}

const kneeOf = (s) => FADE * s.knee * s.full;

/** How much of a further point of damage the hull refuses now, 0 (none) to 1. */
export const hardness = (s) => {
  const all = s.heat / (kneeOf(s) + s.heat);
  return s.weight * all / (1 - (1 - s.weight) * all);
};

/**
 * `amount` of raw damage on the hull: what of it passes. None of it while sealed; an infinite hit (a crash) is no hit,
 * and passes whole.
 */
export function harden(s, amount) {
  if (s.seal > 0) return 0;
  if (amount === Infinity || amount === 0) return amount;
  const free = Math.min(s.spare, amount), past = amount - free, k = kneeOf(s);
  s.spare -= free;
  const passed = free + k * Math.log((k + s.heat + past) / (k + s.heat));
  s.heat += past;
  s.hard = hardness(s) >= (s.hard ? SOFT_AT : HARD_AT);
  return passed / (s.weight + (1 - s.weight) * passed / amount);
}

/** The share of its full hull that damage takes a hull at `hull` points no lower than: its next mark's, 0 past its last. */
export function markBelow(s, hull) {
  for (const m of s.marks) if (hull > m * s.full) return m;
  return 0;
}

/** Seal the hull now. */
export function seal(s) {
  s.seal = SEAL_TIME;
}

/** `dt` on: its recent damage fades, its free part comes back and its seal runs down. True as the seal ends. */
export function stepStaying(s, dt) {
  s.heat *= Math.exp(-dt / FADE);
  s.spare = Math.min(s.keeps * s.free * s.full, s.spare + s.free * s.full * dt);
  if (s.hard && hardness(s) < SOFT_AT) s.hard = false;
  if (s.seal <= 0) return false;
  s.seal = Math.max(0, s.seal - dt);
  return s.seal === 0;
}
