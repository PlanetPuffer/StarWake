// A capital's main batteries (see docs/superpowers/specs/2026-12-23-main-batteries-design.md): the mounts that swing to
// the rival capital, lay, fire and recoil, and droop in a fallen section. Where they are and how they lie is the sim's
// (sim/mainguns.js), whose broadsides leave their muzzles; this swings and draws them. They are part of the hull's one mesh, so they cost
// no draw: each of their vertices carries which gun and which piece it is (`aGun`), and the hull's shader poses it from
// three uniform arrays (the small mounts' guns of pointguns.js are posed the same way, in the slots after them). At rest a pose is all zero, and the hull is drawn exactly as built.
import * as THREE from 'three';
import { hostile } from '../sim/sides.js';
import { arriving } from '../sim/hyperspace.js';
import { toLocal } from '../sim/boss.js';
import { READY, barrelWay, layOn, mainGuns } from '../sim/mainguns.js';
import { pointMounts } from './pointguns.js';

/**
 * The most guns a capital's hull poses: its main batteries (9 on a Bastion), then the point-defence and terrace mounts
 * of one without its parts (18 on a Meridian, see pointguns.js).
 */
export const MAX_SLOTS = 27;
const DEG = Math.PI / 180;
export const TRAVERSE = 10 * DEG;  // a battery turns this fast (rad/s): 90° in nine seconds
export const IDLE_TRAVERSE = 8 * DEG; // …and this fast with no rival capital, to the nearest enemy…
export const IDLE_RANGE = 1500;    // …within this of the ship's middle, never you
const IDLE_SWAP = 0.8;             // it keeps to the one it has until another is nearer than this share of its distance
export const RAISE = 12.5 * DEG;   // …and raises them this fast: all of their lift between two broadsides (a rival climbs a degree a second at most)
export const DROOP = -4 * DEG;     // in a fallen section, its barrels sagged to the deck…
export const SLACK = 8;            // …slid back, never run home…
export const DEAD_GUN = 0.55;      // …and its paint darker than the dead hull's by this share…
const DIES_IN = 1.5;               // …all of which comes and goes over this long (s)
/** A ship jumping into a fight has its batteries turning already: this far short of the rival, to swing on as it lands. */
export const LEAD = 25 * DEG;
export const LAY_AHEAD = 1.8;      // it lays its barrels this long before its guns are loaded (s)…
export const LAID_FOR = 0.7;       // …and holds them up this long after firing
export const RECOIL = 7;           // how far its barrels run back (units)…
export const RECOIL_OUT = 0.07;    // …in this long…
export const RECOIL_BACK = 1.4;    // …and home again in this long

const _a = new THREE.Vector3();
const _way = new THREE.Vector3();
const _mark = new THREE.Vector3();
const _side = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _back = new THREE.Quaternion();

/** The uniforms one ship's hull poses its guns with, from its plan: its main batteries', then its small mounts'. */
export function mountUniforms(plan) {
  const guns = plan.mounts ? [...mainGuns(plan), ...pointMounts(plan)] : [];
  const each = (from) => ({ value: Array.from({ length: MAX_SLOTS }, (_, i) => (guns[i] ? from(guns[i]).clone() : new THREE.Vector3())) });
  return { uGunPivot: each((g) => g.pivot), uGunUp: each((g) => g.up), uGunFwd: each((g) => g.fwd), uGunPose: { value: Array.from({ length: MAX_SLOTS }, () => new THREE.Vector4(0, 0, 0, 0)) }, uHeat: { value: 0 } }; // pose: yaw, elevation, run back, dead; `uHeat`, how hot its great guns are (gunheat.js)
}

/** What a vertex's `aGun` says it is: battery `i`'s gunhouse or its barrels (0: the hull). */
export const houseCode = (i) => 2 * i + 1;
export const barrelCode = (i) => 2 * i + 2;

/** GLSL for the hull's vertex shader: `aGun` posed by its battery's yaw, elevation and recoil (`uGunPose`). */
export const MOUNT_HEAD = `
attribute float aGun;
uniform vec3 uGunPivot[ ${MAX_SLOTS} ];
uniform vec3 uGunUp[ ${MAX_SLOTS} ];
uniform vec3 uGunFwd[ ${MAX_SLOTS} ];
uniform vec4 uGunPose[ ${MAX_SLOTS} ];
varying float vGunDead;
vec3 gunTurn( vec3 v, vec3 axis, float a ) { return v * cos( a ) + cross( axis, v ) * sin( a ) + axis * dot( axis, v ) * ( 1.0 - cos( a ) ); }
vec3 gunPosed( vec3 v, float back ) {
  int i = int( aGun - 0.5 ) / 2;
  vec3 up = uGunUp[ i ], fwd = uGunFwd[ i ], pose = uGunPose[ i ].xyz;
  if ( mod( aGun, 2.0 ) < 0.5 ) { // its barrels: run back, then laid
    v -= fwd * pose.z * back;
    v = gunTurn( v, cross( fwd, up ), pose.y );
  }
  return gunTurn( v, up, -pose.x ); // yaw, positive toward its right
}`;
export const MOUNT_NORMAL = 'if ( aGun > 0.5 ) objectNormal = gunPosed( objectNormal, 0.0 );';
export const MOUNT_PAINT = `diffuseColor.rgb *= 1.0 - ${DEAD_GUN.toFixed(2)} * vGunDead;`;
export const MOUNT_POSITION = `vGunDead = 0.0;
  if ( aGun > 0.5 ) {
    int i = int( aGun - 0.5 ) / 2;
    transformed = uGunPivot[ i ] + gunPosed( transformed - uGunPivot[ i ], 1.0 );
    vGunDead = uGunPose[ i ].w;
  }`;

/**
 * `g`, the `piece` (`ring`, `house` or `barrels`: see capitalguns.js sectionGun) of a main battery drawn for solid `spec`
 * of `plan` as it lies at rest (about whatever middle `spec` is about), posed as its battery lay in `pose` (see
 * mountUniforms): for a broken ship's sections, so its guns stay as they were when it broke.
 */
export function poseSolid(g, spec, plan, pose, piece) {
  const mains = mainGuns(plan), i = mains.findIndex((m) => m.name === spec.mount);
  if (i < 0 || piece === 'ring') return g;
  const { fwd, up } = mains[i], { x: yaw, y: elev, z: back } = pose[i];
  _a.set(...spec.center); // over its foot: it yaws about the line up through it
  if (piece === 'barrels') _a.addScaledVector(fwd, -spec.half[2]); // their pivot
  g.translate(-_a.x, -_a.y, -_a.z);
  if (piece === 'barrels') {
    g.translate(-fwd.x * back, -fwd.y * back, -fwd.z * back);
    g.applyQuaternion(_back.setFromAxisAngle(_side.crossVectors(fwd, up), elev));
  }
  g.applyQuaternion(_back.setFromAxisAngle(up, -yaw));
  return g.translate(_a.x, _a.y, _a.z);
}

/** The barrels' run back `t` seconds after firing: out fast, home slowly. */
export function recoil(t) {
  if (t < 0 || t >= RECOIL_OUT + RECOIL_BACK) return 0;
  return t < RECOIL_OUT ? RECOIL * (t / RECOIL_OUT) : RECOIL * (1 - (t - RECOIL_OUT) / RECOIL_BACK) ** 2;
}

/** `v` moved toward `to` by no more than `most`. */
const toward = (v, to, most) => (Math.abs(to - v) <= most ? to : v + Math.sign(to - v) * most);

/** The nearest capital of `capitals` `cap` is fighting (armed, not yet done for, of a hostile side), arriving or not, or null. */
function rival(cap, capitals) {
  let best = null, near = Infinity;
  for (const c of capitals) {
    if (c === cap || !c.hullBar || c.finishedBy || !c.alive || !hostile(cap.side, c.side)) continue;
    const d = c.flight.position.distanceToSquared(cap.flight.position);
    if (d < near) {
      best = c;
      near = d;
    }
  }
  return best;
}

/** Whether `e` may draw an idle battery of `cap`'s: an enemy, here, and no part, grounded or surrendering ship. */
const draws = (cap, e) => e.alive && !e.hidden && !e.mount && !e.grounded && !e.terms && !arriving(e) && hostile(cap.side, e.side);

/**
 * The enemy `cap`'s idle batteries lie on: the nearest of the sim's enemies and your wing (never you) within IDLE_RANGE
 * of its middle, `held` while it is near enough to it, or null.
 */
function quarry(cap, sim, held) {
  const from = cap.flight.position;
  let best = null, near = IDLE_RANGE;
  for (let k = 0; k < 2; k++) {
    for (const e of k ? sim.wing : sim.enemies) {
      if (!draws(cap, e)) continue;
      const d = e.flight.position.distanceTo(from);
      if (d < near) [best, near] = [e, d];
    }
  }
  if (held && held !== best && draws(cap, held)) {
    const d = held.flight.position.distanceTo(from);
    if (d < IDLE_RANGE && (!best || near > d * IDLE_SWAP)) return held;
  }
  return best;
}

/** The barrels' run back now, `gun` fired `since` seconds ago and `dead` (0 to 1) of the way to slack. */
const run = (gun) => Math.max(recoil(gun.since), SLACK * gun.dead);

/**
 * The batteries of `cap`, posed into `uniforms` (see mountUniforms): `step(sim, dt)` each frame; `fire(i)` runs battery
 * `i`'s barrels back; `muzzle(i, pos)` where its muzzles are, in the ship's frame. `guns` holds each one's `yaw`, `elev`
 * and `back`. With no rival capital they swing, IDLE_TRAVERSE, to the nearest enemy (never you), else lie fore and aft.
 */
export function createBatteries(cap, uniforms) {
  const mains = mainGuns(cap.plan);
  const guns = mains.map(() => ({ yaw: 0, elev: 0, back: 0, since: Infinity, dead: 0 }));
  let posed = false; // whether it has been laid at all, for one jumping into a fight
  let idle = null; // the enemy they lie on with no rival
  return {
    guns,
    step(sim, dt) {
      if (!guns.length || cap.breakup) return; // breaking up: they stay as they lie, as its pieces are drawn with them
      const fallen = cap.hullBar ? cap.hullBar.hp <= 0 : false; // beaten: its guns stay as they lie
      const foe = fallen ? null : cap.hullBar ? rival(cap, sim.capitals) : null;
      idle = fallen || foe || cap.crippled || cap.core || cap.breakup || cap.peace ? null : quarry(cap, sim, idle);
      if (foe) { // the rival's middle and the way it lies, in this ship's frame
        toLocal(cap, foe.flight.position, _mark);
        _axis.set(0, 0, -1).applyQuaternion(foe.flight.quaternion).applyQuaternion(_back.copy(cap.flight.quaternion).invert());
      } else if (idle) toLocal(cap, idle.flight.position, _mark);
      const loading = cap.guns ? cap.guns.reload < LAY_AHEAD : false;
      for (let i = 0; i < guns.length; i++) {
        const g = guns[i], dead = cap.fallen?.has(mains[i].section) === true;
        g.since += dt;
        g.dead = toward(g.dead, dead ? 1 : 0, dt / DIES_IN);
        g.back = run(g);
        let yaw = 0, elev = cap.peace ? DROOP : 0; // its guns lowered (sim/standoff.js)
        if (fallen || dead) {
          yaw = g.yaw;
          elev = dead ? DROOP : g.elev;
        } else if (foe || idle) {
          const lay = layOn(mains[i], _mark, foe ? _axis : null);
          if (lay.follows) {
            yaw = lay.yaw;
            elev = idle || (lay.clear && (loading || g.since < LAID_FOR)) ? lay.elev : lay.hold;
          }
          if (foe && !posed && cap.arrival > 0) g.yaw = yaw - Math.sign(yaw) * Math.min(Math.abs(yaw), LEAD);
        }
        g.yaw = toward(g.yaw, yaw, (foe ? TRAVERSE : IDLE_TRAVERSE) * dt);
        g.elev = toward(g.elev, elev, RAISE * dt);
        uniforms.uGunPose.value[i].set(g.yaw, g.elev, g.back, g.dead);
      }
      posed ||= foe !== null;
    },
    fire(i) {
      guns[i].since = RECOIL_OUT * Math.min(1, guns[i].back / RECOIL); // run back from where they are
    },
    muzzle(i, pos) {
      const m = mains[i], g = guns[i];
      barrelWay(m, g.yaw, g.elev, _way);
      return pos.copy(m.pivot).addScaledVector(_way, m.length - g.back);
    },
  };
}
