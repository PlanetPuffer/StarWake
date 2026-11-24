// The dock: one screen between runs, and over the pause screen mid-run, with a tab per job. Shop (amber) sells
// ships, upgrades, items, consumables and slots, with your ship turning beside the cards. Loadout (cyan) draws your
// ship from above as a blueprint, with a label on each open slot's hardware, the consumable kinds you carry under it
// (fixed mid-run), and the chosen slot's cards and numbers under those.
// Encounters (violet) lists every enemy and structure, ??? until you have destroyed one. The side pane shows the
// chosen one in action (its show: a tiny fight of the game's own sim against your ship, see render/show.js), arrows
// under it to step through its variants (and a boss's phases), and its card below them: what it is, how to beat it
// and where it is found.
// The foot holds your credits and best score, Reset progress (between runs) and Launch, or Resume mid-run. Buying
// and saving go through main.js, which hands the new progress back with `refresh`.
import { CONSUMABLE_IDS, ITEMS } from '../sim/arsenal.js';
import { NEXT_KEY, USE_KEY } from '../input/input.js';
import { SHIPS, armedLoadout, ownedIds, shipStats } from '../sim/progress.js';
import { kindOf, matchupLine } from '../sim/matchups.js';
import { ENCOUNTER_IDS } from '../sim/encounters.js';
import { CLASS_NAMES, encounterFacts } from '../sim/encounterfacts.js';
import { playerLook } from '../gen/playerlook.js';
import { createPreview } from '../render/preview.js';
import { createShowView } from '../render/show.js';
import { encounterVariants } from '../sim/encountervariants.js';
import { hangarSections } from './hangar.js';
import { SLOTTED, consumableSlots, editLoadout, loadoutRows } from './loadout.js';
import { SLOT_GROUPS, blueprintSlots, bossPhases, damageKinds, dockTabs, eliteBadge, encounterHeader, encounterTiles, focusKey, foundLine, stepVariant, variantBar } from './dockmodel.js';
import { scoreText } from './hud.js';

const PIN_GAP = 40;    // px between the centres of labels stacked on one side of the blueprint
const PIN_INSET = 12;  // px from the blueprint's edge to its labels
const CENTRE_PX = 6;   // px either side of the ship's centre line that count as on it
const UNAVAILABLE = {  // what the dock says for each preview status that shows no ship
  none: 'Ship view unavailable: this browser has no WebGL.',
  lost: 'Ship view unavailable: the graphics context was lost.',
};
const SVG = 'http://www.w3.org/2000/svg';

/** A multiplier as the Encounters tab writes it: ×1.5, ×0.75, ×1. */
const times = (m) => `×${m}`;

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
  let carrying = null; // mid-run, the run's consumables as carried now (see consumables.js)
  let selected = { group: 'primary', index: 0 }; // the Loadout tab's chosen slot
  let cards = new Map(); // the shop's cards by key, as last drawn
  let preview = null;    // made on first open, so there is a WebGL context only once the dock is used
  let shownKey = '';     // what the preview shows, so a redraw that changes nothing rebuilds nothing
  let look = null;       // { plan, palette } of the ship as it launches
  let pins = [];         // the blueprint's labels: blueprintSlots entries with their buttons
  let entry = null;      // the Encounters tab's chosen entry (one you have defeated), or null
  let variant = 0;       // which of its variants (encounterVariants) the preview shows
  let phase = 1;         // which of a boss's phases its show is staged in
  let cardEntry = null;  // the entry whose card the pane last drew, so a new one's card starts at its top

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
  const stage = el('div', 'dock-stage', pane); // the preview's box on the Shop and Encounters tabs
  const caption = el('div', 'dock-pane-caption', pane);
  const bar = el('div', 'enc-bar', pane);       // Encounters: the arrows, and the variant shown
  bar.setAttribute('aria-live', 'polite');
  const phases = el('div', 'enc-phases', pane); // Encounters: a boss's phase stepper (empty for anything else)
  const cardBox = el('div', 'enc-card', pane);  // Encounters: the chosen entry's card, scrolling on its own
  const foot = el('div', 'dock-foot', box);
  const sizes = new ResizeObserver(() => fit());

  /** Why the ship can't be shown, or null when it can. */
  const unavailable = () => UNAVAILABLE[preview.status] ?? null;

  /** The preview pane's note, while the ship can't be shown in it. */
  function drawPaneNote() {
    stage.querySelector('.dock-pane-note')?.remove();
    if (unavailable()) el('p', 'dock-pane-note', stage, unavailable());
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
    const key = JSON.stringify(['ship', ship.id, ship.seed, draft]);
    if (key === shownKey) return;
    shownKey = key;
    look = playerLook(ship, draft);
    preview.show(look.plan, look.palette);
  }

  /** The chosen entry's variants (none with no entry). */
  const variantsOf = () => (entry ? encounterVariants(entry, progress.elites) : []);

  /**
   * The chosen entry's show at its current variant and phase (or nothing), against your ship as it would launch:
   * staged afresh only when one of those, the ship or the loadout changed.
   */
  function updateShow() {
    const id = entry, shown = variantsOf()[variant], ship = shipStats(progress);
    const key = JSON.stringify(['show', id, shown?.key ?? null, phase, ship, draft]);
    if (key === shownKey) return;
    shownKey = key;
    const staging = { id, variant: shown, phase, ship, loadout: draft, tuning };
    if (shown) preview.play((compile) => createShowView({ ...staging, compile }));
    else preview.clear();
  }

  /** How many of `id` you have destroyed. */
  const defeatedCount = (id) => (Object.hasOwn(progress.defeated, id) ? progress.defeated[id] : 0);

  /** The Shop pane's caption: your ship's name. (On Encounters the variant bar speaks for the pane.) */
  const captionText = () => `${SHIPS[progress.ship].name} · as it launches`;

  /** The variant bar: the chosen entry and the variant shown, with arrows either side when it has several. */
  function drawBar() {
    bar.replaceChildren();
    const variants = variantsOf();
    const arrow = (text, dir, label) => button(bar, 'enc-step', text, { act: 'variant', dir }).setAttribute('aria-label', label);
    if (variants.length > 1) arrow('‹', '-1', 'Previous variant');
    el('span', 'enc-variant', bar, entry ? variantBar(encounterFacts(entry).name, variants, variant) : 'Nothing destroyed yet');
    if (variants.length > 1) arrow('›', '1', 'Next variant');
  }

  /** Under the bar, for a boss: a button per phase its show can be staged in, the one shown pressed. */
  function drawPhases() {
    phases.replaceChildren();
    const list = entry ? bossPhases(entry) : [];
    if (!list.length) return;
    el('span', 'enc-phases-label', phases, 'Phase');
    for (const n of list) {
      const b = button(phases, 'enc-phase', String(n), { act: 'phase', phase: String(n) }, { pressed: n === phase });
      b.setAttribute('aria-label', `Phase ${n}`);
    }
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
        if (c.held !== undefined) el('span', 'card-level', cardEl, `Held: ${c.held}`);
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

  /** A layer-by-layer list of what each kind of damage does to it: green for strong, red for weak. */
  function drawWeaknesses(parent, weaknesses) {
    const kinds = damageKinds();
    const nameOf = (kind) => kinds.find((k) => k.kind === kind).name;
    const list = el('div', 'enc-weak', parent);
    for (const { layer, hits } of weaknesses) {
      const row = el('div', 'enc-layer', list);
      el('span', 'enc-layer-name', row, layer === 'shield' ? 'Shield' : CLASS_NAMES[layer]);
      const kinds = el('span', 'enc-hits', row);
      for (const h of hits) {
        const hit = el('span', `enc-hit${h.effect ? ` ${h.effect}` : ''}`, kinds, `${nameOf(h.kind)} ${times(h.multiplier)}`);
      }
    }
    const legend = el('div', 'enc-kinds', parent);
    for (const k of kinds) {
      const line = el('p', 'enc-kind', legend);
      el('span', 'enc-kind-name', line, k.name);
      el('span', null, line, k.weapons.join(', '));
    }
  }

  /** The chosen entry: what it is, how many you have destroyed, its weaknesses, numbers, where it is found and a tip. */
  function drawEntry(f) {
    const card = el('section', 'enc-entry', cardBox);
    const title = el('div', 'enc-title', card);
    el('h3', null, title, f.name);
    el('span', 'enc-destroyed', title, `Destroyed ${times(defeatedCount(f.id))}`);
    const traits = el('div', 'enc-traits', card);
    for (const t of f.traits) el('span', 'enc-trait', traits, t);
    if (f.color) {
      const chip = el('span', 'enc-color', traits, `${f.color.name} lights · ${f.color.meaning}`);
      chip.style.setProperty('--type', `#${f.color.hex.toString(16).padStart(6, '0')}`);
    }
    const elite = eliteBadge(f, progress.elites);
    if (elite) el('span', 'enc-trait enc-elite', traits, elite.badge);
    el('p', 'enc-desc', card, f.description);
    el('h4', null, card, 'Weaknesses');
    drawWeaknesses(card, f.weaknesses);
    const stats = el('div', 'enc-stats', card);
    for (const [label, value] of [['Hull (base)', f.hull], ['Shield (base)', f.shield], ['Points', f.points]]) {
      const stat = el('span', 'dock-stat', stats);
      el('span', 'dock-stat-label', stat, label);
      el('span', 'enc-stat-value', stat, String(value));
    }
    el('h4', null, card, 'Found');
    el('p', 'enc-desc', card, foundLine(f));
    el('p', 'enc-tip', card, `Tip: ${f.tip}`);
    if (elite) {
      el('h4', null, card, 'Elites');
      el('p', 'enc-desc', card, elite.carries);
      el('p', 'enc-tip', card, `Tip: ${elite.tip}`);
    }
    if (!f.parts.length) return;
    el('h4', null, card, 'Parts');
    for (const p of f.parts) {
      const part = el('div', 'enc-part', card);
      el('span', 'enc-part-name', part, p.name);
      el('p', 'enc-desc', part, p.description);
      if (p.weaknesses.length) drawWeaknesses(part, p.weaknesses); // a ringfort's ring has none
    }
  }

  /**
   * The Encounters tab: in the body how many you have defeated and a tile for each (??? until you have); in the pane
   * the variant bar and the chosen one's card, which keeps its scroll unless the entry changed.
   */
  function drawEncounters() {
    const head = el('div', 'enc-head', body);
    el('span', 'enc-count', head, encounterHeader(progress.defeated));
    if (!entry) el('span', 'dock-note', head, 'Destroy an enemy or a structure to add it here.');
    for (const section of encounterTiles(progress.defeated)) {
      const sectionEl = el('section', 'dock-section', body);
      el('h3', null, sectionEl, section.title);
      const grid = el('div', 'enc-tiles', sectionEl);
      for (const t of section.tiles) {
        if (t.locked) {
          button(grid, 'enc-tile locked', t.label, { act: 'none' }, { disabled: true });
          continue;
        }
        const b = button(grid, 'enc-tile', '', { act: 'entry', id: t.id }, { pressed: t.id === entry });
        el('span', 'enc-tile-name', b, t.label);
        el('span', 'enc-tile-count', b, times(t.count));
      }
    }
    drawBar();
    drawPhases();
    const cardScroll = cardBox.scrollTop;
    cardBox.replaceChildren();
    if (entry) drawEntry(encounterFacts(entry));
    cardBox.scrollTop = entry === cardEntry ? cardScroll : 0;
    cardEntry = entry;
  }

  /** The Consumables row under the blueprint: a button per kind slot, which mid-run only shows what the run carries. */
  function drawKinds(kinds) {
    const sectionEl = el('section', 'dock-section', body);
    el('h3', null, sectionEl, midRun ? 'Consumables · carried this run' : `Consumables · ${USE_KEY.slice(3)} uses, ${NEXT_KEY.slice(3)} switches`);
    const grid = el('div', 'dock-cards', sectionEl);
    for (const k of kinds) {
      const on = selected.group === 'consumable' && selected.index === k.slot;
      const b = button(grid, 'card', '', { act: 'slot', group: 'consumable', index: String(k.slot) }, { pressed: on, disabled: midRun });
      el('span', 'card-name', b, k.name);
      if (k.note) el('span', 'card-level', b, k.note);
    }
  }

  /** The chosen kind slot: a card per consumable with how many you hold (one in another kind slot is disabled), and Empty. */
  function drawKind(kind) {
    const sectionEl = el('section', 'dock-section dock-slot', body);
    el('h3', null, sectionEl, `Consumable ${kind.slot + 1}`);
    const grid = el('div', 'dock-cards', sectionEl);
    for (const id of CONSUMABLE_IDS) {
      const elsewhere = draft.consumables.findIndex((c, i) => i !== kind.slot && c === id);
      const card = button(grid, 'card', '', { act: 'pick', group: 'consumable', slot: String(kind.slot), id }, { pressed: kind.id === id, disabled: elsewhere >= 0 });
      el('span', 'card-name', card, ITEMS[id].name);
      el('span', 'card-level', card, `Held: ${progress.stock[id] ?? 0}`);
      el('span', 'card-blurb', card, elsewhere >= 0 ? `In consumable ${elsewhere + 1}` : ITEMS[id].blurb);
    }
    const empty = button(grid, 'card card-empty', '', { act: 'pick', group: 'consumable', slot: String(kind.slot), id: '' }, { pressed: kind.id === null });
    el('span', 'card-name', empty, 'Empty');
  }

  function drawLoadout() {
    const ship = shipStats(progress);
    const rows = loadoutRows(draft, tuning, ship);
    const kinds = consumableSlots(draft, progress, ship, midRun ? carrying : null);
    const valid = selected.group === 'consumable'
      ? !midRun && selected.index < kinds.length
      : rows.some((r) => r.group === selected.group && r.slot === selected.index);
    if (!valid) selected = { group: 'primary', index: 0 };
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
    drawKinds(kinds);
    if (selected.group === 'consumable') drawKind(kinds[selected.index]);
    else drawSlot(rows.find((r) => r.group === selected.group && r.slot === selected.index));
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

  /**
   * Each tab: what it draws in the body, whether the preview is in the side pane (else in the body's blueprint), how
   * the preview draws, and what it shows (your ship, or the chosen entry).
   */
  const TABS = {
    shop: { draw: drawShop, pane: true, view: 'turn', update: updateLook },
    loadout: { draw: drawLoadout, pane: false, view: 'blueprint', update: updateLook },
    encounters: { draw: drawEncounters, pane: true, view: 'turn', update: updateShow },
  };

  /** Put the preview in this tab's box, turning in the side pane or drawn in the Loadout tab's blueprint. */
  function placePreview() {
    const t = TABS[tab];
    const host = t.pane ? stage : body.querySelector('.dock-blueprint');
    host.prepend(preview.canvas);
    sizes.disconnect();
    sizes.observe(host);
    fit();
    if (t.view === 'turn') preview.start();
    else preview.stop();
  }

  /**
   * The entry the Encounters tab opens on: the one chosen before, while you have defeated it, else the first you have;
   * at the variant shown before, while it has one there, else its first.
   */
  function chooseEntry() {
    if (!entry || defeatedCount(entry) === 0) {
      entry = ENCOUNTER_IDS.find((id) => defeatedCount(id) > 0) ?? null;
      variant = 0;
      phase = 1;
    }
    if (variant >= variantsOf().length) variant = 0;
  }

  function render() {
    const scroll = body.scrollTop;
    const focused = root.contains(document.activeElement) && document.activeElement.dataset?.act ? focusKey(document.activeElement.dataset) : null;
    const tabChanged = box.dataset.tab !== tab;
    box.dataset.tab = tab;
    const t = TABS[tab];
    if (tab === 'encounters') chooseEntry();
    pane.hidden = !t.pane;
    caption.textContent = captionText();
    drawPaneNote();
    drawTabs();
    preview.setView(t.view);
    t.update();
    body.replaceChildren();
    t.draw();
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
      case 'entry':
        entry = d.id;
        variant = 0;
        phase = 1;
        render(); // its card is drawn in the pane, so the tiles stay where they are
        break;
      case 'variant':
        variant = stepVariant(variant, variantsOf().length, Number(d.dir));
        render();
        break;
      case 'phase':
        phase = Number(d.phase);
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

  // Arrow keys step through the variants while the focus is on an arrow (the redraw keeps it there).
  bar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const n = variantsOf().length;
    if (n < 2) return;
    e.preventDefault();
    variant = stepVariant(variant, n, e.key === 'ArrowRight' ? 1 : -1);
    render();
  });

  return {
    get isOpen() { return !root.hidden; },
    /**
     * Show the dock on `tab` for `p` (the player's progress) with `loadout`; `midRun` from the pause screen, with what
     * the run carries now (`carrying`).
     */
    open({ progress: p, loadout, midRun: m, tab: t, carrying: c = null }) {
      progress = p;
      draft = armedLoadout(p, loadout);
      midRun = m;
      carrying = c;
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
      preview?.clear(); // a show is disposed of, not left waiting; the next open draws afresh
      shownKey = '';
      sizes.disconnect();
    },
  };
}
