// The capital ship you improved and left, against you (docs/superpowers/specs/2026-12-23-capital-tab-design.md, "What if you switch
// sides?"): what it puts out round itself and its small craft are capitalguard.js's and capitalcrew.js's, as your own's are; here is the
// rest, each upgrade in the sense it had for you, for its fighters, its pilots and its crews. The world asks here as one of
// them leaves a bay, turns for home, lands or is shot down, and each step. `told` says each thing it uses once, a few
// seconds apart. It draws from no stream.
import { onPlates, raiderSet } from './boltarmour.js';
import { hullGap, nearHull } from './boss.js';
import { FOUNDRY_EVERY, FOUNDRY_MOST, PULL_HULL, SHELTER_RATE, SHELTER_REACH } from './capitalown.js';
import { BAY, REPAIR_TIME, RETREAT_AT, works } from './capitalraid.js';
import { HOME_TIME } from './enemysquad.js';
import { firedAt } from './capitalflares.js';
import { segmentSphereHit } from './collision.js';
import { arriving } from './hyperspace.js';
import { HURRIED_REPAIR } from './yourcapital.js';

/** With repair and rearm at half their price, its fighters turn for home at this share of their hull, in place of RETREAT_AT. */
export const SPARES_RETREAT = 0.55;
/** Its ward has another ship for so many of its named pilots shot down. */
export const WARD_SHIPS = 2;
/** The order more that its bays may take: in a battle a pair of bombers, as yours sends out; in a raid two fighters more at its last alarm. */
export const MORE_BOMBERS = Object.freeze({
  job: 'bombing', last: false,
  ships: Object.freeze([{ role: 'gunboat', kind: 'break', flank: -1 }, { role: 'frigate', kind: 'bomb', flank: 1 }].map((s) => Object.freeze({ ...s, job: 'bombing', lead: false, elite: false }))),
});
export const MORE_RAIDERS = Object.freeze({ role: 'strafer', count: 2, elite: false });
/** A wreck its tug brings home mends this share of the hull of its worst hurt gun or bay still standing. */
export const TUG_MENDS = 0.25;
/** The comms name what it uses this far apart (s), so that it is a line now and then. */
export const TOLD_EVERY = 5;

/** Whether anything at all was bought for a ship with `improved` (capitalstate.js meetShip). */
export const bought = (improved) => Boolean(improved) && (improved.own.length > 0 || Object.values(improved.levels).some((n) => n > 0));

/**
 * What `cap`, an old ship of yours with the numbers `has` (capitalstate.js capitalPerks), does with what you bought. `world`: `{ sim, emit,
 * takeIn(ship) }`: a ship of its fleet's or its squadron's put at the mouth of its nearest bay on its way in (false: none stands).
 */
export function createOldShip(cap, has, { sim, emit, takeIn }) {
  const { own } = has, said = new Set(), toSay = [];
  let quiet = 0, warded = 0, pulled = false, made = 0, ready = 0;
  /** `what` it uses is to be told, once a sector. */
  function told(what, more) {
    if (said.has(what)) return;
    said.add(what);
    toSay.push({ type: 'oldShipUses', capital: cap.id, what, ...more });
  }
  /** What it has out that is no hull (its decoys, drones and tug) and lies within `pad` of the way from `from` to `to` is hit by `shot`: whether any was. */
  function meets(from, to, pad, shot) {
    let met = false;
    for (const list of [cap.guards, cap.crew]) for (const g of list) {
      if (!g.alive || !g.hit || segmentSphereHit(from, to, g.flight.position, g.radius + pad) === null) continue;
      g.hit(shot);
      met = true;
    }
    return met;
  }
  const standing = () => cap.alive && !cap.core && !cap.crippled && !arriving(cap);
  /** Whether `e` is one of its pilots of note: named, an elite, or the leader of a group. */
  const ofNote = (e) => Boolean(e.pilot) || e.elite === true || e.berth?.lead === true;
  const flies = (e) => e.carrier === cap.id || Boolean(e.pilot);
  /** What its crews have on `e`: the plates left on it, and whether a shield cell is in its rack. */
  const fits = (e) => (e.fits ??= { plates: [], cell: false });
  /** What of a blow on the hull of `e` its plates let through. */
  const catches = (e, at, from) => (amount) => {
    const { through, off } = onPlates(e, null, amount, at, from);
    if (off >= 0) emit({ type: 'raiderPlateOff', id: e.id, plate: off, pos: (at ?? e.flight.position).clone() });
    return through;
  };
  return {
    told,
    meets,
    /** One of its fighters turns for a bay at this share of its hull. */
    retreatAt: has.service < 1 ? SPARES_RETREAT : RETREAT_AT,
    /** How long one is mended aboard, and one of its named pilots. */
    repair: has.quick ? HURRIED_REPAIR : REPAIR_TIME,
    homeTime: has.quick ? (HOME_TIME * HURRIED_REPAIR) / REPAIR_TIME : HOME_TIME,
    /** `e` is out of its bay, `spec` as it was sent: at full speed off the rails, the Foundry's shield cell in its rack. */
    launched(e, spec, out) {
      if (has.rails) {
        e.flight.velocity.addScaledVector(out, Math.max(0, e.params.boostSpeed - e.flight.velocity.dot(out)));
        told('rails');
      }
      if (spec?.item) fits(e).cell = true;
      if (has.quick && spec?.mended) told('quick');
    },
    /** …and once it is known for what it is (an elite, a leader): its crews have clamped plates on it. */
    dressed(e) {
      if (!own.armour || !ofNote(e)) return;
      fits(e).plates = raiderSet();
      told('armour');
    },
    /** What stands before the hull of `e` as a blow lands `at` a point of it or comes `from` a way (damage.js `catches`), or null. */
    plated: (e, at, from, burns) => (!burns && (at || from) && e.fits.plates.some((l) => l > 0) ? catches(e, at, from) : null),
    /** Its fighter `e` is aboard to be mended: whether the Foundry has an item for it, a shield cell it uses once its shield is down. */
    landed(e) {
      if (!own.foundry || !(e.dmg.shieldMax > 0) || made === FOUNDRY_MOST || sim.time < ready) return false;
      made++;
      ready = sim.time + FOUNDRY_EVERY;
      return true;
    },
    /** What came of a hit on `e`, `r` (damage.js applyDamage's): the first of its pilots of note to be shot down is in its bay instead. */
    spare(e, r) {
      if (!r.destroyed || !own.pullback || pulled || !standing() || !flies(e) || !ofNote(e) || arriving(e)) return r;
      if (!takeIn(e)) return r;
      pulled = true;
      e.dmg.dead = false;
      e.dmg.hull = PULL_HULL * e.dmg.hullMax;
      told('pullback', { callsign: e.pilot?.callsign ?? null });
      return { ...r, destroyed: false };
    },
    /** Whether named pilot `p`, shot down, has got out and will be in another of its ships: the first WARD_SHIPS of them, once each, while it stands. */
    wards(p) {
      if (!has.ward || p.warded || warded === WARD_SHIPS || !standing() || !cap.parts.some((b) => b.role === BAY && works(b))) return false;
      warded++;
      told('ward', { callsign: p.callsign });
      return true;
    },
    /** Its tug is home with a wreck: its crews patch the worst hurt gun or bay with it. */
    salvaged() {
      let worst = null;
      for (const p of cap.parts) if (p.alive && !p.mending && p.dmg.hull < p.dmg.hullMax && (!worst || p.dmg.hull / p.dmg.hullMax < worst.dmg.hull / worst.dmg.hullMax)) worst = p;
      if (!worst) return;
      worst.dmg.hull = Math.min(worst.dmg.hullMax, worst.dmg.hull + TUG_MENDS * worst.dmg.hullMax);
      told('tug');
    },
    step(dt) {
      if (has.guards.plates && cap.guards.some((g) => g.kind === 'plate' && g.solid)) told('plates');
      if (own.shelter && standing()) for (const e of sim.enemies) {
        const d = e.dmg;
        if (!e.alive || e.mount || d.shield >= d.shieldMax || !flies(e) || arriving(e) || !nearHull(cap, e.flight.position, SHELTER_REACH) || hullGap(cap, e.flight.position) > SHELTER_REACH) continue;
        if (d.regenTimer > 0) d.regenTimer -= (SHELTER_RATE - 1) * dt;
        else d.shield = Math.min(d.shieldMax, d.shield + (SHELTER_RATE - 1) * d.regenRate * dt);
        told('shelter');
      }
      if (made > 0) for (const e of sim.enemies) if (e.fits?.cell && e.alive && e.dmg.shield <= 0) {
        e.fits.cell = false;
        e.dmg.shield = e.dmg.shieldMax;
        told('foundry');
      }
      sim.ordnance.forEachActive((o) => {
        if (o.kind === 'missile' && firedAt(cap, sim, o) && meets(o.prev, o.pos, 0, o)) {
          emit({ type: 'ordnanceHit', targetId: null, pos: o.pos.clone() });
          sim.ordnance.kill(o);
        }
      });
      if (!cap.alive || cap.core || (cap.crippled && !cap.battle)) toSay.length = 0; // it is past using anything
      quiet -= dt;
      if (toSay.length === 0 || quiet > 0 || sim.opening) return;
      quiet = TOLD_EVERY;
      emit(toSay.shift());
    },
  };
}
