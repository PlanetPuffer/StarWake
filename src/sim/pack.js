// The Shepherd's pack (docs/superpowers/specs/2026-12-07-side-ships-design.md §2): a fixed pool of small drones that
// fly at what you fire on and otherwise circle you. Its perks (progress.js, the ship record's `pack`) teach it the
// wing's rules, one on another, until it fights much as a squad wingman does (see choose). `sim.pack` is its state,
// which the view and the HUD read; createPack flies it for the world, which tells it when to step and what went off
// near it. It flies only on a ship with a `pack` record (see progress.js shipStats). The last of its pool is the
// Wingman drone module's, which joins the pack while the module runs, at the module's own numbers, and cannot be
// destroyed. The drones are no wingmen: they are not in sim.wing, so nothing that counts your wing (calls for help,
// trust, calling home, a duel's ships) counts them, and no enemy targets them.
import { Vector3 } from 'three';
import { LOW_CLEARANCE, PILOT_BREAK, leadTarget } from './ai.js';
import { segmentSphereHit } from './collision.js';
import { yoursToAnswer } from './parley.js';
import { hostile } from './sides.js';
import { facing, hurtable, sealed } from './targeting.js';
import { TEMPER, fair, guardOf, hunt, shooterOf } from './wing.js';

/**
 * A drone's numbers: the `bolts` that down one (any blast does); its `speed`, times your ship's top speed (or your own
 * speed, when you go faster still); how hard it can turn that speed about (`accel`); its guns' `reach`, shots a second
 * (`rate`) and `damage` a shot (the Hangar track's multiplier on it; 1.1 against the design's 5.5,
 * set from the sim: a drone leads its target with no hand's error, so at 5.5 the pack did most of the damage, see the
 * design's "Built"); the `leash`, how far from you its target may be;
 * the `ring` it circles you in, and how far off a target's hull it circles that (`stand`); its `radius` to an enemy
 * bolt; how near an enemy missile's hit takes it (`splash`); and `far`, past which it is brought back to your hull
 * (you warped, blinked or were flung). What its perks teach it: how far from you it hunts and guards (`roam`), how often
 * it picks again (`repick`, seconds; with Pack tactics each drone has its own of both), and how near you an enemy must be
 * for Picket (`picket`).
 */
export const DRONE = { // not frozen: tests/tools/sideships.mjs tries other numbers
  bolts: 2, speed: 1.4, accel: 260, reach: 300, rate: 3, damage: 1.1, leash: 700, ring: Object.freeze([25, 35]), stand: 22,
  radius: 0.8, splash: 12, far: 1500, roam: 600, repick: 1, picket: 300,
};
/** The pack's pool: the six drones and the module's. */
export const PACK_POOL = 7;
const MODULE_DRONE = PACK_POOL - 1;
/** A drone bolt's `source` (see projectiles.js): no ship's id, so the world can tell it from your own gun's. */
export const PACK_SOURCE = -2;
const PULL = 2.5;   // how fast a drone closes on its place (1/s)
const SPIN = 0.7;   // the rings turn at this rate (radians a second)
const NONE = Object.freeze([]); // no crew: the pack picks as one
const SKIN = 6;     // a drone's ring round you keeps this far clear of your hull

/**
 * What picks a fight as a wingman does (see wing.js), at `position` going `velocity`: a drone with Pack tactics, else the
 * pack as one. `mind.think` is the seconds until it picks again.
 */
const thinker = (position, velocity) => ({
  flight: { position, velocity }, temper: { roam: DRONE.roam, repick: DRONE.repick }, flying: { habit: null }, mind: { doing: 'hunt', foe: null, think: 0 }, attacker: -1, leaves: null,
});

/**
 * A drone: `target` is the ship it flies at and fires on (null: it circles you), `mark` what it fires on in passing
 * (Picket's), picked again in `look` seconds; `broken` the seconds it still keeps out of the fight, hit (Pack tactics).
 */
function newDrone(index) {
  const pos = new Vector3(), vel = new Vector3();
  return { index, alive: false, pos, prev: new Vector3(), vel, hits: 0, cool: 0, target: null, mark: null, look: 0, broken: 0, ...thinker(pos, vel) };
}

/** `sim.pack` with no pack flying: its drones, and the seconds until the bay's next rebuilt one (0: none lost). */
export const createPackState = () => ({ drones: Array.from({ length: PACK_POOL }, (_, i) => newDrone(i)), rebuild: 0 });

const _slot = new Vector3();
const _want = new Vector3();
const _rel = new Vector3();
const _dir = new Vector3();
const _lead = new Vector3();
const _muzzle = new Vector3();
const _bolt = new Vector3();
const _mid = new Vector3();

/**
 * The pack of `sim`'s player, its drones' tempers drawn from `rng`. `hidden(point)` is whether nothing is seen there (a
 * storm), `params()` the ship's flight numbers as it flies, `floor(x, z)` the ground under a point on a surface (null in
 * space), `bolt` its shots' `{ speed, life, radius }`, `emit` takes its events.
 */
export function createPack(sim, { rng, hidden, params, floor, bolt, emit }) {
  const state = sim.pack, p = sim.player;
  const drones = state.drones;
  // The middle and reach of the drones out, so a bolt nowhere near any of them is passed over at once.
  const bound = new Vector3();
  let spread = -1, clock = 0, stocked = false;
  let ordered = null, last = null;         // the ship your fire names now, and the last it named, until it dies or gets away
  const shot = { by: -1, at: -Infinity };  // who last shot a drone, and when, as the world's `hurtYou`
  const whole = thinker(bound, p.flight.velocity);

  /** Whether the pack may hurt `ship`: never one that is yours to answer (parley.js), and nothing while you are one on one. */
  const mayHit = (ship) => !sim.parley.single && !yoursToAnswer(sim, ship);
  /** Whether the pack may pick `e` with no word from you: what your fire could hurt now, and not yours to answer. */
  const open = (e) => e.alive && !e.friendly && hurtable(sim, e) && !sealed(sim, e) && !hidden(e.flight.position) && mayHit(e);
  const leashed = (e) => e.flight.position.distanceTo(p.flight.position) <= DRONE.leash;
  const leaves = (e) => !open(e) || !leashed(e);
  whole.leaves = leaves;
  for (const d of drones) {
    d.leaves = leaves;
    d.temper.roam = rng.range(...TEMPER.roam);
    d.temper.repick = rng.range(...TEMPER.repick);
  }

  /** Who fired `h` (see wing.js shooterOf): a bounty's ace or a courier too, as a wingman answers one that shot them. */
  function shooter(w, h) {
    w.attacker = h.by;
    const e = shooterOf(w, sim, h);
    w.attacker = -1;
    return e;
  }

  /**
   * Whom `w` (a drone with Pack tactics, else the pack as one) goes for, by the perks in `stats`; null to circle you.
   * - Without Wingman's mind, your fire is an order. With none: whoever shot you (Guard), then the last ship you fired at
   *   (Finish the job), then the nearest enemy, your target counted nearer (Hunt). With Pack tactics whom it would go
   *   for is only counted nearer, and each drone on an enemy counts it farther for the rest; but all go for one no
   *   wingman takes (a ground target).
   * - With it, whoever last shot you or a drone, then the nearest enemy, the ship you fire at (or with Finish the job the
   *   last one) counted nearer; Guard makes it a guardian's mind (who shot you first, or closes on you) and Hunt a
   *   hunter's (your target nearer still), as those mates have. With nothing else about, your fire is an order again, as
   *   it always is on what no wingman takes.
   */
  function choose(w, stats) {
    const kept = stats.finish && last && open(last) ? last : null;
    if (stats.mind) {
      if (ordered && !fair(ordered)) return ordered;
      w.flying.habit = stats.hunt ? 'hunter' : null;
      const [first, second] = shot.at > sim.hurtYou.at ? [shot, sim.hurtYou] : [sim.hurtYou, shot];
      return (stats.guard ? shooter(w, sim.hurtYou) ?? guardOf(w, sim) : null) ?? shooter(w, first) ?? shooter(w, second)
        ?? hunt(w, sim, NONE, ordered ?? kept ?? p.target) ?? ordered;
    }
    const named = ordered ?? (stats.guard ? shooter(w, sim.hurtYou) : null) ?? kept;
    if (!named) return stats.hunt ? hunt(w, sim, stats.tactics ? drones : NONE, p.target) : null;
    return stats.tactics && fair(named) ? hunt(w, sim, drones, named) ?? named : named;
  }

  /** `w` picks again as its time comes, and at once when `now` or its last pick is gone. */
  function think(w, stats, now, dt) {
    const m = w.mind;
    m.think -= dt;
    if (m.think > 0 && !now && !(m.foe && m.foe !== ordered && leaves(m.foe))) return m.foe;
    m.think = w.temper.repick;
    m.foe = choose(w, stats);
    return m.foe;
  }

  /** Nobody has a pick, nor a job to finish, and each picks afresh when it may. */
  function forget() {
    ordered = last = whole.mind.foe = null;
    whole.mind.think = 0;
    for (const d of drones) {
      d.target = d.mark = d.mind.foe = null;
      d.mind.think = 0;
    }
  }

  /** What drone `d` fires on in passing (Picket), picked again as its time comes: the nearest it within DRONE.picket of you. */
  function watch(d, reach, dt) {
    d.look -= dt;
    if (d.look > 0 && !(d.mark && !open(d.mark))) return;
    d.look = DRONE.repick;
    d.mark = null;
    let near = reach;
    for (const e of sim.enemies) {
      if (!open(e) || !facing(e, d.pos) || e.flight.position.distanceTo(p.flight.position) > DRONE.picket) continue;
      const off = e.flight.position.distanceTo(d.pos);
      if (off <= near) [d.mark, near] = [e, off];
    }
  }

  /** Drone `d` out of your hull, one side or the other by its place. */
  function launch(d) {
    d.alive = true;
    d.hits = d.broken = d.look = d.mind.think = 0;
    d.target = d.mark = d.mind.foe = null;
    d.cool = (d.index / PACK_POOL) / DRONE.rate; // out of step with one another
    d.pos.set(d.index % 2 ? 0.35 : -0.35, 0.3, 0.75).multiplyScalar(p.radius).applyQuaternion(p.flight.quaternion).add(p.flight.position); // the bay mouths, aft
    d.prev.copy(d.pos);
    d.vel.copy(p.flight.velocity);
  }

  function clear() {
    for (const d of drones) d.alive = false;
    state.rebuild = 0;
    spread = -1;
    stocked = false;
    forget();
  }

  /** Drone `d`'s place: on the ring round `target`, or round you with none. */
  function place(d, target, count) {
    const a = (d.index / count) * Math.PI * 2 + clock * SPIN * (d.index % 2 ? 1 : 0.8);
    const lift = Math.sin(a * 2 + d.index) * 0.25;
    if (target) {
      const r = target.radius + DRONE.stand;
      return _slot.set(Math.cos(a) * r, lift * r, Math.sin(a) * r).add(target.flight.position);
    }
    const [near, far] = DRONE.ring, r = Math.max(p.radius + SKIN, near + ((far - near) * (d.index % 3)) / 2);
    return _slot.set(Math.cos(a) * r, lift * r * 0.4, Math.sin(a) * r).applyQuaternion(p.flight.quaternion).add(p.flight.position);
  }

  /** Fly `d` toward its place beside `anchor` (the target's flight, or yours). */
  function fly(d, slot, anchor, top, dt) {
    d.prev.copy(d.pos);
    _want.copy(slot).sub(d.pos).multiplyScalar(PULL).add(anchor.velocity);
    _want.clampLength(0, top);
    d.vel.add(_want.sub(d.vel).clampLength(0, DRONE.accel * dt));
    d.pos.addScaledVector(d.vel, dt);
    if (floor) d.pos.y = Math.max(d.pos.y, floor(d.pos.x, d.pos.z) + LOW_CLEARANCE);
  }

  const inReach = (d, t, reach) => t !== null && d.pos.distanceTo(t.flight.position) <= reach;

  /** `d` fires at its target when it is in `reach`, whatever way it faces (else at its mark): a led bolt, yours. */
  function shoot(d, rate, damage, reach, dt) {
    d.cool = Math.max(0, d.cool - dt);
    if (d.cool > 0) return;
    const t = inReach(d, d.target, reach) ? d.target : d.mark;
    if (!inReach(d, t, reach)) return;
    d.cool = 1 / rate;
    _rel.copy(t.flight.velocity).sub(d.vel);
    if (leadTarget(d.pos, t.flight.position, _rel, bolt.speed, _lead)) _dir.copy(_lead).sub(d.pos).normalize();
    else _dir.copy(t.flight.position).sub(d.pos).normalize();
    _bolt.copy(_dir).multiplyScalar(bolt.speed).add(d.vel);
    _muzzle.copy(d.pos).addScaledVector(_dir, DRONE.radius);
    if (sim.projectiles.spawn({ pos: _muzzle, vel: _bolt, damage, owner: 'player', life: bolt.life, radius: bolt.radius, damageKind: 'energy', source: PACK_SOURCE })) {
      emit({ type: 'shot', owner: 'player', id: -1, drone: true, quiet: d.index !== 0 && d.index !== MODULE_DRONE, pos: _muzzle.clone(), dir: _dir.clone() });
    }
  }

  function down(d) {
    if (state.drones.every((o) => o.alive || o === d || o.index === MODULE_DRONE)) state.rebuild = sim.ship.pack.rebuild;
    d.alive = false;
    emit({ type: 'droneDown', pos: d.pos.clone() });
  }

  return {
    mayHit,
    /**
     * A step: the bay rebuilds, the module's drone joins or leaves, and each drone flies and fires. `firing`: you hold
     * the trigger; then the pack goes for your target while it is within the leash of you, and otherwise circles you,
     * unless its perks say more (see choose).
     */
    step(dt, firing) {
      const stats = sim.ship.pack;
      if (!stats || !p.alive) {
        if (stocked) clear();
        return;
      }
      clock += dt;
      const f = p.flight;
      if (!stocked) { // as the bay comes: every drone out
        for (let i = 0; i < stats.count; i++) launch(drones[i]);
        bound.copy(f.position); // where the pack looks about from until it has flown a step
        stocked = true;
      }
      if (p.landing) { // aboard a capital: stowed
        forget();
        for (const d of drones) {
          if (!d.alive) continue;
          d.pos.copy(f.position);
          d.prev.copy(f.position);
          d.vel.copy(f.velocity);
        }
        bound.copy(f.position);
        spread = -1;
        return;
      }
      if (state.rebuild > 0 && (state.rebuild -= dt) <= 0) {
        const lost = drones.find((d) => d.index < stats.count && !d.alive);
        if (lost) launch(lost);
        state.rebuild = drones.some((d) => d.index < stats.count && !d.alive) ? stats.rebuild : 0;
      }
      const module = p.modules.find((m) => m.id === 'drone' && m.active > 0) ?? null;
      const extra = drones[MODULE_DRONE];
      if (module && !extra.alive) launch(extra);
      else if (!module) extra.alive = false;

      const t = p.target;
      const was = ordered;
      ordered = firing && !p.cloaked && t?.alive && mayHit(t) && leashed(t) ? t : null;
      if (ordered) last = ordered;
      else if (last && !(last.alive && leashed(last))) last = null;
      const quiet = p.cloaked || sim.parley.single !== null, turned = (was === null) !== (ordered === null); // you opened fire, or let go
      if (quiet) forget();
      const alone = stats.tactics; // each drone picks for itself
      const target = quiet || alone ? null : ordered && !stats.mind ? (whole.mind.foe = ordered) : think(whole, stats, turned, dt);
      const top = DRONE.speed * Math.max(params().maxSpeed, f.velocity.length());
      bound.set(0, 0, 0);
      let out = 0;
      for (const d of drones) {
        if (!d.alive) continue;
        if (d.pos.distanceToSquared(f.position) > DRONE.far * DRONE.far) launch(d);
        d.broken = Math.max(0, d.broken - dt);
        d.target = quiet || d.broken > 0 ? null : alone ? think(d, stats, turned, dt) : target;
        fly(d, place(d, d.target, stats.count + (module ? 1 : 0)), d.target ? d.target.flight : f, top, dt);
        if (stats.picket && !quiet) watch(d, d.index === MODULE_DRONE ? module.stats.range : DRONE.reach, dt);
        else d.mark = null;
        if (d.index === MODULE_DRONE) shoot(d, module.stats.fireRate, module.stats.damage, module.stats.range, dt);
        else shoot(d, DRONE.rate, DRONE.damage * stats.damage, DRONE.reach, dt);
        bound.add(d.pos);
        out++;
      }
      spread = -1;
      if (!out) {
        bound.copy(f.position);
        return;
      }
      bound.divideScalar(out);
      for (const d of drones) if (d.alive) spread = Math.max(spread, d.pos.distanceTo(bound));
    },
    /** Enemy bolts that met a drone this step, before they meet anything else: DRONE.bolts down one. */
    soakBolts() {
      if (spread < 0) return;
      sim.projectiles.forEachActive((b) => {
        if (b.owner !== 'enemy' || (b.side && !hostile(b.side, p.side))) return;
        const step = b.prev.distanceTo(b.pos);
        if (_mid.copy(b.prev).add(b.pos).multiplyScalar(0.5).distanceTo(bound) > spread + step + DRONE.radius + b.radius) return;
        for (const d of drones) {
          if (!d.alive || d.index === MODULE_DRONE || segmentSphereHit(b.prev, b.pos, d.pos, DRONE.radius + b.radius) === null) continue;
          sim.projectiles.kill(b, d.pos);
          if (b.source >= 0) [shot.by, shot.at] = [b.source, sim.time];
          if (++d.hits >= DRONE.bolts) down(d);
          else if (sim.ship.pack.tactics) { // it breaks off
            d.broken = PILOT_BREAK;
            d.mind.foe = null;
            d.mind.think = 0;
          }
          return;
        }
      });
    },
    /** An enemy blast of `radius` at `center` (or a shell of a ring from `inner` out to it) takes every drone in it. */
    blast(center, radius, inner = 0) {
      if (spread < 0 || center.distanceTo(bound) > radius + spread) return;
      for (const d of drones) {
        if (!d.alive || d.index === MODULE_DRONE) continue;
        const at = d.pos.distanceTo(center);
        if (at <= radius && at >= inner) down(d);
      }
    },
  };
}
