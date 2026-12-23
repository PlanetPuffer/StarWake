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
import { silenced } from '../sim/capitalraid.js';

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
export const HANG = -0.26;            // in a fallen section its guns hang this far down
const DIES_IN = 1.5;                  // …coming to it over this long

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
  const guns = mounts.map(() => ({ yaw: 0, elev: 0, back: 0, dead: 0, hold: 0, yawTo: 0, elevTo: 0, yawRate: 0, elevRate: 0, since: Infinity }));
  const [fore, mid, aft] = (cap.plan.sections ?? []).map((s) => s.z);
  const section = mounts.map((m) => (m.pos.z < (fore + mid) / 2 ? 0 : m.pos.z > (mid + aft) / 2 ? 2 : 1));
  const down = (i) => cap.fallen?.has(section[i]) === true;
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
    if (!e.alive || e.fenced || e.grounded || e.terms || e.mount || arriving(e) || !hostile(cap.side, e.side)) return;
    (foes[n] ??= new THREE.Vector3());
    toLocal(cap, e.flight.position, foes[n++]);
  }

  return {
    guns,
    hear(ev) {
      if (ev.type !== 'shot' || ev.owner !== 'cover' || ev.id !== cap.id) return;
      const i = mountAt(ev.pos);
      if (i < 0 || down(i)) return;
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
        const g = guns[i], m = mounts[i], dead = down(i);
        g.since += dt;
        g.dead = toward(g.dead, dead ? 1 : 0, dt / DIES_IN);
        g.back = g.since < KICK_TIME ? KICK * (1 - g.since / KICK_TIME) : 0;
        if (dead) { // hung still, as it last lay
          g.hold = 0;
          g.elev = toward(g.elev, HANG, (dt * -HANG) / DIES_IN);
        } else if (g.hold > 0) {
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
        uniforms.uGunPose.value[first + i].set(g.yaw, g.elev, g.back, g.dead);
      }
    },
  };
}

/**
 * Puts out the beacon of each of `cap`'s turrets as it is broken or goes dark (see sim/capitalraid.js silenced): its
 * lamps' points, those of `kind`, one a mount in pointMounts' order (see capitallife.js lampList). `step()` each frame.
 */
export function createBeacons(cap, lamps, kind) {
  const { aKind, aSize } = lamps.geometry.attributes;
  const at = [];
  for (let v = 0; v < aKind.count; v++) if (aKind.getX(v) === kind) at.push(v);
  const turrets = pointMounts(cap.plan).map((m) => cap.parts.find((p) => (p.role === 'pdturret' || p.role === 'terracegun') && p.mount.offset.distanceToSquared(m.pos) < 1));
  return {
    step() {
      for (let i = 0; i < at.length; i++) {
        const p = turrets[i];
        if (!p || (p.alive && !silenced(p)) || aSize.getX(at[i]) === 0) continue;
        aSize.setX(at[i], 0);
        aSize.needsUpdate = true;
      }
    },
  };
}
