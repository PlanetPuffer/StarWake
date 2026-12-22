// The pause screen's Controls section (the key-rebinding design): a button per action naming its key. Click one (or
// press Enter or Space on it) and it waits for a key: the next press binds it, swapping with the action that held
// that key, or is refused with the reason, and the action waits on. Esc, Tab, moving away or clicking it again
// cancels. While open, it takes every key press before the game does (a capture listener on `keys`), so a press
// meant for a binding never flies the ship, and Esc with nothing waiting closes the section. Each change is made
// live (bindings.js setBindings) and handed to `onChange` to be saved. The key that made a binding has its keyup
// swallowed too, so Space or Enter bound to the focused button does not click it back into waiting. Opening puts
// focus on the first action, and closing gives it back to what opened the section.
import { ACTIONS, DEBUG_CODES, currentBindings, defaultBindings, keyLabel, rebind, setBindings } from '../input/bindings.js';

const NOT_BINDABLE = `Not bindable: Ctrl, Alt or Meta, a key pressed with another, Tab, F1–F12, and the debug keys ${DEBUG_CODES.map(keyLabel).join(' ')}. Shift can only slow down. Esc always pauses.`;
const CAPTURE = { capture: true }; // before the game's own listeners (input.js, main.js)
const LABELS = Object.fromEntries(ACTIONS.map((a) => [a.id, a.label]));

function el(tag, cls, parent, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  parent?.appendChild(e);
  return e;
}

/**
 * @param root      the section element, hidden until opened
 * @param keys      where key presses are heard (the window)
 * @param onChange  (bindings) after a rebind or reset, to save them
 * @param onClose   () after Esc with nothing waiting, or Done
 */
export function createControls(root, { keys = window, onChange, onClose }) {
  root.replaceChildren();
  el('p', 'controls-note', root, NOT_BINDABLE);
  const list = el('ul', 'controls-list', root);
  const buttons = new Map();
  for (const a of ACTIONS) {
    const item = el('li', null, list);
    const b = el('button', 'controls-key', item);
    b.setAttribute('type', 'button');
    b.dataset.action = a.id;
    b.addEventListener('click', () => (waiting === a.id ? cancel() : listen(a.id)));
    b.addEventListener('blur', () => {
      if (waiting === a.id) cancel();
    });
    buttons.set(a.id, b);
  }
  const status = el('div', 'controls-status', root);
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  const foot = el('div', 'controls-foot', root);
  const reset = el('button', 'controls-reset', foot, 'Reset to defaults');
  reset.setAttribute('type', 'button');
  const done = el('button', 'controls-done', foot, 'Done');
  done.setAttribute('type', 'button');

  let waiting = null; // the action waiting for a key, or null
  let swallowUp = null; // the code whose keyup is swallowed: it made a binding
  let opener = null; // what had focus when the section opened
  let isOpen = false;

  function draw() {
    const b = currentBindings();
    for (const [id, button] of buttons) {
      const on = waiting === id;
      const key = on ? 'Press a key…' : keyLabel(b[id]);
      button.replaceChildren();
      el('span', 'controls-action', button, LABELS[id]);
      el('span', 'controls-bound', button, key);
      button.setAttribute('aria-label', `${LABELS[id]}: ${key}`);
      button.setAttribute('aria-pressed', String(on));
    }
  }
  const say = (text) => {
    status.textContent = text;
  };

  function listen(id) {
    waiting = id;
    draw();
    say(`Press a key for ${LABELS[id]}, or Esc to cancel.`);
  }
  function cancel() {
    const id = waiting;
    waiting = null;
    draw();
    say(`Cancelled: ${LABELS[id]} stays on ${keyLabel(currentBindings()[id])}.`);
  }
  function commit(bindings, text) {
    setBindings(bindings);
    draw();
    say(text);
    onChange(bindings);
  }

  function onKey(e) {
    if (waiting === null) {
      if (e.code !== 'Escape') return; // the game's, as ever
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) finish();
      return;
    }
    if (e.code === 'Tab') {
      cancel(); // and let focus move on
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'Escape') {
      cancel();
      return;
    }
    swallowUp = e.code;
    const id = waiting;
    const r = rebind(currentBindings(), id, e);
    if (r.refused) {
      say(`${r.refused}. Press another key for ${LABELS[id]}, or Esc to cancel.`);
      return;
    }
    waiting = null;
    const now = `${LABELS[id]}: ${keyLabel(r.bindings[id])}.`;
    commit(r.bindings, r.swapped ? `${now} ${LABELS[r.swapped]} swapped to ${keyLabel(r.bindings[r.swapped])}.` : now);
  }

  function onKeyUp(e) {
    if (e.code !== swallowUp) return;
    swallowUp = null;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  reset.addEventListener('click', () => {
    waiting = null;
    commit(defaultBindings(), 'Every key is back on its default.');
  });
  function finish() {
    const back = opener;
    controls.close();
    onClose(); // shows the opener again, so it can take the focus
    back?.focus();
  }
  done.addEventListener('click', finish);

  const controls = {
    get isOpen() { return isOpen; },
    /** Open, focus on the first action; `from` gets the focus back when Done or Esc closes the section. */
    open(from = null) {
      if (!isOpen) {
        keys.addEventListener('keydown', onKey, CAPTURE);
        keys.addEventListener('keyup', onKeyUp, CAPTURE);
      }
      opener = from;
      swallowUp = null;
      isOpen = true;
      waiting = null;
      draw();
      say('');
      root.hidden = false;
      buttons.get(ACTIONS[0].id).focus();
    },
    /** Close without a word to the caller (the pause screen is going anyway). */
    close() {
      if (isOpen) {
        keys.removeEventListener('keydown', onKey, CAPTURE);
        keys.removeEventListener('keyup', onKeyUp, CAPTURE);
      }
      opener = null;
      isOpen = false;
      waiting = null;
      root.hidden = true;
    },
  };
  root.hidden = true;
  return controls;
}
