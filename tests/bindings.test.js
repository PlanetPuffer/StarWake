import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTIONS, ACTION_IDS, DEBUG_CODES, actionOf, defaultBindings, keyLabel, keyOf, keyText, mergeBindings, pressAction, pressRefusal, rebind, setBindings,
} from '../src/input/bindings.js';

const press = (code, mods = {}) => ({ code, shiftKey: false, ctrlKey: false, altKey: false, metaKey: false, ...mods });
const codes = (b) => ACTION_IDS.map((id) => b[id]);
const unique = (b) => new Set(codes(b)).size === ACTION_IDS.length;

test("the defaults are today's keys, one per action, none shared", () => {
  const d = defaultBindings();
  assert.deepEqual(d, {
    throttleUp: 'KeyW', throttleDown: 'KeyS', rollLeft: 'KeyA', rollRight: 'KeyD', boost: 'Space',
    module1: 'KeyQ', module2: 'KeyE', module3: 'KeyC', ability: 'KeyX', useConsumable: 'KeyF', nextConsumable: 'KeyR',
    secondary1: 'Digit1', secondary2: 'Digit2', secondary3: 'Digit3', secondary4: 'Digit4',
    pause: 'Escape', sound: 'KeyM', tuning: 'Backquote',
  });
  assert.ok(unique(d));
  assert.equal(ACTIONS.length, ACTION_IDS.length);
  for (const a of ACTIONS) assert.ok(a.label, a.id);
  for (const code of codes(d)) assert.ok(!DEBUG_CODES.includes(code), `${code} is a debug key`);
});

test('labels are readable', () => {
  const cases = { KeyQ: 'Q', Digit3: '3', Space: 'Space', Backquote: '`', ArrowUp: 'Up', Escape: 'Esc', Numpad5: 'Num 5', Semicolon: ';', Enter: 'Enter' };
  for (const [code, label] of Object.entries(cases)) assert.equal(keyLabel(code), label, code);
});

test('rebinding to a free key moves the action, and leaves the rest', () => {
  const r = rebind(defaultBindings(), 'throttleUp', 'ArrowUp');
  assert.equal(r.refused, undefined);
  assert.equal(r.swapped, null);
  assert.equal(r.bindings.throttleUp, 'ArrowUp');
  assert.deepEqual({ ...r.bindings, throttleUp: 'KeyW' }, defaultBindings());
});

test('rebinding to a taken key swaps the two', () => {
  const r = rebind(defaultBindings(), 'module1', 'KeyW');
  assert.equal(r.swapped, 'throttleUp');
  assert.equal(r.bindings.module1, 'KeyW');
  assert.equal(r.bindings.throttleUp, 'KeyQ');
  assert.ok(unique(r.bindings));
});

test("rebinding an action to its own key changes nothing", () => {
  const d = defaultBindings();
  const r = rebind(d, 'boost', 'Space');
  assert.deepEqual(r.bindings, d);
  assert.equal(r.swapped, null);
});

test('reserved keys and presses are refused, each with its reason', () => {
  const d = defaultBindings();
  const cases = [
    ['throttleUp', press('ShiftLeft', { shiftKey: true }), /modifier/i],
    ['throttleUp', press('ControlRight', { ctrlKey: true }), /modifier/i],
    ['throttleUp', press('CapsLock'), /modifier/i],
    ['throttleUp', press('KeyG', { shiftKey: true }), /single key/i],
    ['throttleUp', press('KeyG', { ctrlKey: true }), /single key/i],
    ['throttleUp', press('KeyI'), /debug/i],
    ['module1', press('KeyP'), /debug/i],
    ['throttleUp', press('Tab'), /tab/i],
    ['throttleUp', press('F5'), /browser/i],
    ['throttleUp', press('Escape'), /esc/i],
    ['throttleUp', press(''), /.+/],
  ];
  for (const [action, p, reason] of cases) {
    const why = pressRefusal(action, p);
    assert.match(why ?? '', reason, `${action} ← ${p.code}`);
    const r = rebind(d, action, p);
    assert.equal(r.bindings, d, `${p.code} changed the bindings`);
    assert.equal(r.refused, why);
  }
  assert.equal(pressRefusal('pause', press('Escape')), null, 'pause may go back to Esc');
  assert.equal(pressRefusal('throttleUp', press('KeyG')), null);
});

test('a swap that would hand Esc to another action is refused', () => {
  const r = rebind(defaultBindings(), 'pause', 'KeyQ');
  assert.match(r.refused, /esc/i);
  assert.deepEqual(r.bindings, defaultBindings());
  const moved = rebind(defaultBindings(), 'pause', 'KeyZ').bindings;
  assert.equal(moved.pause, 'KeyZ');
  assert.equal(rebind(moved, 'pause', 'Escape').bindings.pause, 'Escape');
});

test('reset is the defaults, a fresh copy', () => {
  const a = defaultBindings();
  a.boost = 'KeyB';
  assert.equal(defaultBindings().boost, 'Space');
});

test('merging: nothing saved, or junk, is the defaults', () => {
  for (const saved of [null, undefined, 42, 'KeyW', [], { throttleUp: 7 }]) assert.deepEqual(mergeBindings(saved), defaultBindings(), JSON.stringify(saved));
});

test('merging keeps every valid saved key, per action, and drops the rest to defaults', () => {
  const saved = { throttleUp: 'ArrowUp', boost: 'KeyB', module1: 'KeyI', ability: 'Escape', unknown: 'KeyZ', rollLeft: 'ShiftLeft', sound: 42 };
  const m = mergeBindings(saved);
  assert.equal(m.throttleUp, 'ArrowUp');
  assert.equal(m.boost, 'KeyB');
  assert.equal(m.module1, 'KeyQ', 'a debug key falls back');
  assert.equal(m.ability, 'KeyX', 'Esc is pause only');
  assert.equal(m.rollLeft, 'KeyA', 'a modifier falls back');
  assert.equal(m.sound, 'KeyM');
  assert.equal(m.unknown, undefined);
  assert.ok(unique(m));
});

test("merging never shares a key: an action whose default another took gets a free default", () => {
  // An older save where module 1 moved to W but throttle up was never written.
  const m = mergeBindings({ module1: 'KeyW' });
  assert.equal(m.module1, 'KeyW');
  assert.equal(m.throttleUp, 'KeyQ', 'the key module 1 left');
  assert.ok(unique(m));
  // A corrupt save with two actions on one key: the first keeps it.
  const d = mergeBindings({ throttleUp: 'KeyG', throttleDown: 'KeyG' });
  assert.equal(d.throttleUp, 'KeyG');
  assert.equal(d.throttleDown, 'KeyS');
  assert.ok(unique(d));
  // Pause on another action's key with nothing else saved: that action's only free key would be Esc, so the defaults.
  assert.deepEqual(mergeBindings({ pause: 'KeyQ' }), defaultBindings());
  // An action whose default was taken waits until every other has its own, so none is pushed off a free default.
  const w = mergeBindings({ pause: 'KeyZ', module1: 'KeyW' });
  assert.equal(w.throttleUp, 'KeyQ');
  assert.equal(w.module2, 'KeyE');
  assert.ok(unique(w));
});

test('a merge of a full set is that set', () => {
  const b = rebind(rebind(defaultBindings(), 'module1', 'KeyW').bindings, 'pause', 'KeyZ').bindings;
  assert.deepEqual(mergeBindings(JSON.parse(JSON.stringify(b))), b);
});

test('a corrupt save naming no real key falls back to the default', () => {
  const m = mergeBindings({ throttleUp: 'banana', boost: 'KeyB', rollLeft: 'Numpad4', rollRight: 'Slash' });
  assert.equal(m.throttleUp, 'KeyW');
  assert.equal(m.boost, 'KeyB');
  assert.equal(m.rollLeft, 'Numpad4');
  assert.equal(m.rollRight, 'Slash');
  assert.match(pressRefusal('boost', press('banana')), /.+/);
});

test('a press is its action only unmodified: a Shift, Ctrl, Alt or Meta chord is no action (the debug layer)', () => {
  setBindings(rebind(defaultBindings(), 'sound', 'KeyC').bindings);
  try {
    assert.equal(pressAction(press('KeyC')), 'sound');
    for (const mod of ['shiftKey', 'ctrlKey', 'altKey', 'metaKey']) assert.equal(pressAction(press('KeyC', { [mod]: true })), null, mod);
    assert.equal(pressAction(press('KeyZ')), null);
  } finally {
    setBindings(defaultBindings());
  }
});

test('the live bindings: what the game reads, by action and by key', () => {
  setBindings(defaultBindings());
  assert.equal(keyOf('throttleUp'), 'KeyW');
  assert.equal(actionOf('KeyW'), 'throttleUp');
  assert.equal(actionOf('KeyZ'), null);
  setBindings(rebind(defaultBindings(), 'module1', 'KeyW').bindings);
  assert.equal(keyOf('module1'), 'KeyW');
  assert.equal(keyText('throttleUp'), 'Q');
  assert.equal(actionOf('KeyQ'), 'throttleUp');
  setBindings(defaultBindings());
});
