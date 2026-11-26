// How a capital ship is drawn (see src/render/capital.js): from its plan's own solids, in two draw calls, lighter at
// low quality, sliding in from hyperspace at its size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MERIDIAN } from '../src/gen/capitalplan.js';
import { buildCapitalMesh, capitalSlide } from '../src/render/capital.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { hullOf } from '../src/sim/boss.js';

const triangles = (group) => {
  let n = 0;
  group.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  return n;
};

test('the Meridian carrier is drawn as its solids: two meshes, the size of its hull', () => {
  const mesh = buildCapitalMesh(MERIDIAN, 'high');
  const meshes = [];
  mesh.traverse((o) => { if (o.isMesh) meshes.push(o); });
  assert.equal(meshes.length, 2, 'its hull and its lights: two draw calls');
  const box = new THREE.Box3().setFromObject(mesh), hull = hullOf(MERIDIAN);
  assert.ok(Math.abs(box.max.z - box.min.z - 550) < 1, `drawn ${box.max.z - box.min.z} long`);
  assert.ok(box.min.z >= hull.min.z - 1 && box.max.z <= hull.max.z + 1);
  assert.ok(box.max.y <= hull.max.y + 1 && box.max.x <= hull.max.x + 1, 'nothing drawn out past what it collides as');
});

test('at low quality its round parts have fewer sides and it has no windows', () => {
  const high = triangles(buildCapitalMesh(MERIDIAN, 'high')), low = triangles(buildCapitalMesh(MERIDIAN, 'low'));
  assert.ok(low < high * 0.6, `${low} triangles at low, ${high} at high`);
  assert.ok(high < 40000, `${high} triangles at high`);
});

test('it slides in from three lengths behind its spot, braking hard into it', () => {
  assert.equal(capitalSlide(CAPITAL_ARRIVAL, 550), 1650);
  assert.equal(capitalSlide(0, 550), 0);
  assert.ok(capitalSlide(CAPITAL_ARRIVAL * 2 / 3, 550) < 1650 * 0.25, 'most of the way in its first third');
});
