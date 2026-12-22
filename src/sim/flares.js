// Preallocated pool for the flares modules' flares (the player's and the elites', by `owner`): small burning craft
// that fly to meet what threatens their thrower (`from`) and, with nothing to meet, strike a hostile.
// The pool only flies them: homing on `goal` (where the world says their target will be) while `homing`, slowing by
// FLARE_DRAG when not, and burning out. The world picks the targets and does the meeting.
import { Vector3 } from 'three';
import { ITEMS } from './arsenal.js';

const FLARE_DAMAGE = ITEMS.flares.base.damage; // a flare's burn on a creature and its hit as a small missile, unless it is given its own
const FLARE_DRAG = 0.35; // a flare with nothing to fly at keeps this share of its speed each second

const _want = new Vector3();
const _dir = new Vector3();
const _axis = new Vector3();

export function createFlares(max) {
  const slots = Array.from({ length: max }, (_, index) => ({
    // id is new for every flare, so the view starts a new flare's smoke and nothing mistakes the next flare in its slot.
    index, id: 0, alive: false, life: 0, owner: 'player', from: null, fromId: -1,
    seek: 0, speed: 0, accel: 0, turnRate: 0, damage: 0, leash: 0,
    target: null, targetId: -1, threat: false, // what it flies at (a missile by its serial, a ship by its id), and whether it is a threat to meet
    homing: false, goal: new Vector3(),
    prev: new Vector3(),
    flight: { position: new Vector3(), velocity: new Vector3() },
  }));
  const free = slots.slice().reverse();
  let nextId = 0;

  /** Turn `f` toward its goal by at most turnRate·dt, gaining accel·dt of speed up to its top speed. */
  function home(f, dt) {
    const v = f.flight.velocity;
    _want.copy(f.goal).sub(f.flight.position);
    const speed = Math.min(f.speed, v.length() + f.accel * dt);
    if (_want.lengthSq() < 1e-9) return;
    _want.normalize();
    if (v.lengthSq() < 1e-12) _dir.copy(_want);
    else _dir.copy(v).normalize();
    const angle = _dir.angleTo(_want), maxTurn = f.turnRate * dt;
    if (angle <= maxTurn) _dir.copy(_want);
    else {
      _axis.crossVectors(_dir, _want);
      if (_axis.lengthSq() < 1e-12) { // dead behind: any axis square to the heading will do
        _axis.set(_dir.y, -_dir.x, 0);
        if (_axis.lengthSq() < 1e-12) _axis.set(0, _dir.z, -_dir.y);
      }
      _dir.applyAxisAngle(_axis.normalize(), maxTurn);
    }
    v.copy(_dir).multiplyScalar(speed);
  }

  const api = {
    max,
    activeCount: 0,
    /**
     * Take a slot for `{ pos, vel, life, owner, from, seek, speed, accel, turnRate, damage, leash }` (vectors are
     * copied); null when the pool is full. `from` is the ship that threw it; a flare with no `speed` stays where it is
     * put. One with a `leash` strikes only what is that near its thrower's hull, and can be shot down.
     */
    spawn({ pos, vel, life, owner = 'player', from = null, seek = 0, speed = 0, accel = 0, turnRate = 0, damage = FLARE_DAMAGE, leash = 0 }) {
      const f = free.pop();
      if (!f) return null;
      f.id = ++nextId;
      f.alive = true;
      f.life = life;
      f.owner = owner;
      f.from = from;
      f.fromId = from ? from.id : -1;
      f.seek = seek;
      f.speed = speed;
      f.accel = accel;
      f.turnRate = turnRate;
      f.damage = damage;
      f.leash = leash;
      f.target = null;
      f.targetId = -1;
      f.threat = false;
      f.homing = false;
      f.flight.position.copy(pos);
      f.prev.copy(pos);
      f.flight.velocity.copy(vel);
      api.activeCount++;
      return f;
    },
    kill(f) {
      if (!f.alive) return;
      f.alive = false;
      f.from = null;
      f.target = null;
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
        f.prev.copy(f.flight.position);
        if (f.homing) home(f, dt);
        else f.flight.velocity.multiplyScalar(FLARE_DRAG ** dt);
        f.flight.position.addScaledVector(f.flight.velocity, dt);
      }
    },
    forEachAlive(fn) {
      for (const f of slots) if (f.alive) fn(f);
    },
  };
  return api;
}
