// The prison barge's rocket drums (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 4). One drum fires at a time: it
// comes round to its mark, then sends its eight, a notch of the drum and a rocket, each out of the tube it lay in and through the guide;
// an empty tube stays empty till the drum, its turn over, fills again. From her third stage a drum now and then lets go all eight in one
// turn of itself, winding round one line, with a hole down the middle a ship can fly in: her corkscrew. A rocket is one of the world's
// missiles (ordnance.js), so all that stops or fools one does; what is hers alone is here: its way out of the tube, that it never passes
// through her, and how it winds. bargefight.js steps this, and hands in what swivels a drum.
import { Vector3 } from 'three';
import { DRUM, DRUMS, RADII, UNIT } from '../gen/warships/bargelayout.js';
import { bears, clearLine, mouthOf } from './bargebeam.js';
import { blockStands } from './bargebreak.js';
import { shipHit, stageOf } from './boss.js';
import { holdMark, markFor, restAfter, showsTill, spend } from './bossquarry.js';
import { begins, between, calledOff, hemmed, mayBegin } from './bargeturns.js';
import { barrel } from './pivots.js';
import { turnToward } from './steer.js';

const DEG = Math.PI / 180, TUBES = DRUM.tubes, NOTCH = (2 * Math.PI) / TUBES;

/**
 * A salvo: a drum turned to its mark for `tell` seconds, then a rocket every `apart`; `rest` by stage from its last to the next drum's turn; the drum full
 * again `refill` seconds after. At a mark from `near` to `reach` of the drum, its barrel within `aim` of them and its way there `pad` clear of all of her (half);
 * kept from that for `gives` seconds, it is over. A rocket flies straight for `straight` seconds, then turns after its mark at `turn` (radians a second), `speed` fast,
 * till `life` is over; each differs in both by up to `differs`. One takes `damage` before the sector's scale. `size`: how near a shot must pass to bring it down (ordnance.js).
 */
export const ROCKETS = Object.freeze({ first: 4, tell: 0.9, apart: 0.42, rest: Object.freeze([3.4, 3, 2.6, 2.2]), refill: 9, near: 150, reach: 1100, pad: 11, aim: 4 * DEG, gives: 2.5, straight: 0.35, speed: 215, turn: 1, differs: 0.15, life: 6.5, damage: 12, size: 8 });
/**
 * Her corkscrew, from stage `from`, in place of a full drum's salvo every `every` seconds by stage: for `tell` seconds the drum spins and the way it will go is
 * seen, turning with the drum toward where its mark will be; the last `stands` of them it is laid, and moves no more. Then all eight, `apart` from each other, wind `winds` radians a second round that line,
 * `round` off it once they have opened out over `opens` seconds, at `speed` along it for `long`. Each goes off beside a ship within `fuse` more than a rocket's own reach, so that there is no slipping between two of them:
 * the way through is down the middle, or wide, or where one has been shot out of it. Not at one she holds, or has a line on.
 */
export const CORKSCREW = Object.freeze({ from: 3, first: 1, every: Object.freeze([0, 0, 16, 12]), tell: 1.9, stands: 0.6, apart: 0.09, near: 300, reach: 950, winds: 3, round: 55, opens: 0.9, speed: 230, long: 1150, fuse: 16, damage: 24 });
const ROUND = 2 * Math.PI, PER_SECOND = Object.freeze({ notch: 4, spin: 14, goes: 18 }); // how fast a drum turns: a notch at a time, spun up, and as all eight go (radians a second)
const COMES = 8;     // a drum that is not round to its mark in so long gives it up
const LEAVES = 0.24; // seconds a corkscrew's rocket flies straight, out of its tube, before it winds
const AHEAD = 1;     // a salvo's rocket that would meet her within so long bears away
const OWN = 1.2;     // for so long a rocket is not asked about the drum it left
const PLATE = 0.7 * UNIT; // half as thick as a rocket is where it meets her

/** A drum's own state: `left` rockets in it, `turned` how far it is round (radians; tube `i` is before the guide at i notches), `fills` seconds to the next in, `on` whether it is after someone. */
export const createDrum = () => ({ left: TUBES, turned: 0, fills: 0, on: false });
/**
 * What her drums are at: `wait` till the next one's turn; `part` the drum whose turn it is, `own` its number, `who` it is for, `t` seconds into it, `next` till its next rocket, `blocked` how long it has been kept from firing; `winds` till a
 * corkscrew is due, `screw` the one there is: `mode` rest, spins, laid, flies; `from` and `dir` its line, `far` how far off its mark is, `aim` where it is laid, `left` seconds its last rockets have to fly; `flying` her rockets in the air.
 */
export const createRockets = () => ({
  wait: ROCKETS.first, part: null, own: -1, who: null, t: 0, next: 0, blocked: 0, turn: 0, winds: CORKSCREW.first,
  screw: { mode: 'rest', t: 0, left: 0, from: new Vector3(), dir: new Vector3(), aim: new Vector3(), far: 0 }, flying: [],
});

const works = (p) => p.alive && !(p.stun > 0), smooth = (t) => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const _mouth = new Vector3(), _way = new Vector3(), _to = new Vector3(), _a = new Vector3(), _b = new Vector3(), _u = new Vector3(), _v = new Vector3();
/** Where the head of the rocket before drum `p`'s guide lies, into `out`; its barrel's way into `way`. */
function tubeOf(p, out, way) {
  barrel(p, 0, way);
  return mouthOf(p, out).addScaledVector(way, -(DRUM.rests - DRUM.mouth[2]) * DRUM.s * UNIT);
}
const within = (p, f, { near, reach }) => { const d = f.position.distanceTo(p.flight.position); return d >= near && d <= reach; };

/** How far off its line a corkscrew's rocket is, `t` seconds out. */
export const openAt = (t) => CORKSCREW.round * smooth((t - LEAVES) / CORKSCREW.opens);
/** Whether a corkscrew from `from` along `way` for `far` winds clear of all of her, as wide as it is by then. */
function windsClear(ship, from, way, far, own) {
  let at = 0;
  for (const t of [0.4, 0.7, Infinity]) {
    const to = Math.min(far, t * CORKSCREW.speed), pad = ROCKETS.pad + (t === Infinity ? CORKSCREW.round : openAt(t));
    if (!clearLine(ship, _a.copy(from).addScaledVector(way, at), _b.copy(from).addScaledVector(way, to), pad, own)) return false;
    if ((at = to) >= far) return true;
  }
  return true;
}

/** Her drums a step on. `lay(ship, part, at, dt)` turns one toward `at`, how far off it it is left; `heldBy(ai, f)`: her beam has them, or a line on them. The rest as bargefight.js stepBarge has it, with `send(ship, spec)`, a rocket into the world, and `gone(o, at)`, one that goes off at `at`, harmless. */
export function stepRockets(ship, sim, dt, io, { lay, heldBy, told, turnOf }) {
  const { ai } = ship, r = ai.rockets, { screw } = r, drums = (ai.drums ??= ship.parts.filter((p) => p.role === 'rocketdrum')), stage = stageOf(ship);
  /** Whether drum `p`, the `i`th, can take a turn: it stands, and so does the block it may be on. */
  const mans = (p, i) => works(p) && blockStands(ai, Math.sign(DRUMS[i].at[0]));
  stepFlying(ship, r, dt, io);
  if (screw.mode === 'flies' && (screw.left -= dt) <= 0) screw.mode = 'rest';
  r.winds -= dt;
  if (r.part && !mans(r.part, r.own)) over(true);
  if (!r.part) begin();
  if (r.part) (screw.mode === 'spins' || screw.mode === 'laid' || r.winding ? wind : fire)();
  drums.forEach((p, i) => {
    if (!mans(p, i)) {
      p.ai.on = false;
      return;
    }
    const d = p.ai;
    if (p !== r.part) {
      const at = r.who?.alive ? r.who : sim.player, sees = at.alive && (at !== sim.player || ai.seen) && within(p, at.flight, ROCKETS) && bears(ship, p, at.flight.position, ROCKETS.pad, i);
      d.on = sees;
      lay(ship, p, sees ? at.flight.position : null, dt);
      if (d.left < TUBES && (d.fills -= dt) <= 0) {
        d.left++;
        d.fills += ROCKETS.refill / TUBES;
      }
    }
    if (!(p === r.part && (screw.mode === 'spins' || screw.mode === 'laid'))) { // the next tube round to the guide, or the one filled last
      const off = (TUBES - d.left) * NOTCH - d.turned;
      d.turned += Math.sign(off) * Math.min(Math.abs(off), (p === r.part && r.winding ? PER_SECOND.goes : PER_SECOND.notch) * dt);
    }
  });

  /** Its turn is over; `lost`: it was shot off, or stunned. */
  function over(lost = false) {
    const what = r.winding || screw.mode === 'spins' || screw.mode === 'laid' ? 'corkscrew' : 'rockets', took = r.t;
    if (what === 'corkscrew') {
      r.winds = restAfter(ship, what, CORKSCREW.every[stage - 1], sim.time, CORKSCREW.tell);
      if (screw.mode !== 'flies') {
        screw.mode = 'rest';
        calledOff(ai.turns);
        r.part.ai.turned = Math.atan2(Math.sin(r.part.ai.turned), Math.cos(r.part.ai.turned)); // back the short way
      }
    }
    if (r.part.ai.left < TUBES) showsTill(ship, what, sim.time + (what === 'corkscrew' ? screw.left : 3));
    r.wait = what === 'corkscrew' ? ROCKETS.rest[stage - 1] : restAfter(ship, what, ROCKETS.rest[stage - 1], sim.time, ROCKETS.tell);
    r.part.ai.fills = ROCKETS.refill / TUBES;
    r.part.ai.on = false;
    if (!lost && took > 0 && r.part.ai.left === 0) told(ai, 'empty', r.part.flight.position, r.who);
    spend(ship, what);
    Object.assign(r, { part: null, own: -1, who: null, t: 0, blocked: 0, winding: false });
  }

  /** The next drum's turn, if one is full and sees somebody: a corkscrew once that is due and there is room for it, or a salvo. */
  function begin() {
    r.wait -= dt;
    if (r.wait > 0) return;
    r.wait = 0;
    /** The next full drum round from the last that `can`. */
    const drumFor = (f, spec, can) => {
      for (let k = 1; k <= drums.length; k++) {
        const i = (r.turn + k) % drums.length, p = drums[i];
        if (mans(p, i) && p.ai.left === TUBES && within(p, f, spec) && can(p, i, f)) return i;
      }
      return -1;
    };
    const take = (what, who, i) => {
      holdMark(ship, what, sim.time);
      Object.assign(r, { part: drums[i], own: i, who, t: 0, next: 0, blocked: 0, turn: i, winding: false });
      r.part.ai.on = true;
    };
    if (stage >= CORKSCREW.from && r.winds <= 0 && screw.mode === 'rest') {
      const sees = (p, i, f) => { // by a line from its trunnions: its own is asked for as it is laid
        _way.copy(f.position).sub(p.flight.position).normalize();
        return bears(ship, p, f.position, ROCKETS.pad, i) && windsClear(ship, _to.copy(p.flight.position).addScaledVector(_way, 30), _way, f.position.distanceTo(p.flight.position) + 120, i);
      };
      const who = markFor(ship, sim, 'corkscrew', { seen: ai.seen, may: (f) => !heldBy(ai, f) && !hemmed(ai, f) && drumFor(f, CORKSCREW, sees) >= 0 });
      if (who && io.may(who) && mayBegin(ai.turns, 'corkscrew', who, sim.time)) {
        take('corkscrew', who, drumFor(who.flight, CORKSCREW, sees));
        begins(ai.turns, 'corkscrew', who);
        Object.assign(screw, { mode: 'spins', t: 0 });
        told(ai, 'spins', r.part.flight.position, who);
        return;
      }
    }
    const sees = (p, i, f) => bears(ship, p, f.position, ROCKETS.pad, i);
    const who = markFor(ship, sim, 'rockets', { seen: ai.seen, may: (f) => drumFor(f, ROCKETS, sees) >= 0 });
    if (!who || !io.may(who) || ((ai.turns.on === 'broadside' || ai.turns.on === 'fuel') && ai.turns.who === who)) return;
    take('rockets', who, drumFor(who.flight, ROCKETS, sees));
    between(ai.turns, 'rockets', who);
    told(ai, 'opens', r.part.flight.position, who);
  }

  /** The rocket before the guide goes, `speed` fast along the barrel; `more` is what the world is told of it. */
  function send(speed, more, what) {
    const p = r.part, from = tubeOf(p, new Vector3(), _way), vel = _way.clone().multiplyScalar(speed).add(ship.flight.velocity);
    const o = io.send(ship, { drum: true, ribbon: true, size: ROCKETS.size, pos: from, vel, turnRate: 0, speed: vel.length(), ...more });
    if (!o) return null;
    p.ai.left--;
    p.pivots[0].fired = sim.time;
    const f = { o, serial: o.serial, own: r.own, t: 0, turn: 0, speed: 0, wind: null };
    r.flying.push(f);
    told(ai, what, mouthOf(p, _mouth), r.who);
    return f;
  }

  /** A salvo a step on. */
  function fire() {
    const p = r.part, { who } = r, d = p.ai, R = ROCKETS;
    if (!who.alive || !io.may(who) || (who === sim.player && !ai.seen)) return over();
    r.t += dt;
    r.next -= dt;
    if (r.t > COMES + TUBES * R.apart + R.gives) return over(); // it never came round, or nothing more may be in the air
    const off = lay(ship, p, who.flight.position, dt), from = tubeOf(p, _to, _way), far = who.flight.position.distanceTo(from);
    if (r.t < R.tell || r.next > 0) return undefined;
    const round = Math.abs((TUBES - d.left) * NOTCH - d.turned) < 0.02;
    if (off > R.aim || !round || !within(p, who.flight, R) || !clearLine(ship, from, _b.copy(from).addScaledVector(_way, far), R.pad, r.own)) {
      return off > R.aim || !round || (r.blocked += dt) < R.gives ? undefined : over(); // it is coming round, or waits for its way to clear
    }
    r.blocked = 0;
    r.next = R.apart;
    const odd = 1 + R.differs * Math.sin(r.flying.length * 2.4 + d.left * 1.7), f = send(R.speed, { damage: R.damage, life: R.life, target: who, targetId: who.id }, 'rocket');
    if (f) Object.assign(f, { turn: R.turn * odd, speed: R.speed * (2 - odd) });
    return d.left === 0 ? over() : undefined;
  }

  /** A corkscrew a step on: the drum spinning, its line laid, then all eight. */
  function wind() {
    const p = r.part, { who } = r, d = p.ai, C = CORKSCREW;
    r.t += dt;
    if (r.winding) { // they go, along the line as it was laid
      lay(ship, p, screw.aim, dt);
      if (d.left === 0) return over();
      if ((r.next -= dt) > 0) return undefined;
      r.next += C.apart;
      const i = TUBES - d.left, f = send(C.speed, { damage: C.damage, fuse: C.fuse, life: C.long / C.speed + LEAVES }, 'uncoils');
      if (!f) return over(); // no room for one more in the air
      f.wind = { start: f.o.pos.clone(), way: _way.clone(), on: _a.copy(f.o.pos).sub(screw.from).dot(screw.dir), from: screw.from.clone(), dir: screw.dir.clone(), at: i * NOTCH };
      return undefined;
    }
    screw.t += dt;
    if (screw.mode === 'spins') d.turned = (d.turned + PER_SECOND.spin * smooth(screw.t / C.tell) * dt) % ROUND;
    else d.turned += (2 * ROUND - d.turned) * Math.min(1, dt / Math.max(dt, C.tell - screw.t + dt)); // its first tube to the guide just as they go
    if (!who.alive || !io.may(who) || heldBy(ai, who.flight) || (screw.mode === 'spins' && who === sim.player && !ai.seen)) return over(); // called off
    if (screw.mode === 'spins') io.ahead(who.flight.position, who.flight.velocity, turnOf(ai, who), Math.max(C.stands, C.tell - screw.t) + who.flight.position.distanceTo(p.flight.position) / C.speed, screw.aim);
    const off = lay(ship, p, screw.aim, dt);
    tubeOf(p, screw.from, _way);
    screw.dir.copy(screw.aim).sub(screw.from);
    screw.far = screw.dir.length();
    screw.dir.divideScalar(screw.far);
    const round = off <= ROCKETS.aim, clear = round && windsClear(ship, screw.from, screw.dir, screw.far + 120, r.own);
    if (screw.mode === 'spins' && screw.t >= C.tell - C.stands && clear) {
      screw.mode = 'laid';
      screw.t = C.tell - C.stands;
      told(ai, 'laid', screw.from, who);
    } else if (!clear && (screw.mode === 'laid' || (round && (r.blocked += dt) > ROCKETS.gives) || r.t > COMES)) return over();
    if (screw.mode === 'spins' || screw.t < C.tell) return undefined;
    Object.assign(screw, { mode: 'flies', left: C.long / C.speed + TUBES * C.apart });
    d.turned = 0;
    Object.assign(r, { winding: true, next: 0 });
    return undefined;
  }
}

/** Whether a rocket's way from `a` to `b` meets her hull, or a drum of hers that stands, but the `own`th. */
function meetsHer(ship, a, b, own) {
  if (shipHit(ship, a, b, PLATE, 1) !== null) return true;
  let n = -1;
  return ship.parts.some((p) => p.role === 'rocketdrum' && ++n !== own && p.alive && p.flight.position.distanceTo(b) < RADII.rocketdrum + PLATE);
}
/** Whether no part of her hull is between rocket `o` and `at`. */
const openTo = (ship, o, at) => shipHit(ship, o.pos, at, ROCKETS.pad, 1) === null;
/** Her rockets in the air a step on: out of its tube one turns after its mark, but not while she is between them, and bears away from her, or winds; one that would meet any of her goes off there. */
function stepFlying(ship, r, dt, io) {
  for (let k = r.flying.length - 1; k >= 0; k--) {
    const f = r.flying[k], { o } = f;
    if (!o.active || o.serial !== f.serial) {
      r.flying.splice(k, 1);
      continue;
    }
    if (f.t > 0 && o.pos.distanceTo(ship.flight.position) < ship.radius + 60 && meetsHer(ship, o.prev, o.pos, f.t < OWN ? f.own : -1)) {
      io.gone(o);
      r.flying.splice(k, 1);
      continue;
    }
    f.t += dt;
    if (f.wind) {
      wound(f, f.t + dt, _to);
      o.vel.copy(_to).sub(o.pos).divideScalar(dt); // to where it is to be a step from now
      o.speed = o.vel.length();
    } else if (f.t >= ROCKETS.straight && o.target) {
      Object.assign(o, { speed: f.speed, turnRate: openTo(ship, o, o.target.flight.position) ? f.turn : 0 });
      if (!openTo(ship, o, _a.copy(o.vel).sub(ship.flight.velocity).multiplyScalar(AHEAD).add(o.pos))) { // off from her keel's line
        o.turnRate = 0;
        _b.copy(o.pos).sub(ship.flight.position);
        _b.addScaledVector(_u.set(0, 0, 1).applyQuaternion(ship.flight.quaternion), -_b.dot(_u)).add(o.pos);
        turnToward(o.vel, o.pos, _b, f.turn * dt, f.speed);
      }
    }
  }
}
/** Where corkscrew rocket `f` is `t` seconds out, into `out`: straight out of its tube, then onto its own turn round the line. */
function wound({ wind: { start, way, on, from, dir, at } }, t, out) {
  const { speed, winds } = CORKSCREW, open = openAt(t), a = at + winds * t;
  _u.set(0, 1, 0).addScaledVector(dir, -dir.y);
  if (_u.lengthSq() < 1e-4) _u.set(1, 0, 0).addScaledVector(dir, -dir.x);
  _v.crossVectors(dir, _u.normalize());
  out.copy(from).addScaledVector(dir, on + speed * t).addScaledVector(_u, open * Math.cos(a)).addScaledVector(_v, open * Math.sin(a));
  return out.lerp(_a.copy(start).addScaledVector(way, speed * t), 1 - smooth((t - LEAVES) / (CORKSCREW.opens * 0.7)));
}
/** How far along its line the last of a corkscrew under way is. */
export const lastOf = (screw) => Math.max(0, CORKSCREW.long - screw.left * CORKSCREW.speed + CORKSCREW.apart * CORKSCREW.speed);
/** Whether a corkscrew of `barge`'s comes at whoever flies `f`, or is about to. */
export const screwOn = (barge, f) => { const { rockets: r } = barge.ai; return r.screw.mode !== 'rest' && (r.screw.mode === 'flies' || r.who?.flight === f); };
