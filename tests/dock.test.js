// The dock's pure parts: the ship the preview shows, the tabs, and where the blueprint pins each slot's label.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { playerLook } from '../src/gen/playerlook.js';
import { isHardware, splitHardware } from '../src/gen/hardware.js';
import { blueprintSlots, bossPhases, damageKinds, dockTabs, encounterHeader, encounterTiles, focusKey, slotAnchors, stepVariant, variantBar } from '../src/ui/dockmodel.js';
import { ENCOUNTER_IDS, ENCOUNTER_SECTIONS } from '../src/sim/encounters.js';
import { encounterFacts } from '../src/sim/encounterfacts.js';
import { createSim } from '../src/sim/world.js';
import { armedLoadout, shipStats, startingProgress } from '../src/sim/progress.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { ITEMS } from '../src/sim/arsenal.js';
import { KINDS } from '../src/sim/matchups.js';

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

test('splitHardware keeps every part once, on the right side', () => {
  for (const id of SHIPS) {
    const { plan } = playerLook(statsFor(id, 3), fullKit());
    const { hull, hardware } = splitHardware(plan);
    const json = (parts) => parts.map((p) => JSON.stringify(p)).sort();
    assert.deepEqual(json([...hull.parts, ...hardware.parts]), json(plan.parts), id);
    assert.ok(hull.parts.length > 0 && hardware.parts.length > 0, id);
    assert.ok(!hull.parts.some(isHardware) && hull.parts.every((p) => p.slot === undefined), `${id}: hardware in the hull`);
    assert.ok(hardware.parts.every(isHardware), `${id}: hull in the hardware`);
    assert.ok(hardware.parts.every((p) => typeof p.slot === 'string' || p.kind === 'gun' || p.kind === 'hw-gun'), `${id}: an untagged part that is not a gun`);
    assert.ok(hardware.parts.some((p) => p.kind === 'hw-gun'), `${id}: the rail guns are not hardware`);
    assert.deepEqual(hardware.engines, []);
    assert.deepEqual(hull.engines, plan.engines);
    assert.equal(hull.radius, plan.radius);
    assert.equal(hardware.radius, plan.radius);
  }
});

test('a shop card keeps the focus when its button changes what it does', () => {
  assert.equal(focusKey({ act: 'buy', key: 'ship:gunship' }), focusKey({ act: 'choose', key: 'ship:gunship' }), 'buying a ship loses the focus');
  assert.notEqual(focusKey({ act: 'buy', key: 'ship:gunship' }), focusKey({ act: 'buy', key: 'ship:interceptor' }));
  assert.notEqual(focusKey({ act: 'slot', group: 'secondary', index: '0' }), focusKey({ act: 'slot', group: 'secondary', index: '1' }));
  assert.equal(focusKey({ act: 'slot', group: 'shield', index: '0' }), focusKey({ act: 'slot', group: 'shield', index: '0' }));
  assert.notEqual(focusKey({ act: 'launch' }), focusKey({ act: 'resume' }));
});

test('the shop is closed mid-run; the encounters never close', () => {
  assert.deepEqual(dockTabs({ midRun: false }), [
    { id: 'shop', label: 'Shop', disabled: false },
    { id: 'loadout', label: 'Loadout', disabled: false },
    { id: 'encounters', label: 'Encounters', disabled: false },
  ]);
  assert.deepEqual(dockTabs({ midRun: true }).map((t) => [t.id, t.disabled]), [['shop', true], ['loadout', false], ['encounters', false]]);
});

test('a locked tile gives nothing away', () => {
  const sections = encounterTiles({});
  assert.deepEqual(sections.map((s) => s.title), ['Ships', 'Creatures', 'Satellites', 'Ground', 'Bosses']);
  const tiles = sections.flatMap((s) => s.tiles);
  assert.equal(tiles.length, 35);
  for (const t of tiles) assert.deepEqual(t, { id: t.id, locked: true, label: '???' });
  const text = JSON.stringify(sections);
  for (const id of ENCOUNTER_IDS) assert.ok(!text.includes(encounterFacts(id).name), `${id}'s name shows while locked`);
});

test('a defeated tile shows its name and how many were destroyed', () => {
  const tiles = encounterTiles({ dart: 12, silo: 1 }).flatMap((s) => s.tiles);
  assert.deepEqual(tiles.find((t) => t.id === 'dart'), { id: 'dart', locked: false, label: 'Dart', count: 12 });
  assert.deepEqual(tiles.find((t) => t.id === 'silo'), { id: 'silo', locked: false, label: 'Silo', count: 1 });
  assert.equal(tiles.filter((t) => !t.locked).length, 2);
});

test('the header counts what is defeated', () => {
  assert.equal(encounterHeader({}), '0 / 35 defeated');
  assert.equal(encounterHeader({ dart: 3, silo: 1, turret: 4, wyvern: 2 }), '2 / 35 defeated');
  assert.equal(encounterHeader(Object.fromEntries(ENCOUNTER_IDS.map((id) => [id, 1]))), '35 / 35 defeated');
});

test('every open slot has an anchor on its own hardware', () => {
  for (const id of SHIPS) {
    const { plan } = playerLook(statsFor(id, 2), fullKit());
    const a = slotAnchors(plan);
    assert.deepEqual(Object.keys(a).sort(), ['module-1', 'module-2', 'primary', 'secondary-1', 'secondary-2', 'secondary-3', 'shield'], id);
    for (const [slot, at] of Object.entries(a)) assert.ok(at.length === 3 && at.every(Number.isFinite), `${id} ${slot}`);
    assert.ok(a['module-1'][0] < 0 && a['module-2'][0] > 0, `${id}: modules on the wrong sides`);
    assert.ok(a['secondary-2'][1] > a['secondary-1'][1], `${id}: the spine slot is not above the wing slot`);
    const onBarrel = plan.parts.some((p) => (p.kind === 'gun' || p.kind === 'hw-gun') && Math.hypot(p.pos[0] - a.primary[0], p.pos[1] - a.primary[1]) < 0.3);
    assert.ok(onBarrel, `${id}: the primary's label points at no gun`); // in line with a barrel, seen from ahead
    const shield = plan.parts.filter((p) => p.slot === 'shield');
    assert.deepEqual(a.shield, [0, 1, 2].map((k) => shield.reduce((s, p) => s + p.pos[k], 0) / shield.length), `${id}: shield`);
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
  assert.deepEqual(slot2.anchor, slotAnchors(plan)['secondary-2']);
});

test('the Encounters tab names the weapons of each kind of damage, so a weakness says what to bring', () => {
  const kinds = damageKinds();
  assert.deepEqual(kinds.map((k) => k.kind), KINDS);
  assert.deepEqual(kinds.map((k) => k.name), ['Energy', 'Kinetic', 'Explosive']);
  assert.deepEqual(kinds.find((k) => k.kind === 'kinetic').weapons, ['Scatter gun', 'Rail driver', 'Penetration missile']);
  const dealing = Object.values(ITEMS).filter((item) => item.damageKind).map((item) => item.name).sort();
  assert.deepEqual(kinds.flatMap((k) => k.weapons).sort(), dealing);
});

test("the variant bar names the entry, the variant shown and where it is in the list", () => {
  const variants = [{ label: 'Arrowhead' }, { label: 'Needle' }, { label: 'Crescent' }];
  assert.equal(variantBar('Dart', variants, 1), 'Dart · Needle · 2 of 3');
  assert.equal(variantBar('Silo', [{ label: 'Silo' }], 0), 'Silo', 'one variant: the name alone');
});

test('the arrows wrap round the variants', () => {
  assert.equal(stepVariant(0, 3, 1), 1);
  assert.equal(stepVariant(2, 3, 1), 0);
  assert.equal(stepVariant(0, 3, -1), 2);
  assert.equal(stepVariant(0, 1, 1), 0);
});

test('a boss has a phase stepper of its three phases; nothing else has one', () => {
  const bosses = ENCOUNTER_SECTIONS.find((s) => s.title === 'Bosses').ids;
  assert.ok(bosses.length >= 5);
  for (const id of ENCOUNTER_IDS) assert.deepEqual(bossPhases(id), bosses.includes(id) ? [1, 2, 3] : [], id);
});
