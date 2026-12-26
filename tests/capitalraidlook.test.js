// How a raided capital's sections look (the capital raid design, PR 5): the shield sleeve and its ripple
// (render/shield.js), a fallen section's dark (render/capitallife.js), its silenced guns (render/turrets.js) and the
// finisher's near fade and forge fires (render/finisher.js). Show only: each reads the sim and writes nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CAPITAL_PLANS } from '../src/gen/capitalplan.js';
import { COLUMNS } from '../src/sim/finisher.js';
import { silenced, settle } from '../src/sim/capitalraid.js';
import { partsOf, withParts } from './capitalkit.js';

// Enough of a 2D canvas for the paint's textures (see pivotview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { FALL_TIME, RIPPLE_TIME, createShield, ripplePoint, shieldMaterial } = await import('../src/render/shield.js');
const { buildCapitalMesh, createCapitals, capitalSwatches, stripPiece } = await import('../src/render/capital.js');
const { createLife, lifeUniforms } = await import('../src/render/capitallife.js');
const { DEAD_SHADE, DROOP, MAX_TURRETS, TURRET_ROLE, createTurrets, turretPose } = await import('../src/render/turrets.js');
const { FORGE_FIRES, createFinisherView, nearShade } = await import('../src/render/finisher.js');

/** Every part of `cap` of section `s` that `roles` names, down, and its state read again. */
function down(cap, s, roles) {
  for (const p of cap.parts) if (roles.includes(p.role) && (p.mount.section ?? p.mount.shields) === s) p.alive = false;
  settle(cap);
}
const EVERY_STEP = ['emitter', 'terracegun', 'coolant', 'firenode', 'bay'];

test('a ripple is on the sleeve, between the shot part and its shooter, within its section', () => {
  const out = new THREE.Vector3(), hit = new THREE.Vector3(0, 100, -270), { shield } = CAPITAL_PLANS.meridian;
  ripplePoint(hit, new THREE.Vector3(0, 900, -270), 0, out, shield);
  assert.ok(Math.abs(Math.hypot(out.x, out.y) - shield.radii[0]) < 1e-6 && out.x === 0);
  ripplePoint(hit, new THREE.Vector3(0, 120, -270), 0, out, shield); // the shooter inside the sleeve: straight out from the hit
  assert.ok(Math.abs(out.y - shield.radii[0]) < 1e-6 && out.z === -270);
  ripplePoint(hit, new THREE.Vector3(0, 900, 900), 0, out, shield);
  assert.ok(out.z <= shield.spans[0][1], 'never past its own section');
});

test('the sleeve follows the sections shielded, is one mesh, and a fallen shield fades out', () => {
  const { cap } = withParts();
  const shield = createShield(cap), { uUp, uHit } = shield.mesh.material.uniforms;
  assert.deepEqual([...uUp.value], [1, 1, 1]);
  down(cap, 0, ['emitter']);
  shield.step(FALL_TIME / 2, 0);
  assert.ok(uUp.value[0] > 0 && uUp.value[0] < 1, 'going');
  shield.step(FALL_TIME, 0);
  assert.deepEqual([...uUp.value], [0, 1, 1]);
  for (const s of [1, 2]) down(cap, s, ['emitter']);
  shield.step(FALL_TIME * 2, 0);
  assert.equal(shield.mesh.visible, false, 'no draw once all are down');
  shield.hit(new THREE.Vector3(1, 2, 3));
  assert.equal(uHit.value[0].w, 0);
  shield.step(RIPPLE_TIME + 0.1, 0);
  assert.equal(uHit.value[0].w, -1);
});

test('the sleeve never raises e to a varying that may be carried below 0: it overflows into a white bloom', () => {
  assert.match(shieldMaterial().fragmentShader, /exp\( -max\( vEnd, 0\.0 \)/);
});

test('a capital with rings and parts is drawn with its sleeve, and the swatches compile it with the view', () => {
  for (const [design, sleeves] of [['meridian', 1], ['bastion', 0]]) {
    const { sim } = withParts(5, design), root = new THREE.Group();
    const view = createCapitals(sim, root, { room: () => false, flame() {}, explosion() {} });
    view.sync('high', 0, {});
    const found = [];
    root.traverse((o) => { if (o.name === 'sleeve') found.push(o); });
    assert.equal(found.length, sleeves, design);
  }
  const programs = capitalSwatches().object.children.map((o) => o.material.fragmentShader);
  assert.ok(programs.includes(shieldMaterial().fragmentShader));
});

test('a fallen section goes dark, and in a battle one repaired lights again', () => {
  const { sim, cap } = withParts();
  const uniforms = lifeUniforms(cap.plan, cap.hull), life = createLife(cap, uniforms);
  const step = (time) => { sim.time = time; life.step(sim, time, 'high', 0); };
  step(100);
  assert.deepEqual(uniforms.uDead.value.toArray(), [0, 0, 0]);
  down(cap, 0, EVERY_STEP);
  assert.ok(cap.fallen.has(0));
  step(101);
  step(110);
  assert.deepEqual(uniforms.uDead.value.toArray(), [1, 0, 0]);
  cap.fallen.clear();
  step(111);
  assert.deepEqual(uniforms.uDead.value.toArray(), [0, 0, 0]);
});

test('a silenced gun droops and goes dim; the others stay', () => {
  const { cap } = withParts();
  const turrets = partsOf(cap, TURRET_ROLE), view = createTurrets();
  assert.ok(turrets.length <= MAX_TURRETS);
  const entries = turrets.map((ship) => {
    const mesh = turretPose();
    mesh.position.copy(ship.flight.position);
    mesh.quaternion.copy(ship.flight.quaternion);
    return { ship, mesh };
  });
  down(cap, 0, ['firenode']);
  for (let i = 0; i < 40; i++) view.update(entries, 0.1);
  const shade = new THREE.Color(), mesh = view.object.children[0];
  entries.forEach(({ ship, mesh: pose }, i) => {
    assert.equal(pose.userData.droop, silenced(ship) ? 1 : 0, `gun ${i}`);
    mesh.getColorAt(i, shade);
    assert.ok(Math.abs(shade.r - (silenced(ship) ? DEAD_SHADE : 1)) < 1e-6, `shade of gun ${i}`);
  });
  assert.ok(turrets.some(silenced) && turrets.some((t) => !silenced(t)));
  assert.ok(DROOP < 0);
});

test('the run\'s light fades near the eye, and the forge has its fires beside the columns', () => {
  assert.ok(nearShade(0) > 0 && nearShade(0) < 0.3);
  assert.equal(nearShade(1000), 1);
  assert.ok(nearShade(60) < nearShade(150));
  const root = new THREE.Group();
  createFinisherView({ finisher: null }, root);
  assert.equal(root.getObjectByName('finishercolumns').instanceMatrix.count, COLUMNS.length + FORGE_FIRES);
});

test('the new shaders convert to the screen\'s colour, which Low needs: it draws with no output pass', () => {
  const root = new THREE.Group();
  createFinisherView({ finisher: null }, root);
  const shaders = [shieldMaterial(), root.getObjectByName('finishercolumns').material, root.getObjectByName('finisherhalos').material];
  for (const m of shaders) assert.match(m.fragmentShader, /#include <colorspace_fragment>/);
});

test('a shot a shield turns away ripples its sleeve', () => {
  const { sim, cap } = withParts(), root = new THREE.Group();
  const view = createCapitals(sim, root, { room: () => false, flame() {}, explosion() {} });
  view.sync('high', 0, {});
  const part = partsOf(cap, TURRET_ROLE)[0];
  view.handle({ type: 'hit', shield: true, targetId: part.id, pos: part.flight.position.clone() });
  const { uHit } = root.getObjectByName('sleeve').material.uniforms;
  assert.equal(uHit.value.filter((h) => h.w >= 0).length, 1);
});

test('the forge stays lit through its finisher on a ship gone dark', () => {
  const { sim, cap } = withParts(5, 'bastion');
  const uniforms = lifeUniforms(cap.plan, cap.hull), life = createLife(cap, uniforms);
  life.step(sim, 0, 'high', 0);
  assert.equal(uniforms.uBurn.value, 0);
  sim.finisher = { cap, kind: 'forge', over: null };
  life.step(sim, 0, 'high', 0);
  assert.equal(uniforms.uBurn.value, 1);
});

test('a torn shell leaves the sleeve whole', () => {
  const { cap } = withParts();
  const group = buildCapitalMesh(cap.plan, 'high'), shield = createShield(cap);
  group.add(shield.mesh);
  const before = [...shield.mesh.geometry.index.array];
  stripPiece(group, cap.plan, 'shell2');
  assert.deepEqual([...shield.mesh.geometry.index.array], before);
});
