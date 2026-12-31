// The rogues' cruiser drawn from the sim (src/render/cruiserfight.js): it stands and opens as it flies, a part shot off comes away as a piece
// of its own, it comes apart in three at its end, and once gone it is taken down with no show of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { DYING } from '../src/gen/cruiserplan.js';
import { DT, arena, controls } from './simkit.js';

const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ctx), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document ??= { createElement: () => ({ getContext: () => ctx }) };
const { createCruisers } = await import('../src/render/cruiser.js');
const { createCruiserFight } = await import('../src/render/cruiserfight.js');
const EYE = new THREE.Vector3(0, 0, 400);

function called() {
  const sim = arena({}, {}, 5), root = new THREE.Group(), counts = {};
  sim.invincible = true;
  const effects = new Proxy({}, { get: (_, name) => () => { counts[name] = (counts[name] ?? 0) + 1; return 0; } });
  const cruisers = createCruisers(root, effects, new THREE.Vector3(0, 0, -5000)), fight = createCruiserFight(sim, root, effects, cruisers);
  const c = sim.callRogueCruiser();
  let time = 0;
  const frame = (step = true) => {
    fight.beforeStep();
    if (step) sim.step(DT, controls(sim));
    for (const e of sim.drainEvents()) fight.handle(e);
    fight.sync(DT, 1, EYE);
    cruisers.update(DT, (time += DT), 'high', EYE);
  };
  frame();
  return { c, fight, cruisers, counts, frame, ship: cruisers.ships.find((s) => s.design === 'sheath') };
}

test('it is drawn where it flies, open as it is, its jets as its fins fire, and nothing of it snaps', () => {
  const { c, ship, frame } = called(), { state, object } = ship;
  let opened = 0, fired = 0, was = { act: state.act, engine: state.engine, yaw: state.guns.map((g) => g.yaw) };
  for (let i = 0; i < 60 * 25; i++) {
    frame();
    assert.ok(object.position.distanceTo(c.flight.position) < 1e-6 && Math.abs(state.act - c.fly.act) < 1e-9 && Math.abs(state.lean - c.fly.lean) < 1e-9);
    c.fly.fins.forEach((f, k) => { assert.equal(state.jets[k], f.fire); fired = Math.max(fired, f.fire); });
    assert.ok(Math.abs(state.act - was.act) < 0.05 && Math.abs(state.engine - was.engine) < 0.1, 'it eases');
    state.guns.forEach((g, k) => assert.ok(Math.abs(g.yaw - was.yaw[k]) < 0.05, `gun ${k} turns, it does not jump`));
    was = { act: state.act, engine: state.engine, yaw: state.guns.map((g) => g.yaw) };
    opened = Math.max(opened, state.act);
  }
  assert.ok(opened > 0.95 && fired > 0.3, `open to ${opened}, its jets to ${fired}`);
});

test('a part shot off comes away as a piece of its own, with a burst, and drifts from her', () => {
  const { c, ship, frame } = called();
  for (const name of [c.parts[0].of, c.parts[3].of, c.parts.at(-1).of]) {
    const before = ship.loose.length;
    ship.hurt(name, c.flight.velocity);
    assert.equal(ship.loose.length, before + 1);
    assert.ok(ship.gone.has(name));
    assert.equal(ship.hurt(name, c.flight.velocity), false, 'once');
    const { mesh } = ship.loose.at(-1);
    assert.ok(mesh.geometry.index.count > 0, `${name} has a body of its own`);
  }
  const from = ship.loose.map((l) => l.mesh.position.clone());
  for (let i = 0; i < 60; i++) frame();
  ship.loose.forEach((l, i) => assert.ok(l.mesh.position.distanceTo(from[i]) > 10));
  assert.ok(ship.fires[0].tongues.length > 0, 'its stumps burn');
});

test('a part the sim has shot off goes from the picture with a blast; one badly hurt smokes', () => {
  const { c, ship, counts, frame } = called(), [fin, , gun] = c.parts;
  gun.dmg.hull = gun.dmg.hullMax * 0.2;
  fin.alive = false;
  c.gone.add(fin.of);
  frame();
  assert.ok(ship.gone.has(fin.of) && counts.explosion === 1 && ship.loose.length === 1);
  assert.equal(ship.fires[0].trails.length, 2, 'the stump, and the hurt one');
  frame();
  assert.equal(counts.explosion, 1);
});

test('it comes apart in three at its end, and gone it is taken down', () => {
  const { c, fight, ship, frame } = called();
  fight.handle({ type: 'cruiserDown', id: c.id, pos: c.flight.position });
  c.alive = false;
  for (let i = 0; i < (DYING + 1) * 60; i++) frame(false);
  assert.ok(ship.apart && !ship.hull.visible);
  assert.equal(ship.fires.length, 3);
  const other = called();
  other.fight.handle({ type: 'sheath', what: 'gone', id: other.c.id });
  assert.ok(!other.cruisers.ships.includes(other.ship));
});
