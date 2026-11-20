// The loadout screen: the primary, how many secondary and module slots are open,
// what sits in each, the shield, and every item's level, with each item's numbers
// at that level as the ship gets them (the pulse blasters and the shields follow
// the tuning panel). Sandbox rules: every item and level is open. The panel edits
// a draft, kept valid after every edit, and hands it back on close; main.js saves
// and arms it.
import { ITEMS, MAX_LEVEL, MIN_LEVEL, MODULE_IDS, PRIMARY_IDS, SECONDARY_IDS, SHIELD_IDS, statsFor } from '../sim/arsenal.js';
import { MAX_MODULE_SLOTS, MAX_SECONDARY_SLOTS, mergeLoadout } from '../sim/loadout.js';
import { createPrimary, primaryShot } from '../sim/guns.js';
import { shieldFor } from '../sim/modules.js';
import { MODULE_KEYS } from '../input/input.js';

const round2 = (v) => String(Math.round(v * 100) / 100);
const seconds = (v) => `${round2(v)} s`;
const perSecond = (v) => `${round2(v)} /s`;
const times = (v) => `×${round2(v)}`;

/** The numbers each item shows, in order: [key into its numbers (see numbersOf), label, format]. */
const CHARGES = [['charges', 'Charges', round2], ['recharge', 'Recharge', seconds]];
const SHIELD = [['capacity', 'Capacity', round2], ['regenDelay', 'Recharge delay', seconds], ['regenRate', 'Recharge rate', perSecond]];
const TIMED = [['duration', 'Duration', seconds], ['cooldown', 'Cooldown', seconds]];
const SHOWN = {
  pulse: [['rate', 'Fire rate', perSecond], ['damage', 'Damage', round2]],
  scatter: [['rate', 'Fire rate', perSecond], ['damage', 'Damage per pellet', round2], ['pellets', 'Pellets', round2], ['range', 'Range', round2]],
  rail: [['rate', 'Fire rate', perSecond], ['damage', 'Damage', round2], ['pierce', 'Pierces', round2]],
  seeker: [['damage', 'Damage', round2], ['lockTime', 'Lock time', seconds], ...CHARGES],
  swarm: [['damage', 'Damage per missile', round2], ['targets', 'Targets', round2], ['perTarget', 'Missiles per target', round2], ...CHARGES],
  lance: [['damage', 'Damage', round2], ['chargeTime', 'Charge time', seconds], ['range', 'Range', round2], ...CHARGES],
  flak: [['damage', 'Damage', round2], ['blast', 'Burst radius', round2], ...CHARGES],
  mines: [['damage', 'Damage', round2], ['blast', 'Burst radius', round2], ['maxLive', 'Mines out at once', round2], ...CHARGES],
  emp: [['radius', 'Radius', round2], ['stun', 'Stun', seconds], ...CHARGES],
  standard: SHIELD,
  rapid: SHIELD,
  bulwark: SHIELD,
  nova: [...SHIELD, ['novaDamage', 'Shockwave damage', round2], ['novaRadius', 'Shockwave radius', round2]],
  cloak: TIMED,
  repair: [['amount', 'Hull restored', round2], ['duration', 'Over', seconds], ['cooldown', 'Cooldown', seconds]],
  overdrive: [...TIMED, ['rateMul', 'Fire rate', times], ['damageMul', 'Damage', times]],
  drone: [...TIMED, ['damage', 'Damage', round2], ['fireRate', 'Fire rate', perSecond]],
};

/** An item's numbers as the ship gets them: a primary's shot and a shield at `tuning`, anything else as catalogued. */
function numbersOf(group, item, tuning) {
  if (group === 'primary') {
    const shot = primaryShot(createPrimary(item.id, item.level), tuning);
    return { ...shot, rate: 1 / shot.period, range: shot.speed * shot.life };
  }
  if (group === 'shield') return shieldFor(item, tuning);
  return statsFor(item.id, item.level);
}

function row(group, slot, item, tuning) {
  if (!item) return { group, slot, id: null, level: null, name: 'Empty', stats: [] };
  const n = numbersOf(group, item, tuning);
  return { group, slot, id: item.id, level: item.level, name: ITEMS[item.id].name, stats: SHOWN[item.id].map(([key, label, fmt]) => [label, fmt(n[key])]) };
}

/**
 * The panel's rows in order — the primary, each open secondary slot, the shield, each open module slot — with what
 * is in each, at what level, and its numbers there at `tuning` as [label, text].
 */
export function loadoutRows(loadout, tuning) {
  return [
    row('primary', 0, loadout.primary, tuning),
    ...loadout.secondaries.slice(0, loadout.secondarySlots).map((s, slot) => row('secondary', slot, s, tuning)),
    row('shield', 0, loadout.shield, tuning),
    ...loadout.modules.slice(0, loadout.moduleSlots).map((m, slot) => row('module', slot, m, tuning)),
  ];
}

/** The slotted groups: the loadout's list of slots and its count of open ones. */
const SLOTTED = { secondary: ['secondaries', 'secondarySlots'], module: ['modules', 'moduleSlots'] };

/**
 * One panel edit — `slots` (count `n` of the secondary or module `group`), `pick` (item `id` for `group`'s `slot`,
 * '' for empty) or `level` (`lv` for `group`'s `slot`) — as closing the panel would save it, so the panel never
 * shows a choice that saving would throw away. A pick keeps the level already set there. The loadout passed in is
 * not changed.
 */
export function editLoadout(loadout, { act, group, slot, id, n, lv }) {
  const next = { ...loadout, secondaries: loadout.secondaries.slice(), modules: loadout.modules.slice() };
  const [list, count] = SLOTTED[group] ?? [];
  if (act === 'slots') {
    next[count] = n;
    return mergeLoadout(next);
  }
  const current = list ? next[list][slot] : loadout[group];
  const edited = act === 'pick' ? (id ? { id, level: current?.level ?? MIN_LEVEL } : null) : { ...current, level: lv };
  if (list) next[list][slot] = edited;
  else next[group] = edited;
  return mergeLoadout(next);
}

const keyName = (slot) => MODULE_KEYS[slot].slice(3);

/**
 * How the panel shows each group: its cards, each slot's title, and for the slotted groups the slot-count row,
 * the first slot that may be empty, and what a card already in another open slot says instead of its blurb.
 */
const GROUPS = {
  primary: { ids: PRIMARY_IDS, title: () => 'Primary · left mouse' },
  secondary: {
    ids: SECONDARY_IDS, title: (slot) => `Slot ${slot + 1} · key ${slot + 1}`,
    count: ['Secondary slots', MAX_SECONDARY_SLOTS], emptyFrom: 1, taken: (slot) => `In slot ${slot + 1}`,
  },
  shield: { ids: SHIELD_IDS, title: () => 'Shield' },
  module: {
    ids: MODULE_IDS, title: (slot) => `Module ${slot + 1} · key ${keyName(slot)}`,
    count: ['Module slots', MAX_MODULE_SLOTS], emptyFrom: 0, taken: (slot) => `On key ${keyName(slot)}`,
  },
};

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};

function button(parent, cls, text, data, { pressed = false, disabled = false } = {}) {
  const b = el('button', cls, parent, text);
  b.type = 'button';
  for (const [k, v] of Object.entries(data)) b.dataset[k] = v;
  b.setAttribute('aria-pressed', String(pressed));
  b.disabled = disabled;
  return b;
}

/** What a button does, as one string, so the same button can be found again after a re-render. */
const actionKey = (b) => JSON.stringify(b.dataset);

/**
 * `onClose(loadout)` gets the edited (valid) loadout when the panel closes. `tuning` is the live tuning, so the
 * numbers shown are the ones the ship will fly with.
 */
export function createLoadoutPanel(root, { onClose, tuning }) {
  let draft = null;

  // The frame is built once; only the body is rebuilt on each change, so its
  // scroll position and the focused button survive the edit.
  const box = el('div', 'loadout-box', root);
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-label', 'Loadout');
  const head = el('div', 'loadout-head', box);
  el('h2', null, head, 'Loadout');
  button(head, 'loadout-close', '×', { act: 'close' }).setAttribute('aria-label', 'Close');
  const body = el('div', 'loadout-body', box);
  const foot = el('div', 'loadout-foot', box);
  const done = button(foot, 'loadout-done', 'Done', { act: 'close' });

  function slotCount(group) {
    const [label, max] = GROUPS[group].count;
    const open = draft[SLOTTED[group][1]];
    const count = el('div', 'loadout-count', body);
    el('span', 'loadout-label', count, label);
    for (let n = 1; n <= max; n++) button(count, 'seg', String(n), { act: 'slots', group, n }, { pressed: open === n });
  }

  /** One slot: a card per item (one already in another open slot of the group is disabled), its level and numbers. */
  function section(row) {
    const { group, slot } = row;
    const g = GROUPS[group];
    const others = g.count ? draft[SLOTTED[group][0]].slice(0, draft[SLOTTED[group][1]]) : [];
    const sectionEl = el('section', 'loadout-slot', body);
    el('h3', null, sectionEl, g.title(slot));
    const cards = el('div', 'loadout-cards', sectionEl);
    for (const id of g.ids) {
      const elsewhere = others.findIndex((s, i) => i !== slot && s?.id === id);
      const card = button(cards, 'card', '', { act: 'pick', group, slot, id }, { pressed: row.id === id, disabled: elsewhere >= 0 });
      el('span', 'card-name', card, ITEMS[id].name);
      el('span', 'card-blurb', card, elsewhere >= 0 ? g.taken(elsewhere) : ITEMS[id].blurb);
    }
    if (g.count && slot >= g.emptyFrom) {
      const empty = button(cards, 'card card-empty', '', { act: 'pick', group, slot, id: '' }, { pressed: row.id === null });
      el('span', 'card-name', empty, 'Empty');
    }
    if (!row.id) return;
    const levels = el('div', 'loadout-levels', sectionEl);
    el('span', 'loadout-label', levels, 'Level');
    for (let lv = MIN_LEVEL; lv <= MAX_LEVEL; lv++) {
      button(levels, 'seg', String(lv), { act: 'level', group, slot, lv }, { pressed: row.level === lv });
    }
    const stats = el('dl', 'loadout-stats', sectionEl);
    for (const [label, text] of row.stats) {
      el('dt', null, stats, label);
      el('dd', null, stats, text);
    }
  }

  function render() {
    const scroll = body.scrollTop;
    const focused = body.contains(document.activeElement) ? actionKey(document.activeElement) : null;
    body.replaceChildren();
    el('p', 'loadout-note', body, 'Sandbox: every item and level is open. Changes apply at launch, or at your next respawn once you are flying.');
    let shownGroup = null;
    for (const row of loadoutRows(draft, tuning)) {
      // A slotted group opens with its slot-count row.
      if (row.group !== shownGroup) {
        shownGroup = row.group;
        if (GROUPS[row.group].count) slotCount(row.group);
      }
      section(row);
    }
    body.scrollTop = scroll;
    if (focused) [...body.querySelectorAll('button')].find((b) => actionKey(b) === focused && !b.disabled)?.focus({ preventScroll: true });
  }

  root.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || !root.contains(b) || b.disabled) return;
    const { act } = b.dataset;
    if (act === 'close') {
      api.close();
      return;
    }
    const { group, slot, id, n, lv } = b.dataset;
    draft = editLoadout(draft, { act, group, slot: Number(slot), id, n: Number(n), lv: Number(lv) });
    render();
  });

  const api = {
    get isOpen() { return !root.hidden; },
    /** Show the panel editing a copy of `loadout`. */
    open(loadout) {
      draft = mergeLoadout(loadout);
      render();
      root.hidden = false;
      done.focus();
    },
    close() {
      if (root.hidden) return;
      root.hidden = true;
      onClose(draft);
    },
  };
  return api;
}
