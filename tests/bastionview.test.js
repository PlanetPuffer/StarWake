// How the Bastion is drawn (see src/render/capital.js and the capital ships design's "Built: PR 3"): from its own
// solids and the fittings on them (none standing far off the hull), at the Meridian's standard of detail, in its own
// graphite, bronze and amber, its forge glowing; its bay doors a draw of their own, each two halves that slide apart
// into the decks over and under its bay as the sim opens it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { DOOR_LIP, buildCapitalMesh, createCapitals, setDoors } from '../src/render/capital.js';
import { CAPITAL_ARRIVAL } from '../src/sim/capital.js';
import { DOOR_OPENING, openDoor } from '../src/sim/capitaldoors.js';
import { hullGap, hullOf } from '../src/sim/boss.js';
import { DT, arena, controls, run } from './simkit.js';

const triangles = (group) => {
  let n = 0;
  group.traverse((o) => { if (o.isMesh) n += ((o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3) * (o.isInstancedMesh ? o.count : 1); });
  return n;
};
const meshesOf = (group) => {
  const out = [];
  group.traverse((o) => { if (o.isMesh && o.name !== 'flames') out.push(o); }); // its flames are light, not structure
  return out;
};
/** Every vertex of `mesh`, each instance's posed by its matrix. */
function* vertices(mesh) {
  const pos = mesh.geometry.attributes.position, p = new THREE.Vector3(), m = new THREE.Matrix4();
  for (let k = 0; k < (mesh.isInstancedMesh ? mesh.count : 1); k++) {
    if (mesh.isInstancedMesh) mesh.getMatrixAt(k, m);
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i);
      yield mesh.isInstancedMesh ? p.applyMatrix4(m) : p;
    }
  }
}
const colorsOf = (mesh) => {
  const out = new Set(), c = new THREE.Color(), a = mesh.geometry.attributes.color;
  for (let i = 0; i < a.count; i++) out.add(c.fromBufferAttribute(a, i).getHex());
  return out;
};
const hexOf = (h) => new THREE.Color(h).getHex();
const HIGH = buildCapitalMesh(BASTION, 'high');
const LOW = buildCapitalMesh(BASTION, 'low');
const ship = { hull: hullOf(BASTION), flight: { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() } };

test('the Bastion is drawn in its hull, its lights, its windows, its bays and its doors, the size of its hull', () => {
  assert.deepEqual(meshesOf(HIGH).map((m) => m.name), ['hull', 'lights', 'windows', 'bays', 'doors']);
  assert.equal(HIGH.getObjectByName('doors').count, BASTION.doors.length * 2, 'each door two halves');
  const box = meshesOf(HIGH).reduce((b, m) => b.expandByObject(m), new THREE.Box3()), hull = hullOf(BASTION);
  assert.ok(Math.abs(box.max.z - box.min.z - 900) < 1.5, `drawn ${box.max.z - box.min.z} long`);
  for (const k of ['x', 'y', 'z']) assert.ok(box.min[k] >= hull.min[k] - 6 && box.max[k] <= hull.max[k] + 6, `nothing drawn far out past what it collides as along ${k}`);
});

test('nothing drawn stands more than 6 off its solids, its doors shut or open: every gap drawn is one to fly through', () => {
  const doors = { hull: hullOf({ solids: [...BASTION.solids, ...BASTION.doors] }), flight: ship.flight };
  for (const share of [0, 1]) {
    setDoors(HIGH, BASTION.doors.map(() => share));
    for (const mesh of meshesOf(HIGH)) {
      let worst = -Infinity, at = null;
      for (const p of vertices(mesh)) {
        const gap = hullGap(mesh.name === 'doors' && share === 0 ? doors : ship, p);
        if (gap > worst) [worst, at] = [gap, p.toArray()];
      }
      assert.ok(worst <= 6, `${mesh.name} (doors ${share ? 'open' : 'shut'}): a vertex at ${at.map((v) => v.toFixed(1))} stands ${worst.toFixed(2)} off the hull`);
    }
  }
  setDoors(HIGH, BASTION.doors.map(() => 0));
});

test('a door shut fills its bay\'s mouth; open, its halves are in the decks over and under the bay, the mouth clear', () => {
  const mesh = HIGH.getObjectByName('doors'), m = new THREE.Matrix4(), p = new THREE.Vector3(), box = new THREE.Box3();
  mesh.geometry.computeBoundingBox();
  const halves = () => [0, 1].map((k) => (mesh.getMatrixAt(k, m), box.copy(mesh.geometry.boundingBox).applyMatrix4(m).clone()));
  const door = BASTION.doors[0], bay = BASTION.bays[door.door];
  setDoors(HIGH, [0]);
  const shut = halves(), mouth = new THREE.Vector3(door.center[0], bay.center[1], bay.center[2]);
  assert.ok(shut.some((b) => b.containsPoint(mouth)), 'shut across the middle of its mouth');
  assert.ok(Math.abs(shut[0].max.y - (bay.center[1] + bay.half[1])) < 1e-6 && Math.abs(shut[1].min.y - (bay.center[1] - bay.half[1])) < 1e-6, 'the whole of its height');
  setDoors(HIGH, [1]);
  const open = halves();
  for (const y of [-0.8, -0.4, 0, 0.4, 0.8]) assert.ok(!open.some((b) => b.containsPoint(p.copy(mouth).setY(bay.center[1] + y * bay.half[1]))), `its mouth clear at ${y}`);
  for (const b of open) assert.ok(hullGap(ship, b.getCenter(p)) < 0, 'each half inside a deck');
  setDoors(HIGH, BASTION.doors.map(() => 0));
});

test('at high quality its plate is worn, with panel lines and a few windows; at low the same windows, no wear, fewer sides', () => {
  assert.ok(HIGH.userData.windows > 0, `${HIGH.userData.windows} windows`); // few, by the owner's word
  for (const [group, worn] of [[HIGH, true], [LOW, false]]) assert.equal('aFinish' in group.getObjectByName('hull').geometry.attributes, worn, 'its plate worn as the bosses\' at high alone');
  assert.equal(LOW.userData.windows, HIGH.userData.windows);
  const high = triangles(HIGH), low = triangles(LOW), hull = (g) => g.getObjectByName('hull').geometry.index.count;
  assert.ok(low < high * 0.7 && hull(LOW) < hull(HIGH) * 0.6, `${low} triangles at low, ${high} at high`);
  assert.ok(high < 120000, `${high} triangles at high`);
});

test('its guns are drawn at every mount, terrace batteries far bigger than the point defence; carrying its parts, both left bare', () => {
  assert.equal(HIGH.userData.mounts, BASTION.mounts.length);
  assert.ok(BASTION.mounts.some((m) => m.kind === 'terrace'));
  assert.ok(triangles(buildCapitalMesh(BASTION, 'low', false)) < triangles(LOW));
  const pdOnly = { ...BASTION, mounts: BASTION.mounts.filter((m) => m.kind !== 'terrace') };
  const bare = triangles(buildCapitalMesh(BASTION, 'low', false)), noTerrace = triangles(buildCapitalMesh(pdOnly, 'low'));
  assert.ok(noTerrace > bare && noTerrace < triangles(LOW), 'its terrace batteries drawn only when it carries no parts');
});

test('it is drawn in iron, orange and amber, none of the Meridian\'s ivory or azure; its forge glows', () => {
  const hull = colorsOf(HIGH.getObjectByName('hull')), lights = colorsOf(HIGH.getObjectByName('lights'));
  for (const k of ['body', 'accent', 'patch', 'dark']) assert.ok(hull.has(hexOf(BASTION.paints[k])), k);
  const c = new THREE.Color(), heat = new THREE.Color(BASTION.paints.heat);
  assert.ok([...lights].some((h) => { c.setHex(h); return c.r > 0.3 && Math.abs(c.g / c.r - heat.g / heat.r) < 0.02 && c.b < 0.05; }), 'its furnace lit');
  for (const k of ['hull', 'stripe']) assert.ok(!hull.has(hexOf(MERIDIAN.colors[k])), `none of the Meridian's ${k}`);
  assert.equal(HIGH.getObjectByName('doors').material.color.getHex(), hexOf(BASTION.colors.door));
});

test('in the view its doors swing open over DOOR_OPENING as the sim opens one, and shut again, drawn open only when the sim has them open', () => {
  const sim = arena();
  const cap = sim.warpCapital(new THREE.Vector3(0, 0, -900), new THREE.Quaternion(), 'bastion');
  const root = new THREE.Group(), capitals = createCapitals(sim, root, { arrivalStreak: () => 0, arrivalFlash() {} });
  let time = 0, doors = null, shut = null;
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  const upper = () => (doors.getMatrixAt(0, m), p.setFromMatrixPosition(m).y);
  const frame = (seconds) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) { // a frame each step: what is drawn against what the hull is
      run(sim, DT, () => controls(sim));
      capitals.sync(1, 'low', (time += DT));
      if (shut === null) continue;
      const solid = cap.hull.solids.includes(cap.doors[0].solid), drawnOpen = Math.abs(upper() - shut - (BASTION.doors[0].half[1] - DOOR_LIP)) < 1e-6;
      assert.equal(solid, !drawnOpen, `at ${sim.time.toFixed(2)} s: its solid ${solid ? 'in' : 'out of'} the hull, drawn ${drawnOpen ? 'open' : 'not open'}`);
    }
  };
  frame(CAPITAL_ARRIVAL);
  doors = root.getObjectByName('doors');
  shut = upper();
  openDoor(cap, 0);
  frame(DOOR_OPENING / 2);
  const half = upper();
  frame(DOOR_OPENING);
  const open = upper();
  assert.ok(half > shut && open > half, `swinging open: ${shut.toFixed(1)}, ${half.toFixed(1)}, ${open.toFixed(1)}`);
  assert.ok(Math.abs(open - shut - (BASTION.doors[0].half[1] - DOOR_LIP)) < 1e-6, 'fully open, slid its height into the deck (all but its lip)');
  for (let i = 0; i < 10 / DT && sim.capitals[0].doors[0].hold > 0; i++) frame(DT);
  frame(DOOR_OPENING + 0.1);
  assert.ok(Math.abs(upper() - shut) < 1e-6, 'shut again');
  capitals.dispose();
});
