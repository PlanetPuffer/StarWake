// Your squadron's picker (the war design, §3): the War tab's Squadron section, a toggle a pilot of your side within
// your rank's slots, and what a pilot of yours flies with you in their dossier.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeElement, installDom } from './domkit.js';

installDom();
const { createDock } = await import('../src/ui/dock.js');
const { mergeLoadouts, startingProgress } = await import('../src/sim/progress.js');
const { TUNING_DEFAULTS } = await import('../src/sim/tuning.js');
const { squadPicker, mateLines } = await import('../src/ui/squadmodel.js');
const { dossier } = await import('../src/ui/pilotsmodel.js');
const { toggleMate } = await import('../src/sim/campaign.js');
const { MATE_HABITS } = await import('../src/sim/squadron.js');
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

test("the War tab draws the picker; a click asks main.js to toggle the pilot, which it saves and refreshes", () => {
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
