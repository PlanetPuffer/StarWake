// Preallocated projectile pool. Slots are reused; nothing is allocated per shot.
// Iteration walks every slot, so killing any projectile mid-iteration is safe.
import { Vector3 } from 'three';

export function createProjectiles(max = 400) {
  const slots = Array.from({ length: max }, (_, index) => ({
    // serial counts the spawns into this slot, so a view can tell a new occupant from the one before it.
    index, serial: 0, active: false, pos: new Vector3(), prev: new Vector3(), vel: new Vector3(),
    damage: 0, owner: 'player', life: 0, radius: 0,
    kind: 'bolt', // how it is drawn: bolt, pellet (scatter gun), slug (rail driver) or barb (a barbshell's)
    pierce: 1,    // ships it may still hit before it stops
    damageKind: null, // the kind of damage it deals (see matchups.js); null: untyped
    source: -1,   // the id of the ship that fired it (an enemy's, so a wingman knows its attacker); -1: none
    side: null,   // the side it was fired for (see world.js firesFor): an enemy's hurts its rivals (foesOf); null: a fenced one's, your side only
    hits: [],     // ids of the ships it has hit, so a piercing slug hurts each one once
  }));
  const free = slots.slice().reverse();

  const api = {
    max,
    activeCount: 0,
    spawn({ pos, vel, damage, owner, life, radius, kind = 'bolt', pierce = 1, damageKind = null, source = -1, side = null }) {
      const s = free.pop();
      if (!s) return false;
      s.serial++;
      s.active = true;
      s.pos.copy(pos);
      s.prev.copy(pos);
      s.vel.copy(vel);
      s.damage = damage;
      s.owner = owner;
      s.life = life;
      s.radius = radius;
      s.kind = kind;
      s.pierce = pierce;
      s.damageKind = damageKind;
      s.source = source;
      s.side = side;
      s.hits.length = 0;
      api.activeCount++;
      return true;
    },
    kill(s) {
      if (!s.active) return;
      s.active = false;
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
