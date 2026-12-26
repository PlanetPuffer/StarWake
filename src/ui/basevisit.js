// Your base on a visit between two sectors: the build map alone, over the whole screen, with the run's credits, the hull's
// mending and Take off.
import { mendButton } from './basemodel.js';
import { createBaseMap } from './basemap.js';

/**
 * The screen in `root`: `show(progress, quote)` opens it or draws it again, `progress` the save as the run has it (its base, and in
 * `credits` what can be spent), `quote` what the hull asks (visit.js hullQuote); `hide()`. `onAct(act)` does one act, `{ do: 'mend' }` too;
 * `onLeave()`: Take off, or Esc with nothing left to go back from.
 */
export function createBaseVisit(root, { onAct, onRefused, onLeave }) {
  const map = createBaseMap({ onAct, onRefused, onLeave });
  return {
    get isOpen() { return !root.hidden; },
    show(progress, quote) {
      const opens = root.hidden;
      if (opens) map.reset();
      else map.note();
      root.hidden = false;
      map.show(root, progress, false, { hull: mendButton(quote) });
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
