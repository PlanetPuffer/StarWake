// The side-choice face of the title screen (src/ui/screens.js), on the screen's own markup from the page template,
// built into the DOM stand-in (see domkit.js): a card per side, and a click on a card chooses its side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FakeElement, installDom } from './domkit.js';
import { startingProgress } from '../src/sim/progress.js';
import { PLAYABLE_SIDES, SIDES } from '../src/sim/sides.js';

installDom();
const { createScreens, sideCards } = await import('../src/ui/screens.js');

/** The page template's `#screen` element, as FakeElements: its tags, ids, classes, data and hidden, and its text. */
function screenMarkup() {
  const html = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8');
  const from = html.indexOf('<div id="screen">');
  const root = new FakeElement('div');
  let at = root;
  for (const [, close, tag, attrs, text] of html.slice(from).matchAll(/<(\/?)([a-z0-9]+)([^>]*)>|([^<]+)/g)) {
    if (text !== undefined) at.text += text.trim(); // an element's own text, ahead of its children's
    else if (close) {
      at = at.parentElement;
      if (at === root) break; // #screen closed
    } else {
      const e = new FakeElement(tag);
      for (const [, k, v] of attrs.matchAll(/([\w-]+)(?:="([^"]*)")?/g)) {
        if (k === 'hidden') e.hidden = true;
        else e.setAttribute(k, v ?? '');
      }
      at.appendChild(e);
      at = e;
    }
  }
  return root.children[0];
}

function chooser() {
  const chosen = [];
  const root = screenMarkup();
  const noop = () => {};
  const screens = createScreens(root, { onStart: noop, onResume: noop, onQuality: noop, onLoadout: noop, onEndRun: noop, onContinue: noop, onChooseSide: (id) => chosen.push(id) });
  return { root, screens, chosen };
}

test('the side choice shows a card per side, its lines and look, and hides the rest of the screen', () => {
  const { root, screens } = chooser();
  const progress = startingProgress();
  screens.showSides(progress);
  const sides = root.querySelector('#sides');
  assert.equal(sides.hidden, false);
  assert.equal(root.querySelector('#screen-title').textContent, 'CHOOSE A SIDE');
  for (const sel of ['.keys', '#screen-action', '.screen-buttons', '#summary']) assert.equal(root.querySelector(sel).hidden, true, `${sel} showing`);
  const cards = sides.querySelectorAll('button[data-side]');
  assert.deepEqual(cards.map((c) => c.dataset.side), [...PLAYABLE_SIDES]);
  for (const [card, want] of cards.map((c, i) => [c, sideCards(progress)[i]])) {
    assert.equal(card.querySelector('.side-name').textContent, SIDES[want.id].name);
    assert.equal(card.querySelector('.side-refit').textContent, `Refit: ${want.refit}`);
    assert.equal(card.querySelector('.side-standing').textContent, want.standing);
    assert.deepEqual(card.querySelectorAll('.side-swatch').map((s) => s.style['--swatch']), want.swatches);
  }
});

test('a click anywhere on a card chooses its side, once; a click between the cards chooses none', () => {
  const { root, screens, chosen } = chooser();
  screens.showSides(startingProgress());
  const sides = root.querySelector('#sides');
  sides.querySelector('[data-side="hegemony"]').querySelector('.side-blurb').click();
  sides.querySelector('[data-side="compact"]').click();
  sides.click();
  assert.deepEqual(chosen, ['hegemony', 'compact']);
  screens.showSides(startingProgress());
  assert.equal(sides.querySelectorAll('button[data-side]').length, PLAYABLE_SIDES.length, 'shown again: its cards stacked up');
});

// The run summary's front map (the war design, §4): the line moving to where the run left it, a war's end and the next front.
test("the summary draws the front with the line moved by the run; a war's end and the next front as a second map; none without a line", () => {
  const { root, screens } = chooser();
  const base = { score: 0, best: 0, newBest: false, sector: 4, sectorsCleared: 3, kills: 0, credits: 0, fromScore: 0, fromSectors: 0, fromChips: 0, fromTwists: 0, fromRescues: 0, fromWar: 0, spent: 0, assisted: false, mastery: [], standing: null };
  const war = { name: 'Ostrel Narrows', side: 'compact', from: 10, to: 18, runs: 4, weight: 1, reasons: [], pilots: [], resolved: null };
  screens.showSummary({ ...base, war });
  const maps = () => root.querySelectorAll('.summary-map');
  assert.equal(maps().length, 1);
  assert.equal(maps()[0].querySelector('figcaption').textContent, 'FRONT · OSTREL NARROWS');
  assert.ok(maps()[0].querySelector('.front-line').classList.contains('moved'), 'the line slides from where it stood');
  screens.showSummary({ ...base, war: { ...war, to: 100, resolved: { won: true, runs: 4, path: [10, 100], next: 'Varga Shoals' } } });
  assert.deepEqual(maps().map((m) => m.querySelector('figcaption').textContent), ['FRONT · OSTREL NARROWS · WAR WON', 'NEXT FRONT · VARGA SHOALS']);
  screens.showSummary({ ...base, war: null });
  assert.equal(maps().length, 0);
});
