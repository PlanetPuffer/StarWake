// The bosses' numbers and phases, and ship shapes. A boss (the carrier mothership or the dreadnought) is a hull
// with parts: separate ships mounted on it. A ship is hit as one sphere (its bounding radius, scaled) unless it has
// a hull: the boxes of its plan's `boxes`, in its own frame (a point or segment is taken into that frame to test
// it). A mounted ship (a turret, a hangar bay or a vent) does not fly: each step it is pinned to its mount.
import { Matrix4, Quaternion, Vector3 } from 'three';
import { segmentSphereHit } from './collision.js';

export const BOSS_ARMOR = 0.4;     // a boss's hull takes this share of the damage while one of its guards stands
export const BREACH = 0.12;        // a guard destroyed deals this share of its boss's maximum hull to it
export const CARRIER_FIGHTERS = 6; // a carrier launches no more while this many of its fighters fly
export const BEAM_CHARGE = 2;      // a dreadnought charges its beam this long, its line showing…
export const BEAM_SWEEP = 3;       // …then the beam swings across its arc in this long…
export const BEAM_ARC = (80 * Math.PI) / 180; // …this wide, centred on where the player was when the charge began
export const BEAM_RANGE = 1100;    // the beam reaches this far (it charges only at a player inside it)
export const BEAM_DAMAGE = 45;     // a pass that touches the player hurts this much once (times the sector's damage scale)
export const BEAM_WIDTH = 4;       // inside this of the beam's line
/**
 * Each boss's phases, from its hull fraction `at` down, with the turrets' fire-interval scale and the range it
 * keeps from the player. The carrier's: seconds between a bay's launches. The dreadnought's: seconds between
 * sweeps and passes per sweep.
 */
export const BOSS_PHASES = Object.freeze({
  carrier: Object.freeze([
    Object.freeze({ at: 1, launch: 9, fire: 1, range: 420 }),
    Object.freeze({ at: 0.6, launch: 6, fire: 0.7, range: 420 }),
    Object.freeze({ at: 0.3, launch: 4, fire: 0.5, range: 300 }),
  ]),
  dreadnought: Object.freeze([
    Object.freeze({ at: 1, cooldown: 6, passes: 1, fire: 1, range: 480 }),
    Object.freeze({ at: 0.6, cooldown: 4.5, passes: 1, fire: 0.7, range: 480 }),
    Object.freeze({ at: 0.3, cooldown: 4, passes: 2, fire: 0.5, range: 360 }),
  ]),
});
const SEAT = { turret: 0.35, hangar: 0.3, vent: 0.3 }; // a part sits this many of its radii out from its mount, along the mount's normal

const Y = new Vector3(0, 1, 0);
const NOSE = new Vector3(0, 0, -1);
const AXES = ['x', 'y', 'z'];
const _m = new Matrix4();
const _q = new Quaternion();
const _v = new Vector3();
const _a = new Vector3();
const _b = new Vector3();

/** The phase (1–3) a boss of `role` is in at hull fraction `fraction`. */
export function bossPhase(role, fraction) {
  let phase = 1;
  BOSS_PHASES[role].forEach((p, i) => { if (fraction <= p.at) phase = i + 1; });
  return phase;
}

/** The phase entry a boss is in now. */
export const phaseOf = (boss) => BOSS_PHASES[boss.role][boss.phase - 1];

/**
 * A ship's hull from its plan: its boxes (a centre and half-sizes in its own frame) and `reach`, how far from its
 * centre they go; null for a ship that is one sphere.
 */
export function hullOf(plan) {
  if (!plan.boxes) return null;
  const boxes = plan.boxes.map(([x, y, z, hx, hy, hz]) => ({ center: new Vector3(x, y, z), half: new Vector3(hx, hy, hz) }));
  return { boxes, reach: Math.max(...boxes.map((b) => b.center.length() + b.half.length())) };
}

/** A point `local` of the ship's own frame, in the world (into `out`). */
export function hullPoint(ship, local, out) {
  return out.copy(local).applyQuaternion(ship.flight.quaternion).add(ship.flight.position);
}

/** A dreadnought's beam emitter (its plan's `emitter`) in the world (into `out`). */
export const emitterOf = (ship, out) => hullPoint(ship, out.fromArray(ship.plan.emitter), out);

/** A world point in the ship's own frame (into `out`). */
function toLocal(ship, p, out) {
  return out.copy(p).sub(ship.flight.position).applyQuaternion(_q.copy(ship.flight.quaternion).invert());
}

/** How far the local point `p` is outside the box (negative inside). */
function boxGap(box, p) {
  const qx = Math.abs(p.x - box.center.x) - box.half.x;
  const qy = Math.abs(p.y - box.center.y) - box.half.y;
  const qz = Math.abs(p.z - box.center.z) - box.half.z;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
}

/** Where (0–1) the local segment a → b first enters the box grown by `pad`, or null. */
function segmentBoxHit(a, b, box, pad) {
  let t0 = 0, t1 = 1;
  for (const k of AXES) {
    const lo = box.center[k] - box.half[k] - pad, hi = box.center[k] + box.half[k] + pad, d = b[k] - a[k];
    if (Math.abs(d) < 1e-12) {
      if (a[k] < lo || a[k] > hi) return null;
      continue;
    }
    const u = (lo - a[k]) / d, v = (hi - a[k]) / d;
    t0 = Math.max(t0, Math.min(u, v));
    t1 = Math.min(t1, Math.max(u, v));
    if (t0 > t1) return null;
  }
  return t0;
}

/** How far `p` is outside a ship with a hull (negative inside): from its nearest box. */
export function hullGap(ship, p) {
  toLocal(ship, p, _v);
  let gap = Infinity;
  for (const box of ship.hull.boxes) gap = Math.min(gap, boxGap(box, _v));
  return gap;
}

/**
 * How far `p` is outside one of a ship's hull boxes (negative inside), with the way out of it at `p`, in the world,
 * into `normal`: straight away from the box outside it, out through the nearest face inside it.
 */
export function boxContact(ship, box, p, normal) {
  toLocal(ship, p, _v);
  const gap = boxGap(box, _v);
  const off = _a.copy(_v).sub(box.center);
  if (gap > 0) {
    normal.set(Math.sign(off.x) * Math.max(Math.abs(off.x) - box.half.x, 0), Math.sign(off.y) * Math.max(Math.abs(off.y) - box.half.y, 0), Math.sign(off.z) * Math.max(Math.abs(off.z) - box.half.z, 0));
  } else {
    let axis = 'x';
    for (const k of AXES) if (Math.abs(off[k]) - box.half[k] > Math.abs(off[axis]) - box.half[axis]) axis = k;
    normal.set(0, 0, 0)[axis] = off[axis] < 0 ? -1 : 1;
  }
  normal.normalize().applyQuaternion(ship.flight.quaternion);
  return gap;
}

/**
 * A part's mount on `host` from the plan's `{ pos, normal }`: its rest turn on the host turns a turret's top (+Y),
 * or a hangar bay's or a vent's face (-Z), to face along the normal.
 */
export function createMount(host, { kind, pos, normal }) {
  const n = new Vector3(...normal);
  return {
    host, kind, offset: new Vector3(...pos), normal: n,
    rest: new Quaternion().setFromUnitVectors(kind === 'turret' ? Y : NOSE, n),
    up: new Vector3(), // the normal in the world, set by pin
  };
}

/** Pin a mounted ship to its host: seated on its mount, moving with the host, and (a turret with an aim) facing it. */
export function pin(part) {
  const m = part.mount, h = m.host.flight, f = part.flight;
  m.up.copy(m.normal).applyQuaternion(h.quaternion);
  f.position.copy(m.offset).applyQuaternion(h.quaternion).add(h.position).addScaledVector(m.up, part.radius * SEAT[m.kind]);
  f.velocity.copy(h.velocity);
  const aim = part.ai.aim;
  if (m.kind === 'turret' && aim && aim.lengthSq() > 0) f.quaternion.setFromRotationMatrix(_m.lookAt(f.position, _v.copy(f.position).add(aim), m.up));
  else f.quaternion.copy(h.quaternion).multiply(m.rest);
}

/**
 * Where (0–1) the segment p0 → p1 first comes within `pad` of the ship, or null. A ship with a hull is its boxes
 * (each grown by `pad`); any other is its bounding radius times `scale`.
 */
export function shipHit(ship, p0, p1, pad, scale) {
  if (!ship.hull) return segmentSphereHit(p0, p1, ship.flight.position, ship.radius * scale + pad);
  if (segmentSphereHit(p0, p1, ship.flight.position, ship.hull.reach + pad) === null) return null;
  toLocal(ship, p0, _a);
  toLocal(ship, p1, _b);
  let best = null;
  for (const box of ship.hull.boxes) {
    const t = segmentBoxHit(_a, _b, box, pad);
    if (t !== null && (best === null || t < best)) best = t;
  }
  return best;
}

/** How far `p` is outside the ship (negative inside): from its hull boxes, or its bounding radius times `scale`. */
export function shipGap(ship, p, scale) {
  return ship.hull ? hullGap(ship, p) : ship.flight.position.distanceTo(p) - ship.radius * scale;
}
