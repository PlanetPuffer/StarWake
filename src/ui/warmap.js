// The war map's drawing (the war map design): two flat grounds and the line between them, open space along the top, the
// Bloom along the foot, the front's named places, the homes and you. It is a place, the same whoever flies: the Compact on
// the left in blue, the Hegemony on the right in bronze (mapplaces.js says where things stand, mapshapes.js holds the ships).
// Drawn when shown and when its size changes; nothing on it moves. The hangar's War tab shows it; the warp screen still has
// the old one (frontmap.js).
import { mapSummary } from './frontmapmodel.js';
import { LEFT, homesOn, land, lineOn, placesOf } from './mapplaces.js';
import { SHAPES } from './mapshapes.js';

const SVG = 'http://www.w3.org/2000/svg';
const INK = '#e6edf7';
/** A ground: its shade off the line (`far`) and along it (`near`), and its named places' colours, a world's three and its name's. */
const GROUNDS = {
  compact: { far: '#0f2542', near: '#143052', place: ['#4a6c99', '#2c4568', '#6d8fbd'], name: '#7f9cc4' },
  hegemony: { far: '#2b1e20', near: '#38272a', place: ['#80594e', '#533a35', '#a17768'], name: '#a98577' },
};
/** A home: its name, its world (its colour, its shade, its mark) and its name's colour. */
const HOMES = {
  compact: { name: 'COMPACT', look: 'sea', world: ['#3a70bb', '#254f8c', '#6a9bdb'], word: '#8fbcff' },
  hegemony: { name: 'HEGEMONY', look: 'ring', world: ['#9c6552', '#6d4538', '#bd8b78'], word: '#e0a68f' },
  bloom: { name: 'YOUR HIVE', look: 'spots', world: ['#1f8a7c', '#125a55', '#8ff0dd'], word: '#8ff0dd' },
};
/** Your ship's body and what the light strikes on it. */
const YOU = ['#9db4cc', '#ffffff'];

const node = (tag, attrs, parent, text) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};
const n1 = (v) => Math.round(v * 10) / 10;
const pathOf = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${n1(x)} ${n1(y)}`).join('');

/** `text` with its middle at `x`, standing on `y`, in the display font, or `mono`; `gap` between its letters, in ems. */
const say = (x, y, text, size, fill, to, { mono = false, gap = 0 } = {}) =>
  node('text', { x: n1(x), y: n1(y), fill, 'text-anchor': 'middle', style: `font:${mono ? 500 : 600} ${n1(size)}px var(--font-${mono ? 'mono' : 'display'});letter-spacing:${gap}em` }, to, text);

let discs = 0; // so that every world's clip has its own id on the page
/** A world: a flat disc, one shade, one mark (`look`). */
function world(x, y, r, look, [base, shade, mark], to) {
  const g = node('g', { transform: `translate(${n1(x)} ${n1(y)}) rotate(-16)` }, to), id = `war-map-disc-${discs++}`;
  node('circle', { r }, node('clipPath', { id }, g));
  const ring = (near) => node('path', { d: `M${-1.75 * r} 0A${1.75 * r} ${0.5 * r} 0 0 ${near} ${1.75 * r} 0`, fill: 'none', stroke: mark, 'stroke-width': Math.max(1.5, r * 0.11) }, g);
  if (look === 'ring') ring(1);
  const disc = node('g', { 'clip-path': `url(#${id})` }, g);
  node('circle', { r, fill: base }, disc);
  if (look === 'band') node('rect', { x: -r, y: -0.12 * r, width: 2 * r, height: 0.42 * r, fill: mark }, disc);
  if (look === 'sea') node('path', { d: `M${-r} ${-0.1 * r}Q${-0.4 * r} ${-0.55 * r} ${0.1 * r} ${-0.1 * r}T${r} ${-0.2 * r}V${0.25 * r}Q${0.3 * r} ${0.6 * r} ${-0.2 * r} ${0.25 * r}T${-r} ${0.3 * r}Z`, fill: mark }, disc);
  if (look === 'cap') node('path', { d: `M${-r} ${-0.5 * r}Q0 ${-0.2 * r} ${r} ${-0.5 * r}V${-r}H${-r}Z`, fill: mark }, disc);
  if (look === 'spots') for (const [cx, cy, rx, ry] of [[-0.35, -0.3, 0.26, 0.2], [0.2, 0.35, 0.2, 0.15], [-0.5, 0.35, 0.12, 0.12]]) node('ellipse', { cx: cx * r, cy: cy * r, rx: rx * r, ry: ry * r, fill: mark }, disc);
  node('path', { d: `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${1.45 * r} ${1.45 * r} 0 0 0 0 ${-r}Z`, fill: shade, opacity: 0.8, transform: 'rotate(38)' }, disc);
  if (look === 'ring') ring(0);
}

/** The map of `view` (frontmapmodel.js warTabView) into `parent`, `w` by `h`, `ship` the one you fly. */
function draw(parent, w, h, view, ship) {
  const svg = node('svg', { viewBox: `0 0 ${w} ${h}`, width: '100%', height: '100%', 'aria-hidden': 'true', focusable: 'false' }, parent);
  const { side } = view, L = land(w, h, lineOn(view.line, view.near), side), { k, front, top, foot } = L;
  const moved = view.from !== null && view.from !== view.line, was = moved ? land(w, h, lineOn(view.from, view.near), side).front : null;
  const down = Array.from({ length: 61 }, (_, i) => (i / 60) * h), across = Array.from({ length: 121 }, (_, i) => (i / 120) * w);

  // The grounds, each a shade lighter along the line; the line, and where it stood; open space and the Bloom over its two ends.
  const lane = 0.06 * w, ground = (off, edge, fill, id) => node('path', { class: `war-map-ground-${id}`, d: `${pathOf(down.map((y) => [front(y) + off, y]))}L${edge} ${h}L${edge} 0Z`, fill }, svg);
  node('rect', { width: w, height: h, fill: GROUNDS.hegemony.near }, svg);
  ground(0, 0, GROUNDS.compact.near, 'compact');
  ground(-lane, 0, GROUNDS.compact.far, 'compact');
  ground(lane, w, GROUNDS.hegemony.far, 'hegemony');
  // Its ends are under the two strips, short of the map's edges.
  const line = (at, attrs) => node('path', { d: pathOf(down.slice(1, -1).map((y) => [at(y), y])), fill: 'none', stroke: INK, ...attrs }, svg);
  if (was) line(was, { class: 'war-map-was', 'stroke-width': 1.5, 'stroke-dasharray': '3 6', opacity: 0.5 });
  line(front, { class: 'war-map-line', 'stroke-width': 2.5 * k });
  const strip = (shore, edge, fill, stroke) => {
    const d = pathOf(across.map((x) => [x, shore(x)]));
    node('path', { class: 'war-map-strip', d: `${d}L${w} ${edge}L0 ${edge}Z`, fill }, svg);
    node('path', { d, fill: 'none', stroke, 'stroke-width': 1.5 }, svg);
  };
  strip(top, 0, '#070b14', '#3a475e');
  strip(foot, h, '#0a3a36', '#1c8f80');
  const small = Math.max(10.5, 14 * k);
  say(w / 2, 25 * k, 'OPEN SPACE', small, '#7f8ca6', svg, { gap: 0.14 });
  say(w / 2, h - 15 * k, 'THE BLOOM', small, '#4db5a6', svg, { gap: 0.14 });

  // The front's places, each in the colour of the ground it is on: none over a home, you or another, and the line never runs through a name.
  const homes = homesOn(L, side), ahead = view.near === LEFT ? 1 : -1, own = homes[side];
  const you = own && { x: own.x + 76 * k * ahead, y: own.y - 4 };
  const taken = [...Object.values(homes).map((p) => ({ x: p.x, y: p.y + 12 * k, w: 118 * k, h: 90 * k })), ...(you ? [{ x: you.x, y: you.y + 8 * k, w: 52 * k, h: 72 * k }] : [])];
  for (const p of placesOf(view.seed, view.name)) {
    const r = p.r * k, half = p.name.length * small * 0.31 + 4, low = r + 20 * k;
    const y = Math.max(top(p.x * w) + r + 12, Math.min(foot(p.x * w) - low - 8, p.y * h)), foot0 = y + low; // clear of the shores
    const lines = [front, was].filter(Boolean).flatMap((at) => [y - r, y + r, foot0].map(at)), left = p.x * w < front(y);
    const x = lines.every((l) => Math.abs(p.x * w - l) > half) ? p.x * w : left ? Math.min(...lines) - half : Math.max(...lines) + half;
    if (taken.some((t) => Math.abs(t.x - x) < half + t.w / 2 && t.y - t.h / 2 < foot0 && t.y + t.h / 2 > y - r) || y - r < top(x) + 8 || foot0 > foot(x) - 4) continue;
    taken.push({ x, y: (y - r + foot0) / 2, w: 2 * half, h: foot0 - y + r });
    const { place, name } = GROUNDS[left ? 'compact' : 'hegemony'];
    world(x, y, r, p.look, place, svg);
    say(x, y + r + 16 * k, p.name, small, name, svg, { mono: true });
  }
  for (const [id, { x, y }] of Object.entries(homes)) {
    const { name, look, world: tones, word } = HOMES[id];
    world(x, y, 25 * k, look, tones, svg);
    say(x, y + 49 * k, name, Math.max(11.5, 17 * k), word, svg, { gap: 0.08 });
  }
  if (!you) return;
  const s = SHAPES[ship], size = 0.4 * k, g = node('g', { class: 'war-map-you', transform: `translate(${n1(you.x - (ahead * s.w * size) / 2)} ${n1(you.y - (s.h * size) / 2)}) scale(${n1(1000 * ahead * size) / 1000} ${n1(1000 * size) / 1000})`, 'fill-rule': 'evenodd' }, svg);
  node('path', { d: s.body, fill: YOU[0] }, g);
  node('path', { d: s.lit, fill: YOU[1] }, g);
  say(you.x, you.y + 38 * k, 'You', Math.max(12, 16 * k), '#ffffff', svg);
}

let watch = null; // what watches the size of the map on the page: one map at a time
/**
 * The War tab's map for `view` (frontmapmodel.js warTabView) into `parent`, with `ship`, the one you fly, beside your home:
 * `<div class="war-map">` holding its drawing, made to the box's size and again when that changes, and its sentence for a
 * screen reader. Returns the box.
 */
export function drawWarMap(parent, view, ship) {
  const box = document.createElement('div'), said = document.createElement('p');
  box.className = 'war-map';
  said.className = 'sr-only';
  said.textContent = mapSummary(view, LEFT);
  box.appendChild(said);
  parent.appendChild(box);
  let w = 0, h = 0;
  const fit = () => {
    const { clientWidth, clientHeight } = box;
    if (!clientWidth || !clientHeight || (clientWidth === w && clientHeight === h)) return; // not shown, or as it was
    [w, h] = [clientWidth, clientHeight];
    box.querySelector('svg')?.remove();
    draw(box, w, h, view, ship);
  };
  fit();
  watch?.disconnect();
  watch = new ResizeObserver(fit);
  watch.observe(box);
  return box;
}

/** The map's caption on the War tab: the front's name. */
export const mapTitle = (view) => `FRONT · ${view.name.toUpperCase()}`;
