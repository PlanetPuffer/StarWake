// A capacitor-charged weapon (see docs/superpowers/specs/2026-11-27-ironmaw-boss-design.md, Reusable parts): a host's
// weapon fed by banks (its parts of role `capacitor`). Idle, it rests; then it charges, its standing banks lighting in
// their order as the charge passes each one's share, so the banks are its tell; with the last lit it locks, then it
// fires. It fills at the share of its banks that stand, so each destroyed one slows it, and with none it never fills.
// Pure: the host's AI runs it and the world fires whatever its host fires.

/** A charge as it starts: idle for `first` seconds, empty. */
export const createCharge = (first) => ({ mode: 'idle', timer: first, charge: 0, lock: 0 });

/**
 * A charge run a step, with `standing` of its `total` banks standing, by `spec` (`time`: seconds to fill with every
 * bank standing; `lock`: seconds it holds full before it fires) and its host's `cooldown` (seconds idle after each
 * shot). Returns what began this step: 'charge' (it starts to fill), 'lock' (full), 'fire' (the shot), or null. Idle,
 * its timer runs only while a bank stands. Charging, it fills at `standing / total / spec.time` a second, holding
 * where it is with none standing. Locked, it fires only if a bank still stands: with none it falls back to its full
 * charge, held unlit, so a weapon with no banks never fires.
 */
export function stepCharge(state, standing, total, spec, cooldown, dt) {
  if (state.mode === 'idle') {
    if (standing <= 0) return null;
    state.timer -= dt;
    if (state.timer > 0) return null;
    state.mode = 'charge';
    state.charge = 0;
    return 'charge';
  }
  if (state.mode === 'charge') {
    if (standing <= 0) return null; // held where it is, full or not
    state.charge = Math.min(1, state.charge + (standing / total / spec.time) * dt);
    if (state.charge < 1) return null;
    state.mode = 'lock';
    state.lock = spec.lock;
    return 'lock';
  }
  if (standing <= 0) {
    state.mode = 'charge';
    return null;
  }
  state.lock -= dt;
  if (state.lock > 0) return null;
  state.mode = 'idle';
  state.timer = cooldown;
  state.charge = 0;
  return 'fire';
}

/** How many of a charge's `standing` banks are lit: the k-th of n once it passes k/n (all of them while it locks). */
export function litCount(state, standing) {
  if (state.mode === 'lock') return standing;
  if (state.mode !== 'charge') return 0;
  return Math.min(standing, Math.floor(state.charge * standing + 1e-9));
}
