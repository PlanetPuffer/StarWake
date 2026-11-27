// The side-choice face of the title screen (src/ui/screens.js), on the screen's own markup from the page template,
// built into the DOM stand-in (see domkit.js): a card per side, and a click on a card chooses its side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FakeElement, installDom } from './domkit.js';
import { startingProgress } from '../src/sim/progress.js';
import { SIDES, SIDE_IDS } from '../src/sim/sides.js';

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
  assert.deepEqual(cards.map((c) => c.dataset.side), [...SIDE_IDS]);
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
  assert.equal(sides.querySelectorAll('button[data-side]').length, SIDE_IDS.length, 'shown again: its cards stacked up');
});
