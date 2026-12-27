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
import { VIEW, baseMapModel, hitsOf, mendButton, nearest } from '../src/ui/basemodel.js';
import { createBaseVisit } from '../src/ui/basevisit.js';
import { createBaseMap } from '../src/ui/basemap.js';

installDom();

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

test('a click on a spot lists what may stand there with its price; a row picked says what it does and Buy places it', () => {
  const s = opened(1000);
  s.clickOn(s.at('o1'));
  assert.deepEqual(baseMapModel(s.progress, { pick: 'o1' }).panel.rows.map((r) => [r.name, r.price, r.why]), [['Field gun', '400', ''], ['Pop-up gun', '500', ''], ['Siege mortar', '600', ''], ['Repair rig', '', 'Needs Workshop I'], ['Rocket carrier', '900', '']]);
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
  const offered = new Set(['i1', 'w1', 'o1', 's2', 'l1'].flatMap((pick) => baseMapModel({ ...p, base: { ...p.base, walls: { 1: { level: 1 } } } }, { pick }).panel.rows.map((r) => r.id)));
  assert.deepEqual([...offered].sort(), ['battery', 'beacon', 'beamtower', 'builders', 'fieldgun', 'flak', 'flakbattery', 'generator', 'gunnery', 'hangar', 'homes', 'medical', 'mortar', 'pointdef', 'popup', 'power', 'radar', 'repairrig', 'rocketcarrier', 'smokegun', 'workshop']);
  const why = (base, id) => baseMapModel({ ...p, base }, { pick: 'i1' }).panel.rows.find((r) => r.id === id).why;
  assert.deepEqual([why(p.base, 'generator'), why(p.base, 'repairrig')], ['Needs Power station I', 'Needs Workshop I']);
  const built = { ...p.base, lots: { l1: { id: 'power', level: 1 }, l2: { id: 'workshop', level: 1, broken: true } } };
  assert.deepEqual([why(built, 'generator'), why(built, 'repairrig')], ['', 'Workshop broken']);
});

test('what a building gives is said before it is paid for, level by level; the tower is armoured from its own place on the map', () => {
  const s = opened(60000), panel = (pick) => baseMapModel(s.progress, { pick }).panel;
  const line = (id) => panel('l1').rows.find((r) => r.id === id).line;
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
  assert.equal(document.activeElement.getAttribute('data-row'), 'popup');
  assert.match(s.text(), /Hides between shots/);
  s.key('ArrowUp');
  s.key('ArrowDown');
  s.press();
  assert.deepEqual(s.acts, [{ do: 'buy', at: to, id: 'popup' }]);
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
  assert.ok(s.at('s2').classList.contains('lit') && !s.at('o1').classList.contains('lit'));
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
  drag('s1', null);
  assert.equal(s.acts.length, 0);
  drag('s1', 'o1');
  assert.equal(s.acts.length, 0, 'a flak gun may not stand outside');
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
  assert.match(s.text(), /Field gun\s*Fix Wall 2 first/);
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
  assert.deepEqual([spots.length, lots.length], [26, 9]);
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
  assert.match(s.at('ship').getAttribute('aria-label'), /^Defending ships, 0 of 4$/);
  s.clickOn(s.at('ship'));
  const rows = () => baseMapModel(s.progress, { pick: 'ship' }).panel.rows;
  assert.deepEqual(rows().map((r) => r.id).sort(), listedShips(s.progress).filter((id) => id in SHIP_PRICES).sort(), 'as the dock lists them: none of the other side\'s');
  assert.ok(rows().every((r) => r.hits.words === 'HITS AIR'));
  assert.match(rows().find((r) => r.id === 'gunship').line, /^Brawler\. 50% more hull than a Wayfarer\.$/);
  assert.match(s.text(), /Defending ships\s*0 of 4.*8 at a time.*Wayfarer\s*HITS AIR\s*1,500/);
  for (const id of ['wayfarer', 'interceptor', 'gunship', 'nightjar']) { s.clickOn(s.q(`.bm-pick[data-row="${id}"]`)); s.clickOn(s.q('.bm-row.on').querySelector('.bm-do')); }
  assert.deepEqual(s.progress.base.ships.map((x) => x.ship), ['wayfarer', 'interceptor', 'gunship', 'nightjar']);
  assert.equal(s.progress.credits, 20000 - 1500 - 1500 - 2000 - 2500);
  assert.match(s.text(), /4 of 4.*Wayfarer I.*Interceptor I.*Gunship I.*Nightjar I.*Needs Hangar II/);
});

test('a ship has its own page: improved, fixed, salvaged from there, and back to them all', () => {
  const base = { ...newBase(), lots: { l1: { id: 'hangar', level: 1 } }, ships: [{ ship: 'wayfarer', level: 1 }, { ship: 'gunship', level: 2, broken: true }] };
  const s = opened(20000, { base });
  assert.match(s.at('ship').getAttribute('aria-label'), /2 of 4, 1 broken/);
  assert.match(s.text(), /1 thing is broken.*Gunship/);
  s.clickOn(s.at('ship'));
  assert.match(s.text(), /Wayfarer I.*Gunship II, broken\s*Fix/);
  s.clickOn(s.q('.bm-go[data-go="ship0"]'));
  assert.match(s.text(), /^Wayfarer\s*HITS AIR\s*Level I\s*All-rounder\.\s*Improve.*All defending ships.*Level II: a quarter more hull/);
  assert.equal(document.activeElement.getAttribute('data-at'), 'ship');
  s.clickOn(s.q('.bm-do.main'));
  assert.deepEqual(s.progress.base.ships[0], { ship: 'wayfarer', level: 2 });
  s.clickOn(s.q('.bm-go[data-go="ship"]'));
  s.clickOn(s.q('.bm-go[data-go="ship1"]'));
  assert.match(s.text(), /Broken · Level II.*Fix.*Salvage/);
  const salvage = () => s.q('.bm-acts').querySelectorAll('button').find((b) => /salvage/.test(b.getAttribute('data-do')));
  s.clickOn(salvage());
  s.clickOn(salvage());
  assert.deepEqual(s.progress.base.ships, [{ ship: 'wayfarer', level: 2 }]);
  assert.match(s.text(), /^Defending ships\s*1 of 4/);
});
