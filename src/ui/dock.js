// The dock: one screen between runs, and over the pause screen mid-run, with a tab per job. Shop (amber) sells
// ships, upgrades, items and slots, with your ship turning beside the cards. Loadout (cyan) draws your ship from
// above as a blueprint, with a label on each open slot's hardware, and the chosen slot's cards and numbers under it.
// The foot holds your credits and best score, Reset progress (between runs) and Launch, or Resume mid-run. Buying
// and saving go through main.js, which hands the new progress back with `refresh`.
import { ITEMS } from '../sim/arsenal.js';
import { SHIPS, armedLoadout, ownedIds, shipStats } from '../sim/progress.js';
import { kindOf, matchupLine } from '../sim/matchups.js';
import { playerLook } from '../gen/playerlook.js';
import { createPreview } from '../render/preview.js';
import { hangarSections } from './hangar.js';
import { SLOTTED, editLoadout, loadoutRows } from './loadout.js';
import { SLOT_GROUPS, blueprintSlots, dockTabs, focusKey } from './dockmodel.js';
import { scoreText } from './hud.js';

const PIN_GAP = 40;    // px between the centres of labels stacked on one side of the blueprint
const PIN_INSET = 12;  // px from the blueprint's edge to its labels
const CENTRE_PX = 6;   // px either side of the ship's centre line that count as on it
const UNAVAILABLE = {  // what the dock says for each preview status that shows no ship
  none: 'Ship view unavailable: this browser has no WebGL.',
  lost: 'Ship view unavailable: the graphics context was lost.',
};
const SVG = 'http://www.w3.org/2000/svg';

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};

const svg = (tag, parent, attrs) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent.appendChild(e);
  return e;
};

function button(parent, cls, text, data, { pressed = null, disabled = false } = {}) {
  const b = el('button', cls, parent, text);
  b.type = 'button';
  Object.assign(b.dataset, data);
  if (pressed !== null) b.setAttribute('aria-pressed', String(pressed));
  b.disabled = disabled;
  return b;
}

/**
 * `tuning` is the live tuning, so the numbers shown are the ones the ship flies with. `onBuy(purchase)`,
 * `onChooseShip(id)` and `onReset()` (after the player confirms) ask main.js to change the progress; it then calls
 * `refresh`. `onLoadout(loadout)` gets the re-armed loadout after every slot pick. `onLaunch()` starts a run and
 * `onResume()` flies on mid-run. Esc is main.js's: mid-run it goes back to the pause screen.
 */
export function createDock(root, { tuning, onBuy, onChooseShip, onReset, onLaunch, onResume, onLoadout }) {
  let progress = null, draft = null, midRun = false, tab = 'shop', confirming = false;
  let selected = { group: 'primary', index: 0 }; // the Loadout tab's chosen slot
  let cards = new Map(); // the shop's cards by key, as last drawn
  let preview = null;    // made on first open, so there is a WebGL context only once the dock is used
  let shownKey = '';     // what the preview shows, so a redraw that changes nothing rebuilds nothing
  let look = null;       // { plan, palette } of the ship as it launches
  let pins = [];         // the blueprint's labels: blueprintSlots entries with their buttons

  // The frame is built once; the tabs, body and foot are redrawn on each change, keeping scroll and focus.
  const box = el('div', 'dock-box', root);
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Dock');
  const head = el('div', 'dock-head', box);
  el('h2', null, head, 'Dock');
  const tabBar = el('div', 'dock-tabs', head);
  tabBar.setAttribute('role', 'tablist');
  const main = el('div', 'dock-main', box);
  const body = el('div', 'dock-body', main);
  body.setAttribute('role', 'tabpanel');
  const pane = el('div', 'dock-pane', main);
  const caption = el('div', 'dock-pane-caption', pane);
  const foot = el('div', 'dock-foot', box);
  const sizes = new ResizeObserver(() => fit());

  /** Why the ship can't be shown, or null when it can. */
  const unavailable = () => UNAVAILABLE[preview.status] ?? null;

  /** The preview pane's note, while the ship can't be shown in it. */
  function drawPaneNote() {
    pane.querySelector('.dock-pane-note')?.remove();
    if (unavailable()) el('p', 'dock-pane-note', pane, unavailable());
  }

  function drawTabs() {
    tabBar.replaceChildren();
    for (const t of dockTabs({ midRun })) {
      const b = button(tabBar, 'dock-tab', t.label, { act: 'tab', tab: t.id }, { disabled: t.disabled });
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(t.id === tab));
      b.tabIndex = t.id === tab ? 0 : -1;
    }
  }

  function drawFoot() {
    foot.replaceChildren();
    const wallet = el('div', 'dock-wallet', foot);
    for (const [label, value] of [['Credits', scoreText(progress.credits)], ['Best', scoreText(progress.best)]]) {
      const item = el('span', 'dock-stat', wallet);
      el('span', 'dock-stat-label', item, label);
      el('span', 'dock-stat-value', item, value);
    }
    const actions = el('div', 'dock-actions', foot);
    if (!midRun && confirming) {
      el('span', 'dock-confirm', actions, 'Really reset? Credits, ships and upgrades all go. Encounters are kept.');
      button(actions, 'dock-yes', 'Yes', { act: 'reset-yes' });
      button(actions, null, 'No', { act: 'reset-no' }).focus();
    } else if (!midRun) {
      button(actions, null, 'Reset progress', { act: 'reset' });
    }
    button(foot, 'dock-launch', midRun ? 'Resume' : 'Launch', { act: midRun ? 'resume' : 'launch' });
  }

  /** The ship as it would launch, rebuilt in the preview only when it changed. */
  function updateLook() {
    const ship = shipStats(progress);
    const key = JSON.stringify([ship.id, ship.seed, draft]);
    if (key === shownKey) return;
    shownKey = key;
    look = playerLook(ship, draft);
    preview.show(look.plan, look.palette);
  }

  function drawShop() {
    cards = new Map();
    for (const section of hangarSections(progress)) {
      const sectionEl = el('section', 'dock-section', body);
      el('h3', null, sectionEl, section.title);
      const grid = el('div', 'dock-cards', sectionEl);
      for (const c of section.cards) {
        cards.set(c.key, c);
        const cardEl = el('div', 'hcard', grid);
        cardEl.classList.toggle('owned', c.owned);
        cardEl.classList.toggle('chosen', c.chosen);
        const top = el('div', 'card-top', cardEl); // the price up front, on the button that pays it
        el('span', 'card-name', top, c.name);
        const b = button(top, 'hcard-buy', c.label, { act: c.action ?? 'none', key: c.key });
        b.disabled = c.action === null || (c.action === 'buy' && !c.affordable);
        if (c.maxLevel !== null) el('span', 'card-level', cardEl, c.level === null ? 'Locked' : `Level ${c.level}/${c.maxLevel}`);
        el('span', 'card-blurb', cardEl, c.blurb);
        if (c.matchup) el('span', 'card-matchup', cardEl, c.matchup);
      }
    }
  }

  /** The chosen slot: a card per owned item (one already in another open slot of the group is disabled), and the numbers of the one picked. */
  function drawSlot(row) {
    const { group, slot } = row;
    const g = SLOT_GROUPS[group];
    const [list, count] = SLOTTED[group] ?? [];
    const others = list ? draft[list].slice(0, draft[count]) : [];
    const sectionEl = el('section', 'dock-section dock-slot', body);
    el('h3', null, sectionEl, g.title(slot));
    const grid = el('div', 'dock-cards', sectionEl);
    for (const id of ownedIds(progress, group)) {
      const elsewhere = others.findIndex((s, i) => i !== slot && s?.id === id);
      const card = button(grid, 'card', '', { act: 'pick', group, slot: String(slot), id }, { pressed: row.id === id, disabled: elsewhere >= 0 });
      el('span', 'card-name', card, ITEMS[id].name);
      el('span', 'card-level', card, `Level ${progress.items[id]}`);
      el('span', 'card-blurb', card, elsewhere >= 0 ? g.taken(elsewhere) : ITEMS[id].blurb);
      const line = matchupLine(kindOf(id));
      if (line) el('span', 'card-matchup', card, line);
    }
    if (list && slot >= g.emptyFrom) {
      const empty = button(grid, 'card card-empty', '', { act: 'pick', group, slot: String(slot), id: '' }, { pressed: row.id === null });
      el('span', 'card-name', empty, 'Empty');
    }
    if (!row.id) return;
    const stats = el('dl', 'dock-stats', sectionEl);
    for (const [label, text] of row.stats) {
      el('dt', null, stats, label);
      el('dd', null, stats, text);
    }
  }

  function drawLoadout() {
    const ship = shipStats(progress);
    const rows = loadoutRows(draft, tuning, ship);
    if (!rows.some((r) => r.group === selected.group && r.slot === selected.index)) selected = { group: 'primary', index: 0 };
    el('p', 'dock-note', body, midRun
      ? 'Pick a slot on your ship to change what is in it. Changes apply at the next sector.'
      : 'Pick a slot on your ship to change what is in it: the items you own. Unlock and level them up in the Shop.');
    const blueprint = el('div', 'dock-blueprint', body);
    svg('svg', blueprint, { class: 'dock-leads', 'aria-hidden': 'true' });
    if (unavailable()) el('p', 'dock-blueprint-note', blueprint, unavailable());
    pins = blueprintSlots(draft, look.plan, tuning, ship).map((s) => {
      const on = s.group === selected.group && s.index === selected.index;
      const b = button(blueprint, 'dock-pin', '', { act: 'slot', group: s.group, index: String(s.index) }, { pressed: on });
      el('span', 'pin-title', b, s.title);
      el('span', 'pin-name', b, s.name);
      return { ...s, on, button: b };
    });
    drawSlot(rows.find((r) => r.group === selected.group && r.slot === selected.index));
  }

  /**
   * Pin the blueprint's labels: each in a column at the blueprint's left or right edge (the side its hardware is
   * on; one on the centre line goes to the emptier side), stacked without overlapping in the order of their
   * hardware down the ship, with a lead line to the hardware. A label with nowhere to point (no WebGL) still
   * stacks in the left column, so every slot stays one click away.
   */
  function placePins() {
    const blueprint = body.querySelector('.dock-blueprint');
    if (!blueprint) return;
    const leads = blueprint.querySelector('.dock-leads');
    leads.replaceChildren();
    const w = blueprint.clientWidth, h = blueprint.clientHeight;
    const { offsetLeft: ox, offsetTop: oy } = preview.canvas; // the ship is drawn between the label columns
    const at = preview.project(pins.map((p) => p.anchor ?? [0, 0, 0])).map((q) => q && [q[0] + ox, q[1] + oy]);
    const sides = { left: [], right: [] };
    const middle = [];
    pins.forEach((p, i) => {
      p.at = p.anchor ? at[i] : null;
      if (!p.at) sides.left.push(p);
      else if (p.at[0] < w / 2 - CENTRE_PX) sides.left.push(p);
      else if (p.at[0] > w / 2 + CENTRE_PX) sides.right.push(p);
      else middle.push(p);
    });
    middle.sort((a, b) => a.at[1] - b.at[1]);
    for (const p of middle) (sides.left.length <= sides.right.length ? sides.left : sides.right).push(p);
    for (const [side, list] of Object.entries(sides)) {
      list.sort((a, b) => (a.at?.[1] ?? Infinity) - (b.at?.[1] ?? Infinity));
      const ys = [];
      let prev = -Infinity;
      for (const p of list) {
        const y = Math.max(p.at?.[1] ?? -Infinity, prev + PIN_GAP, PIN_GAP / 2);
        ys.push(y);
        prev = y;
      }
      const over = prev - (h - PIN_GAP / 2);
      list.forEach((p, k) => {
        const y = over > 0 ? ys[k] - over : ys[k];
        p.button.style.top = `${y}px`;
        p.button.classList.toggle('right', side === 'right');
        if (!p.at) return;
        const edge = side === 'left' ? PIN_INSET + p.button.offsetWidth + 4 : w - PIN_INSET - p.button.offsetWidth - 4;
        const cls = p.on ? 'on' : '';
        svg('polyline', leads, { points: `${edge},${y} ${(edge + p.at[0]) / 2},${y} ${p.at[0]},${p.at[1]}`, class: cls });
        svg('circle', leads, { cx: p.at[0], cy: p.at[1], r: 3, class: cls });
      });
    }
  }

  /** Size the preview to the room its box gives it, then re-pin the labels over it. */
  function fit() {
    if (!preview?.canvas.parentElement || root.hidden) return;
    preview.resize(preview.canvas.clientWidth, preview.canvas.clientHeight);
    if (tab === 'loadout') placePins();
  }

  /** Put the preview in this tab's box: turning in the side pane on the Shop, the blueprint on Loadout. */
  function placePreview() {
    const host = tab === 'shop' ? pane : body.querySelector('.dock-blueprint');
    host.prepend(preview.canvas);
    sizes.disconnect();
    sizes.observe(host);
    fit();
    if (tab === 'shop') preview.start();
    else preview.stop();
  }

  function render() {
    const scroll = body.scrollTop;
    const focused = root.contains(document.activeElement) && document.activeElement.dataset?.act ? focusKey(document.activeElement.dataset) : null;
    const tabChanged = box.dataset.tab !== tab;
    box.dataset.tab = tab;
    pane.hidden = tab !== 'shop';
    caption.textContent = `${SHIPS[progress.ship].name} · as it launches`;
    drawPaneNote();
    drawTabs();
    preview.setView(tab === 'shop' ? 'turn' : 'blueprint');
    updateLook();
    body.replaceChildren();
    if (tab === 'shop') drawShop();
    else drawLoadout();
    drawFoot();
    placePreview();
    body.scrollTop = tabChanged ? 0 : scroll;
    if (focused) [...root.querySelectorAll('button')].find((b) => focusKey(b.dataset) === focused && !b.disabled)?.focus({ preventScroll: true });
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || !root.contains(b) || b.disabled) return;
    const d = b.dataset;
    switch (d.act) {
      case 'tab':
        if (d.tab === tab) break;
        tab = d.tab;
        confirming = false;
        render();
        break;
      case 'buy': onBuy(cards.get(d.key).purchase); break;
      case 'choose': onChooseShip(d.key.slice('ship:'.length)); break;
      case 'slot':
        selected = { group: d.group, index: Number(d.index) };
        render();
        break;
      case 'pick':
        draft = armedLoadout(progress, editLoadout(draft, { group: d.group, slot: Number(d.slot), id: d.id }));
        onLoadout(draft);
        render();
        break;
      case 'reset': confirming = true; drawFoot(); break;
      case 'reset-no': confirming = false; drawFoot(); break;
      case 'reset-yes': confirming = false; onReset(); break;
      case 'launch': onLaunch(); break;
      case 'resume': onResume(); break;
    }
  });

  // Arrow keys move between the open tabs, as a tab bar does.
  tabBar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const open = [...tabBar.querySelectorAll('[role="tab"]:not(:disabled)')];
    const i = open.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    tab = open[(i + (e.key === 'ArrowRight' ? 1 : -1) + open.length) % open.length].dataset.tab;
    confirming = false;
    render();
    tabBar.querySelector(`[data-tab="${tab}"]`).focus();
  });

  return {
    get isOpen() { return !root.hidden; },
    /** Show the dock on `tab` for `p` (the player's progress) with `loadout`; `midRun` from the pause screen. */
    open({ progress: p, loadout, midRun: m, tab: t }) {
      progress = p;
      draft = armedLoadout(p, loadout);
      midRun = m;
      tab = t;
      confirming = false;
      selected = { group: 'primary', index: 0 };
      preview ??= createPreview({ onChange: () => { if (!root.hidden) render(); } }); // a lost or restored context redraws the notes and labels
      root.hidden = false; // shown before drawing, so the preview has a size
      render();
      foot.querySelector('.dock-launch').focus();
    },
    /** Redraw for changed progress and loadout (after a purchase, a ship choice or a reset). */
    refresh(p, loadout) {
      progress = p;
      draft = armedLoadout(p, loadout);
      render();
    },
    close() {
      root.hidden = true;
      preview?.stop();
      sizes.disconnect();
    },
  };
}
