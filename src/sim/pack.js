// The Shepherd's pack (docs/superpowers/specs/2026-12-07-side-ships-design.md §2): a fixed pool of small drones that fly
// at what you fire on and otherwise circle you. `sim.pack` is its state, which the view and the HUD read; createPack
// flies it for the world, which tells it when to step and what went off near it. It flies only on a ship with a `pack`
// record (see progress.js shipStats). The last of its pool is the Wingman drone module's, which joins the pack while the
// module runs, at the module's own numbers, and cannot be destroyed. The drones are no wingmen: they are not in
// sim.wing, so nothing that counts your wing (calls for help, trust, calling home, a duel's ships) counts them, and no
// enemy targets them.
import { Vector3 } from 'three';
import { LOW_CLEARANCE, leadTarget } from './ai.js';
import { segmentSphereHit } from './collision.js';
import { yoursToAnswer } from './parley.js';
import { hostile } from './sides.js';

/**
 * A drone's numbers: the `bolts` that down one (any blast does); its `speed`, times your ship's top speed (or your own
 * speed, when you go faster still); how hard it can turn that speed about (`accel`); its guns' `reach`, shots a second
 * (`rate`) and `damage` a shot (the Hangar track's multiplier on it; 1.1 against the design's 5.5,
 * set from the sim: a drone leads its target with no hand's error, so at 5.5 the pack did most of the damage, see the
 * design's "Built"); the `leash`, how far from you its target may be;
 * the `ring` it circles you in, and how far off a target's hull it circles that (`stand`); its `radius` to an enemy
 * bolt; how near an enemy missile's hit takes it (`splash`); and `far`, past which it is brought back to your hull
 * (you warped, blinked or were flung).
 */
export const DRONE = { // not frozen: tests/tools/sideships.mjs tries other numbers
  bolts: 2, speed: 1.4, accel: 260, reach: 300, rate: 3, damage: 1.1, leash: 700, ring: Object.freeze([25, 35]), stand: 22,
  radius: 0.8, splash: 12, far: 1500,
};
/** The pack's pool: the six drones and the module's. */
export const PACK_POOL = 7;
const MODULE_DRONE = PACK_POOL - 1;
/** A drone bolt's `source` (see projectiles.js): no ship's id, so the world can tell it from your own gun's. */
export const PACK_SOURCE = -2;
const PULL = 2.5;   // how fast a drone closes on its place (1/s)
const SPIN = 0.7;   // the rings turn at this rate (radians a second)
const SKIN = 6;     // a drone's ring round you keeps this far clear of your hull

const newDrone = (index) => ({ index, alive: false, pos: new Vector3(), prev: new Vector3(), vel: new Vector3(), hits: 0, cool: 0, target: null });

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
 * The pack of `sim`'s player. `params()` is the ship's flight numbers as it flies, `floor(x, z)` the ground under a
 * point on a surface (null in space), `bolt` its shots' `{ speed, life, radius }`, `emit` takes its events.
 */
export function createPack(sim, { params, floor, bolt, emit }) {
  const state = sim.pack, p = sim.player;
  const drones = state.drones;
  // The middle and reach of the drones out, so a bolt nowhere near any of them is passed over at once.
  const bound = new Vector3();
  let spread = -1, clock = 0, stocked = false;

  /** Whether the pack may hurt `ship`: never one that is yours to answer (parley.js), and nothing while you are one on one. */
  const mayHit = (ship) => !sim.parley.single && !yoursToAnswer(sim, ship);

  /** Drone `d` out of your hull, one side or the other by its place. */
  function launch(d) {
    d.alive = true;
    d.hits = 0;
    d.target = null;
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

  /** `d` fires at its target when it is in `reach`, whatever way it faces: a led bolt, yours. */
  function shoot(d, rate, damage, reach, dt) {
    d.cool = Math.max(0, d.cool - dt);
    const t = d.target;
    if (!t || d.cool > 0 || d.pos.distanceTo(t.flight.position) > reach) return;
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
     * the trigger; then the pack goes for your target while it is within the leash of you, and otherwise circles you.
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
        stocked = true;
      }
      if (p.landing) { // aboard a capital: stowed
        for (const d of drones) {
          if (!d.alive) continue;
          d.target = null;
          d.pos.copy(f.position);
          d.prev.copy(f.position);
          d.vel.copy(f.velocity);
        }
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
      const target = firing && !p.cloaked && t?.alive && mayHit(t) && t.flight.position.distanceTo(f.position) <= DRONE.leash ? t : null;
      const top = DRONE.speed * Math.max(params().maxSpeed, f.velocity.length());
      bound.set(0, 0, 0);
      let out = 0;
      for (const d of drones) {
        if (!d.alive) continue;
        if (d.pos.distanceToSquared(f.position) > DRONE.far * DRONE.far) launch(d);
        d.target = target;
        fly(d, place(d, target, stats.count + (module ? 1 : 0)), target ? target.flight : f, top, dt);
        if (d.index === MODULE_DRONE) shoot(d, module.stats.fireRate, module.stats.damage, module.stats.range, dt);
        else shoot(d, DRONE.rate, DRONE.damage * stats.damage, DRONE.reach, dt);
        bound.add(d.pos);
        out++;
      }
      spread = -1;
      if (!out) return;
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
          sim.projectiles.kill(b, b.pos);
          if (++d.hits >= DRONE.bolts) down(d);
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
