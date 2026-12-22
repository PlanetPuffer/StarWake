// The wingman drone: a small dark craft of the ship kit (gen/droneplan.js) in a soft halo, drawn where the sim's drone
// is (interpolated between steps) while its module runs. The sim's drone has no heading: the view gives it one, along
// its motion and onto the ship the sim says it can fire on, and its engine burns with its own speed and its change (see flames.js).
import * as THREE from 'three';
import { glowTexture } from './textures.js';
import { buildShipMesh } from './ships.js';
import { easeFlame, flameLength } from './flames.js';
import { DRONE_GLOW, DRONE_PALETTE, planDrone } from '../gen/droneplan.js';
import { FLIGHT_DEFAULTS, forwardOf, upOf } from '../sim/flight.js';

const HALO = 2;      // the halo's size, as a multiple of the craft's radius (the octahedron's was 7 times its own)
const TURN_RATE = 6; // the craft turns onto its heading at this rate (1/s)
const STILL = 1;     // slower than this (units/s), it has no motion to face

/**
 * Which way the drone (`sim.drone`) faces, into `out`: onto the ship it can fire on (its `target`, which stepDrone
 * names), else along its motion. Null when it is still with nothing to aim at: it holds the heading it has.
 */
export function droneHeading(drone, out) {
  const t = drone.target;
  if (t && out.copy(t.flight.position).sub(drone.pos).lengthSq() > 0) return out.normalize();
  if (drone.vel.lengthSq() < STILL * STILL) return null;
  return out.copy(drone.vel).normalize();
}

const _dir = new THREE.Vector3();
const _up = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _across = new THREE.Vector3();
const _now = new THREE.Vector3();
const _cross = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _roll = new THREE.Quaternion();

/**
 * Orientation `q` turned onto heading `dir` the shortest way, then rolled about it toward `up` (yours), into `out`. The
 * roll goes as far as your up stands across the heading (all the way when square to it, none along it), so the craft
 * banks with you yet never flips as its heading passes over your up, where "level with you" has no meaning.
 */
function turned(q, dir, up, out) {
  out.setFromUnitVectors(forwardOf(q, _fwd), dir).multiply(q);
  const across = _across.copy(up).addScaledVector(dir, -up.dot(dir)); // your up, square to the heading
  const now = upOf(out, _now);
  const angle = Math.atan2(_cross.crossVectors(now, across).dot(dir), now.dot(across));
  return out.premultiply(_roll.setFromAxisAngle(dir, angle * across.lengthSq()));
}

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
  let flame = 0, glow = 0, was = 0; // its flame's length and its speed's own, both eased, and its speed as the last step began

  return {
    /** Before each sim step, for the change in its speed over it. */
    beforeStep(drone) {
      was = drone.vel.length();
    },
    /** `drone` is `sim.drone` and `player` `sim.player`; `alpha` the interpolation between the drone's last two steps. */
    update(drone, player, alpha, time, dt, stepDt = 0) {
      craft.visible = drone.active;
      if (!drone.active) {
        flying = false;
        return;
      }
      craft.position.lerpVectors(drone.prev, drone.pos, alpha);
      if (!flying) craft.quaternion.copy(player.flight.quaternion); // it launches facing your way, at once onto its heading…
      if (droneHeading(drone, _dir)) {
        const t = flying ? 1 - Math.exp(-TURN_RATE * dt) : 1; // …then turns onto it at TURN_RATE
        craft.quaternion.slerp(turned(craft.quaternion, _dir, upOf(player.flight.quaternion, _up), _q), t);
      }
      // Its flame reads its own speed against a ship's numbers (it has no flight of its own).
      const speed = drone.vel.length(), steady = flameLength(speed, 0, FLIGHT_DEFAULTS);
      const target = flameLength(speed, stepDt > 0 && flying ? (speed - was) / stepDt : 0, FLIGHT_DEFAULTS);
      flame = flying ? easeFlame(flame, target, dt) : target;
      glow = flying ? easeFlame(glow, steady, dt) : steady;
      flying = true;
      craft.userData.setEngines(flame, glow);
      halo.material.opacity = 0.75 + 0.25 * Math.sin(time * 9);
    },
    dispose() {
      scene.remove(craft);
      craft.userData.dispose();
      halo.material.dispose();
    },
  };
}
