// The bay panel aboard your capital (src/ui/bay.js), driven through the DOM stand-in (see domkit.js): built once and
// updated in place as the fight goes on, Repair and Rearm with their prices, Launch, and closing it launches too.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FakeElement, installDom } from './domkit.js';

installDom();
const { createBay } = await import('../src/ui/bay.js');

const job = (price, over = {}) => ({ price, note: '', disabled: false, ...over });
const model = (over = {}) => ({
  wallet: 900,
  repair: job('120'),
  rearm: job('60'),
  strip: { enemies: 5, allies: 2, battle: null },
  timeLeft: 30,
  ships: [],
  home: null,
  ...over,
});
const row = (key, over = {}) => ({ key, id: 10 + key, callsign: `LARK${key}`, tier: 'regular', hull: 0.5, state: 'fighting', act: 'call', ...over });
const home = (over = {}) => ({ rows: [row(0), row(1, { tier: '', hull: 0.3, state: 'coming home', act: 'stay' })], hurt: 1, fleet: null, hurried: false, crews: { price: '120', done: false, disabled: false }, ...over });

function openBay(first = model()) {
  const calls = [];
  const root = new FakeElement('aside');
  root.hidden = true;
  const bay = createBay(root, {
    onRepair: () => calls.push('repair'), onRearm: () => calls.push('rearm'), onLaunch: () => calls.push('launch'),
    onLoadout: () => calls.push('loadout'), onSwap: (id) => calls.push(`swap:${id}`), onCall: (id) => calls.push(`call:${id}`),
    onStay: (id) => calls.push(`stay:${id}`), onCallHurt: () => calls.push('all'), onHurry: () => calls.push('hurry'),
    onSend: (id, way, who) => calls.push(`send:${id}:${way}${who ? `:${who}` : ''}`), onMend: (id) => calls.push(`mend:${id}`), onFetch: (id) => calls.push(`fetch:${id}`),
    onRefused: () => calls.push('refused'),
  });
  bay.open(first);
  const act = (a) => root.querySelector(`[data-act="${a}"]`);
  const text = (cls) => root.querySelector(cls).textContent;
  return { root, bay, calls, act, text };
}
/** Whether button `b` is marked as not to be had now. */
const off = (b) => b.getAttribute('aria-disabled') === 'true';

const key = (code, over = {}) => ({ code, ctrlKey: false, metaKey: false, altKey: false, ...over });

test('it opens on your ship: Repair and Rearm under their keys, the fight\'s line, the credits and Launch', () => {
  const { root, bay, act, text } = openBay();
  assert.equal(root.hidden, false);
  assert.equal(bay.isOpen, true);
  assert.equal(act('repair').textContent, '1Repair120');
  assert.equal(act('rearm').textContent, '2Rearm60');
  assert.equal(text('.bay-strip'), '5 enemies left · 2 allies out');
  assert.equal(text('.bay-wallet'), '900 credits');
  assert.equal(act('launch').textContent, 'Launch');
  assert.equal(document.activeElement, act('launch'), 'Launch takes the focus');
  assert.equal(root.querySelector('.bay-home').hidden, true, 'no capital to call to');
  assert.equal(act('ships').hidden, true, 'no other ship');
});

test('its buttons ask main.js to repair, rearm and launch; closing it launches; one not to be had is refused', () => {
  const { bay, calls, act } = openBay();
  act('repair').click();
  act('rearm').click();
  act('close').click();
  act('launch').click();
  assert.deepEqual(calls, ['repair', 'rearm', 'launch', 'launch']);
  bay.update(model({ repair: job('Hull full', { disabled: true }), rearm: job('Fully armed', { disabled: true }) }));
  act('repair').click();
  act('rearm').click();
  assert.deepEqual(calls.slice(4), ['refused', 'refused']);
  assert.deepEqual([off(act('rearm')), act('rearm').disabled], [true, false], 'marked, and still pressed');
  assert.equal(act('rearm').textContent, '2RearmFully armed');
});

test('Change ship opens a card per other ship you own; each asks to change to it, unless it is not to be had', () => {
  const ships = [{ id: 'gunship', name: 'Mattock', price: '300', disabled: false }, { id: 'nightjar', name: 'Nightjar', price: '300, short', disabled: true }];
  const { root, bay, calls, act } = openBay(model({ ships }));
  const list = root.querySelector('.bay-ships');
  assert.equal(list.hidden, true, 'closed as the panel opens');
  assert.equal(act('ships').textContent, 'Change ship');
  act('loadout').click();
  act('ships').click();
  assert.equal(list.hidden, false);
  const cards = root.querySelectorAll('[data-act="swap"]');
  assert.deepEqual(cards.map((c) => [c.textContent, off(c)]), [['Mattock300', false], ['Nightjar300, short', true]]);
  cards[0].click();
  cards[1].click();
  assert.deepEqual(calls, ['loadout', 'swap:gunship', 'refused']);
  cards[0].focus();
  bay.update(model({ ships: [{ ...ships[0], price: 'Changed', disabled: true }, ships[1]] }));
  assert.equal(root.querySelectorAll('[data-act="swap"]')[0], cards[0], 'the same cards, updated in place');
  assert.equal(document.activeElement, act('launch'), 'a card not to be had holds no focus');
  bay.open(model({ ships }));
  assert.equal(list.hidden, true, 'closed again on the next landing');
});

test('call home: a row a wingman with its tier, hull and state, each asking to be called or to stay out', () => {
  const { root, bay, calls, act, text } = openBay(model({ home: home() }));
  const rows = root.querySelectorAll('.bay-row');
  assert.deepEqual(rows.map((r) => r.textContent), ['LARK0RegularfightingCall', 'LARK1coming homeStay out']);
  assert.equal(rows[1].querySelector('.bay-bar').children[0].style.width, '30%');
  assert.ok(rows[1].querySelector('.bay-bar').children[0].classList.contains('low'));
  rows[0].querySelector('button').click();
  rows[1].querySelector('button').click();
  act('all').click();
  act('hurry').click();
  assert.deepEqual(calls, ['call:10', 'stay:11', 'all', 'hurry']);
  assert.equal(act('all').textContent, '3All hurt');
  assert.equal(act('hurry').textContent, 'Hurry 120');
  assert.equal(text('.bay-crew-line'), 'Repairs aboard take 9 s');
  assert.equal(root.querySelector('.bay-fleet').hidden, true);
  const button = rows[0].querySelector('button');
  bay.update(model({ home: home({ rows: [row(0, { id: 40, state: 'aboard', seconds: 6, act: null }), row(1, { state: 'down', hull: 0, act: null })], hurt: 0, hurried: true, crews: { price: '120', done: true, disabled: true }, fleet: { out: 6, repair: 1, aboard: 23 } }) }));
  assert.equal(root.querySelectorAll('.bay-row')[0].querySelector('button'), button, 'the same rows, in place');
  assert.equal(root.querySelectorAll('.bay-state')[0].textContent, 'aboard 6 s');
  assert.equal(off(button), true);
  assert.ok(button.classList.contains('none'), 'no button to press');
  assert.equal(off(act('all')), true);
  assert.equal(text('.bay-fleet'), 'Fleet: 6 out, 1 in repair, 23 aboard');
  assert.equal(text('.bay-crew-line'), 'Fast crews: repairs take 4 s, not 9');
  assert.equal(act('hurry').hidden, true);
  bay.update(model({ home: home({ crews: { price: '120, short', done: false, disabled: true } }) }));
  assert.equal(act('hurry').textContent, '120, short');
  assert.equal(off(act('hurry')), true);
});

test('keys 1 to 3 press repair, rearm and all hurt while the panel is up, one not to be had refused, never a browser\'s chord', () => {
  const { bay, calls } = openBay(model({ home: home(), rearm: job('Fully armed', { disabled: true }) }));
  for (const code of ['Digit1', 'Digit2', 'Numpad3']) assert.equal(bay.key(key(code)), true);
  assert.deepEqual(calls, ['repair', 'refused', 'all']);
  assert.equal(bay.key(key('Digit1', { metaKey: true })), false);
  assert.equal(bay.key(key('Digit0')), true, 'the panel’s own, with nothing to repair');
  assert.equal(bay.key(key('KeyW')), false);
  bay.update(model({ home: null }));
  bay.key(key('Digit3'));
  bay.close();
  assert.equal(bay.key(key('Digit1')), false, 'closed: the flight\'s again');
  assert.deepEqual(calls, ['repair', 'refused', 'all']);
});

test('Enter and Space launch wherever a click left the focus, unless a button holds it', () => {
  const { bay, calls, act } = openBay();
  for (const code of ['Enter', 'NumpadEnter', 'Space']) {
    document.activeElement = document.body;
    assert.equal(bay.key(key(code)), true);
  }
  assert.equal(bay.key(key('Space', { repeat: true })), false, 'held since the landing');
  act('repair').focus();
  assert.equal(bay.key(key('Enter')), false, 'the button\'s own');
  assert.deepEqual(calls, ['launch', 'launch', 'launch']);
});

test('a click hands the focus back to Launch, so Enter goes at any moment; a key press keeps it where it was', () => {
  const { bay, act } = openBay(model({ home: home() }));
  act('repair').focus();
  act('repair').dispatch('click', { detail: 1 });
  assert.equal(document.activeElement, act('launch'));
  act('repair').focus();
  act('repair').click();
  assert.equal(document.activeElement, act('repair'), 'pressed from the keyboard');
  bay.update(model({ repair: job('Hull full', { disabled: true }) }));
  assert.equal(document.activeElement, act('launch'), 'on from a button that went dead');
  act('repair').focus();
  bay.update(model({ repair: job('Hull full', { disabled: true }) }));
  assert.equal(document.activeElement, act('repair'), 'Tab goes through one that is dead already');
});

test('the fight\'s line, read out as it changes, is written only when it changes; a fleet battle\'s is both capitals\' bars', () => {
  const { root, bay } = openBay();
  const strip = root.querySelector('.bay-strip');
  let kids = strip.children.length;
  let writes = 0;
  const own = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(strip), 'textContent');
  Object.defineProperty(strip, 'textContent', { get: () => own.get.call(strip), set: (v) => { writes++; own.set.call(strip, v); } });
  bay.update(model());
  bay.update(model());
  assert.equal(writes, 0, 'the same line: not written');
  assert.equal(strip.children.length, kids);
  bay.update(model({ strip: { enemies: 1, allies: 0, battle: null } }));
  assert.equal(strip.textContent, '1 enemy left · no allies out');
  const battle = { ours: { side: 'compact', hull: 0.744 }, theirs: { side: 'hegemony', hull: 0.001 } };
  bay.update(model({ strip: { enemies: 7, allies: 9, battle } }));
  assert.equal(strip.textContent, 'Ours74%Theirs1%');
  const bar = strip.children[0];
  bay.update(model({ strip: { enemies: 3, allies: 1, battle } }));
  assert.equal(strip.children[0], bar, 'the bars unchanged: not made again');
});

test('aboard, the card, the log and the kit notes still show (a boss inbound, the gate open) while the aim overlay stays hidden', () => {
  const css = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8');
  const rule = css.split('\n').find((l) => l.includes('.hud-svg') && l.includes('visibility: hidden'));
  const hides = (cls) => rule.split('{')[0].split(',').map((s) => s.trim()).filter((s) => s.endsWith(cls));
  assert.ok(hides('.hud-svg').length > 0, 'the aim overlay hidden out of flight');
  for (const cls of ['.flight-card', '.kit-notes']) assert.deepEqual(hides(cls), [`body:not([data-mode="playing"]):not([data-mode="aboard"]) ${cls}`]);
  assert.deepEqual(hides('.log'), ['body:not([data-mode="playing"]):not([data-mode="aboard"]):not([data-mode="takeoff"]) .log'], 'the comms alone show over your base too');
});

test('the panel shows the bay clock, in whole seconds rounded up, kept current by update', () => {
  const { root, bay } = openBay();
  const clock = root.querySelector('.bay-clock');
  assert.equal(clock.textContent, '0:30');
  bay.update(model({ timeLeft: 12.2 }));
  assert.equal(clock.textContent, '0:13');
  bay.update(model({ timeLeft: 0.01 }));
  assert.equal(clock.textContent, '0:01');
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

const order = (id, name, price, disabled = false) => ({ id, name, price, disabled });
const sending = (cover, over = {}) => ({
  ways: true, cover, orders: [order('fighters', 'Fighters', '390'), order('elite', 'Elite', 'At Corporal', true), order('bombers', 'Bombers', '700')],
  pilots: [{ who: null, name: 'Named pilot', tier: '', price: 'At Sergeant', disabled: true }], ...over,
});

test('Send out: a button per order under its key, sent the way chosen; 9 and a click choose it; Cover only in a capital fight', () => {
  const { root, bay, calls, act } = openBay(model({ send: sending(true) }));
  assert.equal(act('fighters').textContent, '4Fighters390');
  assert.equal(act('elite').textContent, '5EliteAt Corporal');
  const ways = root.querySelectorAll('[data-act="way"]');
  const chosen = () => ways.find((b) => b.getAttribute('aria-pressed') === 'true').textContent;
  assert.equal(chosen(), 'With me');
  bay.key(key('Digit4'));
  bay.key(key('Digit5'));
  bay.key(key('Digit9'));
  assert.equal(chosen(), 'Attack');
  bay.key(key('Digit7'));
  ways[2].click();
  act('fighters').click();
  assert.deepEqual(calls, ['send:fighters:with', 'refused', 'send:bombers:attack', 'send:fighters:cover']);
  bay.update(model({ send: sending(false) }));
  assert.equal(ways[2].hidden, true);
  assert.equal(chosen(), 'With me', 'no capital to cover');
  bay.key(key('Digit9'));
  bay.key(key('Digit9'));
  assert.equal(chosen(), 'With me', 'the key steps round the two');
  bay.update(model({ send: null }));
  assert.equal(root.querySelector('.bay-send').hidden, true);
  bay.key(key('Digit4'));
  assert.equal(calls.length, 4, 'nothing to send from');
});

test('a named pilot: one on the card under key 6, the arrow or 8 the next, their risk said, sent by name the way chosen', () => {
  const pilot = (who, tier, price, disabled = false) => ({ who, name: who.toUpperCase(), tier, price, disabled });
  const pilots = [pilot('lark', 'rookie', '780'), pilot('kite', 'veteran', '1,560, short', true), pilot('wren', 'regular', '1,090')];
  const { root, bay, calls, act } = openBay(model({ send: sending(true, { pilots }) }));
  assert.match(act('pilot').textContent, /^6LARKRookie780Shot down, they may die or miss 1 to 3 runs$/);
  bay.key(key('Digit6'));
  act('next').click();
  assert.match(act('pilot').textContent, /^6KITEVeteran1,560, short/);
  bay.key(key('Digit6'));
  bay.key(key('Digit8'));
  bay.key(key('Digit9'));
  bay.update(model({ send: sending(true, { pilots }) }));
  assert.match(act('pilot').textContent, /^6WREN/, 'the same one, the panel redrawn');
  act('pilot').click();
  assert.deepEqual(calls, ['send:pilot:with:lark', 'refused', 'send:pilot:attack:wren']);
  bay.key(key('Digit8'));
  assert.match(act('pilot').textContent, /^6LARK/, 'round again');
  bay.update(model({ send: sending(true) }));
  assert.equal(act('pilot').textContent, '6Named pilotAt Sergeant');
  assert.equal(off(act('pilot')), true);
  assert.equal(act('next').hidden, true);
  bay.key(key('Digit8'));
  assert.equal(act('pilot').textContent, '6Named pilotAt Sergeant');
  assert.equal(root.querySelector('.bay-hire').querySelector('.bay-note').hidden, true);
});

test("the maw's Send out: Regrow alone under key 7, with no way to fly and nobody to hire", () => {
  const maw = { ways: false, cover: false, orders: [order('regrow', 'Regrow Thresh', '470')], pilots: [] };
  const { root, bay, calls, act } = openBay(model({ maw: true, send: maw }));
  assert.equal(act('regrow').textContent, '7Regrow Thresh470');
  assert.deepEqual(['fighters', 'elite', 'bombers', 'pilot', 'next'].map((a) => act(a).hidden), [true, true, true, true, true]);
  assert.equal(root.querySelector('.bay-ways').hidden, true);
  assert.equal(root.querySelector('.bay-hire').hidden, true);
  assert.ok(root.querySelector('.bay-orders').classList.contains('one'), 'the lone order takes the row');
  for (const n of [4, 5, 6, 8, 9]) bay.key(key(`Digit${n}`));
  assert.deepEqual(calls, [], 'the keys of what a maw does not sell do nothing');
  bay.key(key('Digit7'));
  bay.key(key('Numpad7'));
  assert.deepEqual(calls, ['send:regrow:with', 'send:regrow:with']);
  bay.update(model({ maw: true, send: { ...maw, orders: [order('regrow', 'Regrow', 'None fallen', true)] } }));
  assert.equal(act('regrow').textContent, '7RegrowNone fallen');
  bay.key(key('Digit7'));
  assert.deepEqual(calls.slice(2), ['refused']);
  bay.update(model({ send: sending(false) }));
  bay.key(key('Digit7'));
  assert.equal(act('regrow').hidden, true, 'a navy bay sells none');
  assert.ok(!root.querySelector('.bay-orders').classList.contains('one'));
  assert.equal(calls.at(-1), 'send:bombers:with');
});

test('a downed pilot\'s pod: their row has the shuttle and its price; short of it, the price says so', () => {
  const { root, bay, calls } = openBay(model({ home: home({ rows: [row(0, { state: 'pod adrift', hull: 0, act: 'fetch', price: '420', disabled: false })] }) }));
  const button = () => root.querySelector('.bay-row').querySelector('button');
  assert.equal(root.querySelector('.bay-row').textContent, 'LARK0Regularpod adriftFetch 420');
  button().click();
  assert.deepEqual(calls, ['fetch:10']);
  bay.update(model({ home: home({ rows: [row(0, { state: 'pod adrift', hull: 0, act: 'fetch', price: '420, short', disabled: true })] }) }));
  assert.equal(button().textContent, '420, short');
  assert.equal(off(button()), true);
  bay.update(model({ home: home({ rows: [row(0, { state: 'fetching', hull: 0, act: null })] }) }));
  assert.ok(button().classList.contains('none'));
});

const repair = (id, over = {}) => ({ id, name: `Repair ${id}`, tier: '30 s', price: '1,090', note: 'If the enemy stops it, half comes back', disabled: false, ...over });

test('repairs to your capital: one card under key 0, the job put forward on it; the arrow or - the next, round again; hidden with nothing broken', () => {
  const mend = { best: 'b', jobs: [repair('a'), repair('b'), repair('c')] };
  const { root, bay, calls, act } = openBay(model({ mend }));
  assert.equal(root.querySelector('.bay-mend').hidden, false);
  assert.equal(act('mend').textContent, '0Repair b30 s1,090If the enemy stops it, half comes back');
  bay.key(key('Minus'));
  assert.match(act('mend').textContent, /Repair c/);
  bay.update(model({ mend: { ...mend, best: 'a' } }));
  assert.match(act('mend').textContent, /Repair c/, 'yours holds while the one put forward changes');
  act('other').click();
  assert.match(act('mend').textContent, /Repair a/);
  assert.equal(bay.key(key('Digit0')), true);
  assert.deepEqual(calls, ['mend:a']);
  bay.update(model({ mend: { best: null, jobs: [repair(null, { name: 'Repairing a', tier: '', price: '18 s', disabled: true })] } }));
  assert.equal(act('other').hidden, true);
  bay.key(key('Digit0'));
  assert.deepEqual(calls, ['mend:a', 'refused'], 'one at a time');
  bay.update(model({ mend }));
  assert.match(act('mend').textContent, /Repair b/, 'bought, the next put forward is on it');
  bay.update(model({ mend: null }));
  assert.equal(root.querySelector('.bay-mend').hidden, true);
  bay.key(key('Digit0'));
  bay.key(key('Minus'));
  assert.deepEqual(calls, ['mend:a', 'refused']);
});
