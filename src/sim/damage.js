// Shields soak damage first and recharge after a quiet period; then a fusion's flesh (see fusion.js), a layer of its
// own between the shield and the hull, which heals at its `fleshRate` after the same quiet; hull does not recharge,
// but a Starwake's, which mends (`mend`: points a second at `rate`, once `wait` seconds have gone without a hit and the
// flesh is whole; null for any other ship), on a wait of its own, since the shield's ends with it full. A
// hull `floor` (a share of the hull, 0 by default) is as low as damage ever takes it: a floored ship takes every hit and
// never dies of one. A `hitCap` (a share of the hull, 1 by default) is the most one hit takes off it; an infinite hit
// (a crash) is no hit. An Organ's sound goes past the shield (`pastShield`): that takes none of it, and is not kept from
// recharging. A Devilfish's light
// `clung` to it (seconds left) keeps its shield, and its flesh, from beginning to come back, whatever else mends them. A boss's hull hardens and seals: its `staying` (null for any other ship but those of parthold.js, see staying.js).
import { harden, markBelow } from './staying.js';

const NO_MATCHUP = Object.freeze({ shield: 1, flesh: 1, hull: 1 });

export function createDamageable({ hull, shield = 0, flesh = 0, regenDelay = 3, regenRate = 25, fleshRate = 0, floor = 0, hitCap = 1, mend = null }) {
  return { hull, hullMax: hull, shield, shieldMax: shield, flesh, fleshMax: flesh, regenDelay, regenRate, fleshRate, regenTimer: 0, clung: 0, fleshWait: 0, floor, hitCap, staying: null, dead: false, mend, mendWait: 0 };
}

/**
 * `amount` off `d`'s hull, never past its floor nor a boss's next phase mark (see staying.js markBelow); returns what
 * came off. At none left (only with no floor), `d` is dead.
 */
export function loseHull(d, amount) {
  const low = Math.max(d.floor, d.staying ? markBelow(d.staying, d.hull) : 0) * d.hullMax;
  const room = Math.max(0, d.hull - low), lost = Math.min(room, amount);
  d.hull = lost === room && room > 0 ? low : d.hull - lost; // at the mark exactly
  if (d.hull <= 0) d.dead = true;
  return lost;
}

/** Of `amount` raw damage, what layer `left` (its points) soaks at `m`, and the raw remainder once it is gone. */
function soakLayer(left, amount, m) {
  const scaled = amount * m;
  const taken = Math.min(left, scaled);
  return { taken, rest: scaled > taken ? amount - taken / m : 0 }; // none when the layer soaked it whole
}

/**
 * Deal `amount` of raw damage to `d`: the shield takes it at `mult.shield`, then its flesh at `mult.flesh` (1 unless
 * given), and what is left once both are gone (the raw remainder, not a layer-scaled amount) reaches the hull at
 * `mult.hull` (see matchups.js), up to `d`'s hit cap, a boss's hardened first (see staying.js). `armour`: the share of
 * it the hull then takes, for a boss whose guards armour its hull alone (see stages.js): counted after the hardening,
 * so shooting straight at the armour wears the hull's hardness up as fast as it would bare. `pastShield`: none of it meets the shield, whose
 * wait to recharge it leaves as it is; the flesh then waits by itself (`fleshWait`). `catches`: handed what would come off
 * the hull, how much of it does (the plates bolted over yours: see boltarmour.js). `soft`: what hardens its hull neither holds this back nor heats by it.
 */
export function applyDamage(d, amount, mult = NO_MATCHUP, armour = 1, pastShield = false, catches = null, soft = false) {
  if (d.dead || amount <= 0) return { shieldDamage: 0, fleshDamage: 0, hullDamage: 0, destroyed: false, shieldBroken: false };
  const hadShield = d.shield > 0;
  const shield = soakLayer(pastShield ? 0 : d.shield, amount, mult.shield);
  d.shield -= shield.taken;
  const flesh = soakLayer(d.flesh, shield.rest, mult.flesh ?? 1);
  d.flesh -= flesh.taken;
  const shieldDamage = shield.taken, rest = flesh.rest;
  const hit = (d.staying && !soft && rest > 0 ? harden(d.staying, rest) : rest) * mult.hull * armour;
  const blow = hit === Infinity ? hit : Math.min(hit, d.hitCap * d.hullMax);
  const hullDamage = loseHull(d, catches && blow > 0 ? catches(blow) : blow);
  const wait = pastShield ? 'fleshWait' : 'regenTimer';
  d[wait] = Math.max(d[wait], d.regenDelay); // a hit restarts the wait, but never cuts short a longer hold (an EMP)
  if (d.mend) d.mendWait = d.mend.wait;
  return { shieldDamage, fleshDamage: flesh.taken, hullDamage, destroyed: d.dead, shieldBroken: hadShield && d.shield <= 0 };
}

/** A Devilfish's light on `d` for `seconds` from now: it starts afresh, and never adds up. */
export const clingTo = (d, seconds) => { d.clung = Math.max(d.clung, seconds); };

/** The shield recharges and the flesh heals, each at its rate, once `d` has gone its regen delay unhit and no light clings to it; and a hull that mends does (see the top). */
export function stepDamageable(d, dt) {
  if (d.mend) mendHull(d, dt);
  const clung = d.clung > 0;
  if (clung) d.clung = Math.max(0, d.clung - dt);
  if (d.dead || (d.shield >= d.shieldMax && d.flesh >= d.fleshMax)) return;
  if (d.fleshWait > 0) d.fleshWait -= dt;
  if (d.regenTimer > 0) {
    d.regenTimer -= dt;
    return;
  }
  if (clung) return;
  d.shield = Math.min(d.shieldMax, d.shield + d.regenRate * dt);
  if (d.fleshWait <= 0) d.flesh = Math.min(d.fleshMax, d.flesh + d.fleshRate * dt);
}

/** Hull `d`'s own mending for `dt`. */
function mendHull(d, dt) {
  if (d.mendWait > 0) d.mendWait -= dt;
  else if (!d.dead && d.flesh >= d.fleshMax) d.hull = Math.min(d.hullMax, d.hull + d.mend.rate * dt);
}
