// The gate beacon as it is drawn (render/gatebeacon.js): its measures, its rings of lights, and the columns that go on
// answering once the sim has let the sector go.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BEACON_RINGS, BEACON_TALL, BERTH, TENDER_REACH, beaconTenderDesign } from '../src/gen/beaconplan.js';
import { drawBeacon, drawBeaconLights, drawTender } from '../src/gen/shipkit/beacon.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { besideGate, createFirstBeacon, createGateBeacon, createRoadBeacon } from '../src/render/gatebeacon.js';
import { createGate } from '../src/render/gate.js';
import { beaconMission } from '../src/sim/beacon.js';
import { routeAt } from '../src/sim/escort.js';
import { GATE_CLEAR, GATE_RADIUS } from '../src/sim/world.js';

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

/** A sector as the beacon beside its gate sees it, the gate open at `pos` facing `normal`. */
const sector = ({ lit = false, asteroids = [], terrain = null, normal = [0, 0, 1], pos = [40, 10, -300] } = {}) =>
  ({ lit, asteroids, hulks: [], terrain, gate: { pos: new THREE.Vector3(...pos), normal: new THREE.Vector3(...normal), radius: GATE_RADIUS } });

/** The road's beacon in `sim`: `{ view, object, lights (their uniforms), columns }`. */
function roadside(sim) {
  const root = new THREE.Group(), view = createRoadBeacon(sim, root), [object] = root.children;
  return { view, root, object, lights: object.children.at(-2).material.uniforms, columns: object.children.at(-1) };
}

test('beside every gate a beacon, drawn once dark as the sector is made ready, and out of sight until the gate opens', () => {
  const { view, object, columns } = roadside(sector({ lit: true }));
  view.update(0);
  assert.equal(object.visible, false, 'a view seen from its first frame shows nothing of it');
  view.ready();
  assert.equal(view.update(0), 1);
  assert.ok(object.visible && columns.visible && columns.material.uniforms.uFired.value < 0, 'all of it drawn, its column not begun');
  view.update(0.1);
  assert.equal(object.visible, false);
  view.open({ hole: false }, 30);
  assert.equal(view.update(30), 1, 'the picture is no brighter for it');
  assert.ok(object.visible);
});

test('before the first chapter it stands dead; after it the lights climb it and its column fires as the gate opens', () => {
  const dead = roadside(sector()), lit = roadside(sector({ lit: true }));
  for (const { view } of [dead, lit]) { view.update(0); view.open({ hole: false }, 5); view.update(5.3); }
  assert.equal(dead.lights.uLit.value, 0);
  assert.ok(lit.lights.uLit.value > 0 && lit.lights.uLit.value < BEACON_RINGS && !lit.columns.visible);
  for (const { view } of [dead, lit]) view.update(9);
  assert.deepEqual([dead.lights.uLit.value, dead.columns.visible], [0, false]);
  assert.deepEqual([lit.lights.uLit.value, lit.columns.visible], [BEACON_RINGS + 1, true]);
});

test('its column is smaller and lower than the first one\'s', () => {
  const at = (columns) => ({ size: columns.geometry.getAttribute('aSize'), u: columns.material.uniforms });
  const road = at(roadside(sector({ lit: true })).columns), first = at(createGateBeacon().object.children.at(-1));
  assert.deepEqual([road.size.count, first.size.count], [1, 3]);
  assert.ok(road.size.getX(0) < first.size.getX(0) / 4 && road.size.getY(0) < first.size.getY(0) / 2 && road.u.uBurn.value <= 0.5 && road.u.uFlare.value < first.u.uFlare.value / 2);
});

test('none beside a warp hole, nor where a jump trap tore', () => {
  for (const ev of [{ hole: true }, { hole: false, snare: true }]) {
    const { view, object } = roadside(sector({ lit: true }));
    view.update(0);
    view.open(ev, 1);
    view.update(2);
    assert.equal(object.visible, false, JSON.stringify(ev));
  }
});

test('all of it stands in the room a gate is found with, whichever way the gate faces', () => {
  const tower = drawn(drawBeacon).getAttribute('position'), p = new THREE.Vector3();
  for (const normal of [[0, 0, 1], [0.6, 0, -0.8], [0, 1, 0], [0.6, 0.64, 0.48]]) {
    const sim = sector({ normal }), { view, object } = roadside(sim);
    view.open({ hole: false }, 0);
    object.updateMatrixWorld();
    let far = 0, near = Infinity;
    for (let i = 0; i < tower.count; i++) { const d = p.fromBufferAttribute(tower, i).applyMatrix4(object.matrixWorld).distanceTo(sim.gate.pos); far = Math.max(far, d); near = Math.min(near, d); }
    assert.ok(far <= GATE_RADIUS + GATE_CLEAR && near > GATE_RADIUS + 5, `${normal}: ${near.toFixed(0)} to ${far.toFixed(0)}`);
  }
});

test('it stands on the side clear of rocks, and clear of a hillside', () => {
  const side = (sim) => Math.sign(besideGate(sim.gate, sim).x - sim.gate.pos.x);
  const free = side(sector()), rock = { alive: true, radius: 20, pos: new THREE.Vector3(40 + free * 95, 10, -300) };
  assert.equal(side(sector({ asteroids: [rock] })), -free);
  assert.equal(side(sector({ asteroids: [{ ...rock, alive: false }] })), free);
  assert.equal(side(sector({ terrain: { surfaceAt: (x) => (Math.sign(x - 40) === free ? 0 : -80) } })), -free);
});

test('its shapes are made once and kept when a sector is left', () => {
  const [a, b] = [roadside(sector()), roadside(sector({ lit: true }))];
  assert.equal(a.object.children.at(-2).geometry, b.object.children.at(-2).geometry);
  let gone = 0;
  a.object.children.at(-2).geometry.addEventListener('dispose', () => gone++);
  a.view.dispose();
  assert.deepEqual([a.root.children.length, gone], [0, 0]);
});
