// The repair drones as drawn (src/render/drones.js): how many, at what, how they mind you, and that the sector's fight is
// the same whether they stay by you or not.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { seedFor } from '../src/gen/scene.js';
import { shipStats, startingProgress } from '../src/sim/progress.js';
import { createRun, sectorOptions } from '../src/sim/run.js';
import { WOUND_MIX } from '../src/sim/storycard.js';
import { fillTerritory } from '../src/sim/territory.js';
import { createSim } from '../src/sim/world.js';
import { createKit } from '../src/gen/shipkit/kit.js';
import { DRONE_TRIS, drawDrone, dronePoise } from '../src/gen/shipkit/repairdrone.js';
import { AT_WOUND, CREW, MOST, SHY, createDrones, wreckSpot } from '../src/render/drones.js';
import { DT, controls } from './simkit.js';

const camera = new THREE.PerspectiveCamera(), drawnAt = (ship) => ship.flight;
function fieldSim(seed = 7, tame = false, more = {}) {
  const run = { ...createRun(seed, [], 'wayfarer', 'compact'), sector: 5, sectorSeed: seedFor('wrecks', seed), planet: false, twist: null, boss: null, ...more };
  const options = sectorOptions(run);
  const sim = createSim({ ...options, sector: { ...options.sector, ...(tame && { tame }) }, ship: shipStats(startingProgress(seed)) });
  sim.invincible = true;
  return sim;
}
/** The drones of `sim`, `seconds` on, you at `you`. */
function watch(sim, drones, you, seconds, from = 0) {
  sim.player.flight.position.copy(you);
  for (let t = 0; t < seconds; t += 0.05) drones.sync(from + t, 0.05, camera);
}

test('a crew to every wreck, eight to one and forty to a sector at most, each always at a place on its own wreck', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const sim = fieldSim(seed), wrecks = sim.plan.wrecks, drones = createDrones(sim, new THREE.Scene(), drawnAt);
    assert.ok(wrecks.length > 0);
    assert.equal(drones.drones.length, wrecks.length * Math.min(CREW, Math.floor(MOST / wrecks.length)));
    for (const w of wrecks) for (let n = 0; n < 60; n++) {
      const { pos } = wreckSpot(w, n % CREW, n, { pos: new THREE.Vector3(), out: new THREE.Vector3() });
      const off = Math.min(...w.pieces.flatMap((p) => p.centers.map((c) => pos.distanceTo(new THREE.Vector3(...c)) - p.radius)));
      assert.ok(off > -0.5 * Math.max(...w.pieces.map((p) => p.radius)) && off < 30, `${off} off its wreck`);
    }
    drones.dispose();
  }
});

test('they are nothing of the sim: no ship, no target and no wall', () => {
  const sim = fieldSim(), before = [sim.enemies.length, sim.wing.length, sim.asteroids.length, sim.hulks.length], scene = new THREE.Scene(), drones = createDrones(sim, scene, drawnAt);
  watch(sim, drones, new THREE.Vector3(0, 900, 0), 2);
  assert.deepEqual([sim.enemies.length, sim.wing.length, sim.asteroids.length, sim.hulks.length], before);
  assert.equal(scene.children.length, 2, 'two draws');
  drones.dispose();
  assert.equal(scene.children.length, 0);
});

test('there are none on the ground, whatever its space held', () => {
  const run = { ...createRun(7, [], 'wayfarer', 'compact'), sector: 5, sectorSeed: seedFor('wrecks', 7), planet: true, twist: null, boss: null, spaceWaves: 0, biome: 'rocky' }, options = sectorOptions(run);
  const sim = createSim({ ...options, surface: { biome: 'rocky' }, sector: { ...options.sector, stage: 'surface', tame: true }, ship: shipStats(startingProgress(7)) });
  assert.ok(sim.terrain && sim.plan.wrecks.length > 0);
  assert.equal(createDrones(sim, new THREE.Scene(), drawnAt), null);
});

test('they hide behind their wreck as you come near and are back at work once you have gone; tame, they stay and look at you', () => {
  for (const tame of [false, true]) {
    const sim = fieldSim(7, tame), drones = createDrones(sim, new THREE.Scene(), drawnAt), far = new THREE.Vector3(0, 5000, 0);
    watch(sim, drones, far, 1);
    assert.ok(drones.drones.every((d) => d.shy === 0));
    const one = drones.drones[0], near = one.pos.clone().setLength(one.pos.length() + SHY * 0.5);
    watch(sim, drones, near, 2, 1);
    assert.equal(one.shy > 0.9, !tame);
    if (tame) assert.ok(new THREE.Vector3(0, 0, -1).applyQuaternion(one.q).dot(near.clone().sub(one.pos).normalize()) > 0.95, 'turned to you');
    watch(sim, drones, far, 9, 3);
    assert.equal(one.shy, 0);
    drones.dispose();
  }
});

test('the fight is the same, step for step, whether they are tame or not', () => {
  const flown = (tame) => {
    const sim = fieldSim(11, tame), out = [];
    for (let k = 0; k < 60 * 25; k++) {
      sim.step(DT, controls(sim, { fire: k % 90 < 45 }));
      if (k % 60 === 0) out.push(sim.player.dmg.shield, ...sim.enemies.flatMap((e) => [e.id, ...e.flight.position.toArray()]));
    }
    return JSON.stringify(out);
  };
  assert.equal(flown(true), flown(false));
});

test("at the wound twenty work on the hull and a few come to a ship it mends; with the hull lost they fly off", () => {
  const sim = fieldSim(7, false, { territory: fillTerritory('open', 'compact'), mix: WOUND_MIX }), hull = sim.station.flight.position;
  const drones = createDrones(sim, new THREE.Scene(), drawnAt), own = drones.drones.slice(sim.plan.wrecks.length * Math.min(CREW, Math.floor(MOST / Math.max(1, sim.plan.wrecks.length))));
  const you = hull.clone().add(new THREE.Vector3(0, 160, 0));
  watch(sim, drones, you, 3);
  assert.ok(own.slice(0, AT_WOUND).every((d) => d.pos.distanceTo(hull) < 160));
  sim.mission.mending.push(sim.player.id);
  watch(sim, drones, you, 6, 3);
  assert.ok(own.slice(AT_WOUND).filter((d) => d.pos.distanceTo(you) < 30).length >= 2, 'at your ship');
  sim.station.alive = false;
  sim.mission.mending.length = 0;
  watch(sim, drones, you, 6, 9);
  assert.ok(own.slice(0, AT_WOUND).every((d) => d.pos.distanceTo(hull) > 200));
  drones.dispose();
});

test('a drone costs no more than the first one did, and has the four parts each of them turns for itself', () => {
  const kit = createKit();
  drawDrone(kit);
  const tris = kit.finish().attributes.position.count / 3;
  assert.ok(tris <= DRONE_TRIS, `${tris} triangles`);
  const scene = new THREE.Scene(), drones = createDrones(fieldSim(), scene, drawnAt), all = scene.children.reduce((n, m) => n + (m.count * m.geometry.attributes.position.count) / 3, 0) / drones.drones.length;
  assert.ok(all <= 538, `${all} triangles each, with its lights`);
  drones.dispose();
  assert.equal(kit.parts.length, 4);
  for (const s of [{ brake: 0, act: 0 }, { brake: 1, act: 1 }, { brake: 0.4, act: 0.7 }]) {
    assert.deepEqual(kit.parts.map((p) => p.pose(s).turn[0]), dronePoise(2.6 * s.brake, 2.6 * s.brake, 1 - s.act), 'its drawing and the game turn the same parts the same way');
  }
});

test('each turns its own thrusters and arm, one drawn first in a step of no time too', () => {
  const [right, left, shoulder, elbow] = dronePoise(0.5, -0.2, 0.5), sim = fieldSim(7, true), drones = createDrones(sim, new THREE.Scene(), drawnAt);
  assert.deepEqual([right, left], [0.5, -0.2]);
  assert.ok(shoulder > 0 && elbow < 0);
  assert.deepEqual(dronePoise(0, 0, 1).map(Math.abs), [0, 0, 0, 0], 'at work it stands as it is drawn');
  assert.equal(drones.object.material.defines.POISED, '');
  drones.sync(0, 0, camera);
  let most = 0;
  for (let i = 1; i < 240; i++) {
    drones.sync(i / 60, 1 / 60, camera);
    most = Math.max(most, ...drones.drones.map((d) => d.push.length()));
  }
  assert.ok(most < 1000, `never flung: ${most}`);
  const poise = drones.object.geometry.attributes.poise, told = drones.drones.map((_, i) => poise.getX(i).toFixed(3));
  drones.drones.forEach((d, i) => assert.ok(Math.abs((poise.getX(i) + poise.getY(i)) / 2 - d.swung) < 1e-5));
  assert.ok(new Set(told).size > 3, 'not all alike');
  drones.dispose();
});

test("its thrusters blow astern as it sets off and ahead as it brakes, and at your ship it keeps off what the pilot reads", () => {
  const sim = fieldSim(7, true), drones = createDrones(sim, new THREE.Scene(), drawnAt), f = sim.player.flight;
  sim.wreckCrews = { out: sim.plan.wrecks.map(() => 0) };
  const w = sim.plan.wrecks[0], share = (s) => { sim.wreckCrews.out[0] = s; };
  f.position.fromArray(w.pieces[0].centers[0]).add(new THREE.Vector3(0, 110, 0));
  let t = 0, first = 0, last = 0;
  const step = (n) => { for (let i = 0; i < n; i++, t += 1 / 60) drones.sync(t, 1 / 60, camera); };
  step(30);
  const one = drones.drones[0];
  for (let i = 0; i <= 180; i++) {
    share(i / 180);
    step(1);
    if (i > 40 && i < 75) first = Math.max(first, Math.abs(one.swung));
    if (i > 110 && i < 165) last = Math.max(last, Math.abs(one.swung));
  }
  assert.ok(first < 1.2, `astern as it sets off: ${first}`);
  assert.ok(last > 1.9, `ahead as it brakes: ${last}`);
  const local = new THREE.Vector3();
  for (let i = 0; i < 1200; i++) {
    step(1);
    for (const d of drones.drones.slice(0, 4)) {
      local.copy(d.pos).sub(f.position).applyQuaternion(f.quaternion.clone().invert());
      assert.ok(Math.abs(local.x) > sim.player.radius * 0.75, `${local.x} to its side`);
      assert.ok(local.y > 0, `${local.y} over it`);
    }
  }
  drones.dispose();
});
