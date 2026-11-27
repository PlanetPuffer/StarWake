// The route screen: inside the warp tunnel between sectors, a card for each way the route can go, and beside them
// the warp shop's strip. A card is picked by a click or its number key, an offer bought by a click (or Tab and
// Enter; it has no number keys, so picking a card never buys), once the cards have faded in (see routemodel.js);
// main.js builds the sector a card names and makes the purchase.
import { ROUTE_DELAY, cardLines, createRouteState, offerText, walletText } from './routemodel.js';

const FADE = 0.6; // seconds the cards take to fade in, ending at ROUTE_DELAY
const SVG = 'http://www.w3.org/2000/svg';
/**
 * An icon per kind of line: a flag for who holds a solo sector, chevrons for a squadron's, crossed lines for who
 * attacks your space in a defence and three dots in a row for an attack's wing, a star for the environment, a ringed world for a planet, a warning diamond for the boss, a long hull with its
 * rings for a capital raid, a bolt for the twist and a coin for its reward.
 */
const ICONS = {
  territory: [['path', { d: 'M6 21 V3 M6 4 H18 L15 8 L18 12 H6' }]],
  squadron: [['path', { d: 'M4 13 L12 7 L20 13 M4 19 L12 13 L20 19' }]],
  attacker: [['path', { d: 'M5 5 L19 19 M19 5 L5 19' }], ['circle', { cx: 12, cy: 12, r: 3 }]],
  wing: [['circle', { cx: 5, cy: 14, r: 2.5 }], ['circle', { cx: 12, cy: 10, r: 2.5 }], ['circle', { cx: 19, cy: 14, r: 2.5 }]],
  environment: [['path', { d: 'M12 2 L13.8 10.2 L22 12 L13.8 13.8 L12 22 L10.2 13.8 L2 12 L10.2 10.2 Z' }]],
  planet: [['circle', { cx: 12, cy: 12, r: 6 }], ['ellipse', { cx: 12, cy: 12, rx: 11, ry: 3.2, transform: 'rotate(-18 12 12)' }]],
  boss: [['path', { d: 'M12 2.5 L21.5 12 L12 21.5 L2.5 12 Z' }], ['path', { d: 'M12 7.5 V13.5 M12 15.8 V16.6' }]],
  capital: [['path', { d: 'M2 12 L6 9 H20 L22 12 L20 15 H6 Z' }], ['path', { d: 'M9 6.5 V17.5 M15 6.5 V17.5' }]],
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
 * The screen in `root`. `show(cards, sector, shop, war)` puts up the cards for sector `sector`, the warp shop's strip
 * (`shop`, see warpshop.js warpShop) and the war's line under the title (`war`, see warmodel.js routeWarText; null for
 * none); `setShop(shop)` shows the strip as it stands after a purchase; `update(dt)` each frame while it shows;
 * `choose(i)` picks card `i` (a number key), which calls `onChoose(card)` once the cards can be chosen; a click on an
 * offer calls `onBuy(id)` then too; `hide()` takes it down.
 */
export function createRouteScreen(root, { onChoose, onBuy }) {
  let state = null;
  let wallet = null; // the strip's wallet line
  let offers = [];   // the strip's offer buttons, each { id, button, price, held, refusal }
  // An offer that can't be bought is aria-disabled, not disabled: a disabled button drops the keyboard focus, so a
  // Tab-and-Enter buyer whose purchase filled a kind would have to Tab back in. Its click buys nothing.
  const refused = (button) => button.getAttribute('aria-disabled') === 'true';

  function choose(i) {
    const card = state?.choose(i) ?? null;
    if (card) onChoose(card);
  }

  function setShop(shop) {
    wallet.textContent = walletText(shop.wallet);
    for (const offer of shop.offers) {
      const b = offers.find((o) => o.id === offer.id);
      const text = offerText(offer);
      b.price.textContent = text.price;
      b.held.textContent = text.held ?? '';
      b.refusal.textContent = text.refusal ?? '';
      b.button.setAttribute('aria-disabled', text.refusal !== null);
    }
  }

  function shopStrip(shop, parent) {
    const strip = el('aside', 'route-shop', parent);
    el('h3', 'route-shop-title', strip, 'WARP SHOP');
    wallet = el('p', 'route-wallet', strip);
    offers = shop.offers.map((offer) => {
      const button = el('button', 'route-offer', strip);
      button.type = 'button';
      el('span', 'route-offer-name', button, offerText(offer).name);
      const price = el('span', 'route-offer-price', button);
      const held = el('span', 'route-offer-held', button);
      const refusal = el('span', 'route-offer-refusal', button);
      button.addEventListener('click', () => {
        if (state?.open() && !refused(button)) onBuy(offer.id);
      });
      // A held Enter repeats, and each repeat would click (buy) again: one press buys one.
      button.addEventListener('keydown', (e) => {
        if (e.repeat) e.preventDefault();
      });
      return { id: offer.id, button, price, held, refusal };
    });
    el('p', 'route-shop-hint', strip, 'CLICK TO BUY ONE · INTO YOUR CARRY');
    setShop(shop);
  }

  return {
    show(cards, sector, shop, war = null) {
      state = createRouteState(cards);
      root.replaceChildren();
      root.style.setProperty('--route-fade', `${FADE}s`);
      root.style.setProperty('--route-delay', `${ROUTE_DELAY - FADE}s`);
      const box = el('div', 'route-box', root);
      el('h2', 'route-title', box, `SECTOR ${sector} · CHOOSE YOUR ROUTE`);
      if (war) el('p', 'route-war', box, war);
      const body = el('div', 'route-body', box);
      const row = el('div', 'route-cards', body);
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
      shopStrip(shop, body);
      el('p', 'route-hint', box, `CLICK A CARD OR PRESS 1–${cards.length}`);
      root.hidden = false;
    },
    setShop,
    hide() {
      state = null;
      wallet = null;
      offers = [];
      root.hidden = true;
      root.replaceChildren();
    },
    update(dt) { state?.tick(dt); },
    choose,
  };
}
