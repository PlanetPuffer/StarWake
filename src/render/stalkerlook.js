// A stalker of the attack on your base as it is drawn beside its hull (gen/shipkit/stalkers.js): its legs, that walk under it as it goes, each
// foot that is down staying on its spot of the ground, and its jets' fire and the dust they blow. sim/stalkers.js says how it stands, leaps and
// what is shot off it.
import * as THREE from 'three';
import { dips, sunk } from '../gen/shipkit/legs.js';
import { ATTACKERS } from '../gen/shipkit/vehicles.js';

const PACED = 3;             // units a second at which it lifts its feet as high as they go
const TURNS_AS = 14;         // turning by a radian, its legs go as over so many units: how far out its feet are
const EASE = 0.12, SETTLES = 0.2; // s: how it takes up another way of going; how its feet come round under it in the air
const BURN = [6, 10], WIDE = [0.85, 1.25], LIGHT = [0.9, 0.35]; // each jet's two cones of fire: units long at full, as wide as its mouth times this, and how bright
const FIRES = { compact: [0xd8f2ff, 0x3a9cf0], hegemony: [0xffe6b8, 0xff8420] };
const BLOWS = { every: 0.09, over: 30, wide: 8 }; // s between the puffs its jets blow off the ground, from no higher than this over it, and how far round it (units)

const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
/** The legs of one stalker of `rig`: `feet`, where each of them is about its middle, right and aft, in the units it is drawn in, as legs.js footAt takes them. */
export const createGait = (rig) => ({ feet: rig.legs.flatMap(({ foot: [x, , z] }) => [x, z]), spots: rig.legs.map(() => ({ down: false, x: 0, z: 0 })), walk: 0, stride: 0, x: NaN, z: NaN, yaw: 0, ahead: 0, aside: 0, round: 0 });
/**
 * The legs of `gait` over `dt`, its body now at (x, z) with its heading `yaw`, or in the `air`: a foot that is down stays where it is on the ground, whichever way its
 * body goes over it or turns; one that is up goes to where it is next to come down.
 */
export function stepGait(gait, rig, x, z, yaw, air, dt) {
  const { spots, feet } = gait, cos = Math.cos(yaw), sin = Math.sin(yaw), { size, step, down } = rig, half = (step * down) / 2;
  if (Number.isNaN(gait.x)) Object.assign(gait, { x, z, yaw });
  const dx = x - gait.x, dz = z - gait.z, turn = wrap(yaw - gait.yaw), gone = Math.sqrt(dx * dx + dz * dz), on = air ? 0 : Math.max(gone, Math.abs(turn) * TURNS_AS);
  gait.x = x; gait.z = z; gait.yaw = yaw;
  gait.walk += on;
  gait.stride += (Math.min(1, on / Math.max(dt, 1e-6) / PACED) - gait.stride) * (1 - Math.exp(-dt / EASE));
  if (on > 1e-6) { // how it goes for each unit its legs do: on along its nose, to its right, and round
    const k = 1 - Math.exp(-dt / EASE);
    gait.ahead += (-(dx * sin + dz * cos) / on - gait.ahead) * k;
    gait.aside += ((dx * cos - dz * sin) / on - gait.aside) * k;
    gait.round += ((turn / on) * size - gait.round) * k;
  }
  for (let n = 0; n < spots.length; n++) {
    const s = spots[n], [fx, , fz] = rig.legs[n].foot, i = 2 * n, p = (((gait.walk / size / step + rig.beat[n]) % 1) + 1) % 1;
    if (air) { // drawn in: they come round to where it stands
      const k = 1 - Math.exp(-dt / SETTLES);
      s.down = false;
      feet[i] += (fx - feet[i]) * k; feet[i + 1] += (fz - feet[i + 1]) * k;
      s.x = x + (feet[i] * cos + feet[i + 1] * sin) * size; s.z = z + (feet[i + 1] * cos - feet[i] * sin) * size;
      continue;
    }
    // Where its spot is from its body as it is now; and where it next comes down: as far ahead as its body goes over it by half its time down.
    const wx = (s.x - x) / size, wz = (s.z - z) / size, hx = wx * cos - wz * sin, hz = wx * sin + wz * cos;
    const a = half * gait.round, c = Math.cos(a), d = Math.sin(a), nx = fx * c + fz * d + half * gait.aside, nz = fz * c - fx * d - half * gait.ahead;
    if (p < down) {
      if (!s.down) { // it comes down here
        s.down = true;
        if (s.x === 0 && s.z === 0) { feet[i] = fx; feet[i + 1] = fz; }
        s.x = x + (feet[i] * cos + feet[i + 1] * sin) * size; s.z = z + (feet[i + 1] * cos - feet[i] * sin) * size;
      } else { feet[i] = hx; feet[i + 1] = hz; }
      continue;
    }
    if (!s.down && s.x === 0 && s.z === 0) { s.x = x + (fx * cos + fz * sin) * size; s.z = z + (fz * cos - fx * sin) * size; continue; }
    s.down = false;
    const q = (p - down) / (1 - down), k = q * q * (3 - 2 * q);
    feet[i] = hx + (nx - hx) * k; feet[i + 1] = hz + (nz - hz) * k;
  }
}

const cone = new THREE.ConeGeometry(1, 1, 12, 1, true).translate(0, -0.5, 0).rotateX(Math.PI), UP = new THREE.Vector3(0, 1, 0), _p = new THREE.Vector3();
/** The stalkers' own look in one view: `effects` the view's, `group` what it draws in. */
export function createStalkerLook(group, effects) {
  const lit = Object.fromEntries(Object.entries(FIRES).map(([side, colours]) => [side, colours.map((color, i) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity: LIGHT[i], blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))]));
  const swatch = new THREE.Mesh(cone, lit.compact[0]); // shown to the view's compile from the start (hidden), so that the first leap compiles nothing
  swatch.visible = false;
  group.add(swatch);

  /** The fire of `entry`'s jets, hung on its mesh. */
  function light({ ship, mesh }) {
    const { jets, foot, side } = ATTACKERS[ship.plan.design], turned = new THREE.Quaternion().setFromUnitVectors(UP, _p.fromArray(jets.way));
    return jets.at.flatMap(([x, y, z]) => WIDE.map((wide, i) => {
      const fire = new THREE.Mesh(cone, lit[side][i]);
      fire.position.set(x, y - foot, z);
      fire.quaternion.copy(turned);
      fire.renderOrder = 5;
      fire.visible = false;
      Object.assign(fire.userData, { wide: jets.r * wide, long: BURN[i] });
      mesh.add(fire);
      return fire;
    }));
  }
  return {
    /** The moving parts of stalker `ship`'s hull that have been shot off it, by name. */
    gone: ({ ai }) => [...ai.walker.off].map((n) => `leg-${n + 1}`),
    /** `entry`'s stalker this frame, `dt` on at `time`, over `ground(x, z)`. */
    update(entry, dt, time, ground) {
      const { ship, mesh, own } = entry, { rig } = ATTACKERS[ship.plan.design], w = ship.ai.walker, { state } = mesh.userData, p = mesh.position;
      const gait = (own.gait ??= createGait(rig)), nose = _p.set(0, 0, -1).applyQuaternion(mesh.quaternion);
      stepGait(gait, rig, p.x, p.z, Math.atan2(-nose.x, -nose.z), w.air, dt);
      state.walk = gait.walk; state.stride = gait.stride; state.feet = gait.feet;
      const dip = w.air ? 0 : dips(rig, state) * (1 - w.tuck);
      state.low = w.low + dip; state.tuck = w.tuck; state.jet = w.jet;
      p.y -= dip;
      own.fires ??= light(entry);
      own.fires.forEach((fire, i) => {
        const { wide, long } = fire.userData;
        fire.visible = w.burn > 0.03;
        if (fire.visible) fire.scale.set(wide, w.burn * long * (0.9 + 0.1 * Math.sin(time * 70 + i)), wide);
      });
      if (!ground || w.burn < 0.2 || (own.blown = (own.blown ?? 0) - dt) > 0) return;
      const low = ground(p.x, p.z), over = p.y - ship.plan.foot + sunk(rig, state) - low;
      if (over > BLOWS.over) return;
      own.blown = BLOWS.every;
      effects.downwash(_p.set(p.x, low + 1, p.z), BLOWS.wide, w.burn * (1 - over / BLOWS.over));
    },
    dispose() {
      group.remove(swatch);
      for (const all of Object.values(lit)) for (const material of all) material.dispose();
    },
  };
}
