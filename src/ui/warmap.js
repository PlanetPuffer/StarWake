// The war map's drawing (the war map design): two flat grounds and the line between them, open space along the top, the
// Bloom along the foot, the front's named places, the homes and you. It is a place, the same whoever flies: the Compact on
// the left in blue, the Hegemony on the right in bronze (mapplaces.js says where things stand, mapshapes.js holds the ships,
// mapsymbols.js what each choice looks like). Drawn when shown and when its size changes; nothing on it moves. The hangar's
// War tab shows it, and the warp screen (route.js) with the choices of the route and the way you came.
import { hashSeed } from '../core/rng.js';
import { mapSummary, zoneOf } from './frontmapmodel.js';
import { LEFT, OLD_ROAD, along, dotsOf, homeAt, homesOn, land, legsOf, lineOn, markOf, meets, placesOf, shoreOf, spotsFor, wayOver, youAt } from './mapplaces.js';
import { SHAPES } from './mapshapes.js';
import { TONES, WORLDS, symbolOf } from './mapsymbols.js';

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
/** The lights of a city's night side: where each is on a world of radius 1. */
const LIGHTS = [[0.45, -0.25], [0.62, 0.05], [0.4, 0.3], [0.2, 0.62], [0.68, 0.32]];
/** A world: a flat disc, one shade, one mark (`look`). */
function world(x, y, r, look, [base, shade, mark], to) {
  const g = node('g', { transform: `translate(${n1(x)} ${n1(y)}) rotate(-16)` }, to), id = `war-map-disc-${discs++}`;
  node('circle', { r }, node('clipPath', { id }, g));
  const ring = (near) => node('path', { d: `M${-1.75 * r} 0A${1.75 * r} ${0.5 * r} 0 0 ${near} ${1.75 * r} 0`, fill: 'none', stroke: mark, 'stroke-width': Math.max(1.5, r * 0.11) }, g);
  if (look === 'ring') ring(1);
  const disc = node('g', { 'clip-path': `url(#${id})` }, g);
  node('circle', { r, fill: base }, disc);
  if (look === 'band') node('rect', { x: -r, y: -0.12 * r, width: 2 * r, height: 0.42 * r, fill: mark }, disc);
  if (look === 'belts') for (const [y, h] of [[-0.62, 0.16], [-0.24, 0.3], [0.3, 0.2], [0.68, 0.12]]) node('rect', { x: -r, y: y * r, width: 2 * r, height: h * r, fill: mark }, disc);
  if (look === 'sea') node('path', { d: `M${-r} ${-0.1 * r}Q${-0.4 * r} ${-0.55 * r} ${0.1 * r} ${-0.1 * r}T${r} ${-0.2 * r}V${0.25 * r}Q${0.3 * r} ${0.6 * r} ${-0.2 * r} ${0.25 * r}T${-r} ${0.3 * r}Z`, fill: mark }, disc);
  if (look === 'cap') node('path', { d: `M${-r} ${-0.5 * r}Q0 ${-0.2 * r} ${r} ${-0.5 * r}V${-r}H${-r}Z`, fill: mark }, disc);
  if (look === 'spots') for (const [cx, cy, rx, ry] of [[-0.35, -0.3, 0.26, 0.2], [0.2, 0.35, 0.2, 0.15], [-0.5, 0.35, 0.12, 0.12]]) node('ellipse', { cx: cx * r, cy: cy * r, rx: rx * r, ry: ry * r, fill: mark }, disc);
  if (look === 'cracks') node('path', { d: `M${-r} ${-0.2 * r}L${-0.45 * r} ${-0.05 * r}L${-0.2 * r} ${-0.45 * r}L${0.3 * r} ${-0.15 * r}M${-0.45 * r} ${-0.05 * r}L${-0.25 * r} ${0.45 * r}L${0.25 * r} ${0.4 * r}L${0.45 * r} ${0.85 * r}`, fill: 'none', stroke: mark, 'stroke-width': r * 0.13, 'stroke-linejoin': 'round' }, disc);
  node('path', { d: `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${1.45 * r} ${1.45 * r} 0 0 0 0 ${-r}Z`, fill: shade, opacity: 0.8, transform: 'rotate(38)' }, disc);
  if (look === 'lights') for (const [cx, cy] of LIGHTS) node('circle', { cx: cx * r, cy: cy * r, r: 0.075 * r, fill: mark }, disc);
  if (look === 'ring') ring(0);
}

/** A ship's shape in the two tones of `tone`, its middle at (x, y), `w` by `h`, bow to the right, or `back`: to the left; `dark`: its dark tone alone (one on a light deck). */
function shipAt({ ship, tone, x, y, w, h, back, dark }, to, cls) {
  const s = SHAPES[ship], k = w / s.w, g = node('g', { ...(cls && { class: cls }), transform: `translate(${n1(x - (back ? -w : w) / 2)} ${n1(y - h / 2)}) scale(${(back ? -k : k).toFixed(4)} ${k.toFixed(4)})`, 'fill-rule': 'evenodd' }, to), [body, lit] = TONES[tone];
  node('path', { d: s.body, fill: body }, g);
  if (!dark) node('path', { d: s.lit, fill: lit }, g);
}

/** The picture of choice `c` (choose), in its box. */
function picture(c, k, to) {
  const g = node('g', { class: 'war-map-choice', transform: `translate(${n1(c.x)} ${n1(c.y - c.up)}) scale(${n1(1000 * k * c.small) / 1000})` }, to);
  for (const p of c.pieces) {
    if (p.stroke) node('path', { d: `M${p.x + 5} ${-p.stroke / 2}C${p.x + 9} ${-p.stroke / 6} ${p.x - 9} ${p.stroke / 6} ${p.x - 5} ${p.stroke / 2}`, fill: 'none', stroke: INK, 'stroke-width': 3, 'stroke-linecap': 'round' }, g); // a piece of the front line
    else if (p.world) {
      const [base, shade, look, mark] = WORLDS[p.world];
      world(p.x, p.y, p.r, look, [base, shade, mark], g);
    } else if (p.post !== undefined) node('rect', { x: p.x - 5, y: p.y - 5, width: 10, height: 10, fill: p.post ? TONES[p.post][1] : 'none', stroke: p.post ? TONES[p.post][1] : INK, 'stroke-width': 2 }, g);
    else if (p.path) node('path', { d: p.path, fill: p.fill }, g);
    else shipAt(p, g);
  }
}

/** The way from the pilot's own ground to the rival's, for whoever's is `near`: 1 to the right, -1 to the left. */
const aheadOf = (near) => (near === LEFT ? 1 : -1);
/** Whether card `card` in `zone` lies on the Compact's ground: a raid and a border on their holder's, all else on the near side's or across. */
const leftOf = (card, zone, near) => (zone === 'border' || zone === 'raid' ? card.territory.sides[0] === LEFT : zone === 'yours' ? near === LEFT : near !== LEFT);

/** A choice's name, times the map's scale: how high it is and how wide its key; its two lines' sizes, the second no smaller than `least`. */
export const PLATE = { h: 50, key: 34, kind: 22, what: 15, least: 11.5 };
/** What gives way, in this order, where choices do not fit: the room between them, their pictures' size, and their names over the line (see mapplaces.js spotsFor). */
const EASED = [[1, 0, 1], [1, 0, 0.5], [0.8, 0, 0.5], [0.8, 0.35, 0], [0.6, 0.35, 0], [0.6, 0.8, 0], [0.4, 1, -1]];
/**
 * The choices of `cards` on land `L`, for a view `v` with the way you came (`trail`, mapplaces.js markOf): each its symbol
 * (mapsymbols.js symbolOf) with where it is (`x`, `y`, its middle, `w`, `h`, `up`, how far its picture's middle is over it),
 * its `zone`, its name's width (`nameW`) and how large its picture is (`small`, of 1): at full size and well apart if they
 * fit, else as EASED says. `long(text, size, mono)` is how wide a text of that size is, in the display font or `mono`.
 */
export function choose(cards, L, v, long) {
  const { k } = L, ahead = aheadOf(v.near), way = wayOver(v.trail, L, ahead), homes = Object.values(homesOn(L, v.side));
  const all = cards.map((card) => {
    const symbol = symbolOf(card, v.side), zone = zoneOf(card, v);
    return { ...symbol, zone, left: leftOf(card, zone, v.near), up: 30 * k, nameW: Math.max(long(symbol.kind, PLATE.kind * k), long(symbol.what, Math.max(PLATE.least, PLATE.what * k), true)) + 56 * k };
  });
  let sized;
  for (const [small, over, apart] of EASED) {
    sized = all.map((c) => ({ ...c, small, w: Math.max(c.nameW, c.w * k * small) + 10, h: c.h * k * small + 60 * k + 8 }));
    const spots = spotsFor(sized, L, { way, seed: hashSeed(v.seed, v.runSeed), ahead, homes, over, apart });
    if (spots) return sized.map((c, i) => ({ ...c, ...spots[i] }));
  }
  return sized.map((c, i) => ({ ...c, x: i % 2 ? Math.min(0.75 * L.w, L.w - c.w / 2) : Math.max(0.25 * L.w, c.w / 2), y: ((Math.floor(i / 2) + 0.5) / Math.ceil(sized.length / 2)) * L.h })); // nothing fits: two by two and none over the edge, so that all can still be picked
}

/** Where the sectors flown stood as shares of the map, your home first (of no side, open space): `v.way`, or as the run's first sector is left, that one placed alone. */
export function trailOf(v, L, long) {
  const home = homesOn(L, v.side)[v.side], from = home ? [home.x / L.w, home.y / L.h] : [0.5, 0];
  return [from, ...(v.way.length ? v.way : [markOf(choose([v.leaving], L, { ...v, trail: [from] }, long)[0], L)])];
}

/** The way you came (mapplaces.js dotsOf) on the map: its line, which stops short of a choice, and a dot a sector. */
function drawWay({ start, dots, you }, chosen, L, homes, to) {
  const { w, h, k } = L, id = `war-map-way-${discs++}`, gap = 10 * k, mask = node('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: w, height: h }, to), g = node('g', { class: 'war-map-way', mask: `url(#${id})` }, to);
  node('rect', { width: w, height: h, fill: '#fff' }, mask);
  for (const c of chosen) node('rect', { x: n1(c.x - c.w / 2 - gap), y: n1(c.y - c.h / 2 - gap), width: n1(c.w + 2 * gap), height: n1(c.h + 2 * gap), fill: '#000' }, mask);
  const legs = legsOf([...(start ? [start] : []), ...dots, you], chosen, L, homes);
  for (const [a, b, c, d] of legs) node('path', { d: `M${a.map(n1).join(' ')}C${[b, c, d].map((p) => p.map(n1).join(' ')).join(' ')}`, fill: 'none', stroke: INK, 'stroke-width': 1.5, opacity: 0.4 }, g);
  for (const { x, y } of dots) node('circle', { class: 'war-map-dot', cx: n1(x), cy: n1(y), r: n1(4 * k), fill: '#a9b9cf' }, to);
  return legs;
}

/**
 * The map of `view` (frontmapmodel.js warTabView, or routeMapView with the route's `cards`) into `parent`, `w` by `h`,
 * `ship` the one you fly. Returns the choices as placed (choose), `trail`, the sectors flown (as markOf says, your home first), and the land.
 */
function draw(parent, w, h, view, ship) {
  const svg = node('svg', { viewBox: `0 0 ${w} ${h}`, width: '100%', height: '100%', 'aria-hidden': 'true', focusable: 'false' }, parent);
  const { side } = view, L = land(w, h, lineOn(view.line, view.near), side), { k, front } = L;
  const moved = view.from !== null && view.from !== view.line, was = moved ? land(w, h, lineOn(view.from, view.near), side).front : null;
  const down = Array.from({ length: 61 }, (_, i) => (i / 60) * h), across = Array.from({ length: 121 }, (_, i) => (i / 120) * w);
  const trail = view.cards ? trailOf(view, L, textWidth) : null, chosen = trail ? choose(view.cards, L, { ...view, trail }, textWidth) : [];
  const top = shoreOf('open', L.top, chosen, L), foot = shoreOf('bloom', L.foot, chosen, L);

  // The grounds, each a shade lighter along the line; the line, and where it stood; open space and the Bloom over its two ends.
  const lane = 0.06 * w, ground = (off, edge, fill, id) => node('path', { class: `war-map-ground-${id}`, d: `${pathOf(down.map((y) => [front(y) + off, y]))}L${edge} ${h}L${edge} 0Z`, fill }, svg);
  node('rect', { width: w, height: h, fill: GROUNDS.hegemony.near }, svg);
  ground(0, 0, GROUNDS.compact.near, 'compact');
  ground(-lane, 0, GROUNDS.compact.far, 'compact');
  ground(lane, w, GROUNDS.hegemony.far, 'hegemony');
  // The Starwake's old road, under all that has come since: the one line the war does not move.
  const [from, ...bends] = OLD_ROAD.map(([x, y]) => `${n1(x * w)} ${n1(y * h)}`);
  node('path', { class: 'war-map-road', d: `M${from}C${bends.join(' ')}`, fill: 'none', stroke: '#ffc98a', 'stroke-width': 3.5 * k, opacity: 0.3 }, svg);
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

  // Where you are, and the way you came. On the War tab, beside your home.
  const homes = homesOn(L, side), ahead = aheadOf(view.near), at = Object.values(homes), way = trail && dotsOf(wayOver(trail, L, ahead), chosen, L, at);
  const you = way?.you ?? (homes[side] && { x: homes[side].x + 76 * k * ahead, y: homes[side].y - 4 });
  const legs = way ? drawWay(way, chosen, L, at, svg) : [];

  // Words and small things, each only where it has room: it gives way to a choice, a home, you and those before it.
  const small = Math.max(10.5, 14 * k), taken = [...chosen, ...(way?.dots ?? []).map(({ x, y }) => ({ x, y, w: 12 * k, h: 12 * k }))];
  const free = (b, gap = 0) => !taken.some((t) => meets(t, b, gap));
  // A home's name stands under it, or over it where a choice is in the way; a home that a choice covers is left out.
  const drawn = Object.entries(homes).map(([id, p]) => {
    const size = Math.max(11.5, 17 * k), half = HOMES[id].name.length * size * 0.36;
    return { id, ...p, size, name: [p.y + 49 * k, p.y - 35 * k].find((y) => !chosen.some((c) => meets(c, { x: p.x, y: y - size * 0.35, w: 2 * half, h: size * 0.8 }))) };
  }).filter((p) => p.name !== undefined && !chosen.some((c) => meets(c, { ...p, w: 54 * k, h: 54 * k })));
  taken.push(...drawn.map((p) => ({ ...homeAt(p, L), ...(p.name < p.y && { y: p.y - 8 * k }) })), ...(you ? [{ ...youAt(you, L), w: 52 * k, h: 72 * k }] : []));
  if (way) metAt(view, way, taken, L, small, svg);
  // Points of the way you can see: no name stands on it.
  const trod = legs.flatMap((leg) => Array.from({ length: 12 }, (_, i) => along(leg, (i + 0.5) / 12))).map(([x, y]) => ({ x, y, w: 6, h: 6 }));
  taken.push(...trod.filter((p) => !chosen.some((c) => meets(c, p))));
  for (const [y, text, fill] of [[25 * k, 'OPEN SPACE', '#7f8ca6'], [h - 15 * k, 'THE BLOOM', '#4db5a6']]) {
    const at = [0.5, 0.3, 0.7, 0.18, 0.82].map((x) => x * w).find((x) => free({ x, y: y - 5 * k, w: 130 * k, h: 16 * k }, 4));
    if (at) say(at, y, text, small, fill, svg, { gap: 0.14 });
  }
  // The front's places, each in the colour of the ground it is on: the line never runs through a name.
  for (const p of placesOf(view.seed, view.name)) {
    const r = p.r * k, half = p.name.length * small * 0.31 + 4, low = r + 20 * k;
    const y = Math.max(top(p.x * w) + r + 12, Math.min(foot(p.x * w) - low - 8, p.y * h)), foot0 = y + low; // clear of the shores
    const lines = [front, was].filter(Boolean).flatMap((at) => [y - r, y + r, foot0].map(at)), left = p.x * w < front(y);
    const x = lines.every((l) => Math.abs(p.x * w - l) > half) ? p.x * w : left ? Math.min(...lines) - half : Math.max(...lines) + half;
    const box = { x, y: (y - r + foot0) / 2, w: 2 * half, h: foot0 - y + r };
    if (!free(box) || y - r < top(x) + 8 || foot0 > foot(x) - 4) continue;
    taken.push(box);
    const { place, name } = GROUNDS[left ? 'compact' : 'hegemony'];
    world(x, y, r, p.look, place, svg);
    say(x, y + r + 16 * k, p.name, small, name, svg, { mono: true });
  }
  for (const { id, x, y, size, name: at } of drawn) {
    const { name, look, world: tones, word } = HOMES[id];
    world(x, y, 25 * k, look, tones, svg);
    say(x, at, name, size, word, svg, { gap: 0.08 });
  }
  if (you) {
    const { w: sw, h: sh } = SHAPES[ship], size = 0.4 * k;
    shipAt({ ship, tone: 'you', ...you, w: sw * size, h: sh * size, back: ahead < 0 }, svg, 'war-map-you');
    say(you.x, you.y + 38 * k, 'You', Math.max(12, 16 * k), '#ffffff', svg);
  }
  for (const c of chosen) picture(c, k, svg);
  return { chosen, trail, L };
}

/** The rivals met in a sector still shown, at its dot, or over you for the one you have just left: one mark, their names over it, or under it. */
function metAt(view, { dots, you }, taken, { w, k }, small, to) {
  const rivals = view.marks.filter((m) => m.kind === 'rival'), now = Math.max(1, view.way.length);
  for (const n of new Set(rivals.map((m) => m.sector))) {
    const here = n === now, dot = here ? { x: you.x, y: you.y - 30 * k } : dots.find((d) => d.n === n);
    if (!dot) continue;
    node('path', { class: 'war-map-met', d: `M${n1(dot.x)} ${n1(dot.y - 5 * k)}l${5 * k} ${5 * k}l${-5 * k} ${5 * k}l${-5 * k} ${-5 * k}Z`, fill: '#ff8074' }, to);
    const names = rivals.filter((m) => m.sector === n).map((m) => m.callsign).join(', '), wide = names.length * small * 0.62;
    const spots = [dot.y - 11 * k, ...(here ? [] : [dot.y + 20 * k])].flatMap((y) => [0, 0.35, -0.35].map((off) => [Math.max(wide / 2 + 6, Math.min(w - wide / 2 - 6, dot.x + off * wide)), y])); // over it, or to one hand
    const spot = spots.find(([x, y]) => y > small && !taken.some((t) => meets(t, { x, y: y - small * 0.35, w: wide, h: small * 0.8 })));
    if (!spot) continue; // no room: the sentence for a screen reader has them
    const [x, y] = spot;
    const word = say(x, y, names, small, '#ff8074', to, { mono: true });
    word.setAttribute('stroke', '#101a2c'); // read over the way that ends at you
    word.setAttribute('stroke-width', 4);
    word.setAttribute('paint-order', 'stroke');
    taken.push({ x, y: y - small * 0.35, w: wide, h: small });
  }
}

let pen = null; // what measures texts
/** How wide `text` is at `size` px as the map writes it, in the display font, or `mono`. */
export function textWidth(text, size, mono = false) {
  pen ??= document.createElement('canvas').getContext('2d');
  pen.font = `${mono ? 500 : 600} ${size}px ${getComputedStyle(document.documentElement).getPropertyValue(`--font-${mono ? 'mono' : 'display'}`)}`;
  return pen.measureText(text).width;
}

let watch = null; // what watches the size of the map on the page: one map at a time
/**
 * The map of `view` (see draw) into `parent`, with `ship`, the one you fly: `<div class="war-map">` holding its drawing,
 * made to the box's size and again when that changes or its fonts come in, and its sentence for a screen reader. `onDrawn(map)` is called after
 * each drawing, with what draw returns. Returns the box.
 */
export function drawWarMap(parent, view, ship, onDrawn = null) {
  const box = document.createElement('div'), said = document.createElement('p');
  box.className = 'war-map';
  said.className = 'sr-only';
  said.textContent = mapSummary(view);
  box.appendChild(said);
  parent.appendChild(box);
  let w = 0, h = 0;
  const fit = (again = false) => {
    const { clientWidth, clientHeight } = box;
    if (!clientWidth || !clientHeight || (again !== true && clientWidth === w && clientHeight === h)) return; // not shown, or as it was
    [w, h] = [clientWidth, clientHeight];
    box.querySelector('svg')?.remove();
    const map = draw(box, w, h, view, ship);
    onDrawn?.(map);
  };
  fit();
  if (document.fonts?.status === 'loading') document.fonts.ready.then(() => { if (box.isConnected) fit(true); }); // the names were measured before their fonts came
  watch?.disconnect();
  watch = new ResizeObserver(fit);
  watch.observe(box);
  return box;
}

/** The map's caption on the War tab: the front's name. */
export const mapTitle = (view) => `FRONT · ${view.name.toUpperCase()}`;
