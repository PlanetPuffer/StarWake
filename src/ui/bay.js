// The bay panel: the dock aboard your side's capital (see the landing design), in the dock's look, set to one side so
// the view out of the bay shows behind it while the fight goes on. Repair and Rearm with their prices, Loadout (the
// dock's Loadout tab, for a refit), a card per other ship you own to change to, the fight's strip (the enemies left,
// your allies out, and in a fleet battle both capitals' hull bars), the credits, and Launch; closing it launches too, and so does its clock running out (landing.js BAY_TIME). It is built once and
// updated in place every frame from landing.js bayModel, so a button keeps its focus. Esc is main.js's: it pauses, as
// it does in flight.
import { scoreText } from './hud.js';
import { SIDES } from '../sim/sides.js';
import { clockText } from './dockmodel.js';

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

/** A capital's hull bar on the strip: its side's name and its hull's percent (never 0% while the bar stands). */
const barText = ({ side, hull }) => `${SIDES[side]?.short ?? side} capital ${Math.max(hull > 0 ? 1 : 0, Math.round(100 * hull))}%`;

/** The strip's line: the enemies left and your allies out, and in a fleet battle both hull bars, yours first. */
const stripText = ({ enemies, allies, battle = null }) => `${count(enemies, 'enemy', 'enemies')} left · ${count(allies, 'ally', 'allies')} out${
  battle ? ` · ${barText(battle.ours)} · ${barText(battle.theirs)}` : ''}`;

/**
 * `onRepair()`, `onRearm()`, `onSwap(id)` (change to ship `id`) and `onLaunch()` ask main.js to act; it then hands the
 * panel the new model with `update`. `onLoadout()` asks for the dock's Loadout tab, where a refit is made.
 */
export function createBay(root, { onRepair, onRearm, onLoadout, onSwap, onLaunch }) {
  const box = el('div', 'dock-box bay-box', root);
  box.dataset.tab = 'bay';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Hangar bay');
  const head = el('div', 'dock-head', box);
  el('h2', null, head, 'Hangar bay');
  const close = button(head, 'bay-close', '×', 'close');
  close.setAttribute('aria-label', 'Close the dock and launch');
  const clock = el('div', 'bay-clock', box); // the bay's clock: the time before it launches you (not read out each second)
  const strip = el('div', 'bay-strip', box);
  strip.setAttribute('aria-live', 'polite');
  const jobs = el('div', 'bay-jobs', box);
  const repair = button(jobs, 'card bay-job', '', 'repair');
  const rearm = button(jobs, 'card bay-job', '', 'rearm');
  button(jobs, 'card bay-job', 'Loadout · refit for free', 'loadout');
  const ships = el('div', 'bay-jobs bay-ships', box); // a card per other ship you own, made as the model first names them
  el('p', 'dock-note', box, 'The fight goes on while you are aboard. Rearm restocks your consumables from your stock for free. What you refit comes aboard empty: Rearm fills it. A change of ship launches it fully armed.');
  const foot = el('div', 'dock-foot', box);
  const wallet = el('div', 'dock-wallet bay-wallet', foot);
  const launch = button(foot, 'dock-launch', 'Launch', 'launch');

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || !root.contains(b) || b.disabled) return;
    const act = b.dataset.act;
    if (act === 'repair') onRepair();
    else if (act === 'rearm') onRearm();
    else if (act === 'loadout') onLoadout();
    else if (act === 'swap') onSwap(b.dataset.ship);
    else onLaunch(); // Launch, or closing the dock
  });

  /**
   * Put `model` (landing.js bayModel) on the panel, in place; the strip, read out as it changes, only when it does. The
   * ship cards are made again only when the ships named change, so a card keeps its focus; a focus on a card made
   * again or disabled (a change of ship) goes to Launch.
   */
  function update(model) {
    const onCard = ships.contains(document.activeElement);
    const time = clockText(model.timeLeft);
    if (clock.textContent !== time) clock.textContent = time;
    const line = stripText(model.strip);
    if (strip.textContent !== line) strip.textContent = line;
    repair.textContent = model.repair.label;
    repair.disabled = model.repair.disabled;
    rearm.textContent = model.rearm.label;
    rearm.disabled = model.rearm.disabled;
    if ([...ships.children].map((c) => c.dataset.ship).join() !== model.ships.map((s) => s.id).join()) {
      ships.replaceChildren();
      for (const s of model.ships) button(ships, 'card bay-job', '', 'swap').dataset.ship = s.id;
    }
    const cards = [...ships.children];
    model.ships.forEach((s, i) => {
      cards[i].textContent = s.label;
      cards[i].disabled = s.disabled;
    });
    if (onCard && (!ships.contains(document.activeElement) || document.activeElement.disabled)) launch.focus();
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
