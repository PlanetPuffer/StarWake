import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeElement } from './domkit.js';
import { createSoundSliders } from '../src/ui/soundsliders.js';
import { createSoundToggle } from '../src/ui/soundtoggle.js';

test('the sound toggle says plainly whether the sound is off, and a click turns it over', () => {
  const button = new FakeElement('button');
  let clicks = 0;
  const toggle = createSoundToggle(button, () => clicks++);
  toggle.set(true);
  assert.equal(button.textContent, 'Sound off · M');
  assert.ok(button.classList.contains('off'));
  toggle.set(false);
  assert.equal(button.textContent, 'Sound on · M');
  assert.ok(!button.classList.contains('off'));
  button.click();
  assert.equal(clicks, 1);
});

test('the two sliders stand where the volume does and say which was moved, and to what', () => {
  const root = new FakeElement('div');
  for (const name of ['music', 'effects']) {
    const s = new FakeElement('input');
    s.setAttribute('name', name);
    root.append(s);
  }
  const moves = [], sliders = createSoundSliders(root, (...m) => moves.push(m));
  sliders.set({ music: 0.55, effects: 0 });
  const [music, effects] = root.children;
  assert.deepEqual([music.value, effects.value], [55, 0]);
  effects.value = '40';
  effects.dispatch('input');
  assert.deepEqual(moves, [['effects', 0.4]]);
});
