// What the Gate's attacks are and which comes when (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "Its sixteen attacks"):
// a row each in ATTACKS, stages 1 and 2's here, stage 3's in gateunfolded.js, stage 4's in gatebroken.js and stage 5's in gateheart.js. What each fire is shaped like, and so whom it burns, is
// gateshapes.js's; the world steps `burnGate` once its body stands where it will be drawn.
//
// An attack is `ai.act`: { what, who (the ship it is for), mode ('set': getting into place; 'tell': its sign; 'do'), t (seconds into
// that), fire (what it lit), way (a way of its own, fixed as its sign begins) }. It has its body until it is done with it (`over`); what it
// let go burns on in `ai.fire`, and only so many at once (AT_ONCE).
import { Quaternion, Vector3 } from 'three';
import { forwardOf } from './flight.js';
import { HULLS, STAGES, STEP } from '../gen/warships/gate/rig.js';
import { SHARE, markFor, restAfter, showsTill, spend } from './bossquarry.js';
import { changing, partOf } from './gatebody.js';
import { createGuns } from './gateguns.js';
import { aim, drawOff, faced, faceOn, flown, hastes, lightFire, onPlace } from './gatehelm.js';
import { STRAY, homing, inItsWay } from './gatestray.js';
import { HEART, endsWhole, stepLast } from './gateheart.js';
import { UNFOLDED, stepFold, stepLash } from './gateunfolded.js';
import { BROKEN, stepThrown, stepWheels } from './gatebroken.js';
import { BURNS, FIRE, RIVERS, WAR_DEEP, barrelMid, lasts, wallAt } from './gateshapes.js';

/** Fires and signs in the air at once, by its stage. */
export const AT_ONCE = [1, 2, 2, 2, 2];
/** So much of what its great fires do burns the hull through the shield, up or not. */
export const THROUGH = 0.2;
/** Seconds it rests after an attack, by its stage, and before its first. In stage 3, whose attacks are from farther off than most guns reach, it comes by them meanwhile (gateflight.js), so that every gun gets its turn. */
const RESTS = [0.8, 0, 1.6, 0.3, 0.4], FIRST = 2.5;
/** From stage 2, while what it let go still burns, it takes sooner what it can begin from where it is, so that both are in the air: one it would have to move so far for is half as dear. */
const NEARER = 300;
/** It gives up getting into place after this long, and takes another. */
const PATIENCE = 9;
/** Whoever is farther off than this is out of its reach. */
const REACH = 2600;
/** What burns for as long as you are in it takes its share so often. */
export const BEAT = 0.2;

const UP = new Vector3(0, 1, 0);
const _to = new Vector3(), _fwd = new Vector3(), _a = new Vector3(), _b = new Vector3(), _u = new Vector3(), _p = new Vector3(), _q = new Quaternion(), _inv = new Quaternion(), Z = new Vector3(0, 0, 1);
const _wall = {};

/** What its mind keeps of its attacks (`told`: what you have been told of once, stormfortfight.js firstTime). */
export const createAttacks = () => ({ act: null, rest: FIRST, last: null, used: {}, count: 0, told: new Set(), filled: false, through: new Map(), guns: createGuns(), steers: { way: new Vector3(), pace: null, face: new Vector3(), home: null, spin: null, tilts: null, quick: null, turn: null }, next: null, threw: Infinity, lets: null, mills: 0, whole: null });

/** Seconds from its sign till the wall is `far` off. */
const wallIn = (far) => FIRE.wall.warns + Math.max(0, far - FIRE.wall.from) / FIRE.wall.speed;
/** How much of the way they fly the wall is aimed ahead of whoever it is for: with all of it nobody who flies flat out could come farther on. */
const LEADS = 0.6;
/** How far off its middle it is aimed: so far away from the slice. */
const SHORT = 22;

/**
 * Each attack: `likes`, how dear it is to it by its stage (0, or none: never); `all`: it is for everyone before it, and aimed at you (else one in four is a squadmate's);
 * `wheels`: how it has its two wheels, broken (gatebroken.js stepWheels); `takes` a blow's harm, before the sector's scale (38 at the most: 40 in 100 of the lightest stock ship's hull and shield where that scale is greatest), or `burns` its harm a second; `near`, `far` how far off it is begun (`atOnce`: as soon as it stands right, seen or not: see WAITS); `tell` and `does` its seconds, or `over`, whether it is
 * done with its body; it is as well once all it lit has burnt out. `through`: it goes over them wherever they are, out of the sector too. `place` flies it there, true once it stands right; `light` begins its sign; `holds` flies it meanwhile.
 */
export const ATTACKS = Object.freeze({
  /** One wall as wide as itself, open in one slice, which turns. (In stage 3 only for want of others: it is what it can do with every horn and ship shot off.) */
  wall: {
    likes: [1, 0.6, 0.01], all: true, fire: 'wall', takes: 38, near: 680, far: 1000, tell: FIRE.wall.warns, does: 0.2,
    place(ship, act, q, hold) {
      const far = leadTo(ship, q, _to);
      hold.face.copy(_to);
      hold.tilts = 2.2;
      if (far < this.near + 40) drawOff(ship, q, hold, this.near - far); else if (far > this.far - 100) hold.pace = 190;
      return far > this.near && far < this.far && forwardOf(ship.flight.quaternion, _fwd).angleTo(_to) < 0.2;
    },
    light(ship, act, q) {
      const f = ship.flight, late = wallIn(q.position.distanceTo(f.position)), fire = lightFire(ship, 'wall', 0, { rides: 'place' }), way = act.way.copy(q.velocity).multiplyScalar((1 - LEADS) * late);
      // Which of its arcs sleeps: one whose slice is not where they come to if they only fly on; the faster they fly, the straighter back it is, where they come to as they slow.
      const open = wallAt(late, _wall).open, start = ship.ai.draws.int(0, 5);
      let best = 0, most = -Infinity;
      for (let k = 0; k < 6; k++) {
        const arc = (start + k) % 6;
        _u.set(Math.cos(arc * STEP + open), Math.sin(arc * STEP + open), 0).applyQuaternion(f.quaternion);
        const score = Math.min(-way.dot(_u), 0.85 * way.length()) - k;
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
      faced(hold, 40, 160, null, 0.9, FIRE.wall.turns);
    },
  },
  /** Six arms of fire from its rim, that turn with it: a wheel you are in the plane of. */
  pinwheel: {
    likes: [1, 0], all: true, fire: 'arms', burns: 30, near: 740, far: 1020, atOnce: true, tell: FIRE.arms.warns, does: FIRE.arms.ends - FIRE.arms.warns, follows: 0.3,
    /** On its edge to them, and to the way they fly, so whoever flies on stays in its plane. */
    place(ship, act, q, hold) {
      const f = ship.flight, far = _to.copy(q.position).sub(f.position).length(), fwd = forwardOf(f.quaternion, _fwd);
      _to.divideScalar(far);
      _a.crossVectors(_to, q.velocity);
      if (_a.length() < Math.max(10, 0.5 * q.velocity.length())) _a.copy(fwd).addScaledVector(_to, -fwd.dot(_to));
      if (_a.lengthSq() < 1e-3) _a.crossVectors(_to, Math.abs(_to.y) < 0.9 ? UP : Z);
      hold.face.copy(_a.normalize()).multiplyScalar(_a.dot(fwd) < 0 ? -1 : 1);
      hold.tilts = 1.6;
      if (far > this.far) { hold.way.copy(_to); hold.pace = 170; hold.flies = true; } else if (far < this.near + 60) drawOff(ship, q, hold, this.near - far);
      return far > this.near && far < this.far && fwd.angleTo(hold.face) < 0.1;
    },
    light(ship, act, q) {
      lightFire(ship, 'arms', 0, { rides: 'whole' });
      act.way.copy(forwardOf(ship.flight.quaternion, _fwd));
      act.goes.copy(q.position);
      act.runs = q.velocity.dot(act.way);
    },
    holds(ship, act, q, hold, dt) { // its plane is on them for `follows` s, and then goes on as they did; it drifts on in it
      const f = ship.flight;
      if (act.mode === 'tell' && act.t < this.follows) { act.goes.copy(q.position); act.runs = q.velocity.dot(act.way); }
      act.goes.addScaledVector(act.way, act.runs * dt);
      const off = Math.max(-120, Math.min(120, 2 * _to.copy(act.goes).sub(f.position).dot(act.way)));
      hold.face.copy(act.way);
      hold.way.copy(f.velocity).addScaledVector(act.way, -act.way.dot(f.velocity)).setLength(40).addScaledVector(act.way, off + act.runs);
      const pace = hold.way.length();
      hold.way.divideScalar(pace || 1);
      flown(hold, pace, 300, 4, 1.6, 0.9, 0.7);
    },
    /** Its arms go out as whoever it is for has been out of its plane a while, and it is after them again: not before they are out, or it would carry them along. */
    over(ship, act) {
      const off = Math.abs(_to.copy(act.who.flight.position).sub(ship.flight.position).dot(act.way));
      if (clearOf(act, off > 0.8 * FIRE.arms.high * FIRE.arms.wide + 50)) act.fire.ends = Math.min(act.fire.ends ?? Infinity, act.fire.t + 0.5);
      return act.t >= this.does || act.fire.t >= act.fire.ends;
    },
  },
  /** Fire from its whole rim, that falls all round whoever is under it, shuts, and comes up through them. */
  lid: {
    likes: [1, 0], fire: 'lid', takes: 36, near: 640, far: 820, tell: FIRE.lid.warns, does: FIRE.lid.ends - FIRE.lid.warns, follows: 1.2,
    /** How deep its hem falls round one `far` under it who goes down at `down`: `room` farther, more than they would come by themselves. */
    deepFor: (far, down, room) => far + room + down * (down > 0 ? 1.5 : 0.9),
    /** That room, for one who flies `fast` at the most: now less, now all that they can get out of in the time, `draw` 0 to 1. */
    roomFor: (fast, draw) => (0.1 + 0.9 * draw) * (3.8 * fast - 85),
    place(ship, act, q, hold) {
      const f = ship.flight, far = _to.copy(q.position).sub(f.position).length();
      _to.divideScalar(far);
      hold.face.copy(_to);
      // Over where they are going: the faster they fly, the more it is ahead of them, never on their tail; near the sector's edge, from inside it.
      _a.copy(q.velocity).multiplyScalar(1 / 45).sub(_to).addScaledVector(q.position, -Math.max(0, q.position.length() / ship.ai.room - 0.6) * 5 / (q.position.length() || 1)).setLength((this.near + this.far) / 2).add(q.position).addScaledVector(q.velocity, 0.5).sub(f.position);
      const left = _a.length();
      hold.way.copy(_a).divideScalar(left || 1);
      flown(hold, Math.min(280, 40 + left), 200, 1.6, 0.9);
      return far > this.near && far < this.far && forwardOf(f.quaternion, _fwd).angleTo(_to) < 0.2 && _to.dot(q.velocity) < 0.3 * q.velocity.length();
    },
    light(ship, act, q) {
      const far = _to.copy(q.position).sub(ship.flight.position).length(), room = this.roomFor(act.who.params.maxSpeed, ship.ai.draws.next()), fire = lightFire(ship, 'lid', 0, { rides: 'place', room, deep: this.deepFor(far, _to.normalize().dot(q.velocity), room) });
      aim(fire.turn, _to);
      act.way.copy(_to);
      act.goes.copy(q.velocity).addScaledVector(_to, -_to.dot(q.velocity)); // over them as they fly on, but no farther down after them
    },
    holds(ship, act, q, hold) {
      const pace = act.goes.length();
      if (act.mode === 'tell' && act.t < this.follows) { // (as deep as they are going just before it falls: who dived at once has it after them)
        const far = _to.copy(q.position).sub(ship.flight.position).dot(act.way);
        act.fire.deep = Math.max(act.fire.deep, this.deepFor(far, act.way.dot(q.velocity), act.fire.room));
      }
      hold.face.copy(act.way);
      hold.way.copy(pace > 1 ? act.goes : act.way).normalize();
      flown(hold, Math.min(130, pace), 260, 4);
    },
    /** Whoever it is for has been out from under it a while: it burns out where it is, and it is after them again. */
    over(ship, act) {
      const { fire } = act;
      _to.copy(act.who.flight.position).sub(fire.at);
      const down = _to.dot(forwardOf(fire.turn, _fwd)), wide = Math.sqrt(Math.max(0, _to.lengthSq() - down * down));
      if (clearOf(act, down > fire.deep + 60 || wide > FIRE.lid.r + 100)) { fire.gone = true; fire.rides = null; }
      return act.t >= this.does || fire.gone === true;
    },
  },
  /** Fire out of the rim of its hole, none inside; then, by turns, out of the hole itself. */
  barrel: {
    likes: [0, 1.2], all: true, burns: { hollow: 26, filled: 40 }, near: 480, far: 950, atOnce: true, tell: FIRE.hollow.warns, does: FIRE.hollow.comes + FIRE.hollow.stands + FIRE.hollow.goes, chains: 0.8, leads: 0.55, follows: 0.8,
    place(ship, act, q, hold) { return faceOn(ship, q, hold, this, 1); },
    light(ship, act, q) {
      const { ai } = ship, kind = ai.filled ? 'filled' : 'hollow';
      ai.filled = !ai.filled;
      act.chains = kind === 'hollow' && ai.draws.next() < this.chains;
      this.lay(ship, act, q, kind);
    },
    /** Fire `kind` laid on `q`: the hollow one's wall is where they will be, its middle to one side of the way they fly; the filled one, wide enough for both, between where they are and where they would be. */
    lay(ship, act, q, kind) {
      const fire = lightFire(ship, kind, 0, { rides: 'place', burns: this.burns[kind], who: act.who, of: 'barrel' });
      this.aims(ship, act, q, fire, ship.ai.draws.next() < 0.5 ? -1 : 1);
      return fire;
    },
    /** `fire` of it aimed at `q`, `side`: which way from them the hollow one's middle is. */
    aims(ship, act, q, fire, side) {
      const { kind } = fire, f = ship.flight, late = FIRE[kind].warns + 0.9 - fire.t;
      act.goes.copy(q.position).addScaledVector(q.velocity, kind === 'filled' ? this.leads * late : late);
      _to.copy(act.goes).sub(f.position);
      const far = _to.length();
      if (kind === 'hollow') {
        _u.crossVectors(_to, q.velocity.lengthSq() > 100 ? q.velocity : UP);
        if (_u.lengthSq() < 1) _u.crossVectors(_to, Math.abs(_to.y) < 0.9 * far ? UP : Z);
        const a = Math.asin(Math.min(0.9, FIRE.hollow.r / far)); // its axis turned from them by so much, they are in its wall
        act.goes.copy(f.position).addScaledVector(_to, Math.cos(a)).addScaledVector(_u.normalize(), side * Math.sin(a) * far);
      }
      aim(fire.turn, _to.copy(act.goes).sub(f.position).normalize());
      barrelMid(far, FIRE[kind].warns + 0.9 + FIRE[kind].sways, _mid);
      act.goes.sub(_a.set(_mid[0], _mid[1], 0).applyQuaternion(fire.turn));
    },
    holds(ship, act, q, hold) {
      const { ai } = ship, f = act.fire;
      if (f.kind === 'filled' && f.t < this.follows) this.aims(ship, act, q, f); // (it is on them as its eye takes light)
      onPlace(ship, act, f);
      hold.face.copy(act.way);
      hold.way.copy(act.way);
      flown(hold, f.kind === 'hollow' ? 20 : 45, 200, 4, 0.9); // (coming on faster, the hollow one burns who has got out of it)
      if (act.chains && f.t >= FIRE.filled.sways) { // its eye takes light as the wall dies: on them, wherever they went from it
        act.chains = false;
        ai.filled = false;
        act.fire = this.lay(ship, act, q, 'filled');
        Object.assign(act, { mode: 'tell', t: 0, told: false });
      }
    },
    /** Its sign's length, and whether it is done with its body. */
    signs: (act) => FIRE[act.fire.kind].warns,
    over: (ship, act) => { const f = FIRE[act.fire.kind]; return !act.chains && act.t >= f.comes + f.stands + f.goes; },
  },
  /** Itself, its face ablaze: it comes over them, and its door shuts. */
  door: {
    likes: [0, 1.3], all: true, fire: 'face', takes: 38, near: 880, far: 1350, tell: FIRE.face.warns, does: Infinity, through: true, pace: 480, leads: 0.7,
    place(ship, act, q, hold) {
      const comes = -_to.copy(q.position).sub(ship.flight.position).normalize().dot(q.velocity);
      _off.far = this.far;
      _off.tell = this.tell;
      _off.near = Math.min(this.far - 150, this.near + 4 * Math.max(0, comes)); // (one who flies at it meets it so much sooner)
      return faceOn(ship, q, hold, _off, 1);
    },
    /** How far off its hole goes by, `late` s on, one who flies `fast` at the most: as far into it for a slow ship as for a quick one. */
    aside: (late, fast) => 255 + 0.84 * fast * (late - 1.4),
    /** Seconds from its sign till it goes by one `far` off. */
    late(far) { return FIRE.face.warns + 0.6 + Math.max(0, far - 140) / this.pace; },
    light(ship, act, q) {
      const f = ship.flight, late = this.late(q.position.distanceTo(f.position)), fire = lightFire(ship, 'face', 0, { rides: 'place', door: 1 });
      act.goes.copy(q.position).addScaledVector(q.velocity, this.leads * late);
      _to.copy(act.goes).sub(f.position);
      _u.crossVectors(_to, q.velocity);
      if (_u.length() < 10 * _to.length()) _u.crossVectors(_to, Math.abs(_to.y) < 0.9 * _to.length() ? UP : Z);
      act.goes.addScaledVector(_u.normalize(), (ship.ai.draws.next() < 0.5 ? 1 : -1) * this.aside(late, act.who.params.maxSpeed)); // its hole goes by to one side of the way they fly: neither flying on nor slowing takes them into it
      aim(fire.turn, act.way.copy(act.goes).sub(f.position).normalize());
    },
    holds(ship, act, q, hold) {
      const f = ship.flight, { ai } = ship, left = _to.copy(q.position).sub(f.position).dot(act.way) / this.pace; // seconds till it is by them, wherever they have got to
      if (act.mode === 'tell') onPlace(ship, act, act.fire);
      hold.face.copy(act.way);
      hold.way.copy(act.way);
      flown(hold, act.mode === 'tell' ? 60 : this.pace, 420, 4, 1.5);
      act.fire.door = left > -1.1 ? 1 - ease01((SHUTS - left) / 0.5) : ease01((-left - 1.1) / 0.5);
      if (left < -0.4) act.fire.ends ??= act.fire.t + 0.9; // its face goes out behind them
      ai.body.door = act.fire.door;
      ai.moved = true;
    },
    over(ship, act) { return act.t > 0.5 && _to.copy(act.who.flight.position).sub(ship.flight.position).dot(act.way) < -1.7 * this.pace; },
    /** Whoever it catches goes through it, and is out behind it. */
    hits(ship, o, io) { ship.ai.through.set(o.id, 1.6); },
  },
  /** Its three warships fire at each other, across whoever is between them. */
  oldwar: {
    likes: [0, 1.1], all: true, fire: 'war', takes: 11, again: 0.3, near: 0, far: 1700, tell: FIRE.war.warns, does: FIRE.war.ends - FIRE.war.warns, spin: 0.5, meets: 3, out: 0,
    needs: (ship) => HULLS.some((i) => armed(ship, i)),
    /** It comes down over them till they are in the plane of its bows, just out from one of its rivers, which comes round to them `meets` seconds on. */
    place(ship, act, q, hold) {
      const f = ship.flight, fwd = forwardOf(f.quaternion, _fwd), w = RIVERS[act.river ?? this.river(ship, q)], r = w.far + this.out;
      const a = this.roundFor(w);
      _to.copy(q.position).sub(f.position);
      if (!act.set) { act.set = true; act.way.copy(_to).normalize(); }
      if (act.river === undefined && fwd.angleTo(act.way) < 0.25) act.river = this.river(ship, q);
      hold.face.copy(act.way);
      _a.set(Math.cos(a) * r, Math.sin(a) * r, -WAR_DEEP).applyQuaternion(f.quaternion); // where in it they are to be
      _a.sub(_to).negate(); // …and how far it is from there
      const left = _a.length();
      _a.multiplyScalar(1.1).add(q.velocity);
      const pace = _a.length();
      hold.way.copy(_a).divideScalar(pace || 1);
      flown(hold, Math.min(420, pace), 420, 4, 1.8, 0, 1);
      return left < 30 && fwd.angleTo(act.way) < 0.1;
    },
    /** How far round it they are to be as its sign begins, for river `w` to come to them when it should. */
    roundFor(w) { return w.round + Math.acos((w.far - FIRE.war.half) / (w.far + this.out)) + this.spin * this.meets; },
    /** The river, of those it can fire, for which they are on the side they fly to: in from it is back the way they came. */
    river(ship, q) {
      const on = riversOf(ship, _on), v = _u.copy(q.velocity).applyQuaternion(_q.copy(ship.flight.quaternion).conjugate());
      let best = 0, most = -Infinity;
      for (let n = 0; n < RIVERS.length; n++) { const a = this.roundFor(RIVERS[n]), along = v.x * Math.cos(a) + v.y * Math.sin(a); if (on[n] && along > most) [best, most] = [n, along]; }
      return best;
    },
    light(ship, act, q) {
      lightFire(ship, 'war', 0, { rides: 'whole', rivers: riversOf(ship, []) });
      act.goes.copy(q.velocity);
    },
    holds(ship, act, q, hold) { // over them as they fly on
      const pace = act.goes.length();
      hold.face.copy(act.way);
      hold.way.copy(pace > 1 ? act.goes : act.way).normalize();
      flown(hold, pace, 260, 4, 1.2, this.spin, 1.2);
      if (act.fire.t % 0.5 < 0.02) riversOf(ship, act.fire.rivers); // a gun shot off meanwhile is out of it
    },
  },
  /** A floor of its Hegemony ship's bursts and a ceiling of them, and the slot between, which closes and tilts. */
  slot: {
    likes: [0, 1.1, 0.8], fire: 'slot', takes: 12, again: 0.5, near: 500, far: 950, tell: FIRE.slot.warns, does: FIRE.slot.lays, aside: 110,
    needs: (ship) => armed(ship, HULLS[0]), // the Hegemony ship's
    place(ship, act, q, hold) { return faceOn(ship, q, hold, this, LEADS); },
    light(ship, act, q) {
      const f = ship.flight, late = FIRE.slot.warns + 1.4, fire = lightFire(ship, 'slot', 0, { rides: 'place' });
      act.goes.copy(q.position).addScaledVector(q.velocity, LEADS * late);
      _u.set(0, 1, 0).applyQuaternion(f.quaternion);
      act.goes.addScaledVector(_u, (_u.dot(q.velocity) > 0 ? -1 : 1) * this.aside); // so that they are above its middle, or under it, and going farther
      aim(fire.turn, act.way.copy(act.goes).sub(f.position).normalize());
    },
    holds(ship, act, q, hold) {
      if (act.fire.rides) onPlace(ship, act, act.fire);
      hold.face.copy(act.way);
      faced(hold, 60, 120, null, 0.9);
    },
  },
  ...UNFOLDED,
  ...BROKEN,
  ...HEART,
});

/** Its door's petals begin to shut so many seconds before it is by whoever it is for: they burn whoever is far from the middle of its hole as it goes by. */
const SHUTS = -0.05;
/** Whether whoever `act` is for has been clear of its fire for CLEAR seconds (`now`: they are). */
const CLEAR = 0.6;
function clearOf(act, now) {
  if (!now) act.clear = null; else act.clear ??= act.t;
  return now && act.t - act.clear >= CLEAR;
}

/** The way from `ship` to where `q` will be as the wall comes by, as it is aimed, into `out`; how far off `q` is. */
function leadTo(ship, q, out) {
  const far = q.position.distanceTo(ship.flight.position);
  out.copy(q.position).addScaledVector(q.velocity, LEADS * wallIn(far)).sub(ship.flight.position).normalize();
  return far;
}

const _mid = [0, 0], _off = { near: 0, far: 0, tell: 0 };
const ease01 = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
/** Whether its warship on arc `i` has any of her great guns. */
function armed(ship, i) {
  for (const p of ship.parts) if (p.alive && p.role === 'gategun' && partOf(p).arc === i) return true;
  return false;
}
/** Which of the rivers it can still fire, into `out`: one runs while either of its two ships has her great guns. */
function riversOf(ship, out) {
  for (let n = 0; n < RIVERS.length; n++) { const { ships } = RIVERS[n]; out[n] = armed(ship, ships[0]) || armed(ship, ships[1]); }
  return out;
}
const _on = [false, false, false];

/** Whether an attack of the Gate `ai` is at you: from its sign on, till what it lit has gone by. */
export const gateAtYou = (ai) => (ai.act !== null && ai.act.mode !== 'set' && !ai.act.who.wing) || ai.fire.some((f) => f.who && !f.who.wing && !spent(f));
/** Whether fire `f` has gone by whoever it was for, and all it does now is go away. */
const spent = (f) => f.gone === true || (f.kind === 'wall' && f.who ? f.t > FIRE.wall.warns && wallAt(f.t, _wall).ahead > _to.copy(f.who.flight.position).sub(f.at).dot(forwardOf(f.turn, _fwd)) + 150 : false);
/** How many of its fires are in the air. */
function inAir(ai) {
  let n = 0;
  for (const f of ai.fire) if (!spent(f)) n++;
  return n;
}
/** Whether point `at` is behind the pilot of `who`. */
const behind = (who, at) => forwardOf(who.flight.quaternion, _fwd).dot(_b.copy(at).sub(who.flight.position)) < 0;

/** Standing right, it holds its sign back till it is on the screen of whoever it is for, so many seconds at the most (after that it is only marked at the edge). */
const WAITS = 0.6, SCREEN = Math.cos(0.55);
const inFront = (q, at) => forwardOf(q.quaternion, _fwd).dot(_b.copy(at).sub(q.position).normalize()) > SCREEN;

/** Whether one more from where it stands would be the second from behind `who`: never both are. */
function behindToo({ ai, flight }, who) {
  if (ai.fire.length === 0 || !behind(who, flight.position)) return false;
  for (const f of ai.fire) if (!spent(f) && behind(who, f.at)) return true;
  return false;
}

/** The attack it takes next: each as dear as it is to its stage, and the dearer the longer it has not come; never the last again while there is another. */
function choose(ship, sim) {
  const { ai } = ship, off = sim.player.flight.position.distanceTo(ship.flight.position);
  if (ai.whole === 'due' && ai.husk) return 'whole';
  if (ai.next) return ai.next;
  let best = null, most = 0, again = null;
  for (const what in ATTACKS) {
    const { near, far, likes: all } = ATTACKS[what], likes = all[ai.at - 1] ?? 0, moves = ai.at > 1 && ai.fire.length > 0 ? Math.max(0, near - off, off - far) : 0;
    if (likes === 0 || (ATTACKS[what].needs && !ATTACKS[what].needs(ship))) continue;
    if (what === ai.last) { again = what; continue; }
    const score = likes * Math.max(0.1, Math.min(4, ai.count - (ai.used[what] ?? -3))) * (0.6 + 0.8 * ai.draws.next()) / (1 + moves / NEARER);
    if (score > most) [best, most] = [what, score];
  }
  return best ?? again;
}

/** `what` is begun at `who`: it gets into place for it. */
export function begin(ship, what, who) {
  const { ai } = ship;
  ai.act = { what, who, mode: 'set', t: 0, fire: null, way: new Vector3(), goes: new Vector3(), clear: null, waits: 0 };
  return ai.act;
}

/** What it was on is over, or is given up (`did` false). */
function finish(ship, sim, did = true) {
  const { ai } = ship, { what, fire } = ai.act;
  ai.rest = restAfter(ship, what, RESTS[ai.at - 1], sim.time);
  if (did && fire && ai.fire.includes(fire)) showsTill(ship, what, sim.time + (fire.ends ?? lasts(fire.kind)) - fire.t); // (a wingman goes on being told of what it let go)
  spend(ship, what);
  if (did) { ai.used[what] = ++ai.count; ai.last = what; } else ai.used[what] = ai.count; // (given up: something else first)
  if (what === 'door' && !ai.husk && ai.change === null) Object.assign(ai, { moved: true }).body.door = STAGES[ai.at - 1].door; // open again, as its stage has it
  if (what === 'whole' && did) endsWhole(ai);
  ai.act = ai.fly.hold = null;
}

/** Whether fire `f` still comes out of its body, or is only its sign. */
const bodily = (f) => f.rides !== null || f.t < FIRE[f.kind].warns || (f.kind === 'ship' && !f.body);
/** It changes: whatever it was at is off, and what burns from its body goes out; what it let go burns on. */
export function dropAttacks(ship, sim) {
  const { ai } = ship;
  if (ai.act) finish(ship, sim, false);
  ai.next = null;
  if (ai.fire.some(bodily)) ai.fire = ai.fire.filter((f) => !bodily(f));
}

/** Its attacks a step on: what it is at, or the next. */
export function think(ship, sim, dt, helm) {
  const { ai } = ship, hold = ai.steers;
  ai.room = sim.plan.arena ?? Infinity;
  stepLash(ship, dt);
  stepFold(ship, ATTACKS[ai.act?.what]?.folds, dt);
  stepWheels(ship, ATTACKS[ai.act?.what], dt);
  if (ai.whole === 'due' && ai.act?.mode === 'set' && ai.act.what !== 'whole') finish(ship, sim, false); // (its last is not to wait)
  if (!ai.act) {
    ai.rest -= dt;
    if (ai.rest > 0 || inAir(ai) >= AT_ONCE[ai.at - 1]) return;
    ai.next = choose(ship, sim);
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
  } else if (act.mode === 'tell' && !act.turned) markOf(ship, sim, act.what, helm, true); // (kept: see bossquarry.js)
  hold.flies = false;
  hold.home = !held ? true : row.through ? null : false;
  faced(hold);
  ai.fly.hold = hold;
  const q = act.who.flight;
  if (!held) {
    hastes(ship, hold);
    const right = row.place(ship, act, q, hold);
    if (right && !row.atOnce && !(inFront(q, ship.flight.position) || (act.waits += dt) > WAITS)) {
      if (!hold.flies) { hold.flies = true; hold.way.copy(ship.flight.velocity).normalize(); hold.pace = 0; hold.quick = 220; } // (coming on, it would be too near by then)
      return;
    }
    if (!right || inAir(ai) >= AT_ONCE[ai.at - 1] || behindToo(ship, act.who)) return;
    if (row.needs && !row.needs(ship)) { finish(ship, sim, false); return; } // (what it does it with was shot off meanwhile)
    row.light(ship, act, q, sim);
    act.fire = ai.fire[ai.fire.length - 1];
    act.fire.who = act.who;
    act.fire.of = act.what;
    act.mode = 'tell';
    act.t = 0;
    act.told = false;
    markOf(ship, sim, act.what, helm, true);
  }
  row.holds(ship, act, q, hold, dt, sim);
  if (act.mode === 'tell' && act.t >= (row.signs?.(act) ?? row.tell)) Object.assign(act, { mode: 'do', t: 0 });
  if (act.mode === 'do' && ((row.over ? row.over(ship, act) : act.t >= row.does) || !ai.fire.includes(act.fire))) finish(ship, sim);
}
/** What bossquarry.js is asked by: one, made once. */
const _asks = { at: null, seen: false, may: (f) => f.position.distanceToSquared(_asks.at) < REACH * REACH, held: false, share: SHARE };
/** Whom attack `what` is for (bossquarry.js): one for all is aimed at you while it can be. */
function markOf(ship, sim, what, helm, held) {
  _asks.at = ship.flight.position;
  _asks.seen = helm.visible(sim, ship);
  _asks.held = held;
  _asks.share = ATTACKS[what].all ? 0 : SHARE;
  return markFor(ship, sim, what, _asks);
}

// ---------- what they do ----------

/** The fires it lets go, and when: they burn on where they are, and it may turn to its next. */
const LOOSE = { wall: FIRE.wall.warns, slot: FIRE.slot.warns, mill: FIRE.mill.warns + FIRE.mill.shuts, whole: FIRE.whole.bursts };
/** Whether `o` goes through `host`, the Gate or a part of it, now: caught by its door, they are thrown out behind it, never carried on before it. */
export const throughIt = (host, o) => ((host.mount?.host ?? host).ai?.through?.size > 0 && (host.mount?.host ?? host).ai.through.has(o.id));
/** Whether `host` is the Gate, a part of it or what it has let go, whose hull only shoves: its ring rolls all the while, and its rim comes round faster than anyone could see. */
export const ofGate = (host) => (host.mount?.host ?? host).role === 'greatgate' || host.thrown === true;
let _ship = null, _fire = null, _dt = 0, _io = null;
/** Whoever fire `_fire` burns this step takes its blow, once, or its share so often. */
function scorch(o) {
  const f = _fire, row = ATTACKS[f.of], r = _io.radius(o);
  _p.copy(o.flight.position).sub(f.at).applyQuaternion(_inv);
  const last = f.struck.get(o.id);
  const burns = Number(BURNS[f.kind](f, _p, r, _dt, o.flight.position)); // 1, or the part of it where it burns less
  if (burns === 0) return;
  if (row.takes ? last !== undefined && !(row.again && f.t - last >= row.again) : last !== undefined && f.t - last < BEAT) return;
  f.struck.set(o.id, f.t);
  row.hits?.(_ship, o, _io);
  strike(_ship, o, f.of, burns * (row.takes ?? (f.burns ?? row.burns) * BEAT), _io, last === undefined);
}
let _stray = null;
/** Whoever is in the way of a horn or bow that flies home takes its blow, once. */
function rammed(o) {
  if (!inItsWay(_stray, o.id, o.flight.position, _io.radius(o))) return;
  _stray.burnt.add(o.id);
  _ship.ai.through.set(o.id, 0.8);
  strike(_ship, o, 'stray', STRAY.takes, _io, true);
}
/** It hits `o` with `what`, for `harm` before the sector's scale; `first`: this fire had not yet. */
function strike(ship, o, what, harm, io, first) {
  if (first) io.emit('hit', o.flight.position, o, { of: what });
  io.damage(o, harm, THROUGH, o.flight.position.clone(), _a.copy(ship.flight.position).sub(o.flight.position).normalize().clone(), ship);
}

/**
 * What its fires do to the world, a step on. `io`: `each(fn)`, you and every wingman it may hit; `radius(ship)`, how near is a hit; `damage(ship,
 * amount, through, at, from, by)`; `bolt`, as gateguns.js asks; `newId`, `drop`, as gatebody.js throwArc does; `seals(ship)`, its hull shut; `emit(what, pos, who, more)`.
 */
export function burnGate(ship, dt, io) {
  const { ai, flight } = ship, { act } = ai;
  if (!ship.alive) return;
  if (ai.through.size > 0) for (const id of ai.through.keys()) { const left = ai.through.get(id) - dt; if (left > 0) ai.through.set(id, left); else ai.through.delete(id); }
  if (act && act.mode === 'tell' && !act.told && !changing(ai)) {
    act.told = true;
    io.emit('sign', flight.position, act.fire.who, { of: act.what, kind: act.fire.kind });
  }
  stepThrown(ship, dt, io);
  if (stepLast(ship)) io.seals(ship);
  for (const { stray } of ai.gaps) if (stray && homing(stray)) { _ship = ship; _io = io; _stray = stray; io.each(rammed); if (!ship.alive) return; }
  for (const f of ai.fire) {
    if (changing(ai) && bodily(f)) continue; // (it began to this step: what comes out of its body is out, see dropAttacks)
    const spec = FIRE[f.kind];
    if (f.rides && !(f.t > LOOSE[f.kind])) {
      f.at.copy(flight.position);
      if (f.rides === 'whole') f.turn.copy(flight.quaternion);
    } else f.rides = null;
    ATTACKS[f.of]?.steps?.(ship, f, dt);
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
