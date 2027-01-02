// Flying at your base (docs/superpowers/specs/2026-12-25-home-planet-design.md §3 and §7). Off it, at the start of a run and after a
// visit: your ship rolls off the strip, flies over and round the city for as long as you like, climbs into the clouds, comes out in
// space over the planet, and boosts away. Into it, on a visit: from out over the drop, in line with the strip, whose end takes you in
// as a bay does (landing.js). No sector is under way: nothing here touches the run, and nothing can hurt you. What stands in the way
// turns you aside or lifts you. Hands off, it goes by itself. Your ship's flight is stepped by this alone; main.js shows it and makes what comes next.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { STANDS, STAND_X, STRIP, STRIP_END } from '../gen/baseplan.js';
import { homePlan } from '../gen/homesystem.js';
import { SAT_PLANS } from '../gen/satplan.js';
import { hullGap, hullOf } from './boss.js';
import { ATMOSPHERE, forwardOf, stepAtmosphere, stepFlight, steerTo } from './flight.js';
import { GLIDE_TIME, LAND_SPEED, bayCrossed, startGlide, stepGlide } from './landing.js';
import { LIGHT } from './takeoffbeats.js';

const DEG = Math.PI / 180;
export const TAKEOFF = Object.freeze({
  light: LIGHT, roll: 8.5, throttled: 17, // s the engines take to light, then u/s² along the strip, and with your throttle up
  hold: 0.3,          // s Boost is held on the strip to go at once…
  dash: 0.9, dashRoll: 150, // …s of that before the jump takes you, u/s² of it
  out: 1.4,           // s straight on off the strip before the ship by itself comes round over the city
  climb: [15 * DEG, 42 * DEG], low: 9, near: 320, turn: 0.8, // how steeply it climbs by itself: low for the city to be seen, for `low` s or till it is `near` the tower, then up; and rad/s it comes round
  idle: 25,           // s with no hand on the controls, once you have steered, before it climbs by itself: a glide right across the land and back
  haze: 505, cloud: 560, // heights: the cloud closes round you, and has you
  inCloud: 1.4,       // s in it at least…
  waits: 5,           // …and at most for what is over it to be made ready a little at a time: then at once (main.js)
  edge: [1300, 1700], // units from the tower, out past the outposts: the ship begins to come round, and is brought round whatever you hold
  gather: 2,          // s Boost is held in space to jump
  alone: 7,           // s in space with no hand on the controls before it boosts by itself
  clearing: 1.6,      // s the cloud takes to leave you in space
});
/** A visit's way in, to TAKEOFF's hold. */
export const COMING = Object.freeze({
  from: Object.freeze([STAND_X + 700, STANDS + 70, STRIP.z]), // where the tunnel opens, in line with the strip
  hands: 3,           // s with no hand on the controls before the ship brings itself in
  gate: [280, 60],    // units before the strip's end, and over it, that it comes round to when it is not in line…
  line: 0.6, turn: 1.3, // …the share of the way out it may be off the line and still be in it; rad/s it comes round
  edge: [1300, 1800], // as TAKEOFF's, but brought round farther out
  ceiling: [430, 500], // heights: no more climbing past the first, and down from the second: the clouds are the way out
  rush: 650, slowest: 0.4, quick: 2, // Boost held in line: units a second to the strip's end, s at least, and how much quicker the glide is
});
const STANDING = Object.freeze({ flight: { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3() } }); // what a bay is part of: here it stands still
/** The strip's end as a bay (gen/capitalplan.js) for a ship of `radius`: open to the drop, its deck where the ship stands, nose out. */
export const stripBay = (radius) => ({ center: [STAND_X, STANDS - radius + 22, STRIP.z], half: [STRIP_END - STAND_X, 22, 22], open: [1, 0, 0] });

/** The planet in the space over it, below and before you as you come out: its middle, its radius, and how near it you may fly. */
export const BELOW = Object.freeze({ pos: Object.freeze([-700, -2250, -1300]), radius: 2000, near: 160 });

/** The seed of that space, the same every time. */
export const SPACE_OVER = 11;
/**
 * Your satellite there (gen/satplan.js): `way` to it as you come out, ahead and to the right, and how far off, `far` and `each` unit of its radius:
 * a fifth of the view high at level I, a third at IV, and some 60 units clear of the way you boost off. Not where it is over Cairn in an attack
 * (basespace.js SAT_STANDS): you come out so high that it would be far under your bow, out of sight. `clear`: units your hull keeps off its own.
 */
const SAT = { way: new Vector3(0.36, 0.07, -0.93).normalize(), far: 170, each: 2.7, clear: 5 };
/** The satellite `sat` ({ level, broken }) in that space for a ship of `radius`: where it `stands` ({ place, up, faces }, as SAT_STANDS), its `body` (its hull where it is: boss.js) and that as what is flown round, `solid`. */
function satOver(sat, radius) {
  const plan = SAT_PLANS[sat.level - 1], place = SAT.way.clone().multiplyScalar(SAT.far + SAT.each * plan.radius), up = new Vector3(...BELOW.pos).negate().normalize();
  const faces = place.clone().negate().projectOnPlane(up).normalize(), pad = radius + SAT.clear, p = new Vector3();
  const body = { plan, hull: hullOf(plan), flight: { position: place, quaternion: new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(place, place.clone().add(faces), up)) } };
  return { sat, stands: { place, up, faces }, body, solid: { clear: (x, y, z) => p.set(x, y, z).distanceTo(place) > body.hull.reach + pad || hullGap(body, p, pad) === Infinity } };
}
/**
 * `sim` (world.js's, bare) with the system your base lies in about it, for the eye alone (gen/homesystem.js): its planet below, the giant
 * that goes round with, and the sun where it stands at `hour`. Its own steps read none of it. `sat`: your satellite there, as
 * the base has it (satOver), or none.
 */
export function spaceOver(sim, hour = 12, sat = null) {
  sim.plan = { ...homePlan(sim.plan, BELOW.pos, BELOW.radius, hour), wrecks: [], clouds: [], fog: null };
  sim.satOver = sat ? satOver(sat, sim.player.radius) : null;
  return sim;
}

const LEAST = 0.42; // the least throttle in the air: over the stall, whatever the ship
const LOOKS = Object.freeze([12, 24, 38, 55, 75, 100, 130].map((deg) => deg * DEG)); // how far aside a way round is looked for…
const ROUND = Object.freeze([0, 1, -1, 2, -2, 3, -3, 4].map((k) => (k * Math.PI) / 4)); // …and which side: up first, down last
const STRIDE = 3; // units between the places looked at on the way
/**
 * A ship that has got no farther than `room` from where it was in `after` s turns up out of it for `lift` s; in `held` s it is
 * taken `back` units the way it came, at `speed` u/s: that was open. With no way back it is lifted, through what holds it.
 */
const SNAG = { room: 4, after: 0.25, lift: 1.2, held: 0.7, back: 18, speed: 20 };
const TRAIL = 600; // steps the way it came is kept for
const SPACE_EDGE = [900, 1500]; // as TAKEOFF's edge, once in space
const DIVE = -0.2, OUTWARD = 2.4; // past the edge: the steepest dive left to you, and how far from home (rad) an aim is before its side is kept
const EASE = 3.2; // rad/s the way round is taken up and let go at
const UP = new Vector3(0, 1, 0);
const smooth = (v, from, to) => { const t = Math.min(1, Math.max(0, (v - from) / (to - from))); return t * t * (3 - 2 * t); };
const _q = new Quaternion(), _a = new Vector3(), _b = new Vector3(), _way = new Vector3(), _level = new Vector3();

/** `dir` turned toward `to` by at most `angle`, in place. */
function turned(dir, to, angle) {
  const off = dir.angleTo(to);
  if (off <= angle || off < 1e-6) return dir.copy(to);
  _a.crossVectors(dir, to);
  if (_a.lengthSq() < 1e-10) { // straight behind: round level, or, up or down, any way
    _a.copy(UP).addScaledVector(dir, -dir.y);
    if (_a.lengthSq() < 1e-6) _a.set(1, 0, 0);
  }
  return dir.applyQuaternion(_q.setFromAxisAngle(_a.normalize(), angle)).normalize();
}

/**
 * The take-off of the ship `flight` (flight.js's state, stood on the strip and changed in place), by its numbers `params`.
 * `solids()`: what it must keep clear of (basesolids.js), or null while there is nothing to say yet. `coming`: the ship's radius,
 * for a visit's way in instead, from COMING.from, where it is put.
 */
export function createTakeoff({ flight: f, params, solids = () => null, coming = null }) {
  const bay = coming === null ? null : stripBay(coming), mouth = bay && new Vector3(STRIP_END, bay.center[1], STRIP.z);
  if (bay) {
    f.position.set(...COMING.from);
    f.quaternion.setFromRotationMatrix(new Matrix4().lookAt(f.position, mouth, UP));
  }
  const deck = f.position.y, course = forwardOf(f.quaternion, new Vector3()), way = new Vector3(), lead = new Vector3();
  let landing = null; // the glide to the deck (landing.js startGlide), once the strip has you
  let phase = bay ? 'coming' : 'strip', t = 0, held = 0, idle = 0, steered = false, speed = 0, gathered = 0, pressed = true, leading = false, bend = 0;
  let hung = null; // what hangs in the space over it (satOver's `solid`), or nothing
  let side = 0; // which way round it is being brought home: 1, -1, or 0 for neither yet
  let still = 0, rising = 0, out = 0; // s it has got nowhere; s it still turns up for; units it is still to be taken out of there
  const spot = new Vector3(), trail = new Float32Array(TRAIL * 3); // where it was when it last got anywhere; and at each step, round and round…
  let last = 0, kept = 0; // …the last of them, and how many there are
  f.velocity.copy(course).multiplyScalar(bay ? params.maxSpeed : 0);
  f.throttle = bay ? 1 : 0;

  function enter(next) {
    phase = next;
    t = 0;
  }

  /** How far off the mouth is that `dir` goes into, or Infinity. */
  function inward(dir) {
    if (!bay || dir.x >= -0.1) return Infinity;
    const d = (STRIP_END - f.position.x) / dir.x, off = (v, i) => Math.abs(v - bay.center[i]) < bay.half[i];
    return d > 0 && off(f.position.y + dir.y * d, 1) && off(f.position.z + dir.z * d, 2) ? d : Infinity;
  }

  /** How far off the first thing in the way along `dir` is, up to `reach`. */
  function open(ground, dir, reach) {
    const { x, y, z } = f.position;
    reach = Math.min(reach, inward(dir)); // what is past the mouth is not flown to
    for (let d = STRIDE; d <= reach; d += STRIDE) if (!ground.clear(x + dir.x * d, y + dir.y * d, z + dir.z * d)) return d;
    return Infinity;
  }

  /** `dir`, or the way nearest it with nothing in it; how far off what stands in `dir` is goes to `near`. */
  function wayRound(ground, dir, reach, out) {
    out.copy(dir);
    const near = open(ground, dir, reach);
    if (near === Infinity) return near;
    _level.crossVectors(dir, UP);
    if (_level.lengthSq() < 1e-6) _level.set(1, 0, 0);
    _level.normalize();
    let best = null, far = near;
    for (const off of LOOKS) {
      for (const round of ROUND) { // the axis it is turned about lies across it: `round` 0 turns it up
        _b.copy(_level).applyAxisAngle(dir, round);
        _way.copy(dir).applyAxisAngle(_b, off);
        const d = open(ground, _way, reach);
        if (d === Infinity) { out.copy(_way); return near; }
        if (d > far + STRIDE) { far = d; best = (best ?? new Vector3()).copy(_way); }
      }
    }
    out.copy(best ?? UP); // no way is clear all along: the longest
    return near;
  }

  /**
   * `dir` brought home `k` of the way, in place: its heading round level, and a dive steeper than DIVE eased, each by itself, so that
   * no aim is taken through straight down or up. Aimed straight out, it goes on round the side it is on.
   */
  function homeward(dir, k) {
    const { position: { x, z }, velocity: v } = f, steep = Math.hypot(dir.x, dir.z) < 1e-3;
    const heading = steep ? Math.atan2(v.z, v.x) : Math.atan2(dir.z, dir.x), climb = Math.asin(Math.min(1, Math.max(-1, dir.y)));
    let off = Math.atan2(-z, -x) - heading;
    off -= 2 * Math.PI * Math.round(off / (2 * Math.PI));
    if (Math.abs(off) > OUTWARD && off * side < 0) off += 2 * Math.PI * side;
    else side = Math.sign(off);
    const to = heading + k * off, rise = climb < DIVE ? climb + k * (DIVE - climb) : climb;
    dir.set(Math.cos(to) * Math.cos(rise), Math.sin(rise), Math.sin(to) * Math.cos(rise));
  }

  /** `want`, turned home as far as you are past the edge, and round what stands in the way. Returns how far off that is. */
  function guided(want, dt, out) {
    out.copy(want);
    const { x, z } = f.position, far = Math.hypot(x, z), k = smooth(far, ...(bay ? COMING : TAKEOFF).edge);
    if (k > 0) homeward(out, k);
    else side = 0;
    return aside(solids(), dt, out);
  }

  /** `out` brought round whatever of `ground` stands in it; how far off that is. */
  function aside(ground, dt, out) {
    if (!ground) return Infinity;
    const near = wayRound(ground, out, f.velocity.length() * 1.1 + 14, _way), off = out.angleTo(_way);
    bend = off > 0.01 ? Math.min(off, bend + EASE * dt) : Math.max(0, bend - EASE * dt); // eased in, so nothing jerks
    turned(out, _way, bend);
    return near;
  }

  /** The step just flown, taken back along whatever it would have gone into: the ship slides, and loses no more than that. */
  function slide(ground, from) {
    const p = f.position;
    if (ground.clear(p.x, p.y, p.z)) return;
    const { x, y, z } = p, most = from.distanceTo(p);
    for (const at of [[x, from.y + most, z], [x, from.y, z], [from.x, y, z], [x, y, from.z], [from.x, from.y, z], [x, from.y, from.z], [from.x, y, from.z], [from.x, from.y + most, from.z], [from.x, from.y, from.z]]) {
      if (ground.clear(...at)) { p.set(...at); return; }
    }
    p.set(from.x, from.y + most, from.z); // it was in something to begin with: up and out
  }

  /** Taken out of where it is held, `way` units of it in this step. */
  function takenOut(ground, from, way) {
    const p = f.position.copy(from);
    while (kept > 0 && way > 0) {
      _a.fromArray(trail, last * 3);
      const d = p.distanceTo(_a);
      if (d > way) {
        p.addScaledVector(_a.sub(p), way / d);
        out -= way;
        return;
      }
      p.copy(_a);
      way -= d;
      out -= d;
      last = (last + TRAIL - 1) % TRAIL;
      kept--;
    }
    if (kept > 0) return;
    p.y += way;
    out = ground.clear(p.x, p.y, p.z) && ground.clear(p.x, p.y + SNAG.room, p.z) ? 0 : 1;
  }

  /** Keeps count of whether it gets anywhere from `from`, and gets it out if not: nothing over your base holds a ship. */
  function unsnag(ground, from, dt) {
    const p = f.position;
    if (out > 0) {
      takenOut(ground, from, SNAG.speed * dt);
      if (out <= 0) rising = SNAG.lift;
      still = 0;
      spot.copy(p);
      return;
    }
    slide(ground, from);
    if (ground.clear(p.x, p.y, p.z)) {
      last = (last + 1) % TRAIL;
      kept = Math.min(TRAIL, kept + 1);
      p.toArray(trail, last * 3);
    }
    rising = Math.max(0, rising - dt);
    if (p.distanceTo(spot) > SNAG.room) {
      spot.copy(p);
      still = 0;
    } else still += dt;
    if (still > SNAG.after) rising = SNAG.lift;
    if (still > SNAG.held) out = SNAG.back;
  }

  function fly(dt, c, dir, up, air, near = Infinity) {
    const flown = air ? stepAtmosphere : stepFlight, close = near < f.velocity.length() * 0.5;
    f.throttle = Math.max(f.throttle, LEAST);
    flown(f, { ...steerTo(f, dir, up, undefined, air ? ATMOSPHERE.bank : undefined), throttle: c.throttle, boost: c.boost && !close, brake: c.brake || close }, params, dt);
  }

  /** The way it flies by itself: straight on off the strip, then round over the tower, climbing. */
  function byItself(dt) {
    const { x, z } = f.position, home = Math.hypot(x, z) > 170 && (steered || t > TAKEOFF.out), level = Math.hypot(course.x, course.z) || 1;
    const climb = TAKEOFF.climb[!steered && t < TAKEOFF.low && Math.hypot(x, z) > TAKEOFF.near ? 0 : 1];
    _b.set(home ? -x : course.x / level, 0, home ? -z : course.z / level).normalize().multiplyScalar(Math.cos(climb)).setY(Math.sin(climb));
    return turned(course, _b, TAKEOFF.turn * dt);
  }

  /** Whether the ship is out before the strip's end, near enough to its line to be brought straight in. */
  const inLine = () => { const { x, y, z } = f.position, out = x - STRIP_END; return out > 20 && Math.hypot(y - mouth.y, z - mouth.z) < COMING.line * out; };

  /** The way it brings itself in: round to a place before the strip's end, then in. */
  function homing(dt) {
    _b.copy(mouth);
    if (!inLine()) _b.x += COMING.gate[0], _b.y += COMING.gate[1];
    return turned(course, _b.sub(f.position).normalize(), COMING.turn * dt);
  }

  function board(out, quick) {
    landing = { ...startGlide(STANDING, bay, f, coming, Math.min(LAND_SPEED, f.velocity.length())), quick };
    enter('glide');
    out.push({ type: 'glide' });
  }

  const go = {
    /** On the way in, under your hand or by itself, till the strip's end has you. No speed is refused: Boost held there is the quick way in. */
    coming(dt, c, out) {
      held = c.boost && inLine() && open(solids() ?? NOTHING, _way.copy(mouth).sub(f.position).normalize(), 1000) === Infinity ? held + dt : 0;
      if (held >= TAKEOFF.hold) {
        landing = { from: f.position.clone(), q: f.quaternion.clone(), time: Math.max(COMING.slowest, f.position.distanceTo(mouth) / COMING.rush) };
        enter('rush');
        out.push({ type: 'rush' });
        return;
      }
      leading = idle > COMING.hands;
      const want = leading ? homing(dt) : course.copy(c.aimDir), y = f.position.y;
      if (rising > 0) want.setY(Math.abs(want.y) + 2).normalize();
      if (y > COMING.ceiling[0]) want.setY(Math.min(want.y, 0.3 - 0.8 * smooth(y, ...COMING.ceiling))).normalize();
      const near = guided(want, dt, way), from = _from.copy(f.position);
      fly(dt, c, way, leading ? UP : c.aimUp, true, near);
      if (bayCrossed(STANDING, [bay], from, f, f.velocity, coming)) {
        board(out, 1);
        return;
      }
      const ground = solids();
      if (ground) unsnag(ground, from, dt);
    },
    /** The quick way in: at once to the strip's end. */
    rush(dt, c, out) {
      const { from, q, time } = landing, k = smooth(t, 0, time);
      f.boosting = true;
      f.velocity.copy(f.position);
      f.position.lerpVectors(from, mouth, k);
      f.velocity.subVectors(f.position, f.velocity).divideScalar(dt);
      f.quaternion.slerpQuaternions(q, _q.setFromAxisAngle(UP, Math.PI / 2), k);
      if (t < time) return;
      f.boosting = false;
      board(out, COMING.quick);
    },
    /** In over the strip to where the ship stands, turned to face out, as in a bay. */
    glide(dt, c, out) {
      stepGlide(landing, f, coming, dt * landing.quick);
      if (landing.t < GLIDE_TIME) return;
      f.velocity.set(0, 0, 0);
      f.throttle = 0;
      enter('down');
      out.push({ type: 'landed' });
    },
    down() {},
    /** Rolling: the ship stands on its wheels till the end of the deck. */
    strip(dt, c, out) {
      held = c.boost ? held + dt : 0;
      if (held >= TAKEOFF.hold) {
        enter('dash');
        out.push({ type: 'dash' });
        return;
      }
      if (t < TAKEOFF.light && c.throttle <= 0) return;
      f.throttle = Math.min(1, f.throttle + dt * 0.4);
      speed = Math.min(params.maxSpeed, speed + (c.throttle > 0 ? TAKEOFF.throttled : TAKEOFF.roll) * dt);
      forwardOf(f.quaternion, f.velocity).multiplyScalar(speed);
      f.position.addScaledVector(f.velocity, dt);
      if (f.position.x < STRIP_END - 2) return;
      f.throttle = 1;
      enter('air');
      out.push({ type: 'lift' });
    },
    /** The quick way: flat out along the strip and up, till the jump has it. */
    dash(dt, c, out) {
      f.boosting = true;
      speed += TAKEOFF.dashRoll * dt;
      const rise = 0.42 * smooth(f.position.x, STRIP_END - 60, STRIP_END + 40);
      f.velocity.set(Math.cos(rise), Math.sin(rise), 0).multiplyScalar(speed);
      f.quaternion.setFromAxisAngle(UP, -Math.PI / 2).multiply(_q.setFromAxisAngle(_a.set(1, 0, 0), rise));
      f.position.addScaledVector(f.velocity, dt);
      f.position.y = Math.max(deck, f.position.y);
      if (t < TAKEOFF.dash) return;
      enter('gone');
      out.push({ type: 'away' });
    },
    air(dt, c, out) {
      leading = !steered || idle > TAKEOFF.idle;
      const want = leading ? byItself(dt) : course.copy(c.aimDir);
      if (rising > 0) want.setY(Math.abs(want.y) + 2).normalize();
      const near = guided(want, dt, way), from = _from.copy(f.position);
      fly(dt, c, way, leading ? UP : c.aimUp, true, near);
      const ground = solids();
      if (ground) unsnag(ground, from, dt);
      if (f.position.y < TAKEOFF.cloud) return;
      enter('cloud');
      out.push({ type: 'cloud' });
    },
    /** In the cloud, still climbing, until what is over it is ready (rise). */
    cloud(dt) {
      leading = true;
      way.copy(byItself(dt));
      fly(dt, HANDS_OFF, way, UP, true);
    },
    space(dt, c, out) {
      if (!c.boost) pressed = false; // one held from before is let go first
      const alone = steered ? idle > TAKEOFF.idle : t > TAKEOFF.alone, boost = alone || (c.boost && !pressed);
      gathered = Math.max(0, gathered + (boost ? dt : -2 * dt));
      leading = alone;
      way.copy(leading ? forwardOf(f.quaternion, _b) : c.aimDir);
      _b.set(...BELOW.pos).negate().add(f.position);
      const high = _b.length() - BELOW.radius;
      turned(way, _b.normalize(), smooth(high, BELOW.near * 1.8, BELOW.near) * Math.max(0, way.angleTo(_b) - 1.4)); // never into the planet
      if (f.position.length() > SPACE_EDGE[0]) turned(way, _b.copy(f.position).negate().normalize(), smooth(f.position.length(), ...SPACE_EDGE) * Math.PI);
      f.boost = params.boostMax;
      const near = aside(hung, dt, way), from = _from.copy(f.position);
      fly(dt, { ...c, boost }, way, c.aimUp, false, near);
      if (hung) slide(hung, from);
      if (gathered < TAKEOFF.gather) return;
      enter('gone');
      out.push({ type: 'away' });
    },
    gone() {},
  };
  const _from = new Vector3();

  return {
    /** 'strip', 'dash' (the quick way), 'air', 'cloud', 'space', or 'gone': the jump has it. On a visit's way in 'coming', 'rush' (the quick way), 'glide', or 'down'. */
    get phase() { return phase; },
    /** Whether the ship turns quicker than the view would come round: then the view looks where it does. */
    get swung() { return phase === 'rush' || phase === 'glide' || phase === 'down'; },
    /** The way the view is drawn round to, while the ship does not fly where you point: by itself, or round something. Else null. */
    get lead() { return phase === 'strip' || phase === 'dash' ? forwardOf(f.quaternion, lead) : leading || bend > 0.02 ? lead.copy(way) : null; },
    /** How thick the cloud is round you, 0 to 1. */
    get wash() { return phase === 'air' ? smooth(f.position.y, TAKEOFF.haze, TAKEOFF.cloud) : phase === 'cloud' ? 1 : phase === 'space' ? 1 - smooth(t, 0.1, TAKEOFF.clearing) : 0; },
    /** How hard the air rushes past, 0 to 1. */
    get wind() { return ['air', 'cloud', 'dash', 'coming', 'rush', 'glide'].includes(phase) ? Math.min(1, f.velocity.length() / params.boostSpeed) : 0; },
    /** How far the jump is gathered in space, 0 to 1. */
    get gathered() { return Math.min(1, gathered / TAKEOFF.gather); },
    /** Whether the cloud has been round you long enough for space to be there when it leaves. */
    get overcast() { return phase === 'cloud' && t >= TAKEOFF.inCloud; },
    /** Whether the cloud has waited long enough for space to be made ready a little at a time. */
    get late() { return phase === 'cloud' && t >= TAKEOFF.waits; },
    /** Out of the cloud: the ship is now `next`'s, in space, with `solid` there to fly round. */
    rise(next, solid = null) {
      f = next;
      hung = solid;
      f.throttle = 0.7;
      steered = false;
      idle = 0;
      bend = 0;
      pressed = true;
      enter('space');
    },
    /** One step with `c`, the controls (input.js); `steering`: a hand is on them now, the throttle and Boost apart. Returns what happened: 'dash', 'lift', 'cloud', 'away'; 'rush', 'glide', 'landed'. */
    step(dt, c, steering) {
      const out = [];
      t += dt;
      if (steering && (phase === 'air' || phase === 'space' || phase === 'coming')) steered = true;
      idle = steering || c.throttle !== 0 || c.boost ? 0 : idle + dt;
      go[phase](dt, c, out);
      return out;
    },
  };
}

const NOTHING = Object.freeze({ clear: () => true }); // in the way, while it is not known yet
const HANDS_OFF = Object.freeze({ throttle: 0, boost: false, brake: false });
