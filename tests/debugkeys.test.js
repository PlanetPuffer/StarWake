// The debug keys (src/input/debugkeys.js; the brake and flames design, §3): every chord fires with Tab in flight and
// fires no action with it, none with Shift, and the dock between runs keeps Shift+C.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEBUG_KEYS, DEBUG_ROWS, debugCommand } from '../src/input/debugkeys.js';
import { ACTIONS, DEBUG_CODES, keyLabel } from '../src/input/bindings.js';

const press = (code, more = {}) => ({ code, shiftKey: false, ...more });
const chords = DEBUG_ROWS.filter((r) => r.tab).flatMap((r) => Object.entries(r.keys));
const plain = DEBUG_ROWS.filter((r) => !r.tab).flatMap((r) => Object.entries(r.keys));

test('every chord is its command with Tab in flight, and only there', () => {
  assert.equal(chords.length, 36);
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
  assert.deepEqual(debugCommand(press('KeyI'), 'playing', true), ['invincible']);
});

test('in the dock between runs the credits key stays Shift+C', () => {
  assert.deepEqual(debugCommand(press('KeyC', { shiftKey: true }), 'hangar', false), ['credits']);
  assert.equal(debugCommand(press('KeyC'), 'hangar', false), null);
  for (const a of ACTIONS) if (a.key !== 'KeyC') assert.equal(debugCommand(press(a.key, { shiftKey: true }), 'hangar', false), null, a.id);
});

test('the list names each chord by Tab and its keys', () => {
  assert.equal(DEBUG_KEYS.length, DEBUG_ROWS.length);
  DEBUG_KEYS.forEach(([label, text], i) => {
    const { tab, keys } = DEBUG_ROWS[i], codes = Object.keys(keys);
    assert.ok(text, label);
    assert.equal(label.startsWith('Tab+'), tab === true, label);
    for (const code of [codes[0], codes.at(-1)]) assert.ok(label.includes(keyLabel(code)), `${label}: ${code}`);
  });
  assert.deepEqual(DEBUG_KEYS.filter((row) => row.join().includes('Shift')).map(([label]) => label), ['Tab+C'], 'only the dock keeps a Shift key');
});
