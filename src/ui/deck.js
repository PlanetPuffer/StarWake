// The flight deck (the HUD design §2, "one deck"): one strip under your ship holding your shield, hull and boost and
// everything you can use, with the line over it (the mouse lock's notice, else your kit's notes) and, beside the aim
// ring, a tick for each shot of the picked secondary. A tile is built when the kit or a binding changes and written only
// when what it says does; its box is measured when it or the window changes size, never per frame.
import {
  CONSUMABLE_ICONS, LOW_SHARE, MODULE_ICONS, SECONDARY_ICONS, SUPPLY_FLASH, capText, darkMark, gaugeText, gunTiles, moduleTiles, packPips,
  rackMarks, secsText, supplyTiles, volleyPips, warmthOf,
} from './deckmodel.js';
import { keyText } from '../input/bindings.js';
import { setAttr, setHidden, setText } from './write.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** A mouse with its right button filled: the button that fires the picked secondary. */
const MOUSE = [
  { d: 'M6 .8C2.9.8.9 3 .9 6v5c0 3 2 5.2 5.1 5.2s5.1-2.2 5.1-5.2V6c0-3-2-5.2-5.1-5.2Z', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.4' },
  { d: 'M6.3 1.2C9 1.3 10.8 3.2 10.8 6v1.6H6.3Z', fill: 'currentColor' },
];

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  parent.appendChild(e);
  return e;
};
const picture = (cls, parent, viewBox, ...paths) => {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', cls);
  svg.setAttribute('viewBox', viewBox);
  for (const attrs of paths) {
    const path = document.createElementNS(SVG_NS, 'path');
    for (const [k, v] of Object.entries(attrs)) path.setAttribute(k, v);
    svg.appendChild(path);
  }
  parent.appendChild(svg);
  return svg;
};
const icon = (parent, d) => picture('deck-icon', parent, '0 0 16 16', { d });
const scaled = (node, v) => { node.style.transform = `scaleX(${v.toFixed(3)})`; };

/** A tile for a secondary, a module or the ability; `write` puts `t` (gunTiles', moduleTiles') on it. */
function useTile(parent, t) {
  const tile = el('div', 'tile', parent);
  const drain = el('i', 'tile-drain', tile);
  el('span', 'key', tile, t.key);
  picture('tile-mouse', tile, '0 0 12 17', ...MOUSE);
  const count = el('span', 'tile-count', tile);
  icon(el('span', 'tile-pic', tile), SECONDARY_ICONS[t.id] ?? MODULE_ICONS[t.id]);
  const wait = el('span', 'tile-wait', tile);
  el('span', 'tile-name', tile, t.word);
  const level = el('i', '', el('span', 'tile-level', tile));
  let said = '';
  return (now) => {
    const counted = now.count === undefined ? (now.state === 'running' ? 'ON' : '') : `×${now.count}`;
    const waits = now.state === 'ready' ? '' : secsText(now.wait);
    const next = `${now.state} ${counted} ${waits} ${now.share.toFixed(3)} ${now.picked === true}`;
    if (next === said) return;
    said = next;
    setAttr(tile, 'data-state', now.state);
    tile.classList.toggle('picked', now.picked === true);
    setText(count, counted);
    setText(wait, waits);
    if (now.state === 'cooling') scaled(level, now.share);
    if (now.state === 'running') scaled(drain, now.share);
  };
}

/** A consumable's small tile: F (the use key) on the chosen one. */
function supplyTile(parent, t) {
  const tile = el('div', 'sup', parent);
  tile.title = t.name;
  const key = el('span', 'key', tile);
  icon(tile, CONSUMABLE_ICONS[t.id]);
  const count = el('span', 'sup-count', tile);
  let said = '';
  return (now) => {
    const use = now.picked && now.count > 0 ? capText(keyText('useConsumable')) : ''; // a used-up kind has no key
    const next = `${now.state} ${now.count} ${use}`;
    if (next === said) return;
    said = next;
    setAttr(tile, 'data-state', now.state);
    tile.classList.toggle('picked', now.picked);
    setText(key, use);
    setHidden(key, use === '');
    setText(count, `×${now.count}`);
  };
}

/** A bar of the top row: its row, label, fill and number. */
function bar(parent, cls, name) {
  const row = el('div', `vital ${cls}`, parent);
  const label = el('span', 'vital-label', row, name);
  const fill = el('i', '', el('span', 'vital-bar', row));
  const value = el('b', '', row);
  return { row, label, fill, value };
}

export function createDeck(root) {
  const deck = el('div', 'deck', root);
  const line = el('div', 'deck-line', deck);
  const notice = el('div', 'lock-notice', line), kitNotes = el('div', 'kit-notes', line);
  const pips = el('div', 'deck-pips', deck);
  const packBar = el('div', 'pack', pips), volleyBar = el('div', 'volley', pips), rackBar = el('div', 'rack', pips);
  packBar.title = 'DRONES';
  volleyBar.title = 'BROADSIDE';
  rackBar.title = 'STOLEN GUNS';
  let packUi = [], rackUi = [];
  const volleyUi = [el('i', 'volley-pip', volleyBar), el('i', 'volley-pip', volleyBar)];

  const vitals = el('div', 'vitals', deck);
  const shield = bar(vitals, 'shield', 'SHIELD'), hull = bar(vitals, 'hull', 'HULL'), boost = bar(vitals, 'boost', 'BOOST');
  const dark = bar(vitals, 'dark', ''), warm = bar(vitals, 'warm', 'BEAM'); // the Nightjar's dark and the beam carbine's warmth
  const set = (b, v, max, low) => {
    const t = max > 0 ? Math.max(0, Math.min(1, v / max)) : 0;
    scaled(b.fill, t);
    setText(b.value, gaugeText(v));
    b.row.classList.toggle('low', low && t < LOW_SHARE);
  };

  const use = el('div', 'use', deck);
  const guns = el('div', 'group guns', use), mods = el('div', 'group mods', use), supplies = el('div', 'supplies', use);
  const shots = el('div', 'shots', root);
  // Gone once played: the row is hidden aboard, and shown again, a class left on would play again.
  supplies.addEventListener?.('animationend', () => supplies.classList.remove(SUPPLY_FLASH));

  let layout = '', gunUi = [], modUi = [], supplyUi = [], next = null, shotCount = '';
  let box = null, stale = true, width = 0, height = 0;
  if (globalThis.ResizeObserver) new ResizeObserver(() => { stale = true; }).observe(deck);

  /** The tiles, built afresh: only when the kit or a key on it changed. */
  function build(gunRows, modRows, supplyRows) {
    guns.replaceChildren();
    mods.replaceChildren();
    supplies.replaceChildren();
    gunUi = gunRows.map((t) => useTile(guns, t));
    modUi = modRows.map((t) => useTile(mods, t));
    supplyUi = supplyRows.map((t) => supplyTile(supplies, t));
    next = null;
    if (supplyRows.length > 1) {
      next = el('div', 'sup-next', supplies);
      el('span', 'key', next);
      el('span', '', next, '›');
    }
    supplies.classList.toggle('one', supplyRows.length === 1);
    stale = true;
  }

  function updatePips(sim) {
    const pack = packPips(sim), loads = volleyPips(sim), rack = rackMarks(sim);
    setHidden(pips, !pack && !loads && !rack);
    setHidden(packBar, !pack);
    setHidden(volleyBar, !loads);
    loads?.forEach((load, i) => {
      volleyUi[i].classList.toggle('on', load >= 1);
      volleyUi[i].style.setProperty('--built', load.toFixed(2));
    });
    setHidden(rackBar, !rack);
    if (rack) {
      if (rackUi.length !== rack.guns.length) {
        rackBar.replaceChildren();
        rackUi = rack.guns.map(() => el('i', 'rack-mark', rackBar));
      }
      rackBar.classList.toggle('eating', rack.eating);
      rack.guns.forEach((kind, i) => setAttr(rackUi[i], 'data-gun', kind ?? ''));
    }
    if (!pack) return;
    if (packUi.length !== pack.out.length) {
      packBar.replaceChildren();
      packUi = pack.out.map(() => el('i', 'pack-pip', packBar));
    }
    const building = pack.out.indexOf(false); // the bay builds the first lost
    pack.out.forEach((out, i) => {
      packUi[i].classList.toggle('on', out);
      packUi[i].style.setProperty('--built', i === building ? pack.next.toFixed(2) : '0');
    });
  }

  function updateShots(player) {
    const s = player.alive ? player.secondaries[player.selected] : null;
    const count = s ? `${s.charges}/${s.stats.charges}` : '';
    if (count === shotCount) return;
    shotCount = count;
    shots.replaceChildren();
    for (let i = 0; i < (s?.stats.charges ?? 0); i++) el('i', i < s.charges ? 'shot' : 'shot spent', shots);
  }

  return {
    /** Where the line over the deck's two homes are: the lock notice and the kit notes. */
    notice, kitNotes,
    update(sim) {
      const p = sim.player;
      set(shield, p.dmg.shield, p.dmg.shieldMax, true);
      set(hull, p.dmg.hull + p.dmg.flesh, p.dmg.hullMax + p.dmg.fleshMax, true); // a Bloom pilot's flesh is hull that heals (see sides.js)
      set(boost, p.flight.boost, sim.playerParams.boostMax, false);
      setText(hull.label, p.acid > 0 ? 'ACID' : 'HULL');
      hull.row.classList.toggle('acid', p.acid > 0);
      const d = darkMark(sim);
      setHidden(dark.row, !d);
      if (d) {
        setAttr(dark.row, 'data-state', d.state);
        setText(dark.label, d.label);
        setText(dark.value, d.left === null ? '' : secsText(d.left));
        scaled(dark.fill, d.share);
      }
      const warmth = warmthOf(p);
      setHidden(warm.row, warmth === null);
      if (warmth !== null) scaled(warm.fill, warmth);

      const gunRows = gunTiles(p), modRows = moduleTiles(p), supplyRows = supplyTiles(p, sim.ship.side);
      const wanted = [...gunRows, ...modRows].map((t) => `${t.key}:${t.id}`).concat(supplyRows.map((t) => t.id)).join('|');
      if (wanted !== layout) {
        layout = wanted;
        build(gunRows, modRows, supplyRows);
      }
      gunRows.forEach((t, i) => gunUi[i](t));
      modRows.forEach((t, i) => modUi[i](t));
      supplyRows.forEach((t, i) => supplyUi[i](t));
      if (next) {
        setHidden(next, supplyRows.filter((t) => t.count > 0).length < 2); // the next key switches, when there is a choice
        setText(next.children[0], capText(keyText('nextConsumable')));
      }
      updatePips(sim);
      updateShots(p);
    },
    /** The deck's box in a `w` × `h` window, `{ x, y, w, h }`, or null before it is laid out. */
    box(w, h) {
      if (w !== width || h !== height) [width, height, stale] = [w, h, true];
      if (stale) {
        stale = false;
        const r = deck.getBoundingClientRect?.();
        box = r && r.width > 0 ? { x: r.left, y: r.top, w: r.width, h: r.height } : null;
        if (!box) stale = true;
      }
      return box;
    },
    /** A consumable was used: their tiles flash. */
    used() {
      restart(supplies, SUPPLY_FLASH);
    },
    /** A hit the shield would not take: its bar flashes. */
    shieldWarning() {
      restart(shield.row, 'gauge-flash');
    },
    /** A close scatter kill gave the boost back: its bar flares. */
    boostRefill() {
      restart(boost.row, 'gauge-refill'); // not gauge-flash, the shield's red warning
    },
  };
}

/** Run `target`'s animation of class `cls` again. */
export function restart(target, cls) {
  if (!target) return;
  target.classList.remove(cls);
  void target.offsetWidth; // restart the animation
  target.classList.add(cls);
}
