// How the Devilfish flies (docs/superpowers/specs/2026-12-27-devilfish-boss-design.md, §2). It never stops: it has no throttle and
// no stick, but a way it wants to go (`ai.fly.way`), how fast (`pace`) and how level (`lean`), and it comes round to them no faster
// than so great a thing can; the world flies it by `flyRay` in place of a ship's flight. For an attack that is a shape it turns its
// face to its mark (`face`) and slips on across them (`slipBy`), so that they see it whole. What it wants is the wheel's (`wheel`):
// round whoever it goes for, over their back, down and about, back beneath them, and out into the next turn the other way.
import { Matrix4, Vector3 } from 'three';
import { forwardOf } from './flight.js';

export const PACE = Object.freeze({ wheel: 170, tight: 110, least: 90, most: 300 }); // u/s over what it goes round
const ACCEL = 90;             // it gains and loses speed by this much a second, at its ordinary haste
const TURN = 1.05;            // radians a second it comes about, at most
const TURN_EASE = 2.6;        // …and full on until within 1 / this of its way
const TURNS = 3.2;            // …however keen it is, never more than so many times that
const ROLL = 2.4;             // …and rolls
const SLIP = 1.25;            // its nose stands at most this far off the way it goes (radians), as it slips by with its face to you…
const SLIPS = 1.7, FACES = 1.5; // …comes to that and goes back in 1 / this seconds, and turns so fast (radians a second) after whoever it faces
const LOST_WING = 2 / 3;      // the share of its turn left to the side of an outer wing it has lost
const NODS = 3;             // …and it never comes round faster than this
/** The wheel: how far out a turn begins and ends, the way round it goes, how far over and under them it passes, how far past it flies, and how far on it stays level till. */
export const WHEEL = Object.freeze({ out: [420, 320], round: 3, longest: 9, pass: 62, past: 430, clear: 170, dive: 0.42, level: 380, far: 760 });
/** …with both horns gone, when it keeps off. */
export const SHY = Object.freeze({ out: [470, 420], pass: 150 });
/** With both outer wings gone it comes straight, again and again: how far past it flies before it comes about. */
const STRAIGHT = 480;

const UP = new Vector3(0, 1, 0);
const _h = new Vector3(), _nose = new Vector3(), _was = new Vector3(), _pull = new Vector3(), _up = new Vector3(), _right = new Vector3(), _off = new Vector3(), _way = new Vector3(), _to = new Vector3(), _m = new Matrix4();
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** `v` turned toward unit `to`, at most `most` radians, in place; both unit vectors. */
export function turnToward(v, to, most) {
  const a = v.angleTo(to);
  if (a <= most) return v.copy(to);
  _off.copy(to).addScaledVector(v, -to.dot(v)); // the way round to it, square to where it is
  if (_off.lengthSq() < 1e-10) _off.crossVectors(v, Math.abs(v.y) < 0.9 ? UP : _right.set(1, 0, 0));
  return v.multiplyScalar(Math.cos(most)).addScaledVector(_off.normalize(), Math.sin(most)).normalize();
}

/** What it wants of its flight (`keen`: how much harder it comes about and gathers way than else; `face`: whom its nose is to, a unit way, or null: the way it goes; `faced`, `slip`: how it stands to that), and where it is in the wheel: `leg` (turn, over, down, under, away or in), for how long, which `side` it goes round, how far it has `swept` of this turn. */
export const createFlight = () => ({ way: new Vector3(0, 0, -1), pace: PACE.wheel, haste: 1, turn: 1, keen: 1, lean: null, face: null, toward: new Vector3(), faced: new Vector3(), tilt: new Vector3(), slip: 0, leg: 'turn', t: 0, side: 1, swept: 0, under: false, bank: 0 });

/** Where its nose points this step, into _nose: from where it did, no faster than NODS, to the way it goes, `_h`, or off that toward whom it faces. */
function noseOf({ flight, ai: { fly } }, dt) {
  if (fly.face && fly.slip === 0) fly.faced.copy(_h);
  if (fly.face) turnToward(fly.faced, fly.face, FACES * fly.keen * dt);
  fly.slip = clamp(fly.slip + (fly.face ? SLIPS : -SLIPS) * dt, 0, 1);
  _nose.copy(_h);
  if (fly.slip > 0) turnToward(_nose, fly.faced, Math.min(SLIP, _h.angleTo(fly.faced)) * fly.slip * fly.slip * (3 - 2 * fly.slip));
  turnToward(forwardOf(flight.quaternion, _was), _nose, NODS * dt);
  _nose.copy(_was);
}

/** Fly boss `ship` a step on, by what it wants. */
export function flyRay(ship, dt) {
  const f = ship.flight, { fly, lost } = ship.ai, speed = f.velocity.length();
  if (speed > 1) _h.copy(f.velocity).divideScalar(speed); else forwardOf(f.quaternion, _h);
  _was.copy(_h);
  const now = speed + clamp(fly.pace - speed, -ACCEL * fly.haste * fly.keen * dt, ACCEL * fly.haste * fly.keen * dt);
  const right = _right.set(1, 0, 0).applyQuaternion(f.quaternion);
  right.addScaledVector(_h, -right.dot(_h)).normalize(); // of the way it goes: its nose may stand well off that
  const toward = fly.way.dot(right);
  const most = TURN * Math.min(TURNS, fly.turn * fly.keen) * ((toward > 0 ? lost.wingR : lost.wingL) ? LOST_WING : 1);
  turnToward(_h, fly.way, Math.min(1, _h.angleTo(fly.way) * TURN_EASE) * most * dt);
  // It leans into its turn, as far as its turn is hard, unless it holds itself some other way.
  _pull.copy(_h).sub(_was).divideScalar(TURN * dt);
  fly.bank += (_pull.dot(right) - fly.bank) * Math.min(1, 4 * dt);
  _up.set(0, 1, 0).applyQuaternion(f.quaternion);
  const lean = fly.lean ?? _way.copy(UP).addScaledVector(_pull, 2.6);
  noseOf(ship, dt);
  _to.copy(lean).addScaledVector(_nose, -lean.dot(_nose));
  _up.addScaledVector(_nose, -_up.dot(_nose));
  if (_up.lengthSq() < 1e-8) _up.crossVectors(right, _nose);
  _up.normalize();
  if (_to.lengthSq() > 1e-6) turnToward(_up, _to.normalize(), Math.min(1, _up.angleTo(_to) * 2) * ROLL * dt);
  _up.addScaledVector(_nose, -_up.dot(_nose)).normalize();
  _right.crossVectors(_nose, _up);
  f.quaternion.setFromRotationMatrix(_m.makeBasis(_right, _up, _to.copy(_nose).negate()));
  f.velocity.copy(_h).multiplyScalar(now);
  f.position.addScaledVector(f.velocity, dt);
  f.boosting = now > PACE.wheel * 1.25;
}

const leg = (fly, name) => { fly.leg = name; fly.t = 0; };
/** It wants to go along `way` (any length) at `pace` over what flight `q` flies, `most` in all. */
export function go(fly, way, pace, q, most = PACE.most) {
  _way.copy(way).normalize().multiplyScalar(pace).add(q.velocity);
  fly.pace = clamp(_way.length(), PACE.least, most);
  fly.way.copy(_way).normalize();
}

/** Round flight `q`, `r` out and level with it, at `pace` over it, on the side it goes: how far round it went this step (radians). */
export function circle(ship, q, r, pace, dt, most) {
  const f = ship.flight, { fly } = ship.ai, off = _to.copy(f.position).sub(q.position), d = Math.max(Math.hypot(off.x, off.z), 1);
  const x = off.x / d, z = off.z / d, inward = clamp((d - r) / 90, -1.2, 1.2);
  go(fly, _off.set(-z * fly.side - x * inward, clamp(-off.y / 160, -0.5, 0.5), x * fly.side - z * inward), pace, q, most);
  _was.copy(f.velocity).sub(q.velocity);
  return (Math.abs(_was.x * -z + _was.z * x) / d) * dt;
}

const RIDES = 40;   // how far over whom it slips by it goes…
const TILTS = 0.3;  // …and how far it leans that way, all but level: its wings are seen their whole width
const NEARS = 0.2; // the least share of its way that is toward whom it slips by: it faces them, so it cannot back off
/** Across flight `q` to its `side`, `out` off and a little over them, at `pace` over them, its face to them. */
export function slipBy(ship, q, out, side, pace) {
  const f = ship.flight, { fly } = ship.ai, off = _to.copy(f.position).sub(q.position), d = Math.max(Math.hypot(off.x, off.z), 1), x = off.x / d, z = off.z / d;
  const inward = clamp((d - out) / 120, -1, 1);
  go(fly, _off.set(-z * side - x * inward, clamp((RIDES - off.y) / 160, -0.4, 0.4), x * side - z * inward), pace, q);
  fly.face = fly.toward.copy(off).normalize().negate();
  const near = fly.way.dot(fly.face);
  if (near < NEARS) fly.way.addScaledVector(fly.face, NEARS - near).normalize();
  fly.lean = fly.tilt.copy(fly.way).multiplyScalar(TILTS).add(UP);
}

/** The leg that brings it at flight `q`: over it or under it, whichever is next, but not the way it is climbing or diving. */
export function comeAt({ flight: f, ai: { fly } }, q) {
  const rises = q.velocity.y, free = f.position.distanceTo(q.position) > 260;
  if (free && Math.abs(rises) > 10) {
    const want = rises > 0 ? 'under' : 'over';
    if (fly.leg !== want) leg(fly, want);
  } else if (fly.leg !== 'over' && fly.leg !== 'under') leg(fly, fly.under ? 'over' : 'under');
}
/** …that which keeps it on round them, the way it is going… */
export function circleOn(fly) { fly.swept = 0; leg(fly, 'turn'); }
/** …that which brings it over them, as high as it is… */
export function overThem(fly) { leg(fly, 'over'); }
/** …and that which takes it on past them, `under` or over, and about. */
export function passOn(fly, under) { fly.under = under; leg(fly, 'past'); }

/** The wheel round flight `q` over a step: what it wants of its flight, and the next leg once this one is flown. */
export function wheel(ship, q, dt) {
  const f = ship.flight, { fly, lost } = ship.ai, shy = lost.hornR && lost.hornL ? SHY : WHEEL, blunt = lost.wingR && lost.wingL;
  const off = _to.copy(f.position).sub(q.position), flat = Math.hypot(off.x, off.z), far = off.length();
  fly.t += dt;
  fly.haste = 1;
  fly.turn = 1;
  fly.lean = null;
  if (far > WHEEL.far && fly.leg !== 'over' && fly.leg !== 'under') leg(fly, fly.under ? 'over' : 'under');
  if (blunt && fly.leg === 'turn') leg(fly, fly.under ? 'over' : 'under');
  switch (fly.leg) {
    case 'turn': { // round them, its back to them, drawing in
      const share = Math.min(1, fly.swept / WHEEL.round);
      fly.swept += circle(ship, q, shy.out[0] + (shy.out[1] - shy.out[0]) * share, PACE.wheel - 40 * share, dt);
      if (fly.swept > WHEEL.round || fly.t > WHEEL.longest) leg(fly, fly.under ? 'over' : 'under');
      break;
    }
    case 'over':
    case 'under': { // at them, level, so far over or under
      const s = fly.leg === 'over' ? 1 : -1, close = far < WHEEL.level;
      const when = Math.max(0, flat / Math.max(60, _was.copy(f.velocity).sub(q.velocity).length()));
      _pull.copy(off).multiplyScalar(-1);
      _pull.y += s * shy.pass;
      // It is at its height well before it is at them.
      if (close) _pull.y = clamp((_pull.y / Math.max(0.35, when - 0.7)) * 1, -90, 90) * when;
      go(fly, _pull, close ? PACE.tight + 40 : PACE.wheel, q);
      if (close) fly.lean = UP;
      fly.turn = 1.25;
      if (flat < 280 && (off.x * _was.x + off.z * _was.z) > 0) {
        fly.under = s < 0;
        leg(fly, 'past');
      } else if (fly.t > 12) leg(fly, 'past');
      break;
    }
    default: { // on past, falling away below them after it was over, or rising out after it was under
      _pull.copy(f.velocity).sub(q.velocity).setY(0);
      if (_pull.lengthSq() < 1) forwardOf(f.quaternion, _pull).setY(0);
      _pull.normalize();
      _pull.y = (fly.under ? 1 : -1) * WHEEL.dive * clamp((flat - WHEEL.clear) / 80, 0, 1); // level till its wings are clear of them
      go(fly, _pull, PACE.wheel, q);
      if (flat > (blunt ? STRAIGHT : WHEEL.past) || fly.t > 5) {
        if (fly.under) { // out into the next turn, the other way round
          fly.side = -fly.side;
          fly.swept = 0;
          leg(fly, 'turn');
        } else leg(fly, 'under');
      }
    }
  }
}
