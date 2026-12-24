// The route screen: inside the warp tunnel between sectors, a map of the war's front (frontmap.js) with a destination
// on it for each way the route can go, the card of the one hovered or focused under it, and beside them the warp
// shop's strip. A destination is picked by a click or its number key, an offer bought by a click (or Tab and Enter;
// it has no number keys, so picking a destination never buys), once the screen has faded in (see routemodel.js);
// main.js builds the sector a card names and makes the purchase.
import { ROUTE_DELAY, cardLines, createRouteState, offerText, walletText } from './routemodel.js';
import { MAP_H, MAP_W, destinationLabel, destinationTag, placeCards } from './frontmapmodel.js';
import { drawFrontMap } from './frontmap.js';
import { bossSector } from '../sim/run.js';
import { bloomHeld } from '../sim/territory.js';
import { SHAPE_GLYPHS } from './hud.js';
import { SIDE_MARKS } from './sidemarks.js';

const FADE = 0.6; // seconds the cards take to fade in, ending at ROUTE_DELAY
const SVG = 'http://www.w3.org/2000/svg';
/**
 * An icon per kind of line: a flag for who holds a solo sector, a spore for a Bloom incursion, chevrons for a squadron's, crossed lines for who
 * attacks your space in a defence and three dots in a row for an attack's wing, a star for the environment, a ringed world for a planet, a warning diamond for the boss (and on a boss card's destination), a vee of three with the lead's star for a boss-less sector's elite-led final wave, a gate ring over a ridge
 * for a boss-less planet sector's surface ending, a long hull with its
 * rings for a capital raid (and the same hull for your side's capital standing with a squadron, and a fleet battle's
 * rival capital), two hulls bow to bow for a fleet battle, three hulls in a vee for an escort and a crate for what it
 * puts at stake, a bolt for the twist and a coin for its reward.
 */
const ICONS = {
  territory: [['path', { d: 'M6 21 V3 M6 4 H18 L15 8 L18 12 H6' }]],
  incursion: [['circle', { cx: 12, cy: 12, r: 5 }], ['path', { d: 'M12 2 V7 M12 17 V22 M2 12 H7 M17 12 H22 M5 5 L8.5 8.5 M15.5 15.5 L19 19 M19 5 L15.5 8.5 M8.5 15.5 L5 19' }]],
  squadron: [['path', { d: 'M4 13 L12 7 L20 13 M4 19 L12 13 L20 19' }]],
  attacker: [['path', { d: 'M5 5 L19 19 M19 5 L5 19' }], ['circle', { cx: 12, cy: 12, r: 3 }]],
  wing: [['circle', { cx: 5, cy: 14, r: 2.5 }], ['circle', { cx: 12, cy: 10, r: 2.5 }], ['circle', { cx: 19, cy: 14, r: 2.5 }]],
  environment: [['path', { d: 'M12 2 L13.8 10.2 L22 12 L13.8 13.8 L12 22 L10.2 13.8 L2 12 L10.2 10.2 Z' }]],
  planet: [['circle', { cx: 12, cy: 12, r: 6 }], ['ellipse', { cx: 12, cy: 12, rx: 11, ry: 3.2, transform: 'rotate(-18 12 12)' }]],
  boss: [['path', { d: 'M12 2.5 L21.5 12 L12 21.5 L2.5 12 Z' }], ['path', { d: 'M12 7.5 V13.5 M12 15.8 V16.6' }]],
  finale: [['path', { d: 'M12 3 L13.4 6.6 L17 7 L14.3 9.4 L15 13 L12 11.2 L9 13 L9.7 9.4 L7 7 L10.6 6.6 Z' }], ['path', { d: 'M3 15 L6 19 L9 15 M15 15 L18 19 L21 15' }]],
  surface: [['circle', { cx: 12, cy: 8, r: 5 }], ['path', { d: 'M2 21 L8 15 L12 18 L16 13 L22 21 Z' }]],
  capital: [['path', { d: 'M2 12 L6 9 H20 L22 12 L20 15 H6 Z' }], ['path', { d: 'M9 6.5 V17.5 M15 6.5 V17.5' }]],
  battle: [['path', { d: 'M1 7 L4 5 H10 L12 7 L10 9 H4 Z M23 17 L20 15 H14 L12 17 L14 19 H20 Z' }], ['path', { d: 'M12 9.5 V14.5' }]],
  objective: [['path', { d: 'M9 4 L12 2 L15 4 V8 H9 Z M2 14 L5 12 L8 14 V18 H2 Z M16 14 L19 12 L22 14 V18 H16 Z' }]],
  stake: [['path', { d: 'M3 8 L12 3.5 L21 8 V17 L12 21.5 L3 17 Z M3 8 L12 12.5 L21 8 M12 12.5 V21.5' }]],
  yourcapital: [['path', { d: 'M2 12 L6 9 H20 L22 12 L20 15 H6 Z' }], ['path', { d: 'M9 6.5 V17.5 M15 6.5 V17.5' }]],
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

function icon(kind, parent, cls = 'route-icon') {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  for (const [tag, attrs] of ICONS[kind]) {
    const shape = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) shape.setAttribute(k, v);
    svg.appendChild(shape);
  }
  parent.appendChild(svg);
}

/**
 * The screen in `root`. `show(cards, sector, shop, map)` puts up the front map (`map`, see frontmapmodel.js
 * routeMapView, its caption under the title) with a destination on it for each of the cards for sector `sector`, and
 * the warp shop's strip (`shop`, see warpshop.js warpShop); `setShop(shop)` shows the strip as it stands after a
 * purchase; `update(dt)` each frame while it shows; `choose(i)` picks card `i` (a number key, see frontmapmodel.js
 * routeKey), which calls `onChoose(card)` once the cards can be chosen; a click on an offer calls `onBuy(id)` then
 * too, or `onRefused()` where it can't be bought; `hide()` takes it down.
 */
export function createRouteScreen(root, { onChoose, onBuy, onRefused }) {
  let state = null;
  let wallet = null; // the strip's wallet line
  let offers = [];   // the strip's offer buttons, each { id, button, price, held, refusal }
  // An offer that can't be bought is aria-disabled, not disabled: a disabled button drops the keyboard focus, so a
  // Tab-and-Enter buyer whose purchase filled a kind would have to Tab back in. Its click is refused aloud.
  const refused = (button) => button.getAttribute('aria-disabled') === 'true';

  function choose(i) {
    const card = state?.choose(i) ?? null;
    if (card) onChoose(card);
  }

  function setShop(shop) {
    wallet.textContent = walletText(shop.wallet);
    for (const offer of shop.offers) {
      const b = offers.find((o) => o.id === offer.id);
      const text = offerText(offer, shop.side);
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
      el('span', 'route-offer-name', button, offerText(offer, shop.side).name);
      const price = el('span', 'route-offer-price', button);
      const held = el('span', 'route-offer-held', button);
      const refusal = el('span', 'route-offer-refusal', button);
      button.addEventListener('click', () => {
        if (!state?.open()) return;
        if (refused(button)) onRefused();
        else onBuy(offer.id);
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
    show(cards, sector, shop, map) {
      state = createRouteState(cards);
      root.replaceChildren();
      root.style.setProperty('--bloom', SIDE_MARKS.bloom.css);
      root.style.setProperty('--route-fade', `${FADE}s`);
      root.style.setProperty('--route-delay', `${ROUTE_DELAY - FADE}s`);
      const box = el('div', 'route-box', root);
      el('h2', 'route-title', box, `SECTOR ${sector} · CHOOSE YOUR ROUTE`);
      el('p', 'route-war', box, map.caption);
      const body = el('div', 'route-body', box);
      const front = el('div', 'route-front', body);
      const mapBox = drawFrontMap(front, map);
      const detail = el('div', 'route-detail', front); // the card of the destination hovered or focused; its button already says it all
      detail.setAttribute('aria-hidden', 'true');
      let shownCard = null; // the destination whose card shows
      let readFirst = false; // a touch on a destination whose card was not showing: its tap shows the card, not chooses
      const showCard = (i) => {
        shownCard = i;
        detail.replaceChildren();
        if (i === null) {
          el('p', 'route-detail-hint', detail, 'POINT AT, FOCUS OR TAP A DESTINATION TO READ ITS CARD');
          return;
        }
        el('span', 'route-key', detail, String(i + 1));
        const lines = el('ul', 'route-lines', detail);
        for (const line of cardLines(cards[i], sector, map.aligned)) {
          const li = el('li', 'route-line', lines);
          li.dataset.kind = line.kind;
          icon(line.kind, li);
          el('span', null, li, line.text);
        }
      };
      showCard(null);
      // The destinations, as real buttons in card order (the keys' order), each placed where it is on the map.
      placeCards(cards, map).forEach(({ zone, x, y }, i) => {
        const button = el('button', 'route-dest', mapBox);
        button.type = 'button';
        button.dataset.zone = zone;
        if (bloomHeld(cards[i].territory)) button.dataset.incursion = '';
        button.setAttribute('aria-label', destinationLabel(cards[i], sector, zone, i, map));
        Object.assign(button.style, { left: `${(x / MAP_W) * 100}%`, top: `${(y / MAP_H) * 100}%` });
        el('span', 'route-key', button, String(i + 1));
        if (bossSector(cards[i])) icon('boss', button, 'route-icon route-dest-boss'); // the boss mark (the boss odds design, §5): its tag says BOSS too
        if (cards[i].mix?.duel) { // both sides' marks (see sidemarks.js): yours, then theirs
          const marks = el('span', 'route-dest-marks', button);
          marks.setAttribute('aria-hidden', 'true');
          for (const mark of [SIDE_MARKS.ally, SIDE_MARKS[map.far]]) el('span', null, marks, SHAPE_GLYPHS[mark.shape]).style.color = mark.css;
        }
        el('span', 'route-dest-tag', button, destinationTag(cards[i], zone, map));
        // A touch has no hover, so its first tap reads the card and a second chooses; a mouse or a key chooses at once.
        button.addEventListener('pointerdown', (e) => { readFirst = e.pointerType === 'touch' && shownCard !== i; });
        button.addEventListener('click', () => {
          if (readFirst) showCard(i);
          else choose(i);
          readFirst = false;
        });
        button.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') showCard(i); }); // a touch's comes with its tap
        button.addEventListener('focus', () => showCard(i));
      });
      shopStrip(shop, body);
      el('p', 'route-hint', box, `CLICK A DESTINATION OR PRESS 1–${cards.length}`);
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
