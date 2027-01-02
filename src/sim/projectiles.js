// Preallocated projectile pool. Slots are reused; nothing is allocated per shot.
// Iteration walks every slot, so killing any projectile mid-iteration is safe.
import { Vector3 } from 'three';
import { leadTarget, targetable } from './ai.js';
import { offHeading, turnToward } from './steer.js';
import { taperAt } from './guns.js';

const _lead = new Vector3();
const STRIKES = 64; // more than end between two frames

export function createProjectiles(max = 400) {
  const slots = Array.from({ length: max }, (_, index) => ({
    // serial counts the spawns into this slot, so a view can tell a new occupant from the one before it.
    index, serial: 0, active: false, pos: new Vector3(), prev: new Vector3(), vel: new Vector3(),
    damage: 0, owner: 'player', life: 0, radius: 0,
    drawn: 1,     // how many times its size it is drawn: what a vehicle drawn smaller fires (world.js vehicleArms)
    clearOf: null, // the capital hull its whole flight is known to miss (its own, fired clear of it): not tested again
    burst: 0,     // a shell bursts this far short of a ship it would pass (0: it must strike); walls still stop its `radius`
    near: 0,      // a striker's shot (bloomflyers.js) goes off within this of whoever it passes, where it passes them nearest (0: it must strike)
    feeds: -1,    // the shutter (its id) this shot of its own side's is fired into, to load it…
    fill: 0,      // …by this share (bloomflyers.js)
    kind: 'bolt', // how it is drawn: bolt, pellet (scatter gun), slug (rail driver), needle (Needle gun), arc (Arc caster), ricochet (Ricochet gun), barb (a barbshell's), thorn (the Crescent's), rowthorn and rogueacid (the rogues' cruiser's), acidbolt or acidslug (a Grafter's stolen guns')
    pierce: 1,    // ships it may still hit before it stops
    damageKind: null, // the kind of damage it deals (see matchups.js); null: untyped
    source: -1,   // the id of the ship that fired it (an enemy's, so a wingman knows its attacker); -1: none
    side: null,   // the side it was fired for (see world.js firesFor): an enemy's hurts its rivals (foesOf); null: a fenced one's, your side only
    hits: [],     // ids of the ships it has hit, so a piercing slug hurts each one once
    // Your scatter pellet's (see guns.js taperAt): `damage` follows how far it has `flown`, from `full` at `muzzle`
    // speed. null: flat damage.
    taper: null, full: 0, muzzle: 0, flown: 0,
    pull: null, // what bends its way: a speed gained each second (a Vector3); null: nothing
    fall: 0, // how hard it falls (units a second, each second); 0: it flies straight
    // A Needle dart's homing (see steer): the ship it curves toward (by `targetId`, so a recycled ship is never
    // chased), `turn` radians a second at most, while it lies within `seek` radians of its heading. null: none.
    target: null, targetId: -1, turn: 0, seek: 0,
    falls: false, // it left a Starfall's shell (see starfall.js): it curves toward where its target will be, not where it is
    star: false,  // …and is drawn with that shell's gold edge
    clings: 0,    // a Devilfish's: how long its light clings to whoever it burns (see damage.js); 0: none
    bundle: null, // one of many that fly at once: `left` of them may still strike you (a breath's: starwakebreath.js); null: alone
    violet: false, // your violet self's (starwakeagain.js), drawn so
    twin: -1,     // which of the two guns fired it (see twoguns.js); -1: neither
    leaps: 0, leap: 0, falloff: 0, // an arc's leaps from the first ship it hurts (see arc.js); 0: none
    bounces: 0, bounce: null, // the bounces a Ricochet slug has left, and its gun's rule for one (see ricochet.js); 0: none
    origin: new Vector3(), turned: false, bounced: false, // where its leg began: fired from, turned back or bounced at (see `strikes`)
  }));
  const free = slots.slice().reverse();
  // Where each arc bolt went, each leg of a Ricochet slug's flight and where each beam carbine tick stopped, for the view
  // to draw (nothing in the sim reads it): the last STRIKES of them in a ring, `count` all there have been. `hit`: something ended it at `to`, else it ran
  // out or was swept away; `bounced`: a slug's leg after a bounce.
  const strikes = {
    count: 0,
    ring: Array.from({ length: STRIKES }, () => ({ from: new Vector3(), to: new Vector3(), kind: 'arc', owner: 'player', source: -1, serial: 0, hit: false, turned: false, bounced: false })),
  };
  function strike(s, to, hit) {
    const k = strikes.ring[strikes.count++ % STRIKES];
    k.from.copy(s.origin);
    k.to.copy(to);
    k.kind = s.kind;
    k.owner = s.owner;
    k.source = s.source;
    k.serial = s.serial;
    k.hit = hit;
    k.turned = s.turned;
    k.bounced = s.bounced;
  }
  /** The kinds whose way is drawn behind them. */
  const traced = (s) => s.kind === 'arc' || s.kind === 'ricochet' || s.kind === 'beamlet';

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
    const speed = s.vel.length(), at = (s.falls && leadTarget(s.pos, t.flight.position, t.flight.velocity, speed, _lead)) || t.flight.position;
    turnToward(s.vel, s.pos, at, s.turn * dt, speed);
  }

  const api = {
    max,
    activeCount: 0,
    strikes,
    spawn({ pos, vel, damage, owner, life, radius, clings = 0, kind = 'bolt', pierce = 1, damageKind = null, source = -1, side = null, target = null, turn = 0, seek = 0, leaps = 0, leap = 0, falloff = 0, bounces = 0, bounce = null, burst = 0, near = 0, feeds = -1, fill = 0, clearOf = null, pull = null, taper = null, muzzle = 0, twin = -1, fall = 0, falls = false, star = false, bundle = null, violet = false, drawn = 1 }) {
      const s = free.pop();
      if (!s) return false;
      s.serial++;
      s.active = true;
      s.pos.copy(pos);
      s.prev.copy(pos);
      s.vel.copy(vel);
      s.taper = taper;
      s.full = damage;
      s.muzzle = muzzle;
      s.fall = fall;
      s.pull = pull;
      s.flown = 0;
      s.damage = taper ? damage * taperAt(taper, 0) : damage;
      s.owner = owner;
      s.twin = twin;
      s.bundle = bundle;
      s.violet = violet;
      s.clings = clings;
      s.life = life;
      s.radius = radius;
      s.drawn = drawn;
      s.burst = burst;
      s.near = near;
      s.feeds = feeds;
      s.fill = fill;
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
      s.falls = falls;
      s.star = star;
      s.leaps = leaps;
      s.leap = leap;
      s.falloff = falloff;
      s.bounces = bounces;
      s.bounce = bounce;
      s.origin.copy(pos);
      s.turned = false;
      s.bounced = false;
      api.activeCount++;
      return true;
    },
    /** Pool slot `s` turned back at `at`: the strike ends there, and its way back starts there. */
    mark(s, at) {
      if (!traced(s)) return;
      strike(s, at, true);
      s.origin.copy(at);
      s.turned = true;
    },
    /** Pool slot `s` glancing off something at `at`: its leg ends there, and the next starts there. */
    bounce(s, at) {
      strike(s, at, true);
      s.origin.copy(at);
      s.bounced = true;
    },
    /** End pool slot `s`: `at` what stopped it, where (null: nothing did). */
    kill(s, at = null) {
      if (!s.active) return;
      if (traced(s)) strike(s, at ?? s.pos, at !== null);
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
          if (traced(s)) s.pos.addScaledVector(s.vel, Math.max(0, s.life + dt)); // drawn out to the end of its reach, not its last step
          api.kill(s);
          continue;
        }
        if (s.target) steer(s, dt);
        if (s.taper) {
          s.flown += s.muzzle * dt;
          s.damage = s.full * taperAt(s.taper, s.flown);
        }
        s.prev.copy(s.pos);
        s.pos.addScaledVector(s.vel, dt);
        if (s.pull) {
          s.pos.addScaledVector(s.pull, (dt * dt) / 2);
          s.vel.addScaledVector(s.pull, dt);
        }
        if (s.fall > 0) { // a shot over the ground between (see baseguns.js fallTo)
          s.pos.y -= (s.fall * dt * dt) / 2;
          s.vel.y -= s.fall * dt;
        }
      }
    },
    forEachActive(fn) {
      for (const s of slots) if (s.active) fn(s);
    },
  };
  return api;
}
