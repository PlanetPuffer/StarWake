// The great missile of the Hegemony's destroyer (the destroyers' design, §5, H3): its cradle under the hull lights, it drops out ahead and below, comes
// round at its mark, and half way there, or 7 s old, opens into six, which follow for a moment and then fly straight on. It flies and opens in the pool of every
// missile (ordnance.js), which knows nothing of its ship: it goes on after that ship's death. Nothing is made a step.
import { Vector3 } from 'three';

/** Each of the six: how fast it flies, how fast it turns and for how long (`steers`, s), its life, its harm, its `size` to a shot, and its `flower`: thrown `wide` out from its own way by `out` s and back on it `back` s later, so that you see six come from one; once it is back, each is where it would have been without it. */
export const PETAL = Object.freeze({ speed: 110, turnRate: 0.6, steers: 1.2, life: 8, damage: 4.5, size: 1.4, flower: Object.freeze({ wide: 32, out: 0.4, back: 0.6 }) });
/** What one of the pool opens into: `count` of `each`, evenly round a cone `cone` radians off its way, `near` from its mark or half way to it, whichever comes first, once it heads within `faces` (a cosine) of where it meets it; or, if nothing else has opened it, `by` s old. */
export const OPENS = Object.freeze({ count: 6, cone: (12 * Math.PI) / 180, near: 250, by: 7, faces: Math.cos(0.35), each: PETAL });
/**
 * Its mark `near` to `far` off as the cradle lights, `light` s before it leaves; then its flight, what a shot must do to bring it down (`skin`) and its harm
 * whole, the six's together. In its ship's frame: `from` where its middle lies as it leaves, and `via` what it makes for first, out from under the hull.
 */
export const GREAT_MISSILE = Object.freeze({
  near: 300, far: 1600, light: 1.2, speed: 90, turnRate: 1, skin: 55, life: 10, damage: PETAL.damage * OPENS.count, size: 6,
  from: Object.freeze([0, -18.5, -24.5]), via: Object.freeze([0, -75, -150]),
});
const OVER = 1e-9, GROWS = 1.5;
const _from = new Vector3(), _via = new Vector3(), _way = new Vector3(), _at = new Vector3();

/** One ship's: `phase` null, 'light' (`t` seconds left) or 'out', while what it sent still comes at someone. */
export const createCradle = () => ({ phase: null, t: 0 });

/** Whether `ship` may light its cradle at `mark` (a flight): near and far enough, on any side, nothing great between it and where the missile turns in, and not flying off faster than what it sends can follow. */
export function cradleFits(ship, mark, io) {
  const from = ship.flight.position, far = from.distanceTo(mark.position);
  return far >= GREAT_MISSILE.near && far <= GREAT_MISSILE.far && arrives(ship.flight, mark) && io.reaches(ship, _via, mark.position); // (_via: as arrives left it)
}

/**
 * Whether the great missile, and then its six, have the way in them to come to `mark`: what they fly in all their lives, opening no sooner than they must, less the
 * way out to `via` and the turn from there, against how far from `via` he is by then, by how fast he draws away along the line between them. One who circles draws away
 * not at all. One who crosses it draws away faster as he goes, half as much again as now over the flight (`GROWS`), though never faster than he flies.
 */
function arrives({ position, quaternion }, mark) {
  const { light, speed, turnRate, from, via } = GREAT_MISSILE, { by, each } = OPENS;
  _from.fromArray(from).applyQuaternion(quaternion).add(position);
  _via.fromArray(via).applyQuaternion(quaternion).add(position);
  _way.copy(_via).sub(_from);
  _at.copy(mark.position).sub(_via);
  const out = _way.length(), turn = _at.angleTo(_way), wide = (turn - Math.sin(turn)) * (speed / turnRate); // (what coming round costs it)
  const far = _at.length(), away = Math.min((GROWS * mark.velocity.dot(_at)) / far, mark.velocity.length());
  return far + away * (light + by + each.life) <= speed * by + each.speed * each.life - out - wide;
}

export function lightCradle(ship, io) {
  const { cradle } = ship.attacks;
  cradle.phase = 'light'; cradle.t = GREAT_MISSILE.light;
  io.lights(ship, _from.fromArray(GREAT_MISSILE.from).applyQuaternion(ship.flight.quaternion).add(ship.flight.position), GREAT_MISSILE.light);
}

/** It over `dt`; true when it is over: nothing left to send it at, or none of it comes at anyone any more. */
export function stepCradle(ship, dt, io) {
  const { cradle } = ship.attacks, { position, quaternion } = ship.flight;
  if (cradle.phase === 'light') {
    cradle.t -= dt;
    if (cradle.t > OVER) return false;
    _from.fromArray(GREAT_MISSILE.from).applyQuaternion(quaternion).add(position);
    _via.fromArray(GREAT_MISSILE.via).applyQuaternion(quaternion).add(position);
    _way.set(0, 0, -GREAT_MISSILE.speed).applyQuaternion(quaternion); // (along the cradle; it turns down and out from there)
    cradle.phase = io.launches(ship, _from, _way, _via) ? 'out' : null;
  } else if (cradle.phase === 'out' && !io.comes(ship)) cradle.phase = null;
  return cradle.phase === null;
}
