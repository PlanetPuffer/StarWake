// The war map as it will be: two grounds, one line, open space at the top, the Bloom at the foot, where you have been, where
// you are and the ways on. Drawn once into an SVG; nothing on it moves.
import { SHAPES } from '../../../src/ui/mapshapes.js';
import { TONES, WORLDS, symbolOf } from './symbols.js';
import { LEFT, homesOn, land, placesOf } from '../../../src/ui/mapplaces.js';
import { SHOWN, shoreOf, spotsFor, wayOver } from './place.js';

const NS = 'http://www.w3.org/2000/svg';
const INK = '#e6edf7', KEY = '#9fe2ff';
/** A ground's two shades, off the line and along it, its home's world and its names' colour, by whose it is. */
const GROUNDS = {
  compact: { far: '#0f2542', near: '#143052', world: ['#3a70bb', '#254f8c', '#6a9bdb'], place: ['#4a6c99', '#2c4568', '#6d8fbd'], word: '#8fbcff', small: '#7f9cc4' },
  hegemony: { far: '#2b1e20', near: '#38272a', world: ['#9c6552', '#6d4538', '#bd8b78'], place: ['#80594e', '#533a35', '#a17768'], word: '#e0a68f', small: '#a98577' },
};
const LOOKS = { compact: 'sea', hegemony: 'ring' };
const SHORT = { compact: 'COMPACT', hegemony: 'HEGEMONY' };

export const node = (tag, attrs, parent, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; };
const n1 = (v) => Math.round(v * 10) / 10;
const dOf = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${n1(x)} ${n1(y)}`).join('');
/** The legs of a smooth line through `pts`, each a path, bent less at the top, so that it never leaves the map. */
const legs = (pts) => pts.slice(1).map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(pts.length - 1, i + 2)], t = 0.17;
  return `M${n1(b[0])} ${n1(b[1])}C${n1(b[0] + (p[0] - a[0]) * t)} ${n1(Math.max(6, b[1] + (p[1] - a[1]) * t))} ${n1(p[0] - (c[0] - b[0]) * t)} ${n1(Math.max(6, p[1] - (c[1] - b[1]) * t))} ${n1(p[0])} ${n1(p[1])}`;
});

const brush = document.createElement('canvas').getContext('2d');
const long = (font, t) => { brush.font = font; return brush.measureText(t).width; };
const DISPLAY = '"Chakra Petch", sans-serif', MONO = '"IBM Plex Mono", monospace';
export const say = (x, y, text, size, fill, { mono = false, weight = 600, gap = 0, anchor = 'middle' } = {}, to) =>
  node('text', { x: n1(x), y: n1(y), fill, 'text-anchor': anchor, style: `font:${weight} ${size}px ${mono ? MONO : DISPLAY};letter-spacing:${gap}em` }, to, text);

let clips = 0;
/** A world: a flat disc, one shade, one mark. */
export function world(x, y, r, look, [base, shade, mark], to) {
  const g = node('g', { transform: `translate(${n1(x)} ${n1(y)}) rotate(-16)` }, to), id = `disc${clips++}`;
  node('circle', { r }, node('clipPath', { id }, g));
  const ring = (from) => node('path', { d: `M${-1.75 * r} 0A${1.75 * r} ${0.5 * r} 0 0 ${from} ${1.75 * r} 0`, fill: 'none', stroke: mark, 'stroke-width': Math.max(1.5, r * 0.11) }, g);
  if (look === 'ring') ring(1);
  const disc = node('g', { 'clip-path': `url(#${id})` }, g), dot = (cx, cy, a, b = a) => node('ellipse', { cx: cx * r, cy: cy * r, rx: a * r, ry: b * r, fill: mark }, disc);
  node('circle', { r, fill: base }, disc);
  if (look === 'band') node('rect', { x: -r, y: -0.12 * r, width: 2 * r, height: 0.42 * r, fill: mark }, disc);
  if (look === 'sea') node('path', { d: `M${-r} ${-0.1 * r}Q${-0.4 * r} ${-0.55 * r} ${0.1 * r} ${-0.1 * r}T${r} ${-0.2 * r}V${0.25 * r}Q${0.3 * r} ${0.6 * r} ${-0.2 * r} ${0.25 * r}T${-r} ${0.3 * r}Z`, fill: mark }, disc);
  if (look === 'cap') node('path', { d: `M${-r} ${-0.5 * r}Q0 ${-0.2 * r} ${r} ${-0.5 * r}V${-r}H${-r}Z`, fill: mark }, disc);
  if (look === 'spots') { dot(-0.35, -0.3, 0.26, 0.2); dot(0.2, 0.35, 0.2, 0.15); dot(-0.5, 0.35, 0.12); }
  if (look === 'cracks') node('path', { d: `M${-r} ${-0.2 * r}L${-0.45 * r} ${-0.05 * r}L${-0.2 * r} ${-0.45 * r}L${0.3 * r} ${-0.15 * r}M${-0.45 * r} ${-0.05 * r}L${-0.25 * r} ${0.45 * r}L${0.25 * r} ${0.4 * r}L${0.45 * r} ${0.85 * r}`, fill: 'none', stroke: mark, 'stroke-width': r * 0.13, 'stroke-linejoin': 'round' }, disc);
  node('path', { d: `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${1.45 * r} ${1.45 * r} 0 0 0 0 ${-r}Z`, fill: shade, opacity: 0.8, transform: 'rotate(38)' }, disc);
  if (look === 'lights') for (const [cx, cy] of [[0.45, -0.25], [0.62, 0.05], [0.4, 0.3], [0.2, 0.62], [0.68, 0.32]]) dot(cx, cy, 0.075); // on its night side
  if (look === 'ring') ring(0);
}
/** A ship's shape in its two tones, bow to the right, or `back`: to the left. */
export function drawShip({ ship, tone, x, y, w, h, back, dark }, to) {
  const s = SHAPES[ship], k = w / s.w, g = node('g', { transform: `translate(${n1(x - (back ? -w : w) / 2)} ${n1(y - h / 2)}) scale(${(back ? -k : k).toFixed(4)} ${k.toFixed(4)})`, 'fill-rule': 'evenodd' }, to), [body, lit] = TONES[tone];
  node('path', { d: s.body, fill: body }, g);
  if (!dark) node('path', { d: s.lit, fill: lit }, g); // one on a light deck is its dark tone alone
}
/** A symbol's picture (symbols.js) about (x, y), `k` times its size. */
export function picture(symbol, x, y, k, to) {
  const g = node('g', { transform: `translate(${n1(x)} ${n1(y)}) scale(${k})` }, to);
  for (const p of symbol.pieces) if (p.stroke) node('path', { d: `M${p.x + 5} ${-p.stroke / 2}C${p.x + 9} ${-p.stroke / 6} ${p.x - 9} ${p.stroke / 6} ${p.x - 5} ${p.stroke / 2}`, fill: 'none', stroke: INK, 'stroke-width': 3, 'stroke-linecap': 'round' }, g);
  else if (p.world) { const [base, shade, look, mark] = WORLDS[p.world]; world(p.x, p.y, p.r, look, [base, shade, mark], g); } else drawShip(p, g);
}

/** A choice's name: its key, its kind and what it is, its left top corner at (x, y). */
const plate = (s, i, k, on, x, y, to) => {
  const h = 50 * k, key = 34 * k;
  node('rect', { x: n1(x), y: n1(y), width: n1(s.nameW), height: n1(h), fill: '#070d18', stroke: on ? '#6ff3ff' : 'none', 'stroke-width': 2 }, to);
  node('rect', { x: n1(x), y: n1(y), width: n1(key), height: n1(h), fill: KEY }, to);
  say(x + key / 2, y + 33 * k, i + 1, 22 * k, '#04060c', { mono: true }, to);
  say(x + 44 * k, y + 22 * k, s.kind, 22 * k, '#ffffff', { anchor: 'start' }, to);
  say(x + 44 * k, y + 41 * k, s.what, Math.max(11.5, 15 * k), KEY, { mono: true, weight: 500, anchor: 'start' }, to);
};

/** Whose ground a card is on: frontmapmodel.js zoneOf, with the zones named for the ground, and a Bloom pilot's own, a border of the two navies and a raid on the near side told apart. */
export function zoneOf(card, { near, far, side }) {
  const t = card.territory, foe = t.sides[0];
  if (card.battle) return 'line';
  if (side === 'bloom' && t.kind === 'yours') return 'bloom'; // a Bloom pilot's own ground
  if (card.capital && foe !== 'bloom') return foe === near ? 'yours' : 'raid';
  if (t.kind === 'yours') return 'yours';
  if (t.kind === 'border') return t.sides.every((s) => s === near || s === far) ? 'line' : 'border';
  if (t.kind === 'open') return 'open';
  return foe === 'bloom' ? 'bloom' : foe === near ? 'yours' : card.mix?.role === 'attack' ? 'attack' : 'rival';
}

/** The way from the pilot's own ground to the rival's, for whoever's is `near`: 1 to the right, -1 to the left. */
export const aheadOf = (near) => (near === LEFT ? 1 : -1);

/** Whether card `card` in `zone` lies on the Compact's ground: a raid and a border on their holder's, all else on the near side's or across. */
const leftOf = (card, zone, near) => (zone === 'border' || zone === 'raid' ? card.territory.sides[0] : zone === 'yours' ? near : near === LEFT ? 'hegemony' : LEFT) === LEFT;

/** The choices of `cards` on land `L`, sized and placed: at full size and well apart if they fit, else closer, then their pictures smaller, then their names over the line. */
export function choose(cards, L, v) {
  const { k } = L, sides = { near: v.near, far: v.far, side: v.side };
  for (const [small, over, apart] of [[1, 0, 1], [1, 0, 0.5], [0.8, 0, 0.5], [0.8, 0.35, 0], [0.6, 0.35, 0], [0.6, 0.8, 0], [0.4, 1, -1]]) {
    const list = cards.map((card) => {
      const s = symbolOf(card, v.side), nameW = Math.max(long(`600 ${22 * k}px ${DISPLAY}`, s.kind), long(`500 ${Math.max(11.5, 15 * k)}px ${MONO}`, s.what)) + 56 * k, p = k * small;
      return { ...s, card, nameW, p, zone: zoneOf(card, sides), left: leftOf(card, zoneOf(card, sides), v.near), w: Math.max(nameW, s.w * p) + 10, h: s.h * p + 60 * k + 8, up: 30 * k };
    });
    const spots = spotsFor(list, L, { ...v, ahead: aheadOf(v.near), homes: Object.values(homesOn(L, v.side)), over, apart });
    if (spots) return list.map((s, i) => ({ ...s, ...spots[i], small }));
    if (apart < 0) return list.map((s, i) => ({ ...s, small, nofit: true, x: ((i % 2 ? 0.75 : 0.25)) * L.w, y: ((Math.floor(i / 2) + 0.5) / Math.ceil(list.length / 2)) * L.h })); // nothing fits: two by two, so that all can still be picked
  }
}

/**
 * The map `v` into `parent`, `w` by `h`: `{ side, near, far, line, from (both as on the map: lineOn), seed, front, trail, run, cards, on, ship }` (`trail`
 * the spots of the sectors flown as shares, the last where you are; none on the War tab, whose `from` is where the line stood).
 */
export function draw(parent, w, h, v) {
  const svg = node('svg', { viewBox: `0 0 ${w} ${h}`, width: w, height: h, style: 'position:absolute;inset:0;display:block' }, parent), L = land(w, h, v.line, v.side), { k, front } = L;
  const A = GROUNDS.compact, B = GROUNDS.hegemony, homes = homesOn(L, v.side), ahead = aheadOf(v.near);
  const chosen = v.cards ? choose(v.cards, L, v) : [];
  const down = Array.from({ length: 61 }, (_, i) => (i / 60) * h), wide = Array.from({ length: 121 }, (_, i) => (i / 120) * w), foot = shoreOf('bloom', L.foot, chosen, L), top = shoreOf('open', L.top, chosen, L);

  // The grounds, each a shade lighter along the line; the line; open space and the Bloom over its two ends.
  const ground = (off, edge, fill) => node('path', { d: `${dOf(down.map((y) => [front(y) + off, y]))}L${edge} ${h}L${edge} 0Z`, fill }, svg), lane = 0.06 * w;
  node('rect', { width: w, height: h, fill: B.near }, svg);
  ground(0, 0, A.near); ground(-lane, 0, A.far); ground(lane, w, B.far);
  if (v.from !== undefined && v.from !== null) { const was = land(w, h, v.from, v.side).front; node('path', { d: dOf(down.map((y) => [was(y), y])), fill: 'none', stroke: INK, 'stroke-width': 1.5, 'stroke-dasharray': '3 6', opacity: 0.5 }, svg); }
  node('path', { d: dOf(down.map((y) => [front(y), y])), fill: 'none', stroke: INK, 'stroke-width': 2.5 * k }, svg);
  const band = (at, edge, fill, stroke) => { const d = dOf(wide.map((x) => [x, at(x)])); node('path', { d: `${d}L${w} ${edge}L0 ${edge}Z`, fill }, svg); node('path', { d, fill: 'none', stroke, 'stroke-width': 1.5 }, svg); };
  band(top, 0, '#070b14', '#3a475e'); band(foot, h, '#0a3a36', '#1c8f80');

  // Quiet things: open space's and the Bloom's names, where there is room; the places; the homes; the way you came.
  const taken = [...chosen, ...Object.values(homes).map(({ x, y }) => ({ x, y: y + 12 * k, w: 110 * k, h: 90 * k }))], free = (x, y, a, b) => taken.every((c) => Math.abs(c.x - x) > (c.w + a) / 2 + 4 || Math.abs(c.y - y) > (c.h + b) / 2 + 2);
  const way = v.trail?.length ? wayOver(v.trail, L, ahead) : null, flown = (way ?? []).slice(-SHOWN - 1).map(({ x, y }) => [x, y]);
  const [ux, uy] = way ? flown.at(-1) : ((at) => [at.x + 76 * k * ahead, at.y - 4])(homes[v.side] ?? homes.compact);
  const spot = (y, a) => [0.5, 0.3, 0.7, 0.18, 0.82].map((x) => x * w).find((x) => free(x, y, a, 16) && flown.every(([p, q]) => Math.abs(p - x) > a / 2 + 10 || Math.abs(q - y) > 24 * k)), small = Math.max(10.5, 14 * k);
  const ox = spot(20 * k, 130 * k), bx = spot(h - 20 * k, 110 * k);
  if (ox) say(ox, 25 * k, 'OPEN SPACE', small, '#7f8ca6', { gap: 0.14 }, svg);
  if (bx) say(bx, h - 15 * k, 'THE BLOOM', small, '#4db5a6', { gap: 0.14 }, svg);
  for (const p of placesOf(v.seed, v.front)) {
    const y = p.y * h, r = p.r * k, half = (p.name.length * small * 0.3) + 4; let x = p.x * w;
    const gap = x - front(y); if (Math.abs(gap) < half + 6) x = front(y) + (gap < 0 ? -1 : 1) * (half + 6); // the line never runs through a name
    if (!free(x, y + 9 * k, 2 * half, 2 * r + 26 * k) || flown.some(([a, b]) => Math.abs(a - x) < half + 8 && b - y > -r - 8 && b - y < 30 * k + 8) || (Math.abs(ux - x) < half + 34 * k && Math.abs(uy + 8 - y) < 60 * k) || y - r < top(x) + 8 || y + 24 * k > foot(x)) continue; // a choice has its room: a place gives way
    const G = x < front(y) ? A : B;
    world(x, y, r, p.look, G.place, svg);
    say(x, y + r + 16 * k, p.name, small, G.small, { mono: true, weight: 500 }, svg);
  }
  const near = (c, x, y, r) => Math.abs(c.x - x) < c.w / 2 + r && Math.abs(c.y - y) < c.h / 2 + r;
  const home = ({ x, y }, look, G, name) => { if (chosen.some((c) => near(c, x, y, 27 * k))) return; world(x, y, 25 * k, look, G.world, svg); say(x, y + 49 * k, name, Math.max(11.5, 17 * k), G.word, { gap: 0.08 }, svg); };
  if (flown.length > 1) { // it stops short of a choice
    const id = `way${clips++}`, mask = node('mask', { id, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: w, height: h }, svg), g = node('g', { mask: `url(#${id})` }, svg), gap = 10 * k;
    node('rect', { width: w, height: h, fill: '#fff' }, mask);
    for (const c of chosen) node('rect', { x: n1(c.x - c.w / 2 - gap), y: n1(c.y - c.h / 2 - gap), width: n1(c.w + 2 * gap), height: n1(c.h + 2 * gap), fill: '#000' }, mask);
    const under = ([a, b], [p, q]) => [0.1, 0.3, 0.5, 0.7, 0.9].filter((t) => chosen.some((c) => near(c, a + (p - a) * t, b + (q - b) * t, gap))).length;
    const kept = legs(flown).map((d, i) => under(flown[i], flown[i + 1]) < 3 && d), first = way.length <= SHOWN + 1 ? 1 : 0, hid = ([x, y]) => chosen.some((c) => near(c, x, y, gap));
    // A leg mostly under choices is left out, and one that would begin or end there with nothing going on from it: the way never starts from nowhere.
    for (let i = 0; i < kept.length; i++) if (!kept[i - 1] && hid(flown[i])) kept[i] = false;
    for (let i = kept.length - 2; i >= 0; i--) if (!kept[i + 1] && hid(flown[i + 1])) kept[i] = false;
    for (const d of kept) if (d) node('path', { d, fill: 'none', stroke: INK, 'stroke-width': 1.5, opacity: 0.4 }, g);
    flown.slice(0, -1).forEach(([x, y], i) => { if (i >= first && (kept[i - 1] || kept[i])) node('circle', { class: 'flown', cx: n1(x), cy: n1(y), r: 4 * k, fill: '#a9b9cf' }, g); });
  }
  home(homes.compact, LOOKS.compact, A, SHORT.compact);
  home(homes.hegemony, LOOKS.hegemony, B, SHORT.hegemony);
  if (v.side === 'bloom') home(homes.bloom, 'spots', { world: ['#1f8a7c', '#125a55', '#8ff0dd'], word: '#8ff0dd' }, 'YOUR HIVE');
  // The rivals met in a sector still shown, at its dot, or over you for the one you have just left: one mark, their names after it.
  for (const n of new Set((v.met ?? []).map((m) => m.sector))) {
    const here = v.met.filter((m) => m.sector === n), dot = n === v.trail.length - 1 ? { x: ux, y: uy - 30 * k } : n >= way.length - SHOWN - 1 ? way[n] : null;
    if (!dot || chosen.some((c) => near(c, dot.x, dot.y, 0))) continue;
    node('path', { d: `M${n1(dot.x)} ${n1(dot.y - 5 * k)}l${5 * k} ${5 * k}l${-5 * k} ${5 * k}l${-5 * k} ${-5 * k}Z`, fill: '#ff8074' }, svg);
    say(dot.x, dot.y + (dot.y < 30 * k ? 20 : -11) * k, here.map((m) => m.name).join(', '), small, '#ff8074', { mono: true, weight: 500 }, svg);
  }

  // You, and the choices over all.
  const you = SHAPES[v.ship ?? 'wayfarer'], size = 40 * k / 100;
  if (way || v.side) { drawShip({ ship: v.ship ?? 'wayfarer', tone: 'you', x: ux, y: uy, w: you.w * size, h: you.h * size, back: ahead < 0 }, svg); say(ux, uy + 38 * k, 'You', Math.max(12, 16 * k), '#ffffff', {}, svg); }
  chosen.forEach((c, i) => {
    const g = node('g', {}, svg);
    picture(c, c.x, c.y - c.h / 2 + 4 + (c.pieces.length ? (c.h - 60 * k - 8) / 2 : 0), c.p, g);
    plate(c, i, k, i === v.on, c.x - c.nameW / 2, c.y + c.h / 2 - 54 * k, g);
  });
  return { chosen, L };
}
