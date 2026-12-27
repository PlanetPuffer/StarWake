// The build map of your base: the land from above, flat and still, with every spot, lot and section of wall a real button,
// and one panel for what is picked. What it says is ui/basemodel.js; what a click or a key does to the save is handed out
// (`onAct`), and the map is drawn again from the save that comes back. Mouse and keys.
import { LANDINGS, PADS, SECTIONS, STRIP, STRIP_END, WALL, brink } from '../gen/baseplan.js';
import { BASE_NAME, SHIP_PRICES, movesFor, placeOf, thingAt } from '../sim/base.js';
import { VIEW, baseMapModel, nearest } from './basemodel.js';
import { scoreText } from './figures.js';

const NS = 'http://www.w3.org/2000/svg';
const INK = '#f1eaec', ROSE = '#e48fb0', RED = '#ff6a5c', GOLD = '#ffd49a', DIM = '#8b8296';

const disc = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
/** A bar from (x, y) to (u, v), `w` wide. */
const bar = (x, y, u, v, w) => { const l = Math.hypot(u - x, v - y), a = (-(v - y) / l) * (w / 2), b = ((u - x) / l) * (w / 2), n = (q) => Math.round(q * 100) / 100; return `M${n(x + a)} ${n(y + b)}L${n(u + a)} ${n(v + b)}L${n(u - a)} ${n(v - b)}L${n(x - a)} ${n(y - b)}Z`; };
const mount = 'M-8 9L-5 3H5L8 9Z';
/** Each thing's sign, in a 24 by 24 box about the origin: a flat shape and, on it, its lighter part. */
export const SIGNS = Object.freeze({
  flak: [mount, bar(-3.5, 4, 1, -9, 2.6) + bar(1.5, 4, 6, -9, 2.6)],
  fieldgun: [mount + disc(-5, 8, 3) + disc(5, 8, 3), bar(-5, 3, 11, -4, 3.4)],
  popup: ['M-9 8A9 9 0 0 1 9 8Z', bar(0, 0, 7, -9, 3)],
  pointdef: [mount, `${bar(0, 3, 0, -3, 3)}M-7 -9L0 -4L7 -9L7 -5.6L0 -0.6L-7 -5.6Z`],
  smokegun: [`${disc(-5, 3, 5)}${disc(5, 3, 5.4)}${disc(0, -2, 6.4)}M-5 3H5V8H-5Z`, disc(-1, -3, 3)],
  mortar: ['M-9 9H9V6H-9Z', bar(-3, 6, 3, -3, 6.4) + disc(7, -8, 2.6)],
  repairrig: [bar(-7, 7, 3, -3, 4), 'M8.6 -1.4A6 6 0 1 1 1.4 -8.6L4.6 -5.4L5.4 -5.4L5.4 -4.6Z'],
  rocketcarrier: ['M-10 9H10V4H-10Z', bar(-7, 3, -2, -8, 3) + bar(-1, 3, 4, -8, 3) + bar(5, 3, 10, -8, 3)],
  battery: [mount, 'M-7 1V-6L-5 -9L-3 -6V1ZM-2 1V-6L0 -9L2 -6V1ZM3 1V-6L5 -9L7 -6V1Z'],
  flakbattery: [mount, Array.from({ length: 5 }, (_, i) => { const a = Math.PI + (i * Math.PI) / 4; return bar(Math.cos(a) * 3, -1 + Math.sin(a) * 3, Math.cos(a) * 9.4, -1 + Math.sin(a) * 9.4, 2.2); }).join('')],
  beamtower: ['M-6 10L-2.4 -3H2.4L6 10Z', disc(0, -6.4, 4)],
  generator: ['M-11 8A11 11 0 0 1 11 8H8.4A8.4 8.4 0 0 0 -8.4 8Z', disc(0, 4.4, 3.6)],
  homes: ['M-10 9V-1A3 3 0 0 1 -4 -1V9ZM4 9V1A3 3 0 0 1 10 1V9Z', 'M-3.4 9V-6A3.4 3.4 0 0 1 3.4 -6V9Z'],
  hangar: ['M-10 9V1A10 10 0 0 1 10 1V9H6V2A6 6 0 0 0 -6 2V9Z', 'M0 0L4 8L0 6.4L-4 8Z'],
  power: ['M-9 9V-4L-6 -9V9ZM9 9V-4L6 -9V9Z', 'M1.6 -9L-4 1.4H-0.4L-1.6 9L4 -2H0.4Z'],
  workshop: ['M-10 9V1H10V9Z', 'M-10 0V-7L-3.4 0V-7L3.2 0V-7L10 0Z'],
  radar: [`${bar(0, 1, 0, 9, 3)}M-6 10H6V8H-6Z`, 'M-9 -7A10.5 10.5 0 0 0 7.6 5.6ZM1 -4L6 -9L7.6 -7.4L2.6 -2.4Z'],
  builders: [`${bar(-4, 10, -4, -6, 3)}M-8 10H0V8H-8Z`, 'M-10 -5.4V-8.4H10V-5.4H7V0H5V-5.4Z'],
  gunnery: [disc(0, 0, 9.6), disc(0, 0, 4)],
  beacon: ['M-5 10L-1.6 -2H1.6L5 10Z', disc(0, -5, 3.4) + bar(-10, -5, -5.6, -5, 1.8) + bar(5.6, -5, 10, -5, 1.8)],
  medical: ['M-10 4A5 5 0 0 1 -5 -1H5A5 5 0 0 1 10 4V9H-10Z', 'M-1.8 -10H1.8V-7.4H4.4V-3.8H1.8V-1.2H-1.8V-3.8H-4.4V-7.4H-1.8Z'],
  wall: ['M-12 7V-3H-8V-7H-3V-3H3V-7H8V-3H12V7Z', ''],
  tower: ['M0 -12C6 -5 6 5 3 10H-3C-6 5 -6 -5 0 -12Z', disc(0, -1, 2.8)],
  ship: ['M0 -11L3 -1L11 4V8L2 5.6L0 10L-2 5.6L-11 8V4L-3 -1Z', 'M0 -6L1.6 1L0 3L-1.6 1Z'],
});
const signOf = (id) => SIGNS[Object.hasOwn(SHIP_PRICES, id) ? 'ship' : id];

const node = (tag, attrs, to) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  to.appendChild(e);
  return e;
};
const make = (tag, cls, to, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  to.appendChild(e);
  return e;
};
const n1 = (v) => Math.round(v * 10) / 10;
const path = (pts, shut = true) => `M${pts.map(([x, z]) => `${n1(x)} ${n1(z)}`).join('L')}${shut ? 'Z' : ''}`;
const ringOf = (R, n = 90) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, r = typeof R === 'function' ? R(a) : R; return [Math.cos(a) * r, Math.sin(a) * r]; });

/** The land itself, the same whatever is built on it; `from`: the landing grounds the waves of an attack are known to begin on, in turn, each with its number. */
function land(to, from = null) {
  const g = node('svg', { viewBox: VIEW.join(' '), class: 'bm-land', 'aria-hidden': 'true' }, to);
  node('path', { d: path(ringOf(brink)), fill: '#242331' }, g);
  for (const { x, z, r } of LANDINGS) {
    node('circle', { cx: x, cy: z, r, fill: '#2d2a38' }, g);
    const s = node('g', { transform: `translate(${x} ${z}) rotate(${(Math.atan2(-z, -x) * 180) / Math.PI + 90})` }, g);
    for (const y of [12, -4]) node('path', { d: `M-14 ${y}L0 ${y - 13}L14 ${y}`, fill: 'none', stroke: '#6d6577', 'stroke-width': 4 }, s);
  }
  from?.forEach((id, i) => {
    const { x, z, r } = LANDINGS.find((l) => l.id === id);
    node('circle', { cx: x, cy: z, r: r / 2, fill: '#2d2a38', stroke: RED, 'stroke-width': 4 }, g);
    node('text', { x, y: z + 14, fill: INK, 'font-size': 40, 'font-weight': 700, 'text-anchor': 'middle' }, g).textContent = String(i + 1);
  });
  node('path', { d: path(WALL), fill: '#2f2c3c' }, g);
  [[122, '#3a3647'], [96, '#443f52'], [69, '#4f495e'], [44, '#5b546b']].forEach(([R, ink]) => node('path', { d: path(ringOf(R, 14)), fill: ink }, g));
  node('path', { d: `M${STRIP.from} ${STRIP.z - 10}H${STRIP_END}V${STRIP.z + 10}H${STRIP.from}Z`, fill: '#4b4557' }, g);
  for (const k of [-1, 1]) node('path', { d: `M${STRIP.from + 40} ${STRIP.z + k * 3.6}H${STRIP_END - 6}`, stroke: GOLD, 'stroke-width': 1.6 }, g);
  node('path', { d: 'M13 0L-3 3.4L-8 10L-9 3L-9 -3L-8 -10L-3 -3.4Z', fill: '#ffffff', transform: `translate(${STRIP.from + 30} ${STRIP.z})` }, g);
  for (const [x, z] of PADS) node('rect', { x: x - 10, y: z - 10, width: 20, height: 20, rx: 3, fill: '#3a3647' }, g);
  const heart = node('g', {}, g);
  node('path', { d: 'M0 -30C15 -14 15 12 7 26H-7C-15 12 -15 -14 0 -30Z', fill: INK }, heart);
  node('circle', { cy: -2, r: 7.4, fill: '#ffb27a' }, heart);
}

/** The wall as it stands: a line for a section not built, a band as thick as its level, red and open where broken. */
function walls(to, list) {
  const g = node('svg', { viewBox: VIEW.join(' '), class: 'bm-walls', 'aria-hidden': 'true' }, to);
  for (const w of list) {
    const pts = [...w.sides.map((i) => WALL[i]), WALL[(w.sides.at(-1) + 1) % WALL.length]];
    const trim = ([a, b]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + ((b[0] - a[0]) * 7) / l, a[1] + ((b[1] - a[1]) * 7) / l]; };
    pts[0] = trim([pts[0], pts[1]]);
    pts[pts.length - 1] = trim([pts.at(-1), pts.at(-2)]);
    const d = path(pts, false), gone = w.level === 0;
    if (w.on) node('path', { d, fill: 'none', stroke: ROSE, 'stroke-width': 26, 'stroke-opacity': 0.35, 'stroke-linejoin': 'round' }, g);
    node('path', { d, fill: 'none', stroke: w.broken ? RED : gone ? '#6d6577' : '#d9cfd3', 'stroke-width': gone ? 2.4 : 4 + w.level * 2.6, 'stroke-dasharray': gone ? '3 7' : w.broken ? '16 11' : 'none', 'stroke-linejoin': 'round' }, g);
    node('path', { d, class: 'bm-hit', 'data-at': w.at, fill: 'none', stroke: 'transparent', 'stroke-width': 24 }, g);
  }
}

/** The sign of `id` drawn in `svg`, broken greyed. */
function sign(svg, id, broken, transform = '') {
  const g = node('g', { transform }, svg);
  node('path', { d: signOf(id)[0], fill: broken ? '#5d5664' : ROSE }, g);
  node('path', { d: signOf(id)[1], fill: broken ? '#8f8794' : INK }, g);
}
/** The marks beside what a defence hits: a vehicle and a ship. */
const MARKS = Object.freeze({ vehicle: 'M-10 2H10L8 8H-8ZM-6 -4H3V2H-6ZM3 -2H11V0H3Z', ship: 'M0 -10L3 -1L10 4V7L2 5L0 9L-2 5L-10 7V4L-3 -1Z' });
function hitsTag(parent, { words, marks }) {
  const tag = make('small', 'bm-hits', parent);
  for (const m of marks) node('path', { d: MARKS[m] }, node('svg', { viewBox: '-12 -12 24 24', 'aria-hidden': 'true' }, tag));
  make('span', null, tag, words);
}
const icon = (parent, id, broken = false) => sign(node('svg', { viewBox: '-13 -13 26 26', class: 'bm-icon', 'aria-hidden': 'true' }, parent), id, broken);

/** One place's button: its sign and level, a ring or a square while empty. */
function spotButton(parent, p, tabbed) {
  const b = make('button', `bm-at ${p.kind}${p.id ? ' has' : ''}${p.on ? ' on' : ''}${p.lit ? ' lit' : ''}${p.broken ? ' broken' : ''}`, parent);
  b.setAttribute('data-at', p.at);
  b.setAttribute('aria-label', p.label);
  b.setAttribute('aria-pressed', String(p.on));
  b.tabIndex = tabbed ? 0 : -1;
  b.style.left = `${p.x * 100}%`;
  b.style.top = `${p.y * 100}%`;
  if (p.next) sign(node('svg', { viewBox: '-13 -13 26 26', class: 'bm-next', 'aria-hidden': 'true' }, b), 'builders', false); // the yard's crane by it
  if (p.kind === 'wall' || !p.id) return;
  const svg = node('svg', { viewBox: '-16 -16 32 32', 'aria-hidden': 'true' }, b);
  if (p.kind !== 'tower') sign(svg, p.id, p.broken, `translate(0 -3) scale(${p.kind === 'lot' ? 1 : 0.9})`);
  if (p.kind === 'ship') node('text', { x: 0, y: 14, class: 'bm-count' }, svg).textContent = p.count;
  if (p.broken) node('path', { d: 'M-4 -15L3 -5L-4 2L4 15', fill: 'none', stroke: RED, 'stroke-width': 2.6 }, svg);
  else if (p.kind !== 'ship') for (let i = 0; i < p.level; i++) node('circle', { cx: (i - (p.level - 1) / 2) * 5.4, cy: 11, r: 2.1, fill: GOLD }, svg);
}

/** A button doing `b` (see basemodel.js), its price after its words; why not in its place when it cannot be. */
function actButton(parent, b, cls = '') {
  const e = make('button', `bm-do${cls ? ` ${cls}` : ''}${b.short ? ' short' : ''}`, parent);
  e.setAttribute('data-do', JSON.stringify(b.act));
  if (!b.ok) e.setAttribute('aria-disabled', 'true');
  const blocked = !b.ok && !b.short && b.why; // what stands in the way says it all: "Fix Wall 2 first", not "Fix Fix Wall 2 first"
  if (!blocked) make('span', null, e, b.label);
  if (b.price || b.why) make('small', null, e, b.ok || b.short ? (b.asked ? `${b.price}?` : b.price) : b.why);
  if (b.short) e.title = b.why;
  return e;
}

/**
 * The map, made once and drawn into the dock on every redraw: `onAct(act)` does one act on the save (the dock is then
 * drawn again), `onRefused()` sounds for one that cannot be done, `onLeave()` leaves the tab, or takes off, and `onGo()` goes to defend it.
 */
export function createBaseMap({ onAct, onRefused = () => {}, onLeave = () => {}, onGo = () => {} }) {
  const root = document.createElement('div');
  root.className = 'bm';
  root.tabIndex = -1; // a click beside a button leaves the keys here
  let visit = null; // on a visit, or before you defend it, with no dock round it: `{ hull, foe }` (see show)
  let progress = null, readOnly = false, model = null, drag = null, dragged = false;
  let kept = null, pick = null, row = null, move = null, ask = null, at = 's1'; // `at`: the map's one tab stop
  const ui = () => ({ pick, move, ask });

  /** The button on screen matching `selector`, focused. */
  const focus = (selector) => root.querySelector(selector)?.focus({ preventScroll: true });
  const focusAt = (key) => focus(`.bm-at[data-at="${key}"]`);
  /** The focus on what is picked: its place on the map, or in the panel for the store and what is in it, which have none. */
  const focusPick = () => (pick && placeOf(pick) !== 'store' ? focusAt(at) : (panelButtons()[0] ?? root).focus({ preventScroll: true }));
  const inPanel = () => root.querySelector('.bm-panel')?.contains(document.activeElement);
  const shown = () => model.panel.parts.flatMap((p) => p.rows ?? []);
  const panelButtons = () => root.querySelector('.bm-panel').querySelectorAll('button');
  /** `e`, or what holds it, that has one of `names`; null outside the map. */
  const holding = (e, names) => {
    for (let n = e; n && root.contains(n); n = n.parentElement) if (names.some((name) => n.getAttribute(name) !== null)) return n;
    return null;
  };

  /** Lines that each go to a thing, with its Fix beside it. */
  function list(side, things) {
    for (const t of things) {
      const box = make('div', 'bm-item', side);
      const b = make('button', 'bm-go', box);
      b.setAttribute('data-go', t.at);
      icon(b, t.id, t.broken);
      make('span', null, b, t.name);
      if (t.act) actButton(box, t);
    }
  }

  function draw() {
    model = baseMapModel(progress, ui(), { readOnly, foe: visit?.foe });
    const { top, places, walls: sections, panel } = model;
    if (!places.some((p) => p.at === at) && placeOf(at) !== 'wall') at = places[0].at;
    root.replaceChildren();
    const head = make('div', 'bm-top', root);
    if (visit) { // the dock says both in its own places
      make('h2', 'bm-name', head, BASE_NAME);
      make('b', 'bm-credits', make('span', null, head, 'Credits'), scoreText(progress.credits));
    }
    make('b', null, make('span', null, head, 'Defences'), top.defences);
    for (const [go, name, figure] of [['ship', 'Ships', top.ships], ['store', 'Store', top.store]]) { // each opens its list
      const b = make('button', 'bm-open', head, name);
      b.setAttribute('data-go', go);
      make('b', null, b, figure);
    }
    if (top.yard) make('b', 'bm-yard', make('span', null, head, 'Yard'), top.yard);
    if (visit?.hull) actButton(head, visit.hull, 'mend');
    if (top.fixAll) actButton(head, top.fixAll, 'all');
    const frame = make('div', `bm-map${move ? ' moving' : ''}`, root), sheet = make('div', 'bm-sheet', frame);
    land(sheet, visit?.foe?.from);
    walls(sheet, sections);
    for (const p of [...places, ...sections]) spotButton(sheet, p, p.at === at);

    const side = make('div', 'bm-panel', root);
    make('h3', null, side, panel.title);
    if (panel.hits) hitsTag(side, panel.hits);
    if (panel.sub) make('p', 'bm-sub', side, panel.sub);
    if (panel.line) make('p', 'bm-line', side, panel.line);
    if (panel.buttons.length) {
      const acts = make('div', 'bm-acts', side);
      panel.buttons.forEach((b, i) => actButton(acts, b, i === 0 && ['fix', 'buy', 'improve', 'place'].includes(b.act.do) ? 'main' : ''));
    }
    if (panel.then) make('p', 'bm-then', side, panel.then);
    for (const part of panel.parts) {
      if (part.title) make('p', 'bm-sub bm-part', side, part.title);
      list(side, part.things ?? []);
      rows(side, part.rows ?? []);
    }
    side.querySelector('.bm-row.on')?.scrollIntoView?.({ block: 'nearest' }); // the list is longer than a short window
    if (panel.note) make('p', 'bm-note', side, panel.note);
    if (visit) actButton(side, { act: { do: visit.foe ? 'go' : 'leave' }, label: visit.foe ? 'Go' : 'Take off', price: '', ok: true }, 'main leave');
  }

  /** What may be had for the place picked, or the store: a row each, the one clicked open under it. */
  function rows(side, all) {
    for (const r of all) {
      const box = make('div', `bm-row${r.key === row ? ' on' : ''}${r.ok ? '' : ' no'}`, side);
      const b = make('button', 'bm-pick', box);
      b.setAttribute('data-row', r.key);
      b.setAttribute('aria-expanded', String(r.key === row));
      icon(b, r.id);
      const name = make('span', null, b, r.name);
      if (r.hits) hitsTag(name, r.hits);
      make('em', null, b, r.ok ? r.price || r.label : r.why);
      if (r.key === row) {
        make('p', null, box, r.line);
        actButton(box, r, 'main');
      }
    }
  }

  /** Where the focus is, noted while what holds it is still on screen. */
  function note() {
    const was = root.contains(document.activeElement) ? document.activeElement : null;
    kept = was && { key: ['data-at', 'data-row', 'data-do', 'data-go'].map((name) => [name, was.getAttribute(name)]).find(([, v]) => v !== null), panel: inPanel() };
  }

  /** Draw again, the focus kept on what it was on. */
  function redraw() {
    note();
    draw();
    restore();
  }

  function restore() {
    if (!kept) return;
    const { key, panel } = kept;
    kept = null;
    const same = key && [...root.querySelectorAll(`button[${key[0]}]`)].find((b) => b.getAttribute(key[0]) === key[1]);
    if (same) same.focus({ preventScroll: true });
    else if (panel && panelButtons()[0]) panelButtons()[0].focus({ preventScroll: true });
    else focusAt(at);
  }

  function choose(key) {
    pick = key === 'store' ? null : key; // (the store is what the panel shows with nothing picked)
    if (key && placeOf(key) !== 'store') at = placeOf(key) === 'ship' ? 'ship' : key; // (the ships have one place on the map between them, the store none)
    row = null;
    ask = null;
  }

  /** `act` done, if it may be: salvage is asked once more first. */
  function perform(act) {
    if (act.do === 'leave') {
      onLeave();
      return;
    }
    if (act.do === 'go') {
      onGo();
      return;
    }
    if (readOnly) return;
    if (act.do === 'place') {
      startMove(act.at);
      return;
    }
    if (act.do === 'salvage' && ask !== act.at) {
      ask = act.at;
      redraw();
      return;
    }
    ask = null;
    if (act.do === 'salvage') pick = placeOf(act.at) === 'ship' ? 'ship' : null;
    if (act.do === 'line' && pick === act.at) pick = `ship${act.to}`;
    row = null;
    const before = progress;
    onAct(act); // the dock is drawn again from the new save (see draw)
    if (progress === before) redraw();
  }

  function refused(b) {
    if (b.getAttribute('aria-disabled') !== 'true') return false;
    if (b.classList.contains('short')) onRefused();
    return true;
  }

  function startMove(key) {
    if (readOnly || !movesFor(progress.base, key).length) return false;
    choose(key);
    move = key;
    if (placeOf(key) === 'store') [at] = movesFor(progress.base, key);
    redraw();
    focusAt(at);
    return true;
  }

  /** The thing moving put down at `key`, or (not a place that takes it) kept where it was. */
  function drop(key) {
    const from = move, ok = movesFor(progress.base, from).includes(key);
    move = null;
    if (!ok) {
      choose(from);
      redraw();
      focusPick();
      return;
    }
    choose(key);
    perform({ do: 'move', at: from, to: key });
    focusAt(key);
  }

  root.addEventListener('click', (e) => {
    if (dragged) { // a browser may or may not send one after a drag; a key's is never that one
      dragged = false;
      if (e.detail) return;
    }
    const b = holding(e.target, ['data-do', 'data-row', 'data-go', 'data-at']);
    if (!b) return;
    const keyed = !e.detail; // Enter or Space on a button
    const act = b.getAttribute('data-do'), line = b.getAttribute('data-row'), go = b.getAttribute('data-go'), key = b.getAttribute('data-at');
    if (act !== null) {
      // The second click of a double-click lands on whatever took the button's place: one press does one thing.
      if (!(e.detail > 1) && !refused(b)) perform(JSON.parse(act));
    } else if (line !== null) {
      if (keyed) { // Enter buys what the arrows chose
        const r = shown().find((x) => x.key === line);
        row = line;
        if (r.ok) perform(r.act);
        else { if (r.short) onRefused(); redraw(); }
      } else {
        row = line;
        redraw();
      }
    } else if (go !== null) {
      move = null;
      choose(go);
      redraw();
      focusPick();
    } else if (move) drop(key);
    else {
      choose(key);
      redraw();
      focusAt(key);
      if (keyed) (panelButtons()[0] ?? root.querySelector(`.bm-at[data-at="${key}"]`))?.focus({ preventScroll: true });
    }
  });

  root.addEventListener('pointerdown', (e) => {
    dragged = false;
    const key = holding(e.target, ['data-at'])?.getAttribute('data-at');
    drag = key && e.button === 0 && !move && !readOnly && ['spot', 'lot'].includes(placeOf(key)) && thingAt(progress.base, key) ? { key, x: e.clientX, y: e.clientY } : null;
  });
  root.addEventListener('pointermove', (e) => {
    if (!drag || move || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    if (!(e.buttons & 1)) { drag = null; return; }
    if (!startMove(drag.key)) drag = null;
  });
  root.addEventListener('pointerup', (e) => {
    if (!drag || !move) { drag = null; return; }
    drag = null;
    const key = holding(e.target, ['data-at'])?.getAttribute('data-at') ?? null;
    dragged = true; // the click that follows a drag is no click
    drop(key);
  });

  root.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) { // a held key presses once
      e.preventDefault();
      return;
    }
    const here = document.activeElement, key = here?.getAttribute?.('data-at') ?? null, took = () => { e.preventDefault(); e.stopPropagation(); };
    if (e.key === 'Escape') {
      took();
      if (ask) ask = null;
      else if (move) { choose(move); move = null; redraw(); focusPick(); return; }
      else if (inPanel() && pick && placeOf(pick) !== 'store') { focusAt(at); return; }
      else if (pick) choose(null);
      else { onLeave(); return; }
      redraw();
      return;
    }
    if (e.key.startsWith('Arrow')) {
      took();
      if (here === root) {
        focusAt(at);
        return;
      }
      if (key) {
        const to = nearest([...model.places, ...model.walls], key, e.key);
        if (!to) return;
        root.querySelector(`.bm-at[data-at="${key}"]`).tabIndex = -1;
        at = to;
        const next = root.querySelector(`.bm-at[data-at="${to}"]`);
        next.tabIndex = 0;
        next.focus({ preventScroll: true });
        return;
      }
      const list = [...panelButtons()].filter((b) => b.parentElement.querySelector('.bm-pick') === null || b.getAttribute('data-row') !== null); // (not the button in an open row)
      const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1, open = holding(here, ['data-row']) ?? here.parentElement.querySelector('.bm-pick') ?? here;
      const next = list[Math.min(list.length - 1, Math.max(0, list.findIndex((b) => b === open) + step))];
      if (!next) return;
      if (next.getAttribute('data-row') === null) next.focus({ preventScroll: true });
      else {
        row = next.getAttribute('data-row');
        redraw();
        focus(`[data-row="${row}"]`);
      }
      return;
    }
    const letter = { KeyM: 'move', KeyF: 'fix', KeyS: 'salvage', KeyT: 'down', KeyN: 'mark' }[e.code];
    if (!letter) return;
    took(); // M is the sound elsewhere
    const target = key === 'ship' && placeOf(pick) === 'ship' ? pick : key ?? pick; // (the ships have one place between them)
    if (!target || readOnly || e.repeat) return;
    if (letter === 'move') {
      if (!startMove(target)) onRefused();
      return;
    }
    const does = (act) => (letter === 'down' ? act.do === 'move' && act.to === 'store' : act.do === letter), acts = move ? [] : baseMapModel(progress, { pick: target, ask }, { readOnly }).panel.buttons;
    const b = acts.find((x) => does(x.act));
    if (!b) {
      if (!move && thingAt(progress.base, target)?.broken) onRefused();
      return;
    }
    if (pick !== target) { choose(target); redraw(); focusAt(target); }
    if (b.ok) perform(b.act);
    else onRefused();
  });

  return {
    el: root,
    /** Call before the parent is emptied, for `show` to give the focus back. */
    note,
    /** Into `parent`, as `p` has the base and the credits; `locked` mid-run, when it only shows; `on` a visit, `hull` the button that mends it (basemodel.js mendButton), or null. */
    show(parent, p, locked = false, on = null) {
      progress = p;
      visit = on;
      readOnly = locked;
      if (readOnly) ask = move = null;
      parent.appendChild(root);
      draw();
      restore();
    },
    /** As it first opens: nothing picked. */
    reset() {
      pick = row = move = ask = null;
      at = 's1';
    },
  };
}
