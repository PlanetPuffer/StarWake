// The decoy's look: a small beacon in the ally colour, strobing, that fades out in its last moments.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECOY_FADE, createDecoy, decoyAlpha, decoyOpen, decoyStrobe } from '../src/render/decoy.js';
import { stubCanvas } from './kithull.js';

stubCanvas(); // its glow is a canvas texture

test('the beacon is steady until its last moments, then fades out', () => {
  assert.equal(decoyAlpha(4), 1);
  assert.equal(decoyAlpha(DECOY_FADE), 1);
  assert.ok(Math.abs(decoyAlpha(DECOY_FADE / 2) - 0.5) < 1e-9);
  assert.equal(decoyAlpha(0), 0);
});

test('it strobes between a glow and a flash, twice a second', () => {
  const samples = Array.from({ length: 200 }, (_, i) => decoyStrobe(i / 200));
  assert.ok(Math.min(...samples) >= 0.3 && Math.max(...samples) <= 1);
  assert.ok(Math.max(...samples) > 0.95 && Math.min(...samples) < 0.45, 'it flashes');
  for (const t of [0.1, 0.33, 0.77]) assert.ok(Math.abs(decoyStrobe(t) - decoyStrobe(t + 0.5)) < 1e-9, 'twice a second');
});

// A Shed's husk (the creature expansion, PR 4c) is a decoy of your old skin: drawn as a hollow shell of the Bloom's
// flesh in place of the beacon, fading out as the beacon does.
test("a shed's husk is drawn as a hollow shell, not the beacon; a decoy as the beacon", async () => {
  const { Vector3 } = await import('three');
  const view = createDecoy();
  const shown = () => Object.fromEntries(view.object.children.map((c) => [c.name, c.visible]));
  const lure = (husk) => ({ husk, left: 3, flight: { position: new Vector3(1, 2, 3) } });
  view.sync(lure(true), 0.4);
  assert.deepEqual(shown(), { beacon: false, husk: true });
  assert.deepEqual(view.object.position.toArray(), [1, 2, 3]);
  view.sync(lure(false), 0.4);
  assert.deepEqual(shown(), { beacon: true, husk: false });
  view.sync(null, 0.5);
  assert.equal(view.object.visible, false);
});

test('the beacon folds its vanes out as it is thrown, as large as it was, and its lamp strobes', async () => {
  const { Box3, Vector3 } = await import('three');
  const view = createDecoy(), lure = { left: 5, flight: { position: new Vector3() } };
  assert.deepEqual([decoyOpen(0), decoyOpen(5)], [0, 1]);
  view.sync(lure, 10);
  const hull = view.object.getObjectByProperty('isMesh', true), { position } = hull.geometry.attributes, lamp = hull.material.userData.u.uLamp;
  const across = () => { const b = new Box3(), p = new Vector3(); for (let i = 0; i < position.count; i++) b.expandByPoint(hull.userData.standAt(i, p.fromBufferAttribute(position, i))); return (b.max.x - b.min.x) / 2; };
  const folded = across(), flash = lamp.value;
  view.sync(lure, 11.25);
  const open = across();
  assert.ok(folded < 1.6 && open > 2.6 && open < 4.2, `${folded.toFixed(2)} folded, ${open.toFixed(2)} open`);
  assert.ok(flash > 3.5 && lamp.value < flash / 1.5, `${flash}, then ${lamp.value}`);
  assert.ok(position.count / 3 < 2600, `${position.count / 3} triangles`);
});
