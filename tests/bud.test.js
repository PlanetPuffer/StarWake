// The Bloom's bud over a wreck it has claimed (src/render/bud.js): open as the claim begins, shut as it ends, cut where
// it stands if it is shot off, and gone with all it held once the wreck has risen.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { WAKE_TIME } from '../src/sim/wake.js';

// Enough of a 2D canvas for the engine glow texture (see preview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createActors } = await import('../src/render/actors.js');
const { budShapes, buildBud } = await import('../src/render/bud.js');
const { arena, controls, DT } = await import('./simkit.js');
const PALETTE = { rim: 0x3c2a44, glow: 0x86e010 };
const camera = new THREE.PerspectiveCamera(70, 1.5, 0.5, 20000);

const hullOf = (mesh) => mesh.userData.hull;
/** Every corner of `mesh`'s hull as it stands, at radius 1. */
function stood(mesh) {
  const hull = hullOf(mesh), { position } = hull.geometry.attributes;
  return Array.from({ length: position.count }, (_, v) => hull.userData.standAt(v, new THREE.Vector3().fromBufferAttribute(position, v)));
}
const nose = (mesh) => Math.min(...stood(mesh).map((p) => p.z));

test('the bud is one draw of about 1,500 triangles, in the same order at every stage', () => {
  const { spans } = budShapes(), count = spans[0].attributes.position.count;
  assert.ok(count / 3 > 1300 && count / 3 < 1650, `${count / 3} triangles`);
  for (const g of spans) for (const [name, a] of Object.entries(g.attributes)) assert.equal(a.count, count, name);
  for (const [i, g] of spans.slice(1).entries()) assert.equal(g.attributes.position, spans[i].attributes.nextPosition, 'each stage runs on into the next');
  let draws = 0;
  buildBud(3, PALETTE).traverse((o) => { if (o.isMesh) draws++; });
  assert.equal(draws, 1);
});

test('it grows from a knot at the stern over the wreck to its nose, with no jump between stages, no wider than it is hit', () => {
  const mesh = buildBud(1, PALETTE);
  let last = null;
  for (let c = 0; c <= 1.0001; c += 1 / 30) {
    mesh.userData.setGrowth(c);
    const now = stood(mesh);
    if (last) assert.ok(Math.max(...now.map((p, i) => p.distanceTo(last[i]))) < 0.16, `a jump at ${c.toFixed(2)}`);
    assert.ok(Math.max(...now.map((p) => Math.hypot(p.x, p.y))) < 1);
    last = now;
  }
  const shut = nose(mesh);
  mesh.userData.setGrowth(0);
  assert.ok(nose(mesh) > 0.4, 'open at first: the wreck is bare');
  assert.ok(shut < -0.95, 'over the nose by the end');
});

test('all buds share their shapes; each has its own light and growth', () => {
  const [a, b] = [buildBud(2, PALETTE), buildBud(5, PALETTE)];
  a.userData.setGrowth(0.1);
  b.userData.setGrowth(0.1);
  assert.equal(hullOf(a).geometry, hullOf(b).geometry);
  b.userData.setGrowth(0.9);
  b.userData.setGlow(1);
  assert.notEqual(hullOf(a).geometry, hullOf(b).geometry);
  assert.ok(hullOf(b).material.userData.u.uVein.value > hullOf(a).material.userData.u.uVein.value);
});

/** A wreck claimed in space, its bud drawn: `step()` one step and its frame, the events it drew. */
function claimed() {
  const sim = arena(), root = new THREE.Group(), actors = createActors(sim, root);
  let time = 0;
  const step = () => {
    actors.beforeStep();
    sim.step(DT, controls(sim));
    const events = actors.sync(DT, 1, time += DT);
    actors.draw(DT, camera, 800);
    return events;
  };
  sim.invincible = true;
  const foe = sim.spawnEnemy('dart', new THREE.Vector3(0, 0, -400));
  foe.stun = 1000;
  step();
  sim.wakeWreck(foe);
  step();
  const husk = sim.enemies.find((e) => e.alive && e.role === 'husk');
  return { sim, root, actors, step, husk, mesh: actors.meshOf(husk) };
}

test('the bud shuts with the claim, and lights as it nears rising; risen, it goes back and is freed', () => {
  const { root, step, husk, mesh, sim } = claimed();
  let freed = 0;
  hullOf(mesh).material.addEventListener('dispose', () => freed++);
  const light = () => hullOf(mesh).material.userData.u.uVein.value;
  for (let t = 0; t < WAKE_TIME * 0.5; t += DT) step();
  assert.ok(husk.ai.creep > 0.45 && husk.ai.creep < 0.6);
  assert.equal(mesh.userData.growth, husk.ai.creep);
  assert.equal(mesh.scale.x, 1, 'as big as it is hit');
  const halfway = light();
  let risen = false, last = 0;
  for (let n = 0; n < 1000 && !risen; n++) { last = light(); risen = step().some((e) => e.type === 'wakeRise'); }
  assert.ok(risen && last > halfway * 1.5, `brightest at the end: ${halfway} to ${last}`);
  assert.ok(sim.enemies.some((e) => e.alive && e.woken), 'the ship is there');
  assert.ok(mesh.parent && mesh.userData.growth > 0.9, 'still over it as it rises');
  for (let t = 0; t < 0.4; t += DT) step();
  assert.ok(mesh.parent && mesh.userData.growth < 0.8 && freed === 0, 'going back');
  for (let t = 0; t < 0.5; t += DT) step();
  assert.equal(mesh.parent, null);
  assert.equal(freed, 1);
  assert.ok(!root.children.includes(mesh));
});

test('a bud shot off breaks in the shape it had, and goes at once', () => {
  const { step, husk, mesh, root, sim } = claimed();
  for (let t = 0; t < WAKE_TIME * 0.4; t += DT) step();
  const reach = nose(mesh), was = new Set(root.children);
  assert.ok(reach > -0.5, 'not yet over the nose');
  const from = husk.flight.position.clone().add(new THREE.Vector3(0, husk.radius + 3, 0));
  sim.projectiles.spawn({ pos: from, vel: new THREE.Vector3(0, -600, 0), damage: 1e7, owner: 'player', side: null, life: 0.1, radius: 0.6 });
  for (let i = 0; i < 3; i++) step();
  assert.equal(husk.alive, false);
  assert.equal(mesh.parent, null);
  const chunks = []; // what the wreckage cut from it
  root.traverse((o) => { if (o.isMesh && !was.has(o) && o.geometry.attributes.color && o.visible) chunks.push(o); });
  assert.ok(chunks.length > 0, 'its pieces fly off');
});
