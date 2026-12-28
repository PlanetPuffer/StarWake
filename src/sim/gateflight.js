// How the Gate flies (docs/superpowers/specs/2026-12-27-starwake-boss-design.md, "How it moves"): as a wheel. It rolls about its own
// axis all the time; it comes at whoever it goes for, over or under or beside them, and on past, and comes about: it never stands off.
// Which way its face is turned is its own affair, not the way it goes: to whoever it goes for, flat over them, or edge on.
import { Quaternion, Vector3 } from 'three';
import { forwardOf } from './flight.js';
import { turnToward } from './devilfishflight.js';

/**
 * By stage: `pace` it goes and `turn` it comes about at (u/s, radians a second), `spin` it rolls at and `tilts` its axis at, `pass` how far off
 * whom it goes for it goes by (its middle), `past` how far beyond before it comes about; `edge`: every so many of its passes is on its edge; `lunge`: [every, for,
 * pace], a rush.
 */
export const FLIGHT = Object.freeze([
  { pace: 130, turn: 0.36, spin: 0.28, tilts: 0.36, pass: 480, past: 700, edge: 0 },                       // straight on, slowly
  { pace: 150, turn: 0.42, spin: 0.42, tilts: 0.4, pass: 440, past: 700, edge: 3 },                     // over you, and about
  { pace: 300, turn: 0.9, spin: 0.55, tilts: 0.5, pass: 640, past: 900, edge: 2 },                      // by you between its attacks, on its edge as often as on its face
  { pace: 70, turn: 0.4, spin: 0.16, tilts: 0.35, pass: 700, past: 700, edge: 2, lunge: [9, 2.2, 260] }, // it drifts, and lunges
  { pace: 250, turn: 1.15, spin: 0.9, tilts: 1.7, pass: 210, past: 620, edge: 0, lunge: [5, 1, 420] },    // small and quick
].map(Object.freeze));
const ACCEL = [60, 80, 80, 170, 320];  // u/s it gains or loses a second
const SPINS = 0.15;                    // radians a second it gains or loses of its roll, a second
const HOME = 0.82;                     // past this share of the arena it comes about whatever it was doing
const EDGE = 0.95;                     // …and past this one no attack takes it farther out
const LOOKS = 520;                     // so near whom it passes it turns flat to them, or edge on

const UP = new Vector3(0, 1, 0), AXIS = new Vector3(0, 0, 1);
const _off = new Vector3(), _way = new Vector3(), _side = new Vector3(), _face = new Vector3(), _h = new Vector3(), _was = new Vector3(), _q = new Quaternion();

/** What it wants of its flight: `leg` ('come' or 'past'), `count` its passes, `side` the way it goes by, `t` since its leg began and `rush` since its last lunge; `hold`: an attack's own way of flying it, `{ way (unless `flies` is false), pace, face, spin }`, any of it, and how quickly: `{ turn, tilts, quick, whirls }` in place of its stage's `turn`, `tilts`, ACCEL and SPINS. */
export const createGateFlight = () => ({ leg: 'come', t: 0, count: 0, rush: 0, side: new Vector3(0, 1, 0), way: new Vector3(0, 0, -1), face: new Vector3(0, 0, -1), pace: 0, spin: 0, hold: null });

const stageFlight = (stage) => FLIGHT[stage - 1];

/** It goes by on another side: over them, or under, or beside. */
function sideFor(fly, draws) {
  const a = draws.range(-0.5, 0.5) + (fly.count % 2 ? Math.PI : 0); // over and under by turns, and never the same twice
  fly.side.set(Math.sin(a), Math.cos(a), 0);
}

/** What it wants of its flight a step on: to go by flight `q`, in stage `stage`, in an arena `room` across from its middle; `avoid`: a way out of what is in its way. */
export function steerGate(ship, q, stage, room, avoid, draws, dt) {
  const { fly } = ship.ai, s = stageFlight(stage), f = ship.flight;
  fly.t += dt;
  fly.rush += dt;
  _off.copy(q.position).sub(f.position);
  const far = _off.length();
  _way.copy(_off).divideScalar(far || 1);
  _side.copy(fly.side).addScaledVector(_way, -fly.side.dot(_way));
  if (_side.lengthSq() < 1e-6) _side.crossVectors(_way, Math.abs(_way.y) < 0.9 ? UP : AXIS);
  _side.normalize();
  if (fly.leg === 'come') {
    fly.way.copy(_off).addScaledVector(_side, s.pass).normalize();
    if (far < s.pass * 1.25 || fly.t > 24) { fly.leg = 'past'; fly.t = 0; fly.way.copy(f.velocity).normalize(); }
  } else if (far > s.past || fly.t > 12) {
    fly.leg = 'come';
    fly.t = 0;
    fly.count++;
    sideFor(fly, draws);
  }
  if (f.position.length() > room * HOME) fly.way.addScaledVector(_h.copy(f.position).normalize(), -1.4).normalize();
  fly.way.addScaledVector(avoid, 0.5).normalize();
  // Its face: to them; near, flat over them; and on some of its passes, its edge.
  const edge = s.edge > 0 && fly.count % s.edge === s.edge - 1;
  if (edge) fly.face.crossVectors(fly.way, _way).normalize();
  else fly.face.copy(_way);
  if (fly.face.lengthSq() < 0.5) fly.face.copy(_way);
  if (!edge && fly.leg === 'past' && far > LOOKS) fly.face.copy(fly.way).lerp(_way, 0.5).normalize();
  const rushing = s.lunge && fly.leg === 'come' && fly.rush > s.lunge[0];
  if (rushing && fly.rush > s.lunge[0] + s.lunge[1]) fly.rush = 0;
  fly.pace = rushing ? s.lunge[2] : s.pace;
  if (fly.hold) {
    if (fly.hold.way && fly.hold.flies !== false) fly.way.copy(fly.hold.way);
    if (fly.hold.face) fly.face.copy(fly.hold.face);
    fly.pace = fly.hold.pace ?? fly.pace;
    // Past the edge it goes no farther out, as nobody it is after can; getting into place (`home`) it comes back in. A door goes through with it.
    const out = f.position.length() / room, along = fly.way.dot(_h.copy(f.position).normalize());
    if (out > EDGE && fly.hold.flies !== false && fly.hold.home !== null && (along > 0 || fly.hold.home)) {
      _h.multiplyScalar(-Math.max(0, along) - (fly.hold.home ? 5 * (out - EDGE) : 0)).add(fly.way);
      const left = _h.length();
      if (left < 0.05) fly.pace = 0; else { fly.way.copy(_h).divideScalar(left); fly.pace *= Math.min(1, left); }
    }
  }
}

/** Fly boss `ship`, in stage `stage`, a step on, by what it wants. */
export function flyGate(ship, stage, dt) {
  const f = ship.flight, { fly } = ship.ai, { hold } = fly, s = stageFlight(stage), speed = f.velocity.length(), quick = (hold?.quick ?? ACCEL[stage - 1]) * dt, whirls = (hold?.whirls ?? SPINS) * dt;
  if (speed > 1) _h.copy(f.velocity).divideScalar(speed); else _h.copy(fly.way);
  turnToward(_h, fly.way, Math.min(1, _h.angleTo(fly.way) * 2) * (hold?.turn ?? s.turn) * dt);
  f.velocity.copy(_h).multiplyScalar(speed + Math.min(quick, Math.max(-quick, fly.pace - speed)));
  f.position.addScaledVector(f.velocity, dt);
  // Its axis comes round to where its face should be, and it rolls about it.
  forwardOf(f.quaternion, _was);
  _face.copy(_was);
  turnToward(_face, fly.face, Math.min(1, _was.angleTo(fly.face) * 1.5) * (hold?.tilts ?? s.tilts) * dt);
  const want = hold?.spin ?? s.spin;
  fly.spin += Math.min(whirls, Math.max(-whirls, want - fly.spin));
  f.quaternion.premultiply(_q.setFromUnitVectors(_was, _face)).multiply(_q.setFromAxisAngle(AXIS, fly.spin * dt)).normalize();
}
