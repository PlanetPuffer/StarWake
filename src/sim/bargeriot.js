// The prison barge's riot line (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 5): the hatch at the back of her yard
// swings up, and small rogue ships come out of it three abreast, over the yard and up between her gantries, each with a riot plate
// before it. They draw up side by side over her and come at somebody as one wall. With three down it breaks up, the plates are let
// go, and those left fight as any rogue does. bargefight.js steps this; ai.js flies one in the line by `lineControls`; the world's hurt
// asks `plateTakes` of a hit.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { UNIT } from '../gen/warships/bargelayout.js';
import { RIDES, callOut, clearOf, createWave, rideOut, riding, row } from './bargehatch.js';
import { clearLine } from './bargebeam.js';
import { spend } from './bossquarry.js';
import { forwardOf } from './flight.js';

const DEG = Math.PI / 180;
/**
 * `least` to `most` ships (`most` by the sector: [from it, so many]), as the field has room for; one line in `heavy` of `KINDS[1]`, from sector `later`. They stand `gap` apart, drawn up within `forms`,
 * then come on at `speed`, the whole wall turning after its mark at `turns` (radians a second), each firing within `fires` of them; none nearer to them than `stops`. It breaks up with `breaks` down (sooner where few came: with no more than two standing), or `holds` seconds after it drew up.
 */
export const RIOT = Object.freeze({ least: 6, most: Object.freeze([[1, 7], [8, 9]]), heavy: 0.4, later: 6, gap: 20, forms: 3.5, speed: 62, turns: 0.32, fires: 480, stops: 45, breaks: 3, holds: 18 });
const ROUND = 45 * UNIT + 105; // how far off her middle line it goes round her, going along with her meanwhile: past her masts, 45 of her units high, by half its own width, the most it is, and a little
const HURRIES = 1.5; // how much faster it comes round her than on: over her and down to one under her is a long way
const LOOKS = 0.3, SEES = 320; // how often it looks for a great piece in its way, and how far on
/** What rides in it, small ones of the rogues' own: most often darts, now and then strafers. */
const KINDS = ['dart', 'strafer'];
/** A riot plate, `wide` and `tall` to each side: hits from within `arc` of its ship's nose lose `takes` of what they do to it, till it has had `hull` (before the sector's scale) and breaks. */
export const PLATE = Object.freeze({ hull: 26, takes: 0.65, arc: 65 * DEG, wide: 9, tall: 10, ahead: 7 });
/** A plate let go or broken off is seen for so long (s). */
export const DROPS = 1.4;

/** `mode` rest, opens, comes (out of the hatch and drawing up), stands; `t` seconds into it; `role` what they fly; `who` it is for; `at` its middle and `way` its front;
 * `led`, the way it is going round something great in its way (looked for again in `look` seconds), or null; `rounding`, how long it has been on its way round her or that; `dropped`, plates off their ships: `{ pos, vel, turn, t, broke }`; the rest: bargehatch.js createWave. */
export const createLine = () => ({ ...createWave(), mode: 'rest', t: 0, role: KINDS[0], who: null, at: new Vector3(), way: new Vector3(0, 0, -1), dropped: [], look: 0, led: null, rounding: 0 });
/** A line is called out for `mark`, `size` of them, in sector `sector`. */
export const callLine = (line, mark, size, sector, rng) => Object.assign(callOut(line, size), { mode: 'opens', t: 0, rounding: 0, led: null, who: mark, role: sector >= RIOT.later && rng.next() < RIOT.heavy ? KINDS[1] : KINDS[0] });

const _q = new Quaternion(), _m = new Matrix4(), ORIGIN = new Vector3(), _a = new Vector3(), _b = new Vector3(), _side = new Vector3(), _face = new Vector3(), UP = new Vector3(0, 1, 0);
export const plateStands = (ship) => (ship.riot?.plate ?? 0) > 0;

/** What a hit of `amount` on `ship`, one of a riot line, along `vel` or from `from` (toward whoever sent it), does past its plate; the plate is the worse for the rest. */
export function plateTakes(ship, amount, vel, from) {
  const { riot } = ship;
  if (!(riot.plate > 0)) return amount;
  if (vel && vel.lengthSq() > 0) _a.copy(vel).negate();
  else if (from) _a.copy(from);
  else return amount; // it came from nowhere: heat, a cloud
  if (_a.normalize().dot(forwardOf(ship.flight.quaternion, _b)) < Math.cos(PLATE.arc)) return amount;
  const stopped = Math.min(riot.plate, amount * PLATE.takes); // what is over what is left of it goes through
  riot.plate -= stopped;
  riot.rang = 1;
  return amount - stopped;
}

/** The controls of one in the line: it is carried by its place in it (stepRiot), and fires as that tells it. */
const HELD = Object.freeze({ pitch: 0, yaw: 0, roll: 0, throttle: 0.5, boost: false, fire: false }), FIRES = Object.freeze({ ...HELD, fire: true });
export const lineControls = (ship) => (ship.riot.fires ? FIRES : HELD);

function drop(line, ship, broke) {
  line.dropped.push({ pos: ship.flight.position.clone().addScaledVector(forwardOf(ship.flight.quaternion, _a), PLATE.ahead), vel: ship.flight.velocity.clone().multiplyScalar(0.5).addScaledVector(UP, broke ? -14 : -26), turn: ship.flight.quaternion.clone(), t: 0, salt: ship.id, broke });
}

/** Whether its hatch is to be up for it. */
export const callsHatch = ({ mode, out, size }) => mode === 'opens' || (mode === 'comes' && out < size);

/** Her riot line a step on. `io`: bargefight.js stepBarge's, with `aim(who)`; `recruit(role, ship, pos)`, one of them. */
export function stepRiot(ship, sim, dt, io, { told }) {
  const { ai } = ship, { line } = ai, R = RIOT;
  for (let i = line.dropped.length - 1; i >= 0; i--) {
    const d = line.dropped[i];
    d.pos.addScaledVector(d.vel, dt);
    if ((d.t += dt) >= DROPS) line.dropped.splice(i, 1);
  }
  if (line.mode === 'rest') return;
  let alive = 0;
  for (const s of line.ships) {
    if (!s.alive) continue;
    alive++;
    s.riot.rang = Math.max(0, s.riot.rang - dt * 4);
    if (s.riot.had > 0 && !(s.riot.plate > 0)) {
      drop(line, s, true);
      told(ai, 'plate', s.flight.position, null);
    }
    s.riot.had = s.riot.plate;
  }
  line.t += dt;
  if (!line.who.alive && sim.player.alive && line.who !== sim.player) { // whoever it was for is down: you are next
    line.who = sim.player;
    for (const s of line.ships) s.ai.quarry = null;
    if (line.mode === 'stands') told(ai, 'wall', line.at, line.who);
  }
  const who = line.who.alive && io.may(line.who) ? line.who : null, flight = who ? io.aim(who) : null;
  if (line.mode === 'opens') {
    if (line.t < RIDES.opens) return;
    Object.assign(line, { mode: 'comes', t: 0 });
  }
  if (line.mode === 'comes' && line.out < line.size && (line.next -= dt) <= 0) {
    const was = line.out;
    row(ship, sim, line, line.who, (slot, pos) => comes(line, io.recruit(line.role, ship, pos), slot, sim));
    alive += line.out - was;
    if (was === 0) { // the wall will stand over her, turned to whom it is for
      clearOf(ship, line.at).addScaledVector(UP, 70);
      forwardOf(ship.flight.quaternion, line.way);
    }
    told(ai, 'launch', line.ships.at(-1).flight.position, null);
  }
  const fell = line.out - alive;
  rideOut(ship, line, dt);
  // It does not break up with one of them still in the yard.
  if ((fell >= Math.max(1, Math.min(R.breaks, line.size - 2)) && !riding(line)) || (line.mode === 'stands' && line.t >= R.holds) || (line.out === line.size && alive === 0)) return void breakUp(ship, line, told);
  if (line.out === 0) return;

  // The wall itself: over her till all are out and drawn up, then on after its mark, round her hull if she is between them.
  const f = ship.flight;
  if (line.mode === 'comes') {
    line.at.addScaledVector(f.velocity, dt);
    if (line.out === line.size && (drawnUp(line) || line.t > R.forms + (line.size / RIDES.abreast) * RIDES.apart + RIDES.ride)) {
      Object.assign(line, { mode: 'stands', t: 0 });
      told(ai, 'wall', line.at, line.who);
    }
  }
  if (flight) {
    _b.copy(flight.position).sub(line.at);
    const far = _b.length(), clear = clearLine(ship, line.at, _side.copy(line.at).addScaledVector(_b, Math.min(1, 260 / Math.max(1, far))), line.size * R.gap / 2);
    if (!clear) { // round her, across her beam and no nearer than ROUND, by the side they are on
      _a.copy(line.at).sub(f.position);
      _side.set(0, 0, 1).applyQuaternion(f.quaternion);
      const out = _a.addScaledVector(_side, -_a.dot(_side)).length();
      _a.normalize();
      _b.normalize().addScaledVector(_side, -_b.dot(_side));
      _b.addScaledVector(_a, -_b.dot(_a));
      if (_b.lengthSq() < 0.01) _b.crossVectors(_side, _a); // they are straight behind her
      _b.normalize().addScaledVector(_a, Math.max(-0.3, Math.min(1.5, (ROUND - out) / 80)));
      if (line.mode === 'stands') line.at.addScaledVector(f.velocity, dt);
    }
    if ((line.look -= dt) <= 0) { // …and round a great piece of the rogues' space, not through it
      line.look = LOOKS;
      line.led = io.round(line.at, _a.copy(_b).normalize(), Math.min(far, SEES), (line.size * R.gap) / 2, line.led);
    }
    if (line.led) _b.copy(line.led);
    if ((line.led || !clear) && line.mode === 'stands' && line.rounding < R.holds) { line.rounding += dt; line.t -= dt; } // it does not grow old meanwhile
    turnWay(line.way, _b.normalize(), R.turns * dt * (line.mode === 'comes' || line.led || !clear ? 3 : 1));
    if (line.mode === 'stands' && far > R.stops) line.at.addScaledVector(line.way, (clear ? 1 : HURRIES) * R.speed * dt);
  } else if (line.mode === 'stands') line.at.addScaledVector(line.way, R.speed * dt);
  const seen = flight !== null && (who !== sim.player || ai.seen);
  for (const s of line.ships) if (s.alive && !s.mount && !(s.stun > 0)) stand(ship, line, s, flight, seen, dt, io);
}

/** `s` as the one at place `slot` of the line. */
function comes(line, s, slot, sim) {
  const plate = PLATE.hull * sim.difficulty.hull;
  s.riot = { slot, plate, max: plate, had: plate, rang: 0, fires: false, over: 0 };
  return s;
}

/** The middle of its place in the wall: they are numbered from the middle out, a little back toward the ends. */
function slot(line, s, out) {
  const { slot: n, over } = s.riot, i = (n % 2 ? 1 : -1) * Math.ceil(n / 2) + (line.size % 2 ? 0 : 0.5);
  _side.copy(line.way).cross(UP).normalize();
  return out.copy(line.at).addScaledVector(_side, i * RIOT.gap).addScaledVector(line.way, -1.1 * Math.abs(i) ** 1.5).addScaledVector(UP, over);
}
/** Whether all of them left are out and in their places. */
function drawnUp(line) {
  for (const s of line.ships) if (s.alive && (s.mount || s.flight.position.distanceTo(slot(line, s, _a)) >= 12)) return false;
  return true;
}
/** One of them kept in its place, its nose and its plate to whom they come at, and firing at them if they are `seen`. */
function stand(ship, line, s, flight, seen, dt, io) {
  const R = RIOT, { flight: g, riot } = s;
  const rock = io.stop(g.position, _b.copy(g.position).addScaledVector(line.way, 90), _a); // over what is in its way
  riot.over += ((rock ? 60 : 0) - riot.over) * Math.min(1, 1.5 * dt);
  slot(line, s, _a).sub(g.position);
  const off = _a.length(), most = line.mode === 'stands' ? 1.7 * R.speed : 130;
  g.velocity.copy(_a.multiplyScalar(Math.min(2.2, most / Math.max(1e-6, off))));
  if (line.mode === 'stands') g.velocity.addScaledVector(line.way, R.speed * 0.9).clampLength(0, most);
  else g.velocity.add(ship.flight.velocity);
  _face.copy(line.way);
  if (flight) {
    _b.copy(flight.position).addScaledVector(flight.velocity, g.position.distanceTo(flight.position) / 260).sub(g.position).normalize();
    if (_b.angleTo(line.way) < 0.35) _face.copy(_b);
  }
  g.quaternion.rotateTowards(_q.setFromRotationMatrix(_m.lookAt(ORIGIN, _face, UP)), 2.2 * dt);
  riot.fires = line.mode === 'stands' && seen && flight.position.distanceTo(g.position) < R.fires && _b.angleTo(forwardOf(g.quaternion, _a)) < 0.12;
}

/** It breaks up: what plates are left are let go, and each fights as it would. */
function breakUp(ship, line, told) {
  let left = 0;
  for (const s of line.ships) {
    if (!s.alive) continue;
    if (s.riot.plate > 0) drop(line, s, false);
    s.riot = null;
    left++;
  }
  if (left > 0) told(ship.ai, 'breaks', line.at, line.who);
  spend(ship, 'line');
  Object.assign(line, { mode: 'rest', t: 0, size: line.out });
}

/** `way` turned toward `to` by at most `most` radians. */
function turnWay(way, to, most) {
  const a = way.angleTo(to);
  if (a < 1e-4) return;
  if (a <= most) return void way.copy(to);
  _a.crossVectors(way, to);
  if (_a.lengthSq() < 1e-8) _a.copy(UP);
  way.applyAxisAngle(_a.normalize(), most).normalize();
}

/** Whether an unbroken line of `barge`'s comes at ship `s`. */
export const lineOn = (barge, s) => barge?.role === 'barge' && barge.ai.line.mode === 'stands' && barge.ai.line.who === s;
