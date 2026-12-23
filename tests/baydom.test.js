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
  timeLeft: 30,
  ships: [],
  ...over,
});

function openBay() {
  const calls = [];
  const root = new FakeElement('aside');
  root.hidden = true;
  const bay = createBay(root, {
    onRepair: () => calls.push('repair'), onRearm: () => calls.push('rearm'), onLaunch: () => calls.push('launch'),
    onLoadout: () => calls.push('loadout'), onSwap: (id) => calls.push(`swap:${id}`),
  });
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

test('Loadout opens the refit; a card per other ship you own asks to change to it, unless it is disabled', () => {
  const { root, bay, calls, act } = openBay();
  act('loadout').click();
  assert.deepEqual(calls, ['loadout']);
  assert.equal(root.querySelectorAll('[data-act="swap"]').length, 0, 'no other ship: no card');
  const ships = [{ id: 'gunship', label: 'Change to the Gunship · 300 cr', disabled: false }, { id: 'nightjar', label: 'Change to the Nightjar · 300 cr · not enough credits', disabled: true }];
  bay.update(model({ ships }));
  const cards = root.querySelectorAll('[data-act="swap"]');
  assert.deepEqual(cards.map((c) => [c.textContent, c.disabled]), ships.map((s) => [s.label, s.disabled]));
  cards[0].click();
  cards[1].click();
  assert.deepEqual(calls, ['loadout', 'swap:gunship']);
  cards[0].focus();
  bay.update(model({ ships: [{ ...ships[0], label: 'Change to the Gunship · changed on this landing', disabled: true }, ships[1]] }));
  assert.equal(root.querySelectorAll('[data-act="swap"]')[0], cards[0], 'the same cards, updated in place');
});

test('after a change of ship the focus goes to Launch, not lost with the card it was on', () => {
  const { root, bay, act } = openBay();
  bay.update(model({ ships: [{ id: 'gunship', label: 'Change to the Gunship · 300 cr', disabled: false }] }));
  root.querySelector('[data-act="swap"]').focus();
  bay.update(model({ ships: [{ id: 'wayfarer', label: 'Change to the Wayfarer · changed on this landing', disabled: true }] }));
  assert.equal(document.activeElement, act('launch'), 'the cards made again');
  root.querySelector('[data-act="swap"]').focus();
  bay.update(model({ ships: [{ id: 'wayfarer', label: 'Change to the Wayfarer · changed on this landing', disabled: true }] }));
  assert.equal(document.activeElement, act('launch'), 'a disabled card holds no focus');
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
  bay.update(model({ strip: { enemies: 7, allies: 9, battle: { ours: { side: 'compact', hull: 0.744 }, theirs: { side: 'hegemony', hull: 0.001 } } } }));
  assert.equal(root.querySelector('.bay-strip').textContent, '7 enemies left · 9 allies out · Compact capital 74% · Hegemony capital 1%', 'a fleet battle: both hull bars, yours first');
  bay.close();
  assert.equal(root.hidden, true);
  assert.equal(bay.isOpen, false);
});

test('aboard, the card, the log and the kit notes still show (a boss inbound, the gate open) while the aim overlay stays hidden', () => {
  const css = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8');
  const rule = css.split('\n').find((l) => l.includes('.hud-svg') && l.includes('visibility: hidden'));
  const hides = (cls) => rule.split('{')[0].split(',').map((s) => s.trim()).filter((s) => s.endsWith(cls));
  assert.ok(hides('.hud-svg').length > 0, 'the aim overlay hidden out of flight');
  for (const cls of ['.flight-card', '.log', '.kit-notes']) assert.deepEqual(hides(cls), [`body:not([data-mode="playing"]):not([data-mode="aboard"]) ${cls}`]);
});

test('the panel shows the bay clock, in whole seconds rounded up, kept current by update', () => {
  const { root, bay } = openBay();
  const clock = root.querySelector('.bay-clock');
  assert.match(clock.textContent, /30 s/);
  bay.update(model({ timeLeft: 12.2 }));
  assert.match(clock.textContent, /13 s/);
  bay.update(model({ timeLeft: 0.01 }));
  assert.match(clock.textContent, /1 s/);
});

test('the dock aboard shows the same clock, set from outside and not lost to a redraw', async () => {
  const { createDock } = await import('../src/ui/dock.js');
  const { startingProgress } = await import('../src/sim/progress.js');
  const { TUNING_DEFAULTS } = await import('../src/sim/tuning.js');
  const noop = () => {};
  const root = new FakeElement('aside');
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
  const progress = { ...startingProgress(1), side: 'compact' };
  dock.open({ progress, loadouts: {}, midRun: true, aboard: true, tab: 'loadout', carrying: [], run: { defeated: {}, elites: {}, sideDefeats: {}, battlesWon: {} } });
  const clock = () => root.querySelector('.bay-clock');
  assert.equal(clock().hidden, true, 'nothing until it is told');
  dock.setClock(17.5);
  assert.equal(clock().hidden, false);
  assert.match(clock().textContent, /18 s/);
  dock.refresh(progress, {});
  assert.match(clock().textContent, /18 s/, 'a redraw keeps it');
  dock.setClock(null);
  assert.equal(clock().hidden, true);
});
