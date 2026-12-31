// How the Bloom's shield walker walks (bulwarks.js draws it): four walls, two at a time crosswise, each lifted, carried ahead and set down where it will stand under the body half its stand later.
// The step runs on by the ground the body has covered, turning on the spot among it, never by the clock; a wall that stands is not moved at all. Only stopped does the clock carry a step to its end, until all four stand evenly.
import { MathUtils } from 'three';
import { HOMES } from '../gen/shipkit/bulwark.js';

const { clamp, lerp } = MathUtils, { abs, atan2, cos, hypot, max, min, sin, PI } = Math, TAU = 2 * PI;
/** The share of a step a wall stands; how high it is lifted (units); how long a step is, at a walk and for each unit a second over `from`. */
export const GAIT = Object.freeze({ stands: 0.62, lifts: 1.4, stride: 6.6, longer: 0.65, from: 3.6 });
const OFF = [0, 0.5, 0.5, 0], ARM = 5, SETTLES = 0.8; // the walls go crosswise; how far out turning counts as ground covered; steps a second as it settles
const wrap = (a) => atan2(sin(a), cos(a)), ease = (q) => q * q * (3 - 2 * q);

/** One that stands evenly at `x`, `z`, turned `yaw`, on the ground `high(x, z)`. */
export function standing(x, z, yaw, high) {
  const s = { x, z, yaw, step: 0.119, speed: 0, on: 0, side: 0, along: 0, turns: 0, walls: HOMES.map(() => ({ x: 0, y: 0, z: 0, yaw, pitch: 0, up: 0, tip: 0, air: false, landed: false, fromX: 0, fromZ: 0, fromYaw: 0, fromPitch: 0 })) };
  return stand(s, x, z, yaw, high);
}
function stand(s, x, z, yaw, high) {
  Object.assign(s, { x, z, yaw, step: 0.119, speed: 0, on: 0, side: 0, along: 0, turns: 0 });
  for (let i = 0; i < 4; i++) { const w = s.walls[i], h = HOMES[i]; w.x = x + h.x * cos(yaw) + h.z * sin(yaw); w.z = z - h.x * sin(yaw) + h.z * cos(yaw); w.yaw = yaw; w.y = high(w.x, w.z); w.pitch = slope(w, high); w.up = w.tip = 0; w.air = w.landed = false; }
  return s;
}
/** How the ground rises ahead of a wall (radians), so that it stands along it. */
const slope = (w, high) => { const a = 2.2 * sin(w.yaw), b = 2.2 * cos(w.yaw); return clamp(atan2(high(w.x - a, w.z - b) - high(w.x + a, w.z + b), 4.4), -0.5, 0.5); };

/** `dt` s on, the body now at `x`, `z`, turned `yaw`. A wall that has just come down has `landed` for this once. */
export function walkOn(s, dt, x, z, yaw, high) {
  const dx = x - s.x, dz = z - s.z, turned = wrap(yaw - s.yaw), covered = hypot(dx, dz) + ARM * abs(turned);
  if (covered > 5) return void stand(s, x, z, yaw, high); // (not seen for a while)
  s.x = x; s.z = z; s.yaw = yaw;
  if (dt > 0) s.speed += (covered / dt - s.speed) * min(1, 6 * dt);
  s.on += (clamp(s.speed / 3.4, 0, 1) - s.on) * min(1, 5 * dt);
  if (covered > 1e-5) { // (how it goes, for each unit of ground: beside, along, turning)
    const k = min(1, covered);
    s.side += ((dx * cos(yaw) - dz * sin(yaw)) / covered - s.side) * k;
    s.along += ((dx * sin(yaw) + dz * cos(yaw)) / covered - s.along) * k;
    s.turns += (turned / covered - s.turns) * k;
  }
  const stride = GAIT.stride + GAIT.longer * max(0, s.speed - GAIT.from), still = s.speed < 0.35, goes = min(1, s.speed / 2);
  let by = covered / stride;
  if (still) {
    let even = true;
    for (let i = 0; i < 4 && even; i++) { const w = s.walls[i], h = HOMES[i]; even = !w.air && hypot(w.x - x - h.x * cos(yaw) - h.z * sin(yaw), w.z - z + h.x * sin(yaw) - h.z * cos(yaw)) < 0.3 && abs(wrap(w.yaw - yaw)) < 0.06; }
    if (even) { by = 0; s.step = Math.floor(s.step * 2) / 2 + 0.119; } // (its next step begins as soon as it goes)
    else by = max(by, SETTLES * dt);
  }
  s.step += by;
  for (let i = 0; i < 4; i++) {
    const w = s.walls[i], h = HOMES[i], at = (s.step + OFF[i]) % 1, lifted = at >= GAIT.stands;
    w.landed = false;
    if (!lifted && !w.air) continue;
    if (!w.air) { w.air = true; w.fromX = w.x; w.fromZ = w.z; w.fromYaw = w.yaw; w.fromPitch = w.pitch; }
    // Where it will come down: where its place is half a stand after that.
    const left = (GAIT.stands / 2 + (lifted ? 1 - at : 0)) * stride * goes, yawT = yaw + s.turns * left, mid = yaw + s.turns * left / 2;
    const tx = x + (s.side * cos(mid) + s.along * sin(mid)) * left + h.x * cos(yawT) + h.z * sin(yawT), tz = z + (s.along * cos(mid) - s.side * sin(mid)) * left - h.x * sin(yawT) + h.z * cos(yawT);
    const q = lifted ? (at - GAIT.stands) / (1 - GAIT.stands) : 1, e = ease(q);
    w.x = lerp(w.fromX, tx, e); w.z = lerp(w.fromZ, tz, e); w.yaw = w.fromYaw + wrap(yawT - w.fromYaw) * e;
    w.up = GAIT.lifts * max(0, sin(PI * q ** 0.8)) ** 0.9; w.tip = -0.15 * sin(TAU * q);
    w.y = high(w.x, w.z); w.pitch = lerp(w.fromPitch, slope(w, high), e);
    if (!lifted) { w.air = false; w.landed = true; w.up = w.tip = 0; }
  }
}
