// Every hint that names a key names the bound one (the key-rebinding design): the HUD's module, ability, secondary
// and consumable keys, the controls list, the dock's and hangar's slot titles and the settings page's sound line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeElement, installDom } from './domkit.js';
import { defaultBindings, rebind, setBindings } from '../src/input/bindings.js';
import { gunTiles, moduleTiles } from '../src/ui/deckmodel.js';
import { controlKeys } from '../src/ui/screens.js';
import { SLOT_GROUPS } from '../src/ui/dockmodel.js';
import { createSettings } from '../src/ui/settings.js';
import { mergeVolume } from '../src/audio/volume.js';
import { createModule } from '../src/sim/modules.js';
import { createAbility } from '../src/sim/abilities.js';

/** Run `fn` with each [action, code] rebound in turn, then put the defaults back. */
function withBound(pairs, fn) {
  setBindings(pairs.reduce((b, [action, code]) => rebind(b, action, code).bindings, defaultBindings()));
  try {
    fn();
  } finally {
    setBindings(defaultBindings());
  }
}

test('the HUD module and ability keys follow a rebind', () => {
  const player = { modules: [createModule('cloak', 1, 0), createModule('cloak', 1, 1)], ability: createAbility('armoursurge', 1) };
  assert.deepEqual(moduleTiles(player).map((r) => r.key), ['Q', 'E', 'X']);
  withBound([['module1', 'KeyG'], ['ability', 'KeyE']], () => {
    assert.deepEqual(moduleTiles(player).map((r) => r.key), ['G', 'X', 'E'], 'module 2 swapped onto X');
  });
});

test("the HUD secondary panel's keys follow a rebind", () => {
  const s = (slot) => ({ id: 'seeker', slot, level: 1, charges: 1, rechargeT: 0, stats: { charges: 1, recharge: 1 } });
  const player = { secondaries: [s(0), s(2)], selected: 0 };
  assert.deepEqual(gunTiles(player).map((r) => r.key), ['1', '3']);
  withBound([['secondary3', 'KeyZ']], () => assert.deepEqual(gunTiles(player).map((r) => r.key), ['1', 'Z']));
});

test('the controls list names every bound key, and Esc beside a rebound pause key', () => {
  assert.deepEqual(controlKeys(), {
    secondaries: '1 / 2 / 3 / 4 · wheel', modules: 'Q / E / C', ability: 'X', consumables: 'F / R',
    throttle: 'W / S', roll: 'A / D', boost: 'Space', brake: 'Shift', pause: 'Esc', sound: 'M', tuning: '`',
  });
  withBound([['throttleUp', 'ArrowUp'], ['pause', 'KeyZ'], ['useConsumable', 'KeyG'], ['secondary1', 'Numpad1'], ['brake', 'KeyB']], () => {
    const k = controlKeys();
    assert.equal(k.throttle, 'Up / S');
    assert.equal(k.pause, 'Z / Esc');
    assert.equal(k.consumables, 'G / R');
    assert.equal(k.secondaries, 'Num 1 / 2 / 3 / 4 · wheel');
    assert.equal(k.brake, 'B');
  });
});

test("the dock's slot titles name the bound keys", () => {
  assert.equal(SLOT_GROUPS.module.title(1), 'Module 2 · key E');
  withBound([['module2', 'KeyG'], ['ability', 'KeyV'], ['secondary1', 'KeyB']], () => {
    assert.equal(SLOT_GROUPS.module.title(1), 'Module 2 · key G');
    assert.equal(SLOT_GROUPS.module.taken(1), 'On key G');
    assert.equal(SLOT_GROUPS.ability.title(), 'Side ability · key V');
    assert.equal(SLOT_GROUPS.secondary.title(0), 'Slot 1 · key B');
  });
});

test("the settings page's sound line names the bound key", () => {
  installDom();
  const root = new FakeElement('div');
  const part = (tag, attrs) => {
    const e = root.appendChild(new FakeElement(tag));
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    return e;
  };
  part('div', { id: 'set-sliders' });
  part('section', { id: 'controls' });
  part('div', {}).className = 'set-body';
  const key = part('kbd', { 'data-sound-key': '' });
  const page = createSettings(root, {}, new EventTarget());
  withBound([['sound', 'KeyU']], () => {
    page.setVolume(mergeVolume(null, false));
    assert.equal(key.textContent, 'U');
  });
});
