// The danger zones' look (src/render/zones.js): a shell at each zone's reach, brightening with its carrier's surge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3 } from 'three';
import { createWell } from '../src/sim/wells.js';
import { createZoneView, zoneGlow } from '../src/render/zones.js';

const PULSE = Object.freeze({ period: 10, rest: 0.3, rise: 1.5, hold: 2.5, fall: 1 });

test('a shell is drawn at each zone\'s centre and reach, the rest hidden', () => {
  const scene = new Group(), view = createZoneView(scene, 3);
  assert.equal(scene.children.length, 3);
  view.sync([{ center: new Vector3(5, 0, -2), radius: 140, carrier: null }]);
  const [shown, ...rest] = view.shells;
  assert.ok(shown.visible && shown.position.equals(new Vector3(5, 0, -2)) && shown.scale.x === 140);
  assert.ok(rest.every((m) => !m.visible));
  view.sync([]);
  assert.ok(view.shells.every((m) => !m.visible), 'gone with its carrier');
  view.dispose();
  assert.equal(scene.children.length, 0);
});

test('it glows steady on a carrier with no pulse, and brighter as its carrier\'s well surges', () => {
  assert.equal(zoneGlow(null), 1);
  assert.equal(zoneGlow(createWell({ pulse: null })), 1);
  assert.equal(zoneGlow(createWell({ pulse: { ...PULSE, rest: 1 } })), 1, 'a pulse resting at its full strength never surges');
  const well = createWell({ pulse: PULSE });
  assert.equal(zoneGlow(well), 1, 'at rest');
  well.level = 1;
  assert.ok(zoneGlow(well) > 2, 'at its peak');
});
