// The bay panel aboard your capital (src/ui/bay.js), driven through the DOM stand-in (see domkit.js): built once and
// updated in place as the fight goes on, Repair and Rearm with their prices, Launch, and closing it launches too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FakeElement, installDom } from './domkit.js';

installDom();
const { createBay } = await import('../src/ui/bay.js');

const model = (over = {}) => ({
  wallet: 900,
  repair: { label: 'Repair · 120 cr', disabled: false },
  rearm: { label: 'Rearm · 60 cr', price: 60, disabled: false },
  strip: { enemies: 5, allies: 2 },
  ...over,
});

function openBay() {
  const calls = [];
  const root = new FakeElement('aside');
  root.hidden = true;
  const bay = createBay(root, { onRepair: () => calls.push('repair'), onRearm: () => calls.push('rearm'), onLaunch: () => calls.push('launch') });
  bay.open(model());
  const act = (a) => root.querySelector(`[data-act="${a}"]`);
  return { root, bay, calls, act };
}

test('it opens on the bay\'s jobs: Repair and Rearm with their prices, the fight\'s strip, the credits and Launch', () => {
  const { root, bay, act } = openBay();
  assert.equal(root.hidden, false);
  assert.equal(bay.isOpen, true);
  assert.equal(act('repair').textContent, 'Repair · 120 cr');
  assert.equal(act('rearm').textContent, 'Rearm · 60 cr');
  assert.match(root.querySelector('.bay-strip').textContent, /5 enemies left · 2 allies out/);
  assert.match(root.querySelector('.bay-wallet').textContent, /900/);
  assert.equal(act('launch').textContent, 'Launch');
  assert.equal(document.activeElement, act('launch'), 'Launch takes the focus');
});

test('its buttons ask main.js to repair, rearm and launch; closing it launches; a disabled Repair or Rearm asks nothing', () => {
  const { bay, calls, act } = openBay();
  act('repair').click();
  act('rearm').click();
  act('close').click();
  act('launch').click();
  assert.deepEqual(calls, ['repair', 'rearm', 'launch', 'launch']);
  bay.update(model({ repair: { label: 'Repair · hull full', disabled: true }, rearm: { label: 'Rearm · fully armed', price: 60, disabled: true } }));
  act('repair').click();
  act('rearm').click();
  assert.equal(calls.length, 4);
  assert.equal(act('rearm').disabled, true);
});

test('the strip, read out as it changes, is written only when it changes, so a screen reader hears each change once', () => {
  const { root, bay } = openBay();
  const strip = root.querySelector('.bay-strip');
  let writes = 0;
  const own = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(strip), 'textContent');
  Object.defineProperty(strip, 'textContent', { get: () => own.get.call(strip), set: (v) => { writes++; own.set.call(strip, v); } });
  bay.update(model());
  bay.update(model());
  assert.equal(writes, 0, 'the same strip: not written');
  bay.update(model({ strip: { enemies: 4, allies: 2 } }));
  assert.equal(writes, 1);
  assert.match(strip.textContent, /4 enemies left/);
});

test('an update changes text and state in place, so the focus stays where it was', () => {
  const { root, bay, act } = openBay();
  const repair = act('repair');
  repair.focus();
  bay.update(model({ strip: { enemies: 1, allies: 0 }, wallet: 40, repair: { label: 'Repair · 40 cr · 8 of 30 hull', disabled: false } }));
  assert.equal(act('repair'), repair, 'the same button');
  assert.equal(document.activeElement, repair);
  assert.equal(repair.textContent, 'Repair · 40 cr · 8 of 30 hull');
  assert.match(root.querySelector('.bay-strip').textContent, /1 enemy left · no allies out/);
  bay.close();
  assert.equal(root.hidden, true);
  assert.equal(bay.isOpen, false);
});

test('aboard, the centre messages still show (a boss inbound, the gate open) while the aim overlay stays hidden', () => {
  const css = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8');
  const rule = css.split('\n').find((l) => l.includes('.hud-svg') && l.includes('visibility: hidden'));
  const hides = (cls) => rule.split('{')[0].split(',').map((s) => s.trim()).filter((s) => s.endsWith(cls));
  assert.ok(hides('.hud-svg').length > 0, 'the aim overlay hidden out of flight');
  assert.deepEqual(hides('.message'), ['body:not([data-mode="playing"]):not([data-mode="aboard"]) .message']);
});
