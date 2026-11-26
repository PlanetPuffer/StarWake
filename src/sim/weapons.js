// The secondary-weapon runtime: charges and recharge, and what holding and
// releasing the trigger does for each kind of trigger (see `use` in arsenal.js).
// It decides when a weapon fires and at what; the world carries the shot out
// and, only if it could, spends the charge.
import { ITEMS, statsFor } from './arsenal.js';
import { targetable } from './ai.js';

const HOLD_PHASE = { lock: 'locking', paint: 'painting', charge: 'charging' };

/**
 * Secondary `id`'s numbers at `level` on `ship` (see progress.js shipStats): the ship's extra charges (at least 1
 * left), its recharge time, damage, blast (a flak shell's or a mine's) and lock time (a seeker's or penetrator's
 * lock, a swarm's paint) scaled; and the Lance's range times the ship's Lance reach, its charge and overcharge time
 * and its damage times the ship's Lance numbers.
 */
export function secondaryStats(id, level, ship) {
  const st = { ...statsFor(id, level) }, s = ship.secondaries;
  st.charges = Math.max(1, st.charges + s.charges);
  st.recharge *= s.recharge;
  if (st.damage !== undefined) st.damage *= s.damage;
  if (st.blast !== undefined) st.blast *= s.blast;
  if (st.lockTime !== undefined) st.lockTime *= s.lock;
  if (st.paintInterval !== undefined) st.paintInterval *= s.lock;
  if (id === 'lance') {
    st.range *= ship.reach.lance;
    st.chargeTime *= ship.lance.charge;
    st.overchargeTime *= ship.lance.charge;
    st.damage *= ship.lance.damage;
  }
  return st;
}

/**
 * A secondary in loadout slot `slot` (0–3, which is also its number key), full of charges; `stats` are the item's at
 * `level` unless given (an enemy kit's). `phase` is idle, locking, locked, painting or charging. `wasHeld` is the
 * trigger last step, so a press and a release can be told apart.
 */
export function createSecondary(id, level, slot = 0, stats = statsFor(id, level)) {
  return {
    id, level, slot, use: ITEMS[id].use, stats,
    charges: stats.charges, rechargeT: 0,
    phase: 'idle', lockT: 0, lockTarget: null, painted: [], paintT: 0, chargeT: 0,
    wasHeld: false,
  };
}

function clearHold(s) {
  s.phase = 'idle';
  s.lockT = 0;
  s.lockTarget = null;
  s.painted.length = 0;
  s.paintT = 0;
  s.chargeT = 0;
}

/** One charge per `recharge` seconds while below the maximum; nothing builds up while full. */
function recharge(s, dt) {
  if (s.charges >= s.stats.charges) {
    s.rechargeT = 0;
    return;
  }
  s.rechargeT += dt;
  if (s.rechargeT >= s.stats.recharge) {
    s.charges++;
    s.rechargeT = s.charges >= s.stats.charges ? 0 : s.rechargeT - s.stats.recharge;
  }
}

/** A hold's step; `slow` stretches a lock's and a paint's time (an enemy's on a Low signature ship). */
function holdStep(s, target, candidates, slow, dt) {
  if (s.use === 'lock') {
    const t = target && targetable(target) ? target : null;
    if (t !== s.lockTarget) { // a new target, or the old one died or hid: start over
      s.lockTarget = t;
      s.lockT = 0;
      s.phase = 'locking';
    }
    if (s.lockTarget) {
      s.lockT = Math.min(s.stats.lockTime, s.lockT + dt / slow);
      if (s.lockT >= s.stats.lockTime) s.phase = 'locked';
    }
  } else if (s.use === 'paint') {
    for (let i = s.painted.length - 1; i >= 0; i--) if (!targetable(s.painted[i])) s.painted.splice(i, 1);
    s.paintT -= dt / slow;
    if (s.paintT <= 0) {
      const next = s.painted.length < s.stats.targets ? candidates.find((e) => targetable(e) && !s.painted.includes(e)) : null;
      if (next) {
        s.painted.push(next);
        s.paintT += s.stats.paintInterval;
      } else s.paintT = 0; // nothing to paint: no credit builds up
    }
  } else {
    s.chargeT = Math.min(s.stats.chargeTime + (s.stats.overchargeTime ?? 0), s.chargeT + dt);
  }
}

/**
 * How far a charging secondary `s` has overcharged past its charge time: 0 (not yet charged, or just charged) to 1
 * (full, after its `overchargeTime` more). 0 always for one without an overcharge time (a kit's lance).
 */
export function overcharge(s) {
  const { chargeTime } = s.stats, extra = s.stats.overchargeTime ?? 0;
  if (extra <= 0) return 0;
  if (s.chargeT >= chargeTime + extra) return 1; // at the cap holdStep holds it to: (c + o) - c need not come back to o
  return Math.max(0, (s.chargeT - chargeTime) / extra);
}

/** A lance shot's damage at overcharge `over` (0–1): its minimum shot, growing linearly to `overcharge` times it at full. */
export function lanceDamage(st, over) {
  return st.damage * (1 + ((st.overcharge ?? 1) - 1) * over);
}

function releaseResult(s) {
  if (s.use === 'lock') return { fire: s.id, target: s.phase === 'locked' && targetable(s.lockTarget) ? s.lockTarget : null };
  if (s.use === 'paint') {
    const targets = s.painted.filter(targetable);
    return targets.length > 0 ? { fire: s.id, targets } : null;
  }
  return s.chargeT >= s.stats.chargeTime ? { fire: s.id, over: overcharge(s) } : null;
}

/**
 * One step of a secondary. `held` is the trigger; `target` is the player's current target (or null);
 * `candidates` are the enemies inside the swarm cone, nearest the aim first; `slow` (1 unless given) stretches the
 * time a lock or paint takes (see holdStep). Returns what to fire this step —
 * `{ fire: id }`, plus `target` (seeker; null flies straight), `targets` (swarm) or `over` (the lance's overcharge,
 * see overcharge) — or null.
 */
export function stepSecondary(s, { held, target, candidates, slow = 1 }, dt) {
  recharge(s, dt);
  const pressed = held && !s.wasHeld;
  s.wasHeld = held;
  if (pressed && s.charges > 0) {
    if (s.use === 'click') return { fire: s.id };
    clearHold(s);
    s.phase = HOLD_PHASE[s.use];
  }
  if (s.phase === 'idle') return null;
  if (held) {
    holdStep(s, target, candidates, slow, dt);
    return null;
  }
  const result = releaseResult(s); // a hold only ends by release or reset, so this is the release
  clearHold(s);
  return result;
}

/** The world fired the shot: use up one charge. */
export function spendCharge(s) {
  if (s.charges <= 0) return;
  s.charges--;
}

/** Drop any lock, paints or charge (death, a slot switch, a pause). The trigger must be let go before it counts again. */
export function resetSecondary(s) {
  clearHold(s);
  s.wasHeld = true;
}
