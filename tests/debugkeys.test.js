// The debug keys (src/input/debugkeys.js; the brake and flames design, §3): every chord fires with Tab in flight and
// fires no action with it, none with Shift, and the dock between runs keeps Shift+C.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Quaternion } from 'three';
import { installDom } from './domkit.js';
import { createInput, controlsFromInput } from '../src/input/input.js';
import { createAimFrame } from '../src/input/aimframe.js';
import { TUNING_DEFAULTS } from '../src/sim/tuning.js';
import { DEBUG_KEYS, DEBUG_ROWS, debugCommand } from '../src/input/debugkeys.js';
import { ACTIONS, DEBUG_CODES, keyLabel } from '../src/input/bindings.js';

const press = (code, more = {}) => ({ code, shiftKey: false, ...more });
const chords = DEBUG_ROWS.filter((r) => r.tab).flatMap((r) => Object.entries(r.keys));
const dock = DEBUG_ROWS.filter((r) => r.dock).flatMap((r) => Object.entries(r.keys));
const plain = DEBUG_ROWS.filter((r) => !r.tab && !r.dock).flatMap((r) => Object.entries(r.keys));

test('every chord is its command with Tab in flight, and only there', () => {
  assert.equal(chords.length, 55);
  assert.equal(new Set(chords.map(([code]) => code)).size, chords.length, 'a key with two chords');
  for (const [code, command] of chords) {
    assert.deepEqual(debugCommand(press(code), 'playing', true), command, code);
    for (const mode of ['hangar', 'paused', 'aboard', 'route', 'title', 'tuning', 'summary']) assert.equal(debugCommand(press(code), mode, true), null, `${code} in ${mode}`);
  }
});

test('no chord fires with Shift in flight: a braking pilot gets the plain key, or nothing', () => {
  const plainOf = Object.fromEntries(plain);
  for (const [code] of chords) assert.deepEqual(debugCommand(press(code, { shiftKey: true }), 'playing', false), plainOf[code] ?? null, code);
});

test("the plain debug keys are the ones no action may be bound to, and answer in flight, with Tab where it has no chord there", () => {
  assert.deepEqual(plain.map(([code]) => code).sort(), [...DEBUG_CODES].sort());
  for (const [code, command] of plain) {
    assert.deepEqual(debugCommand(press(code), 'playing', false), command);
    assert.equal(debugCommand(press(code), 'hangar', false), null);
  }
  assert.deepEqual(debugCommand(press('KeyJ'), 'playing', true), ['loseBattle']);
  assert.deepEqual(debugCommand(press('KeyO'), 'playing', false), ['arena']);
  assert.deepEqual(debugCommand(press('KeyK'), 'playing', true), ['wake']);
});

test('in the dock between runs the credits key stays Shift+C, and Shift+B shows the base', () => {
  assert.deepEqual(debugCommand(press('KeyI', { shiftKey: true }), 'hangar', false), ['satellite'], 'and Shift+I a satellite over it');
  assert.deepEqual(debugCommand(press('KeyG', { shiftKey: true }), 'hangar', false), ['garage'], 'and Shift+G the Garage for sale');
  assert.deepEqual(debugCommand(press('KeyB', { shiftKey: true }), 'hangar', false), ['base']);
  assert.equal(debugCommand(press('KeyB'), 'hangar', false), null);
  assert.deepEqual(debugCommand(press('KeyW', { shiftKey: true }), 'hangar', false), ['given'], 'and Shift+W the Starwake');
  assert.deepEqual(debugCommand(press('KeyC', { shiftKey: true }), 'hangar', false), ['credits']);
  assert.equal(debugCommand(press('KeyC'), 'hangar', false), null);
  for (const a of ACTIONS) if (!['KeyC', 'KeyB', 'KeyW'].includes(a.key)) assert.equal(debugCommand(press(a.key, { shiftKey: true }), 'hangar', false), null, a.id);
});

test('the list names each chord by Tab and its keys', () => {
  assert.equal(DEBUG_KEYS.length, DEBUG_ROWS.length);
  DEBUG_KEYS.forEach(([label, text], i) => {
    const { tab, keys } = DEBUG_ROWS[i], codes = Object.keys(keys);
    assert.ok(text, label);
    assert.equal(label.startsWith('Tab+'), tab === true, label);
    for (const code of [codes[0], codes.at(-1)]) assert.ok(label.includes(keyLabel(code)), `${label}: ${code}`);
  });
  assert.deepEqual(DEBUG_KEYS.filter((row) => row.join().includes('Shift')).map(([label]) => label), ['Tab+C', 'Shift+B', 'Shift+I', 'Shift+G', 'Shift+W'], 'only the dock keeps a Shift key');
});

test('main.js does every command the table names', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8');
  const table = main.slice(main.indexOf('const DEBUG_COMMANDS = {'), main.indexOf('};', main.indexOf('const DEBUG_COMMANDS = {')));
  const does = [...table.matchAll(/^  (\w+):/gm)].map(([, name]) => name).sort();
  assert.deepEqual(does, [...new Set([...chords, ...plain, ...dock].map(([, [name]]) => name))].sort());
});

test('no chord is an action too, whatever its key is bound to', () => {
  installDom();
  const win = new EventTarget();
  Object.assign(globalThis, { window: Object.assign(win, { innerWidth: 800, innerHeight: 600 }) });
  globalThis.document.addEventListener ??= () => {};
  const canvas = new EventTarget();
  const input = createInput(canvas, { tuning: TUNING_DEFAULTS, aim: createAimFrame() });
  input.active = true;
  const send = (type, code) => win.dispatchEvent(Object.assign(new Event(type), { code, shiftKey: false, repeat: false }));
  const player = { alive: true, flight: { quaternion: new Quaternion() }, secondaries: [0, 1, 2, 3].map((slot) => ({ slot })), selected: 0 };
  for (const [code] of chords) for (const first of ['Tab', code]) {
    send('keydown', 'Tab');
    send('keydown', code);
    send('keyup', first);
    const c = controlsFromInput(input, createAimFrame(), player, TUNING_DEFAULTS, 1 / 60);
    assert.deepEqual([c.modules, c.ability, c.select, c.emptySlot, c.useConsumable, c.nextConsumable], [[false, false, false], false, null, null, false, false], code);
    send('keyup', code);
    send('keyup', 'Tab');
  }
});
