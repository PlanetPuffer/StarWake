// A1 and A2. The star chart again, far simpler and drawn flat: two grounds, one line, the Bloom's edge, where you are and
// the ways on. Everything stands by the line (`line`, -100 to 100), so the same drawing holds wherever the line is.
//   ?map=a1 | a2   [&set=two | four]   [&line=-60]
const NS = 'http://www.w3.org/2000/svg';
const C = { yours: '#0f2542', yoursNear: '#143052', theirs: '#2b1e20', theirsNear: '#38272a', bloom: '#0a3a36', bloomEdge: '#1c8f80', ink: '#e6edf7', you: '#9fe2ff', ally: '#8fbcff', rival: '#e0a68f', quiet: '#7f93ad' };
const FLAT = { meridian: [700, 0], bastion: [700, 0], dreadnought: [700, 0], carrier: [700, 0], you: [700, 0], wing: [700, 0] };

/** The strip under the map for the first choice, as the game's card says it. */
export const strip = (set) => (set === 'two' ? ['HEGEMONY SPACE · SOLO', 'BOSS · DREADNOUGHT', 'WRECK FIELD', '1,331 CREDITS'] : ['AGAINST THE HEGEMONY', 'RIVAL CAPITAL · BASTION', 'YOUR CAPITAL AND FLEET WITH YOU', '3,400 CREDITS TO WIN']);
export const SETS = {
  three: [
    { kind: 'Fleet battle', what: 'Bastion', draw: 'battle', on: 'line', y: 0.56 },
    { kind: 'Boss', what: 'Dreadnought', draw: 'dreadnought', on: 'theirs', u: 0.42, y: 0.2 },
    { kind: 'Landing', what: 'Ice world', draw: 'ice', on: 'theirs', u: 0.5, y: 0.68 },
  ],
  two: [
    { kind: 'Boss', what: 'Dreadnought', draw: 'dreadnought', on: 'theirs', u: 0.42, y: 0.42 },
    { kind: 'Boss', what: 'Carrier', draw: 'carrier', on: 'theirs', u: 0.42, y: 0.42 },
    { kind: 'Landing', what: 'Ice world', draw: 'ice', on: 'theirs', u: 0.5, y: 0.72 },
  ],
  four: [
    { kind: 'Fleet battle', what: 'Bastion', draw: 'battle', on: 'line', y: 0.56 },
    { kind: 'Boss', what: 'Dreadnought', draw: 'dreadnought', on: 'theirs', u: 0.42, y: 0.2 },
    { kind: 'Landing', what: 'Ice world', draw: 'ice', on: 'theirs', u: 0.5, y: 0.68 },
    { kind: 'Defence', what: '3 wingmen', draw: 'wing', on: 'yours', u: 0.55, y: 0.72 },
  ],
};
// `u`: how far across its own side's ground, from that side's edge of the map to the line (yours) or from the line (theirs).
const HOMES = [{ side: 'yours', u: 0.15, y: 0.27, r: 25, look: 'sea', name: 'COMPACT' }, { side: 'theirs', u: 0.83, y: 0.43, r: 24, look: 'ring', name: 'HEGEMONY' }];
const PLACES = [{ side: 'yours', u: 0.455, y: 0.175, r: 11, look: 'band', name: 'Ostrel' }, { side: 'yours', u: 0.21, y: 0.7, r: 8, look: 'plain', name: 'Sennet' }, { side: 'yours', u: 0.5, y: 0.56, r: 9, look: 'cap', name: 'Halvard' },
  { side: 'theirs', u: 0.22, y: 0.82, r: 8, look: 'plain', name: 'Lorrick' }, { side: 'theirs', u: 0.9, y: 0.72, r: 11, look: 'band', name: 'Ferran' }];
const YOU = { side: 'yours', u: 0.76, y: 0.34 };
const TRAIL = [[0.25, 0.217], [0.35, 0.181], [0.455, 0.175], [0.56, 0.204], [0.66, 0.263]]; // the sectors flown, on your ground

const node = (tag, attrs, parent, text) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text !== undefined) e.textContent = text; parent.appendChild(e); return e; };
const dOf = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
/** A smooth line through `pts`. */
const through = (pts) => pts.slice(1).reduce((d, p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(pts.length - 1, i + 2)], t = 0.17;
  return `${d}C${b[0] + (p[0] - a[0]) * t} ${b[1] + (p[1] - a[1]) * t} ${p[0] - (c[0] - b[0]) * t} ${p[1] - (c[1] - b[1]) * t} ${p[0]} ${p[1]}`;
}, `M${pts[0][0]} ${pts[0][1]}`);

export function simple(parent, w, h, { least = false, set = 'three', line = 18 } = {}) {
  const svg = node('svg', { viewBox: `0 0 ${w} ${h}`, width: w, height: h, style: 'position:absolute;inset:0;display:block' }, parent), defs = node('defs', {}, svg);
  const mid = w * (0.32 + ((line + 100) / 200) * 0.4); // never so near an edge that a side has no room for its choices
  const front = (y) => mid + 46 * Math.sin((y / h) * 6.1 + 0.75) * (1 - 0.35 * (y / h)), foot = (x) => h - 50 - 13 * Math.sin((x / w) * 7.2 + 0.6) - 5 * Math.sin((x / w) * 15);
  const at = ({ side, u, y }) => { const Y = y * h, L = front(Y); return [side === 'yours' ? u * L : L + u * (w - L), Y]; };
  const down = Array.from({ length: 61 }, (_, i) => (i / 60) * h), wide = Array.from({ length: 81 }, (_, i) => (i / 80) * w);
  const ground = (off, edge, fill) => node('path', { d: `${dOf(down.map((y) => [front(y) + off, y]))}L${edge} ${h}L${edge} 0Z`, fill }, svg);

  // The grounds, each a shade lighter along the line; the line; the Bloom's edge.
  node('rect', { width: w, height: h, fill: C.theirsNear }, svg);
  ground(0, 0, C.yoursNear); ground(-58, 0, C.yours); ground(58, w, C.theirs);
  node('path', { d: dOf(down.map((y) => [front(y), y])), fill: 'none', stroke: C.ink, 'stroke-width': 2.5 }, svg);
  const edge = dOf(wide.map((x) => [x, foot(x)]));
  node('path', { d: `${edge}L${w} ${h}L0 ${h}Z`, fill: C.bloom }, svg);
  node('path', { d: edge, fill: 'none', stroke: C.bloomEdge, 'stroke-width': 1.5 }, svg);

  const say = (x, y, text, size, fill, { mono = false, weight = 600, gap = 0, anchor = 'middle' } = {}, to = svg) =>
    node('text', { x: Math.round(x), y: Math.round(y), fill, 'text-anchor': anchor, style: `font:${weight} ${size}px ${mono ? 'var(--mono)' : 'var(--display)'};letter-spacing:${gap}em` }, to, text);

  let clip = 0;
  /** A world: a flat disc, one shade, at most one mark. */
  const world = (x, y, r, look, [base, shade, mark], to = svg) => {
    const g = node('g', { transform: `translate(${x} ${y}) rotate(-16)` }, to), id = `w${set}${clip++}`;
    node('circle', { r }, node('clipPath', { id }, defs));
    const ring = (from) => node('path', { d: `M${-1.75 * r} 0A${1.75 * r} ${0.5 * r} 0 0 ${from} ${1.75 * r} 0`, fill: 'none', stroke: mark, 'stroke-width': Math.max(1.5, r * 0.11) }, g);
    if (look === 'ring') ring(1);
    const disc = node('g', { 'clip-path': `url(#${id})` }, g);
    node('circle', { r, fill: base }, disc);
    if (look === 'band') node('rect', { x: -r, y: -0.12 * r, width: 2 * r, height: 0.42 * r, fill: mark }, disc);
    if (look === 'sea') node('path', { d: `M${-r} ${-0.1 * r}Q${-0.4 * r} ${-0.55 * r} ${0.1 * r} ${-0.1 * r}T${r} ${-0.2 * r}V${0.25 * r}Q${0.3 * r} ${0.6 * r} ${-0.2 * r} ${0.25 * r}T${-r} ${0.3 * r}Z`, fill: mark }, disc);
    if (look === 'cap') { node('path', { d: `M${-r} ${-0.5 * r}Q0 ${-0.2 * r} ${r} ${-0.5 * r}V${-r}H${-r}Z`, fill: mark }, disc); }
    node('path', { d: `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${1.45 * r} ${1.45 * r} 0 0 0 0 ${-r}Z`, fill: shade, opacity: 0.8, transform: 'rotate(38)' }, disc);
    if (look === 'ring') ring(0);
  };
  const ship = (name, x, y, wide_, turn = 0, to = svg) => {
    const [iw, ih] = FLAT[name], tall = (wide_ * ih) / iw;
    node('image', { href: `art/flat-${name}.webp`, x: x - wide_ / 2, y: y - tall / 2, width: wide_, height: tall, transform: `rotate(${turn} ${x} ${y})` }, to);
    return tall;
  };

  // The choices: each wants its own place; they part until none covers another, the homes, you or the way you came.
  const brush = document.createElement('canvas').getContext('2d'), long = (font, t) => { brush.font = font; return brush.measureText(t).width; };
  const PIC = { battle: [250, 70], dreadnought: [150, 62], carrier: [150, 62], ice: [92, 92], wing: [92, 76] };
  const me = at(YOU), homes = HOMES.map((p) => { const [x, y] = at(p); return { ...p, at: [Math.min(w - 66, Math.max(66, x)), y] }; });
  const boxes = SETS[set].map((c, i) => {
    const name = Math.max(long('600 22px "Chakra Petch"', c.kind), long('500 15px "IBM Plex Mono"', c.what)) + 58, [pw, ph] = PIC[c.draw];
    const [x, y] = c.on === 'line' ? [front(c.y * h), c.y * h] : at({ side: c.on, u: c.u, y: c.y });
    return { ...c, i, x, y, name: Math.round(name), pw, ph, w: Math.max(name, pw) + 18, h: ph + 10 + 50 + 14 };
  });
  const still = [{ x: me[0], y: me[1] + 8, w: 70, h: 84 }, ...homes.map((p) => ({ x: p.at[0], y: p.at[1] + 14, w: 132, h: 96 })), ...TRAIL.map(([u, y]) => at({ side: 'yours', u, y })).map(([x, y]) => ({ x, y, w: 14, h: 14 }))];
  for (let n = 0; n < 400; n++) for (const a of boxes) {
    for (const b of [...boxes, ...still]) {
      if (a === b) continue;
      const ox = (a.w + b.w) / 2 - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 - Math.abs(a.y - b.y);
      if (ox <= 0 || oy <= 0) continue;
      if (oy < ox && a.on !== 'line') a.y += (a.y > b.y || (a.y === b.y && a.i > b.i) ? 1 : -1) * Math.min(oy, 4); else if (a.on !== 'line') a.x += (a.x >= b.x ? 1 : -1) * Math.min(ox, 4);
    }
    a.y = Math.min(h - 58 - a.h / 2, Math.max(8 + a.h / 2, a.y));
    const L = front(a.y), half = a.w / 2;
    if (a.on === 'line') a.x = front(a.y - a.h / 2 + 7 + a.ph / 2);
    else a.x = a.on === 'yours' ? Math.min(L - half, Math.max(half + 6, a.x)) : Math.max(L + half, Math.min(w - half - 6, a.x));
  }

  // Quiet things first: your trail, the places, the homes.
  const flown = [...(least ? [TRAIL.at(-1)] : TRAIL).map(([u, y]) => at({ side: 'yours', u, y })), me];
  node('path', { d: through(least ? flown : [homes[0].at, ...flown]), fill: 'none', stroke: C.ink, 'stroke-width': 1.5, opacity: 0.4 }, svg);
  for (const [x, y] of flown.slice(0, -1)) node('circle', { cx: x, cy: y, r: 3.5, fill: '#93a5bd' }, svg);
  const covered = (x, y, r) => boxes.some((b) => Math.abs(b.x - x) < b.w / 2 + r + 22 && Math.abs(b.y - y) < b.h / 2 + r + 10);
  if (!least) for (const p of PLACES) {
    const [x, y] = at(p);
    if (covered(x, y, p.r)) continue; // a choice has its room: the place gives way
    world(x, y, p.r, p.look, p.side === 'yours' ? ['#4a6c99', '#2c4568', '#6d8fbd'] : ['#80594e', '#533a35', '#a17768']);
    say(x, y + p.r + 17, p.name, 14, p.side === 'yours' ? '#7f9cc4' : '#a98577', { mono: true, weight: 500 });
  }
  for (const p of homes) {
    const mine = p.side === 'yours';
    world(...p.at, p.r, p.look, mine ? ['#3a70bb', '#254f8c', '#6a9bdb'] : ['#9c6552', '#6d4538', '#bd8b78']);
    say(p.at[0], p.at[1] + p.r + 25, p.name, 17, mine ? C.ally : C.rival, { gap: 0.1 });
  }
  say(w * 0.5, h - 17, 'THE BLOOM', 14, '#4db5a6', { gap: 0.14 });

  // You.
  ship('you', me[0], me[1], 40, 90);
  say(me[0], me[1] + 40, 'You', 16, '#ffffff');

  // The choices, over all.
  for (const b of boxes) {
    const g = node('g', {}, svg), top = b.y - b.h / 2 + 7, py = top + b.ph / 2, on = b.i === 0;
    if (b.draw === 'battle') { ship('meridian', b.x - 66, py, 116, 0, g); ship('bastion', b.x + 66, py, 116, 0, g); }
    else if (b.draw === 'ice') world(b.x, py, 42, 'cap', ['#a9d3ee', '#6d9fc4', '#f4fbff'], g);
    else if (b.draw === 'wing') for (const [dx, dy] of [[24, 0], [-14, -24], [-14, 24]]) ship('wing', b.x + dx, py + dy, 34, 90, g);
    else ship(b.draw, b.x, py, b.pw, 0, g);
    const x = Math.round(b.x - b.name / 2), y = Math.round(top + b.ph + 10);
    node('rect', { x, y, width: b.name, height: 50, fill: '#070d18', stroke: on ? '#6ff3ff' : 'none', 'stroke-width': 2 }, g);
    node('rect', { x, y, width: 34, height: 50, fill: C.you }, g);
    say(x + 17, y + 33, b.i + 1, 22, '#04060c', { mono: true }, g);
    say(x + 46, y + 22, b.kind, 22, '#ffffff', { anchor: 'start' }, g);
    say(x + 46, y + 41, b.what, 15, C.you, { mono: true, weight: 500, anchor: 'start' }, g);
  }
}

/** The ships' pictures, for their shapes. */
export const loadFlat = () => Promise.all(Object.keys(FLAT).map(async (n) => { const i = new Image(); i.src = `art/flat-${n}.webp`; await i.decode(); FLAT[n] = [i.width, i.height]; }));
