// What the upgrades only one side's capital can have do in a sector (docs/superpowers/specs/2026-12-23-capital-tab-design.md,
// "Upgrades of its own"; what each side is sold: capitalstate.js OWN_UPGRADES). The Compact's: Shelter, your shield comes back
// faster near the ship; Pull-back, once a sector, a hit that would destroy you leaves you in its bay instead. The Hegemony's:
// Foundry, a free item as you land; Bolt-on armour, plates on your ship as you leave its bay (boltarmour.js). The Bloom's: Veil, near it enemy missiles lose you and your brood; Old codes, once a
// sector a false order holds the enemy's next group back. They belong to no part of a ship, so nothing broken puts them to
// sleep. The world asks here as you are hit, as you land, as a group is due and each step; only Foundry draws, from a stream of its own.
import { Vector3 } from 'three';
import { createRng } from '../core/rng.js';
import { CONSUMABLE_IDS } from './arsenal.js';
import { onPlates, placeOf, wholeSet } from './boltarmour.js';
import { hullGap, hullPoint, nearHull } from './boss.js';
import { carryRefusal } from './consumables.js';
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

/** Foundry has the next item ready this long after the last (s): a second landing sooner gets none. */
export const FOUNDRY_EVERY = 90;
/** …and it makes no more than this many in a sector: waiting beside it pays for nothing after that. */
export const FOUNDRY_MOST = 3;

/** Veil reaches this far off the ark's hull, as Shelter does off the Meridian's. */
export const VEIL_REACH = 500;

/** Old codes hold the enemy's next group back this long (s): two groups of a wave come 1 to 2 apart (world.js GROUP_GAP). */
export const CODES_LATE = 20;
/** They go out with your hull under this share… */
export const CODES_HULL = 0.5;
/** …or halfway through the last wave of the sector with this many groups or more. */
export const CODES_WAVE = 3;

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

/** What Foundry makes for a ship carrying `carry` under `caps` (`{ kinds, each }`): of the kinds carried with room, the one with the fewest left; with none, and a kind slot free, any other, drawn from `rng`; else null. */
export function foundryItem(carry, caps, rng) {
  const short = carry.filter((c) => c.count < caps.each);
  if (short.length > 0) return short.reduce((a, b) => (b.count < a.count ? b : a)).id;
  const fits = CONSUMABLE_IDS.filter((id) => carryRefusal(carry, id, caps) === null);
  return fits.length > 0 ? rng.pick(fits) : null;
}

/** `player` with the plates `left` on (boltarmour.js), drawn with them; `left` null: none, nor a clamp for one. */
export function wear(player, left) {
  player.plates = left;
  player.plan = { ...player.plan, plated: left !== null };
}

/**
 * What your capital has of `own` (whether each of OWN_UPGRADES: capitalstate.js capitalPerks) in `sim`, `seed`ed. `world`: `{ emit,
 * leap(ship, to), board(cap, bay, speed), deliver(id, from) }`: your ship jumped to a point at once, taken into a bay there,
 * and handed a consumable.
 */
export function createOwn(sim, own, seed, { emit, leap, board, deliver }) {
  const foundryRng = createRng(seed).fork('foundry');
  let due = null, near = false, told = false, made = 0, ready = 0, veiled = false, sent = false;
  /** Your capital while it stands here for you, else undefined. */
  const standing = () => (sim.home && takesIn(sim.home.cap, sim.ship.side) ? sim.home.cap : undefined);
  /** Whether `ship` is within `reach` of `cap`'s hull. */
  const within = (cap, ship, reach) => nearHull(cap, ship.flight.position, reach) && hullGap(cap, ship.flight.position) <= reach;
  const sheltering = () => {
    const cap = standing();
    return cap !== undefined && sim.player.alive && within(cap, sim.player, SHELTER_REACH);
  };
  /** Whether `ship` is you, or one of your wing, where no enemy missile can lock on it. */
  const veils = (ship) => own.veil && (ship === sim.player || sim.wing.includes(ship)) && standing() !== undefined && within(sim.home.cap, ship, VEIL_REACH);
  /** Missile `o` loses you, or one of your wing, near the ark, and flies on straight. */
  const lose = (o) => {
    const t = o.target;
    if (o.kind !== 'missile' || o.owner !== 'enemy' || !t || !veils(t)) return;
    o.target = null;
    o.targetId = -1;
    emit({ type: 'veiled', capital: sim.home.cap.id, pos: o.pos.clone(), first: t === sim.player && !veiled });
    veiled ||= t === sim.player; // a creature's, you far off, is not yours to be told of
  };
  let struck = { at: null, from: null, plate: false }; // where the blow landing now meets you, or whence, and whether a plate took any of it
  /** What of a blow of `amount` on your hull its plates let through; one shot off falls away. */
  const catches = (amount) => {
    const { player } = sim, { through, off } = onPlates(player, sim.ship.id, amount, struck.at, struck.from);
    struck.plate = true;
    if (off >= 0) {
      const [x, z] = placeOf(sim.ship.id, player.radius, off), at = new Vector3(x, 0, z);
      emit({ type: 'plateOff', id: player.id, plate: off, at, pos: at.clone().applyQuaternion(player.flight.quaternion).add(player.flight.position), left: player.plates.filter((l) => l > 0).length });
    }
    return through;
  };
  return {
    /** You are on the deck, or change ship there: its crews clamp a whole set of plates on the ship you fly. Whether they had any to put on. */
    bolt() {
      const { player } = sim;
      if (!own.armour || player.plates?.every((l) => l === 1)) return false;
      wear(player, wholeSet(sim.ship.id));
      return true;
    },
    /** What stands before your hull as a blow lands `at` a point of you or comes `from` a way (damage.js `catches`), or null: no plate is left, or it is no blow (what burns or drains). */
    plated(at, from) {
      struck = { at, from, plate: false };
      return (at || from) && sim.player.plates?.some((l) => l > 0) ? catches : null;
    },
    /** Whether a plate took any of the last blow. */
    get onPlate() { return struck.plate; },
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
      return { ...r, destroyed: false, pulled: true };
    },
    /** You are on the deck: the item Foundry has for you, or why it has none. */
    landed() {
      if (!own.foundry) return;
      const wait = ready - sim.time;
      if (made === FOUNDRY_MOST || wait > 0) {
        emit({ type: 'foundryIdle', why: made === FOUNDRY_MOST ? 'spent' : 'wait', wait: Math.ceil(wait) });
        return;
      }
      const id = foundryItem(sim.player.consumables, sim.ship.carry, foundryRng);
      if (id === null) {
        emit({ type: 'foundryIdle', why: 'full' });
        return;
      }
      made++;
      ready = sim.time + FOUNDRY_EVERY;
      deliver(id, 'foundry');
    },
    /** Each step, once the enemy has fired and before its missiles turn: those near the ark have nobody to turn for. */
    veil() {
      if (own.veil && standing()) sim.ordnance.forEachActive(lose);
    },
    veils,
    /**
     * A group is due, one of the `left` still to come of its wave's `size`, the waves `later` after it: how much longer it
     * takes (s), a false order sent, or 0. Never a wave's first group, with nobody out yet, nor the sector's last.
     */
    falseOrder(left, size, later) {
      if (!own.oldcodes || sent || left === size || (left === 1 && !later.some((w) => w.length > 0)) || !standing()) return 0;
      const { dmg } = sim.player, half = size >= CODES_WAVE && left <= Math.ceil(size / 2) && !later.some((w) => w.length >= CODES_WAVE);
      if (!half && dmg.hull >= CODES_HULL * dmg.hullMax) return 0;
      sent = true;
      emit({ type: 'falseOrder', capital: sim.home.cap.id, seconds: CODES_LATE });
      return CODES_LATE;
    },
    /** First in each step: into the bay with you, if you are pulled back; and whether the ship shelters you. */
    step(dt) {
      if (due) {
        const { cap, bay } = due;
        due = null;
        if (holdsAboard(cap, sim.ship.side)) { // it may have fallen since the hit: then you are where you were, and alive
          emit({ type: 'pulledBack', capital: cap.id }); // now, not at the hit: you may have been through the warp gate in that step
          leap(sim.player, offMouth(cap, bay, PULL_OUT, new Vector3()));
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
