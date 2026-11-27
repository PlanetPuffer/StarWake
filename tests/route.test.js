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

/** The screen shown with `cards` and `reasons` (`{ [id]: reason }`), open for a choice, and what it bought. */
function shown(cards, reasons) {
  const root = new FakeElement('div');
  const bought = [];
  const screen = createRouteScreen(root, { onChoose() {}, onBuy: (id) => bought.push(id) });
  screen.show(cards, 3, shop(reasons));
  screen.update(ROUTE_DELAY);
  return { root, screen, bought, offers: root.all('route-offer') };
}

test("every kind of card line is drawn with its icon, a squadron's and its wing's as lines of their own kinds", () => {
  const defence = { territory: { kind: 'yours', sides: ['hegemony'] }, mix: { kind: 'squadron', role: 'defence', wing: 3 } };
  const { root } = shown([card(0, defence), card(1, { twist: 'ion', planet: true, biome: 'ocean' })], {});
  const lines = root.all('route-line');
  assert.deepEqual(lines.map((l) => l.dataset.kind), ['squadron', 'attacker', 'environment', 'boss', 'territory', 'environment', 'planet', 'boss', 'twist', 'reward']);
  for (const l of lines) assert.equal(l.children[0].tag, 'svg', `${l.dataset.kind} has its icon`);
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

test('a click on a refused offer buys nothing; the offer bought last keeps its focus and turns refused in place', () => {
  const { screen, offers, bought } = shown([card(0), card(1)], { repairkit: null, scanner: 'full' });
  offers[1].dispatch('click');
  assert.deepEqual(bought, [], 'a full kind buys nothing');
  offers[0].dispatch('click');
  assert.deepEqual(bought, ['repairkit']);
  screen.setShop(shop({ repairkit: 'full', scanner: 'full' }));
  assert.equal(offers[0].disabled, false, 'still focusable');
  assert.equal(offers[0].getAttribute('aria-disabled'), 'true');
  offers[0].dispatch('click');
  assert.deepEqual(bought, ['repairkit'], 'and a second click buys nothing');
});

test('a held Enter on an offer buys once: its repeats are stopped', () => {
  const { offers } = shown([card(0), card(1)], { repairkit: null });
  assert.equal(offers[0].dispatch('keydown', { repeat: true }).prevented, true);
  assert.equal(offers[0].dispatch('keydown', { repeat: false }).prevented, undefined);
});

// The war (the war design, §1): a plain line under the title until the front map (PR 4); none when not at war.
test("the war's line shows under the title when there is one, and not otherwise", () => {
  const root = new FakeElement('div');
  const screen = createRouteScreen(root, { onChoose() {}, onBuy() {} });
  screen.show([card(0), card(1)], 3, shop({}), 'WAR · OSTREL NARROWS');
  assert.deepEqual(root.all('route-war').map((e) => e.textContent), ['WAR · OSTREL NARROWS']);
  screen.show([card(0), card(1)], 3, shop({}), null);
  assert.deepEqual(root.all('route-war'), []);
});
