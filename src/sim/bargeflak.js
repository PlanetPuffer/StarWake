// The prison barge's ports: whoever stays hard by her, above, under or beside, is thrown at with scrap out of the ports nearest them. They glow
// first, for long enough to leave; who leaves is met by nothing. It keeps a clock of its own, as her scrap guns do, and takes no turn (bargeturns.js).
import { Quaternion, Vector3 } from 'three';
import { CELLS, FLANK, PORTS, UNIT } from '../gen/warships/bargelayout.js';
import { clearLine } from './bargebeam.js';
import { blockStands } from './bargebreak.js';
import { flyPlates, hash } from './bargeplates.js';
import { hullGap, shipHit } from './boss.js';

/**
 * Within `near` of her hull in her blind place, `steep` or more over or under her sides for `stays.over` seconds or in her yard for `stays.yard`, or within `beside.near` for `beside.stays` at her sides; out of it that time runs back at `back` of the rate. Then the ports nearest glow for `tell`, `each` of them that bear on one and `ports` in all; then `plates` out of each, in a cone
 * (half, radians) about where they will be, each `speed` and `wide` (half its size), out to `reach` from her hull or to what it meets of her, none that would go less than `least`; again `every` so often while anyone stays. A burst takes `damage`, before the sector's scale, once off whom it hits.
 * A port bears no lower over her side than `low` (a cosine off the way it looks).
 */
export const FLAK = Object.freeze({ near: 170, stays: Object.freeze({ over: 7, yard: 4 }), steep: 34 * Math.PI / 180, back: 1 / 3, beside: Object.freeze({ near: 120, stays: 5 }), tell: 1.5, every: 7, each: 4, ports: 10, plates: 12, cone: 26 * Math.PI / 180, speed: Object.freeze([190, 260]), wide: Object.freeze([2.5, 4.5]), reach: 170, least: 30, low: 0.25, damage: 36 });

/** `mode` rest or glows, `t` seconds into it, `wait` till it may glow again; `stayed` and `beside`, how long each has been in her blind place and at her sides, by id; `warned`, who has been told of it since they came; `ports` that glow, `blasts` in the air (bargeplates.js). */
export const createFlak = () => ({ mode: 'rest', t: 0, wait: 0, stayed: new Map(), beside: new Map(), warned: new Set(), ports: [], blasts: [], serial: 0 });

const LOOKS = 0.5; // seconds till she looks again, with no port that bears
const PLACES = PORTS.map(({ at }) => new Vector3(...at).multiplyScalar(UNIT)), WAYS = PORTS.map(({ way }) => new Vector3(...way));
const _mouth = new Vector3(), _way = new Vector3(), _to = new Vector3(), _mid = new Vector3(), _u = new Vector3(), _v = new Vector3(), _q = new Quaternion();
const NONE = new Vector3();
const MIDDLE = (CELLS.at[1] + 3.1 + CELLS.tall / 2) * UNIT, BOW = -67.6 * UNIT, STERN = 80 * UNIT; // how high the gap between her decks is, and her ends
const YARD = { half: 15.2 * UNIT, floor: -7.4 * UNIT, top: 20 * UNIT, bow: -41 * UNIT, stern: 48.6 * UNIT }; // between her cell blocks, up to the gantries over it
/** Where her broadside cannot look: 'yard', between her cell blocks, 'over', `steep` over or under her sides and ends, or null, `at` is in neither. */
export function blindTo(ship, at) {
  const p = _to.copy(at).sub(ship.flight.position).applyQuaternion(_q.copy(ship.flight.quaternion).invert());
  const out = Math.hypot(Math.max(0, Math.abs(p.x) - FLANK * UNIT), Math.max(0, BOW - p.z, p.z - STERN));
  if (Math.abs(p.x) < YARD.half && p.y > YARD.floor && p.y < YARD.top && p.z > YARD.bow && p.z < YARD.stern) return 'yard';
  return out === 0 || Math.abs(p.y - MIDDLE) - CELLS.tall * UNIT > out * Math.tan(FLAK.steep) ? 'over' : null;
}
/** `clock`'s time for `id` a step on, `there` or not, up to `most`. */
function runs(clock, id, there, most, dt) {
  const now = Math.max(0, Math.min(most, (clock.get(id) ?? 0) + (there ? dt : -dt * FLAK.back)));
  clock.set(id, now);
  return now;
}

/** Where port `p`'s mouth is in the world now, into `out`. */
export const portAt = (ship, p, out) => out.copy(PLACES[p]).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
const portLooks = (ship, p, out) => out.copy(WAYS[p]).applyQuaternion(ship.flight.quaternion);

/** The ports that bear on `s`, the nearest first. */
function bearing(ship, s) {
  const found = [], at = s.flight.position;
  PORTS.forEach(({ side }, p) => {
    if (side !== 0 && !blockStands(ship.ai, side)) return;
    const far = _to.copy(at).sub(portAt(ship, p, _mouth)).length();
    if (_to.dot(portLooks(ship, p, _way)) < FLAK.low * far || !clearLine(ship, _mouth, at, FLAK.wide[1])) return;
    found.push({ p, far });
  });
  return found.sort((a, b) => a.far - b.far).slice(0, FLAK.each).map(({ p }) => p);
}

/** How far `way` goes from `from` till it is `reach` outside her hull, and where, into `out`. */
function outTo(ship, from, way, out) {
  let far = 0, left = FLAK.reach;
  while (left > 1) {
    far += left; // no point on it is that far out any nearer
    left = FLAK.reach - hullGap(ship, out.copy(from).addScaledVector(way, far), FLAK.reach);
  }
  return far;
}

/** The plates out of port `p` at `s`: about where it will be as they come to it, seen from her as she goes; none so low that it would meet her. */
function throwAt(ship, sim, p, s, serial, io, pieces) {
  const { position, velocity } = s.flight, [slow, fast] = FLAK.speed, hers = ship.flight.velocity;
  portAt(ship, p, _mouth);
  const t = position.distanceTo(_mouth) / ((slow + fast) / 2);
  io.ahead(position, velocity, ship.ai.read.get(s.id)?.turn ?? NONE, t, _to);
  _to.addScaledVector(hers, -t).sub(_mouth).normalize();
  _u.set(0, 0, 1).cross(_to);
  if (_u.lengthSq() < 0.01) _u.set(1, 0, 0).cross(_to);
  _u.normalize();
  _v.crossVectors(_to, _u);
  portLooks(ship, p, _way);
  for (let i = 0; i < FLAK.plates; i++) {
    const salt = i + p * FLAK.plates, off = FLAK.cone * (i / (FLAK.plates - 1)), round = 2 * Math.PI * (i * 0.618 + hash(p, serial)); // from dead on it to the cone's edge, round and round
    const vel = new Vector3().copy(_to).addScaledVector(_u, Math.tan(off) * Math.cos(round)).addScaledVector(_v, Math.tan(off) * Math.sin(round)).normalize();
    if (vel.dot(_way) < FLAK.low) continue;
    let far = outTo(ship, _mouth, vel, _mid);
    const met = shipHit(ship, _mouth, _mid, FLAK.wide[1], 1);
    if (met !== null) _mid.copy(_mouth).addScaledVector(vel, far = met * far - 1); // out of her yard's walls: as far as the other wall
    if (far < FLAK.least || !clearLine(ship, _mouth, _mid, FLAK.wide[1])) continue;
    const speed = (slow + fast) / 2 + (fast - slow) * (hash(salt, serial + 40) - 0.5) * (i / (FLAK.plates - 1)); // those dead on come as they were aimed
    pieces.push({ at: _mouth.clone(), vel: vel.multiplyScalar(speed).add(hers), r: FLAK.wide[0] + (FLAK.wide[1] - FLAK.wide[0]) * hash(salt, 17), lasts: far / speed, salt, gone: false });
  }
}

/** Her ports a step on, and what they have in the air. `io` and the tools: bargefight.js stepBarge's. */
export function stepFlak(ship, sim, dt, io, { told }) {
  const { flak, grip } = ship.ai, { stayed, beside, warned } = flak, staying = [];
  io.each((s) => {
    if (grip.held === s) return; // one her beam holds cannot leave
    const gap = hullGap(ship, s.flight.position, FLAK.near), blind = blindTo(ship, s.flight.position), most = FLAK.stays[blind ?? 'over'], seen = io.may(s), close = seen && blind && gap < FLAK.near, sits = seen && !blind && gap < FLAK.beside.near; // none at one she cannot see
    const over = runs(stayed, s.id, close, most, dt), by = runs(beside, s.id, sits, FLAK.beside.stays, dt);
    if (over === 0 && by === 0) warned.delete(s.id);
    if ((close && over >= most - 1e-9) || (sits && by >= FLAK.beside.stays - 1e-9)) staying.push(s);
  });
  flak.wait = Math.max(0, flak.wait - dt);
  flak.t += dt;
  if (flak.mode === 'glows') {
    if (flak.t >= FLAK.tell) {
      if (staying.length > 0) fires(ship, sim, staying, io, told); // else they have left: it dies down
      Object.assign(flak, { mode: 'rest', t: 0 });
    }
  } else if (flak.wait <= 0 && staying.length > 0) glows(ship, sim, staying, told);
  flyPlates(ship, flak.blasts, dt, io, FLAK.damage, true);
}

function glows(ship, sim, staying, told) {
  const { flak } = ship.ai, ports = new Set(staying.flatMap((s) => bearing(ship, s)));
  if (ports.size === 0) { flak.wait = LOOKS; return; }
  Object.assign(flak, { mode: 'glows', t: 0, ports: [...ports].slice(0, FLAK.ports) });
  const who = staying.includes(sim.player) ? sim.player : staying[0];
  told(ship.ai, 'ports', middle(ship, flak.ports), who, flak.warned.has(who.id) ? { again: true } : undefined);
  for (const s of staying) flak.warned.add(s.id);
}

/** Every port that glows throws at whoever of them it is nearest. */
function fires(ship, sim, staying, io, told) {
  const { flak } = ship.ai, pieces = [], serial = ++flak.serial;
  const ports = flak.ports.filter((p) => PORTS[p].side === 0 || blockStands(ship.ai, PORTS[p].side));
  for (const p of ports) {
    portAt(ship, p, _mouth);
    throwAt(ship, sim, p, staying.reduce((a, b) => (b.flight.position.distanceToSquared(_mouth) < a.flight.position.distanceToSquared(_mouth) ? b : a)), serial, io, pieces);
  }
  flak.wait = FLAK.every - FLAK.tell;
  if (pieces.length === 0) return;
  flak.blasts.push({ t: 0, serial, pieces, met: new Set() });
  told(ship.ai, 'flak', middle(ship, ports), staying.includes(sim.player) ? sim.player : staying[0], { kind: 'kinetic' });
}

/** The middle of `ports`' mouths, in the world. */
function middle(ship, ports) {
  _mid.set(0, 0, 0);
  for (const p of ports) _mid.add(portAt(ship, p, _mouth));
  return _mid.divideScalar(Math.max(1, ports.length));
}
