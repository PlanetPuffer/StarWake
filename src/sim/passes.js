// What a shot's follow-on may not take: the next ship of an Arc caster's chain (arc.js) and of a Ricochet gun's bounce
// (ricochet.js) is picked by the gun, not by its shooter's aim, so it is held to what that shooter would fire on. So is
// what a mine goes after (minehunt.js).
import { leftToYou, targetable } from './ai.js';
import { yoursToAnswer } from './parley.js';

/**
 * `passes(shot, from, e)` for `sim`: whether pool shot `shot`, going on from `from`, passes over ship `e`. A body it has
 * struck, and what cannot be hurt (a shut door, a shielded or dark part, a jammed gear, a ring, a sealed hull; you,
 * cloaked or with no hit landing). Yours leave a rival who is yours to answer (asking for quarter, calling you out or
 * holding fire), and in a one on one everyone but that rival; your wing's leave a rival you have terms with, an ace they
 * leave to you, and a fleet battle's capital part, which only you and the bombers break. None crosses a dome that
 * stops its fire. The world hands in `fireStop`, which body a ship is a part of (`oneBody`) and
 * whether no hit lands on you (`unhit`).
 */
export function createPasses(sim, { fireStop, oneBody, unhit }) {
  return function passes(shot, from, e) {
    if (shot.hits?.includes(oneBody(e).id) || !targetable(e) || e.unseen || e.jam > 0) return true;
    if (e.dmg.shield <= 0 && e.dmg.staying?.seal > 0) return true;
    if (shot.owner === 'enemy') {
      if (e === sim.player && unhit()) return true;
    } else if (shot.owner === 'player') {
      if (yoursToAnswer(sim, e) || (sim.parley.single && sim.parley.single.e !== e)) return true;
    } else if (e.terms || leftToYou(e) || e.mount?.host.battle) return true;
    return fireStop(shot.owner, shot.side ?? null, from, e.flight.position) !== null;
  };
}
