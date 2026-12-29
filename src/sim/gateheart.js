// The Gate's three attacks of its own in stage 5, when only its heart is left (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its
// sixteen attacks", 14 to 16): rows of gateattacks.js ATTACKS, by whose terms they are written. In the last its dead ring (gatebody.js
// `husk`) comes home: once, at its last quarter, and nothing gets through to it till that is over (`stepLast`).
import { Quaternion, Vector3 } from 'three';
import { HORNS, HULLS, STAGES, STEP, clamp, ease, mix } from '../gen/warships/gate/rig.js';
import { BOSS_PHASES } from './boss.js';
import { harmer, pointsAt, turnsFrom } from './bossquarry.js';
import { GATE, thrownOff } from './gatebody.js';
import { arcMiddle } from './gatebroken.js';
import { FIRE, petalLine } from './gateshapes.js';
import { aim, drawOff, faceOn, flown, lightFire } from './gatehelm.js';
import { forwardOf } from './flight.js';

const TAU = Math.PI * 2, UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), ARCS = [...HULLS, ...HORNS];
const _to = new Vector3(), _u = new Vector3(), _a = new Vector3(), _at = new Vector3(), _q = new Quaternion(), _line = [0, 0];

/** The share of its last stage it makes itself whole at; and what it takes off the burst for each warship it has thrown, of 38. */
export const LAST = Object.freeze({ quarter: 0.25, burst: 30 / 38, less: 5 / 38, sealed: 10 });

/** Any way square to `along`, the one across `v` if it goes any, into `out`. */
function squareTo(along, v, out) {
  out.crossVectors(along, v);
  if (out.length() < 5) out.crossVectors(along, Math.abs(along.y) < 0.9 ? UP : Z);
  return out.normalize();
}
/** Where the middle of dead arc `i` lies, in the world, into `out`. */
export const deadArc = ({ stand, husk }, i, out) => arcMiddle(stand, husk.flight, i, out);

export const HEART = Object.freeze({
  /** It leaps, down a lane as wide as itself, through them to one of its dead arcs; and off that again, through whoever last hurt it. */
  spring: {
    likes: [0, 0, 0, 0, 1.3], fire: 'lane', takes: 38, near: 800, far: 1500, tell: FIRE.lane.warns, does: Infinity, through: true, pace: 2800, quick: 14000, short: 340, past: 650, turns: 2.2,
    place(ship, act, q, hold) {
      if (act.t > 4) act.wreck = null; // (it has looked long enough for them to be before one: it leaps from where it is)
      else if (act.wreck === undefined || act.t > (act.looks ?? 0) + 1.5) { act.looks = act.t; act.wreck = this.wreckFor(ship, q); }
      const f = ship.flight, right = faceOn(ship, q, hold, this, 0.6);
      if (act.wreck === null) return right;
      deadArc(ship.ai, act.wreck, _at);
      if (right && this.passes(f.position, _to.copy(q.position).addScaledVector(q.velocity, 2.5), _at) < 700) return true;
      hold.way.copy(q.position).sub(_at).normalize().multiplyScalar(1100).add(q.position).sub(f.position); // to where they are between it and that arc
      const left = hold.way.length();
      hold.way.divideScalar(left || 1);
      flown(hold, Math.min(520, 60 + 1.5 * left), 520, 2.4, 2.2);
      return false;
    },
    /** How far from the line on from `from` through `by` point `at` is. */
    passes(from, by, at) { _u.copy(by).sub(from).normalize(); _a.copy(at).sub(from); return _a.addScaledVector(_u, -_a.dot(_u)).length(); },
    /** Which of its dead arcs it can soonest have them before: none too near them, nor far out. */
    wreckFor({ ai, flight }, q) {
      let best = null, least = Infinity;
      for (const i of ARCS) {
        if (thrownOff(ai, i)) continue;
        const off = deadArc(ai, i, _at).distanceTo(q.position), far = _a.copy(q.position).sub(_at).multiplyScalar(1100 / (off || 1)).add(q.position).distanceTo(flight.position);
        if (off > 600 && off < 2600 && far < least) [best, least] = [i, far];
      }
      return best;
    },
    light(ship, act, q) {
      act.many = 0;
      this.lay(ship, act, act.who);
    },
    /** Its lane laid at `who`: so that flying on they are in it, and as near to its edge as they are quick; on to dead arc `act.wreck`, if it is that way. */
    lay(ship, act, who) {
      const f = ship.flight, q = who.flight, far = q.position.distanceTo(f.position), late = this.tell + 0.12 + far / this.pace;
      _at.copy(q.position).addScaledVector(q.velocity, late);
      _to.copy(_at).sub(f.position).normalize();
      squareTo(_to, q.velocity, _u);
      if (act.wreck !== null) deadArc(ship.ai, act.wreck, _a);
      const side = (act.wreck === null ? ship.ai.draws.next() - 0.5 : _a.sub(_at).dot(_u)) < 0 ? -1 : 1, off = Math.max(140, FIRE.lane.half + 40 - 0.72 * who.params.maxSpeed * (late - 1.2));
      act.way.copy(_at).addScaledVector(_u, side * off).sub(f.position).normalize();
      let long = far + this.past;
      if (act.wreck !== null) {
        const to = deadArc(ship.ai, act.wreck, _a).sub(f.position).dot(act.way) - this.short;
        if (to > far + 200 && this.passes(f.position, _at.copy(f.position).add(act.way), _a.add(f.position)) < 700) long = to; else act.wreck = null;
      }
      const fire = act.fire = lightFire(ship, 'lane', 0, { who, of: 'spring', long, far: 0, was: 0, wreck: act.wreck });
      aim(fire.turn, act.way);
      act.many++;
      return fire;
    },
    holds(ship, act, q, hold, dt, sim) {
      const f = ship.flight, { fire } = act, left = fire.long - _to.copy(f.position).sub(fire.at).dot(act.way);
      hold.face.copy(act.way);
      hold.way.copy(act.way);
      flown(hold, act.mode === 'tell' || fire.ends !== undefined ? 0 : Math.min(this.pace, 40 + Math.sqrt(1.6 * this.quick * Math.max(0, left))), act.mode === 'tell' ? 900 : this.quick, 6, 2.6);
      if (act.mode === 'tell' || fire.ends !== undefined || left > 25) return;
      fire.ends = fire.t + 0.35; // there
      act.lands = act.t;
      if (act.many > 1) return;
      const who = [harmer(ship, sim), act.who, sim.player].find((s) => s?.alive && s.flight.position.distanceTo(f.position) > 420);
      if (!who) { act.many = 2; return; } // (nobody is far enough from there to be leapt at)
      act.wreck = this.wreckOn(ship, who.flight);
      this.lay(ship, act, who);
      turnsFrom(ship, 'spring'); // (its sign is on whom this one is for, and on nobody else)
      pointsAt(sim, ship, 'leap', who, sim.time + this.tell + 0.8);
      Object.assign(act, { who, turned: true, mode: 'tell', t: 0, told: false });
    },
    /** The dead arc most nearly behind them from where it is, or null. */
    wreckOn({ ai, flight }, q) {
      let best = null, least = 0.6;
      _to.copy(q.position).sub(flight.position);
      for (const i of ARCS) {
        if (thrownOff(ai, i) || deadArc(ai, i, _at).sub(flight.position).length() < _to.length() + 500) continue;
        const off = _at.angleTo(_to);
        if (off < least) [best, least] = [i, off];
      }
      return best;
    },
    /** Its fire is itself: from where it was to where it is. */
    steps({ flight }, f) {
      f.was = f.far;
      f.far = Math.max(f.far, _to.copy(flight.position).sub(f.at).dot(_a.set(0, 0, -1).applyQuaternion(f.turn)));
    },
    over: (ship, act) => act.many > 1 && act.fire.ends !== undefined,
    hits(ship, o) { ship.ai.through.set(o.id, 1); },
  },
  /** It opens like a flower: six petals of fire rise before it, curl over and come down all round it. In, close to it; or out between two. */
  flower: {
    likes: [0, 0, 0, 0, 1.1], all: true, fire: 'petals', takes: 14, again: 0.5, near: 820, far: 1080, tell: FIRE.petals.warns, does: FIRE.petals.ends - FIRE.petals.warns, falls: 1.5, into: 0.12,
    place(ship, act, q, hold) { return faceOn(ship, q, hold, this, 0.4); },
    /** Its axis turned from them so that where they will be is where a petal comes down, and stays; in the middle of one. */
    light(ship, act, q) {
      const f = ship.flight, late = this.tell + this.falls;
      _to.copy(q.position).addScaledVector(q.velocity, late).sub(f.position);
      const far = _to.length();
      let v = 0.5;
      for (let k = 0; k < 24; k++) { petalLine(v, _line); if (Math.sqrt(_line[0] ** 2 + _line[1] ** 2) >= far) break; v = Math.min(0.95, v + 0.02); }
      const off = Math.atan2(_line[0], _line[1]);
      _to.divideScalar(far);
      act.way.copy(_to).applyQuaternion(_q.setFromAxisAngle(squareTo(_to, q.velocity, _u), ship.ai.draws.next() < 0.5 ? off : -off));
      const fire = lightFire(ship, 'petals', 0, { rides: 'place' });
      aim(fire.turn, act.way);
      _to.applyQuaternion(_q.copy(fire.turn).conjugate());
      fire.turn.multiply(_q.setFromAxisAngle(Z, Math.atan2(_to.y, _to.x) - FIRE.petals.turns * late - this.into));
    },
    holds(ship, act, q, hold) {
      hold.face.copy(act.way);
      hold.way.copy(act.way);
      flown(hold, 0, 300, null, 2.2, FIRE.petals.turns, 1.5);
    },
  },
  /** Its dead ring comes home from all over the sky and shuts, and for a breath it is whole again; then it bursts. Once. Out of its plane, either way, and on. */
  whole: {
    likes: [0, 0, 0, 0, 1], all: true, fire: 'whole', takes: 38, again: 1, near: 540, far: 800, atOnce: true, tell: FIRE.whole.warns, does: FIRE.whole.ends - FIRE.whole.warns, follows: 0.35, off: 60,
    needs: ({ ai }) => ai.whole === 'due' && ai.husk !== null,
    /** On its edge to them and to the way they fly, as the pinwheel. */
    place(ship, act, q, hold) {
      const f = ship.flight, far = _to.copy(q.position).sub(f.position).length(), fwd = forwardOf(f.quaternion, _at);
      _to.divideScalar(far);
      _a.crossVectors(_to, q.velocity);
      if (_a.length() < Math.max(10, 0.5 * q.velocity.length())) _a.copy(fwd).addScaledVector(_to, -fwd.dot(_to));
      if (_a.lengthSq() < 1e-3) _a.crossVectors(_to, Math.abs(_to.y) < 0.9 ? UP : Z);
      hold.face.copy(_a.normalize()).multiplyScalar(_a.dot(fwd) < 0 ? -1 : 1);
      hold.tilts = 2.4;
      if (far > this.far - 40) { hold.way.copy(_to); hold.pace = 420; hold.flies = true; } else if (far < this.near + 60) drawOff(ship, q, hold, this.near - far);
      return far > this.near && far < this.far && fwd.angleTo(hold.face) < 0.1;
    },
    light(ship, act, q) {
      const { ai } = ship, h = ai.husk.flight, hits = LAST.burst - LAST.less * ai.thrown.length, to = Math.round(ai.body.roll / STEP) * STEP; // (its ring shuts as its arcs go round in it: a gap for each ship it threw, and no fire there)
      lightFire(ship, 'whole', 0, { rides: 'whole', body: ai.husk, less: hits, gone: ai.thrown.map((o) => o.arc * STEP - to) });
      ai.whole = 'coming';
      act.way.copy(forwardOf(ship.flight.quaternion, _at));
      act.goes.copy(q.position);
      act.runs = q.velocity.clone();
      act.from = { at: h.position.clone(), turn: h.quaternion.clone(), roll: ai.body.roll, to };
    },
    holds(ship, act, q, hold, dt) {
      const { ai, flight } = ship, f = act.fire;
      if (act.mode === 'tell' && act.t < this.follows) { act.goes.copy(q.position); act.runs.copy(q.velocity); } // (from there it goes as they went: whoever only flies on never comes to where its burst dies)
      act.goes.addScaledVector(act.runs, dt);
      const off = f.t > FIRE.whole.bursts ? 0 : Math.max(-120, Math.min(120, 2 * _to.copy(act.goes).sub(flight.position).dot(act.way)));
      hold.face.copy(act.way);
      hold.way.copy(act.runs).multiplyScalar(Number(f.t < FIRE.whole.bursts)).addScaledVector(act.way, off);
      const pace = hold.way.length();
      hold.way.divideScalar(pace || 1);
      if (pace < 1) hold.way.copy(act.way);
      flown(hold, pace, 400, 4, 2.4, 0, 2);
      comesHome(ship, act.from, f.t, dt);
    },
    hits(ship, o) { ship.ai.through.set(o.id, 1.2); },
  },
});

/** Its dead ring `t` seconds into its last attack: from where it lay, `from`, to its place, shut; and, burst, flung out again. Its heart goes back to its nest meanwhile, and its door opens. */
function comesHome(ship, from, t, dt) {
  const { ai, flight } = ship, { body, husk } = ai, f = FIRE.whole, gone = t - f.bursts, h = husk.flight;
  if (gone < 0) {
    const near = ease(t / f.warns), far = 1 - clamp((t - 1) / (f.shut - 1)) ** 1.9;
    _at.lerpVectors(from.at, flight.position, near);
    h.velocity.copy(_at).sub(h.position).divideScalar(dt);
    h.position.copy(_at);
    h.quaternion.slerpQuaternions(from.turn, flight.quaternion, near);
    body.lost = far;
    body.apart = Math.min(1, 1.6 * far);
    body.roll = mix(from.roll, from.to, near);
    body.flat = ease(t / (0.75 * f.warns)); // (all in its plane before it burns)
    body.grown = 1 - ease((t - 2) / (f.shut - 2.2));
    body.door = ease((t - 2) / (f.shut - 2.2));
  } else {
    if (ai.whole === 'coming') { ai.whole = 'done'; h.velocity.copy(flight.velocity).setLength(GATE.drift); }
    const flung = Math.min(1, 1.12 * (1 - Math.exp(-1.6 * gone)));
    body.lost = flung;
    body.apart = Math.min(1, 2 * flung);
    body.grown = ease(gone / 1.4);
    body.door = 1 - ease(gone / 1.2);
    body.flat = 1 - ease(gone / f.gone);
  }
  ai.moved = true;
}
/** Its last stand, a step on: at its last quarter, once, it takes no more till it has been whole again, and burst. True as that begins. */
export function stepLast(boss) {
  const { ai, dmg } = boss, phases = BOSS_PHASES.greatgate;
  if (ai.whole === 'done') { dmg.floor = 0; return false; }
  const quarter = LAST.quarter * phases[phases.length - 1].at;
  dmg.floor = Math.max(dmg.floor, quarter); // (a show's is higher, sim/show.js: it never comes to its last stand)
  if (dmg.hull > quarter * dmg.hullMax + 0.5 || ai.at < phases.length) return false;
  const begins = ai.whole === null, fire = ai.fire.find((f) => f.kind === 'whole');
  ai.whole = ai.whole ?? 'due';
  if (dmg.staying) dmg.staying.seal = fire ? FIRE.whole.bursts - fire.t : LAST.sealed;
  return begins;
}
/** Its body put as its last stage has it, whatever its last attack had done with it. */
export function endsWhole(ai) {
  Object.assign(ai.body, STAGES[4], { roll: ai.body.roll });
  ai.moved = true;
}
