// Space events (docs/superpowers/specs/2026-12-23-space-events-design.md): for a while, a place in the sector does
// something to whoever is in it, everyone alike; everywhere else the fight goes on. A star corona's is the solar flare: a
// river of burning gas from its star right across the sector. Its course shows faintly first, then it lights at the star
// and the fire runs out along it, burns, and dies down. It is said once, in the comms, as it shows.
//
// The world draws whether its sector has one from a stream of its own and steps it; `sim.space` is what stands, read by
// the steering (ai.js), the view (render/spaceevents.js), the radar and the sound.
import { Quaternion, Vector3 } from 'three';

export const FLARE = Object.freeze({
  warn: 8,       // seconds its course shows, faint, before it lights
  radius: 180,   // of the river
  beside: 160,   // from you to its near edge as its course shows
  speed: 420,    // its front's, along the course, units a second
  last: 22,      // seconds from its lighting to its end…
  fade: 3,       // …the last of them dying down, harmless
  burn: 0.025,   // of a full shield and hull (and flesh) together, a second in it
  past: 1000,    // how far it runs on past the sector's middle
  clear: 45,     // a pilot steers this far off its edge
});

const FROM = 3;       // the first sector that can have an event
const ODDS = 2 / 3;   // of the sectors that can have one
const INTO = 6;       // seconds into its wave it comes
const AGAIN = 1;      // seconds before it looks for a course again, with none to be had
const CLEAR_OF_HULL = 40; // its edge stays this far off a capital ship
const REACH_PAST = 300;   // with a planet in its way it must still run this far on past you

const _to = new Vector3(), _at = new Vector3(), _side = new Vector3();
const _in = new Quaternion();

/**
 * The event of sector `number` in `environment`, of `waves` waves, from `rng`, or null: `{ kind, wave, hand }`, `wave`
 * one between its first and its last, `hand` the side of you it would rather pass on (1 or -1). The world asks only for
 * a sector with nothing else going on (see world.js `eventful`).
 */
export function drawSpaceEvent(rng, { number, environment, waves }) {
  if (environment !== 'corona' || number < FROM || waves < 3 || !rng.chance(ODDS)) return null;
  return { kind: 'flare', wave: rng.int(1, waves - 2), hand: rng.chance(0.5) ? 1 : -1 };
}

/** A drawn event as `sim.space` holds it: `phase` goes 'idle', 'warn' (its course shows), 'on', 'over', `t` seconds into each but the first. */
export const spaceEvent = (drawn) => ({ ...drawn, phase: 'idle', wait: INTO, t: 0, from: new Vector3(), dir: new Vector3(), length: 0, front: 0 });

/** Whether event `e` (or null) is to be seen: foretold or there. */
export const shows = (e) => e?.phase === 'warn' || e?.phase === 'on';

/** How far `pos` is out from flare `e`'s middle line; Infinity short of its star or more than `end` along it. `out`, if given, takes the way out. */
export function offCourse(e, pos, end = e.length, out = null) {
  _to.copy(pos).sub(e.from);
  const along = _to.dot(e.dir);
  if (along < 0 || along > end) return Infinity;
  _to.addScaledVector(e.dir, -along);
  out?.copy(_to);
  return _to.length();
}

/** Whether event `e` (or null) burns at `pos`. */
export const burnsAt = (e, pos) => e?.phase === 'on' && e.t < FLARE.last - FLARE.fade && offCourse(e, pos, e.front) < FLARE.radius;

/** Where `at` lies from the cockpit of a ship at `flight`, in a pilot's words. */
export function sideWord(flight, at) {
  const { x, y, z } = _at.copy(at).sub(flight.position).applyQuaternion(_in.copy(flight.quaternion).invert());
  const most = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
  if (most === Math.abs(x)) return x < 0 ? 'left side' : 'right side';
  if (most === Math.abs(y)) return y > 0 ? 'above' : 'below';
  return z < 0 ? 'ahead' : 'behind';
}

/**
 * The event's life in the world. `star` (`{ pos, radius }`) and `bodies` are the sector's; `solids(each)` calls
 * `each(center, extent)` for every solid of the capital ships here; `burn(ship, share, dir)` takes a `share` of all it
 * has off a ship, the heat blowing along `dir`; `say(text)` puts its line in the comms.
 */
export function createSpaceEvents({ sim, star, bodies, solids, burn, say }) {
  /** Lay `e`'s course past `at`, its near edge FLARE.beside to its `hand`; false with no room for it there. */
  function lay(e, at, hand) {
    const off = FLARE.radius + FLARE.beside;
    _to.copy(at).sub(star.pos);
    const far = _to.length();
    if (far <= off * 1.1) return false; // you are too near the star for a course beside you
    _to.divideScalar(far);
    _side.set(-_to.z, 0, _to.x).normalize(); // level, across the way from the star to you
    const sin = off / far;
    e.dir.copy(_to).multiplyScalar(Math.sqrt(1 - sin * sin)).addScaledVector(_side, hand * sin);
    e.from.copy(star.pos).addScaledVector(e.dir, star.radius);
    e.length = FLARE.past - e.from.dot(e.dir);
    for (const b of bodies) { // it ends at a planet in its way
      if (b.kind === 'star') continue;
      const along = _to.copy(b.pos).sub(e.from).dot(e.dir), out = offCourse(e, b.pos, Infinity);
      if (out < b.radius) e.length = Math.min(e.length, along - Math.sqrt(b.radius ** 2 - out ** 2));
    }
    if (e.length < _to.copy(at).sub(e.from).dot(e.dir) + REACH_PAST) return false;
    let free = true;
    solids((center, extent) => { free &&= offCourse(e, center) > FLARE.radius + CLEAR_OF_HULL + extent; });
    return free;
  }

  /** `e` begins to show beside you, on its own hand if there is room, else the other; false with room on neither. */
  function come(e) {
    const { flight } = sim.player;
    if (!lay(e, flight.position, e.hand) && !lay(e, flight.position, -e.hand)) return false;
    e.phase = 'warn';
    const along = _to.copy(flight.position).sub(e.from).dot(e.dir); // where it goes by you
    say(`Flare coming off the star, ${sideWord(flight, _at.copy(e.from).addScaledVector(e.dir, along))}. Stay clear of it.`);
    return true;
  }

  const singe = (ships, e, dt) => {
    for (const s of ships) if (s.alive && !s.mount && burnsAt(e, s.flight.position)) burn(s, FLARE.burn * dt, e.dir);
  };

  return {
    /** Once a step, while `sim.space` stands. */
    step(dt) {
      const e = sim.space;
      if (e.phase === 'over') return;
      if (e.phase === 'idle') {
        if (sim.phase !== 'wave' || sim.waveIndex !== e.wave || !sim.player.alive || sim.player.landing) return;
        e.wait -= dt;
        if (e.wait <= 0 && !come(e)) e.wait = AGAIN;
        return;
      }
      e.t += dt;
      if (e.phase === 'warn') {
        if (e.t < FLARE.warn) return;
        e.phase = 'on';
        e.t = 0;
      } else if (e.t >= FLARE.last) {
        e.phase = 'over';
        return;
      }
      e.front = Math.min(e.length, e.front + FLARE.speed * dt);
      if (burnsAt(e, sim.player.flight.position) && sim.player.alive) burn(sim.player, FLARE.burn * dt, e.dir);
      singe(sim.enemies, e, dt);
      singe(sim.wing, e, dt);
      singe(sim.freighters, e, dt);
    },
    /** A flare now, beside you (debug): false with one showing, or no room for it. */
    call() {
      if (shows(sim.space)) return false;
      const e = spaceEvent({ kind: 'flare', wave: sim.waveIndex, hand: 1 });
      if (!come(e)) return false;
      sim.space = e;
      return true;
    },
  };
}
