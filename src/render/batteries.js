// A capital's main batteries (see docs/superpowers/specs/2026-12-23-main-batteries-design.md): the mounts that swing to
// the rival capital, lay, fire and recoil, and droop in a fallen section. View only: the sim's broadsides are as they
// were, and capitalfight.js draws their shells from these barrels. They are part of the hull's one mesh, so they cost
// no draw: each of their vertices carries which gun and which piece it is (`aGun`), and the hull's shader poses it from
// three uniform arrays (the small mounts' guns of pointguns.js are posed the same way, in the slots after them). At rest a pose is all zero, and the hull is drawn exactly as built.
import * as THREE from 'three';
import { hostile } from '../sim/sides.js';
import { arriving } from '../sim/hyperspace.js';
import { hullOf, shipHit, toLocal } from '../sim/boss.js';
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
export const ELEVATE = 5 * DEG;    // …and lays its barrels this fast
export const READY = 2 * DEG;      // trained on a rival, between broadsides
export const LOFT = 9 * DEG;       // laid to fire: this over the line to the rival…
export const MOST_UP = 14 * DEG;   // …and no higher than this
export const DROOP = -4 * DEG;     // in a fallen section, its barrels sagged to the deck…
export const SLACK = 8;            // …slid back, never run home…
export const DEAD_GUN = 0.55;      // …and its paint darker than the dead hull's by this share…
const DIES_IN = 1.5;               // …all of which comes and goes over this long (s)
/** It fires only once within this of its mark: a shell bends the rest of the way. */
export const TRAINED = 30 * DEG;
/** A ship jumping into a fight has its batteries turning already: this far short of the rival, to swing on as it lands. */
export const LEAD = 25 * DEG;
export const LAY_AHEAD = 1.8;      // it lays its barrels this long before its guns are loaded (s)…
export const LAID_FOR = 0.7;       // …and holds them up this long after firing
export const RECOIL = 7;           // how far its barrels run back (units)…
export const RECOIL_OUT = 0.07;    // …in this long…
export const RECOIL_BACK = 1.4;    // …and home again in this long
/** A mark past a battery's arc by no more than this is followed to the arc's end… */
const HOLD_PAST = 20 * DEG;
const FIRE_PAST = 8 * DEG;         // …and by no more than this, fired at from there
/** Each lays on the point of the rival's length, this far either way from its middle, nearest abeam of it. */
const MARK_HALF = 300;
const MASKED = 30 * DEG;           // see trains

const STEP = 2.5 * DEG;            // the arcs are read off the hull in steps of this
const STEPS = Math.round((2 * Math.PI) / STEP);
const BARREL = 3.5;                // a barrel's clearance round its line
const HOUSING = 20;                // out to here its barrels are over its own housing
const LANE = 500;                  // its line of fire is clear of its own ship this far

const Y = new THREE.Vector3(0, 1, 0);
const _v = new THREE.Vector3();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _at = new THREE.Vector3();
const _mark = new THREE.Vector3();
const _side = new THREE.Vector3();
const _axis = new THREE.Vector3();
const _back = new THREE.Quaternion();

/** The barrels lie this far either side of a battery's middle line. */
const SPREAD = [0, -7, 7];

/** The barrel's way at `yaw` (positive toward its right) and `elev` (up off its deck), in the ship's frame, into `out`. */
export function barrelWay(gun, yaw, elev, out) {
  return out.copy(gun.fwd).multiplyScalar(Math.cos(yaw) * Math.cos(elev))
    .addScaledVector(gun.right, Math.sin(yaw) * Math.cos(elev))
    .addScaledVector(gun.up, Math.sin(elev));
}

const plans = new WeakMap();

/**
 * The main batteries of `plan`, read off its solids once: each its `name`, `pivot` (where its barrels turn), `up`, `fwd`
 * (its rest aim), `right`, barrel `length`, the arc its barrels can swing through from rest without fouling the ship
 * (`min` to `max`, yaw) and `clear`, at each STEP of yaw whether its line of fire misses its own ship.
 */
export function mainGuns(plan) {
  if (plans.has(plan)) return plans.get(plan);
  const frame = { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() }; // the ship's own
  const guns = plan.mounts.filter((m) => m.kind === 'main').map((m) => {
    const barrels = plan.solids.find((s) => s.part === 'barrels' && s.mount === m.name);
    const up = new THREE.Vector3(...m.up), fwd = new THREE.Vector3(...m.aim);
    const gun = {
      name: m.name, up, fwd, right: new THREE.Vector3().crossVectors(fwd, up),
      pivot: new THREE.Vector3(...barrels.center).addScaledVector(fwd, -barrels.half[2]), length: 2 * barrels.half[2],
      min: -Math.PI, max: Math.PI, clear: new Array(STEPS),
    };
    // Its own housing is no obstacle: the barrels turn in it. Nor are any barrels, which turn too.
    const others = { flight: frame, hull: hullOf({ solids: plan.solids.filter((s) => s.part !== 'barrels' && !(s.part === 'turret' && s.mount === m.name)) }) };
    // Whether any of its barrels' lines, `from` to `to` along them, comes within `pad` of the ship.
    const meets = (yaw, elev, from, to, pad) => SPREAD.some((aside) => {
      barrelWay(gun, yaw, elev, _v);
      barrelWay(gun, yaw + Math.PI / 2, 0, _side);
      _a.copy(gun.pivot).addScaledVector(_side, aside).addScaledVector(_v, from);
      _b.copy(gun.pivot).addScaledVector(_side, aside).addScaledVector(_v, to);
      return shipHit(others, _a, _b, pad, 1) !== null;
    });
    for (let i = 0; i < STEPS; i++) gun.clear[i] = !meets(-Math.PI + i * STEP, LOFT, gun.length, LANE, 0);
    for (const way of [1, -1]) {
      let to = 0;
      while (Math.abs(to) < Math.PI - 1e-6 && !meets(to + way * STEP, READY, HOUSING, gun.length + BARREL, BARREL)) to += way * STEP;
      gun[way > 0 ? 'max' : 'min'] = to;
    }
    return gun;
  });
  plans.set(plan, guns);
  return guns;
}

/** Whether `gun` can fire at yaw `yaw`: inside its arc, its line clear of its own ship. */
export const bears = (gun, yaw) => yaw >= gun.min && yaw <= gun.max && gun.clear[Math.round((yaw + Math.PI) / STEP) % STEPS];

/**
 * Whether `gun` trains on a mark at `yaw`: a clear line there, or one within MASKED of it, so a spoke or a mast
 * across its way holds it on the rival, silent, and does not send it home; a side its own ship hides leaves it at rest.
 */
const trains = (gun, yaw) => bears(gun, yaw) || bears(gun, yaw - MASKED) || bears(gun, yaw + MASKED);

/** The uniforms one ship's hull poses its guns with, from its plan: its main batteries', then its small mounts'. */
export function mountUniforms(plan) {
  const guns = plan.mounts ? [...mainGuns(plan), ...pointMounts(plan)] : [];
  const each = (from) => ({ value: Array.from({ length: MAX_SLOTS }, (_, i) => (guns[i] ? from(guns[i]).clone() : new THREE.Vector3())) });
  return { uGunPivot: each((g) => g.pivot), uGunUp: each((g) => g.up), uGunPose: { value: Array.from({ length: MAX_SLOTS }, () => new THREE.Vector4(0, 0, 0, 0)) } }; // pose: yaw, elevation, run back, dead
}

/** What a vertex's `aGun` says it is: battery `i`'s gunhouse or its barrels (0: the hull). */
export const houseCode = (i) => 2 * i + 1;
export const barrelCode = (i) => 2 * i + 2;

/** GLSL for the hull's vertex shader: `aGun` posed by its battery's yaw, elevation and recoil (`uGunPose`). */
export const MOUNT_HEAD = `
attribute float aGun;
uniform vec3 uGunPivot[ ${MAX_SLOTS} ];
uniform vec3 uGunUp[ ${MAX_SLOTS} ];
uniform vec4 uGunPose[ ${MAX_SLOTS} ];
varying float vGunDead;
vec3 gunTurn( vec3 v, vec3 axis, float a ) { return v * cos( a ) + cross( axis, v ) * sin( a ) + axis * dot( axis, v ) * ( 1.0 - cos( a ) ); }
vec3 gunPosed( vec3 v, float back ) {
  int i = int( aGun - 0.5 ) / 2;
  vec3 up = uGunUp[ i ], fwd = vec3( 0.0, 0.0, -1.0 ), pose = uGunPose[ i ].xyz;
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
 * `g`, drawn for solid `spec` of `plan` as it lies at rest (about whatever middle `spec` is about), posed as its battery
 * lay in `pose` (see mountUniforms): for a broken ship's sections, so its guns stay as they were when it broke. Only a
 * battery's barrels turn; anything else is returned as it is.
 */
export function poseSolid(g, spec, plan, pose) {
  if (spec.part !== 'barrels') return g;
  const mains = mainGuns(plan), i = mains.findIndex((m) => m.name === spec.mount);
  if (i < 0) return g;
  const { fwd, up } = mains[i], { x: yaw, y: elev, z: back } = pose[i];
  _a.set(...spec.center).addScaledVector(fwd, -spec.half[2]); // its pivot
  g.translate(-_a.x, -_a.y, -_a.z).translate(-fwd.x * back, -fwd.y * back, -fwd.z * back);
  g.applyQuaternion(_back.setFromAxisAngle(_side.crossVectors(fwd, up), elev));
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
 * The batteries of `cap`, posed into `uniforms` (see mountUniforms): `step(sim, dt)` each frame; `bearing()`, the ones
 * that can fire at the rival now, bow to stern; `fire(i)` runs battery `i`'s barrels back; `muzzle(i, pos, way)` where
 * its muzzles are and which way they point, in the ship's frame. `guns` holds each one's `yaw`, `elev` and `back`.
 * With no rival capital they swing, IDLE_TRAVERSE, to the nearest enemy (never you), else lie fore and aft.
 */
export function createBatteries(cap, uniforms) {
  const mains = mainGuns(cap.plan);
  const guns = mains.map(() => ({ yaw: 0, elev: 0, back: 0, since: Infinity, dead: 0, bears: false }));
  const section = mains.map((g) => {
    const [fore, mid, aft] = (cap.plan.sections ?? []).map((s) => s.z);
    return g.pivot.z < (fore + mid) / 2 ? 0 : g.pivot.z > (mid + aft) / 2 ? 2 : 1;
  });
  const order = mains.map((_, i) => i).sort((a, b) => mains[a].pivot.z - mains[b].pivot.z);
  const out = [];
  let posed = false; // whether it has been laid at all, for one jumping into a fight
  const down = (i) => cap.fallen?.has(section[i]) === true;
  let idle = null; // the enemy they lie on with no rival
  return {
    guns,
    /** Whether battery `i`'s section still stands. */
    stands: (i) => !down(i),
    step(sim, dt) {
      if (!guns.length) return;
      const fallen = cap.hullBar ? cap.hullBar.hp <= 0 : false; // beaten: its guns stay as they lie
      const foe = fallen ? null : cap.hullBar ? rival(cap, sim.capitals) : null;
      idle = fallen || foe || cap.crippled || cap.core || cap.breakup ? null : quarry(cap, sim, idle);
      if (idle) toLocal(cap, idle.flight.position, _mark);
      if (foe) { // the rival's middle and the way it lies, in this ship's frame
        toLocal(cap, foe.flight.position, _at);
        _axis.set(0, 0, -1).applyQuaternion(foe.flight.quaternion).applyQuaternion(_back.copy(cap.flight.quaternion).invert());
      }
      const loading = cap.guns ? cap.guns.reload < LAY_AHEAD : false;
      for (let i = 0; i < guns.length; i++) {
        const g = guns[i], m = mains[i];
        const dead = down(i);
        g.since += dt;
        g.dead = toward(g.dead, dead ? 1 : 0, dt / DIES_IN);
        g.back = run(g);
        let yaw = 0, elev = 0, clear = false;
        if (fallen || dead) {
          yaw = g.yaw;
          elev = dead ? DROOP : g.elev;
        } else if (foe) {
          const along = Math.min(MARK_HALF, Math.max(-MARK_HALF, _v.copy(m.pivot).sub(_at).dot(_axis)));
          _v.copy(_at).addScaledVector(_axis, along).sub(m.pivot);
          const aim = Math.atan2(_v.dot(m.right), _v.dot(m.fwd));
          const held = Math.min(m.max, Math.max(m.min, aim));
          clear = Math.abs(aim - held) <= FIRE_PAST && bears(m, held);
          if (Math.abs(aim - held) <= HOLD_PAST && trains(m, held)) {
            yaw = held;
            elev = clear && (loading || g.since < LAID_FOR)
              ? Math.min(MOST_UP, Math.max(READY, Math.asin(_v.normalize().dot(m.up)) + LOFT))
              : READY;
          }
          if (!posed && cap.arrival > 0) g.yaw = yaw - Math.sign(yaw) * Math.min(Math.abs(yaw), LEAD);
        } else if (idle) {
          _v.copy(_mark).sub(m.pivot);
          const aim = Math.atan2(_v.dot(m.right), _v.dot(m.fwd));
          const held = Math.min(m.max, Math.max(m.min, aim));
          if (Math.abs(aim - held) <= HOLD_PAST && trains(m, held)) {
            yaw = held;
            elev = Math.min(MOST_UP, Math.max(READY, Math.asin(_v.normalize().dot(m.up))));
          }
        }
        g.yaw = toward(g.yaw, yaw, (foe ? TRAVERSE : IDLE_TRAVERSE) * dt);
        g.elev = toward(g.elev, elev, ELEVATE * dt);
        g.bears = clear && Math.abs(g.yaw - yaw) <= TRAINED && bears(m, g.yaw);
        uniforms.uGunPose.value[i].set(g.yaw, g.elev, g.back, g.dead);
      }
      posed ||= foe !== null;
    },
    bearing() {
      out.length = 0;
      for (const i of order) if (guns[i].bears && !down(i)) out.push(i);
      return out;
    },
    fire(i) {
      guns[i].since = RECOIL_OUT * Math.min(1, guns[i].back / RECOIL); // run back from where they are
    },
    muzzle(i, pos, way) {
      const m = mains[i], g = guns[i];
      barrelWay(m, g.yaw, g.elev, way);
      return pos.copy(m.pivot).addScaledVector(way, m.length - g.back);
    },
  };
}
