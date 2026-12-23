// The Arc caster's leaps (docs/superpowers/specs/2026-12-07-new-primaries-design.md §1): a bolt that hurts a ship
// leaps on to the nearest foe of its shooter within reach of that ship, then from that one to the next, each leap
// dealing a share of the one before, all at once in the step of the hit. Any shooter's: yours, a wingman's, an enemy's.
// No draw: the nearest by an exact rule (broadphase.js nearestFoe).
import { Vector3 } from 'three';
import { leftToYou, targetable } from './ai.js';
import { nearestFoe } from './broadphase.js';
import { yoursToAnswer } from './parley.js';

const _from = new Vector3(), _to = new Vector3(), _back = new Vector3();

/**
 * The leaps in `sim`: `leap(bolt, struck)` carries pool bolt `bolt`'s chain on from ship `struck`. The world hands in
 * its foes (`foesFor`), `hurt`, `domeStop`, which body a ship is a part of (`oneBody`), what passes nothing on
 * (`wall`), whether no hit lands on you (`unhit`), who is credited (`credit`) and `emit`.
 */
export function createArc(sim, { foesFor, hurt, domeStop, oneBody, wall, unhit, credit, emit }) {
  let bolt = null;

  /**
   * What a leap passes over: a body this bolt has struck, and what cannot be hurt (a shut door, a shielded or dark
   * part, a jammed gear, a ring, a sealed hull; you, cloaked or with no hit landing). Yours leave a rival who is yours
   * to answer (asking for quarter, calling you out or holding fire), and in a one on one everyone but that rival; your
   * wing's leave a rival you have terms with, an ace they leave to you, and a fleet battle's capital part, which only
   * you and the bombers break. Neither crosses your side's dome.
   */
  function passes(e) {
    if (bolt.hits.includes(oneBody(e).id) || !targetable(e) || e.unseen || e.jam > 0 || wall(e)) return true;
    if (e.dmg.shield <= 0 && e.dmg.staying?.seal > 0) return true;
    if (bolt.owner === 'enemy') return e === sim.player && unhit();
    if (bolt.owner === 'player') {
      if (yoursToAnswer(sim, e) || (sim.parley.single && sim.parley.single.e !== e)) return true;
    } else if (e.terms || leftToYou(e) || e.mount?.host.battle) return true;
    return domeStop(_from, e.flight.position) !== null;
  }

  return function leap(b, struck) {
    bolt = b;
    _from.copy(struck.flight.position);
    let share = 1;
    const seed = b.serial * 8; // the look's: each leap's own shape (see render/jagarcs.js)
    for (let k = 0; k < b.leaps; k++) {
      const next = nearestFoe(foesFor(b.owner, b.side), _from, b.leap, passes); // asked each time: a kill may bring a ship in
      if (next === null) break;
      share *= b.falloff;
      b.hits.push(oneBody(next).id);
      _to.copy(next.flight.position);
      _back.copy(_from).sub(_to).normalize();
      emit({ type: 'arc', owner: b.owner, seed: seed + k, from: _from.clone(), to: _to.clone() });
      hurt(next, b.damage * share, _to.clone(), _back, credit(b.owner), b.damageKind, b.source);
      _from.copy(_to);
    }
    bolt = null;
  };
}
