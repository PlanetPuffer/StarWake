// A ship's manoeuvring thrusters as drawn (see docs/superpowers/specs/2026-11-27-thrusters-design.md): what its flight
// did over the sim's last step, which of its jets (src/gen/thrusters.js) that lights, and the pool that draws them.
// Read from the flight state, not the controls, so the AI's ships, the wingmen and a knocked ship show them as the
// player's does.
import * as THREE from 'three';

const SPIN_DEAD = 0.6;  // a turn lights a jet from this speed at the hull (u/s, the turn's rate times the radius)…
const SPIN_FULL = 3;    // …fully from this
const PUSH_DEAD = 4;    // a push lights a jet from this acceleration (u/s², on a fighter)…
const PUSH_FULL = 30;   // …fully from this
const PUSH_RADIUS = 3;  // a ship bigger than this needs less push to light its jets: by √(this / its radius)

const _dq = new THREE.Quaternion();
const _inv = new THREE.Quaternion();
const _f = new THREE.Vector3();
const _r = new THREE.Vector3();
const _t = new THREE.Vector3();

/**
 * What a flight did over a step of `dt` from (`prevQuat`, `prevVel`) to (`quat`, `vel`), in the ship's own frame:
 * its angular velocity (rad/s) into `omega` and its acceleration (u/s²) into `accel`. Both zero for no time.
 */
export function shipMotion(prevQuat, quat, prevVel, vel, dt, omega, accel) {
  if (!(dt > 0)) {
    omega.set(0, 0, 0);
    accel.set(0, 0, 0);
    return;
  }
  _dq.copy(prevQuat).invert().multiply(quat); // the turn on the ship's own axes (the flight turns it on them)
  if (_dq.w < 0) _dq.set(-_dq.x, -_dq.y, -_dq.z, -_dq.w); // the short way round
  const s = Math.hypot(_dq.x, _dq.y, _dq.z), angle = 2 * Math.atan2(s, _dq.w);
  if (s < 1e-12) omega.set(0, 0, 0);
  else omega.set(_dq.x, _dq.y, _dq.z).multiplyScalar(angle / (s * dt));
  accel.copy(vel).sub(prevVel).divideScalar(dt).applyQuaternion(_inv.copy(quat).invert());
}

/** `x` ramped from 0 at `dead` to 1 at `full`, keeping its sign (so a jet's turn and push can cancel). */
const ramp = (x, dead, full) => Math.sign(x) * Math.min(1, Math.max(0, (Math.abs(x) - dead) / (full - dead)));

/**
 * How hard each of `thrusters` (a plan's, on a ship of `radius`) fires, 0–1, for a ship turning at `omega` and
 * accelerating at `accel` (both in its own frame; see shipMotion), into `out`, which is returned. A jet pushes the
 * ship against its exhaust and turns it about its lever: it fires as far as that turn lines up with the ship's (at the
 * speed it gives the hull) plus as far as that push lines up with the ship's, the two ramped, summed and clamped.
 */
export function jetLevels(thrusters, radius, omega, accel, out) {
  const push = Math.min(1, Math.sqrt(PUSH_RADIUS / radius));
  for (let k = 0; k < thrusters.length; k++) {
    const { at, dir } = thrusters[k];
    _f.set(-dir[0], -dir[1], -dir[2]);
    _t.crossVectors(_r.set(at[0], at[1], at[2]), _f);
    const lever = _t.length();
    const spin = lever > 1e-9 ? (_t.dot(omega) / lever) * radius : 0;
    const level = ramp(spin, SPIN_DEAD, SPIN_FULL) + ramp(_f.dot(accel), PUSH_DEAD * push, PUSH_FULL * push);
    out[k] = Math.min(1, Math.max(0, level));
  }
  return out;
}
