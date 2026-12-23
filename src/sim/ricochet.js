// The Ricochet gun's bounces (docs/superpowers/specs/2026-12-07-new-primaries-design.md §3): a slug with a bounce left
// that strikes a ship, a rock or the ground glances off and flies on, at a share of its weight, into a foe of its
// shooter near by. It is the same pool slot sent a new way, any shooter's. No draw: the mirror of its flight and the
// nearest foe by an exact rule (broadphase.js nearestFoe).
import { Vector3 } from 'three';
import { leadTarget } from './ai.js';
import { nearestFoe } from './broadphase.js';

const CLEAR = 0.1; // it starts this far off what it glanced off, so its next step does not meet that again
const _at = new Vector3(), _n = new Vector3(), _way = new Vector3(), _to = new Vector3(), _lead = new Vector3();

/**
 * The bounces in `sim`: `bounce(slug, at, normal, solid)` sends pool shot `slug` on from `at`, where it met a surface
 * whose outward `normal` (any length) that is. `solid`: a rock or the ground, which it cannot fly back through, so only
 * a foe on the near side of its surface is taken; a ship it has struck is in its `hits` and nothing of it is met again.
 * The world hands in its foes (`foesFor`), what a bounce passes over (`passes`, see passes.js) and `emit`.
 */
export function createRicochet(sim, { foesFor, passes, emit }) {
  let shot = null, solid = false, speed = 0;

  /** Where to send the slug to meet `e`: its lead point at the slug's speed, else where it is. */
  const aimAt = (e) => leadTarget(_at, e.flight.position, e.flight.velocity, speed, _lead) ?? e.flight.position;

  /** Outside the cone about the slug's mirrored way, or met only through the solid it glanced off, or not to be taken. */
  function skip(e) {
    _to.copy(e.flight.position).sub(_at);
    if (_to.dot(_way) < shot.bounce.cos * _to.length()) return true;
    if (solid && _to.copy(aimAt(e)).sub(_at).dot(_n) <= 0) return true;
    return passes(shot, _at, e);
  }

  return function bounce(b, at, normal, isSolid) {
    shot = b;
    solid = isSolid;
    _at.copy(at);
    _n.copy(normal).normalize();
    speed = b.vel.length();
    _way.copy(b.vel).divideScalar(speed);
    const into = _way.dot(_n);
    if (into < 0) _way.addScaledVector(_n, -2 * into); // the mirror of its flight; met from inside, it flies on as it was
    const next = nearestFoe(foesFor(b.owner, b.side), _at, b.bounce.reach, skip);
    if (next !== null) {
      _way.copy(aimAt(next)).sub(_at).normalize();
    }
    sim.projectiles.bounce(b, _at);
    b.pos.copy(_at).addScaledVector(_n, CLEAR);
    b.prev.copy(b.pos);
    b.vel.copy(_way).multiplyScalar(speed);
    b.damage *= b.bounce.share;
    b.pierce = 1;
    b.life = b.bounce.life;
    b.bounces--;
    b.clearOf = null; // and may strike the hull it left
    emit({ type: 'ricochet', owner: b.owner, pos: _at.clone(), found: next !== null });
    shot = null;
  };
}
