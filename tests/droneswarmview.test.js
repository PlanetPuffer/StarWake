// The Swarm as the game draws it: your own shot takes its last command drone, the frames after are drawn, and nothing is left.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stubCanvas } from './kithull.js';
import { DT, arena, controls } from './simkit.js';
import { createActors } from '../src/render/actors.js';

test('your own shot kills its command drones, the frames after are drawn, and its drones and they go out of the sky', () => {
  stubCanvas();
  const sim = arena(), group = new THREE.Group(), actors = createActors(sim, group);
  sim.invincible = true;
  const boss = sim.spawnBoss(new THREE.Vector3(0, 0, -450), 'droneswarm'), bodies = boss.split.bodies;
  const camera = new THREE.PerspectiveCamera(), at = sim.player.flight;
  let t = 0;
  const frame = (fire = false, aim = new THREE.Vector3(0, 0, -1)) => {
    actors.beforeStep();
    sim.step(DT, { ...controls(sim), aimDir: aim, fire });
    actors.sync(DT, 1, (t += DT));
    actors.draw(DT, camera, 900);
  };
  while (boss.arrival > 0) frame();
  frame();
  const meshes = () => { let n = 0; group.traverse((o) => { if (o.isInstancedMesh && o.visible && o.count > 0 && o.name.startsWith('swarm')) n++; }); return n; };
  assert.ok(meshes() > 0, 'its drones are drawn');
  const drawn = bodies.map((b) => actors.meshOf(b));
  assert.ok(drawn.every(Boolean));
  for (const b of bodies) {
    for (let i = 0; i < 900 && b.alive; i++) {
      Object.assign(b.dmg.staying, { seal: 0, heat: 0 });
      b.dmg.hull = Math.min(b.dmg.hull, 1);
      at.position.copy(b.flight.position).add(new THREE.Vector3(0, 0, 40));
      at.velocity.set(0, 0, 0);
      at.quaternion.identity(); // down -Z, at it
      frame(true);
    }
    assert.equal(b.alive, false, 'your gun never killed it');
  }
  assert.equal(sim.boss, null);
  for (let i = 0; i < 600; i++) frame();
  assert.equal(sim.swarm, null);
  assert.ok(bodies.every((b) => !actors.meshOf(b)), 'a command drone still drawn');
  assert.equal(meshes(), 0, 'drones still drawn');
  actors.dispose();
});
