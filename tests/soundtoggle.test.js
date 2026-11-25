import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeElement } from './domkit.js';
import { createSoundToggle } from '../src/ui/soundtoggle.js';

test('every sound toggle says plainly whether the sound is off, and a click on any turns it over', () => {
  const buttons = [new FakeElement('button'), new FakeElement('button')]; // the menus' corner and the pause row
  let clicks = 0;
  const toggle = createSoundToggle(buttons, () => clicks++);
  toggle.set(true);
  for (const button of buttons) {
    assert.equal(button.textContent, 'Sound off · M');
    assert.ok(button.classList.contains('off'));
  }
  toggle.set(false);
  for (const button of buttons) {
    assert.equal(button.textContent, 'Sound on · M');
    assert.ok(!button.classList.contains('off'));
  }
  buttons[1].click();
  assert.equal(clicks, 1);
});
