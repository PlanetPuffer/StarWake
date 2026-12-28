// Side abilities in the controls, the HUD, the dock's Loadout tab and the Shop (the sides design, §5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion } from 'three';
import { controlsFromInput } from '../src/input/input.js';
import { MODULE_ACTIONS, defaultBindings } from '../src/input/bindings.js';
import { createAimFrame } from '../src/input/aimframe.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createModule } from '../src/sim/modules.js';
import { createAbility } from '../src/sim/abilities.js';
import { MODULE_ICONS, moduleTiles } from '../src/ui/deckmodel.js';
import { abilityText } from '../src/ui/messages.js';
import { ABILITY_IDS, ITEMS, abilitiesOf } from '../src/sim/arsenal.js';
import { PRICES, shipStats, startingProgress } from '../src/sim/progress.js';
import { PLAYABLE_SIDES, SIDE_IDS, STANDING_RANKS } from '../src/sim/sides.js';
import { mergeLoadout } from '../src/sim/loadout.js';
import { hangarSections } from '../src/ui/hangar.js';
import { loadoutRows, pickLoadout } from '../src/ui/loadout.js';
import { SLOT_GROUPS } from '../src/ui/dockmodel.js';
import { messageFor } from '../src/ui/messages.js';

const DT = 1 / 60;
const fakeInput = (held = []) => ({
  fire: false, secondary: false, selectSlot: null, selectStep: 0, useConsumable: false, nextConsumable: false,
  locked: true, lockPending: false, steerArmed: true, cursor: { x: 400, y: 300 }, viewport: { width: 800, height: 600 }, isDown: (code) => held.includes(code), inChord: () => false,
});
const ship = { alive: true, flight: { quaternion: new Quaternion() } };

test('X is the side ability\'s key, no module\'s, with the brake held too', () => {
  const d = defaultBindings();
  assert.equal(d.ability, 'KeyX');
  assert.ok(!MODULE_ACTIONS.some((m) => d[m] === d.ability));
  const ability = (held) => controlsFromInput(fakeInput(held), createAimFrame(), ship, TUNING_DEFAULTS, DT).ability;
  assert.equal(ability([]), false);
  assert.equal(ability(['KeyX']), true);
  assert.equal(ability(['ShiftLeft', 'KeyX']), true);
});

test('the HUD shows the ability after the modules, on key X, cooling down as a module does', () => {
  const a = createAbility('armoursurge', 1);
  a.cooldown = a.stats.cooldown / 2;
  const rows = moduleTiles({ modules: [createModule('cloak', 1, 0)], ability: a });
  assert.deepEqual(rows.map((r) => [r.key, r.id, r.state]), [['Q', 'cloak', 'ready'], ['X', 'armoursurge', 'cooling']]);
  assert.equal(rows[1].word, 'ARMOUR');
  assert.ok(Math.abs(rows[1].share - 0.5) < 1 / a.stats.cooldown, 'its level risen half way, in whole seconds');
  assert.deepEqual(rows.map((r) => `${r.key}:${r.id}`), ['Q:cloak', 'X:armoursurge']);
  assert.deepEqual(moduleTiles({ modules: [], ability: null }), []);
  for (const id of ABILITY_IDS) assert.equal(typeof MODULE_ICONS[id], 'string', `${id} has an icon`);
});

/** A rich pilot flying for `side` at standing `rank`, owning `items` at level 1. */
function pilot(side, rank, items = []) {
  const p = startingProgress(1);
  p.credits = 100000;
  p.side = side;
  if (side && rank > 0) p.standing = { [side]: { points: STANDING_RANKS[rank - 1] } };
  for (const id of items) p.items[id] = 1;
  return p;
}

test('the Shop lists each side\'s abilities after its gear, each with its rank, sold only on its side from that rank', () => {
  const titles = hangarSections(pilot('compact', 1)).map((s) => s.title);
  assert.deepEqual(titles.slice(0, 5), ['Side', 'Meridian Compact gear', 'Meridian Compact abilities', 'Corvane Hegemony gear', 'Corvane Hegemony abilities']);
  const cards = (p, side) => hangarSections(p).find((s) => s.title === `${side} abilities`).cards;
  const p = pilot('compact', 1);
  assert.deepEqual(cards(p, 'Meridian Compact').map((c) => c.name), ['Arc burst', 'Phase blink', 'Beam surge', 'Aegis bubble', 'Call Needles', 'Barrier']);
  const [burst, , surge] = cards(p, 'Meridian Compact');
  assert.equal(burst.effect, 'Side ability · from rank 1 with the Compact');
  assert.equal(burst.label, `Unlock ${PRICES.unlock.arcburst}`);
  assert.equal(surge.label, `Rank 2 first · ${PRICES.unlock.beamsurge}`);
  assert.equal(cards(p, 'Corvane Hegemony')[0].label, `Fly for the Hegemony · ${PRICES.unlock.tractorclamp}`);
  for (const s of hangarSections(pilot('compact', 5))) {
    if (s.title.endsWith('abilities')) continue;
    for (const c of s.cards) assert.ok(!ABILITY_IDS.some((id) => c.key === `item:${id}`), `${s.title} lists no ability`);
  }
});

test('the loadout shows a side-ability slot for the flown side, and a pick there keeps the other side\'s', () => {
  const ship = shipStats(pilot('hegemony', 1));
  const saved = mergeLoadout({ abilities: { compact: { id: 'phaseblink', level: 1 }, hegemony: { id: 'armoursurge', level: 2 } } });
  const row = loadoutRows(saved, TUNING_DEFAULTS, ship).at(-1);
  assert.deepEqual([row.group, row.slot, row.id, row.level, row.name], ['ability', SIDE_IDS.indexOf('hegemony'), 'armoursurge', 2, 'Armour surge']);
  assert.deepEqual(row.stats.map(([label]) => label), ['Duration', 'Cooldown', 'Damage taken']);
  assert.ok(!loadoutRows(saved, TUNING_DEFAULTS, shipStats(pilot(null, 0))).some((r) => r.group === 'ability'), 'unaligned: no slot');
  const picked = pickLoadout(saved, { group: 'ability', slot: row.slot, id: 'tractorclamp' });
  assert.deepEqual(picked.abilities, { compact: { id: 'phaseblink', level: 1 }, hegemony: { id: 'tractorclamp', level: 1 }, bloom: null, none: null });
  assert.equal(pickLoadout(picked, { group: 'ability', slot: row.slot, id: '' }).abilities.hegemony, null, 'it may be left empty');
  assert.equal(SLOT_GROUPS.ability.title(row.slot), 'Side ability · key X');
  assert.equal(SLOT_GROUPS.ability.emptyFrom, 0);
  for (const id of ABILITY_IDS) {
    const r = loadoutRows(mergeLoadout({ abilities: { [ITEMS[id].side]: { id, level: 1 } } }), TUNING_DEFAULTS, shipStats(pilot(ITEMS[id].side, 1))).at(-1);
    assert.ok(r.stats.length > 0 && r.stats.every(([, text]) => !text.includes('NaN') && !text.includes('undefined')), id);
  }
});

test('a refused clamp says why; a started ability says nothing: its dial shows it', () => {
  assert.equal(abilityText({ type: 'abilityRefused', id: 'tractorclamp', reason: 'none' }), 'NO TARGET TO CLAMP');
  assert.equal(abilityText({ type: 'abilityRefused', id: 'tractorclamp', reason: 'big' }), 'TOO BIG TO CLAMP');
  assert.equal(abilityText({ type: 'abilityRefused', id: 'tractorclamp', reason: 'far' }), 'OUT OF CLAMP REACH');
  assert.equal(abilityText({ type: 'abilityRefused', id: 'tractorclamp', reason: 'fast' }), 'HELD FAST · NO CLAMP');
  assert.equal(messageFor({ type: 'ability', id: 'armoursurge', on: true }, {}), null);
  assert.equal(abilityText({ type: 'abilityRefused', id: 'needles', reason: 'wing' }), 'WING FULL · NO ROOM');
  assert.equal(abilityText({ type: 'abilityRefused', id: 'talons', reason: 'phase' }), 'NO FIGHTERS NOW');
});

test("the Bloom's refusals say why in their own words", () => {
  assert.equal(abilityText({ type: 'abilityRefused', id: 'launchrider', reason: 'none' }), 'NO TARGET TO RIDE');
  assert.equal(abilityText({ type: 'abilityRefused', id: 'launchrider', reason: 'far' }), 'OUT OF RIDER REACH');
  assert.equal(abilityText({ type: 'abilityRefused', id: 'launchrider', reason: 'held' }), 'NO RIDER CAN TAKE IT');
  assert.equal(abilityText({ type: 'abilityRefused', id: 'wakewreck', reason: 'none' }), 'NO FRESH WRECK NEAR');
  assert.equal(abilityText({ type: 'abilityRefused', id: 'callshoal', reason: 'phase' }), 'NOTHING TO HUNT NOW');
  assert.equal(messageFor({ type: 'ability', id: 'callshoal', on: true }, {}), null);
  assert.equal(abilityText({ type: 'abilityRefused', id: 'regrow', reason: 'whole' }), 'NOTHING TO REGROW');
  for (const id of ['regrow', 'acidspit', 'shed']) assert.equal(messageFor({ type: 'ability', id, on: true }, {}), null, id);
});

test("the dock's Loadout shows each of the Bloom's six with its own numbers", () => {
  const ship = shipStats(pilot('bloom', 5));
  const shown = (id) => loadoutRows(mergeLoadout({ abilities: { bloom: { id, level: 1 } } }), TUNING_DEFAULTS, ship).at(-1).stats.map(([label]) => label);
  assert.deepEqual(abilitiesOf('bloom').map((id) => loadoutRows(mergeLoadout({ abilities: { bloom: { id, level: 1 } } }), TUNING_DEFAULTS, ship).at(-1).id), abilitiesOf('bloom'));
  assert.deepEqual(shown('regrow'), ['Hull regrown', 'Cooldown']);
  assert.deepEqual(shown('acidspit'), ['Damage', 'Burn', 'Burns for', 'Reach', 'Cooldown']);
  assert.deepEqual(shown('shed'), ['Husk lasts', 'Cooldown', 'Husk draws within', 'Missiles turned within']);
});

test('every ability names its rule in its blurb', () => {
  for (const side of PLAYABLE_SIDES) for (const id of abilitiesOf(side)) assert.ok(ITEMS[id].blurb.length > 40, id);
});
