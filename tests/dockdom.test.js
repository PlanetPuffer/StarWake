// The dock's DOM, driven through a stand-in (see domkit.js): the Encounters tab's tiles, scroll rules, variant bar and
// phase stepper, its note with no WebGL, and the run so far counted mid-run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FakeElement, installDom } from './domkit.js';

installDom();
const { createDock } = await import('../src/ui/dock.js');
const { mergeLoadouts, startingProgress } = await import('../src/sim/progress.js');
const { TUNING_DEFAULTS } = await import('../src/sim/tuning.js');
const { encounterVariants } = await import('../src/sim/encountervariants.js');
const { createRun, runSoFar } = await import('../src/sim/run.js');
const { aboard: flownAboard, quiet } = await import('./landingkit.js');
const { KITS } = await import('../src/sim/kits.js');
const { mateShip } = await import('../src/sim/squadron.js');
const { SHIPS, chooseShip, mergeProgress } = await import('../src/sim/progress.js');
const { buyOwn, fixCapital, improveCapital } = await import('../src/sim/capitalstate.js');
const { focusKey } = await import('../src/ui/dockmodel.js');

const noop = () => {};
/** A dock open on `tab` with `defeated` (and `elites`, `sideDefeats`), between runs unless `midRun`; with its parts to hand. */
function openDock({ defeated = { dart: 12, carrier: 1, flak: 1 }, elites = {}, sideDefeats = {}, side = null, midRun = false, run = null, tab = 'encounters', more = {} } = {}) {
  const root = new FakeElement('aside');
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
  const progress = { ...startingProgress(1), defeated, elites, sideDefeats, side, ...more };
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun, tab, run });
  const q = (s) => root.querySelector(s);
  const pageTab = (id) => root.querySelectorAll('.enc-page-tab').find((b) => b.dataset.page === id);
  return {
    root, dock, progress, pageTab,
    body: q('.dock-body'), card: q('.enc-card'), bar: q('.enc-bar'), phases: q('.enc-phases'),
    tile: (id) => root.querySelectorAll('.enc-tile').find((t) => t.dataset.id === id),
    tiles: () => root.querySelectorAll('.enc-tile'),
    /** Show page `id`. */
    page: (id) => pageTab(id).click(),
  };
}

test('a locked tile is no button: it says what it is to a screen reader and gives nothing away', () => {
  const { tiles } = openDock();
  const locked = tiles().filter((t) => t.classList.contains('locked'));
  assert.ok(locked.length > 0);
  for (const t of locked) {
    assert.notEqual(t.tagName, 'BUTTON');
    assert.equal(t.dataset.act, undefined, 'a locked tile acts');
    assert.equal(t.dataset.id, undefined, 'a locked tile names its encounter');
    assert.equal(t.textContent, '???');
    assert.equal(t.getAttribute('aria-label'), 'Locked: not yet destroyed');
  }
});

test('a defeated tile reads its name and count in words, and says it opens the card', () => {
  const { tile, card, page } = openDock();
  assert.equal(tile('dart').getAttribute('aria-label'), 'Dart: destroyed 12 times');
  assert.ok(card.id, 'the card has no id');
  assert.equal(tile('dart').getAttribute('aria-controls'), card.id);
  page('bosses');
  assert.equal(tile('carrier').getAttribute('aria-label'), 'Carrier: destroyed once');
});

test("a tile click keeps the tiles' scroll; the card starts at its top only for a new entry", () => {
  const { body, card, tile, bar, page } = openDock({ elites: { dart: 1 } });
  body.scrollTop = 140;
  card.scrollTop = 60;
  tile('dart').click(); // the entry shown already
  assert.equal(body.scrollTop, 140, 'the tiles jumped');
  assert.equal(card.scrollTop, 60, 'the same entry went back to its top');
  bar.querySelector('[data-dir="1"]').click(); // a new variant: the same entry
  assert.equal(card.scrollTop, 60);
  page('bosses'); // another page: the same entry, still shown
  assert.equal(card.scrollTop, 60);
  tile('carrier').click();
  assert.equal(body.scrollTop, 140, 'the tiles jumped');
  assert.equal(card.scrollTop, 0, 'a new entry kept the last one\'s scroll');
});

test('the variant bar keeps one live label, outside its arrows, set only when it changes', () => {
  const { bar, tile, page } = openDock({ elites: { dart: 1 } }); // a dart with its elite: two variants
  assert.equal(bar.getAttribute('aria-live'), null, 'the whole bar is live');
  const live = bar.querySelectorAll('[aria-live="polite"]');
  assert.equal(live.length, 1);
  const label = live[0];
  assert.equal(label.querySelectorAll('button').length, 0, 'the arrows are read out with the label');
  assert.match(label.textContent, /^Dart · /);
  let writes = 0;
  const desc = Object.getOwnPropertyDescriptor(FakeElement.prototype, 'textContent');
  Object.defineProperty(label, 'textContent', { get: desc.get, set(v) { writes++; desc.set.call(this, v); } });
  tile('dart').click(); // a redraw that changes nothing
  assert.equal(writes, 0, 'the label was written again unchanged');
  bar.querySelector('[data-dir="1"]').click();
  assert.equal(writes, 1);
  assert.equal(bar.querySelectorAll('[aria-live="polite"]')[0], label, 'the label was rebuilt');
  page('bosses');
  assert.equal(writes, 1, 'another page announced the same entry');
  tile('carrier').click(); // choosing a tile announces its entry
  assert.match(label.textContent, /^Carrier/);
});

test("a boss's phase stepper: its three phases, the one shown pressed, back to the first on a new entry; none for anything else", () => {
  const { phases, tile, page } = openDock();
  const pressed = () => phases.querySelectorAll('button').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.phase);
  assert.equal(phases.children.length, 0, 'a dart has a phase stepper');
  page('bosses');
  tile('carrier').click();
  assert.deepEqual(phases.querySelectorAll('button').map((b) => b.dataset.phase), ['1', '2', '3']);
  assert.deepEqual(pressed(), ['1']);
  phases.querySelector('[data-phase="3"]').click();
  assert.deepEqual(pressed(), ['3']);
  page('compact');
  tile('dart').click();
  assert.equal(phases.children.length, 0);
  page('bosses');
  tile('carrier').click();
  assert.deepEqual(pressed(), ['1'], 'a new entry kept the last phase');
});

test('with no WebGL the Encounters pane says its show cannot be drawn, not a ship view', () => {
  const { root } = openDock();
  assert.equal(root.querySelector('.dock-pane-note').textContent, 'Encounter view unavailable: this browser has no WebGL.');
});

test('mid-run the tab counts the run so far with the banked record, which it is handed apart', () => {
  const run = { defeated: { dart: 3, silo: 2 }, elites: { dart: 1 }, sideDefeats: { compact: { dart: 2 } }, battlesWon: {} };
  const { tile, root, progress, page } = openDock({ defeated: { dart: 12 }, sideDefeats: { compact: { dart: 4 } }, midRun: true, run, tab: 'loadout' });
  root.querySelector('[data-tab="encounters"]').click(); // the pause screen opens on the loadout
  assert.equal(tile('dart').getAttribute('aria-label'), 'Dart: destroyed 15 times, the Compact’s 6 times');
  assert.match(root.querySelector('.enc-count').textContent, /^2 \//);
  assert.ok(root.querySelector('.enc-elite'), "the run's elite is not counted");
  assert.match(root.querySelector('[aria-live="polite"]').textContent, new RegExp(`of ${encounterVariants('dart', run.elites, 'compact').length}$`));
  page('ground');
  assert.equal(tile('silo').getAttribute('aria-label'), 'Silo: destroyed 2 times');
  assert.deepEqual([progress.defeated, progress.sideDefeats], [{ dart: 12 }, { compact: { dart: 4 } }], 'the banked record changed');
});

test('the page rail: a button per page, grouped by who they are to you, the one shown pressed, each controlling the page and saying how much of it is met', () => {
  const { root, pageTab, page } = openDock();
  const tabs = root.querySelectorAll('.enc-page-tab');
  assert.deepEqual(tabs.map((b) => b.dataset.page), ['compact', 'hegemony', 'rogue', 'bloom', 'compact-pilots', 'hegemony-pilots', 'satellites', 'ground', 'ground-war', 'guards', 'bosses', 'capital-ships', 'cruisers']);
  assert.deepEqual(root.querySelectorAll('.enc-group').map((h) => h.textContent), ['You fight', 'Pilots', 'Big game'], 'unaligned: no side of yours');
  assert.ok(tabs.every((b) => b.tagName === 'BUTTON' && b.getAttribute('aria-controls') === root.querySelector('.enc-page').id));
  assert.equal(root.querySelector('.enc-rail').getAttribute('aria-label'), 'Encounter pages');
  const pressed = () => root.querySelectorAll('.enc-page-tab').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.page);
  assert.deepEqual(pressed(), ['compact'], 'it opens on the first page with something met');
  assert.match(pageTab('bosses').getAttribute('aria-label'), /^Bosses: 1 of \d+ met$/);
  pageTab('bosses').focus();
  page('bosses');
  assert.deepEqual(pressed(), ['bosses']);
  assert.equal(document.activeElement, pageTab('bosses'), 'the redraw lost the focus');
});

test("a side's page opens with the side once met, and a shared type there is staged and counted as that side's", () => {
  const { root, tile, page, card } = openDock({ defeated: { dart: 12 }, sideDefeats: { hegemony: { dart: 5 } } });
  const intro = () => root.querySelector('.enc-intro');
  page('hegemony');
  assert.match(intro().textContent, /Corvane Hegemony/);
  assert.match(intro().textContent, /Beaten by the Compact/);
  assert.equal(tile('dart').querySelector('.enc-tile-side').textContent, 'Hegemony ×5');
  tile('dart').click();
  assert.equal(card.querySelector('.enc-destroyed').textContent, 'Destroyed ×12 · Hegemony ×5');
  assert.match(root.querySelector('[aria-live="polite"]').textContent, /^Dart · Hegemony/);
  page('compact');
  assert.equal(tile('dart').querySelector('.enc-tile-side'), null, 'no Compact darts down');
  tile('dart').click();
  assert.match(root.querySelector('[aria-live="polite"]').textContent, /^Dart · Compact/);
  assert.equal(card.querySelector('.enc-destroyed').textContent, 'Destroyed ×12');
  page('bloom');
  assert.equal(intro(), null, 'nothing of the Bloom met: nothing said');
  page('bosses');
  assert.equal(intro(), null, "a kind's page has no side");
});

test("a side's Pilots page: the rival's pilots on theirs, none on yours; each tile names their ship, and the chosen one is shown in it", () => {
  const { root, tile, page, card, bar, phases, pageTab, progress } = openDock({ side: 'compact', defeated: Object.fromEntries(Object.keys(KITS).map((r) => [r, 2])) });
  const pilotTiles = () => root.querySelectorAll('.enc-tile').filter((t) => t.dataset.act === 'pilot');
  const said = () => root.querySelector('[aria-live="polite"]').textContent;
  assert.equal(pilotTiles().length, 0, "the pilots show on a roster's page");
  assert.equal(pageTab('hegemony-pilots').getAttribute('aria-label'), 'Hegemony pilots');
  assert.equal(pageTab('hegemony-pilots').querySelector('.enc-page-met'), null, 'the pilots are counted as a catalogue');
  page('compact-pilots');
  assert.equal(pilotTiles().length, 0, "your own side's pilots in the Encounters tab");
  assert.match(root.querySelector('.enc-page').textContent, /War tab/);
  page('hegemony-pilots');
  const theirs = progress.war.campaign.rosters.hegemony;
  assert.deepEqual(pilotTiles().map((t) => t.dataset.id), theirs.map((p) => `pilot:${p.id}`));
  assert.equal(root.querySelectorAll('.enc-tile').length, theirs.length, 'a roster tile on the Pilots page');
  const grid = root.querySelector('.enc-tiles'); // straight under the count line, with no section heading to space it
  assert.equal(grid.parentElement, root.querySelector('.enc-page'));
  assert.match(readFileSync(new URL('../src/index.template.html', import.meta.url), 'utf8'), /^\.enc-page > \.enc-tiles \{ margin-top: 16px; \}$/m);
  const shipOf = (p) => SHIPS[mateShip(p)].name;
  assert.deepEqual(pilotTiles().map((t) => t.querySelector('.enc-tile-ship').textContent), theirs.map(shipOf));
  // Their page opens on the first of them: the pane is never left on some other enemy.
  assert.equal(tile(`pilot:${theirs[0].id}`).getAttribute('aria-pressed'), 'true');
  assert.equal(said(), `${theirs[0].callsign} · ${shipOf(theirs[0])}`);
  const p = theirs[3];
  tile(`pilot:${p.id}`).click();
  assert.equal(tile(`pilot:${p.id}`).getAttribute('aria-pressed'), 'true');
  assert.equal(tile(`pilot:${theirs[0].id}`).getAttribute('aria-pressed'), 'false');
  assert.match(card.textContent, new RegExp(p.callsign));
  assert.equal(said(), `${p.callsign} · ${shipOf(p)}`);
  assert.ok(bar.querySelectorAll('.enc-step').every((b) => b.hidden), 'a pilot has one ship: no variants to step through');
  assert.equal(phases.children.length, 0);
  page('compact');
  assert.doesNotMatch(card.textContent, new RegExp(p.callsign), "a roster page's chosen entry, not the dossier, in the pane");
  assert.doesNotMatch(said(), new RegExp(p.callsign));
  page('hegemony-pilots');
  assert.match(card.textContent, new RegExp(p.callsign), 'back on their page, the dossier again');
  assert.equal(said(), `${p.callsign} · ${shipOf(p)}`);
  page('compact');
  root.querySelectorAll('.enc-tile').find((t) => t.dataset.act === 'entry').click();
  page('hegemony-pilots');
  assert.equal(said(), `${p.callsign} · ${shipOf(p)}`, 'an entry chosen elsewhere leaves the pilot chosen');
});

test("a rival's ship is shown whether or not you have met its type, or anything at all", () => {
  const { root, page, card, progress } = openDock({ side: 'compact', defeated: {} });
  const p = progress.war.campaign.rosters.hegemony[0];
  page('hegemony-pilots');
  assert.match(card.textContent, new RegExp(p.callsign));
  assert.equal(root.querySelector('[aria-live="polite"]').textContent, `${p.callsign} · ${SHIPS[mateShip(p)].name}`);
});

test('flying for no side, a Pilots page says why it is empty and leaves the entry shown', () => {
  const { root, page, card } = openDock({ defeated: { carrier: 1 } });
  const bar = () => root.querySelector('[aria-live="polite"]').textContent;
  const before = bar();
  page('hegemony-pilots');
  assert.match(root.querySelector('.enc-page').textContent, /Fly for a side at war/);
  assert.equal(root.querySelectorAll('.enc-tile').length, 0);
  assert.equal(bar(), before);
  assert.ok(card.querySelector('.enc-destroyed'), 'the entry\'s card');
});

test('the page shown is a region named by its title', () => {
  const { root, page } = openDock();
  const shown = () => root.querySelector('.enc-page');
  assert.deepEqual([shown().getAttribute('role'), shown().getAttribute('aria-label')], ['region', 'Compact']);
  page('capital-ships');
  assert.equal(shown().getAttribute('aria-label'), 'Capital ships');
});

test("the Shop pane's mastery panel: three ranks of two perk toggles, the chosen pressed, the unreached disabled; a click chooses", () => {
  const root = new FakeElement('aside');
  const chosen = [];
  const dock = createDock(root, {
    tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop,
    onChoosePerk: (...args) => chosen.push(args),
  });
  const progress = { ...startingProgress(1), mastery: { wayfarer: { points: 14, perks: ['a'] } } };
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun: false, tab: 'shop', run: null });
  const panel = root.querySelector('.dock-sheet').querySelector('.mastery');
  assert.ok(panel, 'under the pane sheet');
  assert.equal(panel.querySelector('.mastery-text').textContent, 'Rank 1 · 14 / 30 mastery');
  const ranks = panel.querySelectorAll('.mastery-rank');
  assert.equal(ranks.length, 3);
  const toggles = (r) => ranks[r].querySelectorAll('button');
  assert.deepEqual(toggles(0).map((b) => [b.getAttribute('aria-pressed'), b.disabled]), [['true', false], ['false', false]]);
  assert.deepEqual(toggles(1).map((b) => b.disabled), [true, true], 'rank 2 not reached');
  assert.match(ranks[1].querySelector('.mastery-rank-name').textContent, /At 30 mastery/);
  toggles(0)[1].click();
  toggles(0)[0].click();
  assert.deepEqual(chosen, [['wayfarer', 1, 'b']], 'the one chosen already asks nothing');
  assert.ok(root.querySelector('.shop-band').querySelector('.mastery'), "the narrow window's band has it too");
});

test('the reset prompt says the encounters, the log and mastery are kept', () => {
  const { root } = openDock({ tab: 'shop' });
  root.querySelector('[data-act="reset"]').click();
  assert.equal(root.querySelector('.dock-confirm').textContent, "Really reset? Credits, ships, upgrades (your squadron's too) and what you built at Cairn all go. Encounters, the log, mastery, your side and standing, and your pilots' experience, are kept.");
});

test("a sheet bar shows a cut only where a perk takes the number below the ship's base", () => {
  const cuts = (mastery) => {
    const root = new FakeElement('aside');
    const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
    const progress = { ...startingProgress(1), mastery };
    dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun: false, tab: 'shop', run: null });
    return root.querySelector('.dock-sheet').querySelectorAll('.sheet-row')
      .filter((row) => row.querySelector('.bar-cut')).map((row) => row.querySelector('.sheet-label').textContent);
  };
  assert.deepEqual(cuts({}), [], 'no perk, no cut');
  assert.deepEqual(cuts({ wayfarer: { points: 10, perks: ['b'] } }), ['Hull'], 'Trim takes 10% off the hull');
});

test("the Switch side dialog's card switches sides: it asks main.js, which saves and refreshes", () => {
  const root = new FakeElement('aside');
  const chosen = [];
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChooseSide: (id) => chosen.push(id), onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
  const progress = { ...startingProgress(1), side: 'compact' };
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun: false, tab: 'shop' });
  assert.equal(root.querySelector('.side-dialog').hidden, true, 'closed until asked for');
  root.querySelector('.dock-switch').click();
  assert.equal(root.querySelector('.side-dialog').hidden, false);
  const buy = (key) => root.querySelector('.side-dialog').querySelectorAll('.hcard-buy').find((b) => b.dataset.key === key);
  assert.equal(buy('side:compact').disabled, true, 'the side you fly for');
  assert.equal(buy('side:hegemony').textContent, 'Fly for');
  const card = buy('side:compact').parentElement, other = buy('side:hegemony').parentElement;
  buy('side:hegemony').click();
  assert.deepEqual(chosen, ['hegemony']);
  assert.ok(card.querySelectorAll('.card-level').some((e) => e.textContent === 'Recruit · 0 standing · Corporal at 10'), 'the standing shows on its card');
  assert.match(other.querySelector('.card-war').textContent, /^Switching keeps the war: you fight it from the Hegemony's end, where the line stands at the middle\.$/, 'the switch says what it does to the war');
  assert.equal(card.querySelector('.card-war'), null, 'the side you fly for says nothing of it');
});

/** A dock with a gunship owned besides the Wayfarer (the hangar's selected ship), open mid-run on the Loadout tab flying `ship`. */
function openFlying(ship, { aboard = false, carrying = [] } = {}) {
  const root = new FakeElement('aside');
  const picks = [];
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: () => picks.push('resume'), onLoadout: (l) => picks.push(l) });
  const base = { ...startingProgress(1), side: 'compact', stock: { decoy: 4 } };
  const progress = { ...base, fleet: { ...base.fleet, gunship: { tracks: base.fleet.wayfarer.tracks, secondarySlots: 2, moduleSlots: 1 } }, items: { ...base.items, scatter: 1 } };
  const loadouts = { wayfarer: { primary: { id: 'pulse', level: 1 } }, gunship: { primary: { id: 'scatter', level: 1 }, secondarySlots: 2 } };
  dock.open({ progress, loadouts, ship, midRun: true, aboard, tab: 'loadout', carrying, run: runSoFar(createRun(1, [], ship, 'compact'), quiet()) });
  return { root, dock, picks };
}

test('mid-run the Loadout tab is the ship the run flies, not the hangar\'s selected one, and a pick changes its loadout', () => {
  const { root, picks } = openFlying('gunship');
  assert.equal(root.querySelector('.dock-band').querySelector('.sheet-name').textContent, 'Gunship');
  assert.equal(root.querySelectorAll('.dock-pin').filter((b) => b.dataset.group === 'secondary').length, 2, "the gunship's two secondary slots");
  const pulse = root.querySelectorAll('.choice').find((c) => c.dataset.act === 'pick' && c.dataset.group === 'primary' && c.dataset.id === 'pulse');
  pulse.click();
  assert.deepEqual([picks.at(-1).primary, picks.at(-1).secondarySlots], [{ id: 'pulse', level: 1 }, 2], "the gunship's loadout, picked");
  assert.match(root.querySelector('.dock-note').textContent, /this run/i);
});

test('aboard, the consumable kinds can be changed as between runs, each showing what is carried; Back to the bay resumes', () => {
  const { root, picks } = openFlying('wayfarer', { aboard: true, carrying: [] });
  const kinds = root.querySelectorAll('.card').filter((c) => c.dataset.act === 'slot' && c.dataset.group === 'consumable');
  assert.ok(kinds.length > 0 && kinds.every((k) => !k.disabled), 'the kind slots are open aboard');
  kinds[0].click();
  root.querySelectorAll('.choice').find((c) => c.dataset.act === 'pick' && c.dataset.group === 'consumable' && c.dataset.id === 'decoy').click();
  assert.deepEqual(picks.at(-1).consumables, ['decoy', null, null, null]);
  assert.match(root.querySelector('.dock-note').textContent, /Rearm/);
  const back = root.querySelector('.dock-launch');
  assert.equal(back.textContent, 'Back to the bay');
  back.click();
  assert.equal(picks.at(-1), 'resume');
  const paused = openFlying('wayfarer');
  assert.ok(paused.root.querySelectorAll('.card').filter((c) => c.dataset.act === 'slot' && c.dataset.group === 'consumable').every((k) => k.disabled), 'from the pause screen they stay fixed');
});

test("the Loadout tab has the flown side's ability slot: its pin, its owned abilities and Empty; a pick is saved for that side", () => {
  const root = new FakeElement('aside');
  const saved = [];
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: (l) => saved.push(l) });
  const progress = { ...startingProgress(1), side: 'hegemony', items: { ...startingProgress(1).items, armoursurge: 2, arcburst: 1 } };
  const loadouts = mergeLoadouts({ wayfarer: { abilities: { compact: { id: 'arcburst', level: 1 } } } }, null, progress);
  dock.open({ progress, loadouts, midRun: false, tab: 'loadout' });
  const pin = root.querySelectorAll('.dock-pin').find((b) => b.dataset.group === 'ability');
  assert.ok(pin, 'the slot has its pin');
  pin.click();
  const cards = root.querySelectorAll('.choice').filter((c) => c.dataset.act === 'pick' && c.dataset.group === 'ability');
  assert.deepEqual(cards.map((c) => c.dataset.id), ['armoursurge', ''], "the Hegemony's owned one and Empty; not the Compact's");
  cards[0].click();
  assert.deepEqual(saved.at(-1).abilities, { compact: { id: 'arcburst', level: 1 }, hegemony: { id: 'armoursurge', level: 1 }, bloom: null, none: null });
  root.querySelectorAll('.choice').find((c) => c.dataset.id === 'armoursurge').click();
  assert.equal(saved.length, 1, 'fitted already: nothing asked');
});

// The War tab (the war design, §4): the one home for the war.
test('the War tab: a rail of its pages; the Front: the front map at full size, the campaign, both rosters whose tiles open dossiers', () => {
  for (const midRun of [false, true]) {
    const root = new FakeElement('aside');
    const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
    const progress = { ...startingProgress(1), side: 'compact' };
    dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun, tab: 'war' });
    const map = root.querySelector('.war-map');
    assert.ok(map, 'the map is drawn');
    assert.equal(map.querySelector('svg').getAttribute('aria-hidden'), 'true');
    assert.match(map.querySelector('.sr-only').textContent, /^Front map of /);
    assert.equal(root.querySelector('.dock-pane').hidden, true, 'the map takes the whole width: no preview pane');
    assert.match(root.querySelector('.war-standing').textContent, /^Campaign 1 · 0 runs · line at the middle$/);
    const pages = root.querySelectorAll('.war-page');
    assert.deepEqual(pages.map((b) => b.dataset.page), ['front', 'squadron'], 'a rail: the Front and your Squadron');
    assert.equal(root.querySelector('.war-rail').getAttribute('aria-label'), 'War pages');
    assert.equal(pages[0].getAttribute('aria-pressed'), 'true', 'the Front first');
    assert.equal(root.querySelector('.war-squadron'), null, 'the squadron has its own page');
    assert.equal(root.querySelectorAll('.war-roster').length, 2);
    const tiles = root.querySelectorAll('.war-pilot');
    assert.equal(tiles.length, 16);
    assert.ok(tiles.every((t) => t.tagName === 'BUTTON' && t.getAttribute('aria-label')));
    assert.equal(root.querySelector('.war-dossier'), null, 'no dossier until a pilot is chosen');
    tiles[9].click();
    assert.equal(root.querySelectorAll('.war-pilot')[9].getAttribute('aria-pressed'), 'true');
    const p = progress.war.campaign.rosters.hegemony[1];
    assert.match(root.querySelector('.war-dossier').textContent, new RegExp(p.callsign));
  }
});

test("the War tab's map marks where the line stood before the last run, still, and shows the ship you fly", () => {
  const { root } = openDock({ side: 'compact', tab: 'war', more: (({ war }) => ({ war: { ...war, campaign: { ...war.campaign, line: 12, runs: 2, path: [5, 12] } } }))(startingProgress(1)) });
  assert.ok(root.querySelector('.war-map-was'), 'where it stood is marked');
  assert.equal(root.querySelector('.war-map').querySelectorAll('.war-map-you').length, 1);
  assert.equal(root.querySelector('.front-line'), null, 'nothing on it slides');
});

test('the Shop has no War card and no side cards: the war lives in its own tab, the sides in the head', () => {
  const root = new FakeElement('aside');
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
  const progress = { ...startingProgress(1), side: 'compact' };
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun: false, tab: 'shop' });
  const titles = root.querySelectorAll('.dock-section').map((s) => s.children[0].textContent);
  assert.ok(!titles.includes('Side') && !titles.includes('War'), JSON.stringify(titles));
  assert.equal(root.querySelector('.war-map'), null);
});

// ---- The Shop by category (the dock redesign) ----

/** A dock open on the Shop flying for `side` with `credits`, and its parts. */
function openShop({ side = 'compact', credits = 3000, midRun = false, onBuy = noop } = {}) {
  const root = new FakeElement('aside');
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy, onChooseShip: noop, onChooseSide: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
  const progress = { ...startingProgress(1), side, credits };
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun, tab: midRun ? 'loadout' : 'shop' });
  const cat = (id) => root.querySelectorAll('.shop-cat').find((b) => b.dataset.cat === id);
  const rows = () => root.querySelectorAll('.shop-row');
  const row = (key) => rows().find((r) => r.querySelector('.shop-pick').dataset.pick === key);
  return { root, dock, cat, rows, row, detail: root.querySelector('.shop-detail') };
}

test('the Shop opens on your side\'s category: a rail of categories, one pressed, and only that one\'s rows', () => {
  const { root, cat, rows } = openShop();
  assert.deepEqual(root.querySelectorAll('.shop-cat').map((b) => b.dataset.cat), ['side', 'ships', 'upgrades', 'weapons', 'defence', 'consumables']);
  assert.equal(cat('side').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(root.querySelectorAll('.shop-group').map((h) => h.textContent), ['Your side', 'Your ship', 'Arsenal']);
  assert.ok(rows().length > 0 && rows().every((r) => /^item:|^ship:shepherd$/.test(r.querySelector('.shop-pick').dataset.pick)), 'only gear, abilities and the side\'s ship');
  assert.ok(root.querySelector('.rank-track'), 'the rank track over them');
  cat('weapons').click();
  assert.equal(cat('weapons').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(root.querySelector('.shop-list').querySelectorAll('.dock-section').map((sec) => sec.children[0].textContent), ['Primaries', 'Secondaries']);
  assert.equal(root.querySelector('.rank-track'), null);
});

test("flying for the Compact the Shop lists none of the Hegemony's gear or abilities, in any category", () => {
  const { root, cat } = openShop();
  const seen = [];
  for (const b of root.querySelectorAll('.shop-cat')) {
    cat(b.dataset.cat).click();
    seen.push(...root.querySelectorAll('.shop-pick').map((p) => p.dataset.pick));
  }
  for (const k of ['item:massdriver', 'item:siegemortar', 'item:tractorclamp', 'item:armoursurge']) assert.ok(!seen.includes(k), k);
  for (const k of ['item:beamcarbine', 'item:arcburst']) assert.ok(seen.includes(k), k);
});

test('choosing a row tells it in the pane with the button that buys it; that button buys it', () => {
  const bought = [];
  const { cat, row, detail } = openShop({ onBuy: (p) => bought.push(p) });
  cat('weapons').click();
  assert.equal(detail.querySelector('.shop-detail-name').textContent, 'Pulse blasters', "the category's first row, told by default");
  row('item:scatter').querySelector('.shop-pick').click();
  assert.equal(row('item:scatter').querySelector('.shop-pick').getAttribute('aria-pressed'), 'true');
  assert.equal(detail.querySelector('.shop-detail-name').textContent, 'Scatter gun');
  assert.match(detail.querySelector('.card-matchup').textContent, /Strong vs/);
  detail.querySelector('.shop-detail-buy').click();
  assert.deepEqual(bought, [{ kind: 'unlock', id: 'scatter' }]);
});

test("the pane's ship sheet shows on Ships and Upgrades, where it is what is sold, and nowhere else", () => {
  const { root, cat } = openShop();
  const sheet = () => root.querySelector('.dock-sheet');
  assert.equal(sheet().hidden, true, 'on your side');
  cat('upgrades').click();
  assert.equal(sheet().hidden, false);
  cat('ships').click();
  assert.equal(sheet().hidden, false);
  cat('consumables').click();
  assert.equal(sheet().hidden, true);
});

test('the head shows your side and your standing; Switch side between runs only; Esc closes the dialog and leaves the dock open', () => {
  const { root } = openShop();
  assert.equal(root.querySelector('.dock-side-name').textContent, 'Meridian Compact');
  assert.equal(root.querySelector('.dock-side-rank').textContent, 'Recruit · 0 standing · Corporal at 10');
  assert.equal(root.querySelectorAll('.dock-swatch').length, 3);
  root.querySelector('.dock-switch').click();
  let stopped = false;
  root.querySelector('.side-dialog-close').dispatch('keydown', { key: 'Escape', stopPropagation: () => { stopped = true; } });
  assert.equal(root.querySelector('.side-dialog').hidden, true);
  assert.ok(stopped, 'the key goes no further, so the dock stays open');
  assert.equal(openShop({ midRun: true }).root.querySelector('.dock-switch'), null, 'mid-run: no switch');
  assert.equal(openShop({ side: null }).root.querySelector('.dock-switch').textContent, 'Choose a side');
});


// ---- The Loadout: the chosen slot's choices beside the blueprint (the dock redesign) ----

/** A dock open on the Loadout, owning `items`, and its parts. */
function openLoadout({ items = { pulse: 2, scatter: 1, rail: 1, seeker: 1, standard: 1, cloak: 1 }, midRun = false } = {}) {
  const root = new FakeElement('aside');
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChooseSide: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
  const progress = { ...startingProgress(1), side: 'compact', items };
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun, tab: 'loadout' });
  const side = () => root.querySelector('.loadout-side');
  const choices = () => side().querySelectorAll('.choice');
  return { root, dock, side, choices, pin: (group, index = 0) => root.querySelectorAll('.dock-pin').find((p) => p.dataset.group === group && p.dataset.index === String(index)) };
}

test("the Loadout's chosen slot shows its choices beside the blueprint, not under it: each owned item with its numbers, the fitted one marked", () => {
  const { root, side, choices } = openLoadout();
  assert.ok(root.querySelector('.loadout-main').querySelector('.dock-blueprint'), 'the blueprint on the left');
  assert.ok(side(), 'a column beside it');
  assert.equal(side().querySelector('.dock-section').children[0].textContent, 'Primary · left mouse');
  assert.deepEqual(choices().map((c) => c.dataset.id), ['pulse', 'scatter', 'rail']);
  assert.deepEqual(choices().map((c) => c.getAttribute('aria-pressed')), ['true', 'false', 'false']);
  assert.ok(choices()[0].querySelector('.choice-fitted'), 'the fitted one says so');
  for (const c of choices()) assert.ok(c.querySelector('.choice-stats').querySelectorAll('.choice-stat').length >= 2, `${c.dataset.id}: its numbers`);
  assert.ok(root.querySelector('.loadout-main').querySelector('.consumable-kinds'), 'the consumables row stays under the blueprint');
});

test('a pin chosen on the blueprint fills the side column with that slot; a choice fits it', () => {
  const picks = [];
  const root = new FakeElement('aside');
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChooseSide: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: (l) => picks.push(l) });
  const progress = { ...startingProgress(1), items: { pulse: 1, scatter: 1, seeker: 1, standard: 1, nova: 1, cloak: 1 } };
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun: false, tab: 'loadout' });
  root.querySelectorAll('.dock-pin').find((p) => p.dataset.group === 'shield').click();
  const side = root.querySelector('.loadout-side');
  assert.equal(side.querySelector('.dock-section').children[0].textContent, 'Shield');
  side.querySelectorAll('.choice').find((c) => c.dataset.id === 'nova').click();
  assert.equal(picks.at(-1).shield.id, 'nova');
});

test('between runs the side column links to the Shop category that sells for the slot; mid-run, with the Shop closed, it does not', () => {
  const { root, side } = openLoadout();
  const link = side().querySelector('.loadout-shop');
  assert.equal(link.textContent, 'Get more in the Shop');
  link.click();
  assert.equal(root.querySelector('.dock-tab[aria-selected="true"]').dataset.tab, 'shop');
  assert.equal(root.querySelector('.shop-cat[aria-pressed="true"]').dataset.cat, 'weapons');
  assert.equal(openLoadout({ midRun: true }).side().querySelector('.loadout-shop'), null);
});

test('flying for a side, the Encounters tab opens on the first side you fight, your own side last in the rail', () => {
  const { root } = openDock({ defeated: {}, side: 'compact' });
  const pressed = root.querySelectorAll('.enc-page-tab').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.page);
  assert.deepEqual(pressed, ['hegemony']);
  assert.deepEqual(root.querySelectorAll('.enc-group').map((h) => h.textContent), ['You fight', 'Pilots', 'Big game', 'Your side']);
});


// ---- The redesign's review fixes ----

test("the Ships row pressed is always the ship viewed: after a reopen, a purchase or a change of ship, the pane and the sheet agree", () => {
  const { root, dock, cat } = openShop({ credits: 99999 });
  cat('ships').click();
  const pressedShip = () => root.querySelectorAll('.shop-pick').find((p) => p.getAttribute('aria-pressed') === 'true').dataset.pick;
  root.querySelectorAll('.shop-pick').find((p) => p.dataset.pick === 'ship:interceptor').click();
  assert.equal(pressedShip(), 'ship:interceptor');
  const progress = { ...startingProgress(1), side: 'compact', credits: 99999 };
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun: false, tab: 'shop' });
  assert.equal(pressedShip(), 'ship:wayfarer', 'reopened: the flown ship is viewed, and pressed');
  assert.equal(root.querySelector('.shop-detail-name').textContent, 'Wayfarer');
});

test('focus stays on the button pressed: a row\'s buy, the pane\'s buy, and a row\'s chooser are told apart', () => {
  assert.notEqual(focusKey({ act: 'card', pick: 'item:pulse' }), focusKey({ act: 'buy', key: 'item:pulse' }));
  assert.notEqual(focusKey({ act: 'buy', key: 'item:pulse', at: 'detail' }), focusKey({ act: 'buy', key: 'item:pulse' }));
  assert.equal(focusKey({ act: 'buy', key: 'ship:gunship', at: 'detail' }), focusKey({ act: 'loadout-ships', key: 'ship:gunship', at: 'detail' }), 'Buy turning into Choose in Loadout in the pane keeps it');
});

test('the Encounters tab opens on the first side you fight that you have met, not your own side\'s page', () => {
  const { root } = openDock({ defeated: { dart: 3 }, side: 'compact' });
  const pressed = root.querySelectorAll('.enc-page-tab').filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.dataset.page);
  assert.deepEqual(pressed, ['hegemony']);
});

test('choosing a side sends the focus back to Switch side; the Shop link puts it on the category it opened', () => {
  const { root } = openShop();
  root.querySelector('.dock-switch').click();
  root.querySelector('.side-dialog').querySelectorAll('.hcard-buy').find((b) => b.dataset.key === 'side:hegemony').click();
  assert.equal(document.activeElement, root.querySelector('.dock-switch'));
  const l = openLoadout();
  l.side().querySelector('.loadout-shop').click();
  assert.equal(document.activeElement, l.root.querySelector('.shop-cat[aria-pressed="true"]'));
});

test('while the Switch side dialog is open, the dock behind it is inert, and Tab stays in the dialog', () => {
  const { root } = openShop();
  root.querySelector('.dock-switch').click();
  for (const part of ['.dock-head', '.dock-main', '.dock-foot']) assert.ok(root.querySelector(part).hasAttribute('inert'), part);
  const dialog = root.querySelector('.side-dialog');
  const buttons = dialog.querySelectorAll('button').filter((b) => !b.disabled);
  buttons.at(-1).focus();
  dialog.dispatch('keydown', { key: 'Tab', shiftKey: false });
  assert.equal(document.activeElement, buttons[0], 'Tab past the last wraps to the first');
  buttons[0].focus();
  dialog.dispatch('keydown', { key: 'Tab', shiftKey: true });
  assert.equal(document.activeElement, buttons.at(-1), 'Shift+Tab before the first wraps to the last');
  dialog.querySelector('.side-dialog-close').click();
  assert.ok(!root.querySelector('.dock-foot').hasAttribute('inert'), 'closed: the dock is live again');
});

test('a Loadout choice is a button with a short name and its numbers as its description, not a list inside a button', () => {
  const { choices } = openLoadout();
  const pulse = choices()[0];
  assert.equal(pulse.getAttribute('aria-label'), 'Pulse blasters, level 2, fitted');
  const stats = document.getElementById?.(pulse.getAttribute('aria-describedby')) ?? pulse.querySelector('.choice-stats');
  assert.ok(stats && stats.querySelectorAll('.choice-stat').length >= 2);
  assert.equal(pulse.querySelector('dl'), null);
  assert.match(pulse.querySelector('.choice-fitted').textContent, /^Fitted · Level 2$/);
});

// The Bloom's abilities (the creature expansion, PR 4b) give it a Side category before its gear does: its ability slot
// lists the Bloom's owned abilities and links there.
test("flying for the Bloom, the ability slot lists its owned abilities and links to the Shop's Side category", () => {
  const open = (side, items = {}) => {
    const root = new FakeElement('aside');
    const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChooseSide: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
    const progress = { ...startingProgress(1), side, items: { ...startingProgress(1).items, ...items } };
    dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun: false, tab: 'loadout' });
    root.querySelectorAll('.dock-pin').find((p) => p.dataset.group === 'ability').click();
    return root;
  };
  const bloom = open('bloom', { launchrider: 1, callshoal: 2, arcburst: 1 });
  const side = bloom.querySelector('.loadout-side');
  assert.deepEqual(side.querySelectorAll('.choice').map((c) => c.dataset.id).filter(Boolean), ['launchrider', 'callshoal'], "the Bloom's own, owned");
  side.querySelector('.loadout-shop').click();
  assert.equal(bloom.querySelector('.shop-cat[aria-pressed="true"]').dataset.cat, 'side');
});

// The Saves dialog (save slots kept by serve.mjs; see main.js `saves`).
function openSaves({ saves, midRun = false } = {}) {
  const root = new FakeElement('aside');
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChooseSide: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop, saves });
  const progress = { ...startingProgress(1), side: 'compact' };
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun, tab: 'shop' });
  return root;
}
const tick = () => new Promise((r) => setTimeout(r, 0));
const slot = (id, name) => ({ id, name, savedAt: 1700000000000, credits: 5, best: 9, side: 'compact', ships: 1 });

test('the Saves button exists only with a save server, and only between runs', () => {
  assert.equal(openSaves().querySelector('.dock-saves'), null, 'no server (the published build)');
  const saves = { list: async () => ({ ok: true, saves: [] }) };
  assert.ok(openSaves({ saves }).querySelector('.dock-saves'));
  assert.equal(openSaves({ saves, midRun: true }).querySelector('.dock-saves'), null, 'mid-run');
});

test('Load and Overwrite ask first, and No changes nothing; Yes runs the action', async () => {
  const calls = [];
  const saves = {
    list: async () => ({ ok: true, saves: [slot('a', 'Alpha'), { id: 'bad', unreadable: true, message: 'broken' }, slot('autosave', 'Autosave')] }),
    load: async (id) => { calls.push(['load', id]); return { ok: true }; },
    overwrite: async (id, name) => { calls.push(['over', id, name]); return { ok: true }; },
    create: async (name) => { calls.push(['new', name]); return { ok: true }; },
  };
  const root = openSaves({ saves });
  root.querySelector('.dock-saves').click();
  await tick();
  assert.ok(!root.querySelector('.saves-dialog').hidden);
  const rows = root.querySelectorAll('.saves-row');
  assert.equal(rows.length, 3);
  assert.equal(rows[1].querySelectorAll('button').length, 0, 'an unreadable file has nothing to press');
  assert.equal(rows[2].querySelector('.saves-over'), null, 'the Autosave is loaded, not overwritten by hand');
  root.querySelector('.saves-load').click();
  assert.deepEqual(calls, [], 'asked first');
  assert.match(root.querySelector('.saves-dialog').querySelector('.dock-confirm').textContent, /Replace your current game/);
  root.querySelector('.saves-no').click();
  assert.equal(root.querySelector('.saves-dialog').querySelector('.dock-confirm'), null);
  assert.deepEqual(calls, []);
  root.querySelector('.saves-over').click();
  assert.match(root.querySelector('.saves-dialog').querySelector('.dock-confirm').textContent, /over/);
  root.querySelector('.saves-yes').click();
  await tick();
  assert.deepEqual(calls, [['over', 'a', 'Alpha']]);
  assert.match(root.querySelector('.saves-note').textContent, /Saved over/);
  root.querySelector('.saves-load').click();
  root.querySelector('.saves-yes').click();
  await tick();
  assert.deepEqual(calls.at(-1), ['load', 'a']);
});

test('a refused save says why in the dialog and Esc closes only the dialog', async () => {
  const saves = { list: async () => ({ ok: true, saves: [] }), create: async () => ({ ok: false, message: 'A save with that name already exists.' }) };
  const root = openSaves({ saves });
  root.querySelector('.dock-saves').click();
  await tick();
  root.querySelector('.saves-create').click();
  await tick();
  assert.match(root.querySelector('.saves-note').textContent, /already exists/);
  let stopped = false;
  root.dispatch('keydown', { key: 'Escape', stopPropagation: () => { stopped = true; } });
  assert.ok(root.querySelector('.saves-dialog').hidden);
  assert.ok(stopped);
  assert.ok(!root.hidden, 'the dock stays');
});

/** The dock opened as main.js opens it mid-run: on the Loadout tab, aboard a real sim, with the run so far from `runSoFar`. */
function openMidRun(run, sim) {
  const root = new FakeElement('aside');
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
  const progress = { ...startingProgress(1), side: 'compact' };
  dock.open({ progress, loadouts: run.loadouts, ship: run.ship, midRun: true, aboard: true, tab: 'loadout', carrying: sim.player.consumables, run: runSoFar(run, sim) });
  return root;
}

test('the dock opens mid-run on the run so far the run builds, with and without a fleet battle won this run', () => {
  const { sim } = flownAboard('compact');
  const run = createRun(1, [], 'wayfarer', 'compact');
  assert.ok(openMidRun(run, sim).querySelector('.dock-band'), 'a fresh run');
  const won = { ...run, battlesWon: { hegemony: 2 } };
  assert.ok(openMidRun(won, sim).querySelector('.dock-band'), 'with battles won');
  assert.deepEqual(runSoFar(won, sim).battlesWon, { hegemony: 2 }, 'the battles won so far match the run own');
});

// ---- Choosing your ship in the Loadout (the owner, 2026-12-23) ----

/**
 * A dock between runs on `tab`, owning the Wayfarer, the Gunship (with its own loadout) and the Shepherd, a change of
 * ship answered as main.js answers it: the progress changed and handed back.
 */
function openShips({ side = 'compact', tab = 'loadout', midRun = false, aboard = false } = {}) {
  const root = new FakeElement('aside');
  const chosen = [];
  const base = { ...startingProgress(1), side };
  const { fleet } = mergeProgress({ side, fleet: { wayfarer: {}, gunship: { secondarySlots: 2 }, shepherd: {} } }, 1);
  let progress = { ...base, items: { ...base.items, scatter: 1 }, fleet };
  const loadouts = mergeLoadouts({ gunship: { primary: { id: 'scatter', level: 1 }, secondarySlots: 2 } }, null, progress);
  const dock = createDock(root, {
    tuning: TUNING_DEFAULTS, onBuy: noop, onChooseSide: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop,
    onChooseShip: (id) => { chosen.push(id); progress = chooseShip(progress, id); dock.refresh(progress, loadouts); },
  });
  dock.open({ progress, loadouts, midRun, aboard, tab, run: midRun ? runSoFar(createRun(1, [], 'wayfarer', side), quiet()) : null, carrying: midRun ? [] : null });
  const head = () => root.querySelector('.dock-band').querySelector('.sheet-head');
  const side_ = () => root.querySelector('.loadout-side');
  const ship = (id) => side_().querySelectorAll('.choice').find((c) => c.dataset.id === id);
  return { root, dock, chosen, head, side: side_, ship };
}

test("the Loadout sheet's heading is a button, as a pin is: pressed when chosen, naming what it does", () => {
  const { head, side } = openShips();
  assert.equal(head().tagName, 'BUTTON');
  assert.equal(head().textContent, 'WayfarerAll-rounder');
  assert.equal(head().getAttribute('aria-pressed'), 'false');
  assert.equal(head().getAttribute('aria-label'), 'Wayfarer, All-rounder: choose your ship');
  head().focus();
  head().click();
  assert.equal(head().getAttribute('aria-pressed'), 'true');
  assert.equal(side().querySelector('.dock-section').children[0].textContent, 'Your ship');
  assert.equal(document.activeElement, head(), 'the focus stays on it');
});

test('the ship chosen lists the ships you own in the side column; one picked is flown at once, with its own slots and loadout', () => {
  const { root, chosen, head, side, ship } = openShips();
  head().click();
  assert.deepEqual(side().querySelectorAll('.choice').map((c) => c.dataset.id), ['wayfarer', 'gunship', 'shepherd', 'unknown'], 'and the one nobody knows, last');
  assert.equal(ship('wayfarer').getAttribute('aria-pressed'), 'true');
  assert.equal(ship('wayfarer').querySelector('.choice-fitted').textContent, 'Flying');
  assert.equal(ship('wayfarer').getAttribute('aria-label'), 'Wayfarer, All-rounder, flying');
  assert.equal(ship('gunship').querySelector('.choice-fitted'), null);
  assert.ok(ship('gunship').querySelectorAll('.choice-stat').length > 0, 'the numbers that differ');
  ship('gunship').focus();
  ship('gunship').click();
  assert.deepEqual(chosen, ['gunship']);
  assert.equal(head().querySelector('.sheet-name').textContent, 'Gunship');
  assert.equal(head().getAttribute('aria-pressed'), 'true', 'the list stays');
  assert.equal(ship('gunship').querySelector('.choice-fitted').textContent, 'Flying');
  assert.equal(document.activeElement, ship('gunship'), 'the focus stays on the ship picked');
  const pins = root.querySelectorAll('.dock-pin');
  assert.equal(pins.filter((p) => p.dataset.group === 'secondary').length, 2, "the gunship's slots");
  assert.equal(pins.find((p) => p.dataset.group === 'primary').querySelector('.pin-name').textContent, 'Scatter gun', "the gunship's own loadout");
  ship('gunship').click();
  assert.deepEqual(chosen, ['gunship'], 'the one flown is not chosen again');
});

test('a side ship you may not fly now is listed, not to be picked, with why', () => {
  const { head, ship } = openShips({ side: 'hegemony' });
  head().click();
  assert.equal(ship('shepherd').disabled, true);
  assert.equal(ship('shepherd').querySelector('.choice-refused').textContent, 'Fly for the Compact to fly it');
  assert.equal(ship('shepherd').getAttribute('aria-label'), 'Shepherd, Drone carrier, Fly for the Compact to fly it');
});

test("the list of ships ends in the Shop's Ships page", () => {
  const { root, head, side } = openShips();
  head().click();
  const link = side().querySelector('.loadout-shop');
  assert.equal(link.textContent, 'Get more in the Shop');
  link.click();
  assert.equal(root.querySelector('.shop-cat[aria-pressed="true"]').dataset.cat, 'ships');
});

test('during a run, paused or aboard, the heading is no button', () => {
  for (const aboard of [false, true]) {
    const { head } = openShips({ midRun: true, aboard });
    assert.notEqual(head().tagName, 'BUTTON');
    assert.equal(head().dataset.act, undefined);
  }
});

test("the Shop sells only: an owned ship's button opens the Loadout with the ships listed, that ship under the focus", () => {
  const { root, chosen, side } = openShips({ tab: 'shop' });
  root.querySelectorAll('.shop-cat').find((c) => c.dataset.cat === 'ships').click();
  const link = root.querySelectorAll('.shop-row').map((r) => r.querySelector('.hcard-buy')).find((b) => b.dataset.key === 'ship:gunship');
  assert.equal(link.textContent, 'Choose in Loadout');
  link.click();
  assert.deepEqual(chosen, [], 'the Shop chooses nothing');
  assert.equal(root.querySelector('.dock-tab[aria-selected="true"]').dataset.tab, 'loadout');
  assert.equal(side().querySelector('.dock-section').children[0].textContent, 'Your ship');
  assert.equal(document.activeElement, side().querySelectorAll('.choice').find((c) => c.dataset.id === 'gunship'));
});

test("a Shop button short of its price is refused as it is pressed, and keeps the focus; one at its most says nothing", () => {
  const root = new FakeElement('aside'), asked = [];
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: ({ id }) => { asked.push(id); progress = { ...progress, credits: 0 }; dock.refresh(progress, loadouts); }, onRefused: () => asked.push('refused'), onChooseShip: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
  let progress = { ...startingProgress(1), credits: 1e6 };
  const loadouts = mergeLoadouts(null, null, progress);
  dock.open({ progress, loadouts, midRun: false, tab: 'shop' });
  root.querySelectorAll('.shop-cat').find((c) => c.dataset.cat === 'upgrades').click();
  const buy = () => root.querySelectorAll('.shop-row').map((r) => r.querySelector('.hcard-buy')).find((b) => b.dataset.key === 'track:hull');
  buy().focus();
  buy().click();
  assert.equal(document.activeElement, buy(), 'the focus was dropped as the credits ran out');
  buy().click();
  assert.deepEqual(asked, ['hull', 'refused']);
  progress = { ...progress, credits: 1e6, fleet: { ...progress.fleet, [progress.ship]: { ...progress.fleet[progress.ship], tracks: { ...progress.fleet[progress.ship].tracks, hull: 5 } } } };
  dock.refresh(progress, loadouts);
  buy().click();
  assert.equal(asked.length, 2);
});

test("the side column keeps its scroll while what it lists is the same, and starts at its top for another", () => {
  const { root, head, side, ship } = openShips();
  head().click();
  side().scrollTop = 120;
  ship('shepherd').click(); // a redraw of the same list
  assert.equal(side().scrollTop, 120, 'the list jumped to its top');
  root.querySelectorAll('.dock-pin').find((p) => p.dataset.group === 'primary').click();
  assert.equal(side().scrollTop, 0, "a slot's choices kept the ships' scroll");
});

// ---- The Capital tab: your side's capital ship, whole or broken (the capital tab, §8) ----

/** A dock open on the Capital tab for a pilot of `side` whose ship has `broken` parts and `levels` of improvement, `won` wars, fixing and improving for real as main.js does. */
function openCapital({ side = 'compact', broken = [], levels = {}, won = 0, credits = 5000 } = {}) {
  const root = new FakeElement('aside'), fixed = [];
  let progress = mergeProgress({ ...startingProgress(1), side, credits, ...(side ? { capitals: { [side]: { broken, levels } }, warsWon: { [side]: won } } : {}) });
  const loadouts = mergeLoadouts(null, null, progress);
  const dock = createDock(root, {
    tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onChooseSide: noop, onChoosePerk: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop, onRefused: () => fixed.push('refused'),
    onFix(part) {
      fixed.push(part);
      const r = fixCapital(progress, part);
      if (!r.ok) return;
      progress = r.progress;
      dock.refresh(progress, loadouts);
    },
    onImprove(part) {
      const r = improveCapital(progress, part);
      if (!r.ok) return;
      progress = r.progress;
      dock.refresh(progress, loadouts);
    },
    onBuyOwn(id) {
      const r = buyOwn(progress, id);
      if (!r.ok) return;
      progress = r.progress;
      dock.refresh(progress, loadouts);
    },
  });
  dock.open({ progress, loadouts, midRun: false, tab: 'capital' });
  const q = (s) => root.querySelector(s), all = (s) => root.querySelectorAll(s);
  return { root, dock, fixed, q, all, states: () => all('.cap-part').map((b) => b.textContent), told: () => q('.cap-told'), credits: () => progress.credits };
}

test('the Capital tab names the ship and its four parts; the chosen one says what its improvement does, with the button that buys it', () => {
  const { q, all, states, told } = openCapital({ side: 'hegemony' });
  assert.equal(q('.cap-title').textContent, 'Bastion');
  assert.deepEqual(states(), ['BaysWhole', 'DefencesWhole', 'EnginesWhole', 'DecksWhole']);
  assert.deepEqual(all('.cap-part').map((b) => b.querySelectorAll('.cap-levels').length), [1, 1, 1, 1]);
  all('.cap-part')[1].click();
  assert.deepEqual(all('.cap-part').map((b) => b.getAttribute('aria-pressed')), ['false', 'true', 'false', 'false']);
  assert.equal(told().textContent, 'DefencesTwo shield plates stand out beside it and stop enemy fire until they break.Improve 5,000');
  assert.equal(all('.cap-buy').length, 3, 'and the two only it has');
  all('.cap-part')[3].click();
  assert.deepEqual(all('.cap-part').map((b) => b.getAttribute('aria-describedby')), [null, null, null, told().querySelector('p').id], 'its line is not read out with it');
});

test('a broken part is fixed for its price from the line under the ship, and keeps the focus; Fix all goes with two broken', () => {
  const { q, all, states, told, fixed, credits } = openCapital({ broken: ['bays', 'defences', 'decks'], credits: 2000 });
  assert.equal(q('.cap-title').textContent, 'MeridianClear two sectors and crews mend the bays.');
  assert.deepEqual(states(), ['BaysBroken', 'DefencesBroken', 'EnginesWhole', 'DecksBroken']);
  const every = q('.cap-buy.all');
  assert.deepEqual([every.textContent, every.getAttribute('aria-disabled')], ['Fix all 2,400', 'true'], 'short of credits');
  every.click();
  assert.deepEqual(fixed, ['refused'], 'pressed while short of it, it is refused aloud');
  fixed.length = 0;
  all('.cap-part')[1].click();
  assert.match(told().textContent, /^Defences.*Fix 800$/);
  told().querySelector('button').click();
  assert.deepEqual([fixed, credits()], [['defences'], 1200]);
  assert.deepEqual(states(), ['BaysBroken', 'DefencesWhole', 'EnginesWhole', 'DecksBroken']);
  assert.equal(document.activeElement.dataset.part, 'defences', 'the focus is lost with the button');
  assert.equal(q('.cap-buy.all').textContent, 'Fix all 1,600');
});

test('Fix all fixes everything at once', () => {
  const { q, all, states, credits } = openCapital({ side: 'hegemony', broken: ['engines', 'decks'] });
  q('.cap-buy.all').click();
  assert.deepEqual([credits(), all('.cap-buy').length, q('.cap-buy').textContent], [3400, 3, 'Improve 5,000']);
  assert.ok(states().every((s) => s.endsWith('Whole')));
});

test('an improvement is bought from the line under the ship, fills a bar and keeps the focus; the next wait for a war won', () => {
  const { q, all, states, told, credits } = openCapital({ credits: 16000, side: 'hegemony' }), bars = () => all('.cap-part')[2].querySelector('.cap-levels').children.map((b) => b.className);
  all('.cap-part')[2].click();
  assert.equal(told().textContent, 'EnginesIts guns, shields, bays and engines have a twentieth more hit points in a battle.Improve 5,000');
  assert.deepEqual(bars(), ['', '', '']);
  q('.cap-buy').click();
  assert.deepEqual([credits(), states()[2], bars()], [11000, 'EnginesImproved once', ['on', '', '']]);
  assert.equal(document.activeElement.dataset.part, 'engines', 'the focus is lost with the button');
  assert.equal(told().textContent, 'EnginesIt throws decoys that draw bombers off, twice a battle.Opens when you win a war for the Hegemony.Improve 10,000');
  assert.equal(q('.cap-buy').disabled, true);
  const won = openCapital({ side: 'hegemony', credits: 10000, levels: { engines: 2 }, won: 1 });
  won.all('.cap-part')[2].click();
  won.q('.cap-buy').click();
  assert.deepEqual([won.credits(), won.states()[2], won.told().querySelector('.cap-buy')], [0, 'EnginesFinished', null]);
  const short = openCapital({ credits: 4000 });
  assert.deepEqual([short.q('.cap-buy').getAttribute('aria-disabled'), short.q('.cap-buy').title], ['true', 'Not enough credits']);
});

test('the upgrades only this ship has: a row of their own, each with its words and price, bought once and then yours; the other sides have their own', () => {
  const { q, all, credits, told, fixed } = openCapital({ credits: 15000 }), row = () => all('.cap-up').map((b) => b.textContent);
  assert.equal(q('.cap-own').querySelector('h4').textContent, 'Only the Meridian has these');
  const says = ['ShelterNear the ship your shield comes back twice as fast.', 'Pull-backOnce a sector, as you would be shot down, it pulls you into a working bay with little hull left.'];
  assert.deepEqual(row(), says.map((s) => `${s}Buy 10,000`));
  const line = told().textContent;
  q('.cap-up.pullback').querySelector('.cap-buy').click();
  assert.deepEqual([credits(), row()], [5000, [`${says[0]}Buy 10,000`, `${says[1]}Yours`]]);
  assert.equal(document.activeElement.dataset.part, 'bays', 'the focus is lost with the button');
  assert.equal(told().textContent, line, 'the part chosen stays');
  q('.cap-up.shelter').querySelector('.cap-buy').click();
  assert.deepEqual([credits(), fixed], [5000, ['refused']], 'short of it');
  const bastion = openCapital({ side: 'hegemony' });
  assert.equal(bastion.q('.cap-own').querySelector('h4').textContent, 'Only the Bastion has these');
  assert.deepEqual(bastion.all('.cap-up').map((b) => b.textContent), ['FoundryEach landing gives you one free item you have room for, 90 seconds apart, three a sector.Buy 10,000', 'Bolt-on armourYou leave its bay in plates that take the first hits.Buy 10,000']);
  const ark = openCapital({ side: 'bloom', credits: 10000 });
  assert.equal(ark.q('.cap-own').querySelector('h4').textContent, 'Only the Hive-ark has these');
  ark.q('.cap-up.veil').querySelector('.cap-buy').click();
  assert.deepEqual([ark.credits(), ark.all('.cap-yours').length], [0, 1]);
  assert.equal(document.activeElement.dataset.part, 'sacs', 'the focus is lost with the button');
});

test("the Hive-ark's parts are healed and grown by the same buttons, in its own words", () => {
  const ark = openCapital({ side: 'bloom', credits: 5800, broken: ['sacs'] });
  assert.deepEqual(ark.states(), ['SacsBroken', 'BladdersWhole', 'GutWhole']);
  assert.equal(ark.q('.cap-buy').textContent, 'Heal 800');
  ark.q('.cap-buy').click();
  assert.deepEqual([ark.credits(), ark.states()[0], ark.q('.cap-buy').textContent], [5000, 'SacsWhole', 'Grow 5,000']);
  ark.q('.cap-buy').click();
  assert.deepEqual([ark.credits(), ark.states()[0]], [0, 'SacsGrown once']);
});

test("with no side the tab offers one; mid-run the tab is closed", () => {
  const none = openCapital({ side: null });
  assert.equal(none.q('.cap').textContent, 'Choose a side to have a capital ship.Choose a side');
  none.q('.cap').querySelector('button').click();
  assert.equal(none.q('.side-dialog').hidden, false);
  const { root } = openDock({ side: 'compact', midRun: true, tab: 'loadout' });
  const tab = root.querySelectorAll('.dock-tab').find((b) => b.dataset.tab === 'capital');
  assert.equal(tab.getAttribute('aria-disabled'), 'true');
  tab.click();
  assert.equal(root.querySelector('.dock-box').dataset.tab, 'loadout');
});

// ---- The Log tab (the Starwake's story, src/ui/log.js) ----

const openLog = (points, voyage, more = {}) => {
  const { root, dock } = openDock({ tab: 'log', side: 'compact', more: { standing: { compact: { points } }, voyage }, ...more });
  return { root, dock, rail: () => root.querySelectorAll('.war-page').map((b) => b.textContent), shown: () => root.querySelector('.story-shown').textContent, heads: () => root.querySelectorAll('.story-recording').map((r) => r.children[0].textContent) };
};

test('the Log says a chapter not reached by its rank alone, and one reached by what you have found', () => {
  const none = openLog(10, { heard: 0, done: 0 });
  assert.deepEqual([none.rail(), none.shown()], [['Rank 2', 'Rank 4', 'Rank 6', 'Rank 8', 'Rank 10'], '']);
  const some = openLog(30, { heard: 2, done: 0 });
  assert.deepEqual(some.rail(), ['The long road2/4', 'Rank 4', 'Rank 6', 'Rank 8', 'Rank 10']);
  assert.deepEqual(some.heads(), ['Year 1 \u00b7 The captain', 'Year 9 \u00b7 The captain']);
  assert.match(some.shown(), /An amber light on a dead satellite is a recording/);
  assert.doesNotMatch(some.shown(), /We all came here on one ship/);
  const all = openLog(30, { heard: 4, done: 0 });
  assert.match(all.shown(), /We all came here on one ship\. The gates are the road it left\.$/);
  assert.equal(all.root.querySelector('.dock-main').querySelector('.dock-pane').hidden, true, 'no preview pane');
});

test('mid-run the Log has what the run has opened', () => {
  const log = openLog(30, { heard: 1, done: 0 }, { midRun: true, run: { defeated: {}, elites: {}, sideDefeats: {}, battlesWon: {}, voyage: { heard: 3, done: 0 } } });
  assert.equal(log.heads().length, 3);
});

test("the derelict's entry says some are the Starwake's relays, once you have heard one", () => {
  const entry = (voyage) => {
    const d = openDock({ defeated: { derelict: 1 }, more: { voyage } });
    d.page('satellites');
    d.tile('derelict').click();
    return d.card.textContent;
  };
  assert.doesNotMatch(entry({ heard: 0, done: 0 }), /Starwake/);
  assert.match(entry({ heard: 1, done: 0 }), /relays the Starwake left/);
});

test('between runs the foot has a View city button that opens it; mid-run it has none', () => {
  let asked = 0;
  const root = new FakeElement('aside');
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop, onViewCity: () => asked++ });
  const progress = startingProgress(1), loadouts = mergeLoadouts(null, null, progress);
  dock.open({ progress, loadouts, midRun: false, tab: 'shop' });
  const b = root.querySelector('.dock-view');
  assert.equal(b.textContent, 'View city');
  b.click();
  assert.equal(asked, 1);
  dock.viewCity();
  assert.equal(asked, 2);
  dock.close();
  dock.open({ progress, loadouts, midRun: true, tab: 'loadout' });
  assert.equal(root.querySelector('.dock-view'), null);
  dock.viewCity();
  assert.equal(asked, 2);
});

test('Loadout has a row of relics once you have one: a click fits it, and in a run it only shows what you fly with', () => {
  const row = (root) => root.querySelector('.relics');
  assert.equal(row(openDock({ tab: 'loadout' }).root), null, 'nothing hints at it before');
  const more = { voyage: { heard: 4, done: 1 } }, fitted = [];
  const root = new FakeElement('aside'), dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop, onFitRelic: (id) => fitted.push(id) });
  const progress = { ...startingProgress(1), ...more };
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun: false, tab: 'loadout' });
  const card = row(root).querySelector('.card');
  assert.equal(card.getAttribute('aria-pressed'), 'false');
  card.click();
  assert.deepEqual(fitted, ['gatekey']);
  const inRun = row(openDock({ tab: 'loadout', midRun: true, run: { defeated: {}, elites: {}, sideDefeats: {}, battlesWon: {}, voyage: { heard: 4, done: 1, relic: 'gatekey' } }, more }).root).querySelector('.card');
  assert.ok(inRun.disabled && inRun.getAttribute('aria-pressed') === 'true');
});

// The ship nobody knows (docs/superpowers/specs/2026-12-28-starwake-own-ability-design.md).
const NAMED = /star\s*wake/i;
/** Every word and attribute the player's page has of `node` and all under it. */
const saidBy = (node) => [node.id, node.className, node.textContent, ...Object.values(node.dataset ?? {}), ...Object.values(node.attributes ?? {}), ...(node.children ?? []).map(saidBy)].join(' ');

test('the ship nobody knows ends the Shop\'s list and the Loadout\'s: ???, no button, its figures unknown, its name nowhere', () => {
  const { root } = openDock({ tab: 'shop', side: 'compact', more: { voyage: { heard: 8, done: 2 } } });
  root.querySelectorAll('.shop-cat').find((b) => b.dataset.cat === 'ships').click();
  const row = root.querySelectorAll('.shop-row').at(-1);
  assert.equal(row.querySelector('.card-name').textContent, '???');
  assert.equal(row.querySelector('.hcard-buy'), null);
  row.querySelector('.shop-pick').click();
  assert.equal(root.querySelector('.shop-detail-name').textContent, '???');
  assert.equal(root.querySelector('.shop-detail-buy'), null);
  assert.equal(root.querySelector('.dock-sheet').querySelectorAll('.sheet-value').every((v) => v.textContent === '???'), true);
  assert.doesNotMatch(saidBy(root), NAMED);
  const loadout = openDock({ tab: 'loadout', more: { voyage: { heard: 8, done: 2 } } }).root;
  loadout.querySelector('.sheet-pick').click();
  const last = loadout.querySelector('.loadout-side').querySelectorAll('.choice').at(-1);
  assert.equal(last.disabled, true);
  assert.doesNotMatch(saidBy(loadout), NAMED);
});

test('won, the dock opens on it and unveils it once, and says so for the save', () => {
  const root = new FakeElement('aside'), told = [];
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop, onUnveiled: () => told.push('seen') });
  const progress = { ...startingProgress(1), voyage: { heard: 20, done: 5, ship: true } };
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun: false, tab: 'log' });
  assert.equal(root.querySelector('.shop-detail-name').textContent, '???', 'the Shop, on the ship');
  assert.deepEqual(told, ['seen'], 'at once where nothing can draw it');
  const seen = { ...progress, voyage: { ...progress.voyage, seen: true } };
  dock.refresh(seen, mergeLoadouts(null, null, seen));
  assert.equal(root.querySelector('.shop-detail-name').textContent, 'Starwake');
  dock.open({ progress: seen, loadouts: mergeLoadouts(null, null, seen), midRun: false, tab: 'log' });
  assert.equal(told.length, 1);
});

test('won, its own ability is chosen in the Loadout with its level and what the next one gives', () => {
  const progress = { ...startingProgress(1), ship: 'starwake', voyage: { heard: 20, done: 5, ship: true, seen: true } };
  const root = new FakeElement('aside');
  const dock = createDock(root, { tuning: TUNING_DEFAULTS, onBuy: noop, onChooseShip: noop, onReset: noop, onLaunch: noop, onResume: noop, onLoadout: noop });
  dock.open({ progress, loadouts: mergeLoadouts(null, null, progress), midRun: false, tab: 'loadout' });
  root.querySelectorAll('.dock-pin').find((p) => p.dataset.group === 'ability').click();
  const choice = root.querySelectorAll('.choice').find((c) => c.dataset.id === 'starfall');
  assert.match(choice.querySelector('.card-effect').textContent, /Starfall 1 → 2/);
});
