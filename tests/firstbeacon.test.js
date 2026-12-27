// The story's first beacon as it is drawn (render/firstbeacon.js): its measures, its rings of lights, and the columns that go on
// answering once the sim has let the sector go.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BEACON_RINGS, BEACON_TALL, BERTH, TENDER_REACH, beaconTenderDesign } from '../src/gen/beaconplan.js';
import { drawBeacon, drawBeaconLights, drawTender } from '../src/gen/shipkit/beacon.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { createFirstBeacon } from '../src/render/firstbeacon.js';
import { createGate } from '../src/render/gate.js';
import { beaconMission } from '../src/sim/beacon.js';
import { routeAt } from '../src/sim/escort.js';

const drawn = (draw) => { const k = createKit(); draw(k); const g = k.finish(); g.computeBoundingBox(); return g; };

test('the beacon stands as tall as it is said to be, and the tender reaches its berth and no further', () => {
  const tower = drawn(drawBeacon).boundingBox, tender = drawn(drawTender).boundingBox;
  assert.ok(Math.abs(tower.max.y - tower.min.y - BEACON_TALL) < 0.5, `${(tower.max.y - tower.min.y).toFixed(1)} tall`);
  assert.ok(Math.abs(-tender.min.z - TENDER_REACH) < 0.8 && tender.max.z < TENDER_REACH, `${tender.min.z.toFixed(1)} to ${tender.max.z.toFixed(1)}`);
  assert.ok(BERTH.short > TENDER_REACH, 'clear of the tower\'s axis');
  assert.equal(beaconTenderDesign().reach, TENDER_REACH);
});

test('its lights are in rings, each higher than the last, and the crown over them all', () => {
  const g = drawn(drawBeaconLights), round = g.getAttribute('round'), at = g.getAttribute('position'), mean = [];
  for (let i = 0; i < round.count; i++) { const n = round.getX(i); (mean[n] ??= [0, 0])[0] += at.getY(i); mean[n][1]++; }
  const high = mean.slice(1).map(([sum, n]) => sum / n);
  assert.equal(high.length, BEACON_RINGS + 1);
  high.slice(1).forEach((y, i) => assert.ok(y > high[i], `ring ${i + 2}`));
});

test('dark till the reactor starts, ring by ring while it does, and its column burns on when the sim\'s clock has stopped', () => {
  const mission = beaconMission(routeAt(1.1, 2100), []), root = new THREE.Group(), gate = createGate(), view = createFirstBeacon({ mission }, root, gate);
  const [beacon] = root.children, columns = beacon.children.at(-1), lights = beacon.children.at(-2).material.uniforms;
  assert.ok(gate.object.visible, 'its gate stands there dead');
  view.update(1);
  assert.equal(lights.uLit.value, 0);
  assert.equal(columns.visible, false);
  view.ready();
  view.update(1.5);
  assert.ok(columns.visible && columns.material.uniforms.uFired.value < 0, 'its columns asked for before they are seen');
  mission.lit = 15;
  view.update(2);
  assert.equal(lights.uLit.value, BEACON_RINGS / 2);
  Object.assign(mission, { lit: 30, fired: 0 });
  view.update(3);
  assert.equal(columns.visible, true);
  assert.equal(lights.uLit.value, BEACON_RINGS + 1);
  assert.ok(view.update(3.1) > 1.3, 'the picture brightens');
  assert.equal(view.update(5), 1, 'for a moment');
  mission.fired = 3;
  view.update(6);
  view.update(20);
  assert.equal(columns.material.uniforms.uFired.value, 17);
});

test('its shapes are made once and kept when its sector is left', () => {
  const made = () => { const root = new THREE.Group(); return { root, view: createFirstBeacon({ mission: beaconMission(routeAt(1.1, 2100), []) }, root, createGate()) }; };
  const [a, b] = [made(), made()], shape = ({ root }) => root.children[0].children.at(-2).geometry, was = shape(a);
  assert.equal(was, shape(b));
  let gone = 0;
  was.addEventListener('dispose', () => gone++);
  a.view.dispose();
  assert.deepEqual([a.root.children.length, gone], [0, 0]);
});
