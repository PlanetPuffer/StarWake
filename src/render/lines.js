// Glowing lines drawn fresh each frame: a lance's aim line (a sniper's, an Aegis's: red, brightening as it charges,
// blinking once it locks), a warder's tether (a shield drone's, an Aegis's) to each ship it wards (blue), and a swept
// beam (a dreadnought's: its red charge line, then a wide red-orange glow round a hot core
// while it sweeps), your tractor clamp's beam to the ship it holds and a Tether's tractor (amber), and your barrier's
// wall and aegis bubbles as rings (azure). One instanced open tube, scaled per line.
import * as THREE from 'three';
import { gunLocal } from '../sim/pivots.js';
import { RAIL, ROLE_STATS } from '../sim/ai.js';
import { BEAMS } from '../sim/boss.js';
import { STRIKER } from '../sim/bloomflyers.js';
import { BLOOM_PAINT } from '../gen/palettes.js';

export const AIM = new THREE.Color(1.6, 0.18, 0.12);
const TETHER = new THREE.Color(0.25, 0.6, 1.4);
export const BEAM_GLOW = new THREE.Color(1.8, 0.45, 0.1);
export const BEAM_CORE = new THREE.Color(2.4, 1.7, 1.2);
const AIM_WIDTH = 0.12;
const STRIKE = new THREE.Color(BLOOM_PAINT.fire).multiplyScalar(1.6), RING_WIDTH = 0.07, RING_SIDES = 28; // a striker's line and its ring
const STAR_LINE = 700; // how far the Starwake's lance shows its line
const TETHER_WIDTH = 0.07;
const CLAMP = new THREE.Color(1.6, 0.9, 0.25);
const CLAMP_WIDTH = 0.18;
const BARRIER = new THREE.Color(0.35, 0.85, 1.7);
const BARRIER_WIDTH = 0.3;
const AEGIS = new THREE.Color(0.3, 0.7, 1.5);
const AEGIS_WIDTH = 0.12;
const AEGIS_RADII = 2.2; // an aegis bubble's ring is drawn this many of its ship's radii out
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2); // a ring in x–y turned into x–z: flat in the wings
const CHARGE_WIDTH = 0.25;
const BEAM_GLOW_SHARE = 0.75; // a swept beam's glow is drawn this share of its width across (inside where it hurts)…
const BEAM_CORE_SHARE = 1.3 / 6.4; // …round a core this share of it (a dreadnought's: 4.8 round 1.3)…
const TOWER_GLOW_WIDTH = 1.8; // …and a beam tower's
const TOWER_CORE_WIDTH = 0.48;
// A boss's line shots are violet (red is a lance's aim): a thin line while it follows you, brighter once it holds, and
// fired, a glow as wide as it hurts round a core.
const SHOT_AIM = new THREE.Color(0.55, 0.16, 1.0);
const SHOT_GLOW = new THREE.Color(0.75, 0.2, 1.7);
const SHOT_CORE = new THREE.Color(2.0, 1.4, 2.4);
const VIOLET_SHOT = Object.freeze({ aim: SHOT_AIM, glow: SHOT_GLOW, core: SHOT_CORE, near: 0, slim: 0 });
/** How wide to each side a warning's line is seen at most, however near it passes your eye: a share of how far off that is. */
export const SLIM = 0.0013;
export const SHOT_FOLLOW = 0.45; // how bright it follows, beside 1 as it holds
const SHOT_GLOW_SHARE = 0.75, SHOT_CORE_SHARE = 0.2; // of its half-width: how far out each is drawn
const Z = new THREE.Vector3(0, 0, 1);
// How far off your eye a wide beam is whole, in its half-widths. One that hits you runs past your eye, where its core
// alone would fill the screen, and the bloom, with white: nearer than this it thins away, by the square of the distance.
const BEAM_NEAR = 6;

function patch(shader) {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', `#include <common>
attribute float aNear;
attribute vec3 aEnd;
varying float vNear;
varying float vLeast;
varying vec3 vEye;
flat varying float vSlim;
flat varying vec3 vOn;
flat varying vec3 vWay;`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
transformed.xy *= mix(1.0, aEnd.x, position.z);`)
    .replace('#include <project_vertex>', `#include <project_vertex>
vNear = aNear;
vLeast = aEnd.y;
vEye = mvPosition.xyz;
vSlim = aEnd.z;
mat4 toEye = modelViewMatrix * instanceMatrix;
vOn = toEye[3].xyz;
vWay = normalize(toEye[2].xyz);`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>
varying float vNear;
varying float vLeast;
varying vec3 vEye;
flat varying float vSlim;
flat varying vec3 vOn;
flat varying vec3 vWay;`)
    .replace('#include <color_fragment>', `#include <color_fragment>
diffuseColor.a *= clamp(dot(vEye, vEye) / max(vNear * vNear, 1e-6), vLeast, 1.0);
if (vSlim > 0.0) { // how far this ray passes from the line's middle, beside how far off that is
  vec3 across = cross(normalize(vEye), vWay);
  float square = max(dot(across, across), 1e-9);
  diffuseColor.a *= 1.0 - smoothstep(0.5, 1.0, abs(dot(vOn, across)) * sqrt(square) / max(abs(dot(cross(vOn, vWay), across)) * vSlim, 1e-9));
}`);
}

/** A pool of up to `max` lines: begin(), add() each line, end(). */
export function createLines(scene, max) {
  const tube = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5); // from z 0 to 1
  const material = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.BackSide }); // its far side: the same from outside, and seen from inside too
  material.onBeforeCompile = patch;
  const whole = new THREE.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage); // each line's `near`
  tube.setAttribute('aNear', whole);
  const ends = new THREE.InstancedBufferAttribute(new Float32Array(3 * max), 3).setUsage(THREE.DynamicDrawUsage); // …and its `tip`, `least` and `slim`
  tube.setAttribute('aEnd', ends);
  const mesh = new THREE.InstancedMesh(tube, material, max);
  mesh.name = 'lines';
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.setColorAt(0, AIM); // the colour buffer exists from the start, so the first line changes no shader
  scene.add(mesh);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), d = new THREE.Vector3();
  let n = 0;
  return {
    begin() { n = 0; },
    /** A line from `from` to `to`, `width` across, in `color` (additive, so brighter is stronger); within `near` of your eye it thins away, to no less than `least` of itself; `tip` times as wide at `to`; with a `slim`, never more than that to each side as your eye sees it (a share of how far off it is). */
    add(from, to, color, width, near = 0, tip = 1, least = 0, slim = 0) {
      if (n >= max) return;
      d.copy(to).sub(from);
      const len = d.length();
      if (len < 1e-6) return;
      q.setFromUnitVectors(Z, d.divideScalar(len));
      mesh.setMatrixAt(n, m.compose(from, q, s.set(width, width, len)));
      mesh.setColorAt(n, color);
      whole.array[n] = near;
      ends.array[3 * n] = tip;
      ends.array[3 * n + 1] = least;
      ends.array[3 * n + 2] = slim;
      n++;
    },
    end() {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      whole.needsUpdate = ends.needsUpdate = true;
    },
    dispose() {
      scene.remove(mesh);
      tube.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}

const _from = new THREE.Vector3();
const _to = new THREE.Vector3();
const _color = new THREE.Color();

/** The sides of the ring a barrier's wall and an aegis bubble are each drawn as. */
export const ABILITY_RING = 10;
const _u = new THREE.Vector3();
const _w = new THREE.Vector3();
const _side = new THREE.Vector3(), _end = new THREE.Vector3();
const _q = new THREE.Quaternion();

/** A ring of ABILITY_RING lines about `centre`, `radius` out, in the plane of `quaternion`'s local `x` and `y` axes. */
function ring(lines, centre, quaternion, radius, color, width, sides = ABILITY_RING) {
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * 2 * Math.PI, b = ((k + 1) / sides) * 2 * Math.PI;
    _from.set(Math.cos(a) * radius, Math.sin(a) * radius, 0).applyQuaternion(quaternion).add(centre);
    _to.set(Math.cos(b) * radius, Math.sin(b) * radius, 0).applyQuaternion(quaternion).add(centre);
    lines.add(_from, _to, color, width);
  }
}

/**
 * Your side ability's lines for this frame into `lines` (see raiderLines): a tractor clamp's beam to the ship it holds
 * (amber), a running barrier's wall as a ring its `ahead` before the nose, facing ahead, and an aegis bubble as a ring
 * round each ship it still covers, flat in that ship's wings (azure).
 */
export function abilityLines(lines, sim, poseOf) {
  const p = sim.player, a = p.ability;
  if (!p.alive || !(a?.active > 0)) return;
  if (a.held?.alive) lines.add(poseOf(p).position, poseOf(a.held).position, CLAMP, CLAMP_WIDTH);
  if (a.id === 'barrier') {
    const pose = poseOf(p);
    _u.set(0, 0, -1).applyQuaternion(pose.quaternion); // the nose (see sim/flight.js forwardOf)
    _w.copy(pose.position).addScaledVector(_u, a.stats.ahead);
    ring(lines, _w, pose.quaternion, a.stats.width, BARRIER, BARRIER_WIDTH);
  }
  for (const s of a.warded ?? []) {
    if (!s.alive || !(s.aegis > 0)) continue;
    const pose = poseOf(s);
    ring(lines, pose.position, _q.copy(pose.quaternion).multiply(FLAT), s.radius * AEGIS_RADII, AEGIS, AEGIS_WIDTH);
  }
}

/**
 * The raiders' lines for this frame into `lines` (anything with add()): each aiming lance's line (a sniper's, an Aegis's) from its barrel
 * along its aim to where its beam would stop, a tether from each warder (a shield drone, an Aegis) to every ship it wards, each beam of a
 * swept beam's fan (see beam.js: a dreadnought's) from its emitter along its aim to where it stops, a beam
 * tower's aiming line (blinking once it locks) and its beam, an Ironmaw's rail line from its muzzle along its locked
 * aim (blinking) through its lock, and a Tether's tractor (see tractorLines).
 * `poseOf(ship)` is where a ship is drawn.
 */
export function raiderLines(lines, sim, poseOf, time) {
  for (const e of sim.enemies) {
    if (!e.alive) continue;
    if (ROLE_STATS[e.role].lance && e.ai.mode === 'aim') {
      const pose = poseOf(e), g = e.plan.guns[0];
      _from.set(g[0], g[1], g[2]).applyQuaternion(pose.quaternion).add(pose.position);
      _to.copy(e.ai.aim).multiplyScalar(e.ai.reach).add(_from);
      const blink = e.ai.locked ? 0.55 + 0.45 * Math.sin(time * 40) : 1;
      lines.add(_from, _to, _color.copy(AIM).multiplyScalar((0.25 + 0.75 * e.ai.charge) * blink), AIM_WIDTH);
    }
    if (e.role === 'striker' && e.ai.mode === 'line') { // its line, and where that passes whoever it is for a ring as wide as its shot's blast: outside it, it misses
      const pose = poseOf(e);
      _from.fromArray(e.plan.guns[0]).applyQuaternion(pose.quaternion).add(pose.position);
      _to.copy(e.ai.aim).multiplyScalar(e.ai.reach).add(_from);
      _color.copy(STRIKE).multiplyScalar((0.25 + 0.75 * e.ai.charge) * (e.ai.locked ? 0.55 + 0.45 * Math.sin(time * 40) : 1));
      lines.add(_from, _to, _color, AIM_WIDTH);
      _q.setFromUnitVectors(_w.set(0, 0, 1), e.ai.aim);
      if (e.ai.far > 0) ring(lines, _w.copy(e.ai.aim).multiplyScalar(e.ai.far).add(_from), _q, STRIKER.blast, _color, RING_WIDTH, RING_SIDES);
    }
    if (e.tow > 0) clampLines(lines, e, poseOf(e), poseOf(sim.player), sim.player.radius, time);
    const lit = e.star && e.kit.glint > 0;
    if (e.line || lit) { // the Starwake's lance, or its rail: the line it will burn along
      _from.copy(poseOf(e).position);
      if (lit) _to.copy(e.kit.laid).sub(_from).normalize();
      else _to.copy(e.line);
      _from.addScaledVector(_to, e.radius);
      _to.multiplyScalar(STAR_LINE).add(_from);
      lines.add(_from, _to, _color.copy(AIM).multiplyScalar(0.8 + 0.2 * Math.sin(time * 40)), AIM_WIDTH);
    }
    const beam = e.ai?.beam;
    if (beam && beam.mode !== 'idle') {
      const pose = poseOf(e), width = BEAMS[e.role].width;
      for (let i = 0; i < beam.split; i++) {
        _from.fromArray(e.plan.emitter).applyQuaternion(pose.quaternion).add(pose.position);
        _to.copy(beam.aims[i]).multiplyScalar(beam.reach[i]).add(_from);
        if (beam.mode === 'charge') lines.add(_from, _to, _color.copy(AIM).multiplyScalar(0.25 + 0.75 * beam.charge), CHARGE_WIDTH);
        else {
          lines.add(_from, _to, _color.copy(BEAM_GLOW).multiplyScalar(0.8 + 0.2 * Math.sin(time * 30)), BEAM_GLOW_SHARE * width, BEAM_NEAR * width);
          lines.add(_from, _to, BEAM_CORE, BEAM_CORE_SHARE * width, BEAM_NEAR * width);
        }
      }
    }
    if (e.role === 'beamtower' && e.ai.mode !== 'idle') {
      const pose = poseOf(e);
      gunLocal(e, 0, _from).applyQuaternion(pose.quaternion).add(pose.position); // its lens, turned on its head
      _to.copy(e.ai.aim).multiplyScalar(e.ai.reach).add(_from);
      if (e.ai.mode === 'aim') {
        const blink = e.ai.locked ? 0.55 + 0.45 * Math.sin(time * 40) : 1;
        lines.add(_from, _to, _color.copy(AIM).multiplyScalar((0.25 + 0.75 * e.ai.charge) * blink), AIM_WIDTH);
      } else {
        lines.add(_from, _to, _color.copy(BEAM_GLOW).multiplyScalar(0.8 + 0.2 * Math.sin(time * 30)), TOWER_GLOW_WIDTH, BEAM_NEAR * TOWER_GLOW_WIDTH);
        lines.add(_from, _to, BEAM_CORE, TOWER_CORE_WIDTH, BEAM_NEAR * TOWER_GLOW_WIDTH);
      }
    }
    if (e.role === 'ironmaw' && e.ai.charge.mode === 'lock') {
      const pose = poseOf(e);
      gunLocal(e, 0, _from).applyQuaternion(pose.quaternion).add(pose.position); // its muzzle, on its turned mount
      _to.copy(e.ai.aim).multiplyScalar(RAIL.reach).add(_from);
      lines.add(_from, _to, _color.copy(AIM).multiplyScalar(0.55 + 0.45 * Math.sin(time * 40)), CHARGE_WIDTH);
    }
    if (ROLE_STATS[e.role].tractor) tractorLines(lines, e, poseOf);
    const warder = e.wardedBy === null ? null : liveShip(sim, e.wardedBy);
    if (warder) lines.add(poseOf(warder).position, poseOf(e).position, TETHER, TETHER_WIDTH);
  }
}

const RUNGS = 5, CLAMP_WIDE = 0.18, CLAMP_NEAR = 14; // (CLAMP_NEAR: nearer your eye than this it thins away. As you run it comes from behind you, past the camera, where it would fill the screen)
/**
 * The Starwake's tractor clamp (sim/starwakefight.js): a ladder of light from its wings to yours, two strands and the rungs
 * between them, which run back to it. It comes out to you as `e.tow` goes to 1, and is bright once it has you.
 */
export function clampLines(lines, e, from, to, reach, time) {
  const has = e.tow >= 1, wide = has ? CLAMP_WIDE : 0.5 * CLAMP_WIDE;
  _color.copy(CLAMP).multiplyScalar(has ? 0.75 : 0.5);
  _u.set(1, 0, 0).applyQuaternion(from.quaternion);
  _side.set(1, 0, 0).applyQuaternion(to.quaternion);
  if (_side.dot(_u) < 0) _u.negate(); // (face to face, its left is your right)
  for (let side = -1; side <= 1; side += 2) lines.add(rung(_from, e, from, to, reach, side, 0), rung(_to, e, from, to, reach, side, e.tow), _color, wide, CLAMP_NEAR);
  for (let k = 0; k < RUNGS; k++) {
    const share = 1 - ((k / RUNGS + time * 0.9) % 1);
    if (share < e.tow) lines.add(rung(_from, e, from, to, reach, -1, share), rung(_to, e, from, to, reach, 1, share), _color, 0.7 * wide, CLAMP_NEAR);
  }
}
/** The place `share` of the way along the ladder's strand on `side`, into `out` (clampLines sets which way each ship's wings lie). */
const rung = (out, e, from, to, reach, side, share) => out.copy(from.position).addScaledVector(_u, side * 0.8 * e.radius).lerp(_end.copy(to.position).addScaledVector(_side, side * 1.3 * reach), share);

/**
 * A Tether's tractor (see sim/ai.js tether): while it aims, a faint amber line from it to what it aims at, brightening
 * as it charges; while it holds, a beam (your clamp's amber) from each standing arm to what it holds.
 */
function tractorLines(lines, e, poseOf) {
  const { mode, mark, held, charge } = e.ai;
  if (mode === 'aim' && mark?.alive) lines.add(poseOf(e).position, poseOf(mark).position, _color.copy(CLAMP).multiplyScalar(0.15 + 0.55 * charge), AIM_WIDTH);
  if (mode !== 'hold' || !held?.alive) return;
  for (const arm of e.parts) if (arm.alive) lines.add(poseOf(arm).position, poseOf(held).position, CLAMP, CLAMP_WIDTH);
}

/** Line shot `shot` (see sim/lineshot.js) into `lines`, from `from`, in the colours of `look` ({ aim, glow, core }; `near`: nearer your eye than this it thins away; `slim`: how wide its aim is at most, see createLines). */
export function shotLine(lines, { phase, from: muzzle, to: end, spec }, time, look = VIOLET_SHOT, from = muzzle, to = end) {
  if (phase !== 'burn') {
    lines.add(from, to, _color.copy(look.aim).multiplyScalar(phase === 'hold' ? 1 : SHOT_FOLLOW), phase === 'hold' ? CHARGE_WIDTH : AIM_WIDTH, look.near, 1, 0, look.slim);
    return;
  }
  if (spec.dark) return; // drawn as dark energy (darkbeams.js)
  const near = Math.max(look.near, BEAM_NEAR * spec.width);
  lines.add(from, to, _color.copy(look.glow).multiplyScalar(0.85 + 0.15 * Math.sin(time * 30)), SHOT_GLOW_SHARE * spec.width, near);
  lines.add(from, to, look.core, SHOT_CORE_SHARE * spec.width, near);
}

/** The line shots in the air into `lines`, but for the rogues' cruiser's, which leave its guns as they are drawn (cruiserfight.js). */
export function lineShotLines(lines, shots, time) {
  for (const shot of shots) if (!shot.ship.mount?.host?.rogue) shotLine(lines, shot, time);
}

/** The red lines of a planet's great walker's guns (sim/walkerattacks.js) into `lines`: thin as one follows its mark, thick and bright once it stops. */
export function walkerLines(lines, walker) {
  if (walker) for (const { from, to, stopped } of walker.attacks.lines) lines.add(from, to, _color.copy(AIM).multiplyScalar(stopped ? 1.7 : 0.9), stopped ? WALKER_WIDTH : WALKER_WIDTH * 0.45, WALKER_NEAR);
}
const WALKER_WIDTH = 0.75; // (seen from far off)…
const WALKER_NEAR = 60;    // …and it ends on you: nearer your eye than this it thins away

function liveShip(sim, id) {
  for (const e of sim.enemies) if (e.id === id && e.alive) return e;
  return null;
}
