// The route screen's page (route.js) on a stand-in DOM (domkit.js): what it builds for the cards and the warp shop's
// strip, and how an offer that can't be bought is shown and refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FakeElement, installDom } from './domkit.js';
import { installPen } from './warmapkit.js';

import { attackCard } from '../src/sim/baseattack.js';
import { newBase } from '../src/sim/base.js';

installDom();
installPen();

const { createRouteScreen } = await import('../src/ui/route.js');
const { AGAIN_DELAY, BASE_CARD, ROUTE_DELAY, cardLines, defendCard, warningOf } = await import('../src/ui/routemodel.js');

const OPEN = { kind: 'open', sides: ['rogue'] };
const card = (index, over = {}) => ({ index, sectorSeed: 1, environment: 'nebula', planet: false, biome: null, boss: 'carrier', twist: null, territory: OPEN, mix: { kind: 'solo' }, ...over });
const shop = (reasons) => ({
  wallet: { bank: 500, run: 0, total: 500 },
  offers: Object.entries(reasons).map(([id, reason]) => ({ id, price: 190, held: 0, reason })),
});

/** A front map's view (see frontmapmodel.js routeMapView). */
const MAP = { name: 'Ostrel Narrows', seed: 3, runSeed: 5, from: null, side: 'compact', way: [[0.6, 0.4]], leaving: null, campaign: 1, run: 2, near: 'compact', far: 'hegemony', aligned: true, line: 10, pending: 7, marks: [], caption: 'WAR · OSTREL NARROWS' };

/** Every element under `root` with class `cls`. */
const all = (root, cls) => root.querySelectorAll(`.${cls}`);
/** The screen shown with `cards` and `reasons` (`{ [id]: reason }`), open for a choice, what it bought and chose, and the ways handed over. */
function shown(cards, reasons, map = MAP, base = BASE_CARD, warning = null) {
  const root = new FakeElement('div');
  const bought = [], chosen = [], ways = [], visits = [];
  const screen = createRouteScreen(root, { onChoose: (c, way) => { chosen.push(c.index); ways.push(way); }, onBuy: (id) => bought.push(id), onVisit: () => visits.push('base'), onDefend: (a, way) => visits.push([a.fight.by, way.length]), onRefused: () => bought.push('refused') });
  screen.show(cards, base, warning, 3, shop(reasons), map, 'wayfarer');
  screen.update(ROUTE_DELAY);
  return { root, screen, bought, chosen, ways, visits, offers: all(root, 'route-offer'), dests: all(root, 'route-dest') };
}

test("a destination's card is drawn under the map as it is hovered or focused, every kind of line in its words", () => {
  const defence = { territory: { kind: 'yours', sides: ['hegemony'] }, mix: { kind: 'squadron', role: 'defence', wing: 3 } };
  const { root, dests } = shown([card(0, defence), card(1, { twist: 'ion', planet: true, biome: 'ocean' })], {});
  assert.deepEqual(all(root, 'route-line'), [], 'none until one is pointed at');
  assert.equal(all(root, 'route-detail')[0].getAttribute('aria-hidden'), 'true', 'its button already says it all');
  dests[0].dispatch('focus');
  assert.deepEqual(all(root, 'route-line').map((l) => l.dataset.kind), ['squadron', 'attacker', 'environment', 'boss']);
  dests[1].dispatch('pointerenter');
  assert.deepEqual(all(root, 'route-line').map((l) => l.dataset.kind), ['territory', 'environment', 'planet', 'boss', 'twist', 'reward']);
  assert.ok(dests[1].classList.contains('read') && !dests[0].classList.contains('read'), 'the one it is of is marked');
});

test('the destinations are real buttons on the map in card order, each named with its whole card and where it sits', () => {
  const defence = { territory: { kind: 'yours', sides: ['hegemony'] }, mix: { kind: 'squadron', role: 'defence', wing: 3 } };
  const cards = [card(0, { territory: { kind: 'rival', sides: ['hegemony'] } }), card(1, defence), card(2), card(3, { territory: { kind: 'rival', sides: ['hegemony'] }, capital: 'meridian' })];
  const { root, dests } = shown(cards, {});
  assert.equal(dests.length, 5, 'the cards, and your base after them');
  assert.ok(dests.every((b) => b.tagName === 'BUTTON' && b.type === 'button'));
  assert.deepEqual(dests.map((b) => all(b, 'route-key')[0].textContent), ['1', '2', '3', '4', '5'], 'in the keys\' order, wherever they sit');
  assert.deepEqual(dests.map((b) => [all(b, 'route-dest-kind')[0].textContent, all(b, 'route-dest-what')[0].textContent].join(', ')), ['Boss, Carrier', 'Defence, Carrier', 'Boss, Carrier', 'Raid, Meridian Carrier', 'Cairn, Your base']);
  assert.match(dests[1].getAttribute('aria-label'), /^2 Defence, Carrier: YOUR SPACE · SQUADRON · DEFENCE · HEGEMONY ATTACKS · 3 WINGMEN · NEBULA · BOSS · .* · behind your line$/);
  for (const [i, b] of dests.entries()) assert.ok(b.getAttribute('aria-label').startsWith(`${i + 1} ${all(b, 'route-dest-kind')[0].textContent}, ${all(b, 'route-dest-what')[0].textContent}: `), 'the name begins with the words shown');
  const map = all(root, 'war-map')[0];
  assert.ok(dests.every((b) => map.children.includes(b)), 'laid over the map');
  assert.equal(map.querySelector('svg').getAttribute('aria-hidden'), 'true', 'the drawing is decoration to assistive tech…');
  assert.match(all(root, 'sr-only')[0].textContent, /^Front map of Ostrel Narrows.* Your Compact ground is on the left, the Hegemony's on the right\./, '…with a sentence in its place');
  const left = (b) => Number.parseFloat(b.style.left);
  assert.ok(left(dests[1]) < left(dests[0]), 'a defence left of rival space');
  assert.deepEqual(all(root, 'route-hint').map((e) => e.textContent), ['CLICK A DESTINATION OR PRESS 1–5']);
});

test('each button lies over its choice, wide enough for its name, none over another', () => {
  const { dests } = shown([card(0), card(1, { capital: 'meridian', territory: { kind: 'rival', sides: ['hegemony'] } }), card(2, { territory: { kind: 'rival', sides: ['bloom'] } })], {});
  const boxes = dests.map((b) => ['left', 'top', 'width', 'height'].map((k) => Number.parseFloat(b.style[k])));
  for (const [i, [x, y, w, h]] of boxes.entries()) {
    assert.ok(x >= 0 && y >= 0 && x + w <= 400 && y + h <= 300, String(boxes[i]));
    assert.ok(Number.parseFloat(all(dests[i], 'route-plate')[0].style.width) <= w);
    for (const [a, b, c, d] of boxes.slice(0, i)) assert.ok(x >= a + c || a >= x + w || y >= b + d || b >= y + h, 'over another');
  }
  assert.deepEqual(dests.map((b) => b.dataset.incursion), [undefined, undefined, '', undefined], "the Bloom's is marked");
});

test('your base is on the map after the cards: picked, it is a visit and no card; the same is up again after it', () => {
  const cards = [card(0), card(1)], { root, screen, visits, chosen, dests } = shown(cards, {});
  assert.match(dests[2].getAttribute('aria-label'), /^3 Cairn, Your base: YOUR BASE · BUILD, FIX, MEND THE HULL · THEN BACK TO THESE CHOICES · in open space/);
  assert.equal(Number.parseFloat(dests[2].style.top) < 60, true, 'in the strip along the top');
  screen.choose(2);
  screen.choose(0);
  assert.deepEqual([visits, chosen], [['base'], []], 'and nothing else can be picked as you leave for it');
  const at = (list) => list.map((b) => [b.getAttribute('aria-label'), b.style.left, b.style.top]);
  const was = at(dests);
  screen.hide();
  screen.show(cards, BASE_CARD, null, 3, shop({}), MAP, 'wayfarer', true);
  assert.deepEqual(at(all(root, 'route-dest')), was);
  screen.update(AGAIN_DELAY);
  screen.choose(1);
  assert.deepEqual(chosen, [1], 'open sooner than out of a sector');
});

test('under attack your base wears the attacker\'s colours and reads what comes, a raid here: what is coming is said over the map, and picking it hands over the attack', () => {
  const attack = attackCard({ seed: 4, k: 8, curve: 8, by: 'hegemony' }), radar = (level) => ({ ...newBase(), lots: level ? { l1: { id: 'radar', level } } : {}, walls: { 1: { level: 1 } } });
  const up = (level) => { const base = defendCard(attack, radar(level)); return shown([card(0), card(1)], {}, MAP, base, warningOf({ card: base, base: radar(level), run: { wrath: null, due: null }, sector: 8 })); };
  const { from } = attack.fight, landing = `landing ${from[0]}, then ${from[1]}`;
  for (const [level, more] of [[0, ''], [1, ' · 3 dropships'], [2, ` · 3 dropships, ${landing}`]]) assert.equal(all(up(level).root, 'route-attack')[0].textContent, `The Hegemony is coming for Cairn${more}`);
  const { dests, screen, visits, chosen, root } = up(2);
  assert.match(dests[2].getAttribute('aria-label'), new RegExp(`^3 Raid on Cairn, Hegemony attack: RAID ON CAIRN · HEGEMONY · ON THE GROUND · ABOUT 2 MINUTES · 3 DROPSHIPS, ${landing.toUpperCase()} · 338 CREDITS TO HOLD IT · ITS TOWER FALLS, THE RUN IS OVER · GO ELSEWHERE AND IT FIGHTS ALONE`));
  dests[2].dispatch('focus');
  assert.equal(all(root, 'route-line').length, 6);
  screen.choose(2);
  assert.deepEqual([visits, chosen], [[['hegemony', 2]], []]);
  const both = defendCard({ ...attack, fight: { ...attack.fight, size: 'assault', kind: 'both', first: 'ground', minutes: 6 } }, radar(0));
  assert.equal(warningOf({ card: both, base: radar(0), run: { wrath: null, due: null }, sector: 8 }).text, 'The Hegemony is coming for Cairn, above and below');
  assert.deepEqual(cardLines(both, 8).slice(0, 2).map((l) => l.text), ['ASSAULT ON CAIRN · HEGEMONY', 'ABOVE AND BELOW · ABOUT 6 MINUTES']);
  const plain = shown([card(0), card(1)], {});
  assert.deepEqual(all(plain.root, 'route-attack'), []);
  assert.deepEqual(warningOf({ card: BASE_CARD, base: radar(3), run: { wrath: { by: 'compact', at: 7 }, due: 9 }, sector: 8 }), { by: 'compact', text: 'The Compact is coming for Cairn after the next sector' });
  assert.equal(warningOf({ card: BASE_CARD, base: radar(2), run: { wrath: { by: 'compact', at: 7 }, due: 9 }, sector: 8 }), null);
});

test("a choice hands over the way with its own place on it, by click or key: open space at the top, the Bloom at the foot", () => {
  const cards = [card(0), card(1, { territory: { kind: 'rival', sides: ['bloom'] } }), card(2, { territory: { kind: 'rival', sides: ['hegemony'] } })];
  for (const [i, down] of [[0, (y) => y === 0], [1, (y) => y === 1], [2, (y) => y > 0 && y < 1]]) for (const pick of [(s) => s.dests[i].dispatch('click'), (s) => s.screen.choose(i)]) {
    const s = shown(cards, {});
    pick(s);
    const [way] = s.ways;
    assert.equal(way.length, 2);
    assert.deepEqual(way[0], MAP.way[0]);
    assert.ok(way[1][0] > 0 && way[1][0] < 1 && down(way[1][1]), String(way[1]));
  }
  const first = shown(cards, {}, { ...MAP, way: [], leaving: card(0, { territory: { kind: 'rival', sides: ['hegemony'] } }) });
  first.dests[0].dispatch('click');
  assert.equal(first.ways[0].length, 2, "as a run's first sector is left, its place comes too");
});

test('the map drawn again at another size takes its buttons along: the same ones, where the choices now are, and what a choice hands over', () => {
  let resized = null;
  const Observer = globalThis.ResizeObserver;
  globalThis.ResizeObserver = class { constructor(fn) { resized = fn; } observe() {} disconnect() {} };
  const s = shown([card(0, { territory: { kind: 'rival', sides: ['hegemony'] } }), card(1)], {}), map = all(s.root, 'war-map')[0];
  globalThis.ResizeObserver = Observer;
  const places = () => s.dests.map((b) => `${b.style.left} ${b.style.top}`), before = places();
  s.dests[0].focus();
  Object.assign(map, { clientWidth: 900, clientHeight: 506 });
  resized();
  assert.deepEqual(all(s.root, 'route-dest'), s.dests, 'the same buttons');
  assert.equal(document.activeElement, s.dests[0], 'the focus kept');
  assert.equal(map.querySelectorAll('svg').length, 1);
  for (const [i, at] of places().entries()) assert.notEqual(at, before[i]);
  s.dests[0].dispatch('click');
  const [, mark] = s.ways[0], b = s.dests[0].style, middle = Number.parseFloat(b.left) + Number.parseFloat(b.width) / 2;
  assert.ok(Math.abs(mark[0] - middle / 900) < 1e-6, 'its place on the map as it now is');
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
  assert.ok(all(root, 'route-line').length > 0 && dests[1].classList.contains('read'), 'its card shows');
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
  /** The colour variable of the rule for a `.route-line` of `kind`'s words. */
  const rule = (kind) => new RegExp(`\\.route-line\\[data-kind="${kind}"\\][^{}]*\\{ color: var\\(--([a-z-]+)\\)`).exec(html)?.[1];
  assert.equal(rule('squadron'), 'ally');
  assert.equal(rule('attacker'), 'danger');
  assert.equal(rule('wing'), 'ally');
  assert.equal(rule('boss'), 'danger');
  assert.equal(rule('finale'), 'boost');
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
  assert.equal(offers[0].dispatch('keydown', { repeat: true }), false, 'prevented');
  assert.equal(offers[0].dispatch('keydown', { repeat: false }), true);
});

// The war (the war design, §4): the front's caption under the title, and the shop beside the map.
test("the front's caption shows under the title, the warp shop beside the map", () => {
  const { root } = shown([card(0), card(1)], { repairkit: null });
  assert.deepEqual(all(root, 'route-war').map((e) => e.textContent), ['WAR · OSTREL NARROWS']);
  const body = all(root, 'route-body')[0];
  assert.deepEqual(body.children.map((c) => c.className), ['route-front', 'route-shop']);
});

test('the gate key has a button under the shop only while it can be used, which waits for the cards as they do', () => {
  const root = new FakeElement('div');
  let redrawn = 0;
  const screen = createRouteScreen(root, { onChoose() {}, onBuy() {}, onVisit() {}, onDefend() {}, onRefused() {}, onRedraw: () => { redrawn += 1; } });
  const cards = [card(0), card(1)];
  screen.show(cards, BASE_CARD, null, 3, shop({}), MAP, 'wayfarer', false, true);
  const [button] = all(root, 'route-redraw');
  button.dispatch('click');
  assert.equal(redrawn, 0, 'not before they have faded in');
  screen.update(ROUTE_DELAY);
  button.dispatch('click');
  assert.equal(redrawn, 1);
  screen.show(cards, BASE_CARD, null, 3, shop({}), MAP, 'wayfarer', true);
  assert.equal(all(root, 'route-redraw').length, 0);
});
