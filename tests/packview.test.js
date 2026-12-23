// The pack as drawn (src/render/pack.js): one instanced mesh and one glow, the trails on High only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createPackState } from '../src/sim/pack.js';

globalThis.document ??= { createElement: () => ({ getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }) }) };
const { createPackView } = await import('../src/render/pack.js');

const player = { landing: null, cloaked: false, flight: { quaternion: new THREE.Quaternion() } };
const pack = () => {
  const state = createPackState();
  for (const d of state.drones.slice(0, 6)) d.alive = true;
  return state;
};

test('the whole pack is at most three draws: a body instanced, a glow from Medium, trails on High', () => {
  const scene = new THREE.Scene(), view = createPackView(scene, 7), state = pack();
  const drawn = (quality) => { view.update(state, player, 1, 0, quality); return scene.children.filter((o) => o.visible).map((o) => o.name); };
  assert.equal(scene.children.length, 3);
  assert.deepEqual(drawn('low'), ['pack']);
  assert.deepEqual(drawn('high'), ['pack', 'packGlow', 'packTrail']);
  assert.equal(scene.getObjectByName('pack').count, 6);
  state.drones[2].alive = false;
  drawn('high');
  assert.equal(scene.getObjectByName('pack').count, 5);
  view.update(state, { ...player, landing: {} }, 1, 0, 'high');
  assert.ok(scene.children.every((o) => !o.visible), 'aboard: stowed');
  view.dispose();
  assert.equal(scene.children.length, 0);
});
