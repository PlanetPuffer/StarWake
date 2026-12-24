// Your squadron's picker (the war design, §3): the War tab's Squadron section, a toggle a pilot of your side within
// your rank's slots, and what a pilot of yours flies with you in their dossier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeElement, installDom } from './domkit.js';

installDom();
const { createDock } = await import('../src/ui/dock.js');
const { mergeLoadouts, startingProgress } = await import('../src/sim/progress.js');
const { TUNING_DEFAULTS } = await import('../src/sim/tuning.js');
const { MATE_STAKES, squadPicker, mateLines, mateUpgrades, warPages } = await import('../src/ui/squadmodel.js');
const { dossier } = await import('../src/ui/pilotsmodel.js');
const { toggleMate } = await import('../src/sim/campaign.js');
const { MATE_HABITS, MATE_PRICE, TRAIN_PRICE, buyMate } = await import('../src/sim/squadron.js');
const { PRICES } = await import('../src/sim/progress.js');
const { tierOf } = await import('../src/sim/pilots.js');
const { HABIT_IDS } = await import('../src/sim/pilots.js');
const { RANKS } = await import('../src/sim/ranks.js');

const noop = () => {};
/** A fresh save flying for the Compact at `rank`, its pick `pick` (ids; the default when not given). */
function flying(rank = 0, pick = null) {
  const p = startingProgress(1);
  const standing = rank > 0 ? { ...p.standing, compact: { points: RANKS[rank - 1].at } } : p.standing;
  const campaign = pick ? { ...p.war.campaign, squadron: { ...p.war.campaign.squadron, compact: pick } } : p.war.campaign;
  return { ...p, side: 'compact', standing, war: { ...p.war, campaign } };
}
const roster = (progress) => progress.war.campaign.rosters.compact;

test('the picker: a row a pilot of your side, the picked flying within your slots, the rest pickable until the slots are full', () => {
  const progress = flying();
  const v = squadPicker(progress);
  assert.equal(v.slots, 2);
  assert.equal(v.rows.length, roster(progress).length);
  const picked = v.rows.filter((r) => r.picked);
  assert.deepEqual(picked.map((r) => r.id), progress.war.campaign.squadron.compact, 'a new campaign picks two');
  assert.ok(picked.every((r) => r.flies && r.note === 'FLIES' && !r.disabled));
  assert.ok(v.rows.filter((r) => !r.picked).every((r) => r.disabled), 'both slots taken: none other can be picked');
  assert.match(v.note, /^2 pilots of 2 slots flying with you/);
  const three = squadPicker(flying(3));
  assert.equal(three.slots, 3);
  assert.ok(three.rows.some((r) => !r.picked && !r.disabled), 'a Lieutenant has a third slot free');
  assert.match(squadPicker(flying(10)).note, /arrive as veterans/);
});

test("a recovering pilot can't be picked; one picked sits out; one past your slots is said to have none", () => {
  const base = flying(9);
  const [a, b, c, d] = roster(base);
  const hurt = { ...base, war: { ...base.war, campaign: { ...base.war.campaign, rosters: { ...base.war.campaign.rosters, compact: roster(base).map((p) => (p.id === b.id || p.id === c.id ? { ...p, out: 2 } : p)) } } } };
  const v = squadPicker({ ...hurt, war: { ...hurt.war, campaign: { ...hurt.war.campaign, squadron: { ...hurt.war.campaign.squadron, compact: [a.id, b.id] } } } });
  const row = (id) => v.rows.find((r) => r.id === id);
  assert.equal(row(b.id).note, 'OUT 2');
  assert.equal(row(b.id).flies, false, 'picked but recovering: sits out');
  assert.equal(row(b.id).disabled, false, 'and can be unpicked');
  assert.equal(row(c.id).disabled, true, 'recovering: not pickable');
  const over = squadPicker(flying(0, [a.id, b.id, d.id]));
  assert.equal(over.rows.find((r) => r.id === d.id).note, 'NO SLOT');
});

test('flying for neither side, no rows and a note', () => {
  const v = squadPicker({ ...startingProgress(1), side: null });
  assert.equal(v.rows.length, 0);
  assert.match(v.note, /side at war/);
});

test("a pilot of yours: their dossier says what they fly with you; the rival's say nothing of it", () => {
  const progress = flying();
  const [p] = roster(progress);
  const lines = mateLines(progress, p);
  assert.deepEqual(lines.map(([k]) => k), ['With your wing', 'Wing kit', 'On your wing']);
  assert.equal(lines[2][1], MATE_HABITS[p.habit]);
  assert.match(lines[1][1], / · level \d$/);
  assert.deepEqual(dossier(progress, `pilot:${p.id}`).lines.slice(-3), lines);
  const rival = progress.war.campaign.rosters.hegemony[0];
  assert.deepEqual(mateLines(progress, rival), []);
  assert.deepEqual(Object.keys(MATE_HABITS).sort(), [...HABIT_IDS].sort(), 'a mate word for each habit');
});

test("the War tab's Squadron page draws the picker; a click asks main.js to toggle the pilot, which it saves and refreshes", () => {
  const root = new FakeElement('aside');
  let progress = flying();
  const picks = [];
  const dock = createDock(root, {
    tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop,
    onPickMate(id) {
      picks.push(id);
      progress = { ...progress, war: { ...progress.war, campaign: toggleMate(progress.war.campaign, 'compact', id, 2) } };
      dock.refresh(progress, mergeLoadouts(null, null, progress));
    },
  });
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun: false, tab: 'war' });
  root.querySelectorAll('.war-page').find((b) => b.dataset.page === 'squadron').click();
  const section = root.querySelector('.war-squadron');
  assert.match(section.textContent, /^Squadron · 2 slots/);
  const tiles = () => root.querySelectorAll('.war-mate');
  assert.equal(tiles().length, roster(progress).length);
  const first = tiles().find((t) => t.getAttribute('aria-pressed') === 'true');
  const id = first.dataset.id;
  first.click();
  assert.deepEqual(picks, [id]);
  assert.equal(tiles().find((t) => t.dataset.id === id).getAttribute('aria-pressed'), 'false', 'unpicked');
  assert.ok(tiles().some((t) => t.getAttribute('aria-pressed') === 'false' && !t.disabled && t.dataset.id !== id), 'a slot is free');
});

// ---- Squadron upgrades (docs/superpowers/specs/2026-12-07-squadron-upgrades-design.md) ----

/** `progress` with `credits`. */
const rich = (progress, credits = 100000) => ({ ...progress, credits });
const byTier = (progress, tier) => roster(progress).find((p) => tierOf(p.xp) === tier);

test("the War tab's pages: the Front, and the Squadron with how many of its slots fly", () => {
  assert.deepEqual(warPages(flying()), [{ id: 'front', title: 'Front', count: null }, { id: 'squadron', title: 'Squadron', count: '2/2' }]);
  assert.deepEqual(warPages({ ...flying(), side: 'bloom' })[1], { id: 'squadron', title: 'Brood', count: '1/2' }, 'the Bloom flies its brood there, a new one of one');
});

/** `progress` with its Compact pilot `p` (by id) replaced. */
const withPilot = (progress, p) => ({ ...progress, war: { ...progress.war, campaign: { ...progress.war.campaign, rosters: { ...progress.war.campaign.rosters, compact: roster(progress).map((x) => (x.id === p.id ? p : x)) } } } });
/** The upgrade row of `track` among `rows` (mateUpgrades'). */
const of = (rows, track) => rows.find((u) => u.track === track);

test("a pilot's upgrades in words: each track's level, its price on its button, nothing to buy at its most, and only between runs", () => {
  const progress = rich(flying());
  const rookie = byTier(progress, 'rookie'), veteran = byTier(progress, 'veteran');
  const ups = mateUpgrades(progress, rookie.id);
  assert.deepEqual(ups.map((u) => u.track), ['training', 'kit', 'armour', 'seat', 'medic']);
  const kit = of(ups, 'kit'), armour = of(ups, 'armour'), training = of(ups, 'training'), seat = of(ups, 'seat'), medic = of(ups, 'medic');
  assert.deepEqual([kit.track, kit.name, kit.level, kit.max, kit.label, kit.action, kit.affordable], ['kit', 'Wing kit', 1, 5, `Upgrade ${MATE_PRICE * PRICES.level[0]}`, 'mate-buy', true]);
  assert.deepEqual([armour.track, armour.name, armour.level, armour.label], ['armour', 'Armour', 1, `Upgrade ${MATE_PRICE * PRICES.track[0]}`]);
  assert.deepEqual([seat.name, seat.level, seat.max], ['Ejection seat', 1, 5]);
  assert.deepEqual([medic.name, medic.level, medic.max], ['Field medic', 1, 3]);
  assert.deepEqual([training.name, training.level, training.max, training.label, training.why], ['Training', 1, 3, `Train ${TRAIN_PRICE.rookie}`, null]);
  assert.equal(training.spoken, `Training for ${rookie.callsign}: level 1 of 3 (rookie); training to regular costs ${TRAIN_PRICE.rookie} credits`);
  assert.match(of(mateUpgrades(rich(flying(10)), rookie.id), 'training').why, /^Your mates arrive as veterans; training counts on their record/);
  assert.match(kit.spoken, new RegExp(`^Wing kit for ${rookie.callsign}: level 1 of 5; level 2 costs 180 credits$`));
  const vets = mateUpgrades(progress, veteran.id);
  assert.deepEqual([of(vets, 'kit').level, of(vets, 'kit').label, of(vets, 'kit').action, of(vets, 'kit').why], [5, 'Max', null, 'A veteran flies a level 5 kit.']);
  assert.deepEqual([of(vets, 'training').level, of(vets, 'training').label, of(vets, 'training').why], [3, 'Max', 'A veteran: nothing left to train.']);
  const gm = of(mateUpgrades(rich(flying(10)), rookie.id), 'kit');
  assert.deepEqual([gm.level, gm.label, gm.why], [5, 'Max', 'Your mates arrive as veterans, their kit at level 5.']);
  const mid = mateUpgrades(progress, rookie.id, true);
  assert.ok(mid.every((u) => u.action === null && u.label === 'Between runs'), 'mid-run: shown, not sold');
  assert.equal(of(mateUpgrades({ ...progress, credits: 0 }, rookie.id), 'kit').affordable, false);
  const bought = buyMate(buyMate(progress, rookie.id, 'armour').progress, rookie.id, 'armour').progress;
  const a3 = of(mateUpgrades(bought, rookie.id), 'armour');
  assert.equal(a3.level, 3);
  assert.match(a3.spoken, /level 3 of 5 \(\+30% hull and shield\)/);
  assert.match(squadPicker(bought).rows.find((r) => r.id === rookie.id).line, /· armour 3$/);
  assert.deepEqual(mateLines(bought, roster(bought).find((p) => p.id === rookie.id)).find(([k]) => k === 'Armour'), ['Armour', 'Level 3 · +30% hull and shield']);
  const cared = buyMate(buyMate(bought, rookie.id, 'seat').progress, rookie.id, 'medic').progress;
  const lines = mateLines(cared, roster(cared).find((p) => p.id === rookie.id));
  assert.deepEqual(lines.find(([k]) => k === 'Ejection seat'), ['Ejection seat', 'Level 2 · +8% odds to live through being shot down']);
  assert.deepEqual(lines.find(([k]) => k === 'Field medic'), ['Field medic', 'Level 2 · 1 run less recovering']);
  const row = squadPicker(cared).rows.find((r) => r.id === rookie.id);
  assert.match(row.line, /· armour 3 · seat 2 · medic 2$/);
  assert.equal(row.bought, 'armour 3, seat 2, medic 2');
  assert.match(of(mateUpgrades(cared, rookie.id), 'seat').spoken, /level 2 of 5 \(\+8% odds to live\); level 3 costs/);
  const kitted = buyMate(buyMate(buyMate(progress, rookie.id, 'kit').progress, rookie.id, 'kit').progress, rookie.id, 'kit').progress;
  assert.match(mateLines(kitted, roster(kitted).find((p) => p.id === rookie.id)).find(([k]) => k === 'Wing kit')[1], / · shield level 4, guns and module level 1$/);
  const vet = roster(kitted).find((p) => p.id === veteran.id);
  assert.doesNotMatch(squadPicker(withPilot(kitted, { ...vet, upgrades: { kit: 5 } })).rows.find((r) => r.id === veteran.id).line, /kit/, "a kit their tier gives anyway is not shown");
  assert.deepEqual(mateUpgrades({ ...progress, side: 'bloom' }, rookie.id), [], 'none for the Bloom');
});

/** A dock open on the War tab's Squadron page with `progress`, buying through `buyMate` as main.js does. */
function squadDock(start, { midRun = false } = {}) {
  const root = new FakeElement('aside');
  let progress = start;
  const bought = [];
  const dock = createDock(root, {
    tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop, onRefused: () => bought.push('refused'),
    onBuyMate(id, track) {
      bought.push([id, track]);
      const r = buyMate(progress, id, track);
      if (!r.ok) return;
      progress = r.progress;
      dock.refresh(progress, mergeLoadouts(null, null, progress));
    },
  });
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun, tab: 'war' });
  root.querySelectorAll('.war-page').find((b) => b.dataset.page === 'squadron').click();
  return { root, bought, get progress() { return progress; } };
}

test("the Squadron page: a row a pilot, the chosen one's detail beside them with their dossier, upgrades and what becomes of them", () => {
  const start = rich(flying());
  const { root } = squadDock(start);
  assert.equal(root.querySelector('.war-page[aria-pressed="true"]').dataset.page, 'squadron');
  const rows = root.querySelectorAll('.squad-row');
  assert.equal(rows.length, roster(start).length);
  const picks = root.querySelectorAll('.squad-pick');
  assert.ok(picks.every((b) => b.getAttribute('aria-controls') === 'squad-detail'));
  const first = start.war.campaign.squadron.compact[0];
  assert.equal(root.querySelector('.squad-pick[aria-pressed="true"]').dataset.id, first, 'the first of your pick is told first');
  const detail = root.querySelector('#squad-detail');
  const p = roster(start).find((x) => x.id === first);
  assert.match(detail.querySelector('.shop-detail-name').textContent, new RegExp(`^${p.callsign} · `));
  assert.match(detail.textContent, /With your wing/);
  assert.equal(detail.querySelectorAll('.squad-upgrade').length, 5);
  assert.equal(detail.querySelector('.squad-stakes').textContent, MATE_STAKES);
  const rookie = byTier(start, 'rookie');
  picks.find((b) => b.dataset.id === rookie.id).click();
  assert.match(root.querySelector('#squad-detail').querySelector('.shop-detail-name').textContent, new RegExp(`^${rookie.callsign} · `));
  const ups = root.querySelector('#squad-detail').querySelectorAll('.squad-upgrade');
  assert.deepEqual(ups.map((u) => u.querySelector('.card-name').textContent), ['Training', 'Wing kit', 'Armour', 'Ejection seat', 'Field medic']);
  assert.equal(ups[1].querySelector('.squad-upgrade-level').getAttribute('aria-label'), 'Level 1 of 5');
  assert.equal(ups[1].querySelectorAll('.pip.on').length, 1);
  assert.equal(ups[0].querySelectorAll('.pip').length, 3, "training's pips: the three tiers");
  assert.equal(ups[4].querySelectorAll('.pip').length, 3);
  const buy = ups[1].querySelector('.hcard-buy');
  assert.equal(buy.textContent, 'Upgrade 180');
  assert.ok(!buy.disabled && buy.getAttribute('aria-disabled') !== 'true');
  const label = picks.find((b) => b.dataset.id === rookie.id).getAttribute('aria-label');
  assert.equal(label.split(rookie.callsign).length, 2, 'the callsign said once');
  assert.equal(label.split('rookie').length, 2, 'the tier said once');
});

test('buying on the Squadron page: main.js is asked, the detail redraws at the new level, and the focus stays on the button pressed', () => {
  const start = rich(flying());
  const d = squadDock(start);
  const rookie = byTier(start, 'rookie');
  d.root.querySelectorAll('.squad-pick').find((b) => b.dataset.id === rookie.id).click();
  const buy = () => d.root.querySelector('#squad-detail').querySelectorAll('.squad-upgrade')[2].querySelector('.hcard-buy');
  buy().focus();
  buy().click();
  assert.deepEqual(d.bought, [[rookie.id, 'armour']]);
  assert.equal(d.progress.credits, start.credits - MATE_PRICE * PRICES.track[0]);
  assert.equal(buy().textContent, `Upgrade ${MATE_PRICE * PRICES.track[1]}`);
  assert.equal(document.activeElement, buy(), 'focus kept');
  assert.match(d.root.querySelectorAll('.squad-row').find((r) => r.querySelector('.squad-pick').dataset.id === rookie.id).textContent, /armour 2/);
  const medic = () => d.root.querySelector('#squad-detail').querySelectorAll('.squad-upgrade')[4].querySelector('.hcard-buy');
  medic().focus();
  medic().click();
  medic().click();
  assert.equal(medic().textContent, 'Max');
  assert.equal(medic().getAttribute('aria-disabled'), 'true');
  assert.equal(document.activeElement, medic(), 'focus kept on the last level bought');
  medic().click();
  assert.equal(d.bought.filter(([, t]) => t === 'medic').length, 2, 'a button at its most asks nothing');
  assert.ok(!d.bought.includes('refused'), 'nor is it refused aloud');
});

test('run out of credits on the Squadron page and the focus stays on the button pressed', () => {
  const start = { ...flying(), credits: MATE_PRICE * PRICES.track[0] };
  const d = squadDock(start);
  const rookie = byTier(start, 'rookie');
  d.root.querySelectorAll('.squad-pick').find((b) => b.dataset.id === rookie.id).click();
  const buy = () => d.root.querySelector('#squad-detail').querySelectorAll('.squad-upgrade')[2].querySelector('.hcard-buy');
  buy().focus();
  buy().click();
  assert.equal(d.progress.credits, 0);
  assert.equal(buy().getAttribute('aria-disabled'), 'true');
  assert.equal(document.activeElement, buy(), 'focus kept');
  buy().click();
  assert.deepEqual(d.bought.slice(1), ['refused'], 'short of it, a press says so');
});

test("mid-run the upgrades are shown and not sold, the Brood page's too", () => {
  const mid = squadDock(rich(flying()), { midRun: true });
  mid.root.querySelectorAll('.squad-pick').find((b) => b.dataset.id === byTier(mid.progress, 'rookie').id).click();
  const buys = mid.root.querySelector('#squad-detail').querySelectorAll('.hcard-buy');
  assert.ok(buys.length === 5 && buys.every((b) => b.getAttribute('aria-disabled') === 'true' && (b.textContent === 'Between runs' || b.textContent === 'Max')));
  buys[1].click();
  assert.deepEqual(mid.bought, [], 'nothing asked mid-run');
  const bloom = squadDock({ ...rich(flying()), side: 'bloom' }, { midRun: true });
  assert.match(bloom.root.querySelector('.war-squadron').textContent, /^Brood · 2 slots/);
  assert.equal(bloom.root.querySelectorAll('.squad-row').length, 1);
  bloom.root.querySelector('.squad-pick').click();
  const fed = bloom.root.querySelector('#squad-detail').querySelectorAll('.hcard-buy');
  assert.ok(fed.length === 3 && fed.every((b) => b.getAttribute('aria-disabled') === 'true' && b.textContent === 'Between runs'));
  fed[0].click();
  assert.deepEqual(bloom.bought, [], 'nothing asked mid-run');
});
