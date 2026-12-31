// What the rogues' cruiser is heard by (src/audio/sheathear.js) and what the comms say of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSheathEar } from '../src/audio/sheathear.js';
import { messageFor } from '../src/ui/messages.js';

function ear() {
  const played = [];
  const audio = new Proxy({}, { get: (_, name) => (place) => played.push({ name, level: place.level, least: place.least }) });
  const hear = createSheathEar(audio, (pos, { least = 0, level = 1 } = {}) => ({ least, level }));
  return { played, told: (what, time, more = {}) => hear.told({ type: 'sheath', what, id: 1, pos: {}, ...more }, time) };
}

test('it is heard launching, opening and shutting', () => {
  const { played, told } = ear();
  told('launch', 1); told('opens', 2); told('home', 3);
  assert.deepEqual(played.map((p) => p.name), ['jetLeap', 'cageShuts', 'cageShuts']);
});

test('its jets hiss by how hard they push, one hiss at a time however they flicker', () => {
  const { played, told } = ear();
  for (let i = 0; i < 60; i++) told('jet', 10 + i / 60, { push: i % 2 });
  assert.equal(played.length, 1);
  told('jet', 11.2, { push: 1 });
  assert.equal(played.length, 2);
  assert.ok(played.every((p) => p.name === 'jetsCatch') && played[0].level < played[1].level, JSON.stringify(played));
});

test('a new run, its time begun again, is heard at once', () => {
  const { played, told } = ear();
  told('jet', 40, { push: 1 }); told('jet', 2, { push: 1 });
  assert.equal(played.length, 2);
});

test('the comms say it comes, that it leaves hurt, and that it breaks up', () => {
  const says = (ev) => messageFor(ev, {})?.news.text;
  assert.match(says({ type: 'sheath', what: 'comes' }), /^A ROGUE CRUISER IS HERE/);
  assert.match(says({ type: 'sheath', what: 'leaves' }), /^THE ROGUE CRUISER IS HURT/);
  assert.equal(says({ type: 'cruiserDown', design: 'sheath' }), 'THE ROGUE CRUISER IS BREAKING UP');
  for (const what of ['opens', 'home', 'launch', 'jet', 'gone']) assert.equal(messageFor({ type: 'sheath', what }, {}), null, what);
});
