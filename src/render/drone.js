// The wingman drone: a small dark craft of the ship kit (gen/droneplan.js) in a soft halo, drawn where the sim's drone
// is (interpolated between steps) while its module runs. The sim's drone has no heading: the view gives it one, along
// its motion and onto your target while it can fire on it, and its engine burns with its own speed.
import * as THREE from 'three';
import { glowTexture } from './textures.js';
import { buildShipMesh } from './ships.js';
import { DRONE_GLOW, DRONE_PALETTE, planDrone } from '../gen/droneplan.js';
import { FLIGHT_DEFAULTS, upOf } from '../sim/flight.js';

const HALO = 2;      // the halo's size, as a multiple of the craft's radius (the octahedron's was 7 times its own)
const TURN_RATE = 6; // the craft turns onto its heading at this rate (1/s)
const STILL = 1;     // slower than this (units/s), it has no motion to face

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** The drone's engine at `speed`: its throttle to a ship's top speed, and its boost from there to a boost's. */
export function droneThrust(speed) {
  const { maxSpeed, boostSpeed } = FLIGHT_DEFAULTS;
  return { throttle: clamp01(speed / maxSpeed), boost: clamp01((speed - maxSpeed) / (boostSpeed - maxSpeed)) };
}

/**
 * Which way the drone (`sim.drone`) faces, into `out`: onto `player`'s target while it can fire on it (as stepDrone
 * decides: a live target within its module's range, you uncloaked), else along its motion. Null when it is still
 * with nothing to aim at: it holds the heading it has.
 */
export function droneHeading(drone, player, out) {
  const t = player.target;
  const range = player.modules.find((m) => m.id === 'drone')?.stats.range ?? 0;
  const far = t?.alive === true ? drone.pos.distanceTo(t.flight.position) : Infinity;
  if (!player.cloaked && far > 0 && far <= range) return out.copy(t.flight.position).sub(drone.pos).normalize();
  if (drone.vel.lengthSq() < STILL * STILL) return null;
  return out.copy(drone.vel).normalize();
}

const _dir = new THREE.Vector3();
const _up = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const ORIGIN = new THREE.Vector3();

export function createDroneView(scene) {
  const plan = planDrone();
  const craft = buildShipMesh(plan, DRONE_PALETTE);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTexture(), color: new THREE.Color(DRONE_GLOW).multiplyScalar(0.5),
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, // fog tints additive glows into haze
  }));
  halo.scale.setScalar(plan.radius * HALO);
  craft.add(halo);
  craft.visible = false;
  scene.add(craft);
  let flying = false; // whether it flew last frame: a launch faces at once, then it turns

  return {
    /** `drone` is `sim.drone` and `player` `sim.player`; `alpha` the interpolation between the drone's last two steps. */
    update(drone, player, alpha, time, dt) {
      craft.visible = drone.active;
      if (!drone.active) {
        flying = false;
        return;
      }
      craft.position.lerpVectors(drone.prev, drone.pos, alpha);
      if (droneHeading(drone, player, _dir)) {
        _q.setFromRotationMatrix(_m.lookAt(ORIGIN, _dir, upOf(player.flight.quaternion, _up))); // -Z along the heading, banked with you
        if (flying) craft.quaternion.slerp(_q, 1 - Math.exp(-TURN_RATE * dt));
        else craft.quaternion.copy(_q);
      } else if (!flying) craft.quaternion.copy(player.flight.quaternion);
      flying = true;
      const { throttle, boost } = droneThrust(drone.vel.length());
      craft.userData.setEngines(throttle, boost);
      halo.material.opacity = 0.75 + 0.25 * Math.sin(time * 9);
    },
    dispose() {
      scene.remove(craft);
      craft.userData.dispose();
      halo.material.dispose();
    },
  };
}
