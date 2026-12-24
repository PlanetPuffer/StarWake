// The route screen's page (route.js) on a minimal stand-in DOM: what it builds for the cards and the warp shop's
// strip, and how an offer that can't be bought is shown and refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/** Just enough of an element for route.js: children, text, attributes, data, style properties and listeners. */
class FakeElement {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attributes = {};
    this.dataset = {};
    this.listeners = {};
    this.className = '';
    this.textContent = '';
    this.hidden = false;
    this.disabled = false;
    this.style = { setProperty() {} };
  }
  appendChild(child) { this.children.push(child); return child; }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] ?? null; }
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  dispatch(type, event = {}) { for (const fn of this.listeners[type] ?? []) fn({ preventDefault() { event.prevented = true; }, ...event }); return event; }
  /** Every element under this one with class `cls`, in page order. */
  all(cls) { return this.children.flatMap((c) => [...(c.className === cls ? [c] : []), ...c.all(cls)]); }
}
globalThis.document = { createElement: (tag) => new FakeElement(tag), createElementNS: (_ns, tag) => new FakeElement(tag) };

const { createRouteScreen } = await import('../src/ui/route.js');
const { ROUTE_DELAY } = await import('../src/ui/routemodel.js');

const OPEN = { kind: 'open', sides: ['rogue'] };
const card = (index, over = {}) => ({ index, sectorSeed: 1, environment: 'nebula', planet: false, biome: null, boss: 'carrier', twist: null, territory: OPEN, mix: { kind: 'solo' }, ...over });
const shop = (reasons) => ({
  wallet: { bank: 500, run: 0, total: 500 },
  offers: Object.entries(reasons).map(([id, reason]) => ({ id, price: 190, held: 0, reason })),
});

/** A front map's view (see frontmapmodel.js routeMapView). */
const MAP = { name: 'Ostrel Narrows', campaign: 1, run: 2, near: 'compact', far: 'hegemony', aligned: true, line: 10, pending: 7, marks: [], caption: 'WAR · OSTREL NARROWS' };

/** The screen shown with `cards` and `reasons` (`{ [id]: reason }`), open for a choice, what it bought and chose. */
function shown(cards, reasons, map = MAP) {
  const root = new FakeElement('div');
  const bought = [], chosen = [];
  const screen = createRouteScreen(root, { onChoose: (c) => chosen.push(c.index), onBuy: (id) => bought.push(id), onRefused: () => bought.push('refused') });
  screen.show(cards, 3, shop(reasons), map);
  screen.update(ROUTE_DELAY);
  return { root, screen, bought, chosen, offers: root.all('route-offer'), dests: root.all('route-dest') };
}

test("a destination's card is drawn under the map as it is hovered or focused, every kind of line with its icon", () => {
  const defence = { territory: { kind: 'yours', sides: ['hegemony'] }, mix: { kind: 'squadron', role: 'defence', wing: 3 } };
  const { root, dests } = shown([card(0, defence), card(1, { twist: 'ion', planet: true, biome: 'ocean' })], {});
  assert.deepEqual(root.all('route-line'), [], 'none until one is pointed at');
  assert.equal(root.all('route-detail')[0].getAttribute('aria-hidden'), 'true', 'its button already says it all');
  dests[0].dispatch('focus');
  assert.deepEqual(root.all('route-line').map((l) => l.dataset.kind), ['squadron', 'attacker', 'environment', 'boss']);
  dests[1].dispatch('pointerenter');
  const lines = root.all('route-line');
  assert.deepEqual(lines.map((l) => l.dataset.kind), ['territory', 'environment', 'planet', 'boss', 'twist', 'reward']);
  for (const l of lines) assert.equal(l.children[0].tag, 'svg', `${l.dataset.kind} has its icon`);
});

test('the destinations are real buttons on the map in card order, each named with its whole card and where it sits', () => {
  const defence = { territory: { kind: 'yours', sides: ['hegemony'] }, mix: { kind: 'squadron', role: 'defence', wing: 3 } };
  const cards = [card(0, { territory: { kind: 'rival', sides: ['hegemony'] } }), card(1, defence), card(2), card(3, { territory: { kind: 'rival', sides: ['hegemony'] }, capital: 'meridian' })];
  const { root, dests } = shown(cards, {});
  assert.equal(dests.length, 4);
  assert.ok(dests.every((b) => b.tag === 'button' && b.type === 'button'));
  assert.deepEqual(dests.map((b) => b.children[0].textContent), ['1', '2', '3', '4'], 'in the keys\' order, wherever they sit');
  assert.deepEqual(dests.map((b) => b.dataset.zone), ['rival', 'behind', 'open', 'raid']);
  assert.match(dests[1].getAttribute('aria-label'), /^2 DEFENCE · BOSS: YOUR SPACE · SQUADRON · DEFENCE · HEGEMONY ATTACKS · 3 WINGMEN · NEBULA · BOSS · .* · behind your line$/);
  const map = root.all('front-map')[0];
  assert.ok(dests.every((b) => map.children.includes(b)), 'laid over the map');
  assert.equal(map.children[0].getAttribute('aria-hidden'), 'true', 'the drawing is decoration to assistive tech…');
  assert.match(root.all('sr-only front-summary')[0].textContent, /^Front map of Ostrel Narrows/, '…with a sentence in its place');
  assert.ok(Number.parseFloat(dests[1].style.left) < Number.parseFloat(dests[0].style.left), 'a defence left of rival space');
  assert.deepEqual(root.all('route-hint').map((e) => e.textContent), ['CLICK A DESTINATION OR PRESS 1–4']);
});

test('a boss card\'s destination carries the boss mark beside its tag; a boss-less one none', () => {
  const { dests } = shown([card(0), card(1, { boss: null })], {});
  const icons = (b) => b.children.filter((c) => c.tag === 'svg');
  assert.equal(icons(dests[0]).length, 1, 'the boss icon');
  assert.equal(icons(dests[0])[0].getAttribute('class'), 'route-icon route-dest-boss');
  assert.equal(dests[0].all('route-dest-tag')[0].textContent, 'OPEN · BOSS');
  assert.equal(icons(dests[1]).length, 0);
  assert.equal(dests[1].all('route-dest-tag')[0].textContent, 'OPEN');
});

test('a destination is chosen in one input, as a card was: one click, or one key (choose)', () => {
  const { dests, chosen, screen } = shown([card(0), card(1), card(2)], {});
  dests[1].dispatch('click');
  assert.deepEqual(chosen, [1]);
  const again = shown([card(0), card(1), card(2)], {});
  again.screen.choose(2);
  assert.deepEqual(again.chosen, [2]);
  screen.choose(0);
  assert.deepEqual(chosen, [1], 'once chosen, nothing more');
});

test('a touch has no hover: the first tap on a destination shows its card, a second tap chooses it; a mouse click chooses at once', () => {
  const { root, dests, chosen } = shown([card(0), card(1)], {});
  const tap = (b) => { // a touch's events in a browser's order
    b.dispatch('pointerenter', { pointerType: 'touch' });
    b.dispatch('pointerdown', { pointerType: 'touch' });
    b.dispatch('focus');
    b.dispatch('click');
  };
  tap(dests[1]);
  assert.deepEqual(chosen, [], 'chosen unread');
  assert.equal(root.all('route-key').at(-1)?.textContent, '2', 'its card shows');
  tap(dests[0]);
  assert.deepEqual(chosen, [], 'another one read first');
  tap(dests[0]);
  assert.deepEqual(chosen, [0]);
  const mouse = shown([card(0), card(1)], {});
  mouse.dests[1].dispatch('pointerdown', { pointerType: 'mouse' });
  mouse.dests[1].dispatch('click');
  assert.deepEqual(mouse.chosen, [1]);
});

test("the page styles a squadron's lines: its own in the ally colour, a defence's attacker in danger, an attack's wing as allies", () => {
  const html = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8');
  /** The colour variable the rule for `.route-line[data-kind="kind"]` (then `sel`) sets, if there is one. */
  const rule = (kind, sel = '') => {
    const at = html.indexOf(`.route-line[data-kind="${kind}"]${sel} {`);
    return at < 0 ? undefined : /var\(--([a-z-]+)\)/.exec(html.slice(at, html.indexOf('}', at)))?.[1];
  };
  assert.equal(rule('squadron'), 'ally');
  assert.equal(rule('squadron', ' .route-icon'), 'ally');
  assert.equal(rule('attacker', ' .route-icon'), 'danger');
  assert.equal(rule('wing', ' .route-icon'), 'ally');
  assert.ok(!html.includes('data-kind="front"'), 'no rule left for the old front line kind');
});

test("an offer that can't be bought is marked aria-disabled, not disabled, so a keyboard buyer keeps its focus", () => {
  const { offers } = shown([card(0), card(1)], { repairkit: null, scanner: 'full' });
  assert.deepEqual(offers.map((o) => [o.disabled, o.getAttribute('aria-disabled')]), [[false, 'false'], [false, 'true']]);
});

test('a click on a refused offer buys nothing and says so; the offer bought last keeps its focus and turns refused in place', () => {
  const { screen, offers, bought } = shown([card(0), card(1)], { repairkit: null, scanner: 'full' });
  offers[1].dispatch('click');
  assert.deepEqual(bought, ['refused'], 'a full kind buys nothing');
  offers[0].dispatch('click');
  assert.deepEqual(bought, ['refused', 'repairkit']);
  screen.setShop(shop({ repairkit: 'full', scanner: 'full' }));
  assert.equal(offers[0].disabled, false, 'still focusable');
  assert.equal(offers[0].getAttribute('aria-disabled'), 'true');
  offers[0].dispatch('click');
  assert.deepEqual(bought, ['refused', 'repairkit', 'refused'], 'and a second click buys nothing');
});

test('a held Enter on an offer buys once: its repeats are stopped', () => {
  const { offers } = shown([card(0), card(1)], { repairkit: null });
  assert.equal(offers[0].dispatch('keydown', { repeat: true }).prevented, true);
  assert.equal(offers[0].dispatch('keydown', { repeat: false }).prevented, undefined);
});

// The war (the war design, §4): the front's caption under the title, and the shop beside the map.
test("the front's caption shows under the title, the warp shop beside the map", () => {
  const { root } = shown([card(0), card(1)], { repairkit: null });
  assert.deepEqual(root.all('route-war').map((e) => e.textContent), ['WAR · OSTREL NARROWS']);
  const body = root.all('route-body')[0];
  assert.deepEqual(body.children.map((c) => c.className), ['route-front', 'route-shop']);
});
