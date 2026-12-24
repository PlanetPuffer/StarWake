// How a solar flare is drawn (src/render/spaceevents.js): when anything is, and what tells you that you are in it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { createSpaceEvents } from '../src/render/spaceevents.js';
import { FLARE } from '../src/sim/spaceevents.js';

const pen = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => pen }) };

const ship = (x, shield = 50) => ({ alive: true, mount: null, radius: 3, flight: { position: new Vector3(x, 0, -500) }, dmg: { shield } });

/** A flare along -z from the origin, lit all along, and what is drawn of it. */
function scene(space = { kind: 'flare', phase: 'on', t: 10, from: new Vector3(), dir: new Vector3(0, 0, -1), length: 2000, front: 2000 }) {
  const root = new Group(), sim = { space, player: ship(400), enemies: [], wing: [], freighters: [] }, view = createSpaceEvents(sim, root, (s) => s.flight);
  const group = root.getObjectByName('flare'), at = (type) => group.children.filter((c) => c.isMesh && c.geometry.type === type)[0];
  return { root, sim, view, group, shell: group && at('SphereGeometry'), flames: () => group.children.filter((c) => c.isSprite && c.visible) };
}

test('a sector with no event draws nothing; one with one draws it once, dark, as the sector is made ready, then only while it shows', () => {
  const none = scene(null);
  none.view.update(0, 'high');
  assert.equal(none.root.children.length, 0);
  const { sim, view, group } = scene();
  sim.space.phase = 'idle';
  view.update(0, 'high');
  assert.equal(group.visible, true, 'compiled before it comes');
  for (const [phase, seen] of [['idle', false], ['warn', true], ['on', true], ['over', false]]) {
    sim.space.phase = phase;
    view.update(1, 'high');
    assert.equal(group.visible, seen, phase);
  }
});

test('your shield shimmers while it holds and you are in the fire; once it is gone your hull trails flame; clear of it, neither', () => {
  const { sim, view, shell, flames } = scene(), { player } = sim;
  view.update(0, 'high');
  assert.equal(shell.visible, false, 'beside it');
  player.flight.position.x = FLARE.radius - 10;
  view.update(1, 'high');
  assert.equal(shell.visible, true);
  assert.deepEqual(shell.position.toArray(), player.flight.position.toArray());
  assert.equal(flames().length, 0);
  player.dmg.shield = 0;
  view.update(2, 'high');
  assert.equal(shell.visible, false);
  assert.ok(flames().length > 0);
  player.flight.position.x = FLARE.radius + 10;
  view.update(3, 'high');
  assert.equal(shell.visible, false);
  assert.equal(flames().length, 0);
});

test('a raider and a wingman in it trail flame; one beside it, a mounted part and a wreck do not', () => {
  const { sim, view, flames } = scene();
  sim.enemies.push(ship(0));
  sim.wing.push(ship(20));
  view.update(0, 'high');
  const two = flames().length;
  assert.ok(two > 0);
  sim.enemies.push(ship(FLARE.radius + 1), { ...ship(0), mount: {} }, { ...ship(0), alive: false });
  view.update(1, 'high');
  assert.equal(flames().length, two);
});
