// The ovarch's burst and its stream (the boss offence design, §3). The burst is a wall of acid going out from its sac in
// every direction, in four arcs, one fed by each gland: a gland dead leaves its arc open. The wall lives on the
// ovarch's own mind (`ai.wave`), so each ovarch has its own and a dead one's goes with it. The clock and the tell are its
// mind's (ai.js ovarch); the world sets the wall off and steps it.
import { Quaternion, Vector3 } from 'three';
import { OVARCH_GROWN } from '../gen/shipplan.js';
import { hullPoint, shotRadius } from './boss.js';

/**
 * The burst (its tell and reach set so every ship, the slowest included, boosting straight out from the station as the
 * tell begins is clear: tests/ovarchburst.test.js). The first is due `first` seconds after it arrives (then its phase's `burst` apart), its sac swelling over
 * the last `tell`; then the wall goes out at `speed` to `reach` and is gone, hurting for `damage` (times the damage
 * scale) whoever it crosses in an arc that is fed, with nothing solid between them and the sac.
 */
export const BURST = Object.freeze({ first: 8, tell: 2.5, speed: 220, reach: 347 + OVARCH_GROWN, damage: 77 });
const HIT_SCALE = 0.9; // the wall reaches a ship this far into its radius (as a blast does: world.js)

const _to = new Vector3(), _q = new Quaternion();

/** Where an ovarch's sac is, in the world (into `out`): where its burst goes out from. */
export const sacOf = (ship, out) => hullPoint(ship, out.fromArray(ship.plan.sac), out);

/** Its glands, in the order of the arcs they feed. */
export const glandsOf = (ship) => ship.parts.filter((p) => p.role === 'gland');

/** Which arc the way `dir` (from the sac, in the ovarch's frame) lies in: the one of the gland facing nearest it. */
export function arcOf(normals, dir) {
  let best = 0;
  for (let k = 1; k < normals.length; k++) if (dir.dot(normals[k]) > dir.dot(normals[best])) best = k;
  return best;
}

/** The sac bursts: the wall leaves it, its arcs set by how the ovarch lies now. */
export function startBurst(ship) {
  ship.ai.wave = { r: 0, center: sacOf(ship, new Vector3()), frame: ship.flight.quaternion.clone(), done: false, struck: false };
}

/**
 * The wall a step on. It meets the player once: through an open arc (its gland dead), or with `blocked(from, to)` (a
 * rock or a body between), it passes them by; else `hit(from)`.
 */
export function stepBurst(ship, player, dt, blocked, hit) {
  const wave = ship.ai.wave;
  if (!wave) return;
  wave.r = Math.min(BURST.reach, wave.r + BURST.speed * dt);
  if (!wave.done && player.alive) {
    _to.copy(player.flight.position).sub(wave.center);
    if (_to.length() - shotRadius(player) * HIT_SCALE <= wave.r) {
      wave.done = true;
      _to.applyQuaternion(_q.copy(wave.frame).invert());
      const glands = glandsOf(ship);
      wave.struck = glands[arcOf(glands.map((g) => g.mount.normal), _to)].alive && !blocked(wave.center, player.flight.position);
      if (wave.struck) hit(wave.center);
    }
  }
  if (wave.r >= BURST.reach) ship.ai.wave = null;
}

/** What a step of the stream on the player takes (before the damage scale): `spec.dps`, up to `spec.most` a stream. */
export function streamBite(ai, dt, spec) {
  const amount = Math.max(0, Math.min(spec.dps * dt, spec.most - ai.dealt));
  ai.dealt += amount;
  return amount;
}
