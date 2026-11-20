// The hangar: one screen between runs. Credits and the best score at the top; then a card for every ship, upgrade
// track, item and slot, each with what it costs or what it is; Loadout, Reset progress and Launch at the foot.
// Buying goes through main.js, which saves the new progress and refreshes the panel.
import { ITEMS, MAX_LEVEL, MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS } from '../sim/arsenal.js';
import { MAX_MODULE_SLOTS, MAX_SECONDARY_SLOTS } from '../sim/loadout.js';
import { PRICES, SHIPS, SHIP_IDS, TRACKS, TRACK_IDS, priceOf } from '../sim/progress.js';
import { MODULE_KEYS } from '../input/input.js';
import { scoreText } from './hud.js';
import { kindOf, matchupLine } from '../sim/matchups.js';

/** A card's purchase fields: what buying it would cost, whether you can, and the button that says so. */
function offer(progress, purchase, verb) {
  const price = priceOf(progress, purchase);
  if (price === null) return { purchase: null, price: null, affordable: false, action: null, label: 'Max' };
  return { purchase, price, affordable: progress.credits >= price, action: 'buy', label: `${verb} ${price}` };
}

function shipCard(progress, id) {
  const owned = progress.ships.includes(id);
  const chosen = progress.ship === id;
  const base = { key: `ship:${id}`, name: SHIPS[id].name, blurb: SHIPS[id].blurb, level: null, maxLevel: null, owned, chosen };
  if (chosen) return { ...base, purchase: null, price: null, affordable: false, action: null, label: 'Flying' };
  if (owned) return { ...base, purchase: null, price: null, affordable: false, action: 'choose', label: 'Fly this' };
  return { ...base, ...offer(progress, { kind: 'ship', id }, 'Buy') };
}

function trackCard(progress, id) {
  return {
    key: `track:${id}`, name: TRACKS[id].name, blurb: TRACKS[id].blurb, level: progress.tracks[id], maxLevel: MAX_LEVEL,
    owned: true, chosen: false, ...offer(progress, { kind: 'track', id }, 'Upgrade'),
  };
}

function itemCard(progress, id) {
  const level = progress.items[id] ?? null;
  const owned = level !== null;
  return {
    key: `item:${id}`, name: ITEMS[id].name, blurb: ITEMS[id].blurb, level, maxLevel: MAX_LEVEL, owned, chosen: false,
    matchup: matchupLine(kindOf(id)),
    ...(owned ? offer(progress, { kind: 'level', id }, 'Level up') : offer(progress, { kind: 'unlock', id }, 'Unlock')),
  };
}

const SLOT_GROUPS = [
  { group: 'secondary', field: 'secondarySlots', max: MAX_SECONDARY_SLOTS, name: 'Secondary slot', key: (n) => String(n) },
  { group: 'module', field: 'moduleSlots', max: MAX_MODULE_SLOTS, name: 'Module slot', key: (n) => MODULE_KEYS[n - 1].slice(3) },
];

/** One card per slot you can buy: owned, the next one on sale, or a later one waiting for it. */
function slotCards(progress) {
  return SLOT_GROUPS.flatMap(({ group, field, max, name, key }) => {
    const open = progress[field];
    const cards = [];
    for (let n = 2; n <= max; n++) {
      const base = { key: `slot:${group}:${n}`, name: `${name} ${n}`, level: null, maxLevel: null, chosen: false };
      const blurb = `Another ${group} on key ${key(n)}.`;
      if (n <= open) cards.push({ ...base, blurb, owned: true, purchase: null, price: null, affordable: false, action: null, label: 'Owned' });
      else if (n === open + 1) cards.push({ ...base, blurb, owned: false, ...offer(progress, { kind: 'slot', group }, 'Buy') });
      else {
        const price = PRICES.slot[group][n - 2];
        cards.push({ ...base, blurb: `Buy slot ${n - 1} first.`, owned: false, purchase: null, price, affordable: false, action: null, label: `Buy ${price}` });
      }
    }
    return cards;
  });
}

/** The hangar's sections in order, each with its cards as the panel draws them. */
export function hangarSections(progress) {
  const items = (ids) => ids.map((id) => itemCard(progress, id));
  return [
    { title: 'Ships', cards: SHIP_IDS.map((id) => shipCard(progress, id)) },
    { title: 'Upgrades', cards: TRACK_IDS.map((id) => trackCard(progress, id)) },
    { title: 'Primaries', cards: items(PRIMARY_IDS) },
    { title: 'Secondaries', cards: items(SECONDARY_IDS) },
    { title: 'Shields', cards: items(SHIELD_IDS) },
    { title: 'Modules', cards: items(MODULE_IDS) },
    { title: 'Slots', cards: slotCards(progress) },
  ];
}

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};

function button(parent, cls, text, act, extra = {}) {
  const b = el('button', cls, parent, text);
  b.type = 'button';
  b.dataset.act = act;
  Object.assign(b.dataset, extra);
  return b;
}

/**
 * `onBuy(purchase)` and `onChooseShip(id)` ask main.js to change the progress (it then calls `refresh`);
 * `onLoadout`, `onReset` (after the player confirms) and `onLaunch` hand the screen back to it.
 */
export function createHangar(root, { onBuy, onChooseShip, onLoadout, onReset, onLaunch }) {
  let progress = null;
  let cards = new Map(); // key → card, as last drawn
  let confirming = false;

  // The frame is built once; the body and foot are redrawn on each change, keeping the body's scroll and focus.
  const box = el('div', 'hangar-box', root);
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Hangar');
  const head = el('div', 'hangar-head', box);
  el('h2', null, head, 'Hangar');
  const wallet = el('div', 'hangar-wallet', head);
  const body = el('div', 'hangar-body', box);
  const foot = el('div', 'hangar-foot', box);

  function drawFoot() {
    foot.replaceChildren();
    const left = el('div', 'hangar-actions', foot);
    if (confirming) {
      el('span', 'hangar-confirm', left, 'Really reset? Credits, ships and upgrades all go.');
      button(left, 'hangar-yes', 'Yes', 'reset-yes');
      button(left, null, 'No', 'reset-no').focus();
    } else {
      button(left, null, 'Reset progress', 'reset');
      button(left, null, 'Loadout', 'loadout');
    }
    button(foot, 'hangar-launch', 'Launch', 'launch');
  }

  function render() {
    const scroll = body.scrollTop;
    const focusedKey = body.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    wallet.replaceChildren();
    for (const [label, value] of [['Credits', scoreText(progress.credits)], ['Best', scoreText(progress.best)]]) {
      const item = el('span', 'hangar-stat', wallet);
      el('span', 'hangar-stat-label', item, label);
      el('span', 'hangar-stat-value', item, value);
    }
    body.replaceChildren();
    cards = new Map();
    for (const section of hangarSections(progress)) {
      const sectionEl = el('section', 'hangar-section', body);
      el('h3', null, sectionEl, section.title);
      const grid = el('div', 'hangar-cards', sectionEl);
      for (const c of section.cards) {
        cards.set(c.key, c);
        const cardEl = el('div', 'hcard', grid);
        cardEl.classList.toggle('owned', c.owned);
        cardEl.classList.toggle('chosen', c.chosen);
        el('span', 'card-name', cardEl, c.name);
        if (c.maxLevel !== null) el('span', 'card-level', cardEl, c.level === null ? 'Locked' : `Level ${c.level}/${c.maxLevel}`);
        el('span', 'card-blurb', cardEl, c.blurb);
        if (c.matchup) el('span', 'card-matchup', cardEl, c.matchup);
        const b = button(cardEl, 'hcard-buy', c.label, c.action ?? 'none', { key: c.key });
        b.disabled = c.action === null || (c.action === 'buy' && !c.affordable);
      }
    }
    body.scrollTop = scroll;
    if (focusedKey) {
      const again = body.querySelector(`button[data-key="${focusedKey}"]`);
      if (again && !again.disabled) again.focus({ preventScroll: true });
    }
    drawFoot();
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || !root.contains(b) || b.disabled) return;
    const card = cards.get(b.dataset.key);
    switch (b.dataset.act) {
      case 'buy': onBuy(card.purchase); break;
      case 'choose': onChooseShip(card.key.slice('ship:'.length)); break;
      case 'loadout': onLoadout(); break;
      case 'reset': confirming = true; drawFoot(); break;
      case 'reset-no': confirming = false; drawFoot(); break;
      case 'reset-yes': confirming = false; onReset(); break;
      case 'launch': onLaunch(); break;
    }
  });

  return {
    get isOpen() { return !root.hidden; },
    /** Show the hangar for `p` (the player's progress). */
    open(p) {
      progress = p;
      confirming = false;
      render();
      root.hidden = false;
      foot.querySelector('.hangar-launch').focus();
    },
    /** Redraw for changed progress (after a purchase, a ship choice or a reset). */
    refresh(p) {
      progress = p;
      render();
    },
    close() {
      root.hidden = true;
    },
  };
}
