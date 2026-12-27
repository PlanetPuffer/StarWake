// The route screen: inside the warp tunnel between sectors, the war map (warmap.js) with a destination
// on it for each way the route can go, the card of the one hovered or focused under it, and beside them the warp
// shop's strip. A destination is picked by a click or its number key, an offer bought by a click (or Tab and Enter;
// it has no number keys, so picking a destination never buys), once the screen has faded in (see routemodel.js);
// main.js builds the sector a card names and makes the purchase. Your base stands on the map too, on the number after the
// route's cards: picking it is a visit, which leads back here, or under attack the build map before you go and defend it.
import { AGAIN_DELAY, ROUTE_DELAY, cardLines, createRouteState, offerText, walletText } from './routemodel.js';
import { destinationLabel } from './frontmapmodel.js';
import { markOf } from './mapplaces.js';
import { PLATE, drawWarMap } from './warmap.js';
import { bloomHeld } from '../sim/territory.js';
import { RELICS } from '../sim/storyrelics.js';
import { TWISTS } from '../sim/twists.js';
import { SIDE_MARKS } from './sidemarks.js';

const FADE = 0.6; // seconds the cards take to fade in, as they can be chosen
const el = (tag, cls, parent, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  parent.appendChild(e);
  return e;
};

/** Lays `button` over choice `c` of the map (warmap.js choose), the `i`th, its name along its foot at the map's scale. */
function place(button, c, i, { k }) {
  Object.assign(button.style, { left: `${c.x - c.w / 2}px`, top: `${c.y - c.h / 2}px`, width: `${c.w}px`, height: `${c.h}px` });
  button.replaceChildren();
  const plate = el('span', 'route-plate', button), words = document.createElement('span');
  Object.assign(plate.style, { width: `${c.nameW}px`, height: `${PLATE.h * k}px` });
  const key = el('span', 'route-key', plate, String(i + 1));
  Object.assign(key.style, { width: `${PLATE.key * k}px`, fontSize: `${PLATE.kind * k}px` });
  plate.appendChild(words);
  el('span', 'route-dest-kind', words, c.kind).style.fontSize = `${PLATE.kind * k}px`;
  el('span', 'route-dest-what', words, c.what).style.fontSize = `${Math.max(PLATE.least, PLATE.what * k)}px`;
}

/**
 * The screen in `root`. `show(cards, base, warning, sector, shop, map, ship, again)` puts up the war map (`map`, see frontmapmodel.js
 * routeMapView, its caption under the title; `ship`, the one you fly) with a destination on it for each of the cards for sector `sector` and for your base (`base`, routemodel.js BASE_CARD or defendCard),
 * what is coming for it over the map (`warning`, warningOf), and
 * the warp shop's strip (`shop`, see warpshop.js warpShop); `setShop(shop)` shows the strip as it stands after a
 * purchase; `update(dt)` each frame while it shows; `choose(i)` picks card `i` (a number key, see frontmapmodel.js
 * routeKey), which calls `onChoose(card, way)` once the cards can be chosen, `way` the map's with the card's own place on
 * it (mapplaces.js markOf); a click on an offer calls `onBuy(id)` then
 * too, or `onRefused()` where it can't be bought; with `key` the gate key's button is under the shop, and calls `onRedraw()`; with `moves` (storyrelics.js graftMoves) the graft's, one a move, each calling `onGraft(move)`; your base picked calls `onVisit()`, or under attack `onDefend(attack, way)`, and `again` puts the same up after it; `hide()` takes it down.
 */
export function createRouteScreen(root, { onChoose, onBuy, onVisit, onDefend, onRefused, onRedraw = () => {}, onGraft = () => {} }) {
  let state = null;
  let way = [];      // the sectors flown, as the map has them (frontmapmodel.js routeMapView)
  let marks = [];    // where each card's sector would be on it
  let wallet = null; // the strip's wallet line
  let offers = [];   // the strip's offer buttons, each { id, button, price, held, refusal }
  // An offer that can't be bought is aria-disabled, not disabled: a disabled button drops the keyboard focus, so a
  // Tab-and-Enter buyer whose purchase filled a kind would have to Tab back in. Its click is refused aloud.
  const refused = (button) => button.getAttribute('aria-disabled') === 'true';

  function choose(i) {
    const card = state?.choose(i) ?? null;
    if (!card) return;
    const flown = [...way, ...marks.slice(i, i + 1)];
    if (card.attack) onDefend(card.attack, flown);
    else if (card.yourBase) onVisit();
    else onChoose(card, flown);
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
    return strip;
  }

  /** Relic `id`'s one use, under the shop: `uses`, each `[name, what it does]`, a button each. */
  function relicOffer(parent, id, uses) {
    el('h3', 'route-shop-title', parent, RELICS[id].name.toUpperCase());
    for (const [name, use] of uses) {
      const button = el('button', 'route-offer route-redraw', parent);
      button.type = 'button';
      el('span', 'route-offer-name', button, name);
      el('span', 'route-offer-held', button, 'Once a run');
      button.addEventListener('click', () => { if (state?.open()) use(); });
    }
  }

  return {
    show(dealt, base, warning, sector, shop, map, ship, again = false, key = false, moves = []) {
      const cards = [...dealt, base], delay = again ? AGAIN_DELAY : ROUTE_DELAY;
      state = createRouteState(cards, delay);
      way = map.way;
      root.replaceChildren();
      root.hidden = false; // before the map is drawn, which takes its size from the page
      root.style.setProperty('--bloom', SIDE_MARKS.bloom.css);
      root.style.setProperty('--route-fade', `${FADE}s`);
      root.style.setProperty('--route-delay', `${delay - FADE}s`);
      const box = el('div', 'route-box', root);
      el('h2', 'route-title', box, `SECTOR ${sector} · CHOOSE YOUR ROUTE`);
      el('p', 'route-war', box, map.caption);
      if (warning) el('p', 'route-attack', box, warning.text).style.setProperty('--by', SIDE_MARKS[warning.by].css);
      const body = el('div', 'route-body', box);
      const front = el('div', 'route-front', body);
      const detail = document.createElement('div'); // the card of the destination hovered or focused; its button already says it all
      detail.className = 'route-detail';
      detail.setAttribute('aria-hidden', 'true');
      let shownCard = null; // the destination whose card shows
      let readFirst = false; // a touch on a destination whose card was not showing: its tap shows the card, not chooses
      const showCard = (i) => {
        shownCard = i;
        buttons.forEach((b, j) => b.classList.toggle('read', j === i));
        detail.replaceChildren();
        if (i === null) {
          el('p', 'route-detail-hint', detail, 'POINT AT, FOCUS OR TAP A DESTINATION TO READ ITS CARD');
          return;
        }
        const lines = el('ul', 'route-lines', detail);
        for (const line of cardLines(cards[i], sector, map.aligned)) el('li', 'route-line', lines, line.text).dataset.kind = line.kind;
      };
      // The destinations, as real buttons in card order (the keys' order), each over its picture on the map, its name under that.
      const buttons = cards.map((card, i) => {
        const button = document.createElement('button');
        button.className = 'route-dest';
        button.type = 'button';
        if (bloomHeld(card.territory)) button.dataset.incursion = '';
        if (card.yourBase) button.dataset.base = '';
        button.setAttribute('aria-label', destinationLabel(card, sector, i, map));
        // A touch has no hover, so its first tap reads the card and a second chooses; a mouse or a key chooses at once.
        button.addEventListener('pointerdown', (e) => { readFirst = e.pointerType === 'touch' && shownCard !== i; });
        button.addEventListener('click', () => {
          if (readFirst) showCard(i);
          else choose(i);
          readFirst = false;
        });
        button.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') showCard(i); }); // a touch's comes with its tap
        button.addEventListener('focus', () => showCard(i));
        return button;
      });
      const mapBox = drawWarMap(front, { ...map, cards }, ship, ({ chosen, trail, L }) => {
        way = trail.slice(1); // your home is not a sector flown
        marks = chosen.map((c) => markOf(c, L));
        chosen.forEach((c, i) => place(buttons[i], c, i, L));
      });
      mapBox.append(...buttons);
      front.appendChild(detail);
      showCard(null);
      const strip = shopStrip(shop, body);
      if (key) relicOffer(strip, 'gatekey', [['Redraw the route', onRedraw]]);
      if (moves.length > 0) relicOffer(strip, 'graft', moves.map((m) => [`${TWISTS[m.twist].name}: from ${m.from + 1} to ${m.to + 1}`, () => onGraft(m)]));
      el('p', 'route-hint', box, `CLICK A DESTINATION OR PRESS 1–${cards.length}`);
    },
    setShop,
    hide() {
      state = null;
      marks = [];
      wallet = null;
      offers = [];
      root.hidden = true;
      root.replaceChildren();
    },
    update(dt) { state?.tick(dt); },
    choose,
  };
}
