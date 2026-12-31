import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Vector3, Color, ShaderLib } from 'three';
import { ABILITY_RING, abilityLines, createLines, raiderLines } from '../src/render/lines.js';
import { createAbility } from '../src/sim/abilities.js';
import { forwardOf } from '../src/sim/flight.js';
import { createSim } from '../src/sim/world.js';
import { gunPoint } from '../src/sim/pivots.js';
import { BEAMS } from '../src/sim/boss.js';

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

test("a dreadnought draws a thin charge line, then a wide beam round a core while it sweeps, from its emitter to the beam's reach", () => {
  const sim = createSim({ seed: 5 });
  const boss = sim.spawnBoss(new Vector3(0, 0, -400), 'dreadnought');
  const drawn = [];
  const sink = { add: (from, to, color, width) => drawn.push({ from: from.clone(), to: to.clone(), color: color.clone(), width }) };
  const poseOf = (ship) => ship.flight;
  const emitter = new Vector3().fromArray(boss.plan.emitter).applyQuaternion(boss.flight.quaternion).add(boss.flight.position);

  raiderLines(sink, sim, poseOf, 0);
  assert.equal(drawn.length, 0, 'nothing while idle');
  const beam = boss.ai.beam;
  Object.assign(beam, { mode: 'charge', charge: 0.5, split: 1, aims: [new Vector3(0, 0, 1)], reach: [300], burned: [false] });
  raiderLines(sink, sim, poseOf, 0);
  assert.equal(drawn.length, 1);
  assert.ok(drawn[0].from.distanceTo(emitter) < 1e-6, 'from the emitter');
  assert.ok(Math.abs(drawn[0].from.distanceTo(drawn[0].to) - 300) < 1e-6, 'to its reach');
  drawn.length = 0;
  beam.mode = 'sweep';
  raiderLines(sink, sim, poseOf, 0);
  assert.equal(drawn.length, 2, 'a glow and a core');
  assert.ok(Math.min(...drawn.map((l) => l.width)) > 0.25 * 2, 'both wider than the charge line');
  drawn.length = 0;
  Object.assign(beam, { split: 3, aims: [new Vector3(0, 0, 1), new Vector3(1, 0, 0), new Vector3(-1, 0, 0)], reach: [300, 120, 300], burned: [false, false, false] });
  raiderLines(sink, sim, poseOf, 0);
  assert.equal(drawn.length, 6, 'a glow and a core for each beam of a fan');
  assert.ok(Math.abs(drawn[2].from.distanceTo(drawn[2].to) - 120) < 1e-6, 'each to its own reach');
});

test("a swept beam is drawn at shares of its own width: the dreadnought's 4.8 across round a 1.3 core inside its 6.4, a beam tower's keeps its own 1.8 and 0.48", () => {
  const drawn = (role) => {
    const sim = createSim({ seed: 5 });
    const boss = sim.spawnBoss(new Vector3(0, 0, -400), role);
    const beam = boss.ai.beam;
    Object.assign(beam, { mode: 'sweep', split: 1, aims: [new Vector3(0, 0, 1)], reach: [300], burned: [false] });
    const widths = [];
    raiderLines({ add: (from, to, color, width, near) => { widths.push(width); assert.ok(near > 4 * width, 'thinning away toward your eye'); } }, sim, (ship) => ship.flight, 0);
    return widths.map((w) => Math.round(w * 1000) / 1000);
  };
  assert.equal(BEAMS.dreadnought.width, 6.4);
  assert.deepEqual(drawn('dreadnought'), [4.8, 1.3]);
  const ground = createSim({ seed: 3, surface: { biome: 'ice' } });
  let x = 0;
  while (ground.terrain.liquidAt(x, 0)) x += 25;
  const tower = ground.spawnGround('beamtower', x, 0);
  Object.assign(tower.ai, { mode: 'fire', reach: 300 });
  const tw = [];
  raiderLines({ add: (from, to, color, width, near) => { tw.push(width); assert.ok(near > 4 * width, 'and the tower\'s'); } }, ground, (ship) => ship.flight, 0);
  assert.deepEqual(tw.map((w) => Math.round(w * 100) / 100), [1.8, 0.48]);
});

test("an aiming beam tower's line starts at its turned lens", () => {
  const sim = createSim({ seed: 3, surface: { biome: 'ice' } });
  let x = 0;
  while (sim.terrain.liquidAt(x, 0)) x += 25;
  const tower = sim.spawnGround('beamtower', x, 0);
  Object.assign(tower.ai, { mode: 'aim', charge: 0.5, reach: 300 });
  tower.pivots[0].yaw = 1.1;
  tower.pivots[0].pitch = 0.4;
  const drawn = [];
  raiderLines({ add: (from, to) => drawn.push({ from: from.clone(), to: to.clone() }) }, sim, (ship) => ship.flight, 0);
  const line = drawn.find((l) => Math.abs(l.from.distanceTo(l.to) - 300) < 1e-6);
  assert.ok(line, 'no aim line');
  assert.ok(line.from.distanceTo(gunPoint(tower, 0, new Vector3())) < 1e-9, `from ${line.from.toArray()}`);
});

test('a tractor clamp draws its beam from the ship to the ship it holds, and nothing once it lets go', () => {
  const sim = createSim({ seed: 5 });
  const dart = sim.spawnEnemy('dart', new Vector3(0, 0, -60));
  const drawn = [];
  const sink = { add: (from, to) => drawn.push({ from: from.clone(), to: to.clone() }) };
  const poseOf = (ship) => ship.flight;
  abilityLines(sink, sim, poseOf);
  assert.equal(drawn.length, 0, 'no ability fitted');
  sim.player.ability = createAbility('tractorclamp', 1);
  abilityLines(sink, sim, poseOf);
  assert.equal(drawn.length, 0, 'nothing held');
  sim.player.ability.active = 1;
  sim.player.ability.held = dart;
  abilityLines(sink, sim, poseOf);
  assert.equal(drawn.length, 1);
  assert.ok(drawn[0].from.distanceTo(sim.player.flight.position) < 1e-9 && drawn[0].to.distanceTo(dart.flight.position) < 1e-9);
  dart.alive = false;
  abilityLines(sink, sim, poseOf);
  assert.equal(drawn.length, 1, 'a dead ship is let go');
});

test('a running barrier draws its wall as a ring before the nose, facing ahead; an aegis bubble a ring round each ship it covers', () => {
  const sim = createSim({ seed: 5 });
  const drawn = [];
  const sink = { add: (from, to) => drawn.push({ from: from.clone(), to: to.clone() }) };
  const poseOf = (ship) => ship.flight, p = sim.player.flight;
  const a = sim.player.ability = createAbility('barrier', 1);
  abilityLines(sink, sim, poseOf);
  assert.equal(drawn.length, 0, 'not running');
  a.active = 1;
  abilityLines(sink, sim, poseOf);
  assert.equal(drawn.length, ABILITY_RING);
  const fwd = forwardOf(p.quaternion, new Vector3()), centre = p.position.clone().addScaledVector(fwd, a.stats.ahead);
  for (const { from } of drawn) {
    const rel = from.clone().sub(centre);
    assert.ok(Math.abs(rel.dot(fwd)) < 1e-6 && Math.abs(rel.length() - a.stats.width) < 1e-6, 'on the wall\'s rim');
  }
  drawn.length = 0;
  const b = sim.player.ability = createAbility('aegisbubble', 1);
  b.active = 1;
  b.warded = [sim.player];
  sim.player.aegis = 5;
  abilityLines(sink, sim, poseOf);
  assert.equal(drawn.length, ABILITY_RING);
  sim.player.aegis = 0;
  drawn.length = 0;
  abilityLines(sink, sim, poseOf);
  assert.equal(drawn.length, 0, 'a spent bubble is not drawn');
});

test('within its `near` of your eye a line thins away: the pool hands it to the shader, which dims by it', () => {
  const scene = new Group(), lines = createLines(scene, 2), [mesh] = scene.children;
  lines.begin();
  lines.add(new Vector3(), new Vector3(0, 0, -10), new Color(1, 1, 1), 0.1);
  lines.add(new Vector3(), new Vector3(0, 0, -10), new Color(1, 1, 1), 9, 72, 0.25, 0.5, 0.002);
  lines.end();
  assert.deepEqual([...mesh.geometry.getAttribute('aNear').array], [0, 72]);
  assert.deepEqual([...mesh.geometry.getAttribute('aEnd').array], [1, 0, 0, 0.25, 0.5, Math.fround(0.002)], 'as wide to its end, gone at your eye and as wide near as far, but for what says otherwise');
  const shader = { vertexShader: ShaderLib.basic.vertexShader, fragmentShader: ShaderLib.basic.fragmentShader, uniforms: {} };
  mesh.material.onBeforeCompile(shader);
  assert.ok(shader.vertexShader.includes('vNear = aNear;') && shader.vertexShader.includes('vEye = mvPosition.xyz;'));
  assert.match(shader.vertexShader, /transformed\.xy \*= mix\(1\.0, aEnd\.x, position\.z\);/);
  assert.match(shader.fragmentShader, /diffuseColor\.a \*= clamp\(.*vNear.*, vLeast, 1\.0\);/);
  assert.match(shader.fragmentShader, /if \(vSlim > 0\.0\)/, 'and one with a `slim` is never wider than that on the screen, however near');
  lines.dispose();
});
