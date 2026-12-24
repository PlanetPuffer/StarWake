// The small guns of a capital without its parts (yours in a squadron sector): its point-defence and terrace mounts, whose
// guns turn to each shot they fire, hold it, then follow the nearest enemy in reach and cone (see the living capitals
// design §5.2). View only: the sim's cover (world.js stepCover) fires as it did and this reads its `shot` events. They
// are posed by the hull's shader in the slots after the main batteries' (see batteries.js), so they cost no draw. A
// ship carrying its parts has its turrets drawn and aimed apart (turrets.js).
import * as THREE from 'three';
import { COVER_CONE, COVER_REACH } from '../sim/yourcapital.js';
import { arriving } from '../sim/hyperspace.js';
import { hostile } from '../sim/sides.js';
import { toLocal } from '../sim/boss.js';
import { silenced, works } from '../sim/capitalraid.js';
import { shipGeometries } from './ships.js';

/** A mount is as tall as its size gives it, but no taller than one this size (a terrace battery): its dome's top is 1.22 times this. */
export const MOUNT_RISE = 4.9;
/** The height of a mount's guns (their pitch) over its foot, as a share of its height. */
export const GUN_HEIGHT = 0.8;
/** The sim's bolt leaves this far off its mount (world.js COVER_MUZZLE), so its `shot` event is that far up it. */
const MUZZLE = 4;
/** A shot's event this near a mount's muzzle is that mount's; a bay's mouth gun is further off every one. */
const OWN_SHOT = 3;

export const TURN_IN = 0.2;           // a gun is on its shot this long after it (s)…
export const HOLD = 1.5;              // …and holds it this long
export const FOLLOW = 2;              // following an enemy it turns this fast (rad/s)…
export const STOW = 0.8;              // …and going back to rest, this fast
export const KICK = 1.2;              // its guns run back this far as it fires…
const KICK_TIME = 0.35;               // …and home again over this long
/** A turret's beacon stands this far over its top. */
export const BEACON_OVER = 0.8;

const CONE_COS = Math.cos(COVER_CONE);
const TAU = Math.PI * 2;

const _v = new THREE.Vector3();
const _local = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _back = new THREE.Quaternion();

const plans = new WeakMap();

/**
 * The point-defence and terrace mounts of `plan`, each its `name`, its foot `pos`, `up`, `fwd` (its guns at rest),
 * `right`, `size`, `height` and `pivot` (where its guns pitch and yaw).
 */
export function pointMounts(plan) {
  if (plans.has(plan)) return plans.get(plan);
  const out = (plan.mounts ?? []).filter((m) => m.kind !== 'main').map((m) => {
    const pos = new THREE.Vector3(...m.pos), up = new THREE.Vector3(...m.up), fwd = new THREE.Vector3(...m.aim);
    const height = Math.min(m.size, MOUNT_RISE);
    return { name: m.name, pos, up, fwd, right: new THREE.Vector3().crossVectors(fwd, up), size: m.size, height, pivot: pos.clone().addScaledVector(up, GUN_HEIGHT * height) };
  });
  plans.set(plan, out);
  return out;
}

/** `a` moved toward `b` the short way round by no more than `most` (radians). */
function turnToward(a, b, most) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  else if (d < -Math.PI) d += TAU;
  return Math.abs(d) <= most ? b : a + Math.sign(d) * most;
}
const toward = (v, to, most) => (Math.abs(to - v) <= most ? to : v + Math.sign(to - v) * most);
const shortest = (a, b) => Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));

/**
 * The small guns of `cap`, posed into `uniforms` (see batteries.js mountUniforms) from slot `first` on: `hear(ev)` for
 * the sim's events, `step(sim, dt)` each frame. `guns` holds each one's `yaw`, `elev` and `back`.
 */
export function createPointGuns(cap, uniforms, first) {
  const mounts = pointMounts(cap.plan);
  const guns = mounts.map(() => ({ yaw: 0, elev: 0, back: 0, hold: 0, yawTo: 0, elevTo: 0, yawRate: 0, elevRate: 0, since: Infinity }));
  const foes = []; // this frame's enemies, in the ship's frame
  let n = 0;

  /** The mount that fired from `pos` (the world's), or -1: a bay's mouth gun, which turns nothing. */
  function mountAt(pos) {
    toLocal(cap, pos, _local);
    let best = -1, near = OWN_SHOT;
    for (let i = 0; i < mounts.length; i++) {
      const d = _v.copy(mounts[i].pos).addScaledVector(mounts[i].up, MUZZLE).distanceTo(_local);
      if (d < near) [best, near] = [i, d];
    }
    return best;
  }

  /** Its yaw (toward its right) and elevation for the way `dir` (the ship's frame), into `g`'s target. */
  function aim(i, dir, g) {
    const m = mounts[i];
    g.yawTo = Math.atan2(dir.dot(m.right), dir.dot(m.fwd));
    g.elevTo = Math.asin(Math.min(1, Math.max(-1, dir.dot(m.up))));
  }

  function see(e) {
    if (!e.alive || e.fenced || e.ace || e.grounded || e.terms || e.mount || arriving(e) || !hostile(cap.side, e.side)) return;
    (foes[n] ??= new THREE.Vector3());
    toLocal(cap, e.flight.position, foes[n++]);
  }

  return {
    guns,
    hear(ev) {
      if (ev.type !== 'shot' || ev.owner !== 'cover' || ev.id !== cap.id) return;
      const i = mountAt(ev.pos);
      if (i < 0) return;
      const g = guns[i];
      aim(i, _dir.copy(ev.dir).applyQuaternion(_back.copy(cap.flight.quaternion).invert()), g);
      g.yawRate = shortest(g.yaw, g.yawTo) / TURN_IN;
      g.elevRate = Math.abs(g.elevTo - g.elev) / TURN_IN;
      g.hold = TURN_IN + HOLD;
      g.since = 0;
    },
    step(sim, dt) {
      if (!guns.length) return;
      n = 0;
      for (const e of sim.enemies) see(e);
      for (let i = 0; i < guns.length; i++) {
        const g = guns[i], m = mounts[i];
        g.since += dt;
        g.back = g.since < KICK_TIME ? KICK * (1 - g.since / KICK_TIME) : 0;
        if (g.hold > 0) {
          g.hold -= dt;
          g.yaw = turnToward(g.yaw, g.yawTo, g.yawRate * dt);
          g.elev = toward(g.elev, g.elevTo, g.elevRate * dt);
        } else {
          let found = -1, near = COVER_REACH;
          for (let k = 0; k < n; k++) {
            _v.copy(foes[k]).sub(m.pos).addScaledVector(m.up, -MUZZLE);
            const d = _v.length();
            if (d < near && _v.dot(m.up) >= CONE_COS * d) [found, near] = [k, d];
          }
          if (found >= 0) {
            aim(i, _v.copy(foes[found]).sub(m.pivot).normalize(), g);
            g.yaw = turnToward(g.yaw, g.yawTo, FOLLOW * dt);
            g.elev = toward(g.elev, Math.max(0, g.elevTo), FOLLOW * dt);
          } else {
            g.yaw = turnToward(g.yaw, 0, STOW * dt);
            g.elev = toward(g.elev, 0, STOW * dt);
          }
        }
        uniforms.uGunPose.value[first + i].set(g.yaw, g.elev, g.back, 0);
      }
    },
  };
}

const tops = new WeakMap(); // by a turret's plan

/** How high a turret of `plan` stands over its own middle (its frame: +y is off its mount). */
function topOf(plan) {
  if (!tops.has(plan)) {
    let top = 0;
    for (const g of Object.values(shipGeometries(plan))) {
      g.computeBoundingBox();
      top = Math.max(top, g.boundingBox.max.y);
      g.dispose();
    }
    tops.set(plan, top);
  }
  return tops.get(plan);
}

/**
 * The beacons of `cap`'s turrets, one over each: its lamps' points, those of `kind`, one a mount in pointMounts' order
 * (see capitallife.js lampList). Each is stood over its own turret's top, and is out while that turret is broken,
 * under repair or dark (see sim/capitalraid.js works and silenced). `step()` each frame.
 */
export function createBeacons(cap, lamps, kind) {
  const { position, aKind, aSize } = lamps.geometry.attributes;
  const at = [];
  for (let v = 0; v < aKind.count; v++) if (aKind.getX(v) === kind) at.push(v);
  const size = at.length ? aSize.getX(at[0]) : 0;
  const turrets = pointMounts(cap.plan).map((m, i) => {
    const turret = cap.parts.find((p) => (p.role === 'pdturret' || p.role === 'terracegun') && p.mount.offset.distanceToSquared(m.pos) < 1);
    if (turret) { // its middle stands off its mount's foot
      const off = _v.copy(turret.flight.position).sub(cap.flight.position).applyQuaternion(_back.copy(cap.flight.quaternion).invert()).sub(m.pos).dot(m.up);
      _v.copy(m.pos).addScaledVector(m.up, off + topOf(turret.plan) + BEACON_OVER);
      position.setXYZ(at[i], _v.x, _v.y, _v.z);
      position.needsUpdate = true;
    }
    return turret;
  });
  return {
    step() {
      for (let i = 0; i < at.length; i++) {
        const p = turrets[i];
        if (!p) continue;
        const want = works(p) && !silenced(p) ? size : 0;
        if (aSize.getX(at[i]) === want) continue;
        aSize.setX(at[i], want);
        aSize.needsUpdate = true;
      }
    },
  };
}
