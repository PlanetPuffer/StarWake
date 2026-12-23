// Preallocated projectile pool. Slots are reused; nothing is allocated per shot.
// Iteration walks every slot, so killing any projectile mid-iteration is safe.
import { Vector3 } from 'three';
import { targetable } from './ai.js';
import { offHeading, turnToward } from './steer.js';
import { falloffAt } from './guns.js';

export function createProjectiles(max = 400) {
  const slots = Array.from({ length: max }, (_, index) => ({
    // serial counts the spawns into this slot, so a view can tell a new occupant from the one before it.
    index, serial: 0, active: false, pos: new Vector3(), prev: new Vector3(), vel: new Vector3(),
    damage: 0, owner: 'player', life: 0, radius: 0,
    clearOf: null, // the capital hull its whole flight is known to miss (its own, fired clear of it): not tested again
    burst: 0,     // a shell bursts this far short of a ship it would pass (0: it must strike); walls still stop its `radius`
    kind: 'bolt', // how it is drawn: bolt, pellet (scatter gun), slug (rail driver), needle (Needle gun) or barb (a barbshell's)
    pierce: 1,    // ships it may still hit before it stops
    damageKind: null, // the kind of damage it deals (see matchups.js); null: untyped
    source: -1,   // the id of the ship that fired it (an enemy's, so a wingman knows its attacker); -1: none
    side: null,   // the side it was fired for (see world.js firesFor): an enemy's hurts its rivals (foesOf); null: a fenced one's, your side only
    hits: [],     // ids of the ships it has hit, so a piercing slug hurts each one once
    // Your scatter pellet's (see guns.js falloffAt): `damage` follows how far it has `flown`, from `full` at `muzzle`
    // speed. null: flat damage.
    falloff: null, full: 0, muzzle: 0, flown: 0,
    // A Needle dart's homing (see steer): the ship it curves toward (by `targetId`, so a recycled ship is never
    // chased), `turn` radians a second at most, while it lies within `seek` radians of its heading. null: none.
    target: null, targetId: -1, turn: 0, seek: 0,
  }));
  const free = slots.slice().reverse();

  /**
   * A dart curves toward its target's position by at most turn·dt, at its own speed, while that is the same live,
   * targetable ship (a cloaked player is not) within `seek` of its heading; lost or outside the cone, it drops it for
   * good and flies on straight.
   */
  function steer(s, dt) {
    const t = s.target;
    if (t.id !== s.targetId || !targetable(t) || t.unseen || offHeading(s.vel, s.pos, t.flight.position) > s.seek) {
      s.target = null;
      return;
    }
    turnToward(s.vel, s.pos, t.flight.position, s.turn * dt, s.vel.length());
  }

  const api = {
    max,
    activeCount: 0,
    spawn({ pos, vel, damage, owner, life, radius, kind = 'bolt', pierce = 1, damageKind = null, source = -1, side = null, target = null, turn = 0, seek = 0, burst = 0, clearOf = null, falloff = null, muzzle = 0 }) {
      const s = free.pop();
      if (!s) return false;
      s.serial++;
      s.active = true;
      s.pos.copy(pos);
      s.prev.copy(pos);
      s.vel.copy(vel);
      s.falloff = falloff;
      s.full = damage;
      s.muzzle = muzzle;
      s.flown = 0;
      s.damage = falloff ? damage * falloffAt(falloff, 0) : damage;
      s.owner = owner;
      s.life = life;
      s.radius = radius;
      s.burst = burst;
      s.clearOf = clearOf;
      s.kind = kind;
      s.pierce = pierce;
      s.damageKind = damageKind;
      s.source = source;
      s.side = side;
      s.hits.length = 0;
      s.target = turn > 0 ? target : null;
      s.targetId = s.target ? s.target.id : -1;
      s.turn = turn;
      s.seek = seek;
      api.activeCount++;
      return true;
    },
    kill(s) {
      if (!s.active) return;
      s.active = false;
      s.target = null;
      free.push(s);
      api.activeCount--;
    },
    step(dt) {
      for (const s of slots) {
        if (!s.active) continue;
        s.life -= dt;
        if (s.life <= 0) {
          api.kill(s);
          continue;
        }
        if (s.target) steer(s, dt);
        if (s.falloff) {
          s.flown += s.muzzle * dt;
          s.damage = s.full * falloffAt(s.falloff, s.flown);
        }
        s.prev.copy(s.pos);
        s.pos.addScaledVector(s.vel, dt);
      }
    },
    forEachActive(fn) {
      for (const s of slots) if (s.active) fn(s);
    },
  };
  return api;
}
