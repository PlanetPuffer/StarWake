// How a space event is drawn (src/render/spaceevents.js): when anything is, what tells you that you are in a flare, and
// a comet where it has got to.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { createSpaceEvents } from '../src/render/spaceevents.js';
import { FIXED_DT } from '../src/platform/loop.js';
import { COMET, FLARE } from '../src/sim/spaceevents.js';

const pen = new Proxy({}, { get: (_, k) => (k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
globalThis.document ??= { createElement: () => ({ getContext: () => pen }) };

const ship = (x, shield = 50) => ({ alive: true, mount: null, radius: 3, flight: { position: new Vector3(x, 0, -500) }, dmg: { shield } });

/** A flare along -z from the origin, lit all along, and what is drawn of it. */
function scene(space = { kind: 'flare', phase: 'on', t: 10, from: new Vector3(), dir: new Vector3(0, 0, -1), length: 2000, front: 2000 }) {
  const root = new Group(), sim = { space, player: ship(400), enemies: [], wing: [], freighters: [] }, view = createSpaceEvents(sim, root, (s) => s.flight, () => () => {});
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

/** A comet flying along -x from the origin, its trail behind it, and its lump as drawn. */
function comet(phase, t) {
  const rock = { velocity: new Vector3(-COMET.speed, 0, 0), alive: true }, space = { kind: 'comet', phase, t, from: new Vector3(), dir: new Vector3(1, 0, 0), length: COMET.tail, rock };
  const s = scene(space), group = s.root.getObjectByName('comet');
  return { ...s, group, lump: group.getObjectByName('lump') };
}

test('a comet is drawn once, dark, as the sector is made ready, comes up out of the dark, and is gone when it is over', () => {
  const { sim, view, group, lump } = comet('idle', 0);
  view.update(0, 'high');
  assert.equal(group.visible, true, 'compiled before it comes');
  assert.equal(lump.material.opacity, 0);
  view.update(0.1, 'high');
  assert.equal(group.visible, false);
  Object.assign(sim.space, { phase: 'warn', t: 0.5 });
  view.update(1, 'high');
  const dim = lump.material.opacity;
  assert.ok(group.visible && dim > 0 && dim < 0.5, `${dim}`);
  sim.space.t = 7;
  view.update(2, 'low');
  assert.equal(lump.material.opacity, 1);
  sim.space.phase = 'over';
  view.update(3, 'high');
  assert.equal(group.visible, false);
});

test('its lump is drawn between the steps of the sim, not in jumps', () => {
  const { view, lump } = comet('on', 1), step = COMET.speed * FIXED_DT;
  for (const alpha of [0, 0.5, 1]) {
    view.update(0, 'high', alpha);
    assert.ok(Math.abs(lump.position.x - step * (1 - alpha)) < 1e-9, `${alpha}: ${lump.position.x}`);
  }
  view.update(0, 'high'); // a frame again as it stood
  assert.equal(lump.position.x, 0);
});
