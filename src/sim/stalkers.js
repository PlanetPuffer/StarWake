// A stalker of the attack on your base (gen/shipkit/stalkers.js draws it) as the sim has it: it comes folded up in a dropship of its own,
// unfolds and walks to the wall; before a section that stands it crouches, its jets lit, long enough to be seen and hit, and leaps over
// (gen/shipkit/stalkerleap.js, whose numbers it flies by); and its legs can be shot off. What it does otherwise it does as the other
// vehicles do (vehicles.js, which drives it). In the air it is no ground target: the guns that hit what flies hit it, and the others do not.
import { Quaternion, Vector3 } from 'three';
import { ATTACKERS } from '../gen/shipkit/vehicles.js';
import { bend, reach, sunk } from '../gen/shipkit/legs.js';
import { FALL, LEAP, WHEN, fallAt, fallFrom, leapAt, leaping } from '../gen/shipkit/stalkerleap.js';

/** One comes from this sector on, two from the later one: more in a whole attack never. Each takes a dropship that would bring three vehicles, and counts as them. */
export const STALKERS_FROM = Object.freeze([7, 10]);
export const COUNTS = 3;
/** Which of the `n` loads of an attack at `sector` are a stalker, by their place in it: never the first two, so that you have met what comes by the ground, nor two running. */
export function stalkersAmong(rng, sector, n) {
  const out = new Set(), many = STALKERS_FROM.filter((s) => sector >= s).length, share = (n - 2) / many, first = (i) => 2 + Math.ceil(share * i);
  for (let i = 0; i < many; i++) out.add(rng.int(first(i), i < many - 1 ? first(i + 1) - 2 : n - 1));
  return out;
}

/** s it unfolds in once it is let out; and it stands crouched with its jets lit, over the leap's own time: both are when it is hit easiest. */
const UNFOLDS = 1.6;
export const CROUCHED = 2.2;
/**
 * One whose dropship is shot down gets out of it (see vehicles.js bailOut), with `hull` of its own hull left, and a leg off where the last blow was `hard` of the ship's hull or more; two of one ship come down `apart` from each other at the least, and are never nearer than `passes` to each other as they fall. Its ship would have gone
 * on for `drifts` seconds: within `springs` units of there it comes down right before a wall and springs over it from its landing; else on the nearest place of a way in, `out` units from the wall
 * at least. It counts, and pays, as so much of a whole one (`counts`).
 */
export const BAIL = Object.freeze({ out: 150, drifts: 2.5, springs: 260, hull: 0.4, hard: 0.15, counts: 0.5, apart: 30, passes: 10 });
const SPRUNG = { after: 0.3, at: 0.55 }; // s after its landing, crouched from the blow, it is as far into its leap as this…
const SPRINGS = SPRUNG.after + WHEN.go - SPRUNG.at; // …and so goes up so long after it
const CLEARS = 8; // units it comes down clear of whatever it falls past
const AT = WHEN.go - 0.2;    // …held here in its leap, as low as it goes
const TURNS = 2.5;           // s one that falls turns in, from how its ship lay to how it lands
const STARTS = 0.7;          // s from standing to its full pace, and back
const RISES = 1.4;           // of a crouch, a second: what it gets up by when it does not leap after all
const ROOM = 22;             // units: nobody of theirs may stand this near where it comes down
/** Of its hull, what a leg takes of the hits whose way goes through it before it comes off; with one off it goes at `limps` of its pace and hangs to that side by `hangs` (radians); with `lies` off it lies where it is, and fires on. */
export const LEGS = Object.freeze({ holds: 0.28, limps: 0.55, hangs: 0.07, lies: 2 });
const THICK = 1.7;           // units either side of a leg's bones a shot's way still meets it
const FLAT = 1.35;           // of a crouch: how low it lies
export const BURNS = 30;     // s a whole hull lasts one that lies: those behind it are not held up for good, nor you to hunt it down

const rigOf = (ship) => ATTACKERS[ship.plan.design].rig;
/** What a stalker's `ai.walker` holds: its dials as the model takes them (`jet`, `tuck`, `low`), `burn` how hard its jets do, `lean` its nose up and `hang` its side down (radians), its `pace` (0 to 1), `air` whether it is off the ground, the legs `off` it and what each `took`, and `by` whom the last came off, `source` the ship's id (as the world's hurt has them). */
const walkerOf = () => ({ tuck: 1, low: 0, jet: 0, burn: 0, lean: 0, hang: 0, pace: 0, air: false, off: new Set(), took: [0, 0, 0, 0], by: null, source: -1 });
/** What it goes at with so many legs `off`, of its pace. */
export const paceOn = (off) => (off >= LEGS.lies ? 0 : off > 0 ? LEGS.limps : 1);
/** Whether it lies where it is. */
export const lies = (ship) => ship.ai.walker.off.size >= LEGS.lies;

const NOSE = new Vector3(0, 0, -1), RIGHT = new Vector3(1, 0, 0), UP = new Vector3(0, 1, 0), _q = new Quaternion(), _p = new Vector3(), _way = new Vector3(), _a = new Vector3(), _b = new Vector3(), _at = new Vector3(), _w = new Vector3();
const toward = (v, to, by) => v + Math.min(by, Math.max(-by, to - v));

/** How near the line from `p` along unit vector `way` passes the piece from `a` to `b`, and how far along it, into `out`. */
function pass(p, way, a, b, out) {
  let near = Infinity;
  for (let i = 0; i <= 4; i++) {
    _w.copy(b).sub(a).multiplyScalar(i / 4).add(a).sub(p);
    const on = _w.dot(way), off = Math.sqrt(Math.max(0, _w.lengthSq() - on * on));
    if (off < near) [near, out.near, out.on] = [off, off, on];
  }
  return out;
}
const _bend = bend(), _pass = { near: 0, on: 0 };
/** Which leg of stalker `ship` a shot at `pos`, on its way along `vel`, goes through, or -1: the first it meets. */
export function legAt(ship, pos, vel) {
  const rig = rigOf(ship), { walker } = ship.ai, { size } = rig;
  _q.copy(ship.flight.quaternion).invert();
  _p.copy(pos).sub(ship.flight.position).applyQuaternion(_q);
  _way.copy(vel).applyQuaternion(_q).normalize();
  let leg = -1, first = Infinity;
  rig.legs.forEach((l, n) => {
    if (walker.off.has(n)) return;
    const { turn, thigh } = reach(rig, l, l.foot, _bend), out = Math.cos(thigh) * rig.bones[0], up = Math.sin(thigh) * rig.bones[0];
    const about = (v, [x, y, z]) => v.set(x, y, z).multiplyScalar(size).setY(y * size - ship.plan.foot);
    about(_a, l.hip); about(_b, [l.hip[0] + out * Math.cos(turn), l.hip[1] + up, l.hip[2] - out * Math.sin(turn)]); about(_at, l.foot);
    for (const [a, b] of [[_a, _b], [_b, _at]]) if (pass(_p, _way, a, b, _pass).near < THICK && _pass.on < first) [leg, first] = [n, _pass.on];
  });
  return leg;
}
/** A hit of `amount` on stalker `ship`'s hull at `pos` along `vel`: for the view, the leg it brings off (as lander.js tornFrom), or null. The hull has taken it whole besides. */
export function tearLeg(ship, pos, vel, amount, by, source = -1) {
  const n = legAt(ship, pos, vel), { walker } = ship.ai;
  if (n < 0) return null;
  walker.took[n] += amount;
  if (walker.took[n] < LEGS.holds * ship.dmg.hullMax) return null;
  walker.off.add(n);
  Object.assign(walker, { by, source });
  const { hip } = rigOf(ship).legs[n], from = new Vector3(...hip).multiplyScalar(rigOf(ship).size);
  from.y -= ship.plan.foot;
  const at = from.clone().applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
  return { takes: [`leg-${n + 1}`], from, pos: at, blows: [at.clone()], size: 2.2 };
}

/**
 * How the stalkers of one attack walk, leap and lie: `fit(v)` one just set down. `world`: `{ emit, ground(x, z), surface(x, z) (the top of what stands there), tall(x, z) (whether that is too high to be fallen past, `surface` or not), list (every vehicle), wallGone(v) (whether the section
 * before `v` is down), onward(v) (it goes on along its lane from inside the wall), spent(ship, by) (it is burnt out, by whose doing) }`.
 */
export function createStalkers({ emit, ground, surface, tall, list, wallGone, onward, spent }) {
  let leaps = 0, bails = 0;
  const fit = (v) => { v.walker = v.ship.ai.walker = walkerOf(); v.rig = rigOf(v.ship); v.leap = v.fall = null; stand(v); };
  /** `v` as high as its legs hold it over the ground it is on, level but for how it hangs. */
  function stand(v) {
    const { position: p, quaternion: q } = v.ship.flight;
    p.y = ground(p.x, p.z) + v.high + v.up - sunk(v.rig, v.walker);
    q.setFromAxisAngle(UP, v.yaw).multiply(_q.setFromAxisAngle(RIGHT, v.tip)).multiply(_q.setFromAxisAngle(NOSE, v.walker.hang));
  }
  /** Whether `v` is off: where it lands is its own. */
  const off = (v) => v.leap !== null && v.leap.t >= WHEN.go;
  /** Where `v` stands, or, once it is off, will as it lands. */
  function at(v) {
    if (v.fall) return v.fall.to;
    if (!off(v)) return v.ship.flight.position;
    const { x, z, ox, oz } = v.leap;
    return _at.set(x + ox * LEAP.to, 0, z + oz * LEAP.to);
  }
  /** Whether nobody of theirs but `v` is, or is to come down, by (x, z). */
  const clearOf = (x, z, v = null) => list.every((o) => { const p = o.walker ? at(o) : o.ship.flight.position; return o === v || !o.ship.alive || Math.hypot(p.x - x, p.z - z) > ROOM; });
  /** Whether nobody else is where `v` is to come down. */
  const free = (v) => clearOf(v.leap.x + v.leap.ox * LEAP.to, v.leap.z + v.leap.oz * LEAP.to, v);
  /** Stalker `ship` leaves the ground before the wall in so many `seconds`. */
  const warn = (ship, seconds) => emit({ type: 'stalkerCrouch', id: ship.id, pos: ship.flight.position.clone(), first: leaps++ === 0, seconds });
  function over(v, sprung) {
    const p = v.ship.flight.position, ox = Math.sin(v.yaw), oz = Math.cos(v.yaw), x = p.x - ox * LEAP.from, z = p.z - oz * LEAP.from, y = ground(p.x, p.z);
    v.leap = { t: sprung ? SPRUNG.at : 0, held: sprung ? CROUCHED : 0, x, z, ox, oz, y, rise: ground(x + ox * LEAP.to, z + oz * LEAP.to) - y, out: leaping() };
  }
  function leap(v, dt) {
    const { ship, walker: w, leap: l } = v, f = ship.flight, p = f.position;
    if (!off(v) && (wallGone(v) || lies(ship))) { v.leap = null; return; } // it need not, or cannot; once off, it always comes down inside and goes on from there
    if (!w.air && ship.stun > 0) return;
    if (l.t === 0) {
      if (!free(v)) return;
      warn(ship, WHEN.go + CROUCHED);
    }
    if (l.t < AT || l.held >= CROUCHED && (w.air || free(v))) l.t += dt;
    else l.held += dt;
    leapAt(v.rig, l.t, l.out, l.rise);
    Object.assign(w, { low: l.out.low, tuck: l.out.tuck, jet: l.out.jet, burn: l.out.burn, lean: l.out.lean });
    _p.copy(p);
    p.set(l.x + l.ox * l.out.along, l.y + v.high + l.out.up, l.z + l.oz * l.out.along);
    f.velocity.copy(p).sub(_p).divideScalar(dt);
    f.quaternion.setFromAxisAngle(UP, v.yaw).multiply(_q.setFromAxisAngle(RIGHT, w.lean)).multiply(_q.setFromAxisAngle(NOSE, w.hang));
    const air = l.t > WHEN.go && l.t < WHEN.land;
    if (air !== w.air) {
      w.air = air;
      ship.grounded = !air;
      ship.landing = air; // held on its way, not its own flight (see the world's anchored)
      emit({ type: air ? 'stalkerLeap' : 'stalkerLand', id: ship.id, pos: p.clone() });
    }
    if (l.t < WHEN.up) return;
    v.leap = null;
    onward(v);
  }

  /** Where `fall`, from `p` (`v`: how its ship went) to `to`, is over the ground `t` seconds in, into `out`: on as it went, and over to where it lands. */
  function along({ x, z, vx, vz, to, long }, t, out) {
    const k = Math.min(1, t / long), b = k * k * (3 - 2 * k), c = k * (1 - k) ** 2 * long;
    out.x = x + (to.x - x) * b + vx * c;
    out.z = z + (to.z - z) * b + vz * c;
    return out;
  }
  function fall(v, dt) {
    const { ship, walker: w, fall: l } = v, f = ship.flight, p = f.position, lit = w.burn > 0;
    l.t += dt;
    fallAt(v.rig, l, l.high, l.t, l.dials);
    Object.assign(w, { low: l.dials.low, tuck: l.dials.tuck, jet: l.dials.jet, burn: l.dials.burn, lean: l.dials.lean });
    _p.copy(p);
    along(l, l.t, p).y = l.y + v.high + l.dials.up;
    f.velocity.copy(p).sub(_p).divideScalar(dt);
    const k = Math.min(1, l.t / Math.min(l.long, TURNS)), turned = k * k * (3 - 2 * k);
    f.quaternion.setFromAxisAngle(UP, v.yaw).multiply(_q.setFromAxisAngle(RIGHT, w.lean)).multiply(_q.setFromAxisAngle(NOSE, w.hang));
    f.quaternion.slerpQuaternions(l.from, _q.copy(f.quaternion), turned);
    if (!lit && w.burn > 0) emit({ type: 'stalkerJets', id: ship.id, pos: p.clone() });
    if (w.air && l.t >= l.long) {
      w.air = ship.landing = false;
      ship.grounded = true;
      emit({ type: 'stalkerLand', id: ship.id, pos: p.clone() });
    }
    if (l.springs && l.t >= l.long + SPRUNG.after && !wallGone(v) && !lies(ship)) {
      v.fall = null;
      over(v, true);
    } else if (l.t >= l.long + WHEN.up - WHEN.land) v.fall = null;
  }

  return {
    fit, off, at, stand,
    /** The fall of a stalker of `plan` out of dropship `ship` down to `to`, or null where it is too low or too far off to brake, somebody of theirs is there, or something stands in its way. `springs`: it goes over the wall from there; `p`: its own place in the ship. */
    fallTo({ flight: { position, velocity: s, quaternion } }, to, plan, springs = false, p = position) {
      const y = ground(to.x, to.z), high = p.y - y - plan.foot, far = Math.hypot(to.x - p.x, to.z - p.z), how = fallFrom(high, Math.max(0, -s.y), far);
      if (!how || !clearOf(to.x, to.z) || (springs && how.long + SPRINGS < WHEN.go + CROUCHED)) return null; // (nobody goes over the wall with less warning than a crouch gives)
      const slow = Math.min(1, (3 * far) / (Math.hypot(s.x, s.z) * how.long + 1e-6)), l = { ...how, t: 0, x: p.x, z: p.z, vx: s.x * slow, vz: s.z * slow, to, y, high, springs, from: quaternion.clone(), dials: leaping() }; // (never past it and back)
      for (let i = 1; i < 16; i++) {
        const t = (how.long * i) / 16, { x, z } = along(l, t, _at), low = y + fallAt(ATTACKERS[plan.design].rig, l, high, t, l.dials).up;
        if ((i < 14 && low < surface(x, z) + CLEARS) || tall(x, z)) return null;
      }
      return l;
    },
    /** Whether two of `plan` falling by `l` and `m` (fallTo's) stay out of each other's way, all the way down. */
    passes(l, m, plan) {
      const { rig } = ATTACKERS[plan.design], high = (f, t) => f.y + fallAt(rig, f, f.high, t, f.dials).up;
      for (let t = 0, long = Math.max(l.long, m.long); t < long; t += 0.05) {
        const { x, z } = along(l, t, _at), o = along(m, t, _at);
        if (Math.hypot(x - o.x, high(l, t) - high(m, t), z - o.z) < BAIL.passes) return false;
      }
      return true;
    },
    /** `v`, just made, gets out of dropship `ship`, `from` its place in it, by `l` (fallTo's). */
    bail(v, ship, l, from) {
      const { dmg, flight } = v.ship, w = v.walker;
      Object.assign(v, { fall: l, counts: v.counts * BAIL.counts });
      w.air = v.ship.landing = true;
      v.ship.grounded = false;
      dmg.hull *= BAIL.hull;
      flight.position.copy(from);
      flight.quaternion.copy(l.from);
      flight.velocity.copy(ship.flight.velocity);
      if (!ship.alive && ship.lander.blow >= BAIL.hard) w.off.add(v.ship.id % v.rig.legs.length);
      emit({ type: 'stalkerBail', id: v.ship.id, pos: flight.position.clone(), first: bails++ === 0 });
      if (l.springs) warn(v.ship, l.long + SPRINGS);
    },
    /** Stalker `v` stands before the section its way goes through: it means to go over. */
    over: (v) => over(v, false),
    /** Its own ways of being still over `dt`: it falls, unfolds, leaps or lies. Whether it does any: then it goes nowhere else. */
    still(v, dt) {
      const { walker: w, ship } = v, down = lies(ship), full = v.rig.crouch * v.rig.size;
      const side = [...w.off].reduce((sum, n) => sum + Math.sign(v.rig.legs[n].foot[0]), 0);
      w.hang = toward(w.hang, LEGS.hangs * side, 0.3 * dt);
      if (v.fall) return fall(v, dt), true;
      if (v.leap) leap(v, dt);
      if (v.leap || w.air) return true;
      Object.assign(w, { low: toward(w.low, down ? full * FLAT : 0, full * RISES * dt), jet: toward(w.jet, 0, 2 * dt), burn: toward(w.burn, 0, 4 * dt), lean: 0 });
      if (down) {
        w.pace = 0;
        if (ship.dmg.hull > (ship.dmg.hullMax * dt) / BURNS) ship.dmg.hull -= (ship.dmg.hullMax * dt) / BURNS;
        else spent(ship, w.by);
      }
      if (w.tuck === 0) return down;
      if (ship.stun <= 0) w.tuck = Math.max(0, w.tuck - dt / UNFOLDS);
      return true;
    },
    /** How fast it goes, of its full pace, with `room` units to go before it must stand (0: at once), over `dt`; `speed`, its full pace. */
    pace(v, room, speed, dt) {
      const { walker: w } = v, most = paceOn(w.off.size), stops = Math.sqrt((2 * room) / (speed * STARTS));
      return (w.pace = toward(w.pace, Math.min(most, stops), dt / STARTS));
    },
  };
}
