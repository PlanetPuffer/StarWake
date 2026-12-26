// The Arc caster's leaps (docs/superpowers/specs/2026-12-07-new-primaries-design.md §1): a bolt that hurts a ship
// leaps on to the nearest foe of its shooter within reach of that ship, then from that one to the next, each leap
// dealing a share of the one before, all at once in the step of the hit. Any shooter's: yours, a wingman's, an enemy's.
// No draw: the nearest by an exact rule (broadphase.js nearestFoe).
import { Vector3 } from 'three';
import { hullEntry } from './boss.js';
import { nearestFoe } from './broadphase.js';

const _from = new Vector3(), _to = new Vector3(), _back = new Vector3(), _way = new Vector3();

/**
 * The leaps in `sim`: `leap(bolt, struck)` carries pool bolt `bolt`'s chain on from ship `struck`. The world hands in
 * its foes (`foesFor`), `hurt`, which body a ship is a part of (`oneBody`), what a leap passes over
 * (`passes`, see passes.js), who is credited (`credit`) and `emit`.
 */
export function createArc(sim, { foesFor, hurt, oneBody, passes, credit, emit }) {
  let bolt = null;
  const skip = (e) => passes(bolt, _from, e);

  return function leap(b, struck) {
    bolt = b;
    _from.copy(struck.flight.position);
    let share = 1;
    const seed = b.serial * 8; // the look's: each leap's own shape (see render/jagarcs.js)
    for (let k = 0; k < b.leaps; k++) {
      const next = nearestFoe(foesFor(b.owner, b.side), _from, b.leap, skip); // asked each time: a kill may bring a ship in
      if (next === null) break;
      share *= b.falloff;
      b.hits.push(oneBody(next).id);
      _to.copy(next.flight.position);
      _back.copy(_from).sub(_to).normalize();
      emit({ type: 'arc', owner: b.owner, seed: seed + k, from: _from.clone(), to: _to.clone() });
      hurt(next, b.damage * share, hullEntry(next, _from) ?? _to.clone(), _back, credit(b.owner), b.damageKind, b.source, 1, false, _way.copy(_to).sub(_from));
      _from.copy(_to);
    }
    bolt = null;
  };
}
