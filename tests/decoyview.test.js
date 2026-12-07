// The decoy's look: a small beacon in the ally colour, strobing, that fades out in its last moments.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DECOY_FADE, createDecoy, decoyAlpha, decoyStrobe } from '../src/render/decoy.js';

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
