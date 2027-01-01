// The side-choice face of the title screen and the run-over screen (src/ui/screens.js, runover.js), on the screen's own
// markup from the page template, built into the DOM stand-in (see domkit.js): a card per side, a click choosing it; the
// run-over screen's reveal, keys, Continue and Details.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FakeElement, installDom } from './domkit.js';
import { startingProgress } from '../src/sim/progress.js';
import { PLAYABLE_SIDES, SIDES } from '../src/sim/sides.js';
import { mergeSummary } from '../src/sim/run.js';
import { mergeVolume } from '../src/audio/volume.js';

installDom();
const { createScreens, sideCards } = await import('../src/ui/screens.js');
const { createSettingsButton } = await import('../src/ui/settingsbutton.js');
const { leavesSettings } = await import('../src/ui/settings.js');
const { pressAction } = await import('../src/input/bindings.js');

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
      if (tag !== 'input') at = e; // which has no end tag
    }
  }
  return root.children[0];
}

function chooser() {
  const chosen = [], continued = [], rates = [], capital = [], started = [];
  const root = screenMarkup();
  const noop = () => {};
  const screens = createScreens(root, { onStart: () => started.push('start'), onResume: () => started.push('resume'), onQuality: noop, onFrameRate: (r) => rates.push(r), onLoadout: noop, onEndRun: noop, onContinue: () => continued.push(true), onCapital: () => capital.push(true), onChooseSide: (id) => chosen.push(id) });
  return { root, screens, chosen, continued, rates, capital, started };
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

const RUN = mergeSummary({
  score: 84210, best: 84210, was: 57393, newBest: true, sector: 14, sectorsCleared: 13, kills: 212, credits: 6480, fromScore: 4210, spent: 1450,
  war: { name: 'Varga Shoals', side: 'compact', from: 22, to: 36, runs: 9, squadron: [{ id: 'a', name: 'Ana Voss', callsign: 'KITE', kills: 11, fate: 'flew' }] },
});

/** The run-over screen shown with a clock the test drives; `key` is a keydown, answering whether the browser would act on it. */
function over(t, how) {
  installDom(); // a fresh document: an earlier test's screen no longer hears the keys
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  const made = chooser();
  made.screens.showSummary(RUN, how);
  const q = (sel) => made.root.querySelector(sel);
  const summary = q('#summary');
  return {
    ...made, q, summary,
    after(ms) { now += ms; },
    still: () => summary.hasAttribute('data-still'),
    key: (code, more = {}) => document.dispatch('keydown', { code, repeat: false, ...more }),
    score: () => summary.querySelectorAll('.ro-score').at(-1).textContent,
  };
}

test('the run-over screen takes the whole window, Continue focused, its parts counting up in turn', (t) => {
  const s = over(t);
  assert.equal(s.summary.hidden, false);
  assert.equal(s.q('.screen-inner').hidden, true);
  assert.ok(s.root.classList.contains('over'));
  assert.equal(document.activeElement, s.q('#btn-continue'));
  assert.equal(s.still(), false);
  assert.equal(s.score(), '0', 'counting up from nothing');
  assert.equal(s.q('.ro-mid').querySelector('.sr-only').textContent, '84,210', 'read once, at its end');
  assert.match(s.q('.ro-gains').textContent, /The front moved forward 14/);
  assert.equal(s.q('.ro-mate').textContent, 'KITEAna Voss · 11 killsCame home');
  s.screens.showSides(startingProgress());
  assert.equal(s.q('.screen-inner').hidden, false, 'the other faces are laid out as before');
  assert.equal(s.root.classList.contains('over'), false);
});

test('keys in the first half second and repeats are ignored; the next key ends the reveal and presses nothing', (t) => {
  const s = over(t);
  s.after(400);
  assert.equal(s.key('Space'), false, 'held as you died');
  assert.equal(s.still(), false);
  s.after(200);
  assert.equal(s.key('Enter', { repeat: true }), false);
  assert.equal(s.still(), false, 'a repeat does nothing');
  assert.equal(s.key('Enter'), false, 'this one ends the reveal, and does not press Continue');
  assert.equal(s.still(), true);
  assert.equal(s.score(), '84,210');
  assert.equal(s.key('Enter', { repeat: true }), false, 'nor does its repeat');
  assert.equal(s.key('Enter'), true, 'the next one is Continue\'s');
});

test('the reveal over by itself, a key is Continue\'s at once; the browser\'s own shortcuts are never taken', (t) => {
  const s = over(t);
  assert.equal(s.key('KeyR', { metaKey: true }), true);
  s.after(10000);
  assert.equal(s.key('Enter'), true);
});

test('a click ends the reveal; a click on Continue continues at once', (t) => {
  const s = over(t);
  s.q('.ro-main').dispatch('pointerdown');
  assert.equal(s.still(), true);
  const again = over(t);
  again.q('#btn-continue').click();
  assert.equal(again.continued.length, 1);
});

test('what is broken of your capital is one line under the numbers that opens its tab; Continue stays Continue; none for a whole ship', (t) => {
  const s = over(t);
  assert.equal(s.q('.ro-capital'), null, 'a whole ship says nothing');
  s.screens.showSummary({ ...RUN, capital: { design: 'meridian', broken: ['bays', 'defences'] } }, { still: true });
  const line = s.q('.ro-capital');
  assert.equal(line.textContent, 'Meridian: bays and defences broken');
  const parts = s.q('.ro-body').children;
  assert.equal(parts.indexOf(line), parts.indexOf(s.q('.ro-hero')) + 1, 'it is not under the numbers');
  line.querySelector('button').click();
  assert.deepEqual([s.capital.length, s.continued.length], [1, 0]);
  s.q('#btn-continue').click();
  assert.deepEqual([s.capital.length, s.continued.length], [1, 1]);
});

test('the press that ends the reveal does not open the Capital tab from a line not yet there to see; the next one does', (t) => {
  const s = over(t);
  s.screens.showSummary({ ...RUN, capital: { design: 'meridian', broken: ['bays'] } });
  const line = s.q('.ro-capital').querySelector('button');
  const press = () => {
    line.dispatch('pointerdown');
    line.click();
  };
  press();
  assert.deepEqual([s.still(), s.capital.length], [true, 0]);
  press();
  assert.equal(s.capital.length, 1);
});

test('with reduced motion, or for a saved run shown on opening the page, it is simply there', (t) => {
  assert.equal(over(t, { still: true }).still(), true);
  t.mock.method(globalThis, 'matchMedia', () => ({ matches: true }));
  const s = over(t);
  assert.equal(s.still(), true);
  assert.equal(s.score(), '84,210');
});

test('Details opens over the screen, keeps the focus, and Esc or Close shuts it back to its button', (t) => {
  const s = over(t, { still: true });
  s.after(1000);
  const panel = s.q('.ro-details');
  assert.equal(panel.hidden, true);
  s.q('#btn-details').click();
  assert.equal(panel.hidden, false);
  assert.equal(document.activeElement, s.q('.ro-close'));
  assert.ok(s.q('.ro-main').hasAttribute('inert') && s.q('.ro-foot').hasAttribute('inert'));
  assert.match(panel.textContent, /Warp shop−1,450/);
  assert.equal(s.key('Tab'), false, 'Tab stays inside');
  assert.equal(document.activeElement, s.q('.ro-close'));
  s.key('Escape');
  assert.equal(panel.hidden, true);
  assert.equal(document.activeElement, s.q('#btn-details'));
  assert.equal(s.q('.ro-main').hasAttribute('inert'), false);
  s.q('#btn-details').click();
  s.q('.ro-close').click();
  assert.equal(panel.hidden, true);
});

test('keys are left alone once the screen is gone', (t) => {
  const s = over(t);
  s.screens.hide();
  assert.equal(s.key('Space'), true);
});

test('a held arrow still scrolls; a held Enter, Space or Tab does nothing', (t) => {
  const s = over(t, { still: true });
  s.after(1000);
  assert.equal(s.key('ArrowDown', { repeat: true }), true);
  for (const code of ['Enter', 'Space', 'Tab']) assert.equal(s.key(code, { repeat: true }), false, code);
});

test('the numbers count up frame by frame to their ends, then no frame is asked for', (t) => {
  const frames = [];
  t.mock.method(globalThis, 'requestAnimationFrame', (fn) => frames.push(fn));
  const s = over(t);
  const run = (ms) => { s.after(ms); frames.shift()(); };
  run(1400);
  const middle = Number(s.score().replaceAll(',', ''));
  assert.ok(middle > 0 && middle < 84210, s.score());
  run(5000);
  assert.equal(s.score(), '84,210');
  assert.equal(frames.length, 0);
});

test('a press on open space keeps the focus on Continue; on a button, or over the Details, it is left alone', (t) => {
  const s = over(t, { still: true });
  assert.equal(s.q('.ro-main').dispatch('mousedown'), false);
  assert.equal(s.q('#btn-details').dispatch('mousedown'), true);
  s.q('#btn-details').click();
  assert.equal(s.q('.ro-sheet').dispatch('mousedown'), true);
});

/** The screen with a window that takes the Controls tab's listeners, and what was asked of the game. */
function paged() {
  installDom();
  Object.assign(globalThis.window, { addEventListener() {}, removeEventListener() {} });
  const made = chooser();
  const q = (sel) => made.root.querySelector(sel);
  const tabs = made.root.querySelectorAll('[role="tab"]');
  const selected = () => tabs.filter((t) => t.getAttribute('aria-selected') === 'true').map((t) => t.dataset.tab);
  /** A key on what has the focus; true unless the page took it. */
  const key = (code) => document.activeElement.dispatch('keydown', { code });
  return { ...made, q, tabs, selected, key };
}

test('the settings page goes back to the screen it was opened from, never starting or resuming the game', () => {
  const { root, screens, q, started } = paged();
  assert.equal(screens.back(), false, 'not open');
  for (const [show, heading] of [[() => screens.showTitle(7), 'STARWAKE'], [() => screens.showPause(4248), 'PAUSED']]) {
    show();
    const sub = q('.screen-sub').textContent;
    q('#btn-settings').click();
    assert.equal(screens.inSettings, true);
    root.click(); // a press beside the panel
    assert.equal(screens.back(), true);
    assert.equal(screens.inSettings, false);
    assert.equal(q('#settings').hidden, true);
    assert.deepEqual([q('#screen-title').textContent, q('.screen-sub').textContent], [heading, sub]);
    assert.equal(document.activeElement, q('#btn-settings'));
    q('#btn-settings').click();
    q('.set-back').click();
    assert.equal(screens.inSettings, false, 'its Back button');
  }
  assert.deepEqual(started, []);
});

test('the settings tabs turn by Left and Right, round the ends; a slider keeps them, and Up and Down move on', () => {
  const { screens, q, tabs, selected, key } = paged();
  screens.showPause(1);
  q('#btn-settings').click();
  assert.equal(document.activeElement, tabs[0]);
  assert.equal(key('ArrowRight'), false);
  assert.deepEqual([selected(), document.activeElement], [['graphics'], tabs[1]]);
  key('ArrowLeft');
  key('ArrowLeft');
  assert.deepEqual([selected(), document.activeElement], [['controls'], tabs[2]]);
  key('ArrowRight');
  assert.deepEqual(selected(), ['sound']);
  key('ArrowDown');
  assert.equal(document.activeElement, q('[data-pick="sound"] button'), 'the other tabs are passed over');
  key('ArrowUp');
  assert.equal(document.activeElement, tabs[0]);
  q('#set-overall').focus();
  assert.equal(key('ArrowLeft'), true, "the slider's own");
  assert.equal(key('ArrowDown'), false);
  assert.notEqual(document.activeElement, q('#set-overall'));
});

test('on the page M is left to the game, and its Sound switch follows what the game then says', () => {
  const { screens, q, key } = paged();
  screens.showTitle(0);
  q('#btn-settings').click();
  assert.equal(key('KeyM'), true);
  const pressed = () => q('#settings').querySelectorAll('[data-pick="sound"] button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.value);
  const volume = mergeVolume(null, false);
  screens.setVolume({ ...volume, off: false });
  assert.deepEqual(pressed(), ['on']);
  screens.setVolume({ ...volume, off: true });
  assert.deepEqual(pressed(), ['off']);
});

test('the frame rate on the Graphics tab shows as it is set, and a press asks for the other', () => {
  const { root, screens, rates } = paged();
  screens.showPause();
  const button = (value) => root.querySelectorAll('[data-pick="frameRate"] button').find((b) => b.value === value);
  screens.setFrameRate('60');
  assert.deepEqual([button('60').getAttribute('aria-pressed'), button('display').getAttribute('aria-pressed')], ['true', 'false']);
  button('display').click();
  assert.deepEqual(rates, ['display']);
  screens.setFrameRate('display');
  assert.equal(button('display').getAttribute('aria-pressed'), 'true');
});

test('paused over your base, before the run has started, the way back is to the hangar', () => {
  const root = screenMarkup(), nothing = () => {}, screens = createScreens(root, { onStart: nothing, onResume: nothing, onQuality: nothing, onFrameRate: nothing, onLoadout: nothing, onEndRun: nothing, onContinue: nothing, onCapital: nothing, onChooseSide: nothing, onBindings: nothing });
  const says = (id) => root.querySelector(id).textContent;
  screens.showPause(null);
  assert.deepEqual([says('#btn-endrun'), root.querySelector('#btn-loadout').hidden], ['Back to the hangar', true]);
  assert.ok(/nothing is lost/.test(root.querySelector('.screen-sub').textContent) && !/seed/.test(root.querySelector('.screen-sub').textContent));
  screens.showPause(7);
  assert.deepEqual([says('#btn-endrun'), root.querySelector('#btn-loadout').hidden], ['End run', false], 'in a run it is as it was');
});

test('the pause screen says when ending the run would lose the battle, or your base\'s tower', () => {
  const { root, screens } = chooser();
  const sub = () => root.querySelector('.screen-sub').textContent;
  screens.showPause(4248, 'battle');
  assert.equal(sub(), 'Ending the run now loses this battle\nSector seed 4248');
  screens.showPause(4248, 'tower');
  assert.equal(sub(), 'Leave now and the tower falls\nSector seed 4248');
  screens.showPause(4248);
  assert.match(sub(), /Loadout changes apply/);
});

test('the corner button says when the sound is off, and names the key, on screen and to a screen reader', () => {
  const button = new FakeElement('button'), pressed = [];
  const corner = createSettingsButton(button, (b) => pressed.push(b));
  corner.set(true);
  assert.equal(button.textContent, 'Settings\u00b7 sound off (M)');
  assert.equal(button.attrs['aria-label'], 'Settings, sound off (M)');
  assert.ok(button.classList.contains('off'));
  corner.set(false);
  assert.equal(button.textContent, 'Settings');
  assert.equal(button.attrs['aria-label'], 'Settings');
  assert.ok(!button.classList.contains('off'));
  button.click();
  assert.equal(pressed.length, 1);
});

/** The piece of main.js that `pattern` captures, run against `world`: a name `world` has not got throws. */
function fromMain(pattern, world, params = '') {
  const body = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8').match(pattern)?.[1];
  assert.ok(body, `main.js has no ${pattern}`);
  return new Function('world', `with (world) { return function (${params}) {${body}\n}; }`)(world);
}
const CORNER_PRESS = /createSettingsButton\(.*=> \{(\n[^]*?)\n\}\);/;

test('Back to where the corner button was used leaves no focus on it, or on the page, for Space to press', () => {
  const button = new FakeElement('button'), root = screenMarkup();
  const screens = createScreens(root, {});
  createSettingsButton(button, fromMain(CORNER_PRESS, { screens, loop: { paused: false, setPaused() {} }, mode: 'aboard', heldIn: null }, 'button'));
  screens.hide();
  button.focus(); // as a mouse press leaves it
  button.click();
  assert.equal(screens.inSettings, true);
  assert.equal(screens.back(), true);
  assert.equal(document.activeElement, null);
});

test('main.js holds the loop while the corner button\'s page is open, and lets go only what it stopped, on the same screen', () => {
  for (const [paused, modeAfter, want] of [[false, 'aboard', false], [true, 'aboard', true], [false, 'hangar', true]]) {
    const loop = { paused, setPaused(p) { this.paused = p; } };
    const page = [], audio = { setPage: (on) => page.push(on) };
    const world = { screens: { openSettings() {} }, audio, loop, mode: 'aboard', heldIn: null };
    fromMain(CORNER_PRESS, world)();
    assert.equal(loop.paused, true);
    world.mode = modeAfter;
    fromMain(/\n  onSettingsClose\(\) \{(\n[^]*?)\n  \},/, world)();
    assert.equal(loop.paused, want, `${paused} ${modeAfter}`);
    fromMain(/\n  onSettingsOpen\(\) \{( [^\n]*?) \},\n/, world)();
    assert.deepEqual(page, [false, true], 'the sound is not told of the page');
  }
});

test('with the page open, main.js hears only the keys that leave it and the sound\'s', () => {
  const heard = [];
  const world = {
    HTMLInputElement: class {}, input: { isDown: () => false }, debugCommand: () => null, pressAction, leavesSettings,
    screens: { inSettings: true, back: () => heard.push('back') }, toggleSound: () => heard.push('sound'), mode: 'aboard',
  };
  // Anything past the page's own branch would reach for a name the world has not got, and throw.
  const keydown = fromMain(/window\.addEventListener\('keydown', \(e\) => \{(\n  if \(e\.repeat\)[^]*?)\n\}\);/, world, 'e');
  for (const code of ['Space', 'Enter', 'KeyW', 'KeyV', 'Digit1', 'KeyM', 'Escape']) keydown({ code });
  assert.deepEqual(heard, ['sound', 'back']);
});

test('the settings page opens over a covered screen or the run-over screen, and Back gives it back as it was', () => {
  const closed = [];
  const root = screenMarkup(), opener = new FakeElement('button');
  const screens = createScreens(root, { onSettingsClose: () => closed.push('closed') });
  const settings = root.querySelector('#settings'), summary = root.querySelector('#summary');
  screens.hide(); // the hangar is over it
  screens.openSettings(opener);
  assert.deepEqual([root.hidden, settings.hidden, screens.inSettings], [false, false, true]);
  root.querySelector('.set-back').click();
  assert.deepEqual([root.hidden, settings.hidden, screens.inSettings, closed.length], [true, true, false, 1]);
  assert.equal(document.activeElement, opener);

  screens.showSummary(mergeSummary({}), { still: true });
  root.scrollTop = 40;
  screens.openSettings(opener);
  assert.equal(summary.hidden, true);
  root.scrollTop = 0;
  assert.equal(screens.back(), true);
  assert.deepEqual([root.hidden, summary.hidden, settings.hidden, root.scrollTop], [false, false, true, 40]);
  assert.equal(root.querySelector('#screen-title').textContent, 'RUN OVER');
  assert.equal(screens.back(), false);
});

test('while the page is open nothing under it takes the keys; what was inert before stays so after', (t) => {
  const root = screenMarkup(), dock = new FakeElement('div'), shut = new FakeElement('div');
  shut.setAttribute('inert', '');
  for (const e of [dock, root, shut]) document.body.appendChild(e);
  t.after(() => { for (const e of [dock, root, shut]) e.remove(); });
  const screens = createScreens(root, {});
  const under = [dock, shut, ...root.children.filter((c) => c.id !== 'settings')];
  const inert = () => under.map((e) => e.hasAttribute('inert'));
  const before = inert();
  const ways = [
    () => screens.back(),
    () => root.querySelector('.set-back').click(),
    () => screens.hide(),
    () => screens.showPause(4248),
  ];
  for (const leave of ways) {
    screens.hide();
    screens.openSettings(dock);
    assert.deepEqual(inert(), under.map(() => true), 'open');
    assert.equal(root.querySelector('#settings').closest('[inert]'), null, 'the page itself');
    leave();
    assert.deepEqual(inert(), before, String(leave));
  }
});

test('inside the settings page only Escape leaves, or a pause key the page has no use of its own for', () => {
  assert.ok(leavesSettings('Escape', 'pause'));
  assert.ok(leavesSettings('KeyP', 'pause'));
  for (const code of ['Enter', 'NumpadEnter', 'Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
    assert.ok(!leavesSettings(code, 'pause'), code);
  }
  assert.ok(!leavesSettings('KeyM', 'sound'));
});
