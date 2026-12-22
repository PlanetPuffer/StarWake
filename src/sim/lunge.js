// The leviathan's lunge (the boss offence design, §2): a move of its own, not steered flight. It stops, drawing its body
// up behind it with its nose on one straight line, for its tell; then it strikes down that line. The mind (ai.js
// leviathan) starts and ends it, the world bites with it; this holds its numbers, its line and how it flies.
import { Matrix4, Quaternion, Vector3 } from 'three';

/**
 * A charging leviathan this near its prey (`from`, centre to centre) poises for `tell` seconds, stopping (it loses its
 * speed at `brake` a second) and turning its nose onto its line at up to `turn` radians a second; then it strikes along
 * it at `speed`, for at most `time` or until it is `past` its prey, and flies on at `leave`. A head that reaches them
 * hurts for `damage` (times the damage scale) and shoves them `shove` fast. With all its nodes down it lunges twice in
 * a row, at prey within `again` of where the first left it. It lunges only down a line clear of a body's harm by `clear`.
 */
export const LUNGE = Object.freeze({
  from: 150, tell: 1, brake: 5, turn: 4, speed: 360, time: 1, past: 90, leave: 120, damage: 95, shove: 45, again: 320, clear: 40,
});
/** Its body draws up to this share shorter behind its head through the tell, and springs out again over this long. */
export const GATHER = 0.3, SPRING = 0.25;

const UP = new Vector3(0, 1, 0), ORIGIN = new Vector3();
const _q = new Quaternion(), _m = new Matrix4(), _way = new Vector3(), _up = new Vector3();

/**
 * How far `ship` can strike along `line` from `from` before it would come within `clear` of a body's harm (Infinity:
 * nothing in the way).
 */
export function clearRun(from, line, radius, bodies) {
  let run = Infinity;
  for (const b of bodies) {
    const reach = b.harm + radius + LUNGE.clear, along = _way.copy(b.pos).sub(from).dot(line);
    const off2 = _way.lengthSq() - along * along;
    if (off2 >= reach * reach) continue;
    const half = Math.sqrt(reach * reach - off2);
    if (along + half > 0) run = Math.min(run, Math.max(0, along - half));
  }
  return run;
}

/** Whether a leviathan is in its lunge, the tell or the strike. */
export const lunging = (ai) => ai.mode === 'poise' || ai.mode === 'lunge';

/** How far through its tell a leviathan is, 0 to 1 (1 through the strike): how its jaws are lit. */
export const lungeTell = (ai) => (ai.mode === 'lunge' ? 1 : ai.mode === 'poise' ? 1 - Math.max(0, ai.timer) / LUNGE.tell : 0);

/** The share of its length a leviathan's body stands at now (see GATHER). */
export const drawnUp = (ai) => 1 - GATHER * (ai.gather ?? 0);

/** Where a leviathan poising now comes to a stop, into `out`. */
export const stopsAt = (f, out) => out.copy(f.position).addScaledVector(f.velocity, 1 / LUNGE.brake);

/** Its lunge over, a leviathan flies on along its line no faster than it charges. */
export const leaveLunge = (f, ai) => { f.velocity.copy(ai.line).multiplyScalar(LUNGE.leave); f.boosting = false; };

/**
 * One step of a lunging leviathan's flight `f`, in place of its steered one; its body draws up and springs out as it
 * goes (`ai.gather`), whatever it is doing. False, and `f` left to its steering, when it is not lunging.
 */
export function flyLunge(f, ai, dt) {
  const poised = ai.mode === 'poise';
  ai.gather = poised ? Math.min(1, ai.gather + dt / LUNGE.tell) : Math.max(0, ai.gather - dt / SPRING);
  if (!lunging(ai)) return false;
  _up.copy(UP).applyQuaternion(f.quaternion);
  if (Math.abs(_up.dot(ai.line)) > 0.99) _up.set(1, 0, 0);
  f.quaternion.rotateTowards(_q.setFromRotationMatrix(_m.lookAt(ORIGIN, _way.copy(ai.line), _up)), LUNGE.turn * dt);
  f.boosting = !poised;
  if (poised) f.velocity.multiplyScalar(Math.exp(-LUNGE.brake * dt));
  else f.velocity.copy(ai.line).multiplyScalar(LUNGE.speed);
  f.position.addScaledVector(f.velocity, dt);
  return true;
}
