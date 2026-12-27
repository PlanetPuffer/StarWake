// What tells you of a grazer (sim/grazer.js). The dust it throws up as it hugs the ground, which gives it away from above and behind: a plume from
// under either lift fan, of whatever lies there, thrown up behind it and drawn along after it, that spreads and thins as it
// hangs. The faster it goes and the lower, the thicker; none once it has popped up.
// And its lamps, which flare at its nose from the moment it pops up until its burst is fired.
import * as THREE from 'three';

const WAKE = { from: 40, every: 0.03, out: 0.5, back: 1.3, drawn: 0.3, lift: [6, 24], size: 1.4, thick: 0.85 }; // below this height it raises dust, so often; from this far to a side of it and behind, in its radii; drawn along at this share of its speed, thrown up so fast at its slowest and fastest; how big a puff leaves the ground, in its radii, and how thick
const SLOW = 25, FAST = 95;     // it raises least at the first speed and all it can at the second
const SPRAY = [0xb9cfda, 0x8caaba], CINDER = [0xc4581e, 0x3c2a26];
const PALE = new THREE.Color(0xfff4e6);
const LAMPS = { every: 1 / 60, burns: 0.12, size: [3.2, 6], ahead: 0.95, color: new THREE.Color(0xff7a3c).multiplyScalar(0.6), heart: new THREE.Color(0xffecd8).multiplyScalar(0.9) }; // a flare so often, burning so long (so several lie over each other, and it does not flicker), so big as they light and as it fires, so far up its nose (in its radii)
const _at = new THREE.Vector3(), _tint = new THREE.Color();
const pair = ([a, b]) => [new THREE.Color(a), new THREE.Color(b)];
const LIQUID = { lava: pair(CINDER), water: pair(SPRAY) };

/** What it throws up over `terrain` at (x, z): the ground's own colour, paler in some of it, as dust in the light is; spray off water, cinders off lava. */
export function shadesOf(terrain, own, x, z) {
  const liquid = terrain.liquidAt(x, z);
  if (liquid) return liquid.kind === 'lava' ? LIQUID.lava : LIQUID.water;
  if (!own.dust) {
    const ground = new THREE.Color(terrain.plan.ground[0]), dark = 1 - ground.g; // snow is pale enough as it lies
    own.dust = [0.45, 0.12].map((k) => ground.clone().lerp(PALE, k * dark).multiplyScalar(0.6 + 0.4 * dark));
  }
  return own.dust;
}

/** `entry`'s grazer this frame, `dt` on, over `terrain` (null: none): its next puffs, when they are due. */
export function grazerWake({ ship, own }, dt, terrain, effects) {
  if (!terrain || (own.puff = (own.puff ?? 0) - dt) > 0) return;
  const { position: p, velocity: v } = ship.flight, gap = p.y - ship.radius - terrain.surfaceAt(p.x, p.z), speed = Math.hypot(v.x, v.z);
  if (gap > WAKE.from || speed < SLOW) return;
  own.puff = WAKE.every;
  const fast = Math.min(1, (speed - SLOW) / (FAST - SLOW)), near = Math.min(1, 1.4 * (1 - gap / WAKE.from)), x = v.x / speed, z = v.z / speed, { radius: r } = ship;
  for (const s of [-1, 1]) {
    const back = r * WAKE.back + Math.random() * speed * WAKE.every * 2, out = r * (s * WAKE.out + (Math.random() - 0.5) * 0.5);
    _at.set(p.x - x * back - z * out, 0, p.z - z * back + x * out);
    const [light, dark] = shadesOf(terrain, own, _at.x, _at.z);
    _at.y = terrain.surfaceAt(_at.x, _at.z) + 0.5;
    effects.plume(_at, x * speed * WAKE.drawn, z * speed * WAKE.drawn, WAKE.lift[0] + (WAKE.lift[1] - WAKE.lift[0]) * fast, r * WAKE.size, _tint.copy(light).lerp(dark, Math.random()), WAKE.thick * near * (0.25 + 0.75 * fast));
  }
}

/** `entry`'s grazer this frame, `dt` on: its lamps' flare, brighter to the moment it fires. */
export function grazerLamps({ ship, mesh, own }, dt, effects) {
  if (ship.ai.charge > 0 && lampsDue(own, dt)) flareLamp(_at.set(0, 0, -ship.radius * LAMPS.ahead).applyQuaternion(mesh.quaternion).add(mesh.position), ship.ai.charge, effects);
}

/** Whether a ship's lamps flare again, `dt` on; `own`: its actor's own numbers. */
export function lampsDue(own, dt) {
  if ((own.lamp = (own.lamp ?? 0) - dt) > 0) return false;
  own.lamp = LAMPS.every;
  return true;
}
/** A lamp's flare at `at`, `charge` (0 to 1) of it, its least and most `size`. */
export function flareLamp(at, charge, effects, size = LAMPS.size) {
  effects.lamp(at, size[0] + (size[1] - size[0]) * charge, LAMPS.color, LAMPS.heart, LAMPS.burns);
}
