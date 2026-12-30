// The build map of your base: the land from above, flat and still, with every spot, lot and section of wall a real button,
// and one panel for what is picked. What it says is ui/basemodel.js; what a click or a key does to the save is handed out
// (`onAct`), and the map is drawn again from the save that comes back. Mouse and keys.
import { LANDINGS, PADS, SECTIONS, STRIP, STRIP_END, WALL, brink } from '../gen/baseplan.js';
import { BASE_NAME, SHIP_PRICES, movesFor, placeOf, thingAt } from '../sim/base.js';
import { BEGINS, VIEW, baseMapModel, homeOf, nearest, shift, thingName } from './basemodel.js';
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
  post: ['M-12 9L-3 1H8L12 9ZM-8 -1V-7L-4 -11L0 -7V-1ZM2 -1V-4L5 -7L8 -4V-1Z', bar(-8, 5.6, 9, 5.6, 1.8)],
  sat: [`${bar(-13, 1, -5, 1, 6)}${bar(5, 1, 13, 1, 6)}M-3.4 11L-5 1H5L3.4 11Z`, 'M-7 -9A7.6 7.6 0 0 0 7 -9L2 -5V2H-2V-5Z'],
  port: ['M-12 9V-2A6 6 0 0 1 0 -2A6 6 0 0 1 12 -2V9H8.4V0A2.4 2.4 0 0 0 3.6 0V9H-3.6V0A2.4 2.4 0 0 0 -8.4 0V9Z', bar(-9, -10, 9, -10, 2) + bar(-5, -10, -5, -6, 1.6)],
  garage: ['M-11 9V-3A11 7 0 0 1 11 -3V9H8V0H-8V9Z', 'M-6 9V5L-4 2H4L6 5V9Z'],
  tank: ['M-11 8L-9 2H9L11 8Z', `M-5 1V-4H4V1Z${bar(3, -2, 12, -3.4, 2.4)}`],
  flaktank: ['M-11 8L-9 2H9L11 8Z', `M-5 1V-2H4V1Z${bar(-2, -2, 3, -10, 2.2)}${bar(2, -1, 7, -9, 2.2)}`],
  siegegun: ['M-11 8L-9 2H9L11 8Z', bar(-6, 1, 6, -8, 5)],
  rack: ['M-11 8L-9 2H9L11 8Z', `${bar(-7, -2, 5, -9, 2.8)}${bar(-5, 1.4, 7, -5.6, 2.8)}`],
  shield: ['M-11 9L-9 4H9L11 9Z', 'M-10 2A10 11 0 0 1 10 2H7A7 8 0 0 0 -7 2Z'],
  arcgun: ['M-11 8L-9 2H9L11 8Z', 'M-1 1L-5 -4H-1L-3 -11L5 -3H1L4 1Z'],
  greatrockets: ['M-11 9L-9 4H9L11 9Z', `${bar(-8, 2, 1, -8, 4.4)}${bar(-1, 3, 8, -7, 4.4)}`],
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

/** The land itself, the same whatever is built on it; `from`: the landing grounds the waves of an attack are known to begin on, in turn, each with its number; of the Bloom's pods (`by`), which fall all at once, the sides alone. */
function land(to, { from = null, by } = {}) {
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
    if (by !== 'bloom') node('text', { x, y: z + 14, fill: INK, 'font-size': 40, 'font-weight': 700, 'text-anchor': 'middle' }, g).textContent = String(i + 1);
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
  if (p.kind === 'post') node('path', { d: 'M24 -5L31 0L24 5', transform: `rotate(${p.out})`, fill: 'none', stroke: '#ffd49a', 'stroke-width': 3 }, node('svg', { viewBox: '-16 -16 32 32', class: 'bm-out', 'aria-hidden': 'true' }, b)); // the way to it
  if (p.kind === 'wall' || !p.id) return;
  const svg = node('svg', { viewBox: '-16 -16 32 32', 'aria-hidden': 'true' }, b);
  if (p.kind !== 'tower') sign(svg, p.id, p.broken, `translate(0 -3) scale(${p.kind === 'lot' ? 1 : 0.9})`);
  if (p.kind === 'ship') node('text', { x: 0, y: 14, class: 'bm-count' }, svg).textContent = p.count;
  if (p.broken) node('path', { d: 'M-4 -15L3 -5L-4 2L4 15', fill: 'none', stroke: RED, 'stroke-width': 2.6 }, svg);
  else if (p.kind !== 'ship') for (let i = 0; i < p.level; i++) node('circle', { cx: (i - (p.level - 1) / 2) * 5.4, cy: 11, r: 2.1, fill: GOLD }, svg);
}

/** A button doing `b` (see basemodel.js), its price after its words; why not in its place when it cannot be. */
function actButton(parent, b, cls = '') {
  // What stands in the way says it all: "Fix Wall 2 first", not "Fix Fix Wall 2 first". A bare price short of credits says how short.
  const blocked = !b.ok && b.why && (!b.short || !b.label);
  const e = make('button', `bm-do${blocked ? ' why' : cls ? ` ${cls}` : ''}${b.short ? ' short' : ''}`, parent);
  e.setAttribute('data-do', JSON.stringify(b.act));
  if (!b.ok) e.setAttribute('aria-disabled', 'true');
  if (b.k) e.setAttribute('data-k', b.k);
  if (b.title) e.setAttribute('aria-label', b.title);
  if (!blocked && b.label) make('span', null, e, b.label);
  if (b.price || b.why) make('small', null, e, b.ok || (b.short && !blocked) ? (b.asked ? `${b.price}?` : b.price) : b.why);
  if (b.short) e.title = b.why;
  return e;
}
/** A thing's level, as the map's gold dots. */
const dots = (parent, level) => { for (let i = 0; i < level; i++) make('i', 'bm-dot', parent); };

/**
 * The map, made once and drawn into the dock on every redraw: `onAct(act)` does one act on the save (the dock is then
 * drawn again), `onRefused()` sounds for one that cannot be done, `onLeave()` leaves the tab, or takes off, and `onGo(first)` goes to defend it, begun at `first`, 'ground' or 'space', if the attack is fought in both places.
 */
export function createBaseMap({ onAct, onRefused = () => {}, onLeave = () => {}, onGo = () => {} }) {
  const root = document.createElement('div');
  root.className = 'bm';
  root.tabIndex = -1; // a click beside a button leaves the keys here
  let visit = null; // on a visit, or before you defend it, with no dock round it: `{ hull, foe }` (see show)
  let progress = null, readOnly = false, model = null, drag = null, dragged = false;
  let pointer = null, hold = null; // where the pointer last was on the screen, and the thing from the store that hangs at it
  let kept = null, pick = null, row = null, move = null, ask = null, at = 's1', first = 'ground', wanted = null; // `wanted`: the make of vehicle on sale; `at`: the map's one tab stop; `first`: where you begin (BEGINS)
  const ui = () => ({ pick, move, ask, make: wanted });
  /** What is off the ground or in hand (see basemodel.js). */
  const held = () => model.held;

  /** The button on screen matching `selector`, focused. */
  const focus = (selector) => root.querySelector(selector)?.focus({ preventScroll: true });
  const focusAt = (key) => focus(`.bm-at[data-at="${key}"]`);
  /** The focus on what is picked: its place on the map, or in the panel for the store and what is in it, which have none. */
  const focusPick = () => (held() || (pick && placeOf(pick) !== 'store') ? focusAt(at) : (panelButtons()[0] ?? root).focus({ preventScroll: true }));
  const inPanel = () => root.querySelector('.bm-panel')?.contains(document.activeElement);
  const shown = () => model.panel.parts.flatMap((p) => p.rows);
  const panelButtons = () => root.querySelector('.bm-panel').querySelectorAll('button');
  /** `e`, or what holds it, that has one of `names`; null outside the map. */
  const holding = (e, names) => {
    for (let n = e; n && root.contains(n); n = n.parentElement) if (names.some((name) => n.getAttribute(name) !== null)) return n;
    return null;
  };

  function draw() {
    if (pick && placeOf(pick) === 'store' && !thingAt(progress.base, pick)) pick = null;
    model = baseMapModel(progress, ui(), { readOnly, foe: visit?.foe });
    const { top, places, walls: sections, panel } = model;
    const lit = [...places, ...sections].filter((p) => p.lit);
    if (model.held && lit.length && !lit.some((p) => p.at === at)) at = lit[0].at;
    if (!places.some((p) => p.at === at) && placeOf(at) !== 'wall') at = places[0].at;
    root.replaceChildren();
    const head = make('div', 'bm-top', root);
    if (visit) { // the dock says both in its own places
      make('h2', 'bm-name', head, BASE_NAME);
      make('b', 'bm-credits', make('span', null, head, 'Credits'), scoreText(progress.credits));
    }
    make('b', null, make('span', null, head, 'Defences'), top.defences);
    for (const [go, name, figure, on] of [['ship', 'Ships', top.ships, placeOf(pick) === 'ship'], ['store', 'In store', top.store, !pick && !move]]) { // each opens its list
      const b = make('button', `bm-open${on ? ' on' : ''}`, head, name);
      b.setAttribute('data-go', go);
      make('b', null, b, figure);
    }
    if (top.yard) make('b', 'bm-yard', make('span', null, head, 'Yard'), top.yard);
    if (visit?.hull) actButton(head, visit.hull, 'mend');
    if (top.fixAll) actButton(head, top.fixAll, 'all');
    const frame = make('div', `bm-map${model.held ? ' moving' : ''}`, root), sheet = make('div', 'bm-sheet', frame);
    land(sheet, visit?.foe ?? undefined);
    walls(sheet, sections);
    for (const p of [...places, ...sections]) spotButton(sheet, p, p.at === at);

    const side = make('div', 'bm-panel', root);
    dots(make('h3', null, side, panel.title), panel.level);
    if (panel.hits) hitsTag(side, panel.hits);
    if (panel.sub) make('p', 'bm-sub', side, panel.sub);
    if (panel.line) make('p', 'bm-line', side, panel.line);
    if (panel.hint) make('p', 'bm-hint', side, panel.hint);
    if (panel.buttons.length) {
      const acts = make('div', 'bm-acts', side);
      panel.buttons.forEach((b, i) => actButton(acts, b, i === 0 && ['fix', 'buy', 'improve'].includes(b.act.do) ? 'main' : ''));
    }
    if (panel.then) make('p', 'bm-then', side, panel.then);
    for (const part of panel.parts) {
      if (part.title) make('p', 'bm-sub bm-part', side, part.title);
      if (part.empty) make('p', 'bm-sub', side, part.empty);
      if (part.choice) {
        const box = make('div', 'bm-first bm-makes', side);
        for (const c of part.choice) actButton(box, c, c.on ? 'on' : '').setAttribute('aria-pressed', String(c.on));
      }
      for (const r of part.rows) rowIn(side, r);
    }
    [...side.querySelectorAll('.bm-row.on')].at(-1)?.scrollIntoView?.({ block: 'nearest' }); // the list is longer than a short window
    if (panel.note) make('p', 'bm-note', side, panel.note);
    const end = visit?.foe?.both ? make('div', 'bm-end', side) : side;
    if (end !== side) begins(end);
    if (visit) actButton(end, { act: { do: visit.foe ? 'go' : 'leave' }, label: visit.foe ? 'Go' : 'Take off', price: '', ok: true }, 'main leave');
    hold = null;
    if (model.held && placeOf(model.held) === 'store') {
      const { id } = thingAt(progress.base, model.held);
      hold = make('div', 'bm-hold', root);
      icon(hold, id);
      make('span', null, hold, thingName(id));
      hang();
    }
  }

  /** Where you begin, a button for each place, one of them on. */
  function begins(parent) {
    const box = make('div', 'bm-first', parent);
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', BEGINS.title);
    make('span', null, box, BEGINS.title);
    for (const [place, label] of BEGINS.at) {
      const b = actButton(box, { act: { do: 'begin', at: place }, label, price: '', ok: true }, place === first ? 'on' : '');
      b.setAttribute('aria-pressed', String(place === first));
    }
    make('small', null, box, BEGINS.note);
  }

  /** The thing in hand put by the pointer; out of sight till there is one. */
  function hang() {
    hold.hidden = !pointer;
    if (!pointer) return;
    const box = root.getBoundingClientRect();
    hold.style.left = `${pointer[0] - box.left + 14}px`;
    hold.style.top = `${pointer[1] - box.top + 10}px`;
  }

  /** One row of a list: the thing's name, its one button, and under it what it tells of itself or the picked ship's moves. */
  function rowIn(side, r) {
    if (r.before) make('p', 'bm-sub bm-line-after', side, r.before);
    const told = !r.go && r.key === row;
    const box = make('div', `bm-row${r.open || told ? ' on' : ''}${r.btn && !r.btn.ok && !r.btn.short ? ' no' : ''}${r.broken ? ' broken' : ''}${r.ship ? ' ship' : ''}`, side);
    if (r.grip) box.setAttribute('data-ship', r.key);
    const b = make('button', 'bm-pick', box);
    b.setAttribute(r.go ? 'data-go' : 'data-row', r.go || r.key);
    if (r.ship || r.opens || told) b.setAttribute('aria-expanded', String(Boolean(r.open || told)));
    b.setAttribute('aria-label', [r.name, r.level && `level ${r.level}`, r.n > 1 && `${r.n} alike`, ...r.tags].filter(Boolean).join(', '));
    if (r.ship) make('b', 'bm-num', b, r.num);
    icon(b, r.id, r.broken);
    const words = make('span', null, b), name = make('span', 'bm-name', words);
    make('span', null, name, r.name);
    dots(name, r.level);
    for (const tag of r.tags) make('small', null, name, tag);
    if (r.n > 1) make('b', null, name, `×${r.n}`);
    if (r.hits) hitsTag(words, r.hits);
    if (r.btn) actButton(box, r.btn, r.cls);
    if (told && r.line) make('p', null, box, r.line);
    if (r.moves?.length) {
      const moves = make('div', 'bm-moves', box);
      for (const m of r.moves) actButton(moves, m, m.act.do === 'improve' ? 'main' : '');
    }
  }

  /** Where the focus is, noted while what holds it is still on screen. */
  function note() {
    const was = root.contains(document.activeElement) ? document.activeElement : null;
    kept = was && { key: ['data-at', 'data-k', 'data-row', 'data-do', 'data-go'].map((name) => [name, was.getAttribute(name)]).find(([, v]) => v !== null), panel: inPanel() };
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
    // Its button gone: to the thing in hand, or the picked thing's row, or a row that costs nothing to press. Never to where Enter spends.
    const free = (b) => { const go = b.getAttribute('data-go'); return go !== null && !shown().find((r) => r.go === go)?.btn?.price; };
    const next = same ?? (panel && !held() ? [root.querySelector(`.bm-pick[data-go="${pick}"]`), ...panelButtons()].find((b) => b && free(b)) : null);
    if (next) next.focus({ preventScroll: true });
    else if (panel && pick && placeOf(pick) === 'store' && !held()) root.focus({ preventScroll: true }); // no place takes it: the keys stay with it
    else focusAt(at);
  }

  function choose(key) {
    pick = key === 'store' ? null : key; // (the store is what the panel shows with nothing picked)
    at = homeOf(key) ?? at;
    row = null;
    ask = null;
  }

  /** Whether `key` is one of a line: a ship or a vehicle, not the place they share. */
  const inLine = (key) => /^(ship|veh)\d+$/.test(key ?? '');
  /** Where the one at `i` in the line is once `act` (a `line`) is done. */
  function after(i, { at: from, to }) {
    const j = Number(from.replace(/\D+/, ''));
    if (i === j) return to;
    const without = i > j ? i - 1 : i;
    return without >= to ? without + 1 : without;
  }

  /** `act` done, if it may be: salvage is asked once more first. What is bought into the store is picked up at once. */
  function perform(act) {
    if (act.do === 'leave') {
      onLeave();
      return;
    }
    if (act.do === 'go') {
      onGo(first);
      return;
    }
    if (act.do === 'begin') {
      first = act.at;
      redraw();
      return;
    }
    if (readOnly) return;
    if (act.do === 'make') {
      wanted = act.at;
      redraw();
      return;
    }
    if (act.do === 'salvage' && ask !== act.at) {
      ask = act.at;
      redraw();
      return;
    }
    ask = null;
    const bought = act.do === 'buy' && act.at === 'store';
    if (act.do === 'salvage') pick = inLine(act.at) ? homeOf(act.at) : null;
    if (act.do === 'line' && inLine(pick)) pick = pick.replace(/\d+/, (i) => after(Number(i), act));
    if (bought) pick = `store${progress.base.store.length}`;
    row = null;
    const before = progress;
    onAct(act); // the dock is drawn again from the new save (see draw)
    if (progress === before) redraw();
    if (bought) focusPick();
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
    redraw();
    focusAt(at);
    return true;
  }

  /** The thing in hand put down at `key`, or (not a place that takes it) kept where it was. */
  function drop(key) {
    const from = held(), ok = movesFor(progress.base, from).includes(key);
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
    if (keyed && (line ?? go) !== null) { // Enter on a row does what its button does
      const r = shown().find((x) => (line !== null ? x.key === line : x.go === go));
      if (r?.btn) {
        if (line !== null) row = line;
        if (r.btn.ok) perform(r.btn.act);
        else { if (r.btn.short) onRefused(); redraw(); }
        return;
      }
    }
    if (act !== null) {
      // The second click of a double-click lands on whatever took the button's place: one press does one thing.
      if (!(e.detail > 1) && !refused(b)) perform(JSON.parse(act));
    } else if (line !== null) {
      row = line;
      redraw();
    } else if (go !== null) {
      const one = inLine(go);
      move = null;
      choose(one && pick === go ? homeOf(go) : go); // (the open one's name shuts it)
      redraw();
      if (one) focus(`[data-go="${go}"]`);
      else focusPick();
    } else if (held()) drop(key);
    else {
      choose(key);
      redraw();
      focusAt(key);
      if (keyed) (panelButtons()[0] ?? root.querySelector(`.bm-at[data-at="${key}"]`))?.focus({ preventScroll: true });
    }
  });

  /** What a drag from `e` would take: a ship up or down its line, or a thing from its place on the map or in the store. */
  function grip(e) {
    if (holding(e.target, ['data-do'])) return null;
    const ship = holding(e.target, ['data-ship'])?.getAttribute('data-ship');
    if (ship) return { ship };
    const b = holding(e.target, ['data-at', 'data-go', 'data-row']), key = b?.getAttribute('data-at') ?? b?.getAttribute('data-go') ?? b?.getAttribute('data-row');
    const from = key && (b.getAttribute('data-at') !== null ? ['spot', 'lot'] : ['store']).includes(placeOf(key)) && thingAt(progress.base, key);
    return from ? { key } : null;
  }
  root.addEventListener('pointerdown', (e) => {
    dragged = false;
    const taken = e.button === 0 && !move && !readOnly ? grip(e) : null;
    drag = taken && { ...taken, x: e.clientX, y: e.clientY, on: false };
  });
  root.addEventListener('pointermove', (e) => {
    pointer = [e.clientX, e.clientY];
    if (hold) hang();
    if (!drag || drag.on || Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
    if (!(e.buttons & 1)) { drag = null; return; }
    if (drag.ship || startMove(drag.key)) drag.on = true;
    else drag = null;
  });
  root.addEventListener('pointerup', (e) => {
    const was = drag;
    drag = null;
    if (!was?.on) return;
    dragged = true; // the click that follows a drag is no click
    if (was.ship) {
      const onto = holding(e.target, ['data-ship'])?.getAttribute('data-ship');
      if (onto && onto !== was.ship) perform({ do: 'line', at: was.ship, to: Number(onto.slice(4)) });
      return;
    }
    if (!move) return; // (given up by a key meanwhile)
    const key = holding(e.target, ['data-at'])?.getAttribute('data-at') ?? null;
    const down = !key && placeOf(move) === 'spot' && root.querySelector('.bm-panel').contains(e.target); // back to the panel: into the store
    if (!down) {
      drop(key);
      return;
    }
    const from = move;
    move = null;
    choose(from);
    perform({ do: 'move', at: from, to: 'store' });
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
      else if (held() && placeOf(held()) === 'store') { // back in the store, the keys on its row
        const was = held();
        choose(null);
        move = null;
        redraw();
        const theirs = shown().find((r) => r.all.includes(was)); // (alike ones share a row)
        if (theirs) focus(`.bm-pick[data-go="${theirs.key}"]`);
        return;
      } else if (move) { choose(move); move = null; redraw(); focusPick(); return; }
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
        const all = [...model.places, ...model.walls]; // (with a thing in hand, only where it may go)
        const to = nearest(held() ? all.filter((p) => p.lit || p.at === key) : all, key, e.key);
        if (!to) return;
        root.querySelector(`.bm-at[data-at="${key}"]`).tabIndex = -1;
        at = to;
        const next = root.querySelector(`.bm-at[data-at="${to}"]`);
        next.tabIndex = 0;
        next.focus({ preventScroll: true });
        return;
      }
      const back = e.key === 'ArrowUp' || e.key === 'ArrowLeft';
      const ship = holding(here, ['data-ship'])?.getAttribute('data-ship');
      if (e.shiftKey && ship) { // the ship up or down the line
        const act = e.key.match(/Up|Down/) && !readOnly && shift(progress.base, ship, back ? -1 : 1);
        if (!act) return;
        perform(act);
        focus(`[data-go="ship${act.to}"]`);
        return;
      }
      // Up and down the rows, and the buttons that are no row's.
      const stops = [...panelButtons()].filter((b) => b.classList.contains('bm-pick') || !b.closest('.bm-row'));
      const from = here.closest('.bm-row')?.querySelector('.bm-pick') ?? here;
      const next = stops[Math.min(stops.length - 1, Math.max(0, stops.indexOf(from) + (back ? -1 : 1)))];
      if (!next) return;
      const line = next.getAttribute('data-row'), go = next.getAttribute('data-go');
      if (line !== null) row = line;
      else if (inLine(go)) choose(go); // (one of a line opens as it is come to)
      else {
        next.focus({ preventScroll: true });
        return;
      }
      redraw();
      focus(line !== null ? `[data-row="${line}"]` : `[data-go="${go}"]`);
      return;
    }
    const letter = { KeyM: 'move', KeyF: 'fix', KeyS: 'salvage', KeyT: 'down', KeyN: 'mark' }[e.code];
    if (!letter) return;
    took(); // M is the sound elsewhere
    // A thing in hand from the store; or the place or row the focus is on; or what is picked (the ships have one place on the map between them).
    const stored = held() && placeOf(held()) === 'store' ? held() : null, named = inPanel() ? here.closest('.bm-row')?.querySelector('.bm-pick') : null;
    const on = named?.getAttribute('data-go') ?? named?.getAttribute('data-row'); // (a row on sale is no thing of yours)
    const target = stored ?? (inLine(pick) && key === homeOf(pick) ? pick : key ?? (on && ['spot', 'lot', 'wall', 'store', 'ship', 'veh'].includes(placeOf(on)) && thingAt(progress.base, on) ? on : pick));
    if (!target || readOnly || e.repeat) return;
    if (letter === 'move') {
      if (!startMove(target)) onRefused();
      return;
    }
    const does = (act) => (letter === 'down' ? act.do === 'move' && act.to === 'store' : act.do === letter);
    const panel = move ? null : baseMapModel(progress, { ...ui(), move: null, pick: target }, { readOnly }).panel;
    const acts = panel ? [...panel.buttons, ...panel.parts.flatMap((p) => p.rows).filter((r) => r.key === target).flatMap((r) => [r.btn, ...(r.moves ?? [])]).filter(Boolean)] : [];
    const b = acts.find((x) => x.act.at === target && does(x.act)); // (a vehicle's panel is its Garage's, whose own buttons are not the vehicle's)
    if (!b) {
      if (!move && thingAt(progress.base, target)?.broken) onRefused();
      return;
    }
    if (pick !== target) {
      choose(target);
      redraw();
      focusAt(target);
      const does = JSON.stringify(b.act);
      [...panelButtons()].find((x) => x.getAttribute('data-do') === does)?.focus({ preventScroll: true }); // Enter goes on with what the key began
    }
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
    /** As it first opens: nothing picked, and you begin on the ground. */
    reset() {
      first = 'ground';
      pick = row = move = ask = pointer = null;
      at = 's1';
    },
  };
}
