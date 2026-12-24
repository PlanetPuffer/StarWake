// Space events (docs/superpowers/specs/2026-12-23-space-events-design.md): for a while, a place in the sector does
// something to whoever is in it, everyone alike; everywhere else the fight goes on. It is said once, in the comms, as it
// shows. Either is a stretch `length` long from `from` along `dir`:
// - a solar flare, a river of burning gas from its star right across the sector. Its course shows
//   faintly first, then it lights at the star and the fire runs out along it, burns, and dies down;
// - a comet, a lump of ice (`from`) with a trail streaming back from
//   it, in which boost is free. The lump is a rock to all that meets it, and breaks the lesser ones in its way.
//
// The world draws whether its sector has one from a stream of its own and steps it; `sim.space` is what stands, read by
// the steering (ai.js), the view (render/spaceevents.js), the radar and the sound.
import { Quaternion, Vector3 } from 'three';
import { forwardOf, upOf } from './flight.js';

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

export const COMET = { // not frozen: tests/tools/spaceevents.mjs sets its numbers to try others
  warn: 8,      // seconds it is seen coming before it is beside you
  speed: 80,    // units a second
  radius: 45,   // of the lump
  tail: 1600,   // the trail's length behind it…
  near: 100,    // …its radius at the lump
  far: 200,     // …and at its end
  beside: 230,  // from you to its course, on one side of the way you fly
};

const SKIES = ['corona', 'belt', 'wrecks', 'ringed']; // the environments one may come to: in a nebula's fog neither is seen in time
const FROM = 3;       // the first sector that can have an event
// The odds of one in a sector that can have one: a navy's pilot flies fewer of those (battles, duels, objectives, rival
// flights, distress calls), a pilot of the Bloom the most, and a run is to meet as many whoever flies it. A dead ship (see
// deadship.js ODDS) takes some of them first, which these make up for.
const ODDS = Object.freeze({ navy: 0.58, none: 0.36, bloom: 0.225 });
const FLARE_ELSEWHERE = 0.28; // of the events outside a star corona, those that are a flare: every sector has its star
export const TWISTS_APART = Object.freeze(['ion', 'bounty']); // the twists it never joins: a weather of its own, and an ace come for you
const INTO = 6;       // seconds into its wave it comes
const AGAIN = 1;      // seconds before it looks for a course again, with none to be had
const CLEAR_OF_HULL = 40; // its edge stays this far off a capital ship
const REACH_PAST = 300;   // with a planet in its way it must still run this far on past you
const SIDES = [0, 1, 0.25, -0.25, 0.75, -0.75, 0.5, -0.5]; // where a comet may pass, tried in turn for room: half turns round the way you fly, from its own hand…
const SLANTS = 12;        // …each at this many slants
const CLIMB = 0.2;        // how far off straight towards you it would rather come, either way (radians)

const _up = new Vector3(0, 1, 0), STILL = new Vector3();
const _to = new Vector3(), _at = new Vector3(), _side = new Vector3();
const _in = new Quaternion();

/**
 * The event of sector `number` in `environment`, of `waves` waves, flown for `side` (null: none), from `rng`, or null:
 * `{ kind, wave, hand, climb }`, `wave` one between its first and its last, `hand` the side of you it would rather pass
 * on (1 or -1), `climb` how far off straight towards you a comet would come. A corona's is always a flare. The world
 * asks only for a sector with nothing else going on (see world.js `eventful`).
 */
export function drawSpaceEvent(rng, { number, environment, waves, side }) {
  const odds = side === 'bloom' ? ODDS.bloom : side ? ODDS.navy : ODDS.none;
  if (!SKIES.includes(environment) || number < FROM || waves < 3 || !rng.chance(odds)) return null;
  const wave = rng.int(1, waves - 2), hand = rng.chance(0.5) ? 1 : -1, flare = rng.chance(FLARE_ELSEWHERE) || environment === 'corona';
  return { kind: flare ? 'flare' : 'comet', wave, hand, climb: rng.range(-CLIMB, CLIMB) };
}

/** A drawn event as `sim.space` holds it: `phase` goes 'idle', 'warn' (its course shows), 'on', 'over', `t` seconds into each but the first. */
export const spaceEvent = (drawn) => ({ ...drawn, phase: 'idle', wait: INTO, t: 0, from: new Vector3(), dir: new Vector3(), length: 0, front: 0 });

/** Whether event `e` (or null) is to be seen: foretold or there. */
export const shows = (e) => e?.phase === 'warn' || e?.phase === 'on';

/** How far `pos` is out from event `e`'s middle line; Infinity short of its start or more than `end` along it. `out`, if given, takes the way out. */
export function offCourse(e, pos, end = e.length, out = null) {
  _to.copy(pos).sub(e.from);
  const along = _to.dot(e.dir);
  if (along < 0 || along > end) return Infinity;
  _to.addScaledVector(e.dir, -along);
  out?.copy(_to);
  return _to.length();
}

/** How far out from its middle line event `e` reaches, `share` of the way along it. */
export const halfWidth = (e, share) => (e.kind === 'flare' ? FLARE.radius : COMET.near + (COMET.far - COMET.near) * share);

/** Whether boost is free at `pos`: in the trail of comet `e` (or null, or a flare). */
export function freeAt(e, pos) {
  if (e?.kind !== 'comet' || !shows(e)) return false;
  const off = offCourse(e, pos);
  return off < COMET.far && off < halfWidth(e, _at.copy(pos).sub(e.from).dot(e.dir) / e.length);
}

/** Whether event `e` (or null) burns at `pos`. */
export const burnsAt = (e, pos) => e?.kind === 'flare' && e.phase === 'on' && e.t < FLARE.last - FLARE.fade && offCourse(e, pos, e.front) < FLARE.radius;

/** How near the lump of comet `e`, where it shows, comes in `seconds` to what is at `center` and goes on at `velocity`. */
function nearest(e, center, velocity, seconds) {
  _side.copy(e.dir).multiplyScalar(-COMET.speed).sub(velocity); // as that sees it come
  _to.copy(center).sub(e.from);
  return _to.addScaledVector(_side, -Math.min(seconds, Math.max(0, _to.dot(_side) / _side.lengthSq()))).length();
}

/** The boost of ship `s` in a trail for `dt`: its gauge fills at its own rate at once, and as fast while it boosts. */
function refill({ flight: f, params: p }, dt) {
  f.refillTimer = 0;
  if (f.boosting) f.boost = Math.min(p.boostMax, f.boost + (p.boostDrain + p.boostRefill) * dt);
}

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
 * `each(center, extent, velocity)` for every solid of the capital ships here, under way; `hulks` are the derelicts'
 * (`{ pos, radius }`), which a comet keeps clear of and a flare harms nothing by crossing; `burn(ship, share)` takes a
 * `share` of all it has off a ship; `rocks` is the world's list of what is solid as a rock is and under way, `plough(rock)`
 * has it break what it meets and find its new place; `say(text)` puts its line in the comms.
 */
export function createSpaceEvents({ sim, star, bodies, solids, hulks, burn, rocks, plough, say }) {
  /** Lay flare `e`'s course past `at`, its near edge FLARE.beside to its `hand`; false with no room for it there. */
  function layFlare(e, at, hand) {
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
      const along = _to.copy(b.pos).sub(e.from).dot(e.dir), out = offCourse(e, b.pos, Infinity), reach = b.radius + FLARE.radius;
      if (out < reach) e.length = Math.min(e.length, along - Math.sqrt(reach ** 2 - out ** 2));
    }
    if (e.length < _to.copy(at).sub(e.from).dot(e.dir) + REACH_PAST) return false;
    let free = true;
    solids((center, extent) => { free &&= offCourse(e, center) > FLARE.radius + CLEAR_OF_HULL + extent; });
    return free;
  }

  /**
   * Lay comet `e` past `at` with its course COMET.beside to one side of the way you fly, coming towards you: flown
   * straight on, at any speed, you never meet it. With something in its way there it comes at another slant, else on
   * another side. False with no room for it.
   */
  function layComet(e, at) {
    const { quaternion } = sim.player.flight, past = sim.plan.arena + COMET.tail; // its trail's end leaves the arena with its lump this far on
    const ahead = forwardOf(quaternion, new Vector3()), up = upOf(quaternion, new Vector3()), toward = new Vector3(), by = new Vector3();
    e.length = COMET.tail;
    for (let k = 0; k < SIDES.length * SLANTS; k++) {
      toward.crossVectors(ahead, up).multiplyScalar(e.hand).applyAxisAngle(ahead, SIDES[Math.floor(k / SLANTS)] * Math.PI);
      by.copy(at).addScaledVector(toward, COMET.beside);
      e.dir.copy(ahead).applyAxisAngle(toward, e.climb + ((k % SLANTS) * 2 * Math.PI) / SLANTS); // against the way it flies, in the plane by your side
      const start = by.dot(e.dir) + COMET.warn * COMET.speed;
      e.from.copy(by).addScaledVector(e.dir, -past - by.dot(e.dir)); // looked over from its last place back to its trail's end as it shows
      const way = past + start + COMET.tail;
      let free = bodies.every((b) => offCourse(e, b.pos, way) > b.harm + COMET.far);
      e.from.addScaledVector(e.dir, past + start); // where it shows
      const clear = (center, extent, velocity) => { free &&= nearest(e, center, velocity, (past + start) / COMET.speed) > COMET.radius + CLEAR_OF_HULL + extent; };
      solids(clear);
      for (const h of hulks) clear(h.pos, h.radius, STILL);
      if (free) return true;
    }
    return false;
  }

  /** `e` begins to show beside you; false with no room for it. */
  function come(e) {
    const { flight } = sim.player;
    if (e.kind === 'comet' ? !layComet(e, flight.position) : !layFlare(e, flight.position, e.hand) && !layFlare(e, flight.position, -e.hand)) return false;
    e.phase = 'warn';
    const by = _at.copy(e.from).addScaledVector(e.dir, _to.copy(flight.position).sub(e.from).dot(e.dir)); // where it goes by you
    const side = sideWord(flight, by);
    if (e.kind === 'flare') say(`Flare coming off the star, ${side}. Stay clear of it.`);
    else {
      e.rock = { pos: e.from, velocity: e.dir.clone().multiplyScalar(-COMET.speed), radius: COMET.radius, hp: Infinity, hpMax: Infinity, alive: true };
      rocks.push(e.rock);
      say(`Comet passing, ${side}. Boost is free in its trail.`);
    }
    return true;
  }

  /** `each(ship)` for everyone flying here. */
  function everyone(each) {
    if (sim.player.alive) each(sim.player);
    for (const ships of [sim.enemies, sim.wing, sim.freighters]) for (const s of ships) if (s.alive && !s.mount) each(s);
  }

  function stepFlare(e, dt) {
    if (e.phase === 'warn') {
      if (e.t < FLARE.warn) return;
      e.phase = 'on';
      e.t = 0;
    } else if (e.t >= FLARE.last) {
      e.phase = 'over';
      return;
    }
    e.front = Math.min(e.length, e.front + FLARE.speed * dt);
    everyone((s) => { if (burnsAt(e, s.flight.position)) burn(s, FLARE.burn * dt); });
  }

  function stepComet(e, dt) {
    e.from.addScaledVector(e.rock.velocity, dt);
    if (e.phase === 'warn' && e.t >= COMET.warn) e.phase = 'on';
    plough(e.rock);
    everyone((s) => { if (freeAt(e, s.flight.position)) refill(s, dt); });
    if (e.from.dot(e.dir) >= -(sim.plan.arena + COMET.tail)) return;
    e.phase = 'over'; // the last of its trail is out of the arena
    rocks.splice(rocks.indexOf(e.rock), 1);
    e.rock = null;
  }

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
      if (e.kind === 'flare') stepFlare(e, dt);
      else stepComet(e, dt);
    },
    /** One now, beside you (debug): of the kind the sector drew, with none drawn a corona's flare, or a comet anywhere else; false with one showing, or no room for it. */
    call() {
      if (shows(sim.space)) return false;
      const e = spaceEvent({ kind: sim.space?.kind ?? (sim.plan.environment === 'corona' ? 'flare' : 'comet'), wave: sim.waveIndex, hand: 1, climb: 0 });
      if (!come(e)) return false;
      sim.space = e;
      return true;
    },
  };
}
