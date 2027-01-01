// The seismic charge of the Hegemony's destroyer (the destroyers' design, §5, H2): it rolls off the chute at its stern, its fuse runs, all is silent for a
// moment, and one flat ring goes out in the plane the ship lay in as it rolled, cutting whatever part of a ship lies near that plane, friends and all.
// Nothing sets it off but its fuse, and nothing stops it: not the death of its ship either. Nothing is made a step.
import { Quaternion, Vector3 } from 'three';
import { SWAY } from './destroyer.js';
import { arriving } from './hyperspace.js';

/** Who brings it: one `near` to `far` behind the ship, within `cone` (a cosine) of straight astern, for `dwell` s. Then `fuse` and `hush` (s), the ring's `speed` and `reach`, how far off its plane it cuts (`half`), its harm, how fast the charge leaves its ship astern (`rolls`) and how fast it still goes once it has slowed (`drifts`), and where it leaves (`from`, the ship's own frame). */
export const SEISMIC = Object.freeze({
  near: 80, far: 400, cone: Math.cos((50 * Math.PI) / 180), dwell: 1, fuse: 1.5, hush: 0.35, speed: 140, reach: 420, half: 5, damage: 27, rolls: 50, drifts: 5, from: Object.freeze([0, -1.405, 46.25]),
});
const OVER = 1e-9, SLOWS = 4, SIDES = 12; // (a round solid is taken as so many flat sides)
const _to = new Vector3(), _aft = new Vector3(), _p = new Vector3(), _q = new Vector3(), _u = new Vector3(), _v = new Vector3(), _at = new Vector3(), _back = new Vector3(), _turn = new Quaternion();

/** One ship's: `phase` null, 'roll', 'hush' or 'ring', `t` seconds left of the first two; where it is (`at`), its way (its ship's as it rolled, and `gone` a second more along `aft`), the ring's plane (`up`) and how far out its edge is (`r`); whom it has cut, the rocks it will meet; how long someone has been astern (`behind`); whether it has been warned of in words (`told`). */
export const createCharge = (ship) => ({ ship, phase: null, t: 0, r: 0, scale: 1, behind: 0, at: new Vector3(), vel: new Vector3(), aft: new Vector3(), gone: 0, up: new Vector3(0, 1, 0), met: new Set(), rocks: [], told: false });

let _c = null, _io = null, _from = 0, _seen = false; // whose ring is asked about, and how far out its edge was a step ago
/** How long a foe of `charge`'s ship has been close astern, after `dt` more. */
export function watchAstern(charge, dt, io) {
  _c = charge; _seen = false;
  _aft.set(0, 0, 1).applyQuaternion(charge.ship.flight.quaternion);
  for (const who of io.foes(charge.ship)) astern(who);
  charge.behind = _seen ? charge.behind + dt : 0;
}
function astern(who) {
  if (_seen || !who.alive || who.hull || arriving(who)) return;
  const p = who.flight.position, q = _c.ship.flight.position, x = p.x - q.x, y = p.y - q.y, z = p.z - q.z, dd = x * x + y * y + z * z, on = x * _aft.x + y * _aft.y + z * _aft.z; // (by number: one handed back from a call is made on the heap)
  _seen = dd >= SEISMIC.near ** 2 && dd <= SEISMIC.far ** 2 && on > 0 && on * on >= dd * SEISMIC.cone ** 2;
}

/** It drops off the chute, and goes astern in the plane its ship lies in now. */
export function rollCharge(charge, io) {
  const { ship, at, vel, aft, up } = charge, f = ship.flight;
  charge.phase = 'roll'; charge.t = SEISMIC.fuse; charge.r = 0; charge.behind = 0;
  charge.met.clear();
  charge.scale = io.scale(ship);
  at.fromArray(SEISMIC.from).applyQuaternion(f.quaternion).add(f.position);
  up.set(0, 1, 0).applyQuaternion(f.quaternion);
  vel.copy(f.velocity).addScaledVector(up, -f.velocity.dot(up));
  aft.set(0, 0, 1).applyQuaternion(f.quaternion);
  charge.gone = SEISMIC.rolls;
  io.rolls(ship, charge, SEISMIC.fuse, !charge.told);
  charge.told = true;
}

const GOES = SEISMIC.fuse + SEISMIC.hush; // seconds from the chute to the ring
const _would = { at: new Vector3(), up: new Vector3(), r: SEISMIC.reach }, _way = new Vector3();
/** Whether the ring of a charge `ship` let go now would catch `you`, flying on as you do or a little off that. */
export function ringCatches(ship, you, io) {
  const f = ship.flight, { position, velocity } = you.flight, { at, up } = _would;
  up.set(0, 1, 0).applyQuaternion(f.quaternion);
  at.fromArray(SEISMIC.from).applyQuaternion(f.quaternion).add(f.position).addScaledVector(f.velocity, GOES).addScaledVector(up, -GOES * f.velocity.dot(up));
  at.addScaledVector(_way.set(0, 0, 1).applyQuaternion(f.quaternion), SEISMIC.drifts * GOES + (SEISMIC.rolls - SEISMIC.drifts) * (1 - Math.exp(-SLOWS * GOES)) / SLOWS);
  let t = GOES;
  for (let i = 0; i < 3; i++) t = GOES + Math.min(SEISMIC.reach, _way.copy(position).addScaledVector(velocity, t).distanceTo(at)) / SEISMIC.speed; // as the edge comes to you
  at.addScaledVector(velocity, -t); // (as it would lie to where you are now)
  _c = _would; _from = 0;
  return meetsBall(position, io.size(you) + velocity.length() * t * SWAY);
}

/** It over `dt`, its ship alive or not; true when it is over. */
export function stepCharge(charge, dt, io) {
  if (charge.phase === null) return true;
  if (charge.phase !== 'ring') {
    charge.at.addScaledVector(charge.vel, dt).addScaledVector(charge.aft, charge.gone * dt);
    charge.gone = SEISMIC.drifts + (charge.gone - SEISMIC.drifts) * Math.exp(-SLOWS * dt);
    charge.t -= dt;
    if (charge.t > OVER) return false;
    if (charge.phase === 'roll') { charge.phase = 'hush'; charge.t += SEISMIC.hush; io.hushes(charge.ship, charge); return false; }
    charge.phase = 'ring';
    charge.rocks.length = 0;
    io.rocks(charge.at, SEISMIC.reach, charge.rocks);
    io.rings(charge.ship, charge);
    return false;
  }
  _c = charge; _io = io; _from = charge.r;
  charge.r = Math.min(SEISMIC.reach, charge.r + SEISMIC.speed * dt);
  io.ships(cut);
  for (let i = 0; i < charge.rocks.length; i++) { const rock = charge.rocks[i]; if (rock.alive && meetsBall(rock.pos, rock.radius)) io.breaks(rock); }
  if (charge.r < SEISMIC.reach) return false;
  charge.phase = null;
  charge.rocks.length = 0;
  return true;
}
function cut(who) {
  if (who === _c.ship || _c.met.has(who.id) || !(who.hull ? meetsHull(who) : meetsBall(who.flight.position, _io.size(who)))) return;
  _c.met.add(who.id);
  _back.copy(_c.at).sub(_at).normalize();
  _io.hurt(who, SEISMIC.damage * _c.scale, _at, _back, _c.ship);
}

/** Whether the edge met a ball this step: the slice of it that lies near enough the plane. Where, in `_at`. */
function meetsBall(pos, radius) {
  const high = _to.copy(pos).sub(_c.at).dot(_c.up), over = Math.max(0, Math.abs(high) - SEISMIC.half);
  if (over > radius) return false;
  const far = _to.addScaledVector(_c.up, -high).length(), wide = Math.sqrt(radius * radius - over * over);
  if (far - wide > _c.r || far + wide < _from) return false;
  _at.copy(_c.at).addScaledVector(_to.normalize(), Math.max(0, far - wide));
  return true;
}

/** The edges of a hull's solid in its ship's frame, six numbers each (its two ends); made once. */
const _edges = new WeakMap();
function edgesOf(solid) {
  let edges = _edges.get(solid);
  if (!edges) _edges.set(solid, edges = cornersOf(solid));
  return edges;
}
// (by itself: closures in `edgesOf` made their context at every call of it)
function cornersOf(solid) {
  const out = [], add = (a, b) => { for (const p of [a, b]) out.push(...(solid.turn ? p.applyQuaternion(solid.turn) : p).add(solid.center).toArray()); }, v = (x, y, z) => new Vector3(x, y, z);
  if (solid.type === 'box') {
    const h = solid.half, signs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [a, b] of signs) { add(v(-h.x, a * h.y, b * h.z), v(h.x, a * h.y, b * h.z)); add(v(a * h.x, -h.y, b * h.z), v(a * h.x, h.y, b * h.z)); add(v(a * h.x, b * h.y, -h.z), v(a * h.x, b * h.y, h.z)); }
  } else if (solid.type === 'hull') {
    for (let i = 0, e = solid.edges; i < e.length; i += 6) add(v(e[i], e[i + 1], e[i + 2]), v(e[i] + e[i + 3], e[i + 1] + e[i + 4], e[i + 2] + e[i + 5]));
  } else {
    const on = (k, z) => v(solid.outer * Math.cos((k * 2 * Math.PI) / SIDES), solid.outer * Math.sin((k * 2 * Math.PI) / SIDES), z);
    for (let k = 0; k < SIDES; k++) { add(on(k, -solid.half), on(k, solid.half)); for (const z of [-solid.half, solid.half]) add(on(k, z), on(k + 1, z)); }
  }
  return Float64Array.from(out);
}

let _cut = new Float64Array(512); // where a solid's edges lie within reach of the plane: two numbers each, in the plane, from the charge
/**
 * Whether the edge met a great hull this step, by its solids, each cut to the slice that lies near enough the plane (the corners of that slice lie on
 * the solid's edges, and the nearest of it on a line between two of them). Where, in `_at`.
 */
function meetsHull(ship) {
  const { position, quaternion } = ship.flight, { at, up, r } = _c, { half } = SEISMIC;
  if (_to.copy(at).sub(position).length() - ship.hull.reach > r) return false;
  _turn.copy(quaternion).conjugate();
  _p.copy(at).sub(position).applyQuaternion(_turn); // the charge and its plane as the ship has them
  _q.copy(up).applyQuaternion(_turn);
  _u.set(1, 0, 0).cross(_q);
  if (_u.lengthSq() < 0.01) _u.set(0, 1, 0).cross(_q);
  _v.copy(_q).cross(_u.normalize());
  for (let i = 0; i < ship.hull.solids.length; i++) {
    const s = ship.hull.solids[i], high = _to.copy(s.center).sub(_p).dot(_q), far = _to.addScaledVector(_q, -high).length();
    if (Math.abs(high) - s.extent > half || far - s.extent > r || far + s.extent < _from) continue;
    if (sliceMet(edgesOf(s))) return true;
  }
  return false;
}
function sliceMet(edges) {
  const { r } = _c, { half } = SEISMIC;
  if (_cut.length < (edges.length * 2) / 3) _cut = new Float64Array(edges.length);
  let n = 0, most = 0;
  for (let i = 0; i < edges.length; i += 6) {
    const ax = edges[i] - _p.x, ay = edges[i + 1] - _p.y, az = edges[i + 2] - _p.z, dx = edges[i + 3] - edges[i], dy = edges[i + 4] - edges[i + 1], dz = edges[i + 5] - edges[i + 2];
    const high = ax * _q.x + ay * _q.y + az * _q.z, climbs = dx * _q.x + dy * _q.y + dz * _q.z;
    let from = 0, to = 1;
    if (Math.abs(climbs) < OVER) { if (Math.abs(high) > half) continue; } else {
      const a = (-half - high) / climbs, b = (half - high) / climbs;
      from = Math.max(0, Math.min(a, b)); to = Math.min(1, Math.max(a, b));
      if (from > to) continue;
    }
    for (let k = 0; k < 2; k++) {
      const t = k ? to : from, x = ax + dx * t, y = ay + dy * t, z = az + dz * t;
      const a = _cut[n++] = x * _u.x + y * _u.y + z * _u.z, b = _cut[n++] = x * _v.x + y * _v.y + z * _v.z;
      most = Math.max(most, a * a + b * b);
    }
  }
  if (most < _from * _from) return false;
  let best = r * r, a = 0, b = 0, met = false;
  for (let i = 0; i < n; i += 2) for (let k = i; k < n; k += 2) {
    const x = _cut[i], y = _cut[i + 1], dx = _cut[k] - x, dy = _cut[k + 1] - y, long = dx * dx + dy * dy;
    const t = long > OVER ? Math.max(0, Math.min(1, -(x * dx + y * dy) / long)) : 0, px = x + dx * t, py = y + dy * t, d = px * px + py * py;
    if (d <= best) { best = d; a = px; b = py; met = true; }
  }
  if (met) _at.copy(_p).addScaledVector(_u, a).addScaledVector(_v, b).applyQuaternion(_turn.conjugate()).add(_c.at).sub(_to.copy(_p).applyQuaternion(_turn));
  return met;
}
