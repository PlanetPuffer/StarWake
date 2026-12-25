// A swept beam, as a part any ship can carry by data (the dreadnought's beam, the prism's lance, a shard's): it charges
// along its line, then sweeps across an arc in the plane square to its arc axis, and back for each further pass. From
// the charge on, the arc's centre turns after its target no faster than `track` across the line. It is `split` beams
// fanned `fan` apart in that plane, so a split of 1 is a single beam. Each beam is stopped on its own line (`reach`,
// set by the world as it traces it) and hurts once a pass (`burned`). Pure: the caller gives it its numbers, the
// target's direction and distance, and a random direction when it needs one; the world traces and fires it.
//
// A beam's numbers (`spec`, see BEAMS in boss.js): `charge` and `sweep` seconds, `track` (a speed across the line),
// `range`, `damage`, `width` and `fan` (radians between its beams). Its pattern, given at each charge and step (a
// boss's from its phase): `cooldown` (seconds it rests after its last pass), `passes`, `arc` (radians) and `split`.
import { Vector3 } from 'three';

const _b = new Vector3();

/** A beam's state, resting `timer` seconds before it may charge. */
export function createBeam(timer) {
  return {
    mode: 'idle', timer, charge: 0, sweep: 0, pass: 0, arc: 0, split: 1,
    center: new Vector3(0, 0, -1), arcAxis: new Vector3(0, 1, 0),
    aims: [], reach: [], burned: [], // one each per beam of the fan
    mates: new Set(), // the wingmen burned this pass: each once, whichever beam of the fan
  };
}

/**
 * Start a charge at unit direction `dir` (from the emitter): its arc `pattern.arc` wide, centred on `dir`, in the plane
 * square to its arc axis (made square to `dir`; `random(out)` gives a fresh one when it has come to lie along it), its
 * `pattern.split` beams held at the arc's start.
 */
export function chargeBeam(beam, spec, pattern, dir, random) {
  beam.center.copy(dir);
  squareAxis(beam, random);
  beam.arc = pattern.arc;
  beam.split = pattern.split;
  beam.mode = 'charge';
  beam.charge = 0;
  beam.pass = 1;
  beam.sweep = 0;
  while (beam.aims.length < beam.split) beam.aims.push(new Vector3());
  beam.aims.length = beam.reach.length = beam.burned.length = beam.split;
  beam.reach.fill(spec.range);
  freshPass(beam);
  aimFan(beam, spec, -0.5);
}

/**
 * A charging or sweeping beam, a step on: its centre tracks the target (at unit direction `toward` from the emitter,
 * `d` away; null when it is right at it), its charge fills over `spec.charge`, then each pass sweeps the arc in
 * `spec.sweep`, every other one back, each with its burns fresh. After its last pass it rests `pattern.cooldown`.
 */
export function stepBeam(beam, spec, pattern, toward, d, dt, random) {
  if (toward) track(beam, spec, toward, d, dt, random);
  if (beam.mode === 'charge') {
    aimFan(beam, spec, -0.5);
    beam.charge = Math.min(1, beam.charge + dt / spec.charge);
    if (beam.charge >= 1) {
      beam.mode = 'sweep';
      freshPass(beam);
    }
    return;
  }
  if (beam.sweep >= 1) {
    if (beam.pass >= pattern.passes) {
      cancelBeam(beam, pattern.cooldown);
      return;
    }
    beam.pass++;
    beam.sweep = 0;
    freshPass(beam);
  }
  beam.sweep = Math.min(1, beam.sweep + dt / spec.sweep);
  aimFan(beam, spec, beam.pass % 2 === 1 ? beam.sweep - 0.5 : 0.5 - beam.sweep);
}

/** Its burns are fresh: it may burn each ship again. */
function freshPass(beam) {
  beam.burned.fill(false);
  beam.mates.clear();
}

/** The beam's emitter has gone from `was` to `from`, on a ship long enough that its bow swings far as it turns: the arc's centre stays on the spot it lay on, by `mark`, so only the target's own way takes them off it. */
export function carryBeam(beam, was, from, mark) {
  const d = was.distanceTo(mark);
  _b.copy(was).addScaledVector(beam.center, d).sub(from);
  if (d > 1e-6 && _b.lengthSq() > 1e-6) beam.center.copy(_b).normalize();
}

/** The beam stops where it is and rests `timer` seconds. */
export function cancelBeam(beam, timer) {
  beam.mode = 'idle';
  beam.timer = timer;
}

/**
 * Aim the beams `u` (-0.5 to 0.5) of the way across the arc: beam `i` of `n` `(i − (n − 1)/2) × fan` along the sweep
 * from where a single beam would be, so the fan's middle is the single beam.
 */
export function aimFan(beam, spec, u) {
  const n = beam.split;
  for (let i = 0; i < n; i++) beam.aims[i].copy(beam.center).applyAxisAngle(beam.arcAxis, u * beam.arc + (i - (n - 1) / 2) * spec.fan);
}

/** Make the arc axis square to the centre again: a random one when it has come to lie along it. */
function squareAxis(beam, random) {
  beam.arcAxis.addScaledVector(beam.center, -beam.arcAxis.dot(beam.center));
  while (beam.arcAxis.lengthSq() < 1e-6) beam.arcAxis.crossVectors(beam.center, random(_b));
  beam.arcAxis.normalize();
}

/**
 * The arc's centre turns toward `toward` by at most `spec.track / d` radians a second, so a target crossing its line
 * faster than `track` gets away and one drifting slower does not; its axis is then made square to it again.
 */
function track(beam, spec, toward, d, dt, random) {
  const angle = beam.center.angleTo(toward);
  if (angle > 1e-9) {
    _b.crossVectors(beam.center, toward);
    if (_b.lengthSq() < 1e-12) _b.copy(beam.arcAxis); // straight behind it: turn about the arc's own axis
    beam.center.applyAxisAngle(_b.normalize(), Math.min(angle, (spec.track / d) * dt)).normalize();
  }
  squareAxis(beam, random);
}
