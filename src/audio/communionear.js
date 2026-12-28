// When Communion is heard (its sounds: communion.js), by its events and, frame by frame, by where it stands
// (sim/starwakecommunion.js): the breath with the folds' own, the names thicker the longer it holds you and thinner with
// every strip torn, your guns dull till the first is.
import { FRIENDS } from '../sim/starwakecommunion.js';

const BREATH = 6;
/** The names: from so many s in, one every `every` s at first and at the thickest; by the hits, so many voices to each and so loud. */
const NAMES = Object.freeze({ from: 6.4, thick: 15, every: Object.freeze([2.6, 1.15]), voices: Object.freeze([3, 2, 1]), loud: Object.freeze([1, 0.8, 0.6]) });
const DULL = 4; // …s in, your own noise begins to come from behind a wall
const SIDES = Object.freeze([-0.9, 0.75, 0, 0.9, -0.6, 0.35, -0.3]); // where the voices are, one after another
const ID = 'communion'; // what all of it plays of: cut at the third hit

/** `told(ev)`: a 'starwakeCommunion' or a 'starwakeHint' heard; `listen(sim)`, every frame. */
export function createCommunionEar(audio) {
  let breaths = -1, next = 0, said = 0, heard = false;
  return {
    told(ev) {
      if (ev.type === 'starwakeHint') audio.communionHint({ side: 0.9, level: 0.5 });
      else if (ev.what === 'opens') { audio.communionOpens({ of: ID }); [breaths, next, said, heard] = [-1, NAMES.from, 0, true]; }
      else if (ev.what === 'tears') audio.communionTears();
      else if (ev.what === 'light') { audio.cut(ID); audio.communionLight({ of: ID }); }
    },
    listen(sim) {
      const c = sim.starwake?.road.communion, on = Boolean(c) && sim.player.alive && (c.mode === 'turn' || c.mode === 'many');
      audio.setMuffled(on && c.v > DULL && c.hits === 0);
      if (heard && !c?.on) { audio.cut(ID); heard = false; } // (over, or left in the middle of it)
      if (!on) return;
      const n = Math.floor(c.v / BREATH);
      if (n !== breaths && c.v > 2) {
        breaths = n;
        if (c.v % BREATH < 0.5) audio.communionBreath({ of: ID }); // (not in the middle of one)
      }
      if (c.v < next) return;
      const thick = Math.min(1, (c.v - NAMES.from) / (NAMES.thick - NAMES.from)), hits = Math.min(c.hits, NAMES.voices.length - 1);
      audio.communionName((said * 3) % FRIENDS.length, Math.max(1, Math.round(thick * NAMES.voices[hits])), { side: SIDES[said % SIDES.length], near: 0.55 + 0.4 * ((said * 0.618) % 1), level: (0.55 + 0.45 * thick) * NAMES.loud[hits], of: ID });
      said++;
      next = c.v + NAMES.every[0] + (NAMES.every[1] - NAMES.every[0]) * thick * (1 - 0.35 * hits);
    },
  };
}
