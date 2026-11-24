// The radar's drawing: a small SVG disc of its own, drawn once, and a pool of RADAR_BLIPS paths, one per blip of
// the model (ui/radarmodel.js). Each frame writes a shown blip's place; its shape, colour and look are written only
// when they change, and unused paths are hidden. Each blip of the list keeps its own path, the first blips the
// last paths, so the boss and the missiles homing on you sit on top of what they overlap and keep their element
// (and the red blip its blink) as the blips after them come and go.
import { RADAR_BLIPS } from './radarmodel.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const RIM = 90; // the disc's radius in its 200-unit view box; nothing is drawn past it

const circle = (r) => `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
/** Each shape's path round its centre (drawn even-odd, so a ring's inside is cut out) and how far it reaches up and down. */
const SHAPES = {
  dot: [circle(4.5), 4.5],
  ring: [`${circle(3.6)}${circle(9)}${circle(7)}`, 9],
  square: ['M-5 -5h10v10h-10Z', 5],
  diamond: ['M0 -11L11 0L0 11L-11 0Z', 11],
  homing: [circle(4.8), 4.8],
  missile: [circle(2.6), 2.6],
  plus: ['M-1.4 -5.5h2.8v4.1h4.1v2.8h-4.1v4.1h-2.8v-4.1h-4.1v-2.8h4.1Z', 5.5],
};
const SHAPE_INDEX = Object.fromEntries(Object.keys(SHAPES).map((shape, i) => [shape, i]));
/** Each shape's path with its height tick (1 a bar above it, −1 below, 0 none), at pathKey(shape, tick). */
const pathKey = (shape, tick) => SHAPE_INDEX[shape] * 3 + tick + 1;
const PATHS = Object.values(SHAPES).flatMap(([d, reach]) => [-1, 0, 1].map((tick) =>
  d + (tick === 0 ? '' : `M-1.2 ${tick > 0 ? -(reach + 8) : reach + 2.5}h2.4v5.5h-2.4Z`)));
/** A blip's classes by its look's bits: 1 homing (blinking red), 2 pinned (faded), 4 hollow (a hidden thing a scan shows). */
const LOOKS = Array.from({ length: 8 }, (_, bits) => ['blip', bits & 1 && 'homing', bits & 2 && 'pinned', bits & 4 && 'hollow'].filter(Boolean).join(' '));

const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`;
const node = (tag, attrs, parent) => {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent.appendChild(e);
  return e;
};

/** The radar, built at the start of `parent`: `update(blips, count)` draws the model's first `count` blips. */
export function createRadar(parent) {
  const root = document.createElementNS(SVG_NS, 'svg');
  root.setAttribute('class', 'radar');
  root.setAttribute('viewBox', '-100 -100 200 200');
  parent.prepend(root);
  node('circle', { class: 'radar-disc', r: RIM }, root);
  node('circle', { class: 'radar-ring', r: RIM / 2 }, root);
  node('path', { class: 'radar-ring', d: `M0 ${-RIM}V${RIM}M${-RIM} 0H${RIM}` }, root);
  node('path', { class: 'radar-ship', d: 'M0 -8L6 6.5L0 3.5L-6 6.5Z' }, root);
  const slots = Array.from({ length: RADAR_BLIPS }, () => ({
    path: node('path', { class: 'blip', style: 'display:none' }, root), key: -1, color: null, look: -1, shown: false,
  }));

  return {
    update(blips, count) {
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        const j = slots.length - 1 - i; // blip j always in the same slot, the first last, drawn on top
        if (j >= count) {
          if (s.shown) { s.path.style.display = 'none'; s.shown = false; }
          continue;
        }
        const b = blips[j];
        if (!s.shown) { s.path.style.display = ''; s.shown = true; }
        const key = pathKey(b.shape, b.tick);
        if (key !== s.key) { s.key = key; s.path.setAttribute('d', PATHS[key]); }
        if (b.color !== s.color) { s.color = b.color; s.path.style.color = b.color === null ? '' : css(b.color); }
        const look = (b.shape === 'homing' ? 1 : 0) | (b.pinned ? 2 : 0) | (b.hollow ? 4 : 0);
        if (look !== s.look) { s.look = look; s.path.setAttribute('class', LOOKS[look]); }
        s.path.setAttribute('transform', `translate(${(b.x * RIM).toFixed(1)},${(-b.y * RIM).toFixed(1)})`);
      }
    },
  };
}
