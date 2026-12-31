// The build map of your base: what it says (ui/basemodel.js) and what the mouse and the keys do on it (ui/basemap.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { installDom, FakeElement } from './domkit.js';
import { listedShips, mergeProgress } from '../src/sim/progress.js';
import { baseAct, breakAt, newBase } from '../src/sim/base.js';
import { GUNS } from '../src/sim/baseguns.js';
import { DEFENCES, SHIP_PRICES } from '../src/sim/base.js';
import { brink } from '../src/gen/baseplan.js';
import { HALF } from '../src/render/base/shade.js';
import { THINGS, VIEW, baseMapModel, hitsOf, mendButton, nearest } from '../src/ui/basemodel.js';
import { createBaseVisit } from '../src/ui/basevisit.js';
import { createBaseMap } from '../src/ui/basemap.js';

installDom();

/** Every row of `panel`: what may be had there. */
const rowsOf = (panel) => panel.parts.flatMap((part) => part.rows ?? []);

/** The map on screen with `credits`, and what it did: an act changes the save and the map is drawn again, as the dock does. */
function opened(credits = 5000, { base = null, locked = false } = {}) {
  let progress = { ...mergeProgress(null, 7), credits };
  if (base) progress = { ...progress, base };
  const acts = [], heard = { refused: 0, left: 0 }, host = new FakeElement('div');
  const map = createBaseMap({
    onAct(act) {
      const r = baseAct(progress, act);
      assert.ok(r.ok, `${JSON.stringify(act)} was offered: ${JSON.stringify(r.why)}`);
      acts.push(act);
      progress = r.progress;
      map.note();
      map.show(host, progress, locked);
    },
    onRefused: () => heard.refused++,
    onLeave: () => heard.left++,
  });
  map.show(host, progress, locked);
  const q = (selector) => map.el.querySelector(selector);
  const at = (key) => q(`.bm-at[data-at="${key}"]`);
  const clickOn = (e) => { assert.ok(e, 'it is there'); e.dispatch('click', { detail: 1 }); };
  const key = (e, props = {}) => (document.activeElement ?? map.el).dispatch('keydown', { key: e, code: e.length === 1 ? `Key${e.toUpperCase()}` : e, ...props });
  const press = () => document.activeElement.dispatch('click', { detail: 0 }); // Enter on a button
  const text = () => { const walk = (n) => [n.textContent ?? '', ...n.children.map(walk)].join(' '); return walk(q('.bm-panel')).replace(/\s+/g, ' ').trim(); };
  return { map, acts, heard, q, at, clickOn, key, press, text, get progress() { return progress; } };
}

test('a click on a spot lists what may stand there with its price; a click on a name only tells of it', () => {
  const s = opened(1000);
  s.clickOn(s.at('o1'));
  assert.deepEqual(rowsOf(baseMapModel(s.progress, { pick: 'o1' }).panel).filter((r) => ['flak', 'popup', 'mortar', 'repairrig', 'rocketcarrier'].includes(r.id)).map((r) => [r.name, r.btn.price, r.btn.why]), [['Flak gun', '300', ''], ['Pop-up gun', '500', ''], ['Siege mortar', '600', ''], ['Repair rig', '', 'Needs Workshop I'], ['Rocket carrier', '900', '']]);
  s.clickOn(s.q('.bm-pick[data-row="popup"]'));
  assert.match(s.text(), /Hides between shots/);
  assert.equal(s.acts.length, 0, 'choosing a row spends nothing');
  s.clickOn(s.q('.bm-row.on').querySelector('.bm-do'));
  assert.deepEqual(s.acts, [{ do: 'buy', at: 'o1', id: 'popup' }]);
  assert.equal(s.progress.credits, 500);
  assert.match(s.text(), /Pop-up gun.*Level I.*Improve/);
});

test('each defence that shoots says whether it hits ground, air or both, as the guns have it: in the list and on its panel', () => {
  for (const id of Object.keys(DEFENCES)) {
    const gun = GUNS[id], words = hitsOf(id)?.words ?? null;
    if (id === 'pointdef') assert.equal(words, 'STOPS SHELLS AND MISSILES');
    else assert.equal(words, gun ? `HITS ${gun.ground && gun.air ? 'GROUND AND AIR' : gun.ground ? 'GROUND' : 'AIR'}` : null, id);
    assert.equal(hitsOf(id)?.marks.length ?? 0, gun ? Number(gun.ground) + Number(gun.air) : 0, id);
  }
  assert.deepEqual(['smokegun', 'repairrig', 'generator', 'homes'].map(hitsOf), [null, null, null, null]);
  const s = opened(99999);
  s.clickOn(s.at('o1'));
  assert.match(s.text(), /Field gun\s*HITS GROUND/);
  s.clickOn(s.q('.bm-pick[data-row="popup"]'));
  s.clickOn(s.q('.bm-row.on').querySelector('.bm-do'));
  assert.match(s.text(), /Pop-up gun\s*HITS GROUND AND AIR/);
});

test('every defence and all the buildings are offered; what needs a building says which', () => {
  const p = { ...mergeProgress(null, 7), credits: 99999 };
  const offered = new Set(['i1', 'w1', 'o1', 's2', 'l1'].flatMap((pick) => rowsOf(baseMapModel({ ...p, base: { ...p.base, walls: { 1: { level: 1 } } } }, { pick }).panel).map((r) => r.id)));
  assert.deepEqual([...offered].sort(), ['battery', 'beacon', 'beamtower', 'builders', 'fieldgun', 'flak', 'flakbattery', 'generator', 'gunnery', 'hangar', 'homes', 'medical', 'mortar', 'pointdef', 'popup', 'power', 'radar', 'repairrig', 'rocketcarrier', 'smokegun', 'workshop']);
  const why = (base, id) => rowsOf(baseMapModel({ ...p, base }, { pick: 'i1' }).panel).find((r) => r.id === id).btn.why;
  assert.deepEqual([why(p.base, 'generator'), why(p.base, 'repairrig')], ['Needs Power station I', 'Needs Workshop I']);
  const built = { ...p.base, lots: { l1: { id: 'power', level: 1 }, l2: { id: 'workshop', level: 1, broken: true } } };
  assert.deepEqual([why(built, 'generator'), why(built, 'repairrig')], ['', 'Workshop broken']);
});

test('what a building gives is said before it is paid for, level by level; the tower is armoured from its own place on the map', () => {
  const s = opened(60000), panel = (pick) => baseMapModel(s.progress, { pick }).panel;
  const line = (id) => rowsOf(panel('l1')).find((r) => r.id === id).line;
  assert.deepEqual([line('power'), line('workshop'), line('radar')].map((l) => l.split('Level I: ')[1]), ['2 beam towers, 1 shield dome.', '1 repair rig, fixing 10% cheaper.', 'how many are coming.']);
  s.clickOn(s.at('tower'));
  assert.match(s.text(), /Tower.*No armour.*the run is over.*Armour.*4,000.*Level II: 4,000 hull\./);
  s.clickOn(s.q('.bm-do.main'));
  assert.deepEqual(s.progress.base.tower, { level: 2 });
  assert.match(s.text(), /Tower armour.*Level II.*Improve.*12,000.*Level III: 5,000 hull\./);
  assert.match(s.at('tower').getAttribute('aria-label'), /^Tower, level 2/);
  const later = opened(0, { base: { ...s.progress.base, quiet: 3, fell: 'compact' } });
  assert.match(later.text(), /The Compact will not be back for 3 sectors\./);
});

test('a short wallet and a full base say why, and nothing is spent', () => {
  const s = opened(100);
  s.clickOn(s.at('o1'));
  s.clickOn(s.q('.bm-pick[data-row="fieldgun"]'));
  assert.match(s.text(), /Short 300/);
  s.clickOn(s.q('.bm-row.on').querySelector('.bm-do'));
  assert.deepEqual([s.acts.length, s.heard.refused], [0, 1]);
  const full = opened(99999);
  for (const spot of ['o1', 'o2']) { full.clickOn(full.at(spot)); full.clickOn(full.q('.bm-pick[data-row="popup"]')); full.clickOn(full.q('.bm-row.on').querySelector('.bm-do')); }
  full.clickOn(full.at('o3'));
  assert.match(full.text(), /Needs Homes I/);
});

test('a wall is built from its line or its handle, and its gun spot shows once it is', () => {
  const s = opened();
  assert.equal(s.at('w2'), null);
  s.clickOn(s.q('.bm-hit[data-at="wall2"]'));
  assert.match(s.text(), /Wall 2.*Not built.*Build 300/);
  s.clickOn(s.q('.bm-panel').querySelector('.bm-do'));
  assert.ok(s.at('w2'));
  assert.equal(s.at('w2').getAttribute('aria-label'), 'Empty spot, On the wall');
  assert.match(s.at('wall2').getAttribute('aria-label'), /Wall 2, level 1/);
});

test('arrows go to the nearest place that way, Enter opens it, up and down the list, Enter buys', () => {
  const s = opened();
  s.at('s1').focus();
  const places = baseMapModel(s.progress).places;
  const to = nearest(places, 's1', 'ArrowRight');
  s.key('ArrowRight');
  assert.equal(document.activeElement.getAttribute('data-at'), to);
  assert.equal(nearest(places, 's1', 'ArrowRight') !== 's1', true);
  assert.equal(document.activeElement.tabIndex, 0);
  assert.equal(s.map.el.querySelectorAll('.bm-at').filter((b) => b.tabIndex === 0).length, 1, 'one tab stop for the map');
  s.press();
  assert.equal(document.activeElement.getAttribute('data-row'), 'flak');
  s.key('ArrowDown');
  assert.equal(document.activeElement.getAttribute('data-row'), 'fieldgun');
  assert.match(s.text(), /cheap answer to tanks/);
  s.key('ArrowUp');
  s.key('ArrowDown');
  s.press();
  assert.deepEqual(s.acts, [{ do: 'buy', at: to, id: 'fieldgun' }]);
});

test('every place can be reached by arrows from every other', () => {
  const places = [...baseMapModel(mergeProgress(null, 7)).places, ...baseMapModel(mergeProgress(null, 7)).walls];
  const reached = new Set(['s1']), queue = ['s1'];
  while (queue.length) {
    const from = queue.pop();
    for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
      const to = nearest(places, from, k);
      if (to && !reached.has(to)) { reached.add(to); queue.push(to); }
    }
  }
  assert.deepEqual(places.map((p) => p.at).filter((at) => !reached.has(at)), []);
});

test('M, the arrows and Enter move a thing to a lit spot; Esc keeps it, goes back, then leaves', () => {
  const s = opened();
  s.at('s1').focus();
  s.key('m');
  assert.match(s.text(), /Move the Flak gun/);
  assert.ok(s.at('s2').classList.contains('lit') && !s.at('l1').classList.contains('lit'));
  s.key('Escape');
  assert.equal(s.acts.length, 0);
  assert.equal(s.heard.left, 0);
  s.key('m');
  s.key('ArrowLeft');
  const to = document.activeElement.getAttribute('data-at');
  if (!s.at(to).classList.contains('lit')) s.at('s2').focus();
  const dest = document.activeElement.getAttribute('data-at');
  s.press();
  assert.deepEqual(s.acts, [{ do: 'move', at: 's1', to: dest }]);
  assert.equal(s.progress.credits, 5000);
  s.key('Escape'); // lets go of it
  s.key('Escape');
  assert.equal(s.heard.left, 1);
});

test('dragging a thing to a free spot moves it; let go anywhere else it stays', () => {
  const s = opened();
  const drag = (from, to) => {
    s.at(from).dispatch('pointerdown', { button: 0, clientX: 0, clientY: 0 });
    s.at(from).dispatch('pointermove', { buttons: 1, clientX: 30, clientY: 0 });
    (to ? s.at(to) : s.q('.bm-panel')).dispatch('pointerup', {});
  };
  drag('s1', 'tower');
  assert.equal(s.acts.length, 0);
  drag('s1', 'l1');
  assert.equal(s.acts.length, 0, 'a flak gun may not stand on a lot');
  drag('s1', 's2');
  assert.deepEqual(s.acts, [{ do: 'move', at: 's1', to: 's2' }]);
});

test('a broken thing is fixed with F or its button and salvaged only when asked twice; Fix all along the top', () => {
  const p = mergeProgress(null, 7);
  const base = breakAt(breakAt(p.base, 's1'), 's3');
  const s = opened(1000, { base });
  assert.match(s.text(), /2 things are broken/);
  assert.match(s.q('.bm-top').querySelector('.bm-do').children.map((c) => c.textContent).join(' '), /Fix all 150/);
  s.at('s1').focus();
  s.key('f');
  assert.deepEqual(s.acts, [{ do: 'fix', at: 's1' }]);
  s.clickOn(s.at('s3'));
  s.key('s');
  assert.equal(s.acts.length, 1, 'asked first');
  assert.match(s.text(), /Salvage for 0\?/);
  s.key('Escape');
  assert.doesNotMatch(s.text(), /Salvage for/);
  s.clickOn(s.q('.bm-panel').querySelectorAll('.bm-do')[1]);
  s.clickOn(s.q('.bm-panel').querySelectorAll('.bm-do')[1]);
  assert.deepEqual(s.acts.at(-1), { do: 'salvage', at: 's3' });
  assert.equal(s.progress.base.spots.s3, undefined);
});

test('a fix that must wait says what for, once', () => {
  const base = { ...mergeProgress(null, 7).base, walls: { 2: { level: 1, broken: true } } };
  base.spots = { ...base.spots, w2: { id: 'fieldgun', level: 1, broken: true } };
  const s = opened(5000, { base });
  assert.match(s.text(), /Field gun\s*broken\s*HITS GROUND\s*Fix Wall 2 first/);
  assert.doesNotMatch(s.text(), /Fix\s+Fix Wall/);
});

test('mid-run the map only shows', () => {
  const s = opened(5000, { locked: true });
  s.clickOn(s.at('o1'));
  assert.equal(s.map.el.querySelectorAll('.bm-do').length, 0);
  s.at('s1').focus();
  s.key('m');
  assert.equal(s.acts.length, 0);
});

test('a held key or a double-click presses once', () => {
  const s = opened();
  s.clickOn(s.q('.bm-hit[data-at="wall2"]'));
  s.clickOn(s.q('.bm-panel').querySelector('.bm-do'));
  s.q('.bm-panel').querySelector('.bm-do').dispatch('click', { detail: 2 });
  assert.equal(s.acts.length, 1, 'the second click lands on Improve, and does nothing');
  s.q('.bm-panel').querySelector('.bm-do').focus();
  assert.equal(document.activeElement.dispatch('keydown', { key: 'Enter', code: 'Enter', repeat: true }), false, 'no click follows a repeat');
});

test('every wall has a handle of its own, reached by the arrows with all of them built', () => {
  const p = mergeProgress(null, 7);
  const walls = Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [n, { level: 1 }]));
  const model = baseMapModel({ ...p, base: { ...p.base, walls } });
  const places = [...model.places, ...model.walls];
  for (const w of model.walls) assert.ok(places.every((o) => o === w || Math.hypot((o.x - w.x) * VIEW[2], (o.y - w.y) * VIEW[3]) > 30), w.at);
  const reached = new Set(['s1']), queue = ['s1'];
  while (queue.length) {
    const from = queue.pop();
    for (const k of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']) {
      const to = nearest(places, from, k);
      if (to && !reached.has(to)) { reached.add(to); queue.push(to); }
    }
  }
  assert.deepEqual(places.map((o) => o.at).filter((at) => !reached.has(at)), []);
});

test('F while moving does nothing, and a key after a drag is not swallowed', () => {
  const p = mergeProgress(null, 7);
  const s = opened(1000, { base: breakAt(p.base, 's1') });
  s.at('s1').focus();
  s.key('m');
  s.key('f');
  s.key('s');
  assert.equal(s.acts.length, 0);
  s.key('Escape');
  s.at('s1').dispatch('pointerdown', { button: 0, clientX: 0, clientY: 0 });
  s.at('s1').dispatch('pointermove', { buttons: 1, clientX: 30, clientY: 0 });
  s.at('s2').dispatch('pointerup', {});
  s.at('o1').focus();
  s.press();
  assert.match(s.text(), /Empty spot/);
});

test('no spot is drawn over a lot, nor over another spot', () => {
  const css = readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8'), shareOf = (rule) => Number(css.match(new RegExp(`^${rule} \\{[^}]*?width: ([\\d.]+)cqw`, 'm'))[1]) / 100;
  const r = (shareOf('\\.bm-at') * VIEW[2]) / 2, half = (shareOf('\\.bm-at\\.lot') * VIEW[2]) / 2, HAIR = 1; // of the land's units, less than a pixel on any screen
  const start = mergeProgress(null, 7), walls = Object.fromEntries(Array.from({ length: 8 }, (_, i) => [i + 1, { level: 1 }])); // the wall's own spots show once it is built
  const { places } = baseMapModel({ ...start, base: { ...start.base, walls } }, { pick: null, move: null, ask: null }), at = (p) => [p.x * VIEW[2], p.y * VIEW[3]];
  const spots = places.filter((p) => p.kind === 'spot'), lots = places.filter((p) => p.kind === 'lot');
  assert.deepEqual([spots.length, lots.length], [26, 10]); // (nine lots, and the Garage)
  spots.forEach((s, i) => {
    const [x, y] = at(s);
    for (const l of lots) {
      const [u, v] = at(l), gap = Math.hypot(Math.max(0, Math.abs(x - u) - half), Math.max(0, Math.abs(y - v) - half)) - r;
      assert.ok(gap > -HAIR, `${s.at} and ${l.at}: ${gap.toFixed(1)}`);
    }
    for (const o of spots.slice(i + 1)) { const [u, v] = at(o); assert.ok(Math.hypot(x - u, y - v) > 2 * r, `${s.at} and ${o.at}`); }
  });
});

// ---------- on a visit ----------

test('before you defend it the map says who comes, numbers the landing grounds that are known, and Go flies there; Esc goes back', () => {
  const root = new FakeElement('section');
  let left = 0, went = 0;
  root.hidden = true;
  const screen = createBaseVisit(root, { onAct: () => {}, onRefused: () => {}, onLeave: () => left++, onGo: () => went++ });
  const progress = { ...mergeProgress(null, 7), credits: 1234 }, quote = { missing: 0, points: 0, price: 0, toFull: 0 }, q = (s) => root.querySelector(s);
  const words = () => { const walk = (n) => [n.textContent ?? '', ...n.children.map(walk)].join(' '); return walk(root).replace(/\s+/g, ' '); };
  screen.show(progress, quote, { by: 'compact', drops: 6, from: ['north', 'east', 'west'] });
  assert.match(words(), /1 2 3 .*The Compact is coming\. 6 dropships\..*Esc goes back to the choices\. ?Go/);
  assert.doesNotMatch(words(), /Take off/);
  q('.bm-do.leave').dispatch('click', { detail: 1 });
  assert.deepEqual([left, went], [0, 1]);
  document.activeElement.dispatch('keydown', { key: 'Escape', code: 'Escape' });
  assert.deepEqual([left, went], [1, 1]);
  screen.hide();
  screen.show(progress, quote, { by: 'compact' });
  assert.match(words(), /The Compact is coming\. /);
  assert.doesNotMatch(words(), /dropships/);
});

test('before an attack fought above and below you choose where you begin, by mouse or by keyboard, on the ground if you choose nothing', () => {
  const root = new FakeElement('section'), went = [], progress = { ...mergeProgress(null, 7), credits: 1234 }, quote = { missing: 0, points: 0, price: 0, toFull: 0 };
  root.hidden = true;
  const screen = createBaseVisit(root, { onAct: () => {}, onRefused: () => {}, onLeave: () => {}, onGo: (first) => went.push(first) }), open = () => { screen.hide(); screen.show(progress, quote, { by: 'compact', size: 'assault', minutes: 6, both: true }); };
  const button = (label) => root.querySelector('.bm-panel').querySelectorAll('button').find((b) => b.children.some((c) => c.textContent === label)), on = () => ['On the ground', 'Above'].map((l) => button(l).getAttribute('aria-pressed'));
  const go = (e) => button('Go').dispatch('click', e), key = (k) => document.activeElement.dispatch('keydown', { key: k, code: k });
  open();
  assert.deepEqual(on(), ['true', 'false']);
  go({ detail: 1 });
  button('Above').dispatch('click', { detail: 1 }); // by mouse
  assert.deepEqual(on(), ['false', 'true']);
  go({ detail: 1 });
  open();
  assert.deepEqual(on(), ['true', 'false'], 'opened again, as at first');
  button('On the ground').focus(); // by keys: along to the other, Enter, along to Go, Enter
  key('ArrowRight');
  assert.equal(document.activeElement, button('Above'));
  document.activeElement.dispatch('click', { detail: 0 });
  assert.equal(document.activeElement, button('Above'), 'the keys stay on it');
  assert.deepEqual(on(), ['false', 'true']);
  key('ArrowDown');
  assert.equal(document.activeElement, button('Go'));
  document.activeElement.dispatch('click', { detail: 0 });
  assert.deepEqual(went, ['ground', 'space', 'space']);
  screen.show(progress, quote, { by: 'compact', both: true }); // drawn again, as something is bought
  assert.deepEqual(on(), ['false', 'true']);
  screen.hide();
  screen.show(progress, quote, { by: 'compact', size: 'assault', minutes: 5 });
  assert.equal(button('Above'), undefined, 'an attack in one place asks nothing');
});

test('on a visit the map is the whole screen: the credits along the top, the hull\'s mending, Take off, and Esc takes off once there is nothing to go back from', () => {
  const root = new FakeElement('section'), acts = [];
  let refused = 0, left = 0;
  root.hidden = true;
  const screen = createBaseVisit(root, { onAct: (a) => acts.push(a), onRefused: () => refused++, onLeave: () => left++ });
  const progress = { ...mergeProgress(null, 7), credits: 1234 }, quote = { missing: 38, points: 38, price: 271, toFull: 271 };
  const q = (s) => root.querySelector(s), click = (s) => q(s).dispatch('click', { detail: 1 });
  screen.show(progress, quote);
  assert.equal(root.hidden, false);
  assert.equal(q('.bm-credits').textContent, '1,234');
  assert.equal(q('.bm-name').textContent, 'Cairn');
  click('.bm-do.mend');
  assert.deepEqual(acts, [{ do: 'mend' }]);
  screen.show(progress, { missing: 0, points: 0, price: 0, toFull: 0 });
  assert.equal(q('.bm-do.mend'), null, 'nothing to mend, no button');
  screen.show(progress, { missing: 38, points: 0, price: 0, toFull: 271 });
  click('.bm-do.mend');
  assert.deepEqual([acts.length, refused], [1, 1], 'short of one point it is refused aloud');
  click('.bm-at[data-at="i1"]');
  document.activeElement.dispatch('keydown', { key: 'Escape', code: 'Escape' });
  assert.equal(left, 0);
  document.activeElement.dispatch('keydown', { key: 'Escape', code: 'Escape' });
  assert.equal(left, 1);
  click('.bm-do.leave');
  assert.deepEqual([left, acts.length], [2, 1]);
  screen.hide();
  assert.equal(root.hidden, true);
});

test('the mending button says what one press gives', () => {
  assert.equal(mendButton({ missing: 0, points: 0, price: 0, toFull: 0 }), null);
  assert.deepEqual([mendButton({ missing: 38.4, points: 38.4, price: 1271, toFull: 1271 })].map((b) => [b.label, b.price, b.ok]), [['Mend hull', '1,271', true]]);
  assert.deepEqual([mendButton({ missing: 38.4, points: 12, price: 90, toFull: 271 })].map((b) => [b.label, b.price, b.ok]), [['Mend 12 of 39', '90', true]]);
  assert.deepEqual([mendButton({ missing: 38.4, points: 0, price: 0, toFull: 271 })].map((b) => [b.label, b.price, b.ok, b.short]), [['Mend hull', '271', false, true]]);
});

/** Sixteen things of a base with Homes II: a yard at level I, a wall and a gun broken. */
const yarded = () => ({
  ...newBase(), lots: { l1: { id: 'homes', level: 2 }, l2: { id: 'builders', level: 1 } }, walls: { 3: { level: 1, broken: true } },
  spots: { ...newBase().spots, o1: { id: 'mortar', level: 2, broken: true } },
});

test('the map says what the yard mends next and when; N, or its button, marks another, and N again unmarks it', () => {
  const s = opened(0, { base: yarded() });
  const says = () => s.q('.bm-yard')?.textContent, next = () => baseMapModel(s.progress).places.concat(baseMapModel(s.progress).walls).filter((p) => p.next).map((p) => p.at);
  assert.equal(says(), 'Wall 3 in 3 sectors');
  assert.deepEqual(next(), ['wall3'], 'a crane stands by it');
  s.clickOn(s.at('o1'));
  s.key('n');
  assert.deepEqual(s.acts, [{ do: 'mark', at: 'o1' }], 'with nothing in the wallet');
  assert.equal(says(), 'Siege mortar in 3 sectors');
  assert.match(s.at('o1').getAttribute('aria-label'), /mended next/);
  s.key('n');
  assert.equal(says(), 'Wall 3 in 3 sectors');
  s.clickOn([...s.q('.bm-panel').querySelectorAll('button')].find((b) => b.getAttribute('data-do') === JSON.stringify({ do: 'mark', at: 'o1' })));
  assert.deepEqual(next(), ['o1']);
});

test('a broken yard says so, and with nothing broken or no yard the map says nothing of one', () => {
  const base = yarded(), top = (b) => baseMapModel({ ...mergeProgress(null, 7), base: b }).top.yard;
  assert.equal(top(breakAt(base, 'l2')), 'broken');
  assert.equal(top({ ...base, lots: { l1: base.lots.l1 } }), '');
  assert.equal(top({ ...newBase(), lots: base.lots }), '');
  assert.equal(top({ ...base, yard: { cleared: 2, next: null } }), 'Wall 3 in 1 sector');
  const s = opened(0, { base: { ...base, lots: { l1: base.lots.l1 } } });
  s.clickOn(s.at('o1'));
  s.key('n');
  assert.deepEqual([s.acts, s.heard.refused], [[], 1], 'N with no yard does nothing');
});

test('with Homes broken the count says that what is owned stays and no more can be bought', () => {
  const top = (b) => baseMapModel({ ...mergeProgress(null, 7), base: b }).top.defences;
  const nine = { ...newBase(), lots: { l1: { id: 'homes', level: 1 } }, spots: Object.fromEntries(['i1', 'i2', 'i3', 'i4', 'i5', 'i6', 'i7', 's1', 's3'].map((k) => [k, { id: 'flak', level: 1 }])) };
  assert.equal(top(nine), '9 of 10');
  assert.equal(top(breakAt(nine, 'l1')), '9 · no more till Homes are fixed');
  assert.equal(top({ ...nine, lots: {} }), '9 · no more without Homes');
  assert.equal(top(breakAt({ ...newBase(), lots: nine.lots }, 'l1')), '2 of 4');
});

test('the yard, the school and the Beacon say what each level gives', () => {
  const gives = (id, level) => baseMapModel({ ...mergeProgress(null, 7), base: { ...newBase(), lots: { l1: { id, level } } } }, { pick: 'l1' }).panel.then;
  assert.deepEqual([1, 2].map((n) => gives('builders', n)), ['Level II: mends one thing every 2 sectors.', 'Level III: mends one thing every sector.']);
  assert.deepEqual([1, 2].map((n) => gives('gunnery', n)), ['Level II: 16% faster.', 'Level III: 25% faster.']);
  assert.deepEqual([1, 2].map((n) => gives('beacon', n)), ['Level II: 2 ships.', 'Level III: 3 ships.']);
});

test('the map shows all of the plateau, and the ground\'s picture covers it', () => {
  for (let d = 0; d < 360; d++) {
    const a = (d * Math.PI) / 180, r = brink(a), x = Math.cos(a) * r, z = Math.sin(a) * r;
    assert.ok(x > VIEW[0] && x < VIEW[0] + VIEW[2] && z > VIEW[1] && z < VIEW[1] + VIEW[3], `off the map at ${d}`);
    assert.ok(r + 10 < HALF, `past the picture at ${d}`);
  }
});

test('the defending ships have one place: those you have, each with its level, and those on sale, each saying what it hits', () => {
  const s = opened(20000, { base: { ...newBase(), lots: { l1: { id: 'hangar', level: 1 } } } });
  assert.match(s.at('ship').getAttribute('aria-label'), /^Defending ships, 0 of 4 on duty$/);
  s.clickOn(s.at('ship'));
  const rows = () => rowsOf(baseMapModel(s.progress, { pick: 'ship' }).panel);
  assert.deepEqual(rows().map((r) => r.id).sort(), listedShips(s.progress).filter((id) => id in SHIP_PRICES).sort(), 'as the dock lists them: none of the other side\'s');
  assert.ok(rows().every((r) => r.hits.words === 'HITS AIR'));
  assert.match(rows().find((r) => r.id === 'gunship').line, /^Brawler\. 50% more hull than a Wayfarer\.$/);
  assert.match(s.text(), /^Defending ships.*8 at a time.*For sale\s*Wayfarer\s*HITS AIR\s*1,500/);
  for (const id of ['wayfarer', 'interceptor', 'gunship', 'nightjar']) { s.clickOn(s.q(`.bm-pick[data-row="${id}"]`)); s.clickOn(s.q('.bm-row.on').querySelector('.bm-do')); }
  assert.deepEqual(s.progress.base.ships.map((x) => x.ship), ['wayfarer', 'interceptor', 'gunship', 'nightjar']);
  assert.equal(s.progress.credits, 20000 - 1500 - 1500 - 2000 - 2500);
  assert.match(s.text(), /They take off in this order\. Drag to change it\.\s*1\s*Wayfarer\s*2\s*Interceptor\s*3\s*Gunship\s*4\s*Nightjar\s*For sale/);
});

test('the picked ship opens where it is: improved, fixed and salvaged there, and its name shuts it', () => {
  const base = { ...newBase(), lots: { l1: { id: 'hangar', level: 1 } }, ships: [{ ship: 'wayfarer', level: 1 }, { ship: 'gunship', level: 2, broken: true }] };
  const s = opened(20000, { base });
  assert.match(s.at('ship').getAttribute('aria-label'), /1 of 4 on duty, 1 broken/);
  assert.match(s.text(), /1 thing is broken.*Gunship/);
  s.clickOn(s.at('ship'));
  assert.match(s.text(), /1\s*Wayfarer\s*Broken\s*Gunship\s*Fix\s*1,250/);
  const row = (at) => s.q(`.bm-pick[data-go="${at}"]`);
  s.clickOn(row('ship0'));
  assert.equal(row('ship0').getAttribute('aria-expanded'), 'true');
  assert.equal(document.activeElement, row('ship0'), 'the focus stays on the row');
  s.clickOn(s.q('.bm-moves').querySelector('.bm-do.main'));
  assert.deepEqual(s.progress.base.ships[0], { ship: 'wayfarer', level: 2 });
  s.clickOn(row('ship0'));
  assert.equal(s.q('.bm-moves'), null, 'shut again');
  s.clickOn(row('ship1'));
  const salvage = () => s.q('.bm-moves').querySelectorAll('button').find((b) => /salvage/.test(b.getAttribute('data-do')));
  s.clickOn(salvage());
  s.clickOn(salvage());
  assert.deepEqual(s.progress.base.ships, [{ ship: 'wayfarer', level: 2 }]);
  assert.match(s.text(), /^Defending ships/);
});

test('a key on a row leaves the keys on what it did, never on another button that spends', () => {
  const s = opened(5000, { base: { ...newBase(), store: store(['fieldgun']) } });
  const row = () => s.q('.bm-pick[data-go="store0"]');
  row().focus();
  s.key('s');
  s.press();
  assert.deepEqual(s.acts.splice(0), [{ do: 'salvage', at: 'store0' }], 'S, then Enter, sells');
  const broken = opened(5000, { base: { ...newBase(), store: store(['fieldgun', 1, { broken: true }]) } });
  broken.q('.bm-pick[data-go="store0"]').focus();
  broken.key('f');
  assert.ok(document.activeElement.classList.contains('lit'), 'fixed, it is in hand: the keys on a place for it');
  const four = opened(0, { base: { ...newBase(), ships: fleet(4) } });
  four.clickOn(four.at('ship'));
  four.clickOn(four.q('.bm-pick[data-go="ship1"]'));
  four.q('.bm-moves').querySelectorAll('.bm-do').find((b) => b.getAttribute('data-k') === 'reserve').focus();
  four.press();
  assert.equal(document.activeElement.getAttribute('data-go'), 'ship2', 'the ship that was sent there');
});

test('a key on a store row of a spot’s list is for that row, not for the gun on the spot', () => {
  const s = opened(0, { base: { ...newBase(), spots: { i1: { id: 'mortar', level: 1 } }, store: store(['fieldgun']) } });
  s.clickOn(s.at('i1'));
  s.q('.bm-pick[data-row="store0"]').focus();
  s.key('t');
  assert.deepEqual(s.acts, []);
  s.q('.bm-row').querySelector('.bm-do').focus();
  s.key('m');
  assert.match(s.text(), /^Field gun.*Level I · In store/);
});

test('Esc on something bought that is one of several alike leaves the keys on their row', () => {
  const s = opened(1000, { base: { ...newBase(), store: store(['flak']) } });
  s.q('.bm-pick[data-row="flak"]').focus();
  s.press();
  assert.equal(s.progress.base.store.length, 2);
  s.key('Escape');
  assert.equal(document.activeElement.getAttribute('data-go'), 'store0');
});

test('Enter pressed again, its button gone, spends nothing', () => {
  const twice = (s, focus) => { focus(); s.press(); if (s.acts.at(-1)?.do === 'salvage' || s.acts.length === 0) s.press(); const n = s.acts.length; if (document.activeElement !== s.map.el) s.press(); assert.deepEqual(s.acts.slice(n), [], 'the second Enter'); return s; };
  const best = opened(99999, { base: { ...newBase(), spots: { i1: { id: 'fieldgun', level: 2 } } } });
  best.clickOn(best.at('i1'));
  twice(best, () => button(best, 'Improve').focus());
  assert.equal(best.progress.base.spots.i1.level, 3);
  const sold = opened(99999, { base: { ...newBase(), spots: {}, store: store(['fieldgun']) } });
  sold.clickOn(sold.q('.bm-pick[data-go="store0"]'));
  twice(sold, () => button(sold, 'Sell for').focus());
  assert.deepEqual(sold.acts.map((a) => a.do), ['salvage']);
  const gone = opened(99999, { base: { ...newBase(), ships: [{ ship: 'wayfarer', level: 1, look: 0, broken: true }] } });
  gone.clickOn(gone.at('ship'));
  gone.clickOn(gone.q('.bm-pick[data-go="ship0"]'));
  twice(gone, () => gone.q('.bm-moves').querySelectorAll('.bm-do').find((b) => /salvage/.test(b.getAttribute('data-do'))).focus());
  assert.deepEqual(gone.acts.map((a) => a.do), ['salvage']);
});

// ---------- the store, and the ships' line ----------

const store = (...things) => things.map(([id, level = 1, more = {}]) => ({ id, level, ...more }));
const button = (s, label) => s.q('.bm-panel').querySelectorAll('.bm-do').find((b) => b.children.some((c) => c.textContent === label));

/** A drag of the mouse from `from` to `onto`. */
function drag(s, from, onto) {
  from.dispatch('pointerdown', { button: 0, clientX: 0, clientY: 0 });
  from.dispatch('pointermove', { buttons: 1, clientX: 30, clientY: 0 });
  (onto() ?? s.map.el).dispatch('pointerup', {});
}
const rowNamed = (s, key) => s.q(`.bm-pick[data-row="${key}"]`) ?? s.q(`.bm-pick[data-go="${key}"]`);
const priceOf = (s, id) => rowNamed(s, id).parentElement.querySelector('.bm-do');

test('one click from a price to a gun that stands; what stood there goes into the store', () => {
  const s = opened(1000);
  s.clickOn(s.at('s2'));
  s.clickOn(priceOf(s, 'popup'));
  assert.deepEqual(s.acts.splice(0), [{ do: 'buy', at: 's2', id: 'popup' }]);
  assert.match(s.text(), /^Pop-up gun.*Improve.*Take down.*For sale/);
  s.clickOn(priceOf(s, 'flak'));
  assert.deepEqual([s.progress.base.spots.s2.id, s.progress.base.store.map((t) => t.id)], ['flak', ['popup']]);
  assert.match(s.text(), /In store\s*Pop-up gun.*Place\s*For sale/);
});

test('with nothing picked the panel is the store: what is in it, alike ones as one row, and all twelve on sale, bought into it past every limit', () => {
  const s = opened(99999, { base: { ...newBase(), store: store(['flak'], ['mortar', 2], ['flak'], ['flak', 1, { broken: true }]) } });
  assert.match(s.text(), /^In store\s*Flak gun\s*×2\s*HITS GROUND AND AIR\s*Flak gun\s*broken\s*HITS GROUND AND AIR\s*Fix\s*75\s*Siege mortar\s*HITS GROUND\s*For sale\s*Flak gun/);
  assert.equal(rowNamed(s, 'store1').getAttribute('aria-label'), 'Siege mortar, level 2');
  assert.equal(rowNamed(s, 'store1').querySelectorAll('.bm-dot').length, 2);
  assert.equal(rowsOf(baseMapModel(s.progress).panel).filter((r) => r.btn && r.cls === 'main').length, 12);
  s.clickOn(rowNamed(s, 'beamtower'));
  assert.equal(s.acts.length, 0, 'a name only tells of it');
  assert.match(s.text(), new RegExp(THINGS.beamtower[1].slice(0, 20)));
  s.clickOn(priceOf(s, 'beamtower'));
  assert.deepEqual([s.acts, s.progress.base.store.length], [[{ do: 'buy', at: 'store', id: 'beamtower' }], 5], 'with no Power station');
  assert.match(s.text(), /^Beam tower.*Level I · In store.*Needs Power station I/, 'picked up at once');
  s.clickOn(s.at('s2'));
  const open = s.map.el.querySelectorAll('.bm-open');
  assert.deepEqual(open.map((b) => [b.children[0].textContent, b.classList.contains('on')]), [['0 of 2 on duty', false], ['5', false]]);
  s.clickOn(open[1]);
  assert.match(s.text(), /^In store/);
  s.clickOn(s.q('.bm-open[data-go="ship"]'));
  assert.match(s.text(), /^Defending ships/);
  assert.match(opened().text(), /^In store\s*Nothing in store\.\s*For sale/);
});

test('a gun bought into the store is in hand at once, its places lit, and it hangs at the pointer', () => {
  const s = opened(1000);
  s.map.el.dispatch('pointermove', { clientX: 200, clientY: 100 });
  s.clickOn(priceOf(s, 'fieldgun'));
  assert.ok(s.at('s2').classList.contains('lit') && s.at('s1').classList.contains('has') && !s.at('l1').classList.contains('lit'));
  assert.ok(document.activeElement.classList.contains('lit'));
  assert.deepEqual([s.q('.bm-hold').hidden, s.q('.bm-hold').style.left], [false, '214px']);
  s.clickOn(s.at('s2'));
  assert.deepEqual(s.acts.at(-1), { do: 'move', at: 'store0', to: 's2' });
  assert.equal(s.q('.bm-hold'), null);
});

test('a thing in the store picked up: put on a lit spot, free or taken; the keys go over the lit places only and Esc keeps it', () => {
  const s = opened(0, { base: { ...newBase(), store: store(['mortar', 2]) } });
  s.clickOn(rowNamed(s, 'store0'));
  assert.match(s.text(), /^Siege mortar\s*HITS GROUND\s*Level II · In store.*Pick a lit spot\. On a dashed one, the gun there goes into the store\..*Improve.*Sell for\s*375\s*Esc puts it back\./);
  assert.ok(s.at('i1').classList.contains('lit') && s.at('s1').classList.contains('has') && !s.at('l1').classList.contains('lit'));
  for (const k of ['ArrowUp', 'ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']) {
    s.key(k);
    assert.ok(document.activeElement.classList.contains('lit'), `lit after ${k}`);
  }
  s.key('Escape');
  assert.equal(s.q('.bm-at.lit'), null);
  assert.match(s.text(), /^In store/);
  rowNamed(s, 'store0').focus();
  s.press(); // Enter on a row of the store picks it up
  const to = document.activeElement.getAttribute('data-at');
  s.press();
  assert.deepEqual(s.acts, [{ do: 'move', at: 'store0', to }]);
});

test('a spot lists what is in store for it before what is on sale; a taken one takes down its gun, or changes it', () => {
  const s = opened(1000, { base: { ...newBase(), store: store(['generator'], ['fieldgun', 2], ['flak', 1, { broken: true }]) } });
  s.clickOn(s.at('s2'));
  assert.match(s.text(), /By the strip\s*In store\s*Field gun\s*HITS GROUND\s*Place\s*For sale/, 'the dome not outside, the broken not at all');
  s.clickOn(priceOf(s, 'store1'));
  assert.deepEqual(s.acts.splice(0), [{ do: 'move', at: 'store1', to: 's2' }]);
  assert.match(s.text(), /^Field gun.*Improve.*Take down.*For sale/);
  s.clickOn(button(s, 'Take down'));
  assert.deepEqual([s.acts.splice(0), s.progress.base.store.length], [[{ do: 'move', at: 's2', to: 'store' }], 3]);
  assert.match(s.text(), /^Empty spot/);
  s.at('s1').focus();
  s.key('t');
  assert.deepEqual(s.acts.splice(0), [{ do: 'move', at: 's1', to: 'store' }], 'by the keys too');
});

test('a spot of the wall says it takes light guns only', () => {
  const p = mergeProgress(null, 7);
  assert.equal(baseMapModel({ ...p, base: { ...p.base, walls: { 1: { level: 1 } } } }, { pick: 'w1' }).panel.sub, 'On the wall: light guns only');
});

test('dragging: from the store onto a lit spot, and from a spot back to the panel', () => {
  const s = opened(0, { base: { ...newBase(), store: store(['mortar']) } });
  drag(s, rowNamed(s, 'store0'), () => s.at('l1'));
  assert.equal(s.acts.length, 0, 'not on a lot');
  s.key('Escape');
  drag(s, rowNamed(s, 'store0'), () => s.at('s2'));
  assert.deepEqual(s.acts.splice(0), [{ do: 'move', at: 'store0', to: 's2' }]);
  drag(s, s.at('s2'), () => s.q('.bm-panel').querySelector('h3'));
  assert.deepEqual(s.acts.splice(0), [{ do: 'move', at: 's2', to: 'store' }]);
});

test('what is in the store is sold for a quarter, asked once more; a gun given has no price; what cannot go up says why', () => {
  const full = { ...newBase(), spots: { ...newBase().spots, i1: { id: 'mortar', level: 1 }, i2: { id: 'mortar', level: 1 } }, store: store(['beamtower'], ['flak', 1, { free: true }]) };
  const s = opened(0, { base: full });
  s.clickOn(rowNamed(s, 'store0'));
  assert.match(s.text(), /Needs Power station I/);
  s.clickOn(button(s, 'Sell for'));
  assert.equal(s.acts.length, 0);
  assert.match(s.text(), /Sell for\s*350\?/);
  s.clickOn(button(s, 'Sell for'));
  assert.deepEqual([s.acts, s.progress.credits], [[{ do: 'salvage', at: 'store0' }], 350]);
  s.clickOn(rowNamed(s, 'store0'));
  assert.equal(button(s, 'Sell for'), undefined);
  assert.ok(s.q('.bm-at.lit.has'), 'for a taken spot');
});

const fleet = (n, broken = []) => Array.from({ length: n }, (_, look) => ({ ship: 'wayfarer', level: 1, look, ...(broken.includes(look) && { broken: true }) }));
const looks = (s) => s.progress.base.ships.map((x) => x.look);

test('the ships are in three parts; the picked one has its arrows and To reserve, a reserve one Put on duty', () => {
  const s = opened(0, { base: { ...newBase(), ships: fleet(4, [1]) } });
  s.clickOn(s.at('ship'));
  assert.match(s.text(), /1\s*Wayfarer\s*2\s*Wayfarer\s*Broken\s*Wayfarer\s*Fix\s*375\s*In reserve\s*Wayfarer\s*Put on duty\s*For sale/);
  s.clickOn(button(s, 'Put on duty'));
  assert.deepEqual([s.acts.splice(0), looks(s)], [[{ do: 'line', at: 'ship3', to: 2 }], [0, 1, 3, 2]]);
  s.clickOn(s.q('.bm-pick[data-go="ship2"]'));
  const moves = () => s.q('.bm-moves').querySelectorAll('.bm-do').map((b) => [b.getAttribute('data-k'), b.getAttribute('aria-disabled')]);
  assert.deepEqual(moves().slice(0, 3), [['up', null], ['down', 'true'], ['reserve', null]]);
  s.clickOn(s.q('.bm-moves').querySelectorAll('.bm-do').find((b) => b.getAttribute('data-k') === 'up'));
  assert.deepEqual(looks(s), [3, 0, 1, 2]);
  assert.equal(s.q('.bm-row.on').querySelector('.bm-pick').getAttribute('data-go'), 'ship0', 'the open row is still its own');
  s.clickOn(s.q('.bm-moves').querySelectorAll('.bm-do').find((b) => b.getAttribute('data-k') === 'reserve'));
  assert.equal(s.q('.bm-row.on').querySelector('.bm-pick').getAttribute('data-go'), 'ship3');
});

test('the ships’ line by the keys: the arrows open each in turn, Shift and an arrow moves it, over the end of those on duty too', () => {
  const s = opened(0, { base: { ...newBase(), ships: fleet(3) } });
  s.clickOn(s.q('.bm-open[data-go="ship"]'));
  s.q('.bm-pick[data-go="ship0"]').focus();
  s.key('ArrowDown');
  assert.equal(document.activeElement.getAttribute('data-go'), 'ship1');
  assert.ok(s.q('.bm-moves'));
  s.key('ArrowDown', { shiftKey: true });
  assert.deepEqual([looks(s), document.activeElement.getAttribute('data-go')], [[0, 2, 1], 'ship2']);
  s.key('ArrowUp', { shiftKey: true });
  assert.deepEqual(looks(s), [0, 1, 2]);
});

test('a ship dragged up or down takes that place; with more than eight on duty a line says who is next', () => {
  const s = opened(0, { base: { ...newBase(), lots: { l1: { id: 'hangar', level: 3 } }, ships: fleet(12) } });
  s.clickOn(s.at('ship'));
  assert.match(s.text(), /8\s*Wayfarer\s*Next, as those fall\s*9\s*Wayfarer/);
  drag(s, s.q('.bm-pick[data-go="ship9"]'), () => s.q('.bm-pick[data-go="ship1"]'));
  assert.deepEqual(looks(s).slice(0, 3), [0, 9, 1]);
});

test('mid-run the store and the line show, with nothing to press or drag', () => {
  const s = opened(99999, { locked: true, base: { ...newBase(), store: store(['mortar'], ['flak', 1, { broken: true }]), ships: fleet(3) } });
  assert.match(s.text(), /^In store\s*Flak gun\s*broken\s*HITS GROUND AND AIR\s*Siege mortar/);
  const none = (what) => assert.equal(s.q('.bm-panel').querySelectorAll('.bm-do').length, 0, what);
  none('the store');
  s.clickOn(rowNamed(s, 'store0'));
  none('a thing in it');
  assert.equal(s.q('.bm-at.lit'), null);
  drag(s, s.q('.bm-at.has'), () => s.at('s2'));
  s.clickOn(s.at('ship'));
  s.clickOn(s.q('.bm-pick[data-go="ship2"]'));
  none('the ships');
  drag(s, s.q('.bm-pick[data-go="ship2"]'), () => s.q('.bm-pick[data-go="ship0"]'));
  assert.equal(s.acts.length, 0);
});

test('a letter does its work on what the panel shows: a thing in the store or a ship, not the gun the map’s focus was on', () => {
  const lots = { l1: { id: 'builders', level: 1 } }, ship = (look, more) => ({ ship: 'wayfarer', level: 1, look, ...more });
  const s = opened(5000, { base: breakAt({ ...newBase(), lots, store: store(['mortar'], ['popup', 1, { broken: true }]), ships: [ship(0), ship(1, { broken: true })] }, 's1') });
  const open = (go) => s.clickOn(s.q(`.bm-pick[data-go="${go}"]`));
  open('store0');
  s.key('m');
  assert.match(s.text(), /^Move the|^Siege mortar/, 'in hand already, and M keeps it so');
  s.key('Escape');
  s.key('t');
  assert.deepEqual(s.acts, [], 'it is down already, and what stands at s1 stays');
  s.key('s');
  assert.match(s.text(), /Sell for\s*150\?/);
  s.key('s');
  assert.deepEqual(s.acts.splice(0), [{ do: 'salvage', at: 'store0' }]);
  open('store0');
  s.key('n');
  assert.deepEqual([s.acts.splice(0), s.progress.base.yard.next], [[{ do: 'mark', at: 'store0' }], 'store0'], 'the yard may be set to it');
  s.key('f');
  assert.deepEqual(s.acts.splice(0), [{ do: 'fix', at: 'store0' }]);
  s.key('Escape');
  assert.match(s.text(), /^1 thing is broken|^2 things are broken/, 'Esc goes back to the store');
  s.clickOn(s.at('ship'));
  open('ship1');
  s.key('f');
  assert.deepEqual(s.acts, [{ do: 'fix', at: 'ship1' }]);
});

test('the figures along the top open their lists in the middle of a move too, which is then over', () => {
  const s = opened();
  s.at('s1').focus();
  s.key('m');
  s.clickOn(s.q('.bm-open[data-go="ship"]'));
  assert.match(s.text(), /^Defending ships/);
  s.clickOn(s.at('s2'));
  assert.deepEqual(s.acts, []);
});

test('a rig that the strip’s cutting shuts off from the town says so', () => {
  const line = (at) => baseMapModel({ ...mergeProgress(null, 7), base: { ...newBase(), spots: { [at]: { id: 'repairrig', level: 1 } } } }, { pick: at }).panel.line;
  assert.deepEqual(['s1', 's2', 's3', 's4', 'i1'].map((at) => /only what stands by the strip/.test(line(at))), [true, true, true, false, false]);
});

test('a move given up leaves the focus on the thing it was of, wherever the arrows had gone; the store’s list takes it too', () => {
  const s = opened(0, { base: { ...newBase(), spots: { ...newBase().spots, s4: { id: 'mortar', level: 1 } } } }), at = () => document.activeElement.getAttribute('data-at');
  for (const end of [() => s.key('Escape'), () => { s.at('l1').focus(); s.press(); }]) {
    s.at('s1').focus();
    s.key('m');
    s.key('ArrowLeft');
    end();
    assert.equal(at(), 's1');
  }
  s.clickOn(s.at('s4'));
  s.clickOn(s.q('.bm-open[data-go="store"]'));
  s.key('t');
  assert.deepEqual([at(), s.acts], [null, []]);
});

test('alike in the store is alike in all: what was given, how it broke and what the yard has next stand on lines of their own', () => {
  const base = { ...newBase(), lots: { l1: { id: 'builders', level: 1 } }, store: store(['flak', 2, { free: true }], ['flak', 2], ['popup', 1, { broken: true }], ['popup', 1, { broken: true }], ['popup', 1, { broken: 'fell' }]), yard: { cleared: 0, next: 'store3' } };
  const { rows } = baseMapModel({ ...mergeProgress(null, 7), credits: 9999, base }).panel.parts.find((p) => p.rows[0].key.startsWith('store'));
  assert.deepEqual(rows.map((r) => [r.key, r.name, r.level, r.tags.join(', '), r.btn?.price]), [['store0', 'Flak gun', 2, 'given', undefined], ['store1', 'Flak gun', 2, '', undefined], ['store2', 'Pop-up gun', 1, 'broken', '125'], ['store3', 'Pop-up gun', 1, 'broken, mended next', '125'], ['store4', 'Pop-up gun', 1, 'broken', '63']]);
});

test('the store says `mended next` of what the yard is on, marked or not, and of nothing while the yard is broken', () => {
  const next = (yard, builders = {}) => baseMapModel({ ...mergeProgress(null, 7), credits: 9999, base: { ...newBase(), lots: { l1: { id: 'builders', level: 1, ...builders } }, store: store(['popup', 1, { broken: true }], ['flak', 1, { broken: true }]), yard: { cleared: 0, next: yard } } })
    .panel.parts.flatMap((p) => p.rows).filter((r) => r.tags.includes('mended next')).map((r) => r.key);
  assert.deepEqual([next('store0'), next('store1')], [['store0'], ['store1']]);
  assert.deepEqual(next(null), ['store1'], 'the cheapest, with none marked');
  assert.deepEqual(next('store0', { broken: true }), []);
});

test('the trade port is bought, improved to V and fixed from its own place at the brink; its card says what it pays and what a hit costs, and it is never sold or moved', () => {
  const s = opened(60000), press = () => s.clickOn(s.q('.bm-do.main'));
  s.clickOn(s.at('port'));
  assert.match(s.text(), /Trade port.*Not built.*Pays for every sector you clear\..*Build.*800.*Level I: pays 10 a sector\./);
  press();
  assert.match(s.text(), /Level I.*Pays 10 a sector\. Hit, 200 to fix\..*Improve.*1,800.*Level II: pays 25 a sector, and a second bay\./);
  for (let i = 0; i < 4; i++) press();
  assert.deepEqual([s.progress.base.port, s.progress.credits], [{ level: 5 }, 60000 - 21600]);
  assert.match(s.text(), /Level V.*Pays 100 a sector\. Hit, 2,250 to fix\..*At its best\./);
  assert.doesNotMatch(s.text(), /Salvage|Take down|to move it/);
  assert.match(s.at('port').getAttribute('aria-label'), /^Trade port, level 5/);
  const hit = opened(60000, { base: breakAt(s.progress.base, 'port') });
  hit.clickOn(hit.at('port'));
  assert.match(hit.text(), /Broken.*Level V.*Level V broken\. Pays 75 till fixed\..*Fix.*2,250/);
  assert.doesNotMatch(hit.text(), /Salvage/);
  hit.clickOn([...hit.map.el.querySelectorAll('.bm-do')].find((b) => /^Fix(?! all)/.test(b.textContent)));
  assert.deepEqual(hit.progress.base.port, { level: 5 });
});

test('a key on a vehicle’s row does what is the vehicle’s, never what is its Garage’s', () => {
  const v = (id, more = {}) => ({ id, make: 'compact', level: 1, ...more }), garage = (more = {}) => ({ ...newBase(), lots: { l10: { id: 'garage', level: 2, bay: 2, ...more } }, vehicles: [v('tank'), v('rack', { broken: true })] });
  for (const [base, at, keys] of [[garage({ broken: true }), 'veh1', 'ssf'], [garage({ broken: true }), 'veh0', 'fs'], [garage(), 'veh1', 'ss']]) {
    const s = opened(50000, { base });
    s.clickOn(s.at('l10'));
    s.clickOn(s.q(`[data-go="${at}"]`));
    for (const k of keys) s.key(k);
    assert.deepEqual(s.progress.base.lots, base.lots, `${at}: ${keys}`);
    assert.ok(s.acts.every((act) => act.at === at), JSON.stringify(s.acts));
  }
});
