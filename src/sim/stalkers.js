// A stalker of the attack on your base (gen/shipkit/stalkers.js draws it) as the sim has it: it comes folded up in a dropship of its own,
// unfolds and walks to the wall; before a section that stands it crouches, its jets lit, long enough to be seen and hit, and leaps over
// (gen/shipkit/stalkerleap.js, whose numbers it flies by); and its legs can be shot off. What it does otherwise it does as the other
// vehicles do (vehicles.js, which drives it). In the air it is no ground target: the guns that hit what flies hit it, and the others do not.
import { Quaternion, Vector3 } from 'three';
import { ATTACKERS } from '../gen/shipkit/vehicles.js';
import { bend, reach, sunk } from '../gen/shipkit/legs.js';
import { LEAP, WHEN, leapAt, leaping } from '../gen/shipkit/stalkerleap.js';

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
const AT = WHEN.go - 0.2;    // …held here in its leap, as low as it goes
const STARTS = 0.7;          // s from standing to its full pace, and back
const RISES = 1.4;           // of a crouch, a second: what it gets up by when it does not leap after all
const ROOM = 22;             // units: nobody of theirs may stand this near where it comes down
/** Of its hull, what a leg takes of the hits whose way goes through it before it comes off; with one off it goes at `limps` of its pace and hangs to that side by `hangs` (radians); with `lies` off it lies where it is, and fires on. */
export const LEGS = Object.freeze({ holds: 0.28, limps: 0.55, hangs: 0.07, lies: 2 });
const THICK = 1.7;           // units either side of a leg's bones a shot's way still meets it
const FLAT = 1.35;           // of a crouch: how low it lies
const BURNS = 30;            // s a whole hull lasts one that lies: those behind it are not held up for good, nor you to hunt it down

const rigOf = (ship) => ATTACKERS[ship.plan.design].rig;
/** What a stalker's `ai.walker` holds: its dials as the model takes them (`jet`, `tuck`, `low`), `burn` how hard its jets do, `lean` its nose up and `hang` its side down (radians), its `pace` (0 to 1), `air` whether it is off the ground, the legs `off` it and what each `took`, and `by` whom the last came off. */
const walkerOf = () => ({ tuck: 1, low: 0, jet: 0, burn: 0, lean: 0, hang: 0, pace: 0, air: false, off: new Set(), took: [0, 0, 0, 0], by: null });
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
export function tearLeg(ship, pos, vel, amount, by) {
  const n = legAt(ship, pos, vel), { walker } = ship.ai;
  if (n < 0) return null;
  walker.took[n] += amount;
  if (walker.took[n] < LEGS.holds * ship.dmg.hullMax) return null;
  walker.off.add(n);
  walker.by = by;
  const { hip } = rigOf(ship).legs[n], from = new Vector3(...hip).multiplyScalar(rigOf(ship).size);
  from.y -= ship.plan.foot;
  const at = from.clone().applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
  return { takes: [`leg-${n + 1}`], from, pos: at, blows: [at.clone()], size: 2.2 };
}

/**
 * How the stalkers of one attack walk, leap and lie: `fit(v)` one just set down. `world`: `{ emit, ground(x, z), list (every vehicle), wallGone(v) (whether the section
 * before `v` is down), onward(v) (it goes on along its lane from inside the wall), spent(ship, by) (it is burnt out, by whose doing) }`.
 */
export function createStalkers({ emit, ground, list, wallGone, onward, spent }) {
  let leaps = 0;
  const fit = (v) => { v.walker = v.ship.ai.walker = walkerOf(); v.rig = rigOf(v.ship); v.leap = null; stand(v); };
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
    if (!off(v)) return v.ship.flight.position;
    const { x, z, ox, oz } = v.leap;
    return _at.set(x + ox * LEAP.to, 0, z + oz * LEAP.to);
  }
  /** Whether nobody else is where `v` is to come down. */
  function free(v) {
    const x = v.leap.x + v.leap.ox * LEAP.to, z = v.leap.z + v.leap.oz * LEAP.to;
    return list.every((o) => { const p = o.walker ? at(o) : o.ship.flight.position; return o === v || !o.ship.alive || Math.hypot(p.x - x, p.z - z) > ROOM; });
  }
  function leap(v, dt) {
    const { ship, walker: w, leap: l } = v, f = ship.flight, p = f.position;
    if (!off(v) && (wallGone(v) || lies(ship))) { v.leap = null; return; } // it need not, or cannot; once off, it always comes down inside and goes on from there
    if (!w.air && ship.stun > 0) return;
    if (l.t === 0) {
      if (!free(v)) return;
      emit({ type: 'stalkerCrouch', id: ship.id, pos: p.clone(), first: leaps++ === 0 });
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

  return {
    fit, off, at, stand,
    /** Stalker `v` stands before the section its way goes through: it means to go over. */
    over(v) {
      const p = v.ship.flight.position, ox = Math.sin(v.yaw), oz = Math.cos(v.yaw), x = p.x - ox * LEAP.from, z = p.z - oz * LEAP.from, y = ground(p.x, p.z);
      v.leap = { t: 0, held: 0, x, z, ox, oz, y, rise: ground(x + ox * LEAP.to, z + oz * LEAP.to) - y, out: leaping() };
    },
    /** Its own ways of being still over `dt`: it unfolds, leaps or lies. Whether it does any: then it goes nowhere else. */
    still(v, dt) {
      const { walker: w, ship } = v, down = lies(ship), full = v.rig.crouch * v.rig.size;
      const side = [...w.off].reduce((sum, n) => sum + Math.sign(v.rig.legs[n].foot[0]), 0);
      w.hang = toward(w.hang, LEGS.hangs * side, 0.3 * dt);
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
      const { walker: w } = v, most = w.off.size > 0 ? LEGS.limps : 1, stops = Math.sqrt((2 * room) / (speed * STARTS));
      return (w.pace = toward(w.pace, Math.min(most, stops), dt / STARTS));
    },
  };
}
