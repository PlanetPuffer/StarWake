// The stalkers (src/gen/shipkit/stalkers.js) at Cairn: each navy's walks to the wall, leaps it on its jets and lands inside, flown by the
// numbers the fight is to fly it by (stalkerleap.js), and as you see it from your seat. For a change to their models, their walk or their leap.
import * as THREE from 'three';
import { topAt } from '../../../src/gen/baseplan.js';
import { VEHICLE_PAINTS } from '../../../src/gen/palettes.js';
import { planVehicle } from '../../../src/gen/shipplan.js';
import { createRng } from '../../../src/core/rng.js';
import { dips } from '../../../src/gen/shipkit/legs.js';
import { LEAP, WHEN, leapAt, leaping } from '../../../src/gen/shipkit/stalkerleap.js';
import { ATTACKERS } from '../../../src/gen/shipkit/vehicles.js';
import { attackBase, park, sim, sw, v } from '../kit.js';

/** Where they cross: the middle of the wall's fourth section, `OUT` pointing away from the base. */
const LINE = [266, -100], OUT = [0.8874, -0.4611], YAW = Math.atan2(OUT[0], OUT[1]), SPEED = 8.5, STOPS = 0.7;
const spot = (u, side = 0) => [LINE[0] + OUT[0] * u + Math.cos(YAW) * side, LINE[1] + OUT[1] * u - Math.sin(YAW) * side];
const place = (u, side, up) => { const [x, z] = spot(u, side); return v(x, topAt(x, z) + up, z); };
const out = leaping(), clamp = (x) => Math.max(0, Math.min(1, x));

/** A stalker of `side` that stops before the wall `walks` seconds in, `aside` units along it. */
function walker(side, walks, aside = 0) {
  const { rig, foot, jets } = ATTACKERS[`${side} stalker`], [x, z] = spot(LEAP.from + 40, aside);
  const ship = sim.spawnGround('vehicle', x, z, 5, { objective: false, side, yaw: YAW, body: planVehicle(createRng(5), side, 'stalker'), paint: { ...VEHICLE_PAINTS[side] } });
  Object.assign(ship.ai, { out: 0, charge: 0, shots: 0 });
  const flames = jets.at.map(() => [0.85, 1.25].map((r, i) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(jets.r * r, 1, 12, 1, true).translate(0, -0.5, 0).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: side === 'compact' ? [0xd8f2ff, 0x3a9cf0][i] : [0xffe6b8, 0xff8420][i], transparent: true, opacity: [0.9, 0.35][i], blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    cone.renderOrder = 5;
    return cone;
  }));
  const way = new THREE.Vector3(...jets.way), turned = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
  let mesh = null, dusted = 0;
  const rise = topAt(...spot(LEAP.to, aside)) - topAt(...spot(LEAP.from, aside));
  return {
    ship,
    /** As it stands `t` seconds in. */
    at(t) {
      const left = walks - t, togo = left > STOPS ? SPEED * (left - STOPS / 2) : left > 0 ? (SPEED * left * left) / (2 * STOPS) : 0, walk = SPEED * walks - togo, stride = clamp(left / STOPS * 2);
      leapAt(rig, t - walks, out, rise);
      const u = out.along + togo, [px, pz] = spot(u, aside), base = left > 0 ? topAt(px, pz) : topAt(...spot(LEAP.from, aside)), low = out.low + dips(rig, { walk, stride });
      ship.flight.position.set(px, base + out.up - dips(rig, { walk, stride }) + foot, pz);
      ship.flight.quaternion.setFromEuler(new THREE.Euler(out.lean, YAW, 0, 'YXZ'));
      ship.flight.velocity.set(0, 0, 0);
      ship.dmg.hull = ship.dmg.hullMax;
      if (!mesh) sw.gfx.scene.traverse((o) => { if (o.userData?.state?.tuck !== undefined && o.position.distanceTo(ship.flight.position) < 12) mesh = o; });
      if (!mesh) return;
      mesh.userData.setWalk = () => {}; // (its walk is told here, where its leap is not a part of it)
      Object.assign(mesh.userData.state, { walk, stride, low, tuck: out.tuck, jet: out.jet });
      flames.forEach((cones, n) => cones.forEach((cone, i) => {
        if (cone.parent !== mesh) mesh.add(cone);
        const long = out.burn * [6, 10][i] * (0.9 + 0.1 * Math.sin(t * 70 + n * 2 + i));
        cone.visible = out.burn > 0.03;
        cone.position.set(jets.at[n][0], jets.at[n][1] - foot, jets.at[n][2]);
        cone.quaternion.copy(turned);
        cone.scale.set(1, Math.max(0.01, long), 1);
      }));
      // Dust: as it goes, and as it comes down.
      for (const [n, when, big] of [[1, WHEN.go, 5], [2, WHEN.land, 8]]) if (dusted < n && t - walks >= when) { dusted = n; const p = ship.flight.position; for (let i = 0; i < 7; i++) sw.view.effects.debris(v(p.x + Math.cos(i) * 7, topAt(p.x, p.z) + 1, p.z + Math.sin(i) * 7), big); }
    },
  };
}
let one = null, two = null;
/** The base, no one else there, and one or two walkers (each as `walker` takes it). */
function quiet(first, second = null) {
  attackBase();
  sw.advance(0.1);
  for (const e of sim.enemies) if (e.role !== 'vehicle') e.alive = false;
  one = walker(...first);
  two = second && walker(...second);
  for (let i = 0; i < 40; i++) { one.at(0); two?.at(0); park(); sw.advance(0.05); } // till they are built
}
/** A scene of one of them, `walks` seconds of walking first. */
const over = (side, words, walks, eye, at, more = {}) => {
  const seconds = walks + WHEN.up + 0.7;
  return { words, seconds, rigid: true, set: () => quiet([side, walks]), fly: (u) => { one.at(u * seconds); park(); }, eye: (u) => eye(u * seconds, walks), at: (u) => at(u * seconds, walks), ...more };
};
const ease = (x) => { const k = clamp(x); return k * k * (3 - 2 * k); };
/** Beside it as it walks, `far` off, then up and over the wall after it. */
const beside = (t, far) => { const k = ease((t - 3.8) / 2.4); return place(44 - 4 * clamp(t / 3.8) - 36 * k, far + (50 - far) * k, 9 + 23 * ease((t - 1.3) / 2.2)); };
const body = () => one.ship.flight.position.clone();

export const SCENES = {
  hegemony: over('hegemony', 'The Hegemony stalker walks to your wall and leaps it', 3.4,
    (t) => beside(t, 21), () => body().add(v(0, 1, 0)), { fov: 42 }),
  compact: over('compact', "The Compact's, on four blades", 3.4,
    (t) => beside(t, 23), () => body().add(v(0, 1, 0)), { fov: 42 }),
  seat: {
    words: 'Both, from your seat, 300 off, seen twice as near', seconds: 7.8, rigid: true, fov: 29,
    set: () => quiet(['hegemony', 2, -24], ['compact', 2.6, 24]),
    fly: (u) => { one.at(u * 7.8); two.at(u * 7.8); park(); },
    eye: (u) => { const p = place(0, 0, 8).add(v(OUT[0], 0, OUT[1]).applyAxisAngle(v(0, 1, 0), 0.75 - 0.2 * u).multiplyScalar(275)); return p.setY(p.y + 120); }, at: () => place(0, 0, 10),
  },
  wreck: {
    words: 'Shot down, it lies burning where it was hit', seconds: 4, rigid: true, fov: 42,
    set: () => quiet(['compact', -5], ['hegemony', -5, -26]),
    fly: (u) => {
      for (const [w, when] of [[one, 0.16], [two, 0.3]]) {
        if (!w.ship.alive) continue;
        if (u < when) { w.at(u * 4); continue; }
        w.ship.dmg.hull = 1;
        sim.projectiles.spawn({ pos: w.ship.flight.position.clone().add(v(0, 14, 0)), vel: v(0, -900, 0), damage: 50, life: 1, radius: 1, owner: 'player' });
      }
      park();
    },
    eye: () => place(3, 44, 30), at: () => place(-27, -10, 4),
  },
};
