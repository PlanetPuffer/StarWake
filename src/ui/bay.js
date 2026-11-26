// The bay panel: the dock aboard your side's capital (see the landing design), in the dock's look, set to one side so
// the view out of the bay shows behind it while the fight goes on. Repair and Rearm with their prices, the fight's
// strip (the enemies left and your allies out), the credits, and Launch; closing it launches too. It is built once and
// updated in place every frame from landing.js bayModel, so a button keeps its focus. Esc is main.js's: it pauses, as
// it does in flight.
import { scoreText } from './hud.js';

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};

function button(parent, cls, text, act) {
  const b = el('button', cls, parent, text);
  b.type = 'button';
  b.dataset.act = act;
  return b;
}

/** `n` of a thing, in words: "5 enemies", "1 enemy", "no enemies". */
const count = (n, one, many) => (n === 0 ? `no ${many}` : `${n} ${n === 1 ? one : many}`);

/** The strip's line: the enemies left and your allies out. */
const stripText = ({ enemies, allies }) => `${count(enemies, 'enemy', 'enemies')} left · ${count(allies, 'ally', 'allies')} out`;

/** `onRepair()`, `onRearm()` and `onLaunch()` ask main.js to act; it then hands the panel the new model with `update`. */
export function createBay(root, { onRepair, onRearm, onLaunch }) {
  const box = el('div', 'dock-box bay-box', root);
  box.dataset.tab = 'bay';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Hangar bay');
  const head = el('div', 'dock-head', box);
  el('h2', null, head, 'Hangar bay');
  const close = button(head, 'bay-close', '×', 'close');
  close.setAttribute('aria-label', 'Close the dock and launch');
  const strip = el('div', 'bay-strip', box);
  strip.setAttribute('aria-live', 'polite');
  const jobs = el('div', 'bay-jobs', box);
  const repair = button(jobs, 'card bay-job', '', 'repair');
  const rearm = button(jobs, 'card bay-job', '', 'rearm');
  el('p', 'dock-note', box, 'The fight goes on while you are aboard. Rearm restocks your consumables from your stock for free.');
  const foot = el('div', 'dock-foot', box);
  const wallet = el('div', 'dock-wallet bay-wallet', foot);
  const launch = button(foot, 'dock-launch', 'Launch', 'launch');

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || !root.contains(b) || b.disabled) return;
    if (b.dataset.act === 'repair') onRepair();
    else if (b.dataset.act === 'rearm') onRearm();
    else onLaunch(); // Launch, or closing the dock
  });

  /** Put `model` (landing.js bayModel) on the panel, in place; the strip, read out as it changes, only when it does. */
  function update(model) {
    const line = stripText(model.strip);
    if (strip.textContent !== line) strip.textContent = line;
    repair.textContent = model.repair.label;
    repair.disabled = model.repair.disabled;
    rearm.textContent = model.rearm.label;
    rearm.disabled = model.rearm.disabled;
    wallet.textContent = `Credits ${scoreText(model.wallet)}`;
  }

  return {
    get isOpen() { return !root.hidden; },
    /** Show the panel with `model`, Launch focused. */
    open(model) {
      update(model);
      root.hidden = false;
      launch.focus();
    },
    update,
    close() {
      root.hidden = true;
    },
  };
}
