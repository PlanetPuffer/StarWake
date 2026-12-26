// A front of the Organ's sound (docs/superpowers/specs/2026-12-25-organ-design.md §2): a round cap that flies out of a mouth,
// bulging the way it goes, and strikes each ship it passes over once, past any shield. Nothing stops it. Its size, its
// flight, whom it strikes, and the way out of it for whoever flies. organfight.js says when and at whom; render/organsound.js draws it.
import { Vector3 } from 'three';
import { stageOf } from './boss.js';

export const SPEED = 200; // units a second: a great one's, and the least of any…
export const LONE_SPEED = 225; // …and a loose satellite's
/**
 * The two kinds: `mouth`, its radius as it leaves; `size` and `grows`, its radius once it has flown `d`, size + grows·d; `bite`,
 * what it takes. It is squeezed from the mouth's width to its own within SQUEEZE.
 */
export const GREAT = Object.freeze({ mouth: 52, size: 10, grows: 0.05, bite: 5 });
export const SMALL = Object.freeze({ mouth: 22, size: 5.6, grows: 0.028, bite: 2 });
export const SQUEEZE = 60;
export const REACH = 1300; // it has faded once it has flown this far…
export const LONE_REACH = 900; // …and a loose satellite's, this far
/** Its rim trails its middle by this much of its radius. */
export const BULGE = 0.45;

/** The radius of a front of `kind` that has flown `d`. */
export function wideAt(kind, d) {
  const x = Math.min(1, Math.max(0, d / SQUEEZE)), k = x * x * (3 - 2 * x);
  return kind.mouth + (kind.size + kind.grows * Math.max(d, SQUEEZE) - kind.mouth) * k;
}

/**
 * A front of `kind` leaving `from` for `spot` at `speed`. `bites`: what it has already taken off whom, by id, one for all the
 * fronts of a chord; `many`: it flies in one, `great` with a great front in it; `reach`, how far it flies; `who` it is meant for; `due`, the time it is where it was aimed.
 */
export function createFront({ kind, from, spot, speed = SPEED, bites = new Map(), many = false, great = false, reach = REACH, who, time, serial }) {
  const dir = spot.clone().sub(from), far = dir.length();
  return { kind, from: from.clone(), dir: dir.divideScalar(far), speed, flown: 0, bites, many, great, reach, who, due: time + far / speed, serial };
}

const _off = new Vector3();
/** How far ahead of front `f`, `flown` so far, `at` is, along its way: `_side`, how far off its line, is left behind. */
let _side = 0;
function ahead(f, at, flown) {
  _off.copy(at).sub(f.from);
  const s = _off.dot(f.dir);
  _side = Math.sqrt(Math.max(0, _off.lengthSq() - s * s));
  return s - flown + (BULGE * _side * _side) / wideAt(f.kind, flown);
}

/** Whether front `f` met a ship of radius `r` this step: the front come from `flown` to where it is, the ship from `was` to `at`. */
export function passes(f, flown, was, at, r) {
  const a = ahead(f, was, flown), off = _side, b = ahead(f, at, f.flown);
  if (a > 0 === b > 0) return false;
  const k = a / (a - b);
  return off + (_side - off) * k < wideAt(f.kind, flown + (f.flown - flown) * k) + r;
}

/**
 * A hull that a sound has caught rings for `holds` seconds; the next to catch it while it does bites one bite deeper, and the one after that another, to `most`
 * bites, by the fort's stage. So one missed now and then costs little, and never dodging a great deal.
 */
export const RINGING = Object.freeze({ holds: 6, most: Object.freeze([2, 6, 6]) });

/** How many bites sound `serial` of `ship`'s takes of whoever it is catching, by their id. The fronts of one sound bite alike. */
function deeper(ship, id, serial) {
  const r = ship.ai.ringing.get(id);
  if (!(r?.left > 0)) return 1;
  return r.serial === serial ? r.deep : Math.min(RINGING.most[stageOf(ship) - 1], r.deep + 1);
}

const _was = new Vector3();
/** Front `f` a step on: `io` as organfight.js stepSound's. A great front takes what is left to its bite of a ship its chord has caught already. */
export function stepFront(f, ship, dt, io) {
  const flown = f.flown;
  f.flown += f.speed * dt;
  io.each((o) => {
    const had = f.bites.get(o.id) ?? 0;
    if (had >= f.kind.bite) return;
    const at = o.flight.position;
    if (!passes(f, flown, _was.copy(at).addScaledVector(o.flight.velocity, -dt), at, io.radius(o))) return;
    f.bites.set(o.id, f.kind.bite);
    const deep = deeper(ship, o.id, f.serial);
    if (io.bite(o, deep * (f.kind.bite - had), f, ship, had === 0, deep)) ship.ai.ringing.set(o.id, { deep, serial: f.serial, left: RINGING.holds });
  });
}

const CLEAR = 14;  // whoever gets out of a front's way leaves it this much room
const HIGH = Math.SQRT1_2; // a chord's fronts stand no higher round its great one than this share of how far out they are (organfight.js PLACES)
const PAST = 0.3;  // seconds after its middle has gone by them, its rim has too
const SOON = 4;    // seconds: one farther off than that from them is no worry yet
const _at = new Vector3(), _line = new Vector3(), _way = new Vector3();
let reached = 0, takes = 0; // how far along its line, and in how long, offLine last met a ship

/** How far off the line from `from` along `dir` a ship at `pos` flying at `vel` will be when a front there at `speed`, `left` seconds from leaving with `flown` behind it, is level with it; into `out` the way off that line; Infinity once it is past. */
function offLine(from, dir, speed, flown, left, pos, vel, out) {
  const s = out.copy(pos).sub(from).dot(dir), closing = speed - vel.dot(dir);
  const t = closing > 1 ? (s - flown + speed * left) / closing : Infinity;
  if (!(t > 0) || t > SOON + left) return Infinity;
  _at.copy(pos).addScaledVector(vel, t);
  out.copy(_at).sub(from);
  out.addScaledVector(dir, -out.dot(dir));
  takes = t;
  reached = s + vel.dot(dir) * t;
  return out.length();
}

/**
 * Whether sound of `boss`'s, an Organ, is for `ship` or about to pass over it, flying as it does: a shudder laid (a loose satellite's once it has aimed), or a front in the air.
 * If so, the seconds till it is past (0 with none), and the way out is left in `out`, a unit vector square to the sound's line: up or down out of a chord,
 * whichever is nearer; else straight off the line. A chord is met as one, about its great front's line.
 */
export function wayOutOf(boss, ship, out) {
  const { song, solo, fronts } = boss.ai, pos = ship.flight.position, vel = ship.flight.velocity, r = ship.radius + CLEAR;
  let near = Infinity, chord = false, past = 0;
  const weigh = (from, dir, speed, flown, left, kind, mine, many) => {
    const off = offLine(from, dir, speed, flown, left, pos, vel, _off);
    if (off === Infinity) return;
    const wide = wideAt(kind, reached);
    let room = off - wide - r;
    if (many && kind === GREAT) { // with the satellites' fronts round it: broad, not so high
      const small = wideAt(SMALL, reached), high = Math.abs(_off.y);
      room = Math.max(high - (wide + small) * HIGH - small, Math.sqrt(Math.max(0, off * off - high * high)) - wide - 2 * small) - r;
    }
    if ((!mine && room > 0) || room >= near) return;
    near = room;
    chord = many;
    past = takes + PAST;
    out.copy(_off);
    _line.copy(dir);
  };
  if (song) weigh(song.from, _way.copy(song.spot).sub(song.from).normalize(), SPEED, 0, -song.t, song.great ? GREAT : SMALL, song.who === ship, song.many);
  if (solo?.spot) weigh(solo.sat.flight.position, _way.copy(solo.spot).sub(solo.sat.flight.position).normalize(), LONE_SPEED, 0, -solo.t, SMALL, solo.who === ship, false);
  for (const f of fronts) if (f.flown < f.reach && !(f.many && f.great && f.kind === SMALL)) weigh(f.from, f.dir, f.speed, f.flown, 0, f.kind, false, f.many);
  if (near === Infinity) return 0;
  const up = vel.y; // on the line, it goes on the way it is going
  if (chord || out.lengthSq() < 1) {
    out.set(0, (chord && Math.abs(out.y) > 1 ? out.y : up) < 0 ? -1 : 1, 0);
    out.addScaledVector(_line, -out.dot(_line));
  }
  if (out.lengthSq() < 1e-6) out.set(1, 0, 0).addScaledVector(_line, -_line.x);
  out.normalize();
  return past;
}
/**
 * Where the sound that has chosen `ship` is, into `out`: the front nearest them of those still on their way, a satellite as it shudders, or the
 * great horns' mouth as they do; the first of these that `unseen(at)`; null when there is none.
 */
export function soundFor({ boss }, ship, out, unseen = () => true) {
  if (boss?.role !== 'organ') return null;
  const { song, solo, fronts } = boss.ai, at = ship.flight.position;
  let near = Infinity;
  for (const f of fronts) {
    const along = _way.copy(at).sub(f.from).dot(f.dir), left = along - f.flown;
    if (f.who !== ship || left < 0 || left >= near || !unseen(_at.copy(f.from).addScaledVector(f.dir, f.flown))) continue;
    near = left;
    out.copy(_at);
  }
  if (near < Infinity) return out;
  if (solo?.who === ship && unseen(out.copy(solo.sat.flight.position))) return out;
  return song?.who === ship && unseen(out.copy(song.from)) ? out : null;
}
