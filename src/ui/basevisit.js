// Your base between two sectors, on a visit or before you go and defend it: the build map alone, over the whole screen, with the
// run's credits, the hull's mending, and Take off or Go.
import { mendButton } from './basemodel.js';
import { createBaseMap } from './basemap.js';

/**
 * The screen in `root`: `show(progress, quote, foe)` opens it or draws it again, `progress` the save as the run has it (its base, and in
 * `credits` what can be spent), `quote` what the hull asks (visit.js hullQuote), `foe` what is known of who attacks it (baseattack.js knownOf), or null on a visit; `hide()`. `onAct(act)` does one act, `{ do: 'mend' }` too;
 * `onLeave()`: Take off, or Esc with nothing left to go back from; `onGo(first)`: off to defend it, begun at `first`, 'ground' or 'space', where it is fought in both places.
 */
export function createBaseVisit(root, { onAct, onRefused, onLeave, onGo }) {
  const map = createBaseMap({ onAct, onRefused, onLeave, onGo });
  return {
    show(progress, quote, foe = null) {
      const opens = root.hidden;
      if (opens) map.reset();
      else map.note();
      root.hidden = false;
      map.show(root, progress, false, { hull: mendButton(quote), foe });
      if (opens) map.el.focus({ preventScroll: true });
    },
    /** The keys back to it, wherever the focus went. */
    focus() { if (!map.el.contains(document.activeElement)) map.el.focus({ preventScroll: true }); },
    hide() {
      root.hidden = true;
      root.replaceChildren();
    },
  };
}
