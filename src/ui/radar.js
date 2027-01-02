// The radar's drawing: a small SVG disc of its own, drawn once, and a pool of RADAR_BLIPS paths, one per blip of
// the model (ui/radarmodel.js). Each frame writes a shown blip's place, shape, colour and look, only
// when they change, and unused paths are hidden. Each blip of the list keeps its own path, the first blips the
// last paths, so the boss and the missiles homing on you sit on top of what they overlap and keep their element
// (and the red blip its blink) as the blips after them come and go. Beside the disc, its legend: a row per side in the
// sector (see sidemarks.js), its shape and short name in its mark's colour, rewritten only when the sides change; none
// about, no legend.
// Jammed by the Compact's destroyer, its disc is snow (see snow()) under the few blips the model leaves it.
// Under the blips, a pool of RADAR_LINKS faint lines (generator to dome, see radarLinks), clipped at the rim.
import { RADAR_BLIPS, RADAR_LINKS } from './radarmodel.js';
import { FRIENDS } from '../sim/starwakecommunion.js';
import { MARK_ORDER, SIDE_MARKS, legendRows } from './sidemarks.js';
import { setAttr } from './write.js';
import { createRng } from '../core/rng.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const HTML_NS = 'http://www.w3.org/1999/xhtml';
const RIM = 90; // the disc's radius in its 200-unit view box; nothing is drawn past it
const RINGED = 0.7; // a shape inside an elite's ring is drawn this much smaller, clear of the ring
const LEGEND_ROW = 14, LEGEND_WIDE = 84; // a legend row's height, and the legend's width, in its own units (its size is the CSS's)

const circle = (r) => `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
const poly = (points, k) => `M${points.map(([x, y]) => `${+(x * k).toFixed(2)} ${+(y * k).toFixed(2)}`).join('L')}Z`;
const CROSS_W = 1.6, CROSS_R = 6; // the ×'s arm half-width and reach along its diagonals: the + of these, turned 45°
const CROSS = [[-CROSS_W, -CROSS_R], [CROSS_W, -CROSS_R], [CROSS_W, -CROSS_W], [CROSS_R, -CROSS_W], [CROSS_R, CROSS_W], [CROSS_W, CROSS_W],
  [CROSS_W, CROSS_R], [-CROSS_W, CROSS_R], [-CROSS_W, CROSS_W], [-CROSS_R, CROSS_W], [-CROSS_R, -CROSS_W], [-CROSS_W, -CROSS_W]]
  .map(([x, y]) => [(x - y) / Math.SQRT2, (x + y) / Math.SQRT2]);
/**
 * Each shape's path round its centre at scale `k` (drawn even-odd, so a ring's inside is cut out) and how far it
 * reaches up and down: the sides' (see SIDE_MARKS), then the rest.
 */
const SHAPES = {
  dot: [(k) => circle(4.5 * k), 4.5],
  delta: [(k) => poly([[0, -6.5], [6.5, 5], [-6.5, 5]], k), 6.5],
  nabla: [(k) => poly([[0, 6.5], [6.5, -5], [-6.5, -5]], k), 6.5],
  lozenge: [(k) => poly([[0, -7], [4.6, 0], [0, 7], [-4.6, 0]], k), 7],
  cross: [(k) => poly(CROSS, k), (CROSS_R + CROSS_W) / Math.SQRT2],
  square: [(k) => poly([[-5, -5], [5, -5], [5, 5], [-5, 5]], k), 5],
  diamond: [(k) => poly([[0, -11], [11, 0], [0, 11], [-11, 0]], k), 11],
  homing: [(k) => circle(4.8 * k), 4.8],
  missile: [(k) => circle(2.6 * k), 2.6],
  plus: [() => 'M-1.4 -5.5h2.8v4.1h4.1v2.8h-4.1v4.1h-2.8v-4.1h-4.1v-2.8h4.1Z', 5.5],
};
const RING = [`${circle(9)}${circle(7)}`, 9];
const SHAPE_INDEX = Object.fromEntries(Object.keys(SHAPES).map((shape, i) => [shape, i]));
/** Each shape's path, ringed or not, with its height tick (1 a bar above it, −1 below, 0 none), at pathKey(shape, ring, tick). */
const pathKey = (shape, ring, tick) => (SHAPE_INDEX[shape] * 2 + (ring ? 1 : 0)) * 3 + tick + 1;
const PATHS = Object.values(SHAPES).flatMap(([d, reach]) => [false, true].flatMap((ring) => {
  const [body, r] = ring ? [d(RINGED) + RING[0], RING[1]] : [d(1), reach];
  return [-1, 0, 1].map((tick) => body + (tick === 0 ? '' : `M-1.2 ${tick > 0 ? -(r + 8) : r + 2.5}h2.4v5.5h-2.4Z`));
}));
/** A blip's classes by its look's bits: 1 homing (blinking red), 2 pinned (faded), 4 hollow (a hidden thing a scan shows), 8 warned (pulsing amber). */
const LOOKS = Array.from({ length: 16 }, (_, bits) => ['blip', bits & 1 && 'homing', bits & 2 && 'pinned', bits & 4 && 'hollow', bits & 8 && 'warned'].filter(Boolean).join(' '));

const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
const node = (tag, attrs, parent) => {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent.appendChild(e);
  return e;
};

/**
 * The radar, built at the start of `parent`: `update(blips, count, sides, yours, links, linkCount, named)` draws the model's
 * first `count` blips, the legend of `sides` (sidesPresent's mask) for a pilot of side `yours`, and the first
 * `linkCount` of `links` (radarLinks'), or in the legend's place so many of Communion's friends by name (taken.js); `place(p)` the band of a space event (radarPlace's; null for none), dashed at its
 * edges while it is coming, filled once it is there; `front(f)` the line between two armies on the ground (radarFront's; null for none).
 */
const snowRng = createRng(1).fork('radar snow');
/** The snow of a jammed radar, in layers that fade into each other (index.template.html `.radar-snow`): small specks all over the disc. */
const SNOW = Array.from({ length: 4 }, () => Array.from({ length: 170 }, () => {
  const w = snowRng.range(2, 7).toFixed(1), h = snowRng.range(1.4, 2.6).toFixed(1);
  return `M${snowRng.range(-RIM, RIM).toFixed(1)} ${snowRng.range(-RIM, RIM).toFixed(1)}h${w}v${h}h-${w}Z`;
}).join(''));

export function createRadar(parent) {
  const box = document.createElementNS(HTML_NS, 'div');
  box.setAttribute('class', 'radar-box');
  parent.prepend(box);
  const root = node('svg', { class: 'radar', viewBox: '-100 -100 200 200' }, box);
  node('circle', { class: 'radar-disc', r: RIM }, root);
  node('circle', { class: 'radar-ring', r: RIM / 2 }, root);
  node('path', { class: 'radar-ring', d: `M0 ${-RIM}V${RIM}M${-RIM} 0H${RIM}` }, root);
  node('path', { class: 'radar-ship', d: 'M0 -8L6 6.5L0 3.5L-6 6.5Z' }, root);
  node('circle', { r: RIM }, node('clipPath', { id: 'radar-rim' }, root));
  const band = node('g', { class: 'radar-place', 'clip-path': 'url(#radar-rim)', style: 'display:none' }, root), bandFill = node('path', {}, band), bandEdge = node('path', {}, band);
  let bandShown = false;
  const frontLine = node('line', { class: 'radar-front', style: 'display:none' }, node('g', { 'clip-path': 'url(#radar-rim)' }, root));
  let frontShown = false;
  const linkGroup = node('g', { 'clip-path': 'url(#radar-rim)' }, root);
  const linkLines = Array.from({ length: RADAR_LINKS }, () => ({ line: node('line', { class: 'radar-link', style: 'display:none' }, linkGroup), shown: false }));
  const snow = node('g', { class: 'radar-snow', 'clip-path': 'url(#radar-rim)', style: 'display:none' }, root);
  for (const d of SNOW) node('path', { d }, snow);
  let snowShown = false;
  const slots = Array.from({ length: RADAR_BLIPS }, () => ({
    path: node('path', { class: 'blip', style: 'display:none' }, root), key: -1, color: null, look: -1, shown: false,
  }));
  const legend = node('svg', { class: 'radar-legend' }, box);
  const rows = Array.from({ length: Math.max(MARK_ORDER.length, FRIENDS.length) }, (_, i) => {
    const g = node('g', { transform: `translate(7 ${i * LEGEND_ROW + LEGEND_ROW / 2})`, style: 'display:none' }, legend);
    return { g, glyph: node('path', { class: 'legend-glyph', transform: 'scale(0.9)' }, g), label: node('text', { x: 10, y: 3.5 }, g) };
  });
  let shownSides = -1, shownYours, shownNamed = 0;

  function drawLegend(sides, yours, named) {
    shownSides = sides; shownYours = yours; shownNamed = named;
    const said = named > 0 ? FRIENDS.slice(0, named).map((label) => ({ ...SIDE_MARKS.ally, label })) : legendRows(sides, yours);
    legend.style.display = said.length ? '' : 'none'; // nothing to say: no plate
    rows.forEach(({ g, glyph, label }, i) => {
      const r = said[i];
      g.style.display = r ? '' : 'none';
      if (!r) return;
      glyph.setAttribute('d', PATHS[pathKey(r.shape, false, 0)]);
      g.style.color = css(r.color);
      label.textContent = r.label;
    });
    legend.setAttribute('viewBox', `0 0 ${LEGEND_WIDE} ${said.length * LEGEND_ROW}`);
  }

  return {
    /** What it stands in: the disc and the key. */
    parts: [root, legend],
    place(p) {
      if (Boolean(p) !== bandShown) {
        bandShown = Boolean(p);
        band.style.display = bandShown ? '' : 'none';
      }
      if (!p) return;
      const dx = p.x2 - p.x1, dy = p.y2 - p.y1, l = Math.hypot(dx, dy) || 1, ox = -dy / l, oy = dx / l;
      const at = (x, y) => `${(x * RIM).toFixed(1)} ${(-y * RIM).toFixed(1)}`;
      const a = at(p.x1 + ox * p.half1, p.y1 + oy * p.half1), b = at(p.x2 + ox * p.half2, p.y2 + oy * p.half2), c = at(p.x2 - ox * p.half2, p.y2 - oy * p.half2), d = at(p.x1 - ox * p.half1, p.y1 - oy * p.half1);
      setAttr(bandFill, 'd', `M${a}L${b}L${c}L${d}Z`);
      setAttr(bandEdge, 'd', `M${a}L${b}M${d}L${c}`);
      setAttr(band, 'class', `radar-place ${p.kind}${p.lit ? ' lit' : ''}`);
    },
    /** Jammed (`on`), or clear. */
    snow(on) {
      if (on === snowShown) return;
      snowShown = on;
      snow.style.display = on ? '' : 'none';
    },
    front(f) {
      if (Boolean(f) !== frontShown) {
        frontShown = Boolean(f);
        frontLine.style.display = frontShown ? '' : 'none';
      }
      if (!f) return;
      setAttr(frontLine, 'x1', (f.x1 * RIM).toFixed(1)); setAttr(frontLine, 'y1', (-f.y1 * RIM).toFixed(1));
      setAttr(frontLine, 'x2', (f.x2 * RIM).toFixed(1)); setAttr(frontLine, 'y2', (-f.y2 * RIM).toFixed(1));
    },
    update(blips, count, sides, yours, links = null, linkCount = 0, named = 0) {
      if (sides !== shownSides || yours !== shownYours || named !== shownNamed) drawLegend(sides, yours, named);
      for (let i = 0; i < linkLines.length; i++) {
        const k = linkLines[i];
        if (i >= linkCount) {
          if (k.shown) { k.line.style.display = 'none'; k.shown = false; }
          continue;
        }
        if (!k.shown) { k.line.style.display = ''; k.shown = true; }
        const l = links[i];
        setAttr(k.line, 'x1', (l.x1 * RIM).toFixed(1)); setAttr(k.line, 'y1', (-l.y1 * RIM).toFixed(1));
        setAttr(k.line, 'x2', (l.x2 * RIM).toFixed(1)); setAttr(k.line, 'y2', (-l.y2 * RIM).toFixed(1));
      }
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        const j = slots.length - 1 - i; // blip j always in the same slot, the first last, drawn on top
        if (j >= count) {
          if (s.shown) { s.path.style.display = 'none'; s.shown = false; }
          continue;
        }
        const b = blips[j];
        if (!s.shown) { s.path.style.display = ''; s.shown = true; }
        const key = pathKey(b.shape, b.ring, b.tick);
        if (key !== s.key) { s.key = key; s.path.setAttribute('d', PATHS[key]); }
        if (b.color !== s.color) { s.color = b.color; s.path.style.color = b.color === null ? '' : css(b.color); }
        const look = (b.shape === 'homing' ? 1 : 0) | (b.pinned ? 2 : 0) | (b.hollow ? 4 : 0) | (b.warned ? 8 : 0);
        if (look !== s.look) { s.look = look; s.path.setAttribute('class', LOOKS[look]); }
        setAttr(s.path, 'transform', `translate(${(b.x * RIM).toFixed(1)},${(-b.y * RIM).toFixed(1)})`);
      }
    },
  };
}
