// The flames as drawn: the engines' nozzle widths on the plans, a ship's flame and glow from setEngines, the capital
// ships' flames, and the actors reading each ship's own flight (the brake and flames design, §4).
import { hullOf } from '../src/sim/boss.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Group, Matrix4, Vector3, Quaternion } from 'three';
import { createRng } from '../src/core/rng.js';
import { planShip } from '../src/gen/shipplan.js';
import { planDrone } from '../src/gen/droneplan.js';
import { planBuilt } from './shipkit.js';
import { BASTION, MERIDIAN } from '../src/gen/capitalplan.js';
import { flameBase, flameLength, flameStretch, FLAME_WIDTH, GLOW_FLOOR } from '../src/render/flames.js';
import { FLIGHT_DEFAULTS } from '../src/sim/flight.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { buildShipMesh, partGeometries, shipGeometries } = await import('../src/render/ships.js');
const { buildCapitalMesh, createCapitals } = await import('../src/render/capital.js');
const { CAPITAL_SPEED } = await import('../src/sim/capital.js');

const SHIP_PALETTE = Object.freeze({ finish: 'clean', glare: 0.45, body: 0x808890, accent: 0x445566, dark: 0x16191d, glow: 0x8ff0ff });
const SHIPS = ['wayfarer', 'interceptor', 'gunship', 'tendership', 'nightjar', 'mattock'];
const plan = (role, seed = 3) => planShip(createRng(seed).fork(role), role);
const PARTS_SHIPS = ['freighter', 'carrier', 'shielder', 'courier'].map((role) => planBuilt(createRng(3).fork(role), role)); // drawn from their parts (yours and the common fighters are the kit's: kitgame.test.js, raiderlooks.test.js)
const enginesOf = (group) => {
  const flames = [], sprites = [];
  group.traverse((o) => {
    if (o.name === 'flame') flames.push(o);
    if (o.name === 'glow') sprites.push(o);
  });
  return { flames, sprites };
};

test('every engine’s point carries its nozzle’s width, scaled with the ship', () => {
  for (const role of [...SHIPS, 'carrier', 'freighter']) {
    const p = plan(role);
    assert.ok(p.engines.length > 0, role);
    for (const e of p.engines) assert.ok(e[3] > 0 && e[3] < p.radius, `${role} ${e}`);
  }
  for (const e of planDrone().engines) assert.ok(e[3] > 0);
  const small = planShip(createRng(3).fork('gunship'), 'gunship', 2), big = planShip(createRng(3).fork('gunship'), 'gunship', 4);
  assert.ok(Math.abs(big.engines[0][3] - 2 * small.engines[0][3]) < 1e-9);
});

test('a flame is as wide as its nozzle and radius say, and as long as its level, stretched by the radius', () => {
  for (const p of PARTS_SHIPS) {
    const { role } = p, mesh = buildShipMesh(p, SHIP_PALETTE);
    const { flames } = enginesOf(mesh);
    assert.equal(flames.length, p.engines.length, role);
    mesh.userData.setEngines(2.1);
    flames.forEach((f, i) => {
      const size = flameBase(p.radius, p.engines[i][3]);
      assert.ok(size >= p.radius * 0.38 - 1e-12, 'no flame smaller than before');
      assert.ok(Math.abs(f.scale.x - size * FLAME_WIDTH) < 1e-9, role);
      assert.ok(Math.abs(f.scale.z - size * 2.1 * flameStretch(p.radius)) < 1e-9, role);
    });
    mesh.userData.dispose();
  }
});

test('the glow grows and brightens with speed: at its floor at the least, today’s own at the top and boost speeds', () => {
  const p = PARTS_SHIPS.at(-1), mesh = buildShipMesh(p, SHIP_PALETTE);
  const { sprites } = enginesOf(mesh);
  const today = (heat) => p.radius * 0.38 * (1 + heat * 0.9);
  const at = (speed) => {
    const length = flameLength(speed, 0, FLIGHT_DEFAULTS);
    mesh.userData.setEngines(length, length);
    for (const s of sprites) assert.equal(s.scale.x, sprites[0].scale.x);
    return { size: sprites[0].scale.x, bright: sprites[0].material.opacity };
  };
  const { minSpeed, maxSpeed, boostSpeed } = FLIGHT_DEFAULTS;
  const least = at(minSpeed), top = at(maxSpeed), boost = at(boostSpeed);
  assert.ok(Math.abs(least.size - today(0.35) * GLOW_FLOOR.size) < 1e-9);
  assert.ok(Math.abs(least.bright - GLOW_FLOOR.bright) < 1e-9);
  assert.ok(Math.abs(top.size - today(1)) < 1e-9 && top.bright === 1, 'today’s at the top');
  assert.ok(Math.abs(boost.size - today(1.8)) < 1e-9 && boost.bright === 1, 'and at the boost');
  let last = least;
  for (let speed = minSpeed + 2; speed <= boostSpeed; speed += 2) {
    const now = at(speed);
    assert.ok(now.size > last.size, `size at ${speed}`);
    assert.ok(speed <= maxSpeed + 2 ? now.bright > last.bright || last.bright === 1 : now.bright === 1, `brightness at ${speed}`);
    last = now;
  }
  assert.equal(new Set(sprites.map((s) => s.material)).size, sprites.length, 'each dims its own material');
  mesh.userData.dispose();
});

test('a surge leaves the glow at the speed’s own; braking draws it down with the flame', () => {
  const p = PARTS_SHIPS.at(-1), mesh = buildShipMesh(p, SHIP_PALETTE);
  const [sprite] = enginesOf(mesh).sprites;
  const look = (length, steady) => {
    mesh.userData.setEngines(length, steady);
    return [sprite.scale.x, sprite.material.opacity];
  };
  assert.deepEqual(look(1.6, 1.2), look(1.2, 1.2), 'gaining');
  assert.deepEqual(look(0.3, 2.1), look(0.3, 0.3), 'braking');
  mesh.userData.dispose();
});

const flamesOfCapital = (group) => group.getObjectByName('flames');
const scaleAt = (flames, i) => {
  const m = new Matrix4(), s = new Vector3();
  flames.getMatrixAt(i, m);
  m.decompose(new Vector3(), new Quaternion(), s);
  return s;
};
const capitalOf = (planned, over = {}) => ({
  id: 1, plan: planned, hull: hullOf(planned), radius: 500, alive: true, arrival: 0, crippled: false, doors: [], parts: null,
  flight: { position: new Vector3(), quaternion: new Quaternion(), velocity: new Vector3(0, 0, -CAPITAL_SPEED) },
  ...over,
});
const view = (cap) => {
  const root = new Group(), capitals = createCapitals({ capitals: [cap], enemies: [], wing: [], player: { alive: false }, time: 0 }, root, { arrivalStreak: () => 0, arrivalFlash() {} });
  capitals.sync(1, 'low', 0);
  return { capitals, flames: flamesOfCapital(root), root };
};

test('a capital burns a flame at each engine mouth, as wide as it, all in one draw', () => {
  for (const planned of [MERIDIAN, BASTION]) {
    const { flames, capitals } = view(capitalOf(planned));
    assert.ok(flames.isInstancedMesh);
    assert.equal(flames.count, planned.engines.length);
    planned.engines.forEach((e, i) => {
      const s = scaleAt(flames, i);
      assert.ok(Math.abs(s.x - 2 * e.radius) < 1e-4, `${s.x} ${e.radius}`);
      assert.ok(Math.abs(s.z - ((2 * e.radius) / FLAME_WIDTH) * 2.1 * flameStretch(500)) < 1e-3, 'at its cruise, the top speed');
    });
    capitals.dispose();
  }
});

test('its flames shorten as it slows, go dark once crippled, and a broken engine’s mouth burns nothing', () => {
  const cap = capitalOf(MERIDIAN);
  const { capitals, flames } = view(cap);
  const full = scaleAt(flames, 0).z;
  cap.flight.velocity.set(0, 0, -CAPITAL_SPEED / 2);
  for (let t = 1; t <= 4; t++) capitals.sync(1, 'low', t);
  assert.ok(scaleAt(flames, 0).z < full * 0.75);
  cap.parts = MERIDIAN.engines.map((e, i) => ({ role: 'engine', alive: i !== 1 }));
  capitals.sync(1, 'low', 5);
  assert.equal(scaleAt(flames, 1).z, 0);
  assert.ok(scaleAt(flames, 0).z > 0);
  assert.equal(flames.visible, true);
  cap.crippled = true;
  capitals.sync(1, 'low', 6);
  assert.equal(flames.visible, false);
  capitals.dispose();
});

test('the lit nozzle faces dim with the glow, and nothing else that glows does: no new material or mesh', () => {
  let others = 0;
  for (const p of [...PARTS_SHIPS, planDrone()]) { // the drone's eye and lines are other lights
    const role = p.role, mesh = buildShipMesh(p, SHIP_PALETTE);
    const lit = [];
    mesh.traverse((o) => { if (o.isMesh && o.geometry.attributes.nozzle) lit.push(o); });
    assert.ok(lit.length > 0 && lit.every((o) => ['glow', 'engine'].includes(o.material.name)), role);
    const marks = lit.flatMap((o) => [...o.geometry.attributes.nozzle.array]);
    assert.ok(marks.includes(1), `${role} has nozzle faces`);
    // Each mark is its part's: every other light stays 0 and is left alone.
    const count = (parts) => parts.reduce((n, x) => n + partGeometries(x).reduce((m, g) => m + g.attributes.position.count, 0), 0);
    const lights = p.parts.filter((x) => x.material === 'glow' || x.material === 'engine');
    assert.equal(marks.filter((v) => v === 1).length, count(lights.filter((x) => x.kind === 'nozzle')), `${role} marks its nozzles`);
    assert.equal(marks.filter((v) => v === 0).length, count(lights.filter((x) => x.kind !== 'nozzle')), `${role} leaves the rest`);
    others += marks.filter((v) => v === 0).length;
    const at = (length) => {
      mesh.userData.setEngines(length, length);
      return lit.map((o) => o.material.userData.nozzle.value);
    };
    for (const v of at(0.3)) assert.equal(v, GLOW_FLOOR.nozzle);
    for (const v of [...at(2.1), ...at(5.6)]) assert.equal(v, 1, 'today’s at the top and boost');
    let meshes = 0;
    mesh.traverse((o) => { if (o.isMesh && o.name !== 'flame') meshes++; });
    assert.equal(meshes, Object.keys(shipGeometries(p)).length, 'a mesh a material, as before');
    mesh.userData.dispose();
  }
  assert.ok(others > 0, 'the drone’s other lights are checked');
});
