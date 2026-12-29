// The prison barge's riot line (docs/superpowers/specs/2026-12-29-prison-barge-design.md, section 5): the hatch at the back of her yard
// swings up, and small rogue ships come out of it three abreast, over the yard and up between her gantries, each with a riot plate
// before it. They draw up side by side over her and come at somebody as one wall. With three down it breaks up, the plates are let
// go, and those left fight as any rogue does. bargefight.js steps this; ai.js flies one in the line by `lineControls`; the world's hurt
// asks `plateTakes` of a hit.
import { CatmullRomCurve3, Matrix4, Quaternion, Vector3 } from 'three';
import { HATCH, UNIT } from '../gen/warships/bargelayout.js';
import { createMount, stageOf } from './boss.js';
import { holdMark, markFor, spend } from './bossquarry.js';
import { begins, hemmed, mayBegin } from './bargeturns.js';
import { clearLine } from './bargebeam.js';
import { forwardOf } from './flight.js';

const DEG = Math.PI / 180;
/**
 * From stage `from` to stage `until`: the first somewhere in `first` seconds after that stage begins, another `every` after the last has none left. `least` to `most` ships (`most` by the sector: [from it, so many]), as the
 * field has room for; one line in `heavy` of `KINDS[1]`, from sector `later`. The hatch opens in `opens`; `abreast` at a time ride out, `apart`, `ride` seconds from the back of it to clear of her. They stand `gap` apart, drawn up within `forms`,
 * then come on at `speed`, the whole wall turning after its mark at `turns` (radians a second), each firing within `fires` of them; none nearer to them than `stops`. It breaks up with `breaks` down, or `holds` seconds after it drew up.
 */
export const RIOT = Object.freeze({ from: 2, until: 3, first: Object.freeze([1, 3.5]), every: 34, least: 6, most: Object.freeze([[1, 7], [8, 9]]), heavy: 0.4, later: 6, opens: 1.1, abreast: 3, apart: 0.7, ride: 1.7, gap: 20, forms: 3.5, speed: 62, turns: 0.32, fires: 480, stops: 45, breaks: 3, holds: 18, sees: 1500 });
/** What rides in it, small ones of the rogues' own: most often darts, now and then strafers. */
const KINDS = ['dart', 'strafer'];
/** A riot plate, `wide` and `tall` to each side: hits from within `arc` of its ship's nose lose `takes` of what they do to it, till it has had `hull` (before the sector's scale) and breaks. */
export const PLATE = Object.freeze({ hull: 26, takes: 0.65, arc: 65 * DEG, wide: 9, tall: 10, ahead: 7 });
/** A plate let go or broken off is seen for so long (s). */
export const DROPS = 1.4;

/** `wait` till the next; `mode` rest, opens, comes (out of the hatch and drawing up), stands; `t` seconds into it; `open` the hatch, 0 to 1; `size` how many, `out` how many have come; `ships` them all; `who` it is for; `at` its middle and `way` its front;
 * `dropped`, plates off their ships: `{ pos, vel, turn, t, broke }`; `places`, one a ship, each paid for once however many lines there are. */
export const createLine = () => ({ wait: null, mode: 'rest', t: 0, open: 0, size: 0, out: 0, next: 0, role: KINDS[0], ships: [], who: null, at: new Vector3(), way: new Vector3(0, 0, -1), dropped: [], places: [] });

const OUT = new CatmullRomCurve3(HATCH.way.map((p) => new Vector3(...p).multiplyScalar(UNIT)));
const ABREAST = 4.6 * UNIT; // from one to the next as they ride out
const _q = new Quaternion(), _m = new Matrix4(), ORIGIN = new Vector3(), _a = new Vector3(), _b = new Vector3(), _side = new Vector3(), _face = new Vector3(), UP = new Vector3(0, 1, 0);
/** Where one of a row, `i` its place in it from the middle, is, `t` of its ride out (0 to 1), in her own frame. */
export const rideAt = (i, t, out) => { OUT.getPoint(t * t * (3 - 2 * t) * 0.4 + t * 0.6, out); out.x += i * ABREAST; return out; };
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

/** How many of a line under way have yet to come out: the field keeps their places. */
export const yetToCome = ({ mode, size, out }) => (mode === 'opens' || mode === 'comes' ? size - out : 0);

/** The controls of one in the line: it is carried by its place in it (stepRiot), and fires as that tells it. */
const HELD = Object.freeze({ pitch: 0, yaw: 0, roll: 0, throttle: 0.5, boost: false, fire: false }), FIRES = Object.freeze({ ...HELD, fire: true });
export const lineControls = (ship) => (ship.riot.fires ? FIRES : HELD);

function drop(line, ship, broke) {
  line.dropped.push({ pos: ship.flight.position.clone().addScaledVector(forwardOf(ship.flight.quaternion, _a), PLATE.ahead), vel: ship.flight.velocity.clone().multiplyScalar(0.5).addScaledVector(UP, broke ? -14 : -26), turn: ship.flight.quaternion.clone(), t: 0, salt: ship.id, broke });
}

/** Her riot line a step on. `io`: bargefight.js stepBarge's, with `aim(who)`; `room()`, how many more ships the field takes; `recruit(role, ship, pos)`, one of them. `rng` hers alone. */
export function stepRiot(ship, sim, dt, io, { told, turnOf }) {
  const { ai } = ship, { line, turns } = ai, stage = stageOf(ship), R = RIOT, { rng } = io;
  for (let i = line.dropped.length - 1; i >= 0; i--) {
    const d = line.dropped[i];
    d.pos.addScaledVector(d.vel, dt);
    if ((d.t += dt) >= DROPS) line.dropped.splice(i, 1);
  }
  for (const s of line.ships) {
    if (!s.alive || !s.riot) continue;
    s.riot.rang = Math.max(0, s.riot.rang - dt * 4);
    if (s.riot.had > 0 && !(s.riot.plate > 0)) {
      drop(line, s, true);
      told(ai, 'plate', s.flight.position, null);
    }
    s.riot.had = s.riot.plate;
  }
  line.open = Math.max(0, Math.min(1, line.open + (line.mode === 'opens' || (line.mode === 'comes' && line.out < line.size) || line.ships.some((s) => s.alive && s.ai.ride < R.ride) ? 1 : -0.6) * (dt / R.opens)));
  if (line.mode === 'rest') return void rest();
  line.t += dt;
  if (!line.who.alive && sim.player.alive && line.who !== sim.player) { // whoever it was for is down: you are next
    line.who = sim.player;
    for (const s of line.ships) s.ai.quarry = null;
    if (line.mode === 'stands') told(ai, 'wall', line.at, line.who);
  }
  const who = line.who.alive && io.may(line.who) ? line.who : null, flight = who ? io.aim(who) : null;
  if (line.mode === 'opens') {
    if (line.t < R.opens) return;
    Object.assign(line, { mode: 'comes', t: 0, next: 0 });
  }
  if (line.mode === 'comes' && line.out < line.size && (line.next -= dt) <= 0) row();
  let alive = 0;
  for (const s of line.ships) if (s.alive) alive++;
  const fell = line.out - alive;
  for (const s of line.ships) if (s.alive && s.mount) rideOut(s);
  const riding = line.ships.some((s) => s.alive && s.mount); // it does not break up with one of them still in the yard
  if ((fell >= R.breaks && !riding) || (line.mode === 'stands' && line.t >= R.holds) || (line.out === line.size && alive === 0)) return void breakUp();
  if (line.out === 0) return;

  // The wall itself: over her till all are out and drawn up, then on after its mark, round her hull if she is between them.
  const f = ship.flight;
  if (line.mode === 'comes') {
    line.at.addScaledVector(f.velocity, dt);
    const ready = line.out === line.size && line.ships.every((s) => !s.alive || (!s.mount && s.flight.position.distanceTo(slot(s, _a)) < 12));
    if (line.out === line.size && (ready || line.t > R.forms + (line.size / R.abreast) * R.apart + R.ride)) {
      Object.assign(line, { mode: 'stands', t: 0 });
      told(ai, 'wall', line.at, line.who);
    }
  }
  if (flight) {
    _b.copy(flight.position).sub(line.at);
    const far = _b.length(), clear = clearLine(ship, line.at, _side.copy(line.at).addScaledVector(_b, Math.min(1, 260 / Math.max(1, far))), line.size * R.gap / 2);
    if (!clear) { // out from her, along what is between
      _a.copy(line.at).sub(f.position);
      _side.set(0, 0, 1).applyQuaternion(f.quaternion);
      _a.addScaledVector(_side, -_a.dot(_side)).normalize();
      _b.normalize().multiplyScalar(0.35).add(_a);
    }
    turnWay(line.way, _b.normalize(), R.turns * dt * (line.mode === 'comes' ? 3 : 1));
    if (line.mode === 'stands' && far > R.stops) line.at.addScaledVector(line.way, R.speed * dt);
  } else if (line.mode === 'stands') line.at.addScaledVector(line.way, R.speed * dt);
  for (const s of line.ships) if (s.alive && !s.mount && !(s.stun > 0)) stand(s);

  /** Whether the next is due, whom it is for, and how many come. */
  function rest() {
    if (stage < R.from || stage > R.until || line.ships.some((s) => s.alive)) return;
    line.wait ??= rng.range(...R.first);
    line.wait = Math.max(0, line.wait - dt);
    const room = line.wait > 0 ? 0 : io.room();
    if (room < R.least) return;
    const mark = markFor(ship, sim, 'line', { seen: ai.seen, may: (g) => g.position.distanceTo(ship.flight.position) < R.sees && !hemmed(ai, g) });
    if (!mark || !io.may(mark) || !mayBegin(turns, 'line', mark, sim.time)) return;
    holdMark(ship, 'line', sim.time);
    begins(turns, 'line', mark);
    const most = R.most.findLast(([from]) => (sim.sector ?? 1) >= from)[1];
    Object.assign(line, { mode: 'opens', t: 0, out: 0, who: mark, size: Math.min(room, rng.int(R.least, most)), role: (sim.sector ?? 1) >= R.later && rng.next() < R.heavy ? KINDS[1] : KINDS[0], ships: [] });
    told(ai, 'riot', _a.copy(rideAt(0, 0.4, _b)).applyQuaternion(ship.flight.quaternion).add(ship.flight.position), mark);
  }

  /** The next row starts out of the back of the hatch. */
  function row() {
    const n = Math.min(R.abreast, line.size - line.out);
    line.next = R.apart;
    for (let i = 0; i < n; i++) {
      const lane = i - (n - 1) / 2, pos = rideAt(lane, 0, new Vector3()), s = io.recruit(line.role, ship, pos);
      s.mount = createMount(ship, { kind: 'rail', pos: pos.toArray() });
      Object.assign(s.mount, { vel: new Vector3(), shut: true }); // nothing reaches it in there
      s.ai.ride = 0;
      s.ai.quarry = line.who === sim.player ? null : line.who;
      s.place = line.places[line.out] ??= { paid: false };
      s.riot = { slot: line.out, lane, plate: PLATE.hull * sim.difficulty.hull, had: 0, rang: 0, fires: false, over: 0 };
      s.riot.max = s.riot.had = s.riot.plate;
      line.ships.push(s);
      line.out++;
    }
    if (line.out === n) { // the first of them: the wall will stand over her, turned to whom it is for
      line.at.copy(rideAt(0, 1, _a)).applyQuaternion(ship.flight.quaternion).add(ship.flight.position).addScaledVector(UP, 70);
      forwardOf(ship.flight.quaternion, line.way);
    }
    told(ai, 'launch', line.ships.at(-1).flight.position, null);
  }

  /** One of them a step on its way out of her. */
  function rideOut(s) {
    const { mount: m } = s, was = Math.min(1, s.ai.ride / R.ride);
    s.ai.ride += dt;
    const now = Math.min(1, s.ai.ride / R.ride);
    rideAt(s.riot.lane, was, _a);
    m.offset.copy(rideAt(s.riot.lane, now, _b));
    m.vel.copy(_b).sub(_a).divideScalar(dt).applyQuaternion(ship.flight.quaternion).add(ship.flight.velocity);
    m.shut = _b.z > (HATCH.face - 0.5) * UNIT;
    if (now < 1) return;
    s.flight.velocity.copy(m.vel);
    s.mount = null;
    s.ai.ride = Infinity;
  }

  /** The middle of its place in the wall: they are numbered from the middle out, a little back toward the ends. */
  function slot(s, out) {
    const { slot: n, over } = s.riot, i = (n % 2 ? 1 : -1) * Math.ceil(n / 2) + (line.size % 2 ? 0 : 0.5);
    _side.copy(line.way).cross(UP).normalize();
    return out.copy(line.at).addScaledVector(_side, i * R.gap).addScaledVector(line.way, -1.1 * Math.abs(i) ** 1.5).addScaledVector(UP, over);
  }
  /** One of them kept in its place, its nose and its plate to whom they come at, and firing at them. */
  function stand(s) {
    const { flight: g, riot } = s;
    const rock = io.stop(g.position, _b.copy(g.position).addScaledVector(line.way, 90), _a); // over what is in its way
    riot.over += ((rock ? 60 : 0) - riot.over) * Math.min(1, 1.5 * dt);
    slot(s, _a).sub(g.position);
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
    riot.fires = line.mode === 'stands' && flight !== null && (who !== sim.player || ai.seen) && flight.position.distanceTo(g.position) < R.fires && _b.angleTo(forwardOf(g.quaternion, _a)) < 0.12;
  }

  /** It breaks up: what plates are left are let go, and each fights as it would. */
  function breakUp() {
    let left = 0;
    for (const s of line.ships) {
      if (!s.alive) continue;
      if (s.riot.plate > 0) drop(line, s, false);
      s.riot = null;
      left++;
    }
    if (left > 0) told(ai, 'breaks', line.at, line.who);
    spend(ship, 'line');
    Object.assign(line, { mode: 'rest', t: 0, wait: R.every });
  }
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
