// The end of the road, the second half of the last duel (the boss design, "The end of the road, round by round"): five
// rounds, each a slice of its hull and never a time. A round opens with a breath, each larger than the one before
// (starwakebreath.js), and goes on with the great attacks written here; it ends as its slice is gone, once what is under
// way has been flown to its end. A slice that lasts longer than its attacks gets two others and the breath again, so a
// weak gun has a longer fight and never a stuck one. starwakefight.js flies the ship and does what is asked here.
import { createAgain } from './starwakeagain.js';
import { createBreath } from './starwakebreath.js';
import { createCommunion } from './starwakecommunion.js';
import { LAST as LAST_PASS } from './starwakegreat.js';
import { createStars } from './starwakestars.js';
import { BOSSES } from './starwakewindow.js';
import { createWarmth } from './starwakewarm.js';

/** The first half of its hull is the duel as it is; from `from` on, the rounds: each down `to` that share, and its great attacks after the breath. */
export const ROUNDS = Object.freeze({
  from: 0.5,
  each: Object.freeze([
    Object.freeze({ to: 0.41, does: Object.freeze(['plain', 'dash']) }),
    Object.freeze({ to: 0.32, does: Object.freeze(['bursts', 'warm']) }),
    Object.freeze({ to: 0.23, does: Object.freeze(['again', 'communion']) }),
    Object.freeze({ to: 0.14, does: Object.freeze(['charges', 'dash']) }),
    Object.freeze({ to: 0.04, does: Object.freeze(['opens', 'opens']) }),
  ]),
});
/** Seconds of its guns and answers between two of its great attacks, and before the first of a round; and how long it waits for the moment for a dash. */
export const RESTS = Object.freeze({ between: 2, first: 1, dash: 9 });
const LAST = ROUNDS.each.length - 1;
/** From round AGAIN_FROM on, one that lasts has your violet self again, if none flies. Round HELD has Communion, once in the fight: it is not over before that has been. */
const AGAIN_FROM = 2, HELD = 2, OTHERS = ['plain', 'bursts', 'charges', 'dash', 'warm'];

/**
 * `{ round (-1 before the first), now (the attack under way, or null), breath, stars, warm, again, communion, twin (your violet self while it flies, or null) }`. `step(dt, share, may)`: `share` of its hull left, `may` whether one may begin; what begins, or null: 'breath', a constellation's kind, 'dash', 'warm', 'again' or 'communion'.
 */
export function createRounds(rng, before = false) {
  const breath = createBreath(), stars = createStars(), warm = createWarmth(), again = createAgain(), communion = createCommunion(rng.fork('communion')), swaps = rng.chance(0.5); // (A and B change places in some fights)
  let next = 0, rests = 0, extra = [], waited = 0, began = false, last = null; // (the last begun but for a breath)
  const windows = [...BOSSES]; // two of them in each fight, in turn
  windows.splice(rng.fork('the window').int(0, windows.length - 1), 1);
  if (swaps) windows.reverse();
  let opened = 0;
  const named = (what) => (swaps && what === 'bursts' ? 'charges' : swaps && what === 'charges' ? 'bursts' : what);
  const due = (share) => { let r = -1; if (share <= ROUNDS.from) { r = 0; while (r < LAST && share <= ROUNDS.each[r].to) r++; } return r > HELD && !communion.done ? HELD : r; };
  const s = {
    breath, stars, warm, again, communion, windows, twin: null, round: -1, now: null,
    get on() { return s.round >= 0; },
    /** It is to dash, and has not begun to. */
    get dashes() { return s.now === 'dash' && !began; },
    /** Its sign, a breath or Communion is under way: it fires nothing, changes no gun and answers nothing. */
    get quiet() { return breath.busy || stars.signs || communion.on; },
    /** It answers nothing, changes no gun and its light does not fire: that, or the cold, or your violet self on its way. */
    get holds() { return s.quiet || warm.on || again.busy; },
    /** What of its great attacks is in the air, but for a dash. */
    get busy() { return breath.busy || stars.busy || warm.on || again.busy || communion.on; },
    begin(what, you) {
      s.now = what;
      if (what !== 'breath') last = what;
      waited = 0;
      began = false;
      if (what === 'breath') {
        breath.begin(s.round);
        if (s.round === LAST) stars.begin('plain', turnOf(), you);
      } else if (what === 'warm') warm.begin();
      else if (what === 'again') again.begin();
      else if (what === 'communion') communion.begin(before);
      else if (what !== 'dash') stars.begin(what, turnOf(), you, what === 'opens' ? windows[opened++ % windows.length] : null);
    },
    /** `dashes`: whether a dash is under way. */
    step(dt, share, may, dashes, you) {
      if (s.now !== null) {
        waited += dt;
        began ||= dashes;
        if (s.now === 'dash' ? !(began ? !dashes : waited > RESTS.dash) : s.busy) return null;
        s.now = null;
        rests = RESTS.between;
      }
      const round = due(share);
      if (round < 0) return null;
      if (round !== s.round) {
        s.round = round;
        next = 0;
        extra = [];
        rests = Math.min(rests, RESTS.first);
      }
      if ((rests -= dt) > 0 || !may) return null;
      const list = ROUNDS.each[round].does;
      if (next > list.length && extra.length === 0) extra = others(round);
      if (next > list.length + extra.length) { next = 0; extra = []; }
      let what = next === 0 ? 'breath' : next <= list.length ? named(list[next - 1]) : extra[next - 1 - list.length];
      if (what === 'again' && s.twin !== null) what = rng.pick(OTHERS.filter((w) => w !== last)); // one of you at a time
      next++;
      if (share <= LAST_PASS.at + 1e-6 && !communion.done) what = 'communion'; // it is owed before the last pass
      else if (what === 'communion' && communion.done) return null;
      s.begin(what, you);
      return what;
    },
    end() { breath.end(); stars.end(); warm.end(); again.end(); communion.end(); s.now = null; },
  };
  const turnOf = () => rng.range(0, 2 * Math.PI);
  /** Two more for a slice that lasts, neither the one just done nor the same twice. */
  function others(round) {
    const pool = OTHERS.filter((w) => w !== last);
    const first = round >= AGAIN_FROM && s.twin === null && last !== 'again' ? 'again' : rng.pick(pool);
    return [first, rng.pick(pool.filter((w) => w !== first))];
  }
  return s;
}
