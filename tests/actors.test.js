// The sim's actors as drawn (src/render/actors.js), the part of the game's view the encounters show shares: ships come
// and go by the sim's own events, a frame hands back the events it drew, and nothing is left behind.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

// Enough of a 2D canvas for the engine glow texture (see preview.test.js); there is no WebGL in node.
const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
const canvas = () => ({ getContext: (kind) => (kind === '2d' ? ctx : null), addEventListener() {}, removeEventListener() {}, style: {}, width: 300, height: 150 });
globalThis.document ??= { createElement: canvas, createElementNS: canvas };

const { createActors } = await import('../src/render/actors.js');
const { arena, controls, DT } = await import('./simkit.js');

const camera = new THREE.PerspectiveCamera(70, 1.5, 0.5, 20000);

/** Whether `object` is drawn under `root`. */
const under = (root, object) => {
  for (let o = object; o; o = o.parent) if (o === root) return true;
  return false;
};

/** A step of `sim` with its actors told first, as the game's loop does. */
function step(sim, actors) {
  actors.beforeStep();
  sim.step(DT, controls(sim));
}

/** One frame: the actors synced and drawn; the events they drained. */
function frame(actors, time, alpha = 1) {
  const events = actors.sync(DT, alpha, time, camera);
  actors.draw(DT, camera, 800);
  return events;
}

test('the player is drawn at once; an enemy arrives by its spawn event and goes by its despawn', () => {
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  assert.ok(actors.meshOf(sim.player), 'the player is not drawn');
  const [dart] = sim.spawnGroup('dart', new THREE.Vector3(0, 0, -200), 1);
  assert.equal(actors.meshOf(dart), null, 'drawn before its spawn event is drained');
  const events = frame(actors, DT);
  assert.ok(events.some((e) => e.type === 'spawn' && e.ship === dart), 'the spawn event is not handed back');
  const mesh = actors.meshOf(dart);
  assert.ok(mesh && under(root, mesh), 'the dart is not drawn under the root');
  // One overwhelming shot from just above it.
  const at = dart.flight.position;
  sim.projectiles.spawn({ pos: at.clone().add(new THREE.Vector3(0, dart.radius + 4, 0)), vel: new THREE.Vector3(0, -420, 0), damage: 1e6, owner: 'player', life: 1, radius: 0.6 });
  for (let i = 0; i < 10 && dart.alive; i++) step(sim, actors);
  assert.equal(dart.alive, false, 'the shot missed');
  assert.ok(frame(actors, 2 * DT).some((e) => e.type === 'despawn' && e.id === dart.id));
  assert.equal(actors.meshOf(dart), null);
  assert.ok(!under(root, mesh), 'its mesh stays');
  actors.dispose();
});

test("a ship is drawn between the sim's last two steps, and found where it is drawn", () => {
  const sim = arena();
  const actors = createActors(sim, new THREE.Group());
  const p = sim.player.flight;
  p.velocity.set(0, 0, -60);
  frame(actors, DT);
  const before = p.position.clone();
  step(sim, actors);
  const after = p.position.clone();
  assert.ok(after.distanceTo(before) > 0.5, 'the player did not move');
  frame(actors, 2 * DT, 0.25);
  const want = before.clone().lerp(after, 0.25);
  assert.ok(actors.poseOf(sim.player).position.distanceTo(want) < 1e-6, 'not drawn a quarter of the way through the step');
  actors.dispose();
});

test('dispose leaves nothing under the root', () => {
  const sim = arena();
  const root = new THREE.Group();
  const actors = createActors(sim, root);
  sim.spawnGroup('dart', new THREE.Vector3(0, 0, -150), 3);
  for (let i = 0; i < 60; i++) {
    step(sim, actors);
    frame(actors, i * DT);
  }
  let drawn = 0;
  root.traverse(() => drawn++);
  assert.ok(drawn > 20, `only ${drawn} objects drawn`);
  actors.dispose();
  assert.deepEqual(root.children.map((c) => c.type), []);
});
