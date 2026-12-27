// The store's screen as a mock, in the game itself: the Cairn tab of the dock is the game's own, its map too; what the panel says is laid here by
// hand (docs/superpowers/specs/2026-12-25-home-planet-design.md, "The store"). draw.mjs opens the game, runs this in it and takes the pictures.
import { SIGNS } from 'game/ui/basemap.js';
import { THINGS, hitsOf } from 'game/ui/basemodel.js';
import { DEFENCES, SHIP_PRICES, ZONES } from 'game/sim/base.js';
import { SHIPS } from 'game/sim/progress.js';
import { SPOTS } from 'game/gen/baseplan.js';

const NS = 'http://www.w3.org/2000/svg', $ = (q) => document.querySelector(q), comma = (n) => n.toLocaleString('en');
const make = (tag, cls, to, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; to.appendChild(e); return e; };
const draw = (tag, attrs, to) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); to.appendChild(e); return e; };
const MARKS = { vehicle: 'M-10 2H10L8 8H-8ZM-6 -4H3V2H-6ZM3 -2H11V0H3Z', ship: 'M0 -10L3 -1L10 4V7L2 5L0 9L-2 5L-10 7V4L-3 -1Z' };
const isShip = (id) => Object.hasOwn(SHIP_PRICES, id), nameOf = (id) => (isShip(id) ? SHIPS[id].name : THINGS[id][0]);
function icon(to, id, broken) {
  const svg = draw('svg', { viewBox: '-13 -13 26 26', class: 'bm-icon' }, to), [a, b] = SIGNS[isShip(id) ? 'ship' : id];
  draw('path', { d: a, fill: broken ? '#5d5664' : '#e48fb0' }, svg); draw('path', { d: b, fill: broken ? '#8f8794' : '#f1eaec' }, svg);
}
function hits(to, id) {
  const h = hitsOf(id); if (!h) return;
  const tag = make('small', 'bm-hits', to);
  for (const m of h.marks) draw('path', { d: MARKS[m] }, draw('svg', { viewBox: '-12 -12 24 24' }, tag));
  make('span', null, tag, h.words);
}
/** A thing's name, its level as the map's gold dots, and how many. */
function name(to, { id, level = 0, n, broken }) {
  const e = make('span', 'st-name', to, nameOf(id));
  for (let i = 0; i < level; i++) make('i', null, e);
  if (broken) make('small', null, e, 'broken');
  if (n > 1) make('b', null, e, `×${n}`);
}
/** A row of the store or of what is sold: what it is, and one button that does it. */
function row(to, t, label, cls, { on = false, no = false, line } = {}) {
  const box = make('div', `st-row${on ? ' on' : ''}${no ? ' no' : ''}${t.broken ? ' broken' : ''}`, to), b = make('button', 'bm-pick', box);
  icon(b, t.id, t.broken);
  const words = make('span', null, b); name(words, t); hits(words, t.id);
  if (label) make('button', `bm-do ${cls}`, box, label);
  if (line) make('p', null, box, line);
}
const LEVELS = [0, 1, 2.5, 5.5];
const STORE = [{ id: 'fieldgun', level: 3 }, { id: 'fieldgun', level: 1, n: 2 }, { id: 'pointdef', level: 2 }, { id: 'smokegun', level: 1 }, { id: 'rocketcarrier', level: 2 }, { id: 'flakbattery', level: 1, broken: true }];
const LINE = [['nightjar', 3], ['nightjar', 2], ['gunship', 3], ['interceptor', 2], ['interceptor', 1], ['wayfarer', 2], ['gunship', 1, true], ['wayfarer', 1], ['wayfarer', 1], ['mattock', 1], ['interceptor', 1]];

const states = {
  /** A free place on the wall picked: what of the store fits it, then what is sold for it. */
  slot(side) {
    const fits = STORE.filter((t) => ZONES.wall.includes(t.id) && !t.broken);
    make('h3', null, side, 'Empty spot'); make('p', 'bm-sub', side, 'On the wall: light guns only');
    make('p', 'bm-sub bm-sale', side, 'In store'); for (const t of fits) row(side, t, 'Place', 'gold');
    make('p', 'bm-sub bm-sale', side, 'For sale'); for (const id of ZONES.wall.slice().sort((a, b) => DEFENCES[a] - DEFENCES[b])) { const most = id === 'beamtower'; row(side, { id }, most ? 'Needs Power station II' : comma(DEFENCES[id]), most ? 'why' : 'main', { no: most }); } // (both that its Power station allows stand)
    $('.bm-at[data-at="w6"]').classList.add('on');
  },
  /** The best field gun of the store picked up: its places lit, those taken dashed. */
  hold(side) {
    const t = STORE[0];
    name(make('h3', null, side), t); hits(side, t.id); make('p', 'bm-sub', side, 'Level III · In store'); make('p', 'bm-line', side, THINGS.fieldgun[1]);
    make('p', 'bm-line', side, 'Pick a lit spot. On a dashed one, the gun there goes into the store.');
    const acts = make('div', 'bm-acts', side), sell = make('button', 'bm-do', acts); make('span', null, sell, 'Sell for'); make('small', null, sell, comma((DEFENCES.fieldgun * LEVELS[3]) / 4));
    make('p', 'bm-note', side, 'Esc puts it back.');
    for (const s of SPOTS) $(`.bm-at[data-at="${s.id}"]`)?.classList.add('lit');
    const tag = make('div', 'st-hold', $('.bm-sheet')); tag.style.left = '64%'; tag.style.top = '25%'; icon(tag, t.id); make('span', null, tag, 'Field gun');
  },
  /** Nothing picked: the store, then all that is sold. */
  open(side) {
    make('h3', null, side, 'In store'); for (const t of STORE) row(side, t, t.broken ? 'Fix 250' : null, '');
    make('p', 'bm-sub bm-sale', side, 'For sale'); for (const id of Object.keys(DEFENCES).sort((a, b) => DEFENCES[a] - DEFENCES[b])) row(side, { id }, comma(DEFENCES[id]), 'main');
  },
  /** The ships in the order they take off. */
  ships(side) {
    make('h3', null, side, 'Defending ships'); make('p', 'bm-sub', side, 'They take off in this order. Drag to change it.');
    const whole = LINE.filter(([, , broken]) => !broken), groups = [[null, whole.slice(0, 8)], ['Broken', LINE.filter(([, , broken]) => broken)], ['In reserve', whole.slice(8)]];
    for (const [head, list] of groups) {
      if (head) make('p', 'bm-sub bm-sale', side, head);
      list.forEach(([id, level, broken], i) => {
        const on = !head && i === 3, r = make('div', `st-ship${on ? ' on' : ''}${broken ? ' broken' : ''}`, side);
        make('b', null, r, head ? '' : String(i + 1)); icon(r, id, broken); name(r, { id, level });
        if (head) make('button', `bm-do${broken ? '' : ' gold'}`, r, broken ? 'Fix 500' : 'Put on duty');
        if (!on) return;
        const m = make('div', 'st-moves', r); for (const w of ['▲', '▼', 'To reserve']) make('button', 'bm-do', m, w);
        const b = make('button', 'bm-do main', m); make('span', null, b, 'Improve'); make('small', null, b, '4,500');
      });
    }
    make('p', 'bm-sub bm-sale', side, 'For sale');
    for (const id of ['wayfarer', 'interceptor', 'gunship', 'nightjar']) row(side, { id }, comma(SHIP_PRICES[id]), 'main');
    for (const b of document.querySelectorAll('.bm-at.on')) b.classList.remove('on');
    $('.bm-at[data-at="ship"]').classList.add('on');
  },
};

/** The screen in state `which`. */
window.store = (which) => {
  $('.st-hold')?.remove();
  for (const b of document.querySelectorAll('.bm-at')) b.classList.remove('on', 'lit');
  const side = $('.bm-panel'), top = $('.bm-top'), [def, ships] = top.querySelectorAll('b');
  def.textContent = '9 of 18'; ships.textContent = '8 of 8 on duty'; ships.parentElement.className = `st-open${which === 'ships' ? ' on' : ''}`;
  const open = $('button.st-open') ?? make('button', 'st-open', top, 'In store'); if (!open.firstElementChild) make('b', null, open, '7');
  open.classList.toggle('on', which === 'open');
  side.replaceChildren(); states[which](side);
  return 'ok';
};
