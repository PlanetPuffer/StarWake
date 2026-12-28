// How an attack of the Gate's has its body (gateattacks.js, gateunfolded.js): its face brought round to whoever it is for, room made or
// closed, its fire lit and held on the place it is aimed at. All of it is said by `hold`, which gateflight.js flies it by.
import { Quaternion, Vector3 } from 'three';
import { forwardOf } from './flight.js';

const UP = new Vector3(0, 1, 0), _fwd = new Vector3(), _b = new Vector3(), _q = new Quaternion();

/** Its fire `kind` lit from where it is, `t` seconds on; `more`: whom it is for, and how it goes with it (`rides`: 'place', or 'whole', its roll too). */
export function lightFire({ ai, flight }, kind, t = 0, more = null) {
  const fire = { kind, t, at: flight.position.clone(), turn: flight.quaternion.clone(), who: null, rides: null, struck: new Map(), ...more };
  ai.fire.push(fire);
  return fire;
}
/** `turn` brought round, least of all, till its fire goes along `dir`. */
export const aim = (turn, dir) => turn.premultiply(_q.setFromUnitVectors(forwardOf(turn, _fwd), dir));

/** How quickly it gets into place, by its stage: how fast it goes at the most, and what it gains or loses of that a second. */
const HASTE = [[330, 220], [450, 420], [520, 520], [520, 520], [520, 520]];
/** …from stage 2 slowing in time to stand there, `left` to go from one who comes after it at `after`. */
const paceFor = (stage, left, after) => { const [most, quick] = HASTE[stage - 1]; return stage === 1 ? most : Math.min(most, Math.max(0, after) + Math.sqrt(2 * quick * Math.max(20, left))); };

/** From stage 2 it gains and loses its way so quickly for all it does to get into place, or it would fly on past it. */
export function hastes(ship, hold) { if (ship.ai.at > 1) hold.quick = HASTE[ship.ai.at - 1][1]; }

/** Nearer than this to its heart, they are among its petals. */
const WITHIN = 380;
/** Its body lets `who` through it for a second: it rolls over them, or draws off by them, and one its hull shoves along before it would never be by it. */
export const goesThrough = (ship, who) => ship.ai.through.set(who.id, 1.2);
/** It makes room between it and `q`, `short` more at the least, quickly, its face to them still: on by them the way it goes, and never out over the sector's edge. */
export function drawOff(ship, q, hold, short) {
  goesThrough(ship, ship.ai.act.who);
  const f = ship.flight, out = f.position.length() / ship.ai.room;
  hold.way.copy(f.position).sub(q.position).normalize();
  if (ship.ai.at === 5 && q.position.distanceTo(f.position) < WITHIN) { // among its petals: straight off them by its open face or its back, or a petal takes them along
    forwardOf(f.quaternion, _b);
    const back = hold.way.dot(_b) < 0;
    hold.way.copy(_b).multiplyScalar(back ? -1 : 1);
    hold.face.copy(_b);
    Object.assign(hold, { flies: true, pace: 520, quick: HASTE[4][1], turn: 1.6 });
    return;
  }
  const after = hold.way.dot(q.velocity);
  hold.way.addScaledVector(_b.copy(f.velocity).normalize(), 0.5);
  if (out > 0.6) hold.way.addScaledVector(_b.copy(f.position).normalize(), -Math.max(0, hold.way.dot(_b)) - 2 * (out - 0.6));
  if (hold.way.lengthSq() < 0.05) hold.way.crossVectors(f.position, UP);
  hold.way.normalize();
  hold.flies = true;
  hold.pace = paceFor(ship.ai.at, short + 60, after);
  hold.quick = HASTE[ship.ai.at - 1][1];
  hold.turn = 1.6;
}
/** It comes at `q`, `long` farther off than it should be: straight for them, not round by the way it flies when it is at nothing. */
export function closeIn(ship, q, hold, long) {
  const f = ship.flight;
  hold.way.copy(q.position).sub(f.position).normalize();
  hold.pace = paceFor(ship.ai.at, long, hold.way.dot(q.velocity));
  hold.flies = true;
  hold.quick = HASTE[ship.ai.at - 1][1];
  hold.turn = 1.6;
}
/** Its face brought round to where `q` will be, `leads` of its way ahead, from as far off as `row` asks: true once it stands right. */
export function faceOn(ship, q, hold, { near, far: most, tell }, leads) {
  const f = ship.flight, far = q.position.distanceTo(f.position);
  hold.face.copy(q.position).addScaledVector(q.velocity, leads * (tell + 1)).sub(f.position).normalize();
  hold.tilts = 2.2;
  if (far < near + 40) drawOff(ship, q, hold, near - far); else if (far > most - 100) closeIn(ship, q, hold, far - (near + most) / 2);
  return far > near && far < most && forwardOf(f.quaternion, _fwd).angleTo(hold.face) < 0.2;
}
/** Fire `f` and its face held on the place `act` is aimed at, however it goes itself, while its sign shows. */
export function onPlace(ship, act, f) {
  act.way.copy(act.goes).sub(ship.flight.position).normalize();
  aim(f.turn, act.way);
}
/** How it is to fly for an attack, its `hold.way` set (gateflight.js createGateFlight): how fast, and how quickly it comes to that, about, and round; what is not given is its stage's. */
export function flown(hold, pace, quick, turn, tilts, spin, whirls) {
  hold.flies = true;
  faced(hold, pace, quick, turn, tilts, spin, whirls);
}
/** …or its own way, only its face held (`hold.face`). */
export function faced(hold, pace = null, quick = null, turn = null, tilts = null, spin = null, whirls = null) {
  hold.pace = pace;
  hold.quick = quick;
  hold.turn = turn;
  hold.tilts = tilts;
  hold.spin = spin;
  hold.whirls = whirls;
}
