// The pause screen's Controls section, driven through the DOM stand-in (domkit.js): a button per action, the "press
// a key" state announced and cancelled, a swap, a refusal, reset, and Esc closing it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeElement, installDom } from './domkit.js';

installDom();
const { createControls } = await import('../src/ui/controls.js');
const { ACTIONS, currentBindings, defaultBindings, setBindings } = await import('../src/input/bindings.js');

function open() {
  setBindings(defaultBindings());
  const root = new FakeElement('section');
  const keys = new EventTarget();
  const saved = [];
  let closed = 0;
  const controls = createControls(root, { keys, onChange: (b) => saved.push(b), onClose: () => closed++ });
  root.__keys = keys;
  controls.open();
  const button = (id) => root.querySelectorAll('button').find((b) => b.dataset.action === id);
  const status = root.querySelector('.controls-status');
  /** A key pressed; true unless something stopped it reaching the game. */
  const press = (code, more = {}) => {
    let stopped = false;
    const e = Object.assign(new Event('keydown', { cancelable: true }), { code, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, repeat: false, ...more });
    e.stopImmediatePropagation = () => { stopped = true; };
    keys.dispatchEvent(e);
    return !stopped;
  };
  return { root, controls, button, status, press, saved, closed: () => closed };
}

test('every action is a real button naming its key, in the order of the table', () => {
  const { root, button } = open();
  const buttons = root.querySelectorAll('button').filter((b) => b.dataset.action);
  assert.deepEqual(buttons.map((b) => b.dataset.action), ACTIONS.map((a) => a.id));
  assert.equal(button('throttleUp').getAttribute('aria-label'), 'Throttle up: W');
  assert.equal(button('throttleUp').getAttribute('type'), 'button');
  assert.equal(root.querySelector('.controls-status').getAttribute('role'), 'status');
});

test('click, press a free key: bound, saved, announced, and the press never reaches the game', () => {
  const { button, status, press, saved } = open();
  button('boost').click();
  assert.equal(button('boost').getAttribute('aria-pressed'), 'true');
  assert.match(status.textContent, /press a key for boost/i);
  assert.match(status.textContent, /esc/i);
  assert.equal(press('KeyB'), false, 'the press went on to the game');
  assert.equal(currentBindings().boost, 'KeyB');
  assert.equal(saved.at(-1).boost, 'KeyB');
  assert.equal(button('boost').getAttribute('aria-pressed'), 'false');
  assert.equal(button('boost').getAttribute('aria-label'), 'Boost: B');
  assert.match(status.textContent, /boost: b/i);
  assert.equal(press('KeyG'), true, 'not listening: keys go to the game');
});

test('a taken key swaps the two, and says so', () => {
  const { button, status, press } = open();
  button('module1').click();
  press('KeyW');
  assert.equal(currentBindings().module1, 'KeyW');
  assert.equal(currentBindings().throttleUp, 'KeyQ');
  assert.equal(button('throttleUp').getAttribute('aria-label'), 'Throttle up: Q');
  assert.match(status.textContent, /throttle up.*q/i);
});

test('a refused key says why and keeps waiting; Esc cancels and changes nothing', () => {
  const { button, status, press, saved, closed } = open();
  button('throttleUp').click();
  press('KeyI');
  assert.match(status.textContent, /debug key/i);
  assert.equal(button('throttleUp').getAttribute('aria-pressed'), 'true', 'still waiting');
  press('ShiftLeft', { shiftKey: true });
  assert.match(status.textContent, /shift can only slow down/i);
  press('ControlLeft', { ctrlKey: true });
  assert.match(status.textContent, /modifier/i);
  assert.equal(press('Escape'), false, 'Esc while waiting went to the game (it would pause)');
  assert.equal(button('throttleUp').getAttribute('aria-pressed'), 'false');
  assert.match(status.textContent, /cancel/i);
  assert.deepEqual(currentBindings(), defaultBindings());
  assert.equal(saved.length, 0);
  assert.equal(closed(), 0, 'cancelling a rebind is not closing the section');
});

test('moving away from the waiting button, or clicking it again, cancels', () => {
  const { button, press } = open();
  button('rollLeft').click();
  button('rollLeft').dispatch('blur');
  assert.equal(button('rollLeft').getAttribute('aria-pressed'), 'false');
  press('KeyZ');
  assert.equal(currentBindings().rollLeft, 'KeyA');
  button('rollLeft').click();
  button('rollLeft').click();
  assert.equal(button('rollLeft').getAttribute('aria-pressed'), 'false');
  assert.equal(press('Tab'), true, 'Tab moves focus as ever');
});

test('Tab while waiting cancels and still moves focus', () => {
  const { button, press } = open();
  button('rollLeft').click();
  assert.equal(press('Tab'), true);
  assert.equal(button('rollLeft').getAttribute('aria-pressed'), 'false');
  assert.equal(currentBindings().rollLeft, 'KeyA');
});

test('reset puts the defaults back and saves them', () => {
  const { root, button, press, saved } = open();
  button('boost').click();
  press('KeyB');
  root.querySelector('.controls-reset').click();
  assert.deepEqual(currentBindings(), defaultBindings());
  assert.deepEqual(saved.at(-1), defaultBindings());
  assert.equal(button('boost').getAttribute('aria-label'), 'Boost: Space');
});

test('opening puts focus on the first action; closing gives it back to what opened the section', () => {
  setBindings(defaultBindings());
  const root = new FakeElement('section');
  const opener = new FakeElement('button');
  const controls = createControls(root, { keys: new EventTarget(), onChange: () => {}, onClose: () => {} });
  controls.open(opener);
  assert.equal(document.activeElement?.dataset.action, 'throttleUp');
  root.querySelector('.controls-done').click();
  assert.equal(document.activeElement, opener);
});

test("binding a key swallows its keyup, so Space bound to the focused button does not click it into waiting again", () => {
  const { root, button, press } = open();
  const keys = root.__keys;
  button('throttleUp').click();
  press('Space');
  assert.equal(currentBindings().throttleUp, 'Space');
  const up = (code) => {
    let stopped = false;
    const e = Object.assign(new Event('keyup', { cancelable: true }), { code });
    e.stopImmediatePropagation = () => { stopped = true; };
    keys.dispatchEvent(e);
    return { prevented: e.defaultPrevented, stopped };
  };
  assert.deepEqual(up('Space'), { prevented: true, stopped: true });
  assert.deepEqual(up('Space'), { prevented: false, stopped: false }, 'only the one keyup');
});

test('Esc with nothing waiting, or Done, closes the section', () => {
  const { root, press, closed, controls } = open();
  assert.equal(press('Escape'), false);
  assert.equal(closed(), 1);
  assert.equal(controls.isOpen, false);
  assert.equal(press('Escape'), true, 'closed: Esc is the game\'s again');
  controls.open();
  root.querySelector('.controls-done').click();
  assert.equal(closed(), 2);
});

test('the brake: Shift binds to it, a taken key is refused in its own words, and the note says so', () => {
  const { root, button, status, press, saved } = open();
  assert.equal(button('brake').getAttribute('aria-label'), 'Slow down (hold): Shift');
  assert.match(root.querySelector('.controls-note').textContent, /Shift can only slow down/);
  button('brake').click();
  press('KeyQ');
  assert.match(status.textContent, /Shift can only slow down: give Module 1 another key first/);
  press('KeyB');
  assert.equal(currentBindings().brake, 'KeyB');
  button('brake').click();
  press('ShiftRight', { shiftKey: true });
  assert.equal(currentBindings().brake, 'ShiftLeft');
  assert.equal(saved.at(-1).brake, 'ShiftLeft');
});
