// The story's last page (sim/voyagewords.js ENDINGS), over the warp tunnel after the last sector, before the next one's
// cards: its title, its few words and one button, which can be pressed once the page has faded in. main.js says when.
import { ENDINGS } from '../sim/voyagewords.js';

/** Until it can be put away (s): it has faded in, and nobody still holds a key from the fight. */
export const READY = 1.5;

/** The page in `root`: `show(end, onDone)` that of ending `end` (voyage.js endOf), `onDone()` once it is put away; `update(dt)` each frame while it shows; `hide()`. */
export function createEndingPage(root) {
  let left = 0, button = null;
  const add = (tag, cls, parent, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    parent.appendChild(e);
    return e;
  };
  const hide = () => {
    root.hidden = true;
    root.replaceChildren();
    button = null;
  };
  return {
    show(end, onDone) {
      const { title, paragraphs } = ENDINGS[end];
      root.replaceChildren();
      root.hidden = false;
      left = READY;
      const page = add('section', 'ending-page', root);
      add('h2', null, page, title);
      for (const text of paragraphs) add('p', null, page, text);
      button = add('button', 'ending-on', page, 'Fly on');
      button.type = 'button';
      button.disabled = true;
      button.addEventListener('click', () => {
        hide();
        onDone();
      });
    },
    update(dt) {
      if (button === null || !button.disabled || (left -= dt) > 0) return;
      button.disabled = false;
      button.focus();
    },
    hide,
    get shown() { return !root.hidden; },
  };
}
