// The route screen: inside the warp tunnel between sectors, a card for each way the route can go. A card is picked
// by a click or its number key once the cards have faded in (see routemodel.js); main.js builds the sector it names.
import { ROUTE_DELAY, cardLines, createRouteState } from './routemodel.js';

const FADE = 0.6; // seconds the cards take to fade in, ending at ROUTE_DELAY
const SVG = 'http://www.w3.org/2000/svg';
/**
 * An icon per kind of line: a star for the environment, a ringed world for a planet, a warning diamond for the boss,
 * a bolt for the twist and a coin for its reward.
 */
const ICONS = {
  environment: [['path', { d: 'M12 2 L13.8 10.2 L22 12 L13.8 13.8 L12 22 L10.2 13.8 L2 12 L10.2 10.2 Z' }]],
  planet: [['circle', { cx: 12, cy: 12, r: 6 }], ['ellipse', { cx: 12, cy: 12, rx: 11, ry: 3.2, transform: 'rotate(-18 12 12)' }]],
  boss: [['path', { d: 'M12 2.5 L21.5 12 L12 21.5 L2.5 12 Z' }], ['path', { d: 'M12 7.5 V13.5 M12 15.8 V16.6' }]],
  twist: [['path', { d: 'M13.5 2 L5 13.5 H11 L10 22 L19 10 H13 Z' }]],
  reward: [['circle', { cx: 12, cy: 12, r: 8.5 }], ['path', { d: 'M12 7 V17 M9 9.5 H13.5 A2 2 0 0 1 13.5 12 H10.5 A2 2 0 0 0 10.5 14.5 H15' }]],
};

const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};

function icon(kind, parent) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'route-icon');
  svg.setAttribute('aria-hidden', 'true');
  for (const [tag, attrs] of ICONS[kind]) {
    const shape = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) shape.setAttribute(k, v);
    svg.appendChild(shape);
  }
  parent.appendChild(svg);
}

/**
 * The screen in `root`. `show(cards, sector)` puts up the cards for sector `sector`; `update(dt)` each frame while
 * it shows; `choose(i)` picks card `i` (a number key), which calls `onChoose(card)` once the cards can be chosen;
 * `hide()` takes it down.
 */
export function createRouteScreen(root, { onChoose }) {
  let state = null;

  function choose(i) {
    const card = state?.choose(i) ?? null;
    if (card) onChoose(card);
  }

  return {
    show(cards, sector) {
      state = createRouteState(cards);
      root.replaceChildren();
      root.style.setProperty('--route-fade', `${FADE}s`);
      root.style.setProperty('--route-delay', `${ROUTE_DELAY - FADE}s`);
      const box = el('div', 'route-box', root);
      el('h2', 'route-title', box, `SECTOR ${sector} · CHOOSE YOUR ROUTE`);
      const row = el('div', 'route-cards', box);
      cards.forEach((card, i) => {
        const button = el('button', 'route-card', row);
        button.type = 'button';
        el('span', 'route-key', button, String(i + 1));
        const lines = el('ul', 'route-lines', button);
        for (const line of cardLines(card, sector)) {
          const li = el('li', 'route-line', lines);
          li.dataset.kind = line.kind;
          icon(line.kind, li);
          el('span', null, li, line.text);
        }
        button.addEventListener('click', () => choose(i));
      });
      el('p', 'route-hint', box, `CLICK A CARD OR PRESS 1–${cards.length}`);
      root.hidden = false;
    },
    hide() {
      state = null;
      root.hidden = true;
      root.replaceChildren();
    },
    update(dt) { state?.tick(dt); },
    choose,
  };
}
