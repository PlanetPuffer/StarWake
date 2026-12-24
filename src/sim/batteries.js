// The Ironclad's flank batteries (docs/superpowers/specs/2026-12-07-side-ships-design.md §3): turrets on its two flanks
// that fire heavy energy charges on their own at what lies off the nose, and a broadside of energy shells that each flank
// looses by itself once loaded. `sim.batteries` is their state, which the view and the HUD read; createBatteries works
// them for the world. They work only on a ship with a `turrets` record (see progress.js shipStats), and their mounts are
// the ship's own pivots (see pivots.js): a mount's yaw and pitch limits are its arc, its rate its traverse, so what the
// view draws is what fires. Turret k is on the flank its mount faces (0 the left, 1 the right).
import { Quaternion, Vector3 } from 'three';
import { leadTarget } from './ai.js';
import { ON_AIM, barrel, pivotPoint, restOf, turnPivot } from './pivots.js';
import { yoursToAnswer } from './parley.js';
import { closedBy, facing, hurtable, sealed } from './targeting.js';

const DEG = Math.PI / 180;

/**
 * The turrets' numbers (the design's were kinetic, 1.5 slugs a second of 16 and shells of 45, with no spread: see the
 * design's "Built"): slugs a second (`rate`), a slug's `damage` (the Mounts track and the ship's perks on it) and `speed`, their `reach`
 * (to a target's hull), the cone in degrees a slug leaves the barrel in (`spread`), how often each picks again
 * (`think`) and where a muzzle sits out along the barrel (`muzzle`, times the ship's radius). The broadside: a shell's
 * `damage`, `blast` and `speed`, the seconds between a turret's shells (`gap`), how near an enemy must come to set it
 * off (`reach`), its own `spread` and how near a shell must pass an enemy to burst (`fuse`).
 */
export const FLANK = { // not frozen: tests/tools/sideships.mjs tries other numbers
  rate: 1, damage: 15, speed: 600, reach: 600, spread: 7, think: 0.25, muzzle: 0.16,
  volley: { damage: 28, blast: 25, speed: 500, gap: 0.15, reach: 450, spread: 12, fuse: 3 },
};
/** A turret's slug and shell's `source` (see projectiles.js): no ship's id, so the world can tell them from your own gun's. */
export const TURRET_SOURCE = -3;
/** The most turrets a ship carries (two a flank with Twin mounts). */
export const TURRETS = 4;

const newTurret = () => ({ target: null, think: 0, cool: 0 });
/** `load`: 0 to 1 of the flank's next volley; `shells` left of the one going off, `next` the seconds to its next, at `target`. */
const newFlank = () => ({ load: 0, shells: 0, next: 0, target: null });

/** `sim.batteries` with nothing loaded: a state a turret and a flank. */
export const createBatteriesState = () => ({ turrets: Array.from({ length: TURRETS }, newTurret), flanks: [newFlank(), newFlank()] });

/** The flank turret `spec` (a mount of the ship's plan) is on: 0 the left (it faces -X), 1 the right. */
export const flankOf = (spec) => (spec.face[0] < 0 ? 0 : 1);

/**
 * Whether a gun of yours that fires by itself (a turret, or a stolen gun: rack.js) may fire on `e` from `from`: yours to
 * hurt now, not one to leave to your own hand (nor anything while you are one on one), and seen (`hidden(point)`: a storm).
 */
export const mayFire = (sim, e, from, hidden) => e.alive && !e.friendly && e.latch?.host !== sim.player && !sim.parley.single && !yoursToAnswer(sim, e)
  && hurtable(sim, e) && !closedBy(sim, e) && !sealed(sim, e) && facing(e, from) && !hidden(e.flight.position);

/** Whether world direction `to` (from a mount) lies inside mount `spec`'s arc on a ship turned `quaternion` (no `yaw`: all the way round). */
export function inArc(spec, quaternion, to) {
  _local.copy(to).applyQuaternion(_q.copy(quaternion).multiply(restOf(spec)).invert());
  const pitch = Math.atan2(_local.y, Math.hypot(_local.x, _local.z));
  if (pitch < spec.pitch[0] || pitch > spec.pitch[1]) return false;
  const yaw = spec.yaw && Math.atan2(-_local.x, -_local.z);
  return !spec.yaw || (yaw >= spec.yaw[0] && yaw <= spec.yaw[1]);
}

const _q = new Quaternion();
const _local = new Vector3();
const _from = new Vector3();
const _rel = new Vector3();
const _lead = new Vector3();
const _want = new Vector3();
const _dir = new Vector3();
const _vel = new Vector3();
const _muzzle = new Vector3();

/**
 * The batteries of `sim`'s player, drawing their spread from `rng`. `spread(dir, degrees, rng, out)` is the world's
 * cone, `hidden(point)` whether nothing is seen there (a storm), `reaches(from, e)` whether a shot from there can reach
 * it, `boltRadius` a charge's, `emit` takes events.
 */
export function createBatteries(sim, { rng, spread, hidden, reaches, boltRadius, emit }) {
  const state = sim.batteries, p = sim.player;
  let fitted = null; // the ship they are worked for: another, and they start afresh

  function reset() {
    for (const t of state.turrets) Object.assign(t, newTurret());
    for (const f of state.flanks) Object.assign(f, newFlank());
  }

  const takes = (e, from) => mayFire(sim, e, from, hidden);

  /** How far mount `k`'s centre at `from` is from `e`'s hull, when `e` lies in its arc within `reach` of it; else Infinity. */
  function distance(k, from, e, reach) {
    _want.copy(e.flight.position).sub(from);
    const d = _want.length() - e.radius;
    return d <= reach && inArc(p.plan.pivots[k], p.flight.quaternion, _want) && takes(e, from) ? d : Infinity;
  }

  /** Your target if mount `k` can fire on it within `reach`, else the nearest enemy it can, else null; a shot can reach it. */
  function pick(k, from, reach) {
    if (p.target && distance(k, from, p.target, reach) < Infinity && reaches(from, p.target)) return p.target;
    let best = null, near = Infinity;
    for (const e of sim.enemies) {
      const d = e.alive ? distance(k, from, e, reach) : Infinity;
      if (d < near && reaches(from, e)) [best, near] = [e, d]; // the sight is looked at last: it costs most
    }
    return best;
  }

  /** The direction from `from` that leads `e` with something flying at `speed` on top of your own velocity (into `out`). */
  function leadFrom(from, e, speed, out) {
    _rel.copy(e.flight.velocity).sub(p.flight.velocity);
    if (!leadTarget(from, e.flight.position, _rel, speed, _lead)) _lead.copy(e.flight.position);
    return out.copy(_lead).sub(from).normalize();
  }

  /** `_muzzle` and `_vel`: out of mount `k` along `dir`, in a cone of `degrees`, at `speed` on top of your own. */
  function aim(k, dir, degrees, speed) {
    pivotPoint(p, k, _muzzle).addScaledVector(dir, FLANK.muzzle * p.radius);
    spread(dir, degrees, rng, _dir);
    _vel.copy(_dir).multiplyScalar(speed).add(p.flight.velocity);
  }

  function slug(k, damage) {
    aim(k, barrel(p, k, _want), FLANK.spread, FLANK.speed);
    if (!sim.projectiles.spawn({ pos: _muzzle, vel: _vel, damage, owner: 'player', life: (FLANK.reach * 1.3) / FLANK.speed, radius: boltRadius, kind: 'turret', damageKind: 'energy', source: TURRET_SOURCE })) return;
    p.pivots[k].fired = sim.time;
    emit({ type: 'shot', owner: 'player', id: p.id, turret: true, weapon: 'turret', pos: _muzzle.clone(), dir: _dir.clone() });
  }

  function shell(k, e, damage) {
    const spec = p.plan.pivots[k];
    pivotPoint(p, k, _from);
    const led = e && inArc(spec, p.flight.quaternion, leadFrom(_from, e, FLANK.volley.speed, _want));
    aim(k, led ? _want : barrel(p, k, _want), FLANK.volley.spread, FLANK.volley.speed);
    const v = FLANK.volley;
    const shot = sim.ordnance.spawn({ kind: 'flak', pos: _muzzle, vel: _vel, damage, blast: v.blast, fuse: v.fuse, life: (v.reach * 1.3) / v.speed, owner: 'player', damageKind: 'energy', source: TURRET_SOURCE });
    if (!shot) return;
    p.pivots[k].fired = sim.time;
    emit({ type: 'mortarFire', pos: _muzzle.clone(), owner: 'player', turret: true });
  }

  /** The nearest thing to set flank `side`'s volley off, and hold it on: what any of its turrets can fire on inside the trigger's reach. */
  function setOff(side, count) {
    for (let k = 0; k < count; k++) {
      if (flankOf(p.plan.pivots[k]) !== side) continue;
      const e = pick(k, pivotPoint(p, k, _from), FLANK.volley.reach);
      if (e) return e;
    }
    return null;
  }

  return {
    /** A step: each turret picks, turns and fires, and each flank loads and looses its volley. */
    step(dt) {
      const stats = sim.ship.turrets;
      if (!stats || !p.alive) {
        if (fitted) reset();
        fitted = null;
        return;
      }
      if (fitted !== sim.ship) { // a new sector's, or a change of ship aboard: nothing loaded
        reset();
        fitted = sim.ship;
        state.turrets.forEach((t, k) => { t.think = (k / TURRETS) * FLANK.think; }); // out of step with one another
      }
      const count = p.plan.pivots?.length ?? 0;
      const hold = p.cloaked || Boolean(p.landing) || p.arrival > 0;
      for (let k = 0; k < count; k++) {
        const t = state.turrets[k], spec = p.plan.pivots[k];
        t.think -= dt;
        t.cool = Math.max(0, t.cool - dt);
        pivotPoint(p, k, _from);
        if (t.think <= 0) {
          t.think = FLANK.think;
          t.target = hold ? null : pick(k, _from, FLANK.reach);
        }
        if (t.target && (hold || !takes(t.target, _from))) t.target = null;
        if (t.target) leadFrom(_from, t.target, FLANK.speed, _want);
        else _want.set(spec.face[0], spec.face[1], spec.face[2]).applyQuaternion(p.flight.quaternion); // back to rest, out over its flank
        const off = turnPivot(p, k, _want, dt);
        if (!t.target || off > ON_AIM || t.cool > 0 || t.target.flight.position.distanceTo(_from) - t.target.radius > FLANK.reach) continue;
        t.cool = 1 / (FLANK.rate * stats.rate);
        slug(k, FLANK.damage * stats.damage * stats.bore);
      }
      const volley = stats.volley;
      for (let side = 0; side < 2; side++) {
        const f = state.flanks[side];
        f.load = Math.min(1, f.load + dt / volley.reload);
        if (hold) {
          f.shells = 0; // a volley cut short is over: nothing of it goes off later
          continue;
        }
        if (!f.shells) {
          if (f.load < 1 || (f.next -= dt) > 0) continue;
          f.next = FLANK.think;
          f.target = setOff(side, count);
          if (!f.target) continue;
          f.shells = volley.shells;
          f.next = 0;
          f.load = 0;
        }
        if ((f.next -= dt) > 0) continue;
        f.next = FLANK.volley.gap;
        f.shells--;
        for (let k = 0; k < count; k++) {
          if (flankOf(p.plan.pivots[k]) !== side) continue;
          pivotPoint(p, k, _from);
          const held = f.target && takes(f.target, _from) && inArc(p.plan.pivots[k], p.flight.quaternion, _want.copy(f.target.flight.position).sub(_from));
          const at = held ? f.target : pick(k, _from, FLANK.volley.reach) ?? f.target; // gone from its arc: whoever is in it
          shell(k, at, FLANK.volley.damage * stats.damage);
        }
        if (!f.shells) f.next = 0;
      }
    },
  };
}
