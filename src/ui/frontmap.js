// The front map's drawing (see frontmapmodel.js): one SVG from the model, the same on the warp screen, the run summary
// and the hangar's War tab. Each ground in its side's mark (yours the ally blue, the rival's its own: sidemarks.js),
// the flanks in the rogues' and the Bloom's, a faint grid as the radar's rings, the line solid where it stands (sliding
// in from where it stood when the view says), the shift pending dashed, and the named pilots' marks: a rival as the
// HUD's dashed red diamond, your side's recovering pilots in the ally colour. The SVG is decoration to assistive tech:
// a sentence (mapSummary) says what it shows. A warp's destinations are real buttons laid over it (route.js).
import { SIDE_MARKS, markKey } from './sidemarks.js';
import { FLANK, HOME, MAP_H, MAP_W, lineX, mapSummary, pendingLine } from './frontmapmodel.js';
import { signedText } from './hud.js';

const SVG = 'http://www.w3.org/2000/svg';
const EDGE = 20; // map units from an edge within which a label beside a line turns to the line's other side

const node = (tag, attrs, parent, text) => {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};

/** A side's colour on the map, for a pilot of side `near`: yours the ally's, any other its own mark's. */
const colour = (side, near) => SIDE_MARKS[markKey(side, near)].css;

/** A position on the line in a label: `+20`, `−8`, `0`. */
const at = (n) => (n === 0 ? '0' : signedText(n));

/**
 * The map of `view` (see frontmapmodel.js: routeMapView, warTabView, summaryMaps) into `parent`, as
 * `<div class="front-map">` holding its SVG and its summary sentence; `cls` adds a class (its size). A line that moved
 * (the view's `from`) slides in from where it stood unless `slide` is false (a redraw of a map already shown), and the
 * mark of where it stood stays either way. Returns the box, for destination buttons to be laid over it (positions in
 * percent of it).
 */
export function drawFrontMap(parent, view, cls = '', { slide = true } = {}) {
  const box = el('div', `front-map${cls ? ` ${cls}` : ''}`, parent);
  const svg = node('svg', { class: 'front-svg', viewBox: `0 0 ${MAP_W} ${MAP_H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' }, box);
  const L = lineX(view.line);
  const near = colour(view.near, view.aligned ? view.near : null), far = colour(view.far, view.aligned ? view.near : null);
  // The grounds: each side's up to the line, its home band stronger; the flanks over them.
  node('rect', { class: 'front-ground', x: 0, y: 0, width: L, height: MAP_H, fill: near }, svg);
  node('rect', { class: 'front-ground', x: L, y: 0, width: MAP_W - L, height: MAP_H, fill: far }, svg);
  node('rect', { class: 'front-home', x: 0, y: 0, width: HOME, height: MAP_H, fill: near }, svg);
  node('rect', { class: 'front-home', x: MAP_W - HOME, y: 0, width: HOME, height: MAP_H, fill: far }, svg);
  node('rect', { class: 'front-flank', x: 0, y: 0, width: MAP_W, height: FLANK, fill: SIDE_MARKS.rogue.css }, svg);
  node('rect', { class: 'front-flank', x: 0, y: MAP_H - FLANK, width: MAP_W, height: FLANK, fill: SIDE_MARKS.bloom.css }, svg);
  for (let x = 10; x < MAP_W; x += 10) node('line', { class: 'front-grid', x1: x, y1: 0, x2: x, y2: MAP_H }, svg);
  for (const y of [FLANK, MAP_H - FLANK]) node('line', { class: 'front-edge', x1: 0, y1: y, x2: MAP_W, y2: y }, svg);
  // Who is where, in words on the map.
  const label = (x, y, anchor, text, cl = 'front-label') => node('text', { class: cl, x, y, 'text-anchor': anchor }, svg, text);
  const nearName = view.aligned ? `YOURS · ${view.near.toUpperCase()}` : view.near.toUpperCase();
  label(HOME + 1.5, FLANK + 4, 'start', nearName).setAttribute('style', `fill: ${near}`); // a style: the label class's fill outranks an attribute
  label(MAP_W - HOME - 1.5, FLANK + 4, 'end', view.far.toUpperCase()).setAttribute('style', `fill: ${far}`);
  label(MAP_W / 2, FLANK - 2.5, 'middle', 'OPEN SPACE · ROGUES', 'front-label front-flank-label');
  label(MAP_W / 2, MAP_H - 2.5, 'middle', 'THE BLOOM\'S FLANK', 'front-label front-flank-label');
  // The shift pending, then the line over it.
  const pending = pendingLine(view.line, view.pending);
  if (pending !== null) {
    const P = lineX(pending);
    node('line', { class: 'front-pending', x1: P, y1: FLANK, x2: P, y2: MAP_H - FLANK }, svg);
    const toRight = P > MAP_W - EDGE ? false : P < EDGE ? true : P > L; // on the side away from the line, unless that runs off the map
    label(toRight ? P + 1 : P - 1, MAP_H - FLANK - 1.5, toRight ? 'start' : 'end', `${signedText(view.pending)} PENDING`, 'front-label front-pending-label');
  }
  const moved = view.from !== null && view.from !== undefined && view.from !== view.line;
  if (moved) node('line', { class: 'front-was', x1: lineX(view.from), y1: FLANK, x2: lineX(view.from), y2: MAP_H - FLANK }, svg);
  const line = node('g', { class: moved && slide ? 'front-line moved' : 'front-line' }, svg);
  if (moved && slide) line.setAttribute('style', `--from: ${lineX(view.from) - L}px`); // it slides in from where it stood (the page's front-move)
  node('line', { x1: L, y1: 0, x2: L, y2: MAP_H }, line);
  const right = L > MAP_W - EDGE; // near the rival's edge its label goes on the line's left
  node('text', { class: 'front-label front-line-label', x: right ? L - 1 : L + 1, y: FLANK + 9, 'text-anchor': right ? 'end' : 'start' }, line, `LINE ${at(view.line)}`);
  // The named pilots.
  for (const m of view.marks ?? []) {
    const g = node('g', { class: `front-pilot ${m.kind}${m.downed ? ' downed' : ''}`, transform: `translate(${m.x} ${m.y})` }, svg);
    if (m.kind === 'rival') node('polygon', { points: '0,-1.6 1.6,0 0,1.6 -1.6,0' }, g);
    else node('path', { d: 'M-1.4 0.8 L0 -0.8 L1.4 0.8' }, g);
    const words = m.kind === 'rival' ? `${m.callsign}${m.rival ? ' ★' : ''}${m.downed ? ' · DOWN' : ''}` : `${m.callsign} · OUT ${m.out}`;
    node('text', m.flip ? { x: -2.4, y: 1, 'text-anchor': 'end' } : { x: 2.4, y: 1 }, g, words);
  }
  if (view.ending) label(MAP_W / 2, MAP_H / 2 + 2, 'middle', view.ending, 'front-label front-ending');
  el('p', 'sr-only front-summary', box, mapSummary(view));
  return box;
}

/** The map's caption for the summary and the War tab: the front's name, and with an ending what it was. */
export const mapTitle = (view) => (view.ending === 'NEXT FRONT' ? `NEXT FRONT · ${view.name.toUpperCase()}` : `FRONT · ${view.name.toUpperCase()}${view.ending ? ` · ${view.ending}` : ''}`);
