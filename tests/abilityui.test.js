// Side abilities in the controls, the HUD, the dock's Loadout tab and the Shop (the sides design, §5).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Quaternion } from 'three';
import { ABILITY_KEY, MODULE_KEYS, controlsFromInput } from '../src/input/input.js';
import { createAimFrame } from '../src/input/aimframe.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { createModule } from '../src/sim/modules.js';
import { createAbility } from '../src/sim/abilities.js';
import { MODULE_ICONS, moduleLayout, moduleRows } from '../src/ui/hud.js';
import { ABILITY_IDS, ITEMS, abilitiesOf } from '../src/sim/arsenal.js';

const DT = 1 / 60;
const fakeInput = (held = []) => ({
  fire: false, secondary: false, selectSlot: null, selectStep: 0, useConsumable: false, nextConsumable: false,
  locked: true, lockPending: false, steerArmed: true, cursor: { x: 400, y: 300 }, viewport: { width: 800, height: 600 }, isDown: (code) => held.includes(code),
});
const ship = { alive: true, flight: { quaternion: new Quaternion() } };

test('X is the side ability\'s key, no module\'s, and not with Shift', () => {
  assert.equal(ABILITY_KEY, 'KeyX');
  assert.ok(!MODULE_KEYS.includes(ABILITY_KEY));
  const ability = (held) => controlsFromInput(fakeInput(held), createAimFrame(), ship, TUNING_DEFAULTS, DT).ability;
  assert.equal(ability([]), false);
  assert.equal(ability(['KeyX']), true);
  assert.equal(ability(['ShiftLeft', 'KeyX']), false);
});

test('the HUD shows the ability after the modules, on key X, cooling down as a module does', () => {
  const a = createAbility('armoursurge', 1);
  a.cooldown = a.stats.cooldown / 2;
  const rows = moduleRows({ modules: [createModule('cloak', 1, 0)], ability: a });
  assert.deepEqual(rows.map((r) => [r.key, r.id, r.state]), [['Q', 'cloak', 'ready'], ['X', 'armoursurge', 'cooling']]);
  assert.equal(rows[1].name, 'ARMOUR SURGE');
  assert.ok(Math.abs(rows[1].sweep - 0.5) < 1e-9);
  assert.equal(moduleLayout(rows), 'Q:cloak|X:armoursurge');
  assert.deepEqual(moduleRows({ modules: [], ability: null }), []);
  for (const id of ABILITY_IDS) assert.equal(typeof MODULE_ICONS[id], 'string', `${id} has an icon`);
});

test('every ability names its rule in its blurb', () => {
  for (const side of ['compact', 'hegemony']) for (const id of abilitiesOf(side)) assert.ok(ITEMS[id].blurb.length > 40, id);
});
