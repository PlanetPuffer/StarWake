// The loadout screen: how many secondary slots are open, what sits in each, and
// at what level, with each item's numbers at that level. Sandbox rules: every
// item and level is open. The panel edits a draft, kept valid after every edit,
// and hands it back on close; main.js saves and arms it.
import { ITEMS, SECONDARY_IDS, MAX_LEVEL, MIN_LEVEL, statsFor } from '../sim/arsenal.js';
import { MAX_SECONDARY_SLOTS, mergeLoadout } from '../sim/loadout.js';

const round2 = (v) => String(Math.round(v * 100) / 100);
const seconds = (v) => `${round2(v)} s`;

/** The numbers each item shows, in order: [stat key, label, format]. */
const SHOWN = {
  seeker: [['damage', 'Damage', round2], ['lockTime', 'Lock time', seconds]],
  swarm: [['damage', 'Damage per missile', round2], ['targets', 'Targets', round2], ['perTarget', 'Missiles per target', round2]],
  lance: [['damage', 'Damage', round2], ['chargeTime', 'Charge time', seconds], ['range', 'Range', round2]],
  flak: [['damage', 'Damage', round2], ['blast', 'Burst radius', round2]],
  mines: [['damage', 'Damage', round2], ['blast', 'Burst radius', round2], ['maxLive', 'Mines out at once', round2]],
  emp: [['radius', 'Radius', round2], ['stun', 'Stun', seconds]],
};
const COMMON = [['charges', 'Charges', round2], ['recharge', 'Recharge', seconds]];

/** One row per open slot: what is in it, at what level, and its numbers there as [label, text]. */
export function loadoutRows(loadout) {
  return loadout.secondaries.slice(0, loadout.secondarySlots).map((s, slot) => {
    if (!s) return { slot, id: null, level: null, name: 'Empty', stats: [] };
    const st = statsFor(s.id, s.level);
    return {
      slot, id: s.id, level: s.level, name: ITEMS[s.id].name,
      stats: [...SHOWN[s.id], ...COMMON].map(([key, label, fmt]) => [label, fmt(st[key])]),
    };
  });
}

/**
 * One panel edit — `slots` (count `n`), `pick` (item `id` in `slot`, '' for empty) or `level` (`lv` for `slot`) —
 * as closing the panel would save it, so the panel never shows a choice that saving would throw away. The
 * loadout passed in is not changed.
 */
export function editLoadout(loadout, { act, slot, id, n, lv }) {
  const secondaries = loadout.secondaries.slice();
  if (act === 'pick') secondaries[slot] = id ? { id, level: secondaries[slot]?.level ?? MIN_LEVEL } : null;
  else if (act === 'level') secondaries[slot] = { ...secondaries[slot], level: lv };
  return mergeLoadout({ ...loadout, secondarySlots: act === 'slots' ? n : loadout.secondarySlots, secondaries });
}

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

/** `onClose(loadout)` gets the edited (valid) loadout when the panel closes. */
export function createLoadoutPanel(root, { onClose }) {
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

  function render() {
    const scroll = body.scrollTop;
    const focused = body.contains(document.activeElement) ? actionKey(document.activeElement) : null;
    body.replaceChildren();
    el('p', 'loadout-note', body, 'Sandbox: every item and level is open. Changes apply at launch, or at your next respawn once you are flying.');
    const count = el('div', 'loadout-count', body);
    el('span', 'loadout-label', count, 'Secondary slots');
    for (let n = 1; n <= MAX_SECONDARY_SLOTS; n++) {
      button(count, 'seg', String(n), { act: 'slots', n }, { pressed: draft.secondarySlots === n });
    }

    const open = draft.secondaries.slice(0, draft.secondarySlots);
    for (const row of loadoutRows(draft)) {
      const section = el('section', 'loadout-slot', body);
      el('h3', null, section, `Slot ${row.slot + 1} · key ${row.slot + 1}`);
      const cards = el('div', 'loadout-cards', section);
      for (const id of SECONDARY_IDS) {
        const elsewhere = open.findIndex((s, i) => i !== row.slot && s?.id === id);
        const card = button(cards, 'card', '', { act: 'pick', slot: row.slot, id }, { pressed: row.id === id, disabled: elsewhere >= 0 });
        el('span', 'card-name', card, ITEMS[id].name);
        el('span', 'card-blurb', card, elsewhere >= 0 ? `In slot ${elsewhere + 1}` : ITEMS[id].blurb);
      }
      if (row.slot > 0) {
        const empty = button(cards, 'card card-empty', '', { act: 'pick', slot: row.slot, id: '' }, { pressed: row.id === null });
        el('span', 'card-name', empty, 'Empty');
      }
      if (!row.id) continue;
      const levels = el('div', 'loadout-levels', section);
      el('span', 'loadout-label', levels, 'Level');
      for (let lv = MIN_LEVEL; lv <= MAX_LEVEL; lv++) {
        button(levels, 'seg', String(lv), { act: 'level', slot: row.slot, lv }, { pressed: row.level === lv });
      }
      const stats = el('dl', 'loadout-stats', section);
      for (const [label, text] of row.stats) {
        el('dt', null, stats, label);
        el('dd', null, stats, text);
      }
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
    const { slot, id, n, lv } = b.dataset;
    draft = editLoadout(draft, { act, slot: Number(slot), id, n: Number(n), lv: Number(lv) });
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
