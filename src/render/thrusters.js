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

const DECAY = 0.08;     // a jet falls back over this (s), so a short correction reads as a puff
const FLAME = 4.5;      // a jet at full is this many nozzle widths long
const LIT = 0.02;       // a jet below this level is not drawn
export const MAX_JETS = 160; // drawn at most; the player's ship first, so a crowded fight drops the far ships' jets
const COLOR = new THREE.Color(1.5, 1.7, 2.1); // a gas jet's cold blue-white, past 1 so the bloom catches it

/** Each of `levels` toward its target in `targets` over `dt`: up to it at once, back down over DECAY. */
export function easeLevels(levels, targets, dt) {
  const k = Math.exp(-dt / DECAY);
  for (let i = 0; i < levels.length; i++) levels[i] = Math.max(targets[i], levels[i] * k);
}

/** A flame along +Z from the nozzle at 0 to its tip at 1: white-hot at the nozzle, fading to black at the tip. */
function flameGeometry() {
  const g = new THREE.SphereGeometry(0.5, 10, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const p = g.attributes.position, colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) colors.fill((1 - Math.min(1, Math.max(0, p.getZ(i)))) ** 2, i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
}

const _ship = new THREE.Matrix4();
const _jet = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _d = new THREE.Vector3();
const _c = new THREE.Color();
const ONE = new THREE.Vector3(1, 1, 1);
const Z = new THREE.Vector3(0, 0, 1);

/**
 * The lit jets of every ship under `parent`, in one instanced mesh of at most `max`: one draw, no pass of its own,
 * nothing allocated a frame. Each frame `begin()`, then `add(pose, thrusters, levels, seed, time)` for each ship (its
 * drawn pose, its plan's jets and their levels; `seed` puts its shimmer out of step with the others'), which says
 * whether all its lit jets found room, then `end()`.
 */
export function createThrusters(parent, max = MAX_JETS) {
  const geometry = flameGeometry();
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.name = 'thrusters';
  mesh.frustumCulled = false;
  mesh.setColorAt(0, COLOR); // the colour buffer exists from the start, so the first jet changes no shader
  mesh.count = 0;
  parent.add(mesh);
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    add(pose, thrusters, levels, seed, time) {
      _ship.compose(pose.position, pose.quaternion, ONE);
      for (let k = 0; k < thrusters.length; k++) {
        const level = levels[k];
        if (level < LIT) continue;
        if (n >= max) return false;
        const { at, dir, size } = thrusters[k];
        const shimmer = 0.85 + 0.15 * Math.sin(time * 47 + seed * 1.7 + k * 2.3);
        _q.setFromUnitVectors(Z, _d.set(dir[0], dir[1], dir[2]));
        _jet.compose(_p.set(at[0], at[1], at[2]), _q, _s.set(1, 1, 1).multiplyScalar(size * (0.6 + 0.4 * level)).setZ(size * FLAME * level * shimmer));
        mesh.setMatrixAt(n, _jet.premultiply(_ship));
        mesh.setColorAt(n, _c.copy(COLOR).multiplyScalar(0.4 + 0.6 * level));
        n++;
      }
      return true;
    },
    end() {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    },
    dispose() {
      parent.remove(mesh);
      mesh.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
