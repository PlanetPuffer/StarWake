import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3, Color } from 'three';
import { createLines, raiderLines } from '../src/render/lines.js';
import { createSim } from '../src/sim/world.js';

test('the lines pool draws what it is given up to its size, its colour buffer there from the start', () => {
  const scene = new Group();
  const lines = createLines(scene, 3);
  const [mesh] = scene.children;
  assert.ok(mesh.instanceColor, 'colour buffer up front, so the first line compiles no new shader');
  lines.begin();
  for (let i = 0; i < 5; i++) lines.add(new Vector3(), new Vector3(0, 0, -10 - i), new Color(1, 0, 0), 0.1);
  lines.end();
  assert.equal(mesh.count, 3);
  lines.begin();
  lines.end();
  assert.equal(mesh.count, 0);
  lines.dispose();
  assert.equal(scene.children.length, 0);
});

test('an aiming sniper draws its line to where its beam would stop, and a shield drone a tether to each ship it wards', () => {
  const sim = createSim({ seed: 5 });
  const sniper = sim.spawnEnemy('sniper', new Vector3(0, 0, -300));
  const drone = sim.spawnEnemy('shielder', new Vector3(100, 0, -300));
  const dart = sim.spawnEnemy('dart', new Vector3(130, 0, -300));
  const drawn = [];
  const sink = { add: (from, to, color, width) => drawn.push({ from: from.clone(), to: to.clone(), color: color.clone(), width }) };
  const poseOf = (ship) => ship.flight;

  raiderLines(sink, sim, poseOf, 0);
  assert.equal(drawn.length, 0, 'nothing while no sniper aims and nothing is warded');

  sniper.ai.mode = 'aim';
  sniper.ai.charge = 0.5;
  sniper.ai.aim.set(0, 0, 1);
  sniper.ai.reach = 250;
  dart.wardedBy = drone.id;
  raiderLines(sink, sim, poseOf, 0);
  assert.equal(drawn.length, 2);
  const aim = drawn.find((l) => l.color.r > l.color.b);
  assert.ok(Math.abs(aim.from.distanceTo(aim.to) - 250) < 1e-6, 'the aim line runs to its reach');
  const tether = drawn.find((l) => l.color.b > l.color.r);
  assert.ok(tether.from.distanceTo(drone.flight.position) < 1e-6 && tether.to.distanceTo(dart.flight.position) < 1e-6);
});
