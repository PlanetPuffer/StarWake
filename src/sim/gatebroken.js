// The Gate's three attacks of its own in stage 4, broken (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its sixteen attacks",
// 11 to 13): rows of gateattacks.js ATTACKS, by whose terms they are written; what they do with its two wheels (`stepWheels`); and the
// warships it has thrown, till each has broken up behind you (`stepThrown`).
import { Matrix4, Quaternion, Vector3 } from 'three';
import { HULLS, POINTS, R, STAGES, STEP, TURNED, UNIT, clamp, ease } from '../gen/warships/gate/rig.js';
import { thrownOff, throwArc } from './gatebody.js';
import { FIRE, NOWHERE, millAt } from './gateshapes.js';
import { aim, faceOn, flown, lightFire, onPlace } from './gatehelm.js';
import { forwardOf } from './flight.js';

const TAU = Math.PI * 2, UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const _to = new Vector3(), _u = new Vector3(), _a = new Vector3(), _way = new Vector3(), _v = new Vector3(), _x = new Vector3(), _q = new Quaternion(), _m = new Matrix4(), _s = new Vector3(), _mill = {};

/** How a warship it throws flies: how fast and how quickly she comes to it, how she comes about to it; how far past whoever she is for her drive dies, how long she burns till she breaks up; and her guns, till they are so near. */
export const THROWN = Object.freeze({ pace: 760, quick: 950, turns: 1.7, past: 240, burns: 2.6, tumbles: 0.4, most: 8, guns: Object.freeze({ from: 0.7, every: 0.15, near: 420, speed: 640, reach: 1900, damage: 5, radius: 3, strays: 0.055 }) });

/** Two ways square to `along`: the one across `q`'s own way, if it has one, into `out`. */
function asideOf(along, q, out) {
  out.crossVectors(along, q.velocity.lengthSq() > 100 ? q.velocity : UP);
  if (out.lengthSq() < 1e-3 * Math.max(1, q.velocity.lengthSq())) out.crossVectors(along, Math.abs(along.y) < 0.9 ? UP : Z);
  return out.normalize();
}
const ARC = ['arc0', 'arc1', 'arc2', 'arc3', 'arc4', 'arc5'];
/** Where the middle of arc `i` of a ring that stands as `stand`, on `flight`, is, in the world, into `out`. */
export const arcMiddle = (stand, flight, i, out) => out.set(R, 0, 0).applyMatrix4(stand[ARC[i]]).multiplyScalar(UNIT).applyQuaternion(flight.quaternion).add(flight.position);

export const BROKEN = Object.freeze({
  /** One whole arc lets go with its warship: she comes at them, bow first, every gun firing. For good. */
  letgo: {
    likes: [0, 0, 0, 1.5], fire: 'ship', takes: 36, near: 1000, far: 1700, tell: FIRE.ship.warns, does: 0.4, wheels: 'still', every: 35, off: 62,
    needs: ({ ai }) => ai.thrown.length < HULLS.length && ai.threw >= BROKEN.letgo.every,
    place(ship, act, q, hold) { return faceOn(ship, q, hold, this, 1) && Math.abs(ship.ai.wheels) < 0.02; },
    light(ship, act, q) {
      let least = Infinity;
      forwardOf(q.quaternion, _v);
      for (const i of HULLS) { if (thrownOff(ship.ai, i)) continue; const off = arcMiddle(ship.ai.stand, ship.flight, i, _a).sub(q.position).angleTo(_v); if (off < least) [least, act.arc] = [off, i]; } // the one most before their eyes, for they are to see her let go
      const from = arcMiddle(ship.ai.stand, ship.flight, act.arc, _a), late = this.tell + 0.45 + q.position.distanceTo(from) / THROWN.pace;
      act.goes.copy(q.position).addScaledVector(q.velocity, late);
      act.deck = asideOf(_to.copy(act.goes).sub(from).normalize(), q, _u).multiplyScalar(ship.ai.draws.next() < 0.5 ? 1 : -1).clone(); // her deck is to them, and they fly on just over it
      act.goes.addScaledVector(act.deck, -this.off);
      lightFire(ship, 'ship', 0, { long: from.distanceTo(act.goes) });
      this.aims(ship, act, ship.ai.fire.at(-1));
    },
    /** Its line, drawn from where she lies. */
    aims(ship, act, f) {
      arcMiddle(ship.ai.stand, ship.flight, act.arc, f.at);
      _to.copy(act.goes).sub(f.at);
      f.long = _to.length();
      lookAlong(_to.divideScalar(f.long), act.deck, f.turn);
    },
    holds(ship, act, q, hold) {
      if (act.mode === 'tell') this.aims(ship, act, act.fire);
      else if (!act.loosed) { act.loosed = true; ship.ai.lets = act; }
      hold.face.copy(act.goes).sub(ship.flight.position).normalize();
      hold.way.copy(hold.face);
      flown(hold, 15, 200, null, 0.9, 0, 1);
    },
    hits(ship, o) { ship.ai.through.set(o.id, 1.2); },
  },
  /** Its two wheels part, one before them and one behind, and clap together: out sideways, or into the hole of either. */
  millstones: {
    likes: [0, 0, 0, 1.1], all: true, fire: 'mill', takes: 38, again: 1, near: 600, far: 830, tell: FIRE.mill.warns, does: FIRE.mill.shuts + 0.35, wheels: 'part', aside: 310,
    needs: ({ ai }) => ai.thrown.length < HULLS.length && ai.body.mill === 0,
    place(ship, act, q, hold) { return faceOn(ship, q, hold, this, 1); },
    /** Its axis to one side of them, so that if they only fly on they are between the two faces; the nearer way out is the hole. */
    light(ship, act, q) {
      const f = ship.flight, late = FIRE.mill.warns + FIRE.mill.shuts;
      act.goes.copy(q.position).addScaledVector(q.velocity, late);
      _to.copy(act.goes).sub(f.position);
      const far = _to.length(), a = Math.asin(Math.min(0.9, this.aside / far));
      asideOf(_to, q, _u);
      _to.multiplyScalar(Math.cos(a)).addScaledVector(_u, (ship.ai.draws.next() < 0.5 ? -1 : 1) * Math.sin(a) * far);
      act.goes.copy(f.position).add(_to.multiplyScalar(Math.cos(a)));
      lightFire(ship, 'mill', 0, { rides: 'place', wide: Math.max(1100, 2 * _to.length()), gone: ship.ai.thrown.map((o) => -o.arc * STEP), rolls: 0 });
    },
    holds(ship, act, q, hold, dt) {
      const { ai } = ship, f = act.fire, { warns, shuts, meet } = FIRE.mill, u = clamp((f.t - warns) / shuts);
      if (act.mode === 'tell') onPlace(ship, act, f);
      hold.face.copy(act.way);
      hold.way.copy(act.way);
      flown(hold, act.mode === 'tell' ? 0 : ((f.wide - meet) / 2) * 2.2 * u ** 1.2 * (u < 1) / shuts, 3000, 6, 1.6, 0, 2);
      parted(ai, millAt(f.t + dt, f.wide, _mill).off / UNIT, dt);
      ai.body.door = Math.max(ai.body.door, ease(f.t / 1.2));
      f.rolls = ai.body.roll;
      act.gathers = f.t > 1;
    },
    hits(ship, o) { ship.ai.through.set(o.id, 1); },
  },
  /** It comes in under them, its two wheels one ground again, and fire stands up out of its plates, one pillar after another: on them, and to left and right of the way they go. */
  geysers: {
    likes: [0, 0, 0, 1.2], all: true, fire: 'geysers', takes: 19, again: 1.2, near: 0, far: 1500, tell: FIRE.geysers.warns, does: FIRE.geysers.ends - FIRE.geysers.warns, wheels: 'gather', above: 400, round: 450, inner: 290, outer: 640, off: 24, flank: [175, 225],
    place(ship, act, q, hold) {
      const f = ship.flight, fwd = forwardOf(f.quaternion, _v);
      _to.copy(q.position).sub(f.position);
      if (!act.set) { act.set = true; act.way.copy(_to).normalize(); }
      hold.face.copy(act.way);
      _a.copy(_to).applyQuaternion(_q.copy(f.quaternion).conjugate()); // they are to be over its plates, wherever round it they are
      const r = Math.sqrt(_a.x * _a.x + _a.y * _a.y) || 1;
      _a.set(r > 1 ? (_a.x / r) * this.round : this.round, (_a.y / r) * this.round, -this.above).applyQuaternion(f.quaternion).sub(_to).negate();
      const left = _a.length();
      _a.multiplyScalar(1.1).add(q.velocity);
      const pace = _a.length();
      hold.way.copy(_a).divideScalar(pace || 1);
      flown(hold, Math.min(460, pace), 460, 4, 1.8, 0, 1);
      return left < 45 && fwd.angleTo(act.way) < 0.1 && ship.ai.body.gather > 0.97;
    },
    light(ship, act, q) {
      lightFire(ship, 'geysers', 0, { rides: 'whole', pillars: new Float32Array(2 * FIRE.geysers.many), laid: 0 });
      act.goes.copy(q.velocity);
    },
    holds(ship, act, q, hold) { // under them as they fly on
      const f = act.fire, pace = act.goes.length(), { many, every } = FIRE.geysers;
      hold.face.copy(act.way);
      hold.way.copy(pace > 1 ? act.goes : act.way).normalize();
      flown(hold, pace, 300, 4, 1.4, 0, 1.2);
      for (; f.laid < many && f.t >= f.laid * every; f.laid++) this.lay(ship, act, q, f, f.laid);
    },
    /** Pillar `k` is laid where they are over its ground, so whoever moves along it is out of it by the time it stands; or, two in three, to one side of that and the other, half of them farther along, before their eyes. */
    lay(ship, act, q, f, k) {
      const { draws } = ship.ai;
      _q.copy(f.turn).conjugate();
      _to.copy(q.position).sub(f.at).applyQuaternion(_q);
      _u.copy(q.velocity).sub(act.goes);
      if (_u.length() < 15) _u.copy(act.goes);
      _u.applyQuaternion(_q).setZ(0);
      if (_u.length() < 8) _u.set(-_to.y, _to.x, 0);
      _u.normalize();
      const side = k % 2 ? 1 : -1, off = k % 3 === 0 ? side * draws.range(0.4, 1) * this.off : side * draws.range(...this.flank), along = k % 3 === 0 ? 0 : k % 3 === 1 ? draws.range(-70, 30) : draws.range(60, 260);
      const x = _to.x + _u.x * along - _u.y * off, y = _to.y + _u.y * along + _u.x * off, r = Math.sqrt(x * x + y * y), on = r > this.inner && r < this.outer; // (only out of its own ground: where there is none there is no pillar)
      f.pillars[2 * k] = on ? x : NOWHERE;
      f.pillars[2 * k + 1] = on ? y : NOWHERE;
    },
  },
});
/** The turn that takes -z along `way` with +y as near to `up` as can be, into `out`. */
function lookAlong(way, up, out) {
  _x.crossVectors(way, up).normalize();
  _s.crossVectors(_x, way);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _s, _v.copy(way).negate()));
}

// ---------- its two wheels ----------

/** Its warships' wheel `to` off, a step of `dt` on: how fast it goes is what the view draws it back by. */
function parted(ai, to, dt) {
  ai.mills = (to - ai.body.mill) / dt;
  ai.body.mill = to;
  ai.moved = true;
}
/** Seconds its wheels take to draw together, and to come apart. */
const GATHERS = 0.8;
/** How quickly its warships' wheel, on its way home, comes to its speed (a second, a second). */
const HOMES = 150;
/**
 * Its two wheels a step on, as `row`, what it is at, has them (`wheels`): 'still', each arc between two of the other wheel's; 'gather', so, and drawn in flat; 'part', its own affair till it is over. With none they turn against each
 * other, and the warships' comes home, wide first.
 */
export function stepWheels({ ai }, row, dt) {
  const { body } = ai, how = row?.wheels, back = how !== 'part';
  ai.threw += dt;
  if (body.apart < 1 || body.lost > 0) return;
  const off = Math.round(body.roll / (TAU / 6)) * (TAU / 6) - body.roll, stops = how === 'still' || how === 'gather';
  if (stops) ai.wheels = clamp(3 * off, -0.6, 0.6);
  else ai.wheels += body.gather > 0.05 && back ? -ai.wheels : clamp(ai.spins - ai.wheels, -0.4 * dt, 0.4 * dt);
  if (back && body.mill > 0) {
    const most = body.mill > TURNED ? 15 + 1.6 * Math.min(60, body.mill) : 30;
    if (body.gather < 0.3) parted(ai, Math.max(0, body.mill - Math.min(most, Math.max(0, -ai.mills) + HOMES * dt) * dt), dt); else ai.mills = 0;
  }
  const want = how === 'gather' ? body.mill === 0 && Math.abs(off) < 0.01 : ai.act?.gathers === true && how === 'part';
  if (body.gather !== Number(want)) {
    body.gather = clamp(body.gather + (want ? 1 : -1) * dt / GATHERS);
    ai.moved = true;
  }
  if (how !== 'part' && ai.change === null && body.door !== STAGES[ai.at - 1].door) {
    body.door += clamp(STAGES[ai.at - 1].door - body.door, -dt, dt);
    ai.moved = true;
  }
}

// ---------- the warships it has thrown ----------

/** Warship `o` fires at whoever `f` is for: from her bow and her gun deck by turns, `io.bolt`. */
function fires(ship, o, f, io) {
  const { guns } = THROWN, { on, at } = POINTS[`point${o.arc}`], n = o.shots++, q = f.who.flight;
  _a.set(at[0] + (n % 2 ? 4 : -4), at[1] + 6, at[2] + 9 * (n % 3)).applyMatrix4(o.stand[on]).multiplyScalar(UNIT).applyQuaternion(o.flight.quaternion).add(o.flight.position);
  _to.copy(q.position).addScaledVector(q.velocity, q.position.distanceTo(_a) / (guns.speed + THROWN.pace * 0.5)).sub(_a).normalize();
  _to.x += ship.ai.draws.range(-guns.strays, guns.strays);
  _to.y += ship.ai.draws.range(-guns.strays, guns.strays);
  _to.z += ship.ai.draws.range(-guns.strays, guns.strays);
  io.bolt(ship, _a, _to.normalize(), guns, guns.radius);
}
/** The warships it has thrown a step on: each comes at them, goes by, burns, and is gone. */
export function stepThrown(ship, dt, io) {
  const { ai } = ship;
  if (ai.husk) ai.lets = null; // (its ring died as one was about to go)
  if (ai.lets) { // one lets go now
    const { arc, fire, deck, goes } = ai.lets, o = throwArc(ship, arc, io), way = goes.clone().sub(o.flight.position).normalize();
    ai.lets = null;
    ai.threw = 0;
    fire.body = o;
    Object.assign(o, { fire, way, turn: lookAlong(way, deck, new Quaternion()), next: THROWN.guns.from, shots: 0 });
  }
  for (let k = 0; k < ai.thrown.length; k++) {
    const o = ai.thrown[k], f = o.flight;
    if (!o.alive || o.piece) continue;
    o.t += dt;
    if (o.dead === null) {
      _way.copy(o.way).multiplyScalar(THROWN.pace).sub(f.velocity);
      const more = _way.length();
      f.velocity.addScaledVector(_way, more > 0 ? Math.min(1, THROWN.quick * dt / more) : 0);
      f.quaternion.rotateTowards(o.turn, THROWN.turns * dt);
      const left = _to.copy(o.fire.who.flight.position).sub(f.position).dot(o.way);
      if (o.t >= o.next) { o.next += THROWN.guns.every; if (left > THROWN.guns.near && o.fire.who.alive && !o.fire.who.unseen) fires(ship, o, o.fire, io); }
      if (left < -THROWN.past || o.t > THROWN.most) { // by them: her drive dies
        o.dead = 0;
        o.fire.ends = o.fire.t;
        io.emit('dies', f.position, o.fire.who, null);
      }
    } else {
      o.dead += dt;
      f.velocity.multiplyScalar(1 - 0.3 * dt);
      f.quaternion.multiply(_q.setFromAxisAngle(_x.set(0.5, 0.2, 0.84), THROWN.tumbles * Math.min(1, o.dead) * dt)).normalize();
      if (o.dead >= THROWN.burns) { o.alive = false; io.emit('gone', f.position, o.fire.who, null); }
    }
    f.position.addScaledVector(f.velocity, dt);
  }
}
