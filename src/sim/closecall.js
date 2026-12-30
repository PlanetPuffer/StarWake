// Close calls (space events design §3): passing just off a hull without touching it gives back a little boost. Only
// yours: nothing else gets one, and your own wing flying about you is none. The world makes this once and steps it after every ship has flown and been pushed out
// of what it met, so contact reads as contact.
//
// A thing is one record however much of it is near: a derelict's spheres (`whole`), a site's (`structure`), a capital
// ship's hull and parts, a boss and its parts. It is passed once it draws away from its closest approach, and pays
// CLOSE.clean seconds later if you never touched it, at CLOSE.gap or less and fast enough as you were nearest.
import { Vector3 } from 'three';
import { bodily, nearHull, riding, shipGap, shotRadius, solidContact } from './boss.js';
import { rightOf } from './flight.js';
import { arriving } from './hyperspace.js';
import { solidGap } from './solids.js';

/** What `s` is part of: a part on its mount is its host's. */
const thingOf = (s) => (riding(s) ? s.mount.host : s);

export const CLOSE = { // not frozen: tests/tools/closecalls.mjs turns the reward off to compare
  gap: 8,       // units off a hull, at most
  clean: 0.35,  // seconds after passing in which a touch still undoes it
  rock: 6,      // the smallest rock that counts (by radius)
  speed: 1.3,   // of your cruising speed, past a rock, a hulk or a capital ship
  closing: 100, // units a second, past a ship
  back: 15,     // boost given back
  again: 20,    // seconds before the same thing pays again
  apart: 0.8,   // seconds between any two
};
const REACH = 30;   // units out from your hull a thing is watched
const AWAY = 0.5;   // units a thing must close before, and open after, its closest for that to be a pass
const TOUCH = 0.1;  // a gap this small is contact: the push out of a hull leaves none

/**
 * `sim`'s close calls: `step()` once a step. `ride` is how much of a ship's radius bumps a hull (world.js
 * COLLIDE_SCALE); `params` the player's flight numbers as they stand; `obstacleGrid` the rocks, hulks and props.
 */
export function createCloseCalls({ sim, player, obstacleGrid, params, ride, emit }) {
  const tracks = new Map(); // thing → its record while it is near
  const paid = new WeakMap(); // thing → { at, serial } of its last
  const near = [], homing = [];
  const met = new Set(); // what you touched this step, as the world says it (see touched)
  const _v = new Vector3(), _n = new Vector3(), _right = new Vector3();
  let lastPaid = -Infinity, pass = 0;

  /** The record of `key` for this step, a new one when it was not near (or `serial` says the slot holds another). */
  function seen(key, kind, serial = 0) {
    let r = tracks.get(key);
    if (!r || r.serial !== serial) {
      r = { kind, serial, pass: 0, gap: Infinity, high: -Infinity, min: Infinity, came: false, quick: false, due: null, done: false, side: 0, part: null, ship: null };
      tracks.set(key, r);
    }
    if (r.pass !== pass) {
      r.pass = pass;
      r.gap = Infinity;
    }
    return r;
  }

  /** `gap` off `key` this step, by `part` (a sphere with `pos`) or `ship` (with a hull or not), `vel` what it flies at. */
  function note(key, kind, gap, part, ship, serial) {
    const r = seen(key, kind, serial);
    if (gap >= r.gap) return;
    r.gap = gap;
    r.part = part;
    r.ship = ship;
  }

  /** `s` noted while its hull is within `reach` of yours, as a `kind`; a part on its mount is part of what carries it. */
  function watchShip(s, reach, kind) {
    const at = player.flight.position;
    if (s.hull ? !nearHull(s, at, reach) : at.distanceTo(s.flight.position) - s.radius * ride > reach) return;
    note(thingOf(s), kind, shipGap(s, at, ride) - player.radius * ride, null, s);
  }

  /** How far to the right of you (1) or left (-1) what `r` passes by lies. */
  function sideOf(r) {
    const at = player.flight.position;
    if (r.ship?.hull) {
      let best = Infinity;
      for (const solid of r.ship.hull.solids) {
        const gap = solidContact(r.ship, solid, at, _n, best);
        if (gap < best) {
          best = gap;
          _v.copy(_n).negate(); // the way out of it points back at you
        }
      }
    } else _v.copy(r.part ? r.part.pos : r.ship.flight.position).sub(at).normalize();
    return _v.dot(rightOf(player.flight.quaternion, _right));
  }

  /** Whether you go fast enough past `r` for it to count. */
  function quick(r) {
    if (r.kind === 'missile') return true;
    const v = player.flight.velocity;
    if (r.kind !== 'ship') return v.length() >= CLOSE.speed * params.maxSpeed;
    return _v.copy(v).sub(r.ship.flight.velocity).length() >= CLOSE.closing;
  }

  /** Whether what `r` watches is done with you: a missile only once it flies away, not while you draw it out. */
  function gone(r) {
    return r.kind !== 'missile' || _v.copy(r.part.pos).sub(player.flight.position).dot(r.part.vel) > 0;
  }

  function watch() {
    const at = player.flight.position, own = player.radius * ride, reach = player.radius + REACH;
    near.length = 0;
    obstacleGrid.query(at, reach, near);
    for (const o of near) {
      if (!o.alive || (o.hp !== Infinity && !o.structure && o.radius < CLOSE.rock)) continue;
      const gap = (o.box ? solidGap(o.box, at) : at.distanceTo(o.pos) - o.radius) - own;
      if (gap <= REACH) note(o.structure ?? o.whole ?? o, 'rock', gap, o, null);
    }
    for (const e of sim.enemies) if (e.alive && !e.hidden && !e.grounded && !arriving(e) && bodily(e)) watchShip(e, reach, sim.solidHulls.includes(thingOf(e)) ? 'hull' : 'ship');
    for (const f of sim.freighters) if (f.alive && !arriving(f)) watchShip(f, reach, 'ship');
    for (const cap of sim.solidHulls) watchShip(cap, reach, 'hull');
    if (sim.station?.alive) watchShip(sim.station, reach, 'hull');
    for (const o of sim.ordnance.homingOn(player, homing)) { // watched from when it comes near, whatever it does after
      if (o.kind === 'missile' && at.distanceTo(o.pos) - player.radius <= REACH) seen(o, 'missile', o.serial);
    }
    for (const [o, r] of tracks) { // a missile that was after you is watched on, though it has lost you
      if (r.kind !== 'missile' || !o.active || o.serial !== r.serial) continue;
      const gap = at.distanceTo(o.pos) - shotRadius(player); // it meets all of what a shot meets of you (see collideOrdnance)
      if (gap <= REACH) note(o, 'missile', gap, o, null, r.serial);
    }
  }

  function settle(key, r) {
    const last = paid.get(key);
    r.due = null;
    r.done = true;
    if (sim.time - lastPaid < CLOSE.apart || (last && last.serial === r.serial && sim.time - last.at < CLOSE.again)) return;
    lastPaid = sim.time;
    paid.set(key, { at: sim.time, serial: r.serial });
    const f = player.flight, was = f.boost;
    f.boost = Math.min(params.boostMax, was + CLOSE.back);
    emit({ type: 'closeCall', kind: r.kind, side: r.side, back: f.boost - was });
  }

  return {
    /**
     * You and `s` (a ship, or a missile) met this step: asked of the world where its own reach is not the hull's
     * (a ship that hurts you just short of touching, a boss with no hull, a ram, a missile going off on you).
     */
    touched(s) {
      met.add(thingOf(s));
    },
    step() {
      if (!player.alive || player.landing) {
        tracks.clear();
        met.clear();
        return;
      }
      pass++;
      watch();
      for (const [key, r] of tracks) {
        const here = r.pass === pass && r.gap !== Infinity;
        if (met.has(key) || (here && r.gap <= TOUCH)) {
          r.done = true;
          r.due = null;
        }
        if (here) {
          if (!r.done && r.due === null) {
            if (r.gap < r.min) {
              r.min = r.gap;
              r.came = r.high - r.gap >= AWAY; // you closed on it: what only appeared beside you counts for nothing
              r.quick = quick(r);
              if (r.gap <= CLOSE.gap) r.side = sideOf(r);
            } else if (r.came && r.min <= CLOSE.gap && r.quick && r.gap > r.min + AWAY && gone(r)) r.due = sim.time + CLOSE.clean;
          }
          r.high = Math.max(r.high, r.gap);
        }
        if (r.due !== null && sim.time >= r.due - 1e-9) settle(key, r);
        if (!here && r.due === null) tracks.delete(key); // gone, or far off
      }
      met.clear();
    },
  };
}
