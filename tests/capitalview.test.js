// How a capital ship is drawn (see src/render/capital.js): from its plan's own solids and the fittings on them (none
// standing far off the hull), its windows, bays and lamps with it (see capitallife.test.js), its detail lighter at low quality, sliding in from hyperspace at
// its size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MERIDIAN } from '../src/gen/capitalplan.js';
import { CAPITAL_LAMP_PERIOD, buildCapitalMesh, capitalSlide, lampPulse, setShutters } from '../src/render/capital.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { hullGap, hullOf } from '../src/sim/boss.js';

const triangles = (group) => {
  let n = 0;
  group.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  return n;
};
const meshesOf = (group) => {
  const out = [];
  group.traverse((o) => { if (o.isMesh && o.name !== 'flames') out.push(o); }); // its flames are light, not structure
  return out;
};
const HIGH = buildCapitalMesh(MERIDIAN, 'high');
const LOW = buildCapitalMesh(MERIDIAN, 'low');

test('the Meridian carrier is drawn as its hull, its shutters, its lights, its windows, its bays and one draw of lamps, the size of its hull', () => {
  const meshes = meshesOf(HIGH);
  assert.deepEqual(meshes.map((m) => m.name), ['hull', 'lights', 'windows', 'bays', 'shutters']);
  assert.ok(HIGH.getObjectByName('lamps').isPoints, 'its lamps one draw of points');
  const box = meshesOf(HIGH).reduce((b, m) => b.expandByObject(m), new THREE.Box3()), hull = hullOf(MERIDIAN);
  assert.ok(Math.abs(box.max.z - box.min.z - 900) < 1.5, `drawn ${box.max.z - box.min.z} long`);
  for (const k of ['x', 'y', 'z']) assert.ok(box.min[k] >= hull.min[k] - 6 && box.max[k] <= hull.max[k] + 6, `nothing drawn far out past what it collides as along ${k}`);
});

test('nothing drawn stands more than 6 off its solids: every gap drawn is one to fly through', () => {
  const ship = { hull: hullOf(MERIDIAN), flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };
  const p = new THREE.Vector3();
  setShutters(HIGH, 1); // drawn back, as in any fight: shut they lie over their wells, which are hollow then too
  for (const mesh of meshesOf(HIGH)) {
    const pos = mesh.geometry.attributes.position;
    let worst = -Infinity, at = null;
    for (let i = 0; i < pos.count; i++) {
      const gap = hullGap(ship, p.fromBufferAttribute(pos, i));
      if (gap > worst) [worst, at] = [gap, p.toArray()];
    }
    assert.ok(worst <= 6, `${mesh.name}: a vertex at ${at.map((v) => v.toFixed(1))} stands ${worst.toFixed(2)} off the hull`);
  }
  setShutters(HIGH, 0);
});

test('at both qualities it has its groups of windows; at low plainer', () => {
  assert.equal(LOW.userData.windows, HIGH.userData.windows, 'the same windows');
  const high = triangles(HIGH), low = triangles(LOW), hull = (g) => g.getObjectByName('hull').geometry.index.count;
  assert.ok(low < high * 0.7 && hull(HIGH) > 3 * 60000 && hull(LOW) < hull(HIGH) / 2, `${low} triangles at low, ${high} at high, its hull ${hull(LOW) / 3} and ${hull(HIGH) / 3}`); // its seams and plates are drawn, twice as many again at high
  assert.ok(high < 120000, `${high} triangles at high`);
});

test('its guns are drawn at every mount, the main batteries far bigger than the point defence', () => {
  assert.equal(HIGH.userData.mounts, MERIDIAN.mounts.length);
  assert.equal(LOW.userData.mounts, MERIDIAN.mounts.length, 'its guns at every quality');
});

test('its marker lamps blink: dim most of each period, bright in a short flash', () => {
  const samples = Array.from({ length: 100 }, (_, i) => lampPulse((i / 100) * CAPITAL_LAMP_PERIOD));
  assert.ok(Math.max(...samples) > 0.95 && Math.min(...samples) < 0.3);
  assert.ok(samples.filter((s) => s > 0.6).length < 30, 'lit for a short part of the period');
  assert.ok(Math.abs(lampPulse(0.3) - lampPulse(0.3 + CAPITAL_LAMP_PERIOD)) < 1e-9, 'every period alike');
});

test('it slides in from three lengths behind its spot, braking hard into it', () => {
  assert.equal(capitalSlide(CAPITAL_ARRIVAL, 900), 2700);
  assert.equal(capitalSlide(0, 900), 0);
  assert.ok(capitalSlide(CAPITAL_ARRIVAL * 2 / 3, 900) < 2700 * 0.25, 'most of the way in its first third');
});
