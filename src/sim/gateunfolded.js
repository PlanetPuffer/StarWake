// The Gate's three attacks of its own in stage 3, unfolded (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its sixteen
// attacks", 8 to 10): rows of gateattacks.js ATTACKS, by whose terms they are written. The cuts also move its horns: `stepLash`.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { DEG, HORNED, HORNS, STAGES, STEP, UNIT, clamp, ease } from '../gen/warships/gate/rig.js';
import { fairGame, pointsAt } from './bossquarry.js';
import { partOf } from './gatebody.js';
import { CUT, FIRE, cutArm, cutEdge, fanBack } from './gateshapes.js';
import { closeIn, drawOff, faceOn, faced, flown, lightFire } from './gatehelm.js';
import { forwardOf } from './flight.js';

const TAU = Math.PI * 2, UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const _to = new Vector3(), _a = new Vector3(), _u = new Vector3(), _v = new Vector3(), _m = new Vector3(), _n = new Vector3(), _q = new Quaternion(), _arm = new Vector3(), _way = new Vector3(), _basisOf = new Matrix4();
/** `a` brought to -π to π. */
const wrapped = (a) => a - TAU * Math.round(a / TAU);
/** Any way square to `along`, `a` round it, into `out`. */
function squareTo(along, a, out) {
  out.crossVectors(along, Math.abs(along.y) < 0.9 ? UP : Z).normalize();
  return out.applyQuaternion(_q.setFromAxisAngle(along, a));
}
/** How far round its own middle world way `u` is, in the Gate's frame. */
const roundOf = ({ flight }, u) => { _a.copy(u).applyQuaternion(_q.copy(flight.quaternion).conjugate()); return Math.atan2(_a.y, _a.x); };

/** Which of its six spokes it has, by arc, into `out`: a horn, or a warship's bow; one flying home is none of them. */
export function standing(ship, out) {
  out.fill(false);
  for (const p of ship.parts) if (p.alive && (p.role === 'gatehorn' || p.role === 'gatebow')) { const own = partOf(p); out[own.arc] = !ship.ai.gaps[own.n].stray; }
  return out;
}
const _has = new Array(6).fill(false);
/** Of `on`, the spokes a fire was lit with, those it has lost since put out; one that has come home meanwhile is not lit: nobody saw a sign of it. */
function lost(ship, on) {
  standing(ship, _has);
  for (let i = 0; i < on.length; i++) on[i] &&= _has[i];
}
const spokes = (ship) => { standing(ship, _has); return _has.reduce((n, on) => n + on, 0); };
/** Whether its horns and ships are swung right out. */
const unfolded = ({ ai }) => ai.body.unfold > 0.98;

export const UNFOLDED = Object.freeze({
  /** The whole star, a fan of fire behind each spoke, comes over them; there is a way through between two. */
  cartwheel: {
    likes: [0, 0, 1.3], all: true, fire: 'wheel', takes: 38, near: 1300, far: 1950, tell: FIRE.wheel.warns, does: Infinity, through: true, pace: 640, quick: 900, spins: 1.1, leads: 0.85,
    /** How far out it goes by whoever it is for, how far they are into the back of a fan if they only fly on, and how far past where they were to be it goes at the most. */
    out: 660, into: 48, past: 500,
    needs: (ship) => spokes(ship) >= 2,
    place(ship, act, q, hold) { return faceOn(ship, q, hold, this, 0.6) && unfolded(ship); },
    late(far) { return FIRE.wheel.warns + 0.36 + Math.max(0, far) / this.pace; },
    light(ship, act, q) {
      const f = ship.flight, { draws } = ship.ai, late = this.late(q.position.distanceTo(f.position)), fire = lightFire(ship, 'wheel', 0, { rides: 'whole', spokes: standing(ship, new Array(6).fill(false)) });
      const at = act.at = q.position.clone().addScaledVector(q.velocity, this.leads * late), exit = act.exit = new Vector3();
      _way.copy(at).sub(f.position).normalize();
      exit.copy(q.velocity).addScaledVector(_way, -_way.dot(q.velocity));
      if (exit.length() < 8) squareTo(_way, draws.range(0, TAU), exit);
      else exit.normalize().negate().applyQuaternion(_q.setFromAxisAngle(_way, draws.next() < 0.5 ? 1.1 : -1.1)); // (back, and aside: neither flying on nor only slowing is out of it)
      // Its middle goes by `out` from there, square to its way.
      const a = Math.asin(Math.min(0.9, this.out / at.distanceTo(f.position)));
      _u.crossVectors(exit, _way);
      act.way.copy(_way).multiplyScalar(Math.cos(a)).addScaledVector(_u, -Math.sin(a));
      act.goes.copy(at).addScaledVector(_u.multiplyScalar(Math.cos(a)).addScaledVector(_way, Math.sin(a)), -this.out);
      // …of the fans with a wide way through behind them, the one that takes least rolling to bring there.
      let least = Infinity;
      for (let i = 0; i < 6; i++) {
        if (!fire.spokes[i] || (i % 2 === 0 && fire.spokes[i - 1 < 0 ? 5 : i - 1])) continue;
        const round = fanBack(i, this.out) + this.into / this.out, off = Math.abs(wrapped(roundOf(ship, _u) - this.spins * late - round));
        if (off < least) [least, act.round] = [off, round];
      }
    },
    holds(ship, act, q, hold) {
      const f = ship.flight, slow = Math.max(0, this.pace - f.velocity.length()), left = (_to.copy(q.position).sub(f.position).dot(act.way) - FIRE.wheel.ahead) / (this.pace - q.velocity.dot(act.way)) + slow * slow / (2 * this.quick * this.pace) + (act.mode === 'tell' ? this.tell - act.t : 0); // seconds till it is by them
      if (act.mode === 'tell') act.way.copy(act.goes).sub(f.position).normalize();
      _u.copy(act.at).sub(f.position).addScaledVector(act.way, -_u.dot(act.way)); // (from where its middle does go by)
      const off = left > 0.05 ? wrapped(roundOf(ship, _u) - this.spins * left - act.round) / left : 0;
      const far = _u.copy(f.position).sub(act.goes).dot(act.way) > this.past; // (one its ring shoves along before it is never by them: it goes so far, and no farther)
      hold.face.copy(act.way);
      hold.way.copy(act.way);
      flown(hold, act.mode === 'tell' ? 0 : left > -0.35 && !far ? this.pace : 200, this.quick, 5, 1.6, this.spins + clamp(off, -0.6, 0.6), 2.5);
      if (left < -0.4 || far) act.fire.ends ??= act.fire.t + 0.8; // its fans go out behind them
      if (act.fire.t % 0.5 < 0.02) lost(ship, act.fire.spokes); // a spoke shot off meanwhile has no fan
    },
    over(ship, act) { return act.fire.ends !== undefined && ship.flight.velocity.length() < 260; },
    hits(ship, o) { ship.ai.through.set(o.id, 1.2); }, // (out behind it, never carried along)
  },
  /** A beam from the point of each horn and bow, that the ring wrings like a rope, and turns. */
  rope: {
    likes: [0, 0, 1.1], all: true, fire: 'rope', takes: 14, again: 0.5, near: 1050, far: 1600, tell: FIRE.rope.warns, does: FIRE.rope.ends - FIRE.rope.warns, leads: 1, spins: 1.15,
    needs: (ship) => spokes(ship) >= 3,
    place(ship, act, q, hold) { return faceOn(ship, q, hold, this, 1) && unfolded(ship); },
    /** Its axis to one side of the way they fly, so that if they only fly on they are where its waist will be drawn to. */
    light(ship, act, q) {
      const f = ship.flight, late = FIRE.rope.warns + FIRE.rope.wrings + 0.5;
      act.goes.copy(q.position).addScaledVector(q.velocity, this.leads * late);
      _to.copy(act.goes).sub(f.position);
      const far = _to.length(), a = Math.asin(Math.min(0.9, FIRE.rope.waist / far));
      _u.crossVectors(_to, q.velocity.lengthSq() > 100 ? q.velocity : UP);
      if (_u.lengthSq() < 1) _u.crossVectors(_to, Math.abs(_to.y) < 0.9 * far ? UP : Z);
      _to.multiplyScalar(Math.cos(a)).addScaledVector(_u.normalize(), (ship.ai.draws.next() < 0.5 ? -1 : 1) * Math.sin(a) * far);
      act.goes.copy(f.position).add(_to);
      lightFire(ship, 'rope', 0, { rides: 'whole', spokes: standing(ship, new Array(6).fill(false)), deep: far * Math.cos(a) ** 2 });
    },
    holds(ship, act, q, hold) {
      act.way.copy(act.goes).sub(ship.flight.position).normalize();
      hold.face.copy(act.way);
      hold.way.copy(act.way);
      flown(hold, 10, 200, 4, 1.4, this.spins, 0.8);
      if (act.fire.t % 0.5 < 0.02) lost(ship, act.fire.spokes); // one shot off meanwhile is out of it
    },
  },
  /** It turns its edge to them and slashes with its horns, one after another; where an edge has passed, the dark stays cut. */
  cuts: {
    likes: [0, 0, 1.2], all: true, fire: 'cut', takes: 30, again: 0.7, near: 950, far: 1330, tell: FIRE.cut.warns, does: Infinity, folds: 0.36, reach: 600, root: HORNED.r * UNIT, crosses: 0.62,
    needs: (ship) => { standing(ship, _has); return HORNS.some((i) => _has[i]); },
    place(ship, act, q, hold) {
      const f = ship.flight, far = _to.copy(q.position).sub(f.position).length(), fwd = forwardOf(f.quaternion, _a);
      _to.divideScalar(far);
      edgeTo(_to, fwd, hold.face);
      hold.tilts = 1.6;
      if (far < this.near + 40) drawOff(ship, q, hold, this.near - far); else if (far > this.far - 60) closeIn(ship, q, hold, far - (this.near + this.far) / 2);
      return far > this.near && far < this.far && fwd.angleTo(hold.face) < 0.12 && ship.ai.body.unfold < this.folds + 0.02;
    },
    /** One for each horn it has: at them, then at a squadmate beside them if there is one, then at them. */
    light(ship, act, q, sim) {
      act.horns = [...HORNS];
      act.many = 0;
      act.glides = new Vector3();
      act.across = new Vector3();
      this.lay(ship, act, act.who, sim);
    },
    lay(ship, act, who, sim) {
      const f = ship.flight, { draws } = ship.ai, late = FIRE.cut.warns, q = who.flight, at = _v.copy(q.position).addScaledVector(q.velocity, late);
      const fire = lightFire(ship, 'cut', 0, { who, of: 'cuts' });
      // It goes so that its edge, as it slashes, is where the middle of a horn will reach them.
      _to.copy(at).sub(f.position);
      const far = _to.length();
      act.way.copy(_to.divideScalar(far));
      act.glides.copy(_to).multiplyScalar((far - this.root - this.reach) / late).clampLength(0, 240);
      fire.at.copy(f.position).addScaledVector(act.glides, late - 0.12).addScaledVector(_to, this.root); // (0.12: what it loses in coming to that pace)
      _to.copy(at).sub(fire.at).normalize();
      // It slashes along the way they fly, so that quicker or slower is no way out; and across the one before.
      _m.copy(q.velocity).addScaledVector(_to, -_to.dot(q.velocity));
      if (_m.length() < 8) squareTo(_to, draws.range(0, TAU), _m); else _m.normalize();
      if (act.many > 0) {
        _u.copy(act.across).addScaledVector(_to, -_to.dot(act.across)).normalize();
        if (Math.abs(_u.dot(_m)) > this.crosses) _m.copy(_u).applyQuaternion(_q.setFromAxisAngle(_to, draws.next() < 0.5 ? 1 : -1));
      }
      if (draws.next() < 0.5) _m.negate();
      act.across.copy(_m);
      cutTurn(_to, _m, fire.turn);
      // The horn nearest to there takes it.
      let least = Infinity;
      const round = roundOf(ship, act.way);
      standing(ship, _has);
      for (const i of act.horns) { if (!_has[i]) continue; const off = Math.abs(wrapped(round - rootRound(i))); if (off < least) [least, act.horn] = [off, i]; }
      act.horns.splice(act.horns.indexOf(act.horn), 1);
      const lash = ship.ai.body.lash[HORNS.indexOf(act.horn)];
      lash.fire = fire;
      act.many++;
      act.fire = fire;
      return fire;
    },
    holds(ship, act, q, hold, dt, sim) {
      if (!ship.ai.fire.includes(act.fire)) act.mode = 'do'; // (its horn was shot off before it had cut: the next takes over)
      const f = ship.flight, tells = act.mode === 'tell', left = FIRE.cut.warns - act.t;
      edgeTo(act.way, forwardOf(f.quaternion, _a), hold.face);
      const pace = act.glides.length(), slashing = act.many > 1 && tells && act.t < FIRE.cut.swing - 0.1;
      hold.way.copy(pace > 1 ? act.glides : act.way).normalize();
      const off = wrapped(roundOf(ship, act.way) - rootRound(act.horn));
      flown(hold, pace, 600, 8, 1.6, slashing || !tells ? 0 : clamp(off / Math.max(0.12, left - 0.2) * 1.3, -3.4, 3.4), 14);
      if (!tells && more(ship, act)) {
        const mate = act.many === 1 ? beside(sim, act.who, 700) : null;
        this.lay(ship, act, mate ?? act.who, sim);
        if (mate) pointsAt(sim, ship, 'cut', mate, sim.time + FIRE.cut.warns + FIRE.cut.swing); // (its sign is on them, as the whole attack is on whoever it is for)
        Object.assign(act, { mode: 'tell', t: 0, told: false });
      }
    },
    over: (ship, act) => !more(ship, act) && act.t > FIRE.cut.swing + 0.3,
    hits(ship, o) { ship.ai.through.set(o.id, 0.8); },
  },
});

/** Whether it has a horn that has not cut yet in `act`. */
function more(ship, act) {
  standing(ship, _has);
  for (const i of act.horns) if (_has[i]) return true;
  return false;
}
/** Where horn `i`'s root is, round its ring. */
const rootRound = (i) => i * STEP + HORNED.d * DEG;
/** Its axis, square to `way` and as near to `fwd` as that can be, into `out`: its edge to them. */
function edgeTo(way, fwd, out) {
  out.copy(fwd).addScaledVector(way, -way.dot(fwd));
  if (out.lengthSq() < 1e-3) squareTo(way, 0, out);
  return out.normalize();
}
/** How a cut lies whose horn points along `to` in its middle and moves along `across` there: its frame (gateshapes.js), into `turn`. */
const _basis = [new Vector3(), new Vector3(), new Vector3()];
function cutTurn(to, across, turn) {
  const C = Math.cos(CUT.dish), S = Math.sin(CUT.dish), [x, y, z] = _basis;
  x.copy(across);
  _n.crossVectors(across, to);
  y.copy(_n).multiplyScalar(C).addScaledVector(to, S);
  z.copy(_n).multiplyScalar(S).addScaledVector(to, -C);
  return quaternionOf(x, y, z, turn);
}
/** The turn that takes the three axes to `x`, `y`, `z`, into `out`. */
const quaternionOf = (x, y, z, out) => out.setFromRotationMatrix(_basisOf.makeBasis(x, y, z));
/** The squadmate nearest to `who`, no farther than `most`, whom it may go for; or null. */
function beside(sim, who, most) {
  let best = null, least = most * most;
  for (const w of [sim.player, ...sim.wing]) {
    if (w === who || !(w === sim.player ? w.alive : fairGame(w, sim))) continue;
    const far = w.flight.position.distanceToSquared(who.flight.position);
    if (far < least) [best, least] = [w, far];
  }
  return best;
}

// ---------- its horns as they slash ----------

/** How a horn comes to be held by its slash, and lets go of it: seconds of winding back, following through, and coming home. */
const WINDS = 0.8, FOLLOWS = 0.35, HOMES = 0.75;
/** `fire` gone at once, as if it had not been lit. */
function putOut(ai, fire) { ai.fire = ai.fire.filter((f) => f !== fire); }
/** Its horns a step on, each at the cut it makes; one shot off before it is through makes none. */
export function stepLash(ship, dt) {
  const { ai, flight } = ship;
  let looked = false;
  for (let n = 0; n < HORNS.length; n++) {
    const l = ai.body.lash[n];
    if (!l.fire && l.held === 0) continue;
    if (!looked) { looked = true; standing(ship, _has); }
    if (!_has[HORNS[n]]) {
      if (l.fire && l.fire.t < FIRE.cut.warns + FIRE.cut.swing) putOut(ai, l.fire);
      Object.assign(l, { fire: null, held: 0 });
      ai.moved = true;
      continue;
    }
    if (l.fire && !ai.fire.includes(l.fire)) l.fire = null;
    ai.moved = true;
    const t = l.fire ? l.fire.t - FIRE.cut.warns : Infinity, v = clamp(t / FIRE.cut.swing), after = t - FIRE.cut.swing;
    const wants = l.fire ? ease((t + WINDS + 0.15) / WINDS) * (1 - ease((after - FOLLOWS) / HOMES)) : 0;
    l.held = Math.max(wants, l.fire ? 0 : l.held - 3 * dt);
    if (!l.fire) continue;
    if (after > FOLLOWS + HOMES) { l.fire = null; l.held = 0; continue; }
    const over = after > 0 ? 0.22 * Math.sin(after * 9) * Math.exp(-after * 5) : 0, a = cutEdge(l.fire.t) - 0.16 * ease((t + 0.3) / 0.3) * (1 - clamp(v * 3)) + over;
    cutArm(a, _arm);
    _m.set(Math.cos(a), 0, Math.sin(a));
    quaternionOf(_arm, _m, _n.crossVectors(_arm, _m), _q);
    l.turn.copy(flight.quaternion).conjugate().multiply(l.fire.turn).multiply(_q);
    const drag = t <= 0 ? 0.35 * ease((t + 0.3) / 0.3) : v < 1 ? 0.35 * (1 - v) - Math.sin(v * TAU) * 0.95 : 0.55 * Math.sin(after * 11) * Math.exp(-after * 4.5); // its point dragged behind it, and whipping past at the end
    l.claw = 1 + l.held * 0.75 * drag;
    l.reach = 1 + l.held * (0.06 + 0.14 * Math.sin(Math.PI * v));
  }
}
/** Its horns and ships drawn in or out, as what it is at asks (`folds`), or as its stage has them. */
export function stepFold({ ai }, folds, dt) {
  const want = folds ?? STAGES[ai.at - 1].unfold, { body } = ai;
  if (body.unfold === want) return;
  body.unfold += clamp(want - body.unfold, -0.6 * dt, 0.6 * dt);
  ai.moved = true;
}
