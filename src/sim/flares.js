// Preallocated pool for the flares modules' flares (the player's and the elites', by `owner`): burning points that
// drift, slowing, until they burn out.
// A flare looks like a ship to the ordnance pool's homing (`alive`, `id`, `flight.position`, `flight.velocity`),
// so a missile lured to one simply has it as its target. The world does the luring and soaking.
import { Vector3 } from 'three';

const FLARE_DRAG = 0.35; // a flare keeps this share of its speed each second

export function createFlares(max) {
  const slots = Array.from({ length: max }, (_, index) => ({
    // id is new for every flare, so a missile lured to one never follows the next flare in its slot.
    index, id: 0, alive: false, life: 0, lure: 0, owner: 'player',
    flight: { position: new Vector3(), velocity: new Vector3() },
  }));
  const free = slots.slice().reverse();
  let nextId = 0;

  const api = {
    max,
    activeCount: 0,
    /** Take a slot for `{ pos, vel, life, lure, owner }` (vectors are copied); null when the pool is full. */
    spawn({ pos, vel, life, lure, owner = 'player' }) {
      const f = free.pop();
      if (!f) return null;
      f.id = ++nextId;
      f.alive = true;
      f.life = life;
      f.lure = lure;
      f.owner = owner;
      f.flight.position.copy(pos);
      f.flight.velocity.copy(vel);
      api.activeCount++;
      return f;
    },
    kill(f) {
      if (!f.alive) return;
      f.alive = false;
      free.push(f);
      api.activeCount--;
    },
    /** Move every flare one step. `onExpire(flare)` runs for each one that burns out, before its slot is freed. */
    step(dt, onExpire) {
      for (const f of slots) {
        if (!f.alive) continue;
        f.life -= dt;
        if (f.life <= 0) {
          onExpire?.(f);
          api.kill(f);
          continue;
        }
        f.flight.velocity.multiplyScalar(FLARE_DRAG ** dt);
        f.flight.position.addScaledVector(f.flight.velocity, dt);
      }
    },
    forEachAlive(fn) {
      for (const f of slots) if (f.alive) fn(f);
    },
  };
  return api;
}
