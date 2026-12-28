// What the Gate's attacks are and which comes when (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its sixteen attacks"):
// a row each in ATTACKS, stages 1 and 2's; a later stage only adds rows. What each fire is shaped like, and so whom it burns, is
// gateshapes.js's; the world steps `burnGate` once its body stands where it will be drawn.
//
// An attack is `ai.act`: { what, who (the ship it is for), mode ('set': getting into place; 'tell': its sign; 'do'), t (seconds into
// that), fire (what it lit), way (a way of its own, fixed as its sign begins) }. It has its body until it is done with it (`frees`); what it
// let go burns on in `ai.fire`, and only so many at once (AT_ONCE).
import { Quaternion, Vector3 } from 'three';
import { forwardOf } from './flight.js';
import { STEP } from '../gen/warships/gate/rig.js';
import { markFor, restAfter, spend } from './bossquarry.js';
import { BURNS, FIRE, barrelReach, wallAt } from './gateshapes.js';

/** A stock ship's full hull (the Wayfarer's; a lighter one's own is less): a blow is a share of it, the same in any sector, so none is ever over its share. */
export const STOCK = 100;
/** Fires and signs in the air at once, by its stage. */
export const AT_ONCE = [1, 2, 2, 2, 2];
/** Seconds it rests after an attack, by its stage; and before its first. */
const RESTS = [1.6, 0.9, 0.9, 0.9, 0.9], FIRST = 2.5;
/** It gives up getting into place after this long, and takes another. */
const PATIENCE = 9;
/** Whoever is farther off than this is out of its reach. */
const REACH = 2600;
/** What burns for as long as you are in it takes its share so often. */
export const BEAT = 0.2;

const UP = new Vector3(0, 1, 0);
const _to = new Vector3(), _fwd = new Vector3(), _a = new Vector3(), _b = new Vector3(), _u = new Vector3(), _p = new Vector3(), _q = new Quaternion(), _inv = new Quaternion(), Z = new Vector3(0, 0, 1), AHEAD = new Vector3(0, 0, -1);
const _wall = {};

/** What its mind keeps of its attacks. */
export const createAttacks = () => ({ act: null, rest: FIRST, last: null, used: {}, count: 0, told: new Set(), steers: { way: new Vector3(), pace: null, face: new Vector3(), spin: null, tilts: null, quick: null, turn: null }, next: null });

/** Its fire `kind` lit from where it is, `t` seconds on; `more`: whom it is for, and how it goes with it (`rides`: 'place', or 'whole', its roll too). */
export function lightFire({ ai, flight }, kind, t = 0, more = null) {
  const fire = { kind, t, at: flight.position.clone(), turn: flight.quaternion.clone(), who: null, rides: null, struck: new Map(), ...more };
  ai.fire.push(fire);
  return fire;
}
/** `turn` brought round, least of all, till its fire goes along `dir`. */
const aim = (turn, dir) => turn.premultiply(_q.setFromUnitVectors(forwardOf(turn, _fwd), dir));

/** Seconds from its sign till the wall is `far` off. */
const wallIn = (far) => FIRE.wall.warns + Math.max(0, far - FIRE.wall.from) / FIRE.wall.speed;
/** How much of the way they fly the wall is aimed ahead of whoever it is for: with all of it nobody who flies flat out could come farther on. */
const LEADS = 0.6;
/** How far off its middle it is aimed: so far away from the slice. */
const SHORT = 25;

/**
 * Each attack: `likes`, how dear it is to it by its stage (0, or none: never); `all`: it is for everyone before it, and aimed at you (else one in four is a squadmate's);
 * `takes` a blow's share of a stock ship's hull, or `burns` its share a second; `near`, `far` how far off it is begun; `tell` and `does` its seconds, `frees` how long into
 * the second it needs its body. `place` flies it there, true once it stands right; `light` begins its sign; `holds` flies it meanwhile.
 */
export const ATTACKS = Object.freeze({
  /** One wall as wide as itself, open in one slice, which turns. */
  wall: {
    likes: [1, 0.6], all: true, fire: 'wall', takes: 0.35, near: 800, far: 1450, tell: FIRE.wall.warns, does: 0.2,
    place(ship, act, q, hold) {
      const far = leadTo(ship, q, _to);
      hold.face.copy(_to);
      hold.tilts = 0.9;
      if (far > this.far - 100 || far < this.near + 50) hold.pace = 190;
      return far > this.near && far < this.far && forwardOf(ship.flight.quaternion, _fwd).angleTo(_to) < 0.1;
    },
    light(ship, act, q) {
      const f = ship.flight, late = wallIn(q.position.distanceTo(f.position)), fire = lightFire(ship, 'wall', 0, { rides: 'place' }), way = act.way.copy(q.velocity).multiplyScalar((1 - LEADS) * late);
      // Which of its arcs sleeps: one whose slice is not where they come to if they only fly on.
      const open = wallAt(late, _wall).open, start = ship.ai.draws.int(0, 5);
      let best = 0, most = -Infinity;
      for (let k = 0; k < 6; k++) {
        const arc = (start + k) % 6;
        _u.set(Math.cos(arc * STEP + open), Math.sin(arc * STEP + open), 0).applyQuaternion(f.quaternion);
        const off = k < 5 ? -way.dot(_u) : 0, score = Math.min(20, off) - k; // any that is not ahead of them
        if (score > most) [best, most] = [arc, score];
      }
      fire.arc = best;
      _u.set(Math.cos(best * STEP + open), Math.sin(best * STEP + open), 0).applyQuaternion(f.quaternion);
      act.goes.copy(q.position).addScaledVector(q.velocity, LEADS * late).addScaledVector(_u, SHORT);
      fire.turn.multiply(_q.setFromAxisAngle(Z, best * STEP));
    },
    holds(ship, act, q, hold) { // on the place it is aimed at, however it goes itself
      act.way.copy(act.goes).sub(ship.flight.position).normalize();
      if (act.fire.rides) aim(act.fire.turn, act.way);
      hold.face.copy(act.way);
      Object.assign(hold, { spin: FIRE.wall.turns, tilts: 0.9 });
    },
  },
  /** Six arms of fire from its rim, that turn with it: a wheel you are in the plane of. */
  pinwheel: {
    likes: [1, 0], all: true, fire: 'arms', burns: 0.3, near: 840, far: 1300, tell: FIRE.arms.warns, does: FIRE.arms.ends - FIRE.arms.warns,
    /** On its edge to them, and to the way they fly, so whoever flies on stays in its plane. */
    place(ship, act, q, hold) {
      const f = ship.flight, far = _to.copy(q.position).sub(f.position).length(), fwd = forwardOf(f.quaternion, _fwd);
      _to.divideScalar(far);
      _a.crossVectors(_to, q.velocity);
      if (_a.lengthSq() < 100) _a.copy(fwd).addScaledVector(_to, -fwd.dot(_to));
      if (_a.lengthSq() < 1e-3) _a.crossVectors(_to, Math.abs(_to.y) < 0.9 ? UP : Z);
      hold.face.copy(_a.normalize()).multiplyScalar(_a.dot(fwd) < 0 ? -1 : 1);
      hold.tilts = 1.6;
      if (far > this.far) { hold.way.copy(_to); hold.pace = 170; hold.flies = true; } else if (far < this.near + 60) { hold.way.copy(_to).negate(); hold.pace = 120; hold.flies = true; }
      return far > this.near && far < this.far && fwd.angleTo(hold.face) < 0.1;
    },
    light(ship, act, q) {
      lightFire(ship, 'arms', 0, { rides: 'whole' });
      act.way.copy(forwardOf(ship.flight.quaternion, _fwd));
      act.goes.copy(q.position);
      act.runs = q.velocity.dot(act.way);
    },
    holds(ship, act, q, hold, dt) { // its plane goes through where they were as it began, were they to fly on as they did; it drifts on in it
      const f = ship.flight;
      act.goes.addScaledVector(act.way, act.runs * dt);
      const off = Math.max(-120, Math.min(120, 2 * _to.copy(act.goes).sub(f.position).dot(act.way)));
      hold.face.copy(act.way);
      hold.way.copy(f.velocity).addScaledVector(act.way, -act.way.dot(f.velocity)).setLength(40).addScaledVector(act.way, off + act.runs);
      const pace = hold.way.length();
      hold.way.divideScalar(pace || 1);
      Object.assign(hold, { flies: true, pace, quick: 300, turn: 4, tilts: 1.6, spin: 0.9, whirls: 0.7 });
    },
  },
  /** Fire from its whole rim, that falls all round whoever is under it, shuts, and comes up through them. */
  lid: {
    likes: [1, 0], fire: 'lid', takes: 0.3, near: 540, far: 720, tell: FIRE.lid.warns, does: FIRE.lid.ends - FIRE.lid.warns, room: 125,
    /** How deep its hem falls round one `far` under it who goes down at `down`: farther than they would come by themselves, and no farther than the slowest ship can. */
    deepFor(far, down) { return far + this.room + down * (down > 0 ? 1.5 : 0.9); },
    place(ship, act, q, hold) {
      const f = ship.flight, far = _to.copy(q.position).sub(f.position).length();
      _to.divideScalar(far);
      hold.face.copy(_to);
      // Over where they are going: the faster they fly, the more it is ahead of them, never on their tail.
      _a.copy(q.velocity).multiplyScalar(1 / 45).sub(_to).setLength((this.near + this.far) / 2).add(q.position).addScaledVector(q.velocity, 0.5).sub(f.position);
      const left = _a.length();
      hold.way.copy(_a).divideScalar(left || 1);
      Object.assign(hold, { flies: true, pace: Math.min(280, 40 + left), quick: 200, turn: 1.6, tilts: 0.9 });
      return far > this.near && far < this.far && forwardOf(f.quaternion, _fwd).angleTo(_to) < 0.2 && _to.dot(q.velocity) < 0.3 * q.velocity.length();
    },
    light(ship, act, q) {
      const far = _to.copy(q.position).sub(ship.flight.position).length(), fire = lightFire(ship, 'lid', 0, { rides: 'place', deep: this.deepFor(far, _to.normalize().dot(q.velocity)) });
      aim(fire.turn, _to);
      act.way.copy(_to);
      act.goes.copy(q.velocity).addScaledVector(_to, -_to.dot(q.velocity)); // over them as they fly on, but no farther down after them
    },
    holds(ship, act, q, hold) {
      const pace = act.goes.length();
      hold.face.copy(act.way);
      hold.way.copy(pace > 1 ? act.goes : act.way).normalize();
      Object.assign(hold, { flies: true, pace: Math.min(130, pace), quick: 260, turn: 4 });
    },
  },
});

/** The way from `ship` to where `q` will be as the wall comes by, as it is aimed, into `out`; how far off `q` is. */
function leadTo(ship, q, out) {
  const far = q.position.distanceTo(ship.flight.position);
  out.copy(q.position).addScaledVector(q.velocity, LEADS * wallIn(far)).sub(ship.flight.position).normalize();
  return far;
}

/** Whether fire `f` has gone by whoever it was for, and all it does now is go away. */
const spent = (f) => (f.kind === 'wall' && f.who ? f.t > FIRE.wall.warns && wallAt(f.t, _wall).ahead > _to.copy(f.who.flight.position).sub(f.at).dot(forwardOf(f.turn, _fwd)) + 150 : false);
/** How many of its fires are in the air. */
const inAir = (ai) => ai.fire.reduce((n, f) => n + !spent(f), 0);
/** Whether point `at` is behind the pilot of `who`. */
const behind = (who, at) => forwardOf(who.flight.quaternion, _fwd).dot(_b.copy(at).sub(who.flight.position)) < 0;

/** The attack it takes next: each as dear as it is to its stage, and the dearer the longer it has not come; never the last again while there is another. */
function choose(ai) {
  if (ai.next) return ai.next;
  let best = null, most = 0;
  for (const what in ATTACKS) {
    const likes = ATTACKS[what].likes[ai.at - 1] ?? 0;
    if (likes === 0 || (what === ai.last && best)) continue;
    const score = likes * Math.min(4, ai.count - (ai.used[what] ?? -3)) * (0.6 + 0.8 * ai.draws.next()) * (what === ai.last ? 0.05 : 1);
    if (score > most) [best, most] = [what, score];
  }
  return best;
}

/** `what` is begun at `who`: it gets into place for it. */
export function begin(ship, what, who) {
  const { ai } = ship;
  ai.act = { what, who, mode: 'set', t: 0, fire: null, way: new Vector3(), goes: new Vector3() };
  return ai.act;
}

/** What it was on is over, or is given up (`did` false). */
function finish(ship, sim, did = true) {
  const { ai } = ship, { what } = ai.act;
  ai.rest = restAfter(ship, what, RESTS[ai.at - 1], sim.time);
  spend(ship, what);
  if (did) ai.used[what] = ++ai.count;
  ai.last = what;
  ai.act = ai.fly.hold = null;
}

/** It changes: whatever it was at is off, and what burns from its body goes out; what it let go burns on. */
export function dropAttacks(ship, sim) {
  const { ai } = ship;
  if (ai.act) finish(ship, sim, false);
  if (ai.fire.some((f) => f.rides)) ai.fire = ai.fire.filter((f) => !f.rides);
}

/** Its attacks a step on: what it is at, or the next. */
export function think(ship, sim, dt, helm) {
  const { ai } = ship, hold = ai.steers;
  if (!ai.act) {
    ai.rest -= dt;
    if (ai.rest > 0 || inAir(ai) >= AT_ONCE[ai.at - 1]) return;
    ai.next = choose(ai);
    if (!ai.next) return;
    const who = markOf(ship, sim, ai.next, helm, false);
    if (!who) return;
    begin(ship, ai.next, who);
    ai.next = null;
  }
  const { act } = ai, row = ATTACKS[act.what], held = act.mode !== 'set';
  act.t += dt;
  if (!held) {
    const who = markOf(ship, sim, act.what, helm, false);
    if (!who || act.t > PATIENCE) { finish(ship, sim, false); return; }
    act.who = who;
  } else if (act.mode === 'tell') markOf(ship, sim, act.what, helm, true); // (kept: see bossquarry.js)
  Object.assign(hold, { flies: false, pace: null, spin: null, tilts: null, quick: null, turn: null, whirls: null });
  ai.fly.hold = hold;
  const q = act.who.flight;
  if (!held) {
    const right = row.place(ship, act, q, hold);
    if (!right || inAir(ai) >= AT_ONCE[ai.at - 1] || (ai.fire.length > 0 && behind(act.who, ship.flight.position) && ai.fire.some((f) => !spent(f) && behind(act.who, f.at)))) return; // never both from behind
    row.light(ship, act, q, sim);
    act.fire = ai.fire[ai.fire.length - 1];
    act.fire.who = act.who;
    act.fire.of = act.what;
    act.mode = 'tell';
    act.t = 0;
    act.told = false;
    markOf(ship, sim, act.what, helm, true);
  }
  row.holds(ship, act, q, hold, dt);
  if (act.mode === 'tell' && act.t >= row.tell) [act.mode, act.t] = ['do', 0];
  if (act.mode === 'do' && act.t >= (row.frees ?? row.does)) finish(ship, sim);
}
/** Whom attack `what` is for (bossquarry.js): one for all is aimed at you while it can be. */
const markOf = (ship, sim, what, helm, held) => markFor(ship, sim, what, { seen: helm.visible(sim, ship), may: (f) => f.position.distanceToSquared(ship.flight.position) < REACH * REACH, held, ...(ATTACKS[what].all && { share: 0 }) });

// ---------- what they do ----------

let _ship = null, _fire = null, _dt = 0, _io = null;
/** Whoever fire `_fire` burns this step takes its blow, once, or its share so often. */
function scorch(o) {
  const f = _fire, row = ATTACKS[f.of], r = _io.radius(o);
  _p.copy(o.flight.position).sub(f.at).applyQuaternion(_inv);
  const last = f.struck.get(o.id);
  if (!BURNS[f.kind](f, _p, r, _dt)) return;
  if (row.takes ? last !== undefined && !(row.again && f.t - last >= row.again) : last !== undefined && f.t - last < BEAT) return;
  f.struck.set(o.id, f.t);
  strike(_ship, o, f.of, row.takes ?? row.burns * BEAT, _io, last === undefined);
}
/** It hits `o` with `what`, for `share` of a stock ship's hull; `first`: this fire had not yet. */
export function strike(ship, o, what, share, io, first = true) {
  if (first) io.emit('hit', o.flight.position, o, { of: what });
  io.damage(o, share * Math.min(STOCK, o.dmg.hullMax), o.flight.position.clone(), _a.copy(ship.flight.position).sub(o.flight.position).normalize().clone(), ship);
}

/**
 * What its fires do to the world, a step on. `io`: `each(fn)`, you and every wingman it may hit; `radius(ship)`, how near is a hit; `damage(ship,
 * amount, at, from, by)`; `emit(what, pos, who, more)`.
 */
export function burnGate(ship, dt, io) {
  const { ai, flight } = ship, { act } = ai;
  if (!ship.alive) return;
  if (act && act.mode === 'tell' && !act.told) {
    act.told = true;
    io.emit('sign', flight.position, act.who, { of: act.what, kind: act.fire.kind });
  }
  for (const f of ai.fire) {
    const spec = FIRE[f.kind];
    if (f.rides && !(f.kind === 'wall' && f.t > spec.warns)) {
      f.at.copy(flight.position);
      if (f.rides === 'whole') f.turn.copy(flight.quaternion);
    } else f.rides = null;
    if (!f.of || f.t < spec.warns) continue;
    if (!f.burning) { f.burning = true; io.emit('fires', f.at, f.who, { of: f.of, kind: f.kind }); }
    _ship = ship;
    _fire = f;
    _dt = dt;
    _io = io;
    _inv.copy(f.turn).invert();
    io.each(scorch);
    if (!ship.alive) return;
  }
}
