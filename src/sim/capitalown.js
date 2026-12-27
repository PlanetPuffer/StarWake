// What the upgrades only one navy's capital can have do in a sector (docs/superpowers/specs/2026-12-23-capital-tab-design.md,
// "Upgrades of its own"; what each side is sold: capitalstate.js OWN_UPGRADES). Shelter: your shield comes back faster near
// the ship. Pull-back: once a sector, a hit that would destroy you leaves you in its bay instead. They belong to none of its
// four parts, so nothing broken puts them to sleep. The world asks here as you are hit and each step; it draws from no stream.
import { Vector3 } from 'three';
import { hullGap, hullPoint, nearHull } from './boss.js';
import { bayOpen, depthOf, docksOf, holdsAboard, takesIn } from './landing.js';

/** Shelter reaches this far off the ship's hull. A battle's two capitals start 1,800 apart (battle.js). */
export const SHELTER_REACH = 500;
/** There the wait after a hit and the recharge both run this many times as fast. */
export const SHELTER_RATE = 2;

/** Pull-back leaves you this share of your hull… */
export const PULL_HULL = 0.15;
/** …nothing hurting you until you are in the bay, the step after the hit… */
const PULL_GUARD = 0.5;
/** …which you come to from this far out of its mouth. */
const PULL_OUT = 20;

const _mouth = new Vector3(), _at = new Vector3();

/** The way out of bay `bay` of `cap`, `out` past its mouth, into `at`. */
const offMouth = (cap, bay, out, at) => hullPoint(cap, _at.fromArray(bay.open).multiplyScalar(depthOf(bay) + out).add(_mouth.fromArray(bay.center)), at);

/** The bay of `capitals` nearest `p` that takes in a ship of `side`'s now, as `{ cap, bay }`, or null. */
export function nearestBay(capitals, side, p) {
  let best = null, least = Infinity;
  const at = new Vector3();
  for (const cap of capitals) {
    if (!takesIn(cap, side)) continue;
    docksOf(cap.plan).forEach((bay, i) => {
      if (!bayOpen(cap, i)) return;
      const d = offMouth(cap, bay, 0, at).distanceToSquared(p);
      if (d < least) [best, least] = [{ cap, bay }, d];
    });
  }
  return best;
}

/**
 * What your capital has of `own` (`{ shelter, pullback }`: capitalstate.js capitalPerks) in `sim`. `world`: `{ emit,
 * leap(ship, to), board(cap, bay, speed) }`, your ship jumped to a point at once and taken into a bay there.
 */
export function createOwn(sim, own, { emit, leap, board }) {
  let due = null, near = false, told = false;
  const sheltering = () => {
    const cap = sim.home?.cap, p = sim.player.flight.position;
    return Boolean(cap) && sim.player.alive && takesIn(cap, sim.ship.side) && nearHull(cap, p, SHELTER_REACH) && hullGap(cap, p) <= SHELTER_REACH;
  };
  return {
    /** How many times as fast your shield recharges where you are. */
    recharge: () => (near ? SHELTER_RATE : 1),
    /**
     * What came of a hit on you, `r` (damage.js applyDamage's): if it destroyed you and the ship can have you back, that it did
     * not, and that you are `pulled`; the hull it leaves you is yours from now, the bay from the next step (see step).
     */
    spare(r) {
      const { player } = sim;
      if (!r.destroyed || !own.pullback || player.perkUses.pullback) return r;
      due = nearestBay(sim.capitals, sim.ship.side, player.flight.position);
      if (!due) return r;
      player.perkUses.pullback = true;
      player.dmg.dead = false;
      player.dmg.hull = PULL_HULL * player.dmg.hullMax;
      player.guard = Math.max(player.guard, PULL_GUARD);
      emit({ type: 'pulledBack', capital: due.cap.id, pos: player.flight.position.clone() });
      return { ...r, destroyed: false, pulled: true };
    },
    /** First in each step: into the bay with you, if you are pulled back; and whether the ship shelters you. */
    step(dt) {
      if (due) {
        const { cap, bay } = due, { flight } = sim.player;
        due = null;
        if (holdsAboard(cap, sim.ship.side)) { // it may have fallen since the hit: then you are where you were, and alive
          leap(sim.player, offMouth(cap, bay, PULL_OUT, new Vector3()));
          flight.velocity.copy(cap.flight.velocity);
          board(cap, bay, 0);
        }
      }
      const d = sim.player.dmg;
      near = Boolean(own.shelter) && d.shield < d.shieldMax && sheltering();
      if (!near) return;
      if (d.regenTimer > 0) d.regenTimer -= (SHELTER_RATE - 1) * dt; // what is left of the wait passes by itself (damage.js)
      else if (!told && !sim.player.landing) {
        told = true;
        emit({ type: 'sheltered', capital: sim.home.cap.id });
      }
    },
  };
}
