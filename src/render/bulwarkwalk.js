// How the Bloom's shield walker walks (bulwarks.js draws it): four walls, two at a time crosswise, each lifted, carried ahead and set down where it will stand under the body half its stand later.
// The step runs on by the ground the body has covered, turning on the spot among it, never by the clock; a wall that stands is not moved at all. Only stopped does the clock carry a step to its end, until all four stand evenly.
import { MathUtils } from 'three';
import { HOMES } from '../gen/shipkit/bulwark.js';

const { clamp, lerp } = MathUtils, { abs, atan2, cos, hypot, max, min, sin, PI } = Math, TAU = 2 * PI;
/** How high a wall is lifted (units); how long a step is (units of ground), standing still and more for each unit a second, so that one takes 1.6 s at its walk in sight of what it is after (4.5), and never patters; the share of it a wall stands, at a walk of `from` a second and at `fast`, where two are always up. */
export const GAIT = Object.freeze({ lifts: 1.7, stride: 3.7, longer: 0.74, stands: 0.6, hurried: 0.5, from: 4.5, fast: 9 });
const OFF = [0, 0.5, 0.5, 0], ARM = 5, SETTLES = 0.8, RESTS = GAIT.stands - 0.5 - 0.01; // the walls go crosswise; how far out turning counts as ground covered; steps a second as it settles; the step it rests at, two walls just short of lifting
const wrap = (a) => atan2(sin(a), cos(a)), ease = (q) => q * q * (3 - 2 * q), span = (q, a, b) => clamp((q - a) / (b - a), 0, 1);
/** A wall on its way, `q` through it: up without haste, held there as it is carried on, and let fall. */
const lift = (q) => ease(span(q, 0, 0.5)) - span(q, 0.72, 1) ** 2, carry = (q) => ease(span(q, 0.04, 0.9));

/** One that stands evenly at `x`, `z`, turned `yaw`, on the ground `high(x, z)`. */
export function standing(x, z, yaw, high) {
  const s = { x, z, yaw, step: RESTS, speed: 0, on: 0, side: 0, along: 0, turns: 0, walls: HOMES.map(() => ({ x: 0, y: 0, z: 0, yaw, pitch: 0, up: 0, tip: 0, air: false, landed: false, stood: 0, fromX: 0, fromZ: 0, fromYaw: 0, fromPitch: 0 })) };
  return stand(s, x, z, yaw, high);
}
function stand(s, x, z, yaw, high) {
  Object.assign(s, { x, z, yaw, step: RESTS, speed: 0, on: 0, side: 0, along: 0, turns: 0 });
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
  const stride = GAIT.stride + GAIT.longer * max(1, s.speed), stands = lerp(GAIT.stands, GAIT.hurried, span(s.speed, GAIT.from, GAIT.fast)), still = covered < 0.35 * dt, goes = min(1, s.speed / 2);
  let by = covered / stride;
  if (still) {
    let even = true;
    for (let i = 0; i < 4 && even; i++) { const w = s.walls[i], h = HOMES[i]; even = !w.air && hypot(w.x - x - h.x * cos(yaw) - h.z * sin(yaw), w.z - z + h.x * sin(yaw) - h.z * cos(yaw)) < 0.3 && abs(wrap(w.yaw - yaw)) < 0.06; }
    if (even) { by = 0; s.step = Math.floor(s.step * 2) / 2 + RESTS; } // (its next step begins as soon as it goes)
    else by = max(by, SETTLES * dt);
  }
  s.step += by;
  for (let i = 0; i < 4; i++) {
    const w = s.walls[i], h = HOMES[i], at = (s.step + OFF[i]) % 1, stood = w.air ? w.stood : stands, lifted = at >= stood; // (one in the air keeps the step it set out on)
    w.landed = false;
    if (!lifted && !w.air) continue;
    if (!w.air) { w.air = true; w.stood = stood; w.fromX = w.x; w.fromZ = w.z; w.fromYaw = w.yaw; w.fromPitch = w.pitch; }
    // Where it will come down: where its place is half a stand after that.
    const left = (stands / 2 + (lifted ? 1 - at : 0)) * stride * goes, yawT = yaw + s.turns * left, mid = yaw + s.turns * left / 2;
    const tx = x + (s.side * cos(mid) + s.along * sin(mid)) * left + h.x * cos(yawT) + h.z * sin(yawT), tz = z + (s.along * cos(mid) - s.side * sin(mid)) * left - h.x * sin(yawT) + h.z * cos(yawT);
    const q = lifted ? (at - stood) / (1 - stood) : 1, e = carry(q);
    w.x = lerp(w.fromX, tx, e); w.z = lerp(w.fromZ, tz, e); w.yaw = w.fromYaw + wrap(yawT - w.fromYaw) * e;
    w.up = GAIT.lifts * lift(q); w.tip = -0.13 * sin(TAU * q);
    w.y = high(w.x, w.z); w.pitch = lerp(w.fromPitch, slope(w, high), e);
    if (!lifted) { w.air = false; w.landed = true; w.up = w.tip = 0; }
  }
}
/** How low the body hangs for its step (0 to 1): it goes down onto two walls as they strike, at once and hard, and is raised again as they carry it on. */
export function sinks(step) {
  const p = (2 * step) % 1;
  return p < 0.14 ? 0.35 + 0.65 * sin((PI / 2) * (p / 0.14)) : p < 0.8 ? 1 - ease(span(p, 0.14, 0.8)) : 0.35 * ((p - 0.8) / 0.2) ** 2;
}
