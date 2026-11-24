// The radar's drawing: a small SVG disc of its own, drawn once, and a pool of RADAR_BLIPS paths, one per blip of
// the model (ui/radarmodel.js). Each frame writes a shown blip's place; its shape, colour and look are written only
// when they change, and unused paths are hidden. The model's first blips are drawn last, so the boss and the
// missiles homing on you sit on top of what they overlap.
import { RADAR_BLIPS } from './radarmodel.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const RIM = 90; // the disc's radius in its 200-unit view box; pinned blips sit on it

const circle = (r) => `M${-r} 0a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;
/** Each shape's path round its centre (drawn even-odd, so a ring's inside is cut out) and how far it reaches up and down. */
const SHAPES = {
  dot: [circle(3.2), 3.2],
  ring: [`${circle(2.6)}M-6.5 0a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0ZM-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z`, 6.5],
  square: ['M-3.5 -3.5h7v7h-7Z', 3.5],
  diamond: ['M0 -8L8 0L0 8L-8 0Z', 8],
  homing: [circle(3.4), 3.4],
  missile: [circle(1.8), 1.8],
  plus: ['M-1 -4h2v3h3v2h-3v3h-2v-3h-3v-2h3Z', 4],
};
const SHAPE_INDEX = Object.fromEntries(Object.keys(SHAPES).map((shape, i) => [shape, i]));
/** Each shape's path with its height tick (1 a bar above it, −1 below, 0 none), at pathKey(shape, tick). */
const pathKey = (shape, tick) => SHAPE_INDEX[shape] * 3 + tick + 1;
const PATHS = Object.values(SHAPES).flatMap(([d, reach]) => [-1, 0, 1].map((tick) =>
  d + (tick === 0 ? '' : `M-0.9 ${tick > 0 ? -(reach + 6) : reach + 2}h1.8v4h-1.8Z`)));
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
  node('path', { class: 'radar-ship', d: 'M0 -6L4.5 5L0 2.5L-4.5 5Z' }, root);
  const slots = Array.from({ length: RADAR_BLIPS }, () => ({
    path: node('path', { class: 'blip', style: 'display:none' }, root), key: -1, color: null, look: -1, shown: false,
  }));

  return {
    update(blips, count) {
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i];
        const j = count - 1 - i; // the first blips into the last slots, drawn on top
        if (j < 0) {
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
