// The dock's pure parts: the ship the preview shows, the tabs, and where the blueprint pins each slot's label.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STAGES } from '../src/gen/warships/gate/rig.js';
import { playerLook } from '../src/gen/playerlook.js';
import {
  PIN_GAP, blueprintSlots, bossPhases, colorChip, damageKinds, destroyedLine, dockTabs, encounterHeader, encounterPage, encounterPageTabs, focusKey, pinLayout,
  stepVariant, tabStep, variantBar, viewAfter,
  shipChoices, shipSheet,
} from '../src/ui/dockmodel.js';
import { anchorsOf } from '../src/render/kitbuild.js';
import { shopCategories } from '../src/ui/hangar.js';
import { ENCOUNTER_IDS, ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { ENCOUNTER_PAGES, pageOf } from '../src/sim/encounterpages.js';
import { SIM_SIDES, sideCopy } from '../src/sim/sides.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { createSim } from '../src/sim/world.js';
import { armedLoadout, buy, chooseShip, mergeProgress, resetProgress, shipStats, startingProgress } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { WEAPON_KINDS } from '../src/sim/matchups.js';
import { TYPE_COLORS, typeColor } from '../src/gen/palettes.js';

const SHIPS = ['wayfarer', 'interceptor', 'gunship'];
const item = (id) => ({ id, level: 1 });
/** Every slot open and filled. */
const fullKit = () => ({
  primary: item('rail'), secondarySlots: 3, secondaries: [item('seeker'), item('swarm'), item('flak')],
  shield: item('nova'), moduleSlots: 2, modules: [item('drone'), item('overdrive')],
});
const starter = () => armedLoadout(startingProgress(1), null);
const statsFor = (id, seed) => ({ ...shipStats(startingProgress(seed)), id });

test('the preview shows the ship the sim flies', () => {
  for (const id of SHIPS) for (const seed of [0, 1, 2]) for (const kit of [starter(), fullKit()]) {
    const ship = statsFor(id, seed);
    const sim = createSim({ seed: 1, ship, loadout: kit });
    assert.deepEqual(playerLook(ship, kit), { plan: sim.player.plan, palette: sim.player.palette }, `${id} seed ${seed}`);
  }
});

test('a shop card keeps the focus when its button changes what it does', () => {
  assert.equal(focusKey({ act: 'buy', key: 'ship:gunship' }), focusKey({ act: 'loadout-ships', key: 'ship:gunship' }), 'buying a ship loses the focus');
  assert.notEqual(focusKey({ act: 'buy', key: 'ship:gunship' }), focusKey({ act: 'buy', key: 'ship:interceptor' }));
  assert.notEqual(focusKey({ act: 'slot', group: 'secondary', index: '0' }), focusKey({ act: 'slot', group: 'secondary', index: '1' }));
  assert.equal(focusKey({ act: 'slot', group: 'shield', index: '0' }), focusKey({ act: 'slot', group: 'shield', index: '0' }));
  assert.notEqual(focusKey({ act: 'launch' }), focusKey({ act: 'resume' }));
});

test('the shop and the capital are closed mid-run; the encounters, the war and the log never close', () => {
  assert.deepEqual(dockTabs({ midRun: false }), [
    { id: 'shop', label: 'Shop', disabled: false },
    { id: 'loadout', label: 'Loadout', disabled: false },
    { id: 'capital', label: 'Capital', disabled: false },
    { id: 'cairn', label: 'Cairn', disabled: false },
    { id: 'encounters', label: 'Encounters', disabled: false },
    { id: 'war', label: 'War', disabled: false },
    { id: 'log', label: 'Log', disabled: false },
  ]);
  assert.deepEqual(dockTabs({ midRun: true }).map((t) => [t.id, t.disabled]), [['shop', true], ['loadout', false], ['capital', true], ['cairn', false], ['encounters', false], ['war', false], ['log', false]]);
});

test('the tab keys step through the open tabs, Home and End to the ends, and skip the closed shop', () => {
  const between = dockTabs({ midRun: false }), mid = dockTabs({ midRun: true });
  assert.equal(tabStep(between, 'shop', 'ArrowRight'), 'loadout');
  assert.equal(tabStep(between, 'shop', 'ArrowLeft'), 'log', 'the arrows wrap round');
  assert.equal(tabStep(between, 'loadout', 'Home'), 'shop');
  assert.equal(tabStep(between, 'shop', 'End'), 'log');
  assert.equal(tabStep(mid, 'loadout', 'Home'), 'loadout', 'Home skips the closed shop');
  assert.equal(tabStep(mid, 'log', 'ArrowRight'), 'loadout', 'the arrows skip the closed shop');
  assert.equal(tabStep(mid, 'loadout', 'End'), 'log');
  assert.equal(tabStep(between, 'shop', 'Enter'), null);
  // A click focuses the closed shop (aria-disabled, not disabled): the arrows step on from where it stands.
  assert.equal(tabStep(mid, 'shop', 'ArrowRight'), 'loadout');
  assert.equal(tabStep(mid, 'shop', 'ArrowLeft'), 'log');
});

const NONE = { defeated: {}, sideDefeats: {} };
/** Every tile of every page for `record`, each with its page. */
const allTiles = (record) => ENCOUNTER_PAGES.flatMap((p) => encounterPage(p.id, record).sections.flatMap((s) => s.tiles.map((t) => ({ ...t, page: p.id }))));

test('the page bar: each page by its title, with how many of its entries you have met, in words for a screen reader', () => {
  assert.deepEqual(encounterPageTabs({}).map((p) => p.label), ['Compact', 'Compact pilots', 'Hegemony', 'Hegemony pilots', 'Rogues', 'Bloom', 'Satellites', 'Ground', 'Ground war', 'Guards', 'Bosses', 'Capital ships', 'Cruisers']);
  const tabs = encounterPageTabs({ dart: 3, aegis: 1, jelly: 2 });
  assert.deepEqual(tabs.find((p) => p.id === 'hegemony-pilots'), { id: 'hegemony-pilots', label: 'Hegemony pilots', met: null, total: null, spoken: 'Hegemony pilots' }, 'the pilots are not a catalogue to complete');
  const compact = tabs.find((p) => p.id === 'compact'), on = pageOf('compact').sections.flatMap((s) => s.ids).length;
  assert.deepEqual(compact, { id: 'compact', label: 'Compact', met: 2, total: on, spoken: `Compact: 2 of ${on} met` });
  assert.equal(tabs.find((p) => p.id === 'rogue').met, 1, 'a dart is on every raider side');
  assert.equal(tabs.find((p) => p.id === 'bloom').met, 1);
  assert.equal(tabs.find((p) => p.id === 'bosses').met, 0);
});

test('a locked tile gives nothing away, on any page', () => {
  const tiles = allTiles(NONE);
  assert.equal(new Set(tiles.map((t) => t.id)).size, ENCOUNTER_IDS.length, 'every encounter on a page');
  for (const t of tiles) assert.deepEqual(t, { id: t.id, page: t.page, locked: true, label: '???', spoken: 'Locked: not yet destroyed' });
  const text = JSON.stringify(ENCOUNTER_PAGES.map((p) => encounterPage(p.id, NONE)));
  for (const id of ENCOUNTER_IDS) assert.ok(!text.includes(encounterFacts(id).name), `${id}'s name shows while locked`);
});

test('a defeated tile shows its name and how many were destroyed, and on a side page how many of them were that side', () => {
  const record = { defeated: { dart: 12, silo: 1 }, sideDefeats: { compact: { dart: 5 }, rogue: { dart: 7 } } };
  const dart = (page) => encounterPage(page, record).sections[0].tiles.find((t) => t.id === 'dart');
  assert.deepEqual(dart('compact'), { id: 'dart', locked: false, label: 'Dart', count: 12, side: { label: 'Compact', count: 5 }, spoken: 'Dart: destroyed 12 times, the Compact’s 5 times' });
  assert.deepEqual(dart('rogue').side, { label: 'Rogues', count: 7 });
  assert.deepEqual(dart('hegemony'), { id: 'dart', locked: false, label: 'Dart', count: 12, side: null, spoken: 'Dart: destroyed 12 times' }, 'none of its darts yet: met all the same');
  const silo = allTiles(record).find((t) => t.id === 'silo');
  assert.deepEqual(silo, { id: 'silo', page: 'ground', locked: false, label: 'Silo', count: 1, side: null, spoken: 'Silo: destroyed once' });
  assert.deepEqual(encounterPage('compact', { defeated: { aegis: 1 }, sideDefeats: {} }).sections[0].tiles.find((t) => t.id === 'aegis').side, null, 'a side-only ship counts only by type');
});

test("a side's page opens with the side, once you have met anything on it; a kind's page has none", () => {
  assert.equal(encounterPage('compact', NONE).intro, null, 'nothing met: nothing said');
  const met = { defeated: { dart: 1, jelly: 1, carrier: 1 }, sideDefeats: {} };
  for (const side of SIM_SIDES) {
    const { name, blurb, fights, counter } = sideCopy(side);
    assert.deepEqual(encounterPage(side, met).intro, { name, blurb, fights, counter }, side);
  }
  assert.equal(encounterPage('bosses', met).intro, null);
  assert.deepEqual(encounterPage('compact-pilots', met), { id: 'compact-pilots', title: 'Compact pilots', side: 'compact', kind: 'pilots', intro: null, battles: null, sections: [] }, 'the dock draws the pilots themselves (pilotsmodel.js)');
  assert.equal(encounterPage('compact', met).kind, 'roster');
  assert.deepEqual(encounterPage('compact', met).sections.map((s) => s.title), pageOf('compact').sections.map((s) => s.title));
});

test("a rival side's page records the fleet battles won against it, once there is one (fleet battles PR 4)", () => {
  const record = { defeated: { dart: 1 }, sideDefeats: {}, battlesWon: { hegemony: 3, compact: 1 } };
  assert.deepEqual(encounterPage('hegemony', record).battles, { text: 'Fleet battles won against the Hegemony: 3', spoken: 'Fleet battles won against the Hegemony: 3' });
  assert.equal(encounterPage('compact', record).battles.text, 'Fleet battles won against the Compact: 1');
  assert.equal(encounterPage('rogue', record).battles, null, 'none won against them');
  assert.equal(encounterPage('hegemony-pilots', record).battles, null, 'the roster page holds it, not the pilots');
  assert.equal(encounterPage('capital-ships', record).battles, null, "a kind's page none");
  assert.equal(encounterPage('hegemony', NONE).battles, null, 'a record from before them');
});

test("an entry's destroyed line: its count, then its side's on a side's page once you have fought that side's", () => {
  const record = { defeated: { dart: 12, aegis: 2 }, sideDefeats: { compact: { dart: 5 } } };
  assert.equal(destroyedLine(record, 'dart', 'compact'), 'Destroyed ×12 · Compact ×5');
  assert.equal(destroyedLine(record, 'dart', 'hegemony'), 'Destroyed ×12');
  assert.equal(destroyedLine(record, 'dart', null), 'Destroyed ×12');
  assert.equal(destroyedLine(record, 'aegis', 'compact'), 'Destroyed ×2');
});

test('the header counts what is defeated', () => {
  const all = ENCOUNTER_IDS.length;
  assert.equal(encounterHeader({}), `0 / ${all} defeated`);
  assert.equal(encounterHeader({ dart: 3, silo: 1, turret: 4, wyvern: 2 }), `2 / ${all} defeated`);
  assert.equal(encounterHeader(Object.fromEntries(ENCOUNTER_IDS.map((id) => [id, 1]))), `${all} / ${all} defeated`);
});

test('every open slot has an anchor on its own hardware', () => {
  for (const id of SHIPS) {
    const { plan } = playerLook(statsFor(id, 2), fullKit());
    const a = anchorsOf(plan);
    assert.deepEqual(Object.keys(a).sort(), ['module-1', 'module-2', 'primary', 'secondary-1', 'secondary-2', 'secondary-3', 'shield'], id);
    for (const [slot, at] of Object.entries(a)) assert.ok(at.length === 3 && at.every(Number.isFinite), `${id} ${slot}`);
    assert.ok(a['module-1'][0] < 0 && a['module-2'][0] > 0, `${id}: modules on the wrong sides`);
    assert.ok(a['secondary-2'][1] > a['secondary-1'][1], `${id}: the spine slot is not above the wing slot`);
  }
});

test("a new player's blueprint labels only what is open", () => {
  for (const id of SHIPS) {
    const kit = starter();
    const ship = statsFor(id, 1);
    const { plan } = playerLook(ship, kit);
    const slots = blueprintSlots(kit, plan, TUNING_DEFAULTS, ship);
    assert.deepEqual(slots.map((s) => s.slot), ['primary', 'secondary-1', 'shield', 'module-1'], id);
    assert.deepEqual(slots.map((s) => s.title), ['Primary · left mouse', 'Slot 1 · key 1', 'Shield', 'Module 1 · key Q'], id);
    assert.deepEqual(slots.map((s) => s.name), ['pulse', 'seeker', 'standard', 'cloak'].map((k) => ITEMS[k].name), id);
    assert.deepEqual(slots.map((s) => [s.group, s.index]), [['primary', 0], ['secondary', 0], ['shield', 0], ['module', 0]], id);
    for (const s of slots) assert.ok(s.anchor.length === 3 && s.anchor.every(Number.isFinite), `${id} ${s.slot}`);
  }
});

test('an empty open slot is labelled Empty, at its bare mount', () => {
  const kit = { ...fullKit(), secondaries: [item('seeker'), null, item('flak')] };
  const ship = statsFor('gunship', 4);
  const { plan } = playerLook(ship, kit);
  const slot2 = blueprintSlots(kit, plan, TUNING_DEFAULTS, ship).find((s) => s.slot === 'secondary-2');
  assert.equal(slot2.name, 'Empty');
  assert.deepEqual(slot2.anchor, anchorsOf(plan)['secondary-2']);
});

test('the Encounters tab names the weapons of each kind of damage, so a weakness says what to bring', () => {
  const kinds = damageKinds();
  assert.deepEqual(kinds.map((k) => k.kind), WEAPON_KINDS);
  assert.deepEqual(kinds.map((k) => k.name), ['Energy', 'Kinetic', 'Explosive', 'Acid']);
  assert.deepEqual(kinds.find((k) => k.kind === 'kinetic').weapons, ['Scatter gun', 'Rail driver', 'Needle gun', 'Ricochet gun', 'Mass driver', 'Penetration missile', 'Ram prow', 'Call Talons']);
  assert.deepEqual(kinds.find((k) => k.kind === 'acid').weapons, ['Acid sprayer', 'Acid spit'], "the Bloom's: its sprayer and its spit (its spore pod's cloud has no one kind)");
  const dealing = Object.values(ITEMS).filter((item) => item.damageKind).map((item) => item.name).sort();
  assert.deepEqual(kinds.flatMap((k) => k.weapons).sort(), dealing);
});

test("the variant bar names the entry, the variant shown and where it is in the list", () => {
  const variants = [{ label: 'Compact', side: 'compact' }, { label: 'Compact · elite', side: 'compact' }, { label: 'Compact · halo', side: 'compact' }];
  assert.equal(variantBar('Dart', variants, 1), 'Dart · Compact · elite · 2 of 3');
  assert.equal(variantBar('Silo', [{ label: 'Silo', side: null }], 0), 'Silo', 'one variant: the name alone');
  assert.equal(variantBar('Dart', [{ label: 'Hegemony', side: 'hegemony' }], 0), 'Dart · Hegemony', "one variant of a side's: the name and the side, whatever page is shown");
});

test('the arrows wrap round the variants', () => {
  assert.equal(stepVariant(0, 3, 1), 1);
  assert.equal(stepVariant(2, 3, 1), 0);
  assert.equal(stepVariant(0, 3, -1), 2);
  assert.equal(stepVariant(0, 1, 1), 0);
});

test('a boss has a phase stepper of its three phases, the Swarm and the prison barge of their four stages, the Gate of its five; nothing else has one', () => {
  const bosses = ENCOUNTER_SECTIONS.find((s) => s.title === 'Bosses').ids;
  assert.ok(bosses.length >= 5);
  for (const id of ENCOUNTER_IDS) assert.deepEqual(bossPhases(id), !bosses.includes(id) ? [] : id === 'greatgate' ? STAGES.map((_, i) => i + 1) : ['droneswarm', 'barge'].includes(id) ? [1, 2, 3, 4] : [1, 2, 3], id);
  assert.equal(STAGES.length, 5);
});

/** The labels of `layout` on `side`, top to bottom. */
const column = (layout, side) => layout.filter((l) => l.side === side).map((l) => l.y).sort((a, b) => a - b);

/** Every label inside the `height` box (its centre at least half a gap from either edge) and none overlapping another. */
function assertTidy(layout, height, where) {
  for (const side of ['left', 'right']) {
    const ys = column(layout, side);
    for (const y of ys) assert.ok(y >= PIN_GAP / 2 - 1e-9 && y <= height - PIN_GAP / 2 + 1e-9, `${where}: a ${side} label at ${y} of ${height}`);
    for (let k = 1; k < ys.length; k++) assert.ok(ys[k] - ys[k - 1] >= PIN_GAP - 1e-9, `${where}: ${side} labels ${ys[k - 1]} and ${ys[k]} overlap`);
  }
}

test('a label sits level with its hardware, on its side', () => {
  const layout = pinLayout([[100, 120], [500, 200], [90, 300]], 600, 420);
  assert.deepEqual(layout, [{ side: 'left', y: 120 }, { side: 'right', y: 200 }, { side: 'left', y: 300 }]);
});

test("labels on the centre line spread to the emptier side, in their hardware's order down the ship", () => {
  const layout = pinLayout([[300, 100], [302, 200], [298, 300], [100, 250]], 600, 420);
  assert.deepEqual(layout.map((l) => l.side), ['right', 'left', 'right', 'left']);
});

test('labels crowded at the foot of the blueprint stay inside it, the top one too', () => {
  const height = 260;
  const layout = pinLayout([[100, 20], [100, 60], [100, 250]], 600, height);
  assertTidy(layout, height, 'crowded foot');
  assert.equal(layout[0].y, PIN_GAP / 2, 'the top label moved off its hardware with room to stay');
});

test("with no ship view a full kit's labels share both columns, all inside the narrow blueprint", () => {
  const height = 260; // the narrow layout's blueprint at its smallest
  const layout = pinLayout(Array(7).fill(null), 343, height);
  assertTidy(layout, height, 'no ship view');
  assert.deepEqual([column(layout, 'left').length, column(layout, 'right').length], [4, 3]);
  assert.deepEqual(layout.map((l) => l.side), ['left', 'right', 'left', 'right', 'left', 'right', 'left'], 'they alternate in the panel order');
});

test('a column with more labels than fit keeps them all inside the box', () => {
  const height = 150;
  const layout = pinLayout([[10, 10], [10, 20], [10, 30], [10, 40], [10, 50]], 600, height);
  for (const { y } of layout) assert.ok(y >= PIN_GAP / 2 && y <= height - PIN_GAP / 2, `a label at ${y}`);
  const ys = column(layout, 'left');
  for (let k = 1; k < ys.length; k++) assert.ok(ys[k] > ys[k - 1], 'out of order');
});

test('a box shorter than a label holds every label at its middle', () => {
  for (const height of [0, 30]) {
    const layout = pinLayout([null, null, null], 600, height);
    for (const { y } of layout) assert.equal(y, height / 2, `a label at ${y} of ${height}`);
  }
});

test('every full kit, its hardware seen from straight above, is pinned tidily on every ship', () => {
  for (const id of SHIPS) for (const height of [260, 420]) {
    const ship = statsFor(id, 2);
    const { plan } = playerLook(ship, fullKit());
    const slots = blueprintSlots(fullKit(), plan, TUNING_DEFAULTS, ship);
    // The ship from above, scaled into the box between the label columns: x across, y down the ship (its z).
    const r = plan.radius, w = 600;
    const at = slots.map((s) => [w / 2 + (s.anchor[0] / r) * 100, height / 2 + (s.anchor[2] / r) * (height / 2 - 10)]);
    assertTidy(pinLayout(at, w, height), height, `${id} at ${height}`);
  }
});

test('the Shop views a ship once it is bought, and the flown ship once a reset sells the one viewed', () => {
  const start = { ...startingProgress(1), credits: 5000 };
  const bought = buy(start, { kind: 'ship', id: 'gunship' }).progress;
  assert.equal(viewAfter('wayfarer', start, bought), 'gunship', 'a ship just bought');
  assert.equal(viewAfter('interceptor', start, bought), 'gunship', 'whatever was viewed before');
  const refused = buy({ ...start, credits: 0 }, { kind: 'ship', id: 'gunship' });
  assert.equal(refused.ok, false);
  assert.equal(viewAfter('wayfarer', start, start), 'wayfarer', 'a refused purchase changes nothing');
  const upgraded = buy(bought, { kind: 'track', ship: 'gunship', id: 'hull' }).progress;
  assert.equal(viewAfter('gunship', bought, upgraded), 'gunship', 'an upgrade keeps the view');
  assert.equal(viewAfter('interceptor', bought, upgraded), 'interceptor', 'a ship not owned stays viewed');
  const flying = chooseShip(bought, 'gunship');
  const reset = resetProgress(flying, 2);
  assert.equal(viewAfter('gunship', flying, reset), 'wayfarer', 'a reset sold the ship viewed: the flown one');
  assert.equal(viewAfter('wayfarer', flying, reset), 'wayfarer');
  assert.equal(viewAfter('interceptor', flying, reset), 'interceptor', 'a ship never owned stays viewed');
});

test("an entry's colour chip names its lights and what they mean, in its type colour; an entry with none has no chip", () => {
  for (const id of ENCOUNTER_IDS) {
    const f = encounterFacts(id), color = typeColor(id);
    if (!color) {
      assert.equal(colorChip(f), null, id);
      continue;
    }
    assert.deepEqual(colorChip(f), { text: `${color.name} lights · ${color.meaning}`, css: `#${color.hex.toString(16)}` }, id);
  }
  assert.ok(ENCOUNTER_IDS.some((id) => colorChip(encounterFacts(id))?.css === '#ff3a3a'), 'no entry wears red');
  assert.equal(colorChip({ color: { ...TYPE_COLORS.red, hex: 0x00e0ff } }).css, '#00e0ff', 'a colour with a leading zero lost a digit');
});

// ---- The ship sheet ----

const SHEET = ['Hull', 'Shield', 'Speed', 'Turn', 'Boost', 'Fire rate', 'Range', 'Damage'];
const STAT_OF = { Hull: 'hull', Shield: 'shield', Speed: 'speed', Turn: 'turn', Boost: 'boost', 'Fire rate': 'fireRate', Range: 'range', Damage: 'damage' };

test('the ship sheet has its eight rows for every ship, each bar inside its scale, the base and most around now', async () => {
  const { shipSheet } = await import('../src/ui/dockmodel.js');
  const { SHIPS: DATA, SHIP_IDS } = await import('../src/sim/progress.js');
  for (const id of SHIP_IDS) {
    const sheet = shipSheet(startingProgress(1), id);
    assert.deepEqual(sheet.rows.map((r) => r.label), SHEET, id);
    assert.deepEqual([sheet.name, sheet.role], [DATA[id].name, DATA[id].role]);
    for (const r of sheet.rows) {
      assert.ok(r.base > 0 && r.base <= r.now && r.now <= r.most && r.most <= r.scale + 1e-9, `${id} ${r.label}: ${r.base} ${r.now} ${r.most} ${r.scale}`);
      assert.equal(r.base, DATA[id][STAT_OF[r.label]], `${id} ${r.label} base`);
      assert.ok(r.mean > 0 && r.mean <= r.scale);
      assert.equal(r.above, r.base > r.mean + 1e-9);
      for (const v of Object.values(r.next)) assert.ok(v >= r.now && v <= r.most + 1e-9);
    }
  }
});

test("the Switchblade's sheet has its two stances side by side, by its levels and perks, and no other ship's has", async () => {
  const { shipSheet, trackEffect } = await import('../src/ui/dockmodel.js');
  const { SHIP_IDS } = await import('../src/sim/progress.js');
  for (const id of SHIP_IDS) if (id !== 'switchblade') assert.equal(shipSheet(startingProgress(1), id).stances, null, id);
  const shop = shipSheet(startingProgress(1), 'switchblade').stances; // not yet owned: as it is sold
  assert.deepEqual(shop, [
    { label: 'Speed', folded: '118%', open: '100%', best: 'folded' },
    { label: 'Damage', folded: '80%', open: '115%', best: 'open' },
    { label: 'Damage taken', folded: '100%', open: '72%', best: 'open' },
  ]);
  const p = { ...startingProgress(1), ship: 'switchblade', fleet: { switchblade: { tracks: { hinges: 5 }, secondarySlots: 1, moduleSlots: 1 } }, mastery: { switchblade: { points: 100, perks: ['a', 'b', 'a'] } } };
  const { folded, open } = shipStats(p).wings, now = shipSheet(p, 'switchblade').stances;
  assert.equal(now[1].open, `${Math.round(100 * shipStats(p).damage * open.damage)}%`);
  assert.equal(now[1].folded, `${Math.round(100 * shipStats(p).damage * folded.damage)}%`);
  assert.equal(now[2].open, `${Math.round(100 * open.taken)}%`);
  assert.match(trackEffect(startingProgress(1), 'switchblade', 'hinges'), /^Hinges 1 → 2 · Damage taken, open 72% → /);
});

test("the sheet's now is the flown ship's shipStats, its value a percentage of the stock Wayfarer", async () => {
  const { shipSheet } = await import('../src/ui/dockmodel.js');
  const p = startingProgress(1);
  p.fleet = { wayfarer: { ...p.fleet.wayfarer, tracks: { ...p.fleet.wayfarer.tracks, engines: 3, rate: 5 } } };
  const stats = shipStats(p);
  const sheet = shipSheet(p, 'wayfarer');
  for (const r of sheet.rows) assert.equal(r.now, stats[STAT_OF[r.label]], r.label);
  const speed = sheet.rows.find((r) => r.label === 'Speed');
  assert.equal(speed.value, '110%');
  assert.ok(Math.abs(speed.next.engines - 1.15) < 1e-9, 'engines 4');
  const rate = sheet.rows.find((r) => r.label === 'Fire rate');
  assert.deepEqual([rate.value, rate.most, rate.next], ['116%', rate.now, { rate: rate.now }], 'at its most, the next level adds nothing');
  assert.deepEqual(sheet.rows.find((r) => r.label === 'Shield').next, {}, "the Wayfarer has no track that raises its shield");
});

test("a ship you do not own shows its base as now, and its most", async () => {
  const { shipSheet } = await import('../src/ui/dockmodel.js');
  const sheet = shipSheet(startingProgress(1), 'gunship');
  const hull = sheet.rows.find((r) => r.label === 'Hull');
  assert.deepEqual([hull.base, hull.now, hull.value], [1.5, 1.5, '150%']);
  assert.ok(Math.abs(hull.most - 1.5 * 1.6) < 1e-9, 'hull 5 adds 60%');
  assert.ok(Math.abs(sheet.rows.find((r) => r.label === 'Shield').most - 1.2 * 1.24) < 1e-9, 'Plating raises its shield');
});

test("the sheet's header: name, role, slots, the Tender's carry, every trait with its rule, the signature track", async () => {
  const { shipSheet } = await import('../src/ui/dockmodel.js');
  const { SHIP_IDS } = await import('../src/sim/progress.js');
  for (const id of SHIP_IDS) {
    const sheet = shipSheet(startingProgress(1), id);
    assert.ok(sheet.traits.length >= 1 && sheet.traits.every((t) => t.name && t.rule), id);
    assert.equal(sheet.carry, id === 'tendership' ? 'Carries 4 kinds of 4' : null, id);
  }
  const tender = shipSheet(startingProgress(1), 'tendership');
  assert.deepEqual(tender.traits.map((t) => t.name), ['Relay', 'Quartermaster']);
  assert.equal(tender.layout, '1–2 secondaries · 2–3 modules');
  assert.equal(tender.signature, 'Signature track: Workshop, −5% module cooldowns');
  assert.equal(shipSheet(startingProgress(1), 'mattock').layout, '2–4 secondaries · 1 module');
  assert.equal(shipSheet(startingProgress(1), 'wayfarer').signature, 'Signature track: Tractor, drops pull in from 20% further');
});

/** Progress owning ship `id` (and the Wayfarer), flying it, with `points` of mastery on it and `perks` chosen. */
const mastered = (id, points, perks = [], tracks = {}) => mergeProgress({ fleet: { wayfarer: {}, [id]: { tracks } }, ship: id, mastery: { [id]: { points, perks } } }, 1);

test('the mastery panel: points, rank, the bar toward the next rank, and each rank with its two perks', async () => {
  const { masteryPanel } = await import('../src/ui/dockmodel.js');
  const { SHIPS: DATA } = await import('../src/sim/progress.js');
  const none = masteryPanel(startingProgress(1), 'wayfarer');
  assert.deepEqual([none.points, none.rank, none.next, none.fill, none.text], [0, 0, 10, 0, 'Unranked · 0 / 10 mastery']);
  assert.deepEqual(none.ranks.map((r) => [r.rank, r.at, r.reached]), [[1, 10, false], [2, 30, false], [3, 60, false]]);
  assert.ok(none.ranks.every((r) => r.perks.every((p) => !p.chosen)), 'nothing chosen below a rank');
  const some = masteryPanel(mastered('gunship', 14, ['b']), 'gunship');
  assert.deepEqual([some.rank, some.next, some.fill, some.text], [1, 30, 4 / 20, 'Rank 1 · 14 / 30 mastery']);
  assert.deepEqual(some.ranks[0].perks.map((p) => [p.choice, p.name, p.rule, p.chosen]), DATA.gunship.perks[0].map((p, i) => [i ? 'b' : 'a', p.name, p.rule, i === 1]));
  assert.deepEqual(some.ranks.map((r) => r.reached), [true, false, false]);
  const two = masteryPanel(mastered('gunship', 30, ['b', 'a']), 'gunship');
  assert.deepEqual([two.rank, two.fill, two.ranks[1].perks.map((p) => p.chosen)], [2, 0, [true, false]]);
  const top = masteryPanel(mastered('gunship', 72, ['b', 'a', 'b']), 'gunship');
  assert.deepEqual([top.rank, top.next, top.fill, top.text], [3, null, 1, 'Rank 3 · 72 mastery · mastered']);
});

test("the sheet's now folds in the chosen perks, and every bar stays within its scale whatever is chosen", async () => {
  const { shipSheet } = await import('../src/ui/dockmodel.js');
  const { SHIP_IDS, trackIds } = await import('../src/sim/progress.js');
  const trim = mastered('wayfarer', 10, ['b']);
  const sheet = shipSheet(trim, 'wayfarer'), stats = shipStats(trim);
  for (const r of sheet.rows) assert.equal(r.now, stats[STAT_OF[r.label]], r.label);
  const hull = sheet.rows.find((r) => r.label === 'Hull');
  assert.deepEqual([hull.base, hull.value], [1, '90%'], 'Trim costs 10% of the hull');
  assert.ok(Math.abs(hull.most - 1.6 * 0.9) < 1e-9, 'and of what level 5 gives');
  for (const id of SHIP_IDS) {
    for (let n = 0; n < 8; n++) {
      const perks = [0, 1, 2].map((i) => ((n >> i) & 1 ? 'b' : 'a'));
      const maxed = mastered(id, 60, perks, Object.fromEntries(trackIds(id).map((t) => [t, 5])));
      for (const r of shipSheet(maxed, id).rows) assert.ok(r.now <= r.most + 1e-9 && r.most <= r.scale + 1e-9, `${id} ${perks} ${r.label}: ${r.now} ${r.most} ${r.scale}`);
    }
  }
});

test("every bar stays within its scale flying for any side: the scale counts the refits", async () => {
  const { shipSheet } = await import('../src/ui/dockmodel.js');
  const { SHIP_IDS, trackIds } = await import('../src/sim/progress.js');
  const { SIDE_IDS } = await import('../src/sim/sides.js');
  for (const side of SIDE_IDS) for (const id of SHIP_IDS) for (let n = 0; n < 8; n++) {
    const perks = [0, 1, 2].map((i) => ((n >> i) & 1 ? 'b' : 'a'));
    const maxed = { ...mastered(id, 60, perks, Object.fromEntries(trackIds(id).map((t) => [t, 5]))), side };
    for (const r of shipSheet(maxed, id).rows) assert.ok(r.now <= r.most + 1e-9 && r.most <= r.scale + 1e-9, `${side} ${id} ${perks} ${r.label}: ${r.now} ${r.most} ${r.scale}`);
  }
});

test("the pane's caption names the viewed ship and whether you fly it, own it or not", async () => {
  const { paneCaption } = await import('../src/ui/dockmodel.js');
  const p = { ...startingProgress(1), fleet: { ...startingProgress(1).fleet, gunship: shipRecordOf('gunship') } };
  assert.equal(paneCaption(p, 'wayfarer'), 'Wayfarer · as it launches');
  assert.equal(paneCaption(p, 'gunship'), 'Gunship · as it would launch');
  assert.equal(paneCaption(p, 'nightjar'), 'Nightjar · not owned');
});

/** A bought ship's record, as buying it makes. */
function shipRecordOf(id) {
  const r = buy({ ...startingProgress(1), credits: 1e6, defeated: { carrier: 1, dreadnought: 1, devilfish: 1 } }, { kind: 'ship', id });
  return r.progress.fleet[id];
}

// ---- Choosing your ship in the Loadout (the owner, 2026-12-23) ----

/** A record owning the Wayfarer, the Gunship and the Shepherd (a Compact side ship), flying for `side`. */
const threeShips = (side) => mergeProgress({ side, fleet: { wayfarer: {}, gunship: {}, shepherd: {} } }, 1);

test('the ships to choose from are those you own, the one flown marked, each with only the numbers that differ from it', () => {
  const choices = shipChoices(threeShips('compact'), 'wayfarer');
  assert.deepEqual(choices.map((c) => [c.id, c.name, c.flying, c.refused]), [['wayfarer', 'Wayfarer', true, null], ['gunship', 'Gunship', false, null], ['shepherd', 'Shepherd', false, null], ['unknown', '???', false, '']]);
  const [wayfarer, gunship] = choices;
  assert.equal(wayfarer.role, 'All-rounder');
  assert.deepEqual(wayfarer.differs, [], 'the flown ship differs from itself in nothing');
  const sheet = shipSheet(threeShips('compact'), 'gunship'), flown = shipSheet(threeShips('compact'), 'wayfarer');
  const expected = sheet.rows.filter((r, i) => r.value !== flown.rows[i].value).map((r) => ({ label: r.label, value: r.value }));
  assert.ok(expected.length > 0 && expected.length < sheet.rows.length);
  assert.deepEqual(gunship.differs, expected);
});

test('a side ship of a side you have left is listed and refused, with the reason the Shop gives', () => {
  const p = threeShips('hegemony');
  const shepherd = shipChoices(p, 'wayfarer').find((c) => c.id === 'shepherd');
  assert.equal(shepherd.refused, shopCategories(p).find((c) => c.id === 'ships').sections[0].cards.find((c) => c.key === 'ship:shepherd').effect);
  assert.equal(shepherd.refused, 'Fly for the Compact to fly it');
});

test('during a run, paused or aboard, there is nothing to choose: a change aboard is the bay panel’s', () => {
  assert.equal(shipChoices(threeShips('compact'), 'wayfarer', { midRun: true }), null);
});
