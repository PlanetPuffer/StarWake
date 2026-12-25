// How a capital raid's parts are drawn (see src/render/turrets.js and src/render/capital.js): its turrets instanced,
// one draw per material and mount group however many stand, each posed where the sim has it and its guns turned as
// the sim aims them; the capital's own mesh leaves the mounts bare for them; crippled, its lamps go dark.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MERIDIAN } from '../src/gen/capitalplan.js';
import { partsOf, withParts } from './capitalkit.js';

// Enough of a 2D canvas for the paint's textures (see pivotview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const capitalView = await import('../src/render/capital.js');
const { buildCapitalMesh } = capitalView;
const { MAX_TURRETS, TURRET_ROLE, createTurrets, turretPose } = await import('../src/render/turrets.js');
const { buildShipMesh } = await import('../src/render/ships.js');

const triangles = (group) => {
  let n = 0;
  group.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
  return n;
};

/** View entries for `ships`, each posed where the sim has it, as actors.js keeps them. */
function entriesFor(ships) {
  return ships.map((ship) => {
    const mesh = turretPose();
    mesh.position.copy(ship.flight.position);
    mesh.quaternion.copy(ship.flight.quaternion);
    ship.pivots.forEach((p, k) => mesh.userData.setPivot(k, p.yaw, p.pitch, 0));
    return { ship, mesh };
  });
}

test('its turrets draw as one instance each, a handful of meshes for all 36, and none for a dead one', () => {
  const { cap } = withParts();
  const turrets = partsOf(cap, TURRET_ROLE), view = createTurrets();
  assert.ok(turrets.length <= MAX_TURRETS);
  view.update(entriesFor(turrets));
  const meshes = view.object.children.filter((m) => m.visible); // those that draw: a far version's stand idle until one is far off
  assert.ok(meshes.length > 0 && meshes.length <= 8, `${meshes.length} meshes`);
  for (const m of meshes) assert.equal(m.count, turrets.length);
  turrets[0].alive = false;
  view.update(entriesFor(turrets));
  for (const m of meshes) assert.equal(m.count, turrets.length - 1);
  view.dispose();
});

test('each instance stands where its turret\'s own mesh would, its guns turned as the sim aims them', () => {
  const { cap } = withParts();
  const t = partsOf(cap, TURRET_ROLE)[0], view = createTurrets();
  t.pivots[0].yaw = 0.7;
  t.pivots[0].pitch = 0.3;
  const [entry] = entriesFor([t]);
  view.update([entry]);
  const own = buildShipMesh(t.plan, t.palette, { builder: cap.side }); // its gun is its side's, as actors.js builds it
  own.position.copy(t.flight.position);
  own.quaternion.copy(t.flight.quaternion);
  own.userData.setPivot(0, 0.7, 0.3, 0);
  own.userData.setEngines(0); // stands its moving parts as told
  own.updateMatrixWorld(true);
  // Its shader turns its parts: each corner of both is carried as drawn, and the two boxes compared.
  const ownBox = new THREE.Box3(), drawn = new THREE.Box3(), m = new THREE.Matrix4(), p = new THREE.Vector3();
  own.traverse((o) => {
    if (!o.isMesh || !o.userData.standAt) return;
    for (let v = 0; v < o.geometry.attributes.position.count; v++) {
      o.userData.standAt(v, p.fromBufferAttribute(o.geometry.attributes.position, v));
      ownBox.expandByPoint(p.applyMatrix4(o.matrixWorld));
    }
  });
  for (const mesh of view.object.children.filter((x) => x.visible)) {
    mesh.getMatrixAt(0, m);
    const { position } = mesh.geometry.attributes;
    for (let v = 0; v < position.count; v++) drawn.expandByPoint(p.fromBufferAttribute(position, v).applyMatrix4(m));
  }
  for (const k of ['min', 'max']) assert.ok(drawn[k].distanceTo(ownBox[k]) < 0.05, `${k}: ${drawn[k].toArray()} vs ${ownBox[k].toArray()}`);
  view.dispose();
});

test('a capital carrying its parts is drawn with its point-defence mounts bare, for its live turrets', () => {
  assert.ok(triangles(buildCapitalMesh(MERIDIAN, 'low', false)) < triangles(buildCapitalMesh(MERIDIAN, 'low')));
});

test('crippled, its marker lamps go dark and its power dies section by section', () => {
  const { sim, cap } = withParts();
  const { createCapitals } = capitalView;
  const root = new THREE.Group(), view = createCapitals(sim, root, { arrivalStreak: () => 0, arrivalFlash() {} });
  view.sync(1, 'low', 0);
  const [mesh] = root.children, { uLamp, uPower } = mesh.userData.uniforms;
  assert.ok(uLamp.value > 0);
  cap.crippled = true;
  view.sync(1, 'low', 0);
  assert.equal(uLamp.value, 0);
  sim.time += 7;
  view.sync(1, 'low', 0);
  assert.deepEqual([...uPower.value], Array(uPower.value.length).fill(0));
  view.dispose();
});
